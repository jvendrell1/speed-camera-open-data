import { haversineM } from '../../src/geo.js';
import { ES_DONOSTIA, ES_MALAGA_RED_LIGHT, ES_SALAMANCA_FIXED, ES_SALAMANCA_SECTIONS, type SourceInfo } from '../../src/sources.js';
import type { AdapterResult, LatLon, Radar, RadarType } from '../../src/types.js';

/**
 * Adapters for small city layers published as GeoJSON in WGS84 (WFS or ArcGIS REST queries).
 * Each city only differs in its field names, so one reader takes a description per city.
 */
interface Feature {
  id?: string | number;
  geometry: { type: string; coordinates: unknown } | null;
  properties: Record<string, unknown> | null;
}
interface CityLayer {
  source: SourceInfo;
  type: RadarType;
  province: string;
  /** Rough bounding box of the city: [minLat, maxLat, minLon, maxLon]. */
  box: [number, number, number, number];
  id: (p: Record<string, unknown>, f: Feature) => string;
  location?: (p: Record<string, unknown>) => string;
  limit?: (p: Record<string, unknown>) => number | undefined;
  directionName?: (p: Record<string, unknown>) => string | undefined;
}

const text = (v: unknown) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim());
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(text(v).replace(',', '.'));
  return text(v) !== '' && Number.isFinite(n) ? n : undefined;
};
const isPair = (c: unknown): c is [number, number] =>
  Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]);
/** A Point, or a MultiPoint with one point (Salamanca). */
function pointOf(g: Feature['geometry']): LatLon | null {
  if (!g) return null;
  const c = g.type === 'Point' ? g.coordinates : g.type === 'MultiPoint' && Array.isArray(g.coordinates) ? g.coordinates[0] : null;
  return isPair(c) ? { lat: c[1], lon: c[0] } : null;
}
const inBox = (p: LatLon, b: CityLayer['box']) => p.lat >= b[0] && p.lat <= b[1] && p.lon >= b[2] && p.lon <= b[3];

function original(p: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, text(v)]));
}

function readPoints(body: string, layer: CityLayer): AdapterResult {
  const result: AdapterResult = { sourceId: layer.source.id, radars: [], rejected: [] };
  for (const f of (JSON.parse(body) as { features?: Feature[] }).features ?? []) {
    const p = f.properties ?? {};
    const id = layer.id(p, f);
    if (!id) continue;
    const point = pointOf(f.geometry);
    if (!point) {
      result.rejected.push({ sourceRecordId: id, reason: 'missing coordinates' });
      continue;
    }
    if (!inBox(point, layer.box)) {
      result.rejected.push({ sourceRecordId: id, reason: 'coordinates outside the city' });
      continue;
    }
    const radar: Radar = {
      country: 'ES',
      type: layer.type,
      sourceId: layer.source.id,
      sourceRecordId: id,
      point,
      direction: 'unknown',
      province: layer.province,
      original: original(p),
    };
    const where = layer.location?.(p);
    if (where) radar.locationName = where;
    const limit = layer.limit?.(p);
    if (limit !== undefined) radar.speedLimitKmh = limit;
    const towards = layer.directionName?.(p);
    if (towards) radar.directionName = towards;
    result.radars.push(radar);
  }
  return result;
}

/**
 * Ayuntamiento de Málaga, "Foto-rojo" (red-light cameras). The direction is only given as
 * text ("sentido este", "dirección Hospital Clínico"), kept as directionName.
 */
export function parseMalagaRedLight(body: string): AdapterResult {
  return readPoints(body, {
    source: ES_MALAGA_RED_LIGHT,
    type: 'red_light',
    province: 'MÁLAGA',
    box: [36.6, 36.85, -4.65, -4.25],
    id: (p, f) => text(p['ID']) || text(f.id),
    location: (p) => text(p['NOMBRE']) || text(p['DIRECCION']),
    directionName: (p) => {
      const m = text(p['DESCRIPCION']).match(/(sentido|direcci[oó]n)\s+(.+)$/i);
      return m ? `${m[1]} ${m[2]}` : undefined;
    },
  });
}

/** Ayuntamiento de Donostia / San Sebastián, layer "Radarra" (speed cameras, with limit). */
export function parseDonostia(body: string): AdapterResult {
  return readPoints(body, {
    source: ES_DONOSTIA,
    type: 'fixed',
    province: 'GIPUZKOA',
    box: [43.25, 43.35, -2.1, -1.88],
    id: (p, f) => text(p['FID']) || text(f.id),
    location: (p) => text(p['IzenKalea']),
    limit: (p) => num(p['Abiadura']),
  });
}

/** Ayuntamiento de Salamanca, "Radares fijos" (with limit). "Latitud"/"Longitud" hold UTM metres; the geometry is used. */
export function parseSalamancaFixed(body: string): AdapterResult {
  return readPoints(body, {
    source: ES_SALAMANCA_FIXED,
    type: 'fixed',
    province: 'SALAMANCA',
    box: [40.9, 41.02, -5.75, -5.58],
    id: (p, f) => text(p['fid']) || text(f.id),
    location: (p) => text(p['Ubicación']),
    limit: (p) => num(p['vmax']),
  });
}

/**
 * Ayuntamiento de Salamanca, "Radar de tramo" (average-speed sections) as line strings, start
 * to end in drawing order. The layer repeats each section; repeats of the same line are dropped.
 */
export function parseSalamancaSections(body: string): AdapterResult {
  const source = ES_SALAMANCA_SECTIONS;
  const result: AdapterResult = { sourceId: source.id, radars: [], rejected: [], excluded: [] };
  const seen = new Set<string>();
  for (const f of (JSON.parse(body) as { features?: Feature[] }).features ?? []) {
    const p = f.properties ?? {};
    const id = text(p['fid']) || text(f.id);
    if (!id) continue;
    const g = f.geometry;
    const line = g && (g.type === 'LineString' ? g.coordinates : g.type === 'MultiLineString' && Array.isArray(g.coordinates) ? g.coordinates[0] : null);
    if (!Array.isArray(line) || line.length < 2 || !line.every(isPair)) {
      result.rejected.push({ sourceRecordId: id, reason: 'missing line geometry' });
      continue;
    }
    const key = JSON.stringify(line);
    if (seen.has(key)) {
      result.excluded!.push({ sourceRecordId: id, reason: 'same line as another record' });
      continue;
    }
    seen.add(key);
    const pts = (line as Array<[number, number]>).map(([lon, lat]) => ({ lat, lon }));
    const start = pts[0]!;
    const end = pts[pts.length - 1]!;
    if (![start, end].every((q) => inBox(q, [40.9, 41.02, -5.75, -5.58]))) {
      result.rejected.push({ sourceRecordId: id, reason: 'coordinates outside the city' });
      continue;
    }
    let length = 0;
    for (let i = 1; i < pts.length; i++) length += haversineM(pts[i - 1]!, pts[i]!);
    const radar: Radar = {
      country: 'ES',
      type: 'section',
      sourceId: source.id,
      sourceRecordId: id,
      point: end,
      sectionStart: start,
      sectionEnd: end,
      sectionLengthM: Math.round(length),
      direction: 'unknown',
      province: 'SALAMANCA',
      original: original(p),
    };
    const limit = num(p['VMAX']);
    if (limit !== undefined) radar.speedLimitKmh = limit;
    result.radars.push(radar);
  }
  return result;
}
