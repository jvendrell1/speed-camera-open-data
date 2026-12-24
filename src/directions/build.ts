/**
 * Build data/es-directions.geojson: the direction of travel each Spanish fixed camera enforces,
 * where it can be derived from OpenStreetMap. The official records do not give one.
 *
 * Method: a camera standing within 25 m of a one-way road (each half of a dual carriageway,
 * motorways, roundabouts) enforces that road's direction of travel. Cameras on two-way roads,
 * or about as close to a two-way road, get no direction.
 *
 * Input: the camera GeoJSON files in data/ and a Geofabrik OpenStreetMap extract (.osm.pbf),
 * read as a stream (file path or URL), so the extract need not be stored.
 *
 * Output licence: ODbL 1.0, © OpenStreetMap contributors (see data/LICENSE-es-directions.md).
 *
 * Usage: npm run build-directions -- https://download.geofabrik.de/europe/spain/spain-latest.osm.pbf
 */
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import https from 'node:https';
import type { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

import { OSMTransform } from 'osm-pbf-parser-node';

import { inferHeading, onewayDirection, type OsmWay } from './fromWays.js';

const DATA_DIR = new URL('../../data/', import.meta.url);
const SOURCES = ['es-dgt', 'es-cat-sct', 'es-mad-city'];
/** Keep OSM nodes this close to a camera: long road segments need their far end too. */
const KEEP_RADIUS_M = 600;
const CELL = 0.01; // degrees, ~1.1 km

export interface Camera {
  source: string;
  sourceRecordId: string;
  lat: number;
  lon: number;
  /** The publisher's direction code (DGT: positive / negative kilometre direction). */
  direction?: string;
}

interface PointFeature {
  geometry: { type: string; coordinates: [number, number] | Array<[number, number]> };
  properties: { type: string; source: string; source_record_id: string; direction?: string };
}

export async function loadCameras(dir = DATA_DIR): Promise<Camera[]> {
  const out: Camera[] = [];
  for (const name of SOURCES) {
    const fc = JSON.parse(await readFile(new URL(`${name}.geojson`, dir), 'utf8')) as { features: PointFeature[] };
    for (const f of fc.features) {
      if (f.properties.type === 'section' || f.geometry.type !== 'Point') continue;
      const [lon, lat] = f.geometry.coordinates as [number, number];
      out.push({
        source: f.properties.source,
        sourceRecordId: f.properties.source_record_id,
        lat,
        lon,
        ...(f.properties.direction ? { direction: f.properties.direction } : {}),
      });
    }
  }
  return out;
}

const cellKey = (lat: number, lon: number) => `${Math.floor(lat / CELL)}:${Math.floor(lon / CELL)}`;

function metres(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const k = Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot((a.lat - b.lat) * 111_320, (a.lon - b.lon) * 111_320 * k);
}

function openInput(input: string): Promise<Readable> {
  if (!/^https?:/.test(input)) return Promise.resolve(createReadStream(input));
  return new Promise((resolve, reject) => {
    const get = (url: string, hops = 0) =>
      https
        .get(url, { headers: { 'User-Agent': 'speed-camera-open-data (directions build)' } }, (res) => {
          if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops < 5) {
            res.resume();
            get(new URL(res.headers.location, url).toString(), hops + 1);
          } else if (res.statusCode !== 200) reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          else resolve(res);
        })
        .on('error', reject);
    get(input);
  });
}

export interface DirectionsResult {
  cameras: number;
  withDirection: number;
  features: Array<Record<string, unknown>>;
  extract: { source: string; replicationTimestamp: string | null };
}

/** Stream the extract once: keep nodes near cameras, then build the roads through them. */
export async function buildDirections(input: string, cameras: Camera[]): Promise<DirectionsResult> {
  const grid = new Map<string, Camera[]>();
  for (const c of cameras) {
    const k = cellKey(c.lat, c.lon);
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(c);
  }
  const nearCamera = (lat: number, lon: number) => {
    const ci = Math.floor(lat / CELL);
    const cj = Math.floor(lon / CELL);
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++)
        for (const c of grid.get(`${ci + di}:${cj + dj}`) ?? []) if (metres(c, { lat, lon }) <= KEEP_RADIUS_M) return true;
    return false;
  };

  const nodes = new Map<number, [number, number]>();
  const waysByCell = new Map<string, OsmWay[]>();
  let replicationTimestamp: string | null = null;
  const stream = (await openInput(input)).pipe(
    new OSMTransform({ withTags: { node: false, way: ['highway', 'oneway', 'junction'], relation: false }, withInfo: false }),
  );
  for await (const batch of stream as AsyncIterable<unknown>) {
    for (const item of (Array.isArray(batch) ? batch : [batch]) as Array<Record<string, unknown>>) {
      if (item.type === 'node') {
        const lat = item.lat as number;
        const lon = item.lon as number;
        if (nearCamera(lat, lon)) nodes.set(item.id as number, [lat, lon]);
      } else if (item.type === 'way') {
        const tags = (item.tags ?? {}) as OsmWay['tags'];
        if (!tags.highway) continue;
        // Consecutive runs of kept nodes become the way's geometry near cameras.
        const refs = item.refs as number[];
        let run: Array<[number, number]> = [];
        const flush = () => {
          if (run.length >= 2) {
            const w: OsmWay = { id: item.id as number, tags, coords: run };
            const keys = new Set(run.map(([la, lo]) => cellKey(la, lo)));
            for (const k of keys) (waysByCell.get(k) ?? waysByCell.set(k, []).get(k)!).push(w);
          }
          run = [];
        };
        for (const r of refs) {
          const p = nodes.get(r);
          if (p) run.push(p);
          else flush();
        }
        flush();
      } else if (item.osmosis_replication_timestamp) {
        replicationTimestamp = new Date((item.osmosis_replication_timestamp as number) * 1000).toISOString();
      }
    }
  }

  const features: Array<Record<string, unknown>> = [];
  for (const c of cameras) {
    const ci = Math.floor(c.lat / CELL);
    const cj = Math.floor(c.lon / CELL);
    const near = new Set<OsmWay>();
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const w of waysByCell.get(`${ci + di}:${cj + dj}`) ?? []) near.add(w);
    const h = inferHeading(c, [...near]);
    if (!h) continue;
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [c.lon, c.lat] },
      properties: {
        source: c.source,
        source_record_id: c.sourceRecordId,
        heading_deg: h.heading,
        method: 'osm_oneway_way',
        osm_way_id: h.wayId,
        distance_m: h.distance,
      },
    });
  }
  const kept = dropBothWays(cameras, features);
  return { cameras: cameras.length, withDirection: kept.length, features: kept, extract: { source: input, replicationTimestamp } };
}

/**
 * A camera whose co-located records (within 30 m) are published for opposite directions covers
 * both: it gets no single direction, whatever the road.
 */
export function dropBothWays(cameras: readonly Camera[], features: Array<Record<string, unknown>>) {
  const both = new Set<string>();
  for (const a of cameras) {
    if (a.direction !== 'positive' && a.direction !== 'negative') continue;
    for (const b of cameras) {
      if (b === a || b.source !== a.source) continue;
      if ((b.direction === 'positive' || b.direction === 'negative') && b.direction !== a.direction && metres(a, b) <= 30) {
        both.add(`${a.source}|${a.sourceRecordId}`);
        both.add(`${b.source}|${b.sourceRecordId}`);
      }
    }
  }
  return features.filter((f) => {
    const p = f.properties as { source: string; source_record_id: string };
    return !both.has(`${p.source}|${p.source_record_id}`);
  });
}

export { onewayDirection };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const input = process.argv[2] ?? 'https://download.geofabrik.de/europe/spain/spain-latest.osm.pbf';
  const cameras = await loadCameras();
  const started = Date.now();
  const r = await buildDirections(input, cameras);
  const fc = {
    type: 'FeatureCollection',
    license: 'ODbL-1.0',
    attribution: '© OpenStreetMap contributors',
    description:
      'Direction of travel enforced by Spanish fixed speed cameras, derived from the one-way OpenStreetMap road each stands on. Not published by the camera sources.',
    osm_extract: r.extract,
    generated_at: new Date().toISOString(),
    features: r.features,
  };
  await writeFile(new URL('es-directions.geojson', DATA_DIR), `${JSON.stringify(fc)}\n`);
  console.log(`cameras ${r.cameras}, with direction ${r.withDirection}, in ${Math.round((Date.now() - started) / 1000)} s`);
}
