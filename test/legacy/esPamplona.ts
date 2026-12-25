import { ES_PAMPLONA } from '../../src/sources.js';
import type { AdapterResult, Radar } from '../../src/types.js';

/**
 * Adapter for the Ayuntamiento de Pamplona fixed speed camera sites ("Control de tráfico:
 * cinemómetros", CC BY 4.0), read as GeoJSON from the city's WFS (layer
 * `SEGU_Pto_Cinemometro`, requested in EPSG:4326).
 *
 * Each feature is a camera housing ("COLOCACION": poste, lateral, túnel, báculo); the city
 * may rotate cameras between housings, so a housing is treated as a fixed camera site. No
 * direction or limit is published.
 */
interface Feature {
  id?: string;
  geometry: { type: string; coordinates: number[] } | null;
  properties: Record<string, string | number | null>;
}
const inPamplona = (lat: number, lon: number) => lat >= 42.7 && lat <= 42.9 && lon >= -1.8 && lon <= -1.5;
const text = (v: unknown) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim());

export function parsePamplona(body: string): AdapterResult {
  const result: AdapterResult = { sourceId: ES_PAMPLONA.id, radars: [], rejected: [] };
  const fc = JSON.parse(body) as { features?: Feature[] };
  for (const f of fc.features ?? []) {
    const p = f.properties ?? {};
    const id = text(p['ID_N']) || text(p['ID']) || text(f.id);
    if (!id) continue;
    const c = f.geometry?.type === 'Point' ? f.geometry.coordinates : null;
    if (!c || c.length < 2 || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) {
      result.rejected.push({ sourceRecordId: id, reason: 'missing coordinates' });
      continue;
    }
    const [lon, lat] = c as [number, number];
    if (!inPamplona(lat, lon)) {
      result.rejected.push({ sourceRecordId: id, reason: 'coordinates outside Pamplona' });
      continue;
    }
    const radar: Radar = {
      country: 'ES',
      type: 'fixed',
      sourceId: ES_PAMPLONA.id,
      sourceRecordId: id,
      point: { lat, lon },
      direction: 'unknown',
      province: 'NAVARRA',
      original: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, text(v)])),
    };
    const where = text(p['UBICACION']);
    if (where) radar.locationName = where;
    result.radars.push(radar);
  }
  return result;
}
