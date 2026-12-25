/**
 * One reader for every feed that is a table (CSV) or a GeoJSON layer: a feed is described by a
 * `FeedSpec` (where each field is, how types map, the area it covers) instead of its own code.
 * Feeds with a format of their own (DGT DATEX II, the Catalan fixed-width file) keep custom
 * adapters.
 */
import { csvRecords } from '../csv.js';
import { haversineM } from '../geo.js';
import type { AdapterResult, CountryCode, LatLon, Radar, RadarType } from '../types.js';

/** A column or property name, or a pattern for headers whose spelling varies (accents, case). */
export type Field = string | { match: string };

export interface TypeRule {
  equals?: string;
  includes?: string;
  type: RadarType;
}

export interface FeedSpec {
  format: 'csv' | 'geojson';
  /** CSV delimiter (default ','). */
  delimiter?: string;
  country: CountryCode;
  province?: string;
  /** Record id: the first of these that is not empty. `$id` is the GeoJSON feature id. */
  id: Field[];
  /**
   * Where the position is: two columns (WGS84 degrees, decimal point or comma), or the
   * GeoJSON geometry: a Point (or, with `multiPoint`, a MultiPoint's first point), or a
   * LineString for sections (start to end in drawing order).
   */
  position: { lat: Field; lon: Field } | { geometry: 'point' | 'multipoint' | 'line' };
  /** Reason given when the position is missing or not valid. */
  missingPosition: string;
  /** Also treat latitudes beyond ±90 and longitudes beyond ±180 as missing. */
  checkRange?: boolean;
  /** The area the feed covers: [minLat, maxLat, minLon, maxLon]. */
  area: { box: [number, number, number, number]; reason: string; outside: 'reject' | 'exclude' };
  /** `unknown` is the rejection reason, with {value} for the published value (or `missing` text when empty). */
  type: { fixed: RadarType } | { field: Field; rules: TypeRule[]; upperCase?: boolean; unknown: string; missing?: string };
  /** Check the type before the position (the order decides the reason given when both fail). */
  typeFirst?: boolean;
  /** Keep only rows where the field equals the value; others are excluded with the reason. */
  keepIf?: { field: Field; equals: string; reason: string };
  limit?: Field;
  road?: Field;
  location?: Field[];
  directionName?: { field: Field; pattern?: string };
  lane?: Field;
  /** Kilometre point written "6+700" (6.7 km). */
  kmPlus?: Field;
  inServiceSince?: { field: Field; format: 'YYYY/MM/DD' | 'DD/MM/YYYY' };
  deviceType?: Field;
  /** CSV sections: start coordinates in their own columns; the record's position is the exit. */
  sectionStart?: { lat: Field; lon: Field; whenTypeIs: RadarType };
  /** Line sections: drop a line identical to an earlier one, with this reason. */
  duplicateLine?: string;
  /** `raw`: the publisher's values unchanged; `text`: each value as trimmed text. */
  original: 'raw' | 'text';
  /** Always return an `excluded` list (empty when nothing was excluded). */
  listExcluded?: boolean;
  /**
   * The feed is a wider inventory (traffic lights, signs): rows whose type matches no rule are
   * not cameras and are skipped without a record.
   */
  onlyTypes?: boolean;
  /**
   * One record per piece of hardware (camera, flash, controller): records of the same type
   * this close together, in metres, are one site. The site keeps the first record's id and
   * fields, sits at the members' mean position, and lists every member in original.merged_ids.
   */
  mergeWithin?: number;
}

type Row = Record<string, unknown>;

const text = (v: unknown) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim());
const num = (v: unknown): number | undefined => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  const s = text(v);
  if (s === '') return undefined;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};
/** Header normalised for patterns: accents removed, lower case, single spaces. */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Resolve field patterns against the first row's keys; plain names stay as they are. */
function resolver(keys: readonly string[]) {
  return (f: Field): string => {
    if (typeof f === 'string') return f;
    const re = new RegExp(f.match);
    const k = keys.find((h) => re.test(norm(h)));
    if (!k) throw new Error(`no column matching ${f.match}`);
    return k;
  };
}

function date(v: unknown, format: 'YYYY/MM/DD' | 'DD/MM/YYYY'): string | undefined {
  const s = text(v);
  const m = format === 'YYYY/MM/DD' ? s.match(/^(\d{4})\/(\d{2})\/(\d{2})$/) : s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return undefined;
  return format === 'YYYY/MM/DD' ? `${m[1]}-${m[2]}-${m[3]}` : `${m[3]}-${m[2]}-${m[1]}`;
}

const isPair = (c: unknown): c is [number, number] =>
  Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]);

interface Item {
  row: Row;
  featureId?: unknown;
  geometry?: { type?: string; coordinates?: unknown } | null;
}

function items(spec: FeedSpec, body: string): Item[] {
  if (spec.format === 'csv') return csvRecords(body, spec.delimiter ?? ',').map((row) => ({ row }));
  const fc = JSON.parse(body) as { features?: Array<{ id?: unknown; geometry?: Item['geometry']; properties?: Row | null }> };
  return (fc.features ?? []).map((f) => ({ row: f.properties ?? {}, featureId: f.id, geometry: f.geometry ?? null }));
}

/** Parse one feed body with its spec. */
export function parseFeed(sourceId: string, spec: FeedSpec, body: string): AdapterResult {
  const result: AdapterResult = { sourceId, radars: [], rejected: [] };
  if (spec.listExcluded) result.excluded = [];
  const exclude = (sourceRecordId: string, reason: string) => (result.excluded ??= []).push({ sourceRecordId, reason });
  const list = items(spec, body);
  if (list.length === 0) return result;
  // Every key seen in the data (GeoJSON features may omit null properties).
  const keys = [...new Set(list.flatMap((x) => Object.keys(x.row)))];
  const field = resolver(keys);
  // Schema drift: a described field the data no longer has.
  const named = [
    ...spec.id,
    ...('lat' in spec.position ? [spec.position.lat, spec.position.lon] : []),
    ...('field' in spec.type ? [spec.type.field] : []),
    ...(spec.keepIf ? [spec.keepIf.field] : []),
    spec.limit, spec.road, ...(spec.location ?? []), spec.directionName?.field, spec.lane, spec.kmPlus,
    spec.inServiceSince?.field, spec.deviceType,
  ].filter((f): f is Field => f !== undefined && f !== '$id');
  const missing = named.filter((f) => {
    try {
      return !keys.includes(field(f));
    } catch {
      return true;
    }
  });
  // The position and type columns are required: a CSV without them cannot be read at all.
  if ('lat' in spec.position && spec.format === 'csv') {
    field(spec.position.lat);
    field(spec.position.lon);
  }
  if ('field' in spec.type && spec.format === 'csv') field(spec.type.field);
  if (missing.length) result.warnings = [...new Set(missing.map((f) => `field not in the data: ${typeof f === 'string' ? f : f.match}`))];
  const safeField = (f: Field) => {
    try {
      return field(f);
    } catch {
      return typeof f === 'string' ? f : '';
    }
  };
  const val = (row: Row, f: Field | undefined) => (f === undefined ? undefined : row[safeField(f)]);
  const inArea = (p: LatLon) => {
    const [a, b, c, d] = spec.area.box;
    return p.lat >= a && p.lat <= b && p.lon >= c && p.lon <= d;
  };
  const seenLines = new Set<string>();

  for (const { row, featureId, geometry } of list) {
    let id = '';
    for (const f of spec.id) {
      id = f === '$id' ? text(featureId) : text(val(row, f));
      if (id) break;
    }
    if (!id) continue;

    if (spec.onlyTypes && 'field' in spec.type) {
      const lower = text(val(row, spec.type.field)).toLowerCase();
      const upperCode = lower.toUpperCase();
      const up = spec.type.upperCase === true;
      if (!spec.type.rules.some((r) => (r.equals !== undefined ? (up ? upperCode === r.equals : lower === r.equals) : lower.includes(r.includes!)))) continue;
    }

    if (spec.keepIf && text(val(row, spec.keepIf.field)) !== spec.keepIf.equals) {
      exclude(id, spec.keepIf.reason);
      continue;
    }

    // Type
    let type: RadarType | undefined;
    let code = '';
    const typeOf = (): boolean => {
      if ('fixed' in spec.type) {
        type = spec.type.fixed;
        return true;
      }
      const raw = text(val(row, spec.type.field));
      code = spec.type.upperCase ? raw.toUpperCase() : raw;
      const lower = raw.toLowerCase();
      const upper = spec.type.upperCase === true;
      type = spec.type.rules.find((r) =>
        r.equals !== undefined ? (upper ? code === r.equals : lower === r.equals) : lower.includes(r.includes!),
      )?.type;
      if (!type) {
        result.rejected.push({ sourceRecordId: id, reason: spec.type.unknown.replace('{value}', code || (spec.type.missing ?? '')) });
        return false;
      }
      return true;
    };

    // Position
    let pointOf: LatLon | null = null;
    let lineOf: LatLon[] | null = null;
    const positionOf = (): boolean => {
      if ('lat' in spec.position) {
        const lat = num(val(row, spec.position.lat));
        const lon = num(val(row, spec.position.lon));
        if (lat !== undefined && lon !== undefined && (!spec.checkRange || (Math.abs(lat) <= 90 && Math.abs(lon) <= 180))) pointOf = { lat, lon };
      } else if (spec.position.geometry === 'line') {
        const g = geometry;
        const coords = g && (g.type === 'LineString' ? g.coordinates : g.type === 'MultiLineString' && Array.isArray(g.coordinates) ? g.coordinates[0] : null);
        if (Array.isArray(coords) && coords.length >= 2 && coords.every(isPair)) {
          lineOf = (coords as Array<[number, number]>).map(([lon, lat]) => ({ lat, lon }));
          pointOf = lineOf[lineOf.length - 1]!;
        }
      } else {
        const g = geometry;
        const c =
          g?.type === 'Point'
            ? g.coordinates
            : spec.position.geometry === 'multipoint' && g?.type === 'MultiPoint' && Array.isArray(g.coordinates)
              ? g.coordinates[0]
              : null;
        if (isPair(c)) pointOf = { lat: c[1], lon: c[0] };
      }
      if (!pointOf) {
        result.rejected.push({ sourceRecordId: id, reason: spec.missingPosition });
        return false;
      }
      return true;
    };

    if (spec.typeFirst ? !typeOf() || !positionOf() : !positionOf()) continue;
    // Assigned inside the closures above: widen the types TypeScript narrowed to null.
    const line = lineOf as LatLon[] | null;
    const point = pointOf as LatLon | null;

    if (line && spec.duplicateLine) {
      const key = JSON.stringify(line);
      if (seenLines.has(key)) {
        exclude(id, spec.duplicateLine);
        continue;
      }
      seenLines.add(key);
    }
    const ends: LatLon[] = line ? [line[0]!, line[line.length - 1]!] : [point!];
    if (!ends.every(inArea)) {
      if (spec.area.outside === 'exclude') exclude(id, spec.area.reason);
      else result.rejected.push({ sourceRecordId: id, reason: spec.area.reason });
      continue;
    }
    if (!spec.typeFirst && !typeOf()) continue;

    const radar: Radar = {
      country: spec.country,
      type: type!,
      sourceId,
      sourceRecordId: id,
      point: point!,
      direction: 'unknown',
      ...(spec.province ? { province: spec.province } : {}),
    };
    if (spec.deviceType) radar.deviceType = code;
    radar.original =
      spec.original === 'raw'
        ? (Object.fromEntries(Object.entries(row)) as Record<string, string>)
        : Object.fromEntries(Object.entries(row).map(([k, v]) => [k, text(v)]));

    const road = text(val(row, spec.road));
    if (road) radar.road = road;
    for (const f of spec.location ?? []) {
      const where = text(val(row, f));
      if (where) {
        radar.locationName = where;
        break;
      }
    }
    if (spec.directionName) {
      const s = text(val(row, spec.directionName.field));
      if (spec.directionName.pattern) {
        const m = s.match(new RegExp(spec.directionName.pattern, 'i'));
        if (m) radar.directionName = `${m[1]} ${m[2]}`;
      } else if (s) radar.directionName = s;
    }
    const lane = text(val(row, spec.lane));
    if (lane) radar.lane = lane;
    const limit = num(val(row, spec.limit));
    if (limit !== undefined) radar.speedLimitKmh = limit;
    if (spec.kmPlus) {
      const pk = text(val(row, spec.kmPlus)).match(/^(\d+)\+(\d+)$/);
      if (pk) radar.km = Number(pk[1]) + Number(pk[2]) / 1000;
    }
    if (spec.inServiceSince) {
      const since = date(val(row, spec.inServiceSince.field), spec.inServiceSince.format);
      if (since) radar.inServiceSince = since;
    }
    if (spec.sectionStart && type === spec.sectionStart.whenTypeIs) {
      const sLat = num(val(row, spec.sectionStart.lat));
      const sLon = num(val(row, spec.sectionStart.lon));
      if (sLat !== undefined && sLon !== undefined && inArea({ lat: sLat, lon: sLon })) {
        radar.sectionStart = { lat: sLat, lon: sLon };
        radar.sectionEnd = point!;
        radar.sectionLengthM = Math.round(haversineM(radar.sectionStart, point!));
      }
    }
    if (line) {
      const l: LatLon[] = line;
      let length = 0;
      for (let i = 1; i < l.length; i++) length += haversineM(l[i - 1]!, l[i]!);
      radar.sectionStart = l[0]!;
      radar.sectionEnd = point!;
      radar.sectionLengthM = Math.round(length);
    }
    result.radars.push(radar);
  }
  if (spec.mergeWithin) result.radars = mergeNearby(result.radars, spec.mergeWithin);
  return result;
}

/** Group records of the same type within `metres` of a group's first record into one site. */
function mergeNearby(radars: Radar[], metres: number): Radar[] {
  const groups: Radar[][] = [];
  for (const r of radars) {
    const g = groups.find((m) => m[0]!.type === r.type && haversineM(m[0]!.point, r.point) <= metres);
    if (g) g.push(r);
    else groups.push([r]);
  }
  return groups.map((m) => {
    const first = m[0]!;
    if (m.length === 1) return first;
    const lat = m.reduce((a, r) => a + r.point.lat, 0) / m.length;
    const lon = m.reduce((a, r) => a + r.point.lon, 0) / m.length;
    return {
      ...first,
      point: { lat: Math.round(lat * 1e7) / 1e7, lon: Math.round(lon * 1e7) / 1e7 },
      original: { ...(first.original ?? {}), merged_ids: m.map((r) => r.sourceRecordId).join(',') },
    };
  });
}
