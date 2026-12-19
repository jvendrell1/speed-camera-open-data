import { XMLParser } from 'fast-xml-parser';

import { haversineM } from '../geo.js';
import { ES_DGT } from '../sources.js';
import type { AdapterResult, Direction, LatLon, Radar } from '../types.js';

/**
 * Adapter for the DGT radar feed: DATEX II v1.0 PredefinedLocationsPublication.
 *
 * Shape (namespace prefixes removed):
 *   predefinedLocationSet (one per radar family)
 *     predefinedLocation @id                      <- one record
 *       predefinedLocationName/value
 *       predefinedLocation @xsi:type=Point|Linear <- its geometry
 *         Point:  tpegpointLocation/point/pointCoordinates + referencePoint
 *         Linear: tpeglinearLocation/{from,to}/pointCoordinates
 *                 + referencePointLinear/referencePoint{Primary,Secondary}Location/referencePoint
 */
type Node = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  isArray: (name) => name === 'predefinedLocationSet' || name === 'predefinedLocation' || name === 'name',
});

function isNode(v: unknown): v is Node {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function child(node: unknown, key: string): unknown {
  if (!isNode(node)) return undefined;
  const v = node[key];
  return Array.isArray(v) ? v[0] : v;
}

function children(node: unknown, key: string): unknown[] {
  if (!isNode(node)) return [];
  const v = node[key];
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

function path(node: unknown, ...keys: string[]): unknown {
  return keys.reduce<unknown>((n, k) => child(n, k), node);
}

/** Text of a plain element, of `{ '#text' }`, or of a DATEX II `<value>` wrapper. */
function text(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'string' || typeof v === 'number') {
    const s = String(v).trim();
    return s === '' ? undefined : s;
  }
  if (isNode(v)) {
    if ('value' in v) return text(child(v, 'value'));
    if ('#text' in v) return text(v['#text']);
  }
  return undefined;
}

function num(v: unknown): number | undefined {
  const s = text(v);
  if (s === undefined) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

function coords(node: unknown): LatLon | undefined {
  const pc = child(node, 'pointCoordinates');
  const lat = num(child(pc, 'latitude'));
  const lon = num(child(pc, 'longitude'));
  if (lat === undefined || lon === undefined) return undefined;
  return { lat, lon };
}

function inSpain(p: LatLon): boolean {
  // Peninsula, Balearic and Canary Islands, Ceuta and Melilla.
  return p.lat >= 27.5 && p.lat <= 44.0 && p.lon >= -18.5 && p.lon <= 4.6;
}

function direction(v: string | undefined): Direction {
  return v === 'positive' || v === 'negative' || v === 'both' ? v : 'unknown';
}

interface RefPoint {
  road?: string;
  province?: string;
  direction: Direction;
  directionName?: string;
  distanceM?: number;
  roadCategory?: string;
}

function refPoint(node: unknown): RefPoint | undefined {
  if (!isNode(node)) return undefined;
  const ext = path(node, 'referencePointExtension', 'ExtendedReferencePoint');
  const r: RefPoint = { direction: direction(text(child(node, 'directionRelative'))) };
  const road = text(child(node, 'roadNumber')) ?? text(child(node, 'roadName'));
  const province = text(child(node, 'administrativeArea'));
  const directionName = text(child(ext, 'directionNamed'));
  const distanceM = num(child(node, 'referencePointDistance'));
  const roadCategory = text(child(ext, 'singularity'));
  if (road) r.road = road;
  if (province) r.province = province;
  if (directionName) r.directionName = directionName;
  if (distanceM !== undefined) r.distanceM = distanceM;
  if (roadCategory) r.roadCategory = roadCategory;
  return r;
}

function applyRef(radar: Radar, ref: RefPoint | undefined): void {
  if (!ref) return;
  radar.direction = ref.direction;
  if (ref.directionName) radar.directionName = ref.directionName;
  if (ref.road) radar.road = ref.road;
  if (ref.province) radar.province = ref.province;
  if (ref.roadCategory) radar.roadCategory = ref.roadCategory;
  if (ref.distanceM !== undefined) radar.km = Math.round(ref.distanceM) / 1000;
}

export function parseDgtDatex2(xml: string): AdapterResult {
  const doc = parser.parse(xml) as unknown;
  const publication = path(doc, 'd2LogicalModel', 'payloadPublication');
  const result: AdapterResult = { sourceId: ES_DGT.id, radars: [], rejected: [] };
  const publicationTime = text(child(publication, 'publicationTime'));
  if (publicationTime) result.publicationTime = publicationTime;

  for (const set of children(publication, 'predefinedLocationSet')) {
    for (const record of children(set, 'predefinedLocation')) {
      if (!isNode(record)) continue;
      const id =
        text(record['@_id']) ?? text(child(record, 'predefinedLocationName')) ?? `unnamed-${result.rejected.length}`;
      const geometry = child(record, 'predefinedLocation');
      // removeNSPrefix also strips the 'xsi:' prefix from the attribute name.
      const kind = isNode(geometry) ? text(geometry['@_type'] ?? geometry['@_xsi:type']) : undefined;

      if (kind?.endsWith('Linear')) {
        const linear = child(geometry, 'tpeglinearLocation');
        const from = coords(child(linear, 'from'));
        const to = coords(child(linear, 'to'));
        if (!from || !to) {
          result.rejected.push({ sourceRecordId: id, reason: 'section without start or end coordinates' });
          continue;
        }
        if (!inSpain(from) || !inSpain(to)) {
          result.rejected.push({ sourceRecordId: id, reason: 'coordinates outside Spain' });
          continue;
        }
        const refs = child(geometry, 'referencePointLinear');
        const start = refPoint(path(refs, 'referencePointPrimaryLocation', 'referencePoint'));
        const end = refPoint(path(refs, 'referencePointSecondaryLocation', 'referencePoint'));
        const radar: Radar = {
          country: 'ES',
          type: 'section',
          sourceId: ES_DGT.id,
          sourceRecordId: id,
          point: to,
          sectionStart: from,
          sectionEnd: to,
        };
        applyRef(radar, start);
        // Prefer the official kilometre points; fall back to the straight-line distance.
        radar.sectionLengthM =
          start?.distanceM !== undefined && end?.distanceM !== undefined
            ? Math.round(Math.abs(end.distanceM - start.distanceM))
            : Math.round(haversineM(from, to));
        result.radars.push(radar);
      } else if (kind?.endsWith('Point')) {
        const point = coords(path(geometry, 'tpegpointLocation', 'point'));
        if (!point) {
          result.rejected.push({ sourceRecordId: id, reason: 'point without coordinates' });
          continue;
        }
        if (!inSpain(point)) {
          result.rejected.push({ sourceRecordId: id, reason: 'coordinates outside Spain' });
          continue;
        }
        const radar: Radar = { country: 'ES', type: 'fixed', sourceId: ES_DGT.id, sourceRecordId: id, point };
        applyRef(radar, refPoint(child(geometry, 'referencePoint')));
        result.radars.push(radar);
      } else {
        result.rejected.push({ sourceRecordId: id, reason: `unsupported location type: ${kind ?? 'missing'}` });
      }
    }
  }
  return result;
}
