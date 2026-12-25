import { csvRecords } from '../../src/csv.js';
import { ES_MAD_RED_LIGHT } from '../../src/sources.js';
import type { AdapterResult, Radar } from '../../src/types.js';

/**
 * Adapter for the Ayuntamiento de Madrid list of traffic lights with red-light cameras
 * ("Semáforos con control foto-rojo", datos.madrid.es 205193-0, CC BY 4.0).
 *
 * Semicolon-separated CSV in Windows-1252. One row per controlled junction approach:
 * `id;nombre;distrito;id_cruce;activo;fecha_denuncia;utm_x;utm_y;longitud;latitud`.
 * `longitud`/`latitud` are WGS84 degrees; rows with `activo` other than 1 are skipped.
 * No direction is published.
 */
const num = (s: string | undefined): number | undefined => {
  if (s === undefined || s.trim() === '') return undefined;
  const n = Number(s.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};
const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const inMadrid = (lat: number, lon: number) => lat >= 40.3 && lat <= 40.65 && lon >= -3.9 && lon <= -3.5;

export function parseMadRedLight(csv: string): AdapterResult {
  const result: AdapterResult = { sourceId: ES_MAD_RED_LIGHT.id, radars: [], rejected: [], excluded: [] };
  for (const row of csvRecords(csv, ';')) {
    const id = clean(row['id']);
    if (!id) continue;
    if (clean(row['activo']) !== '1') {
      result.excluded!.push({ sourceRecordId: id, reason: 'not active' });
      continue;
    }
    const lat = num(row['latitud']);
    const lon = num(row['longitud']);
    if (lat === undefined || lon === undefined) {
      result.rejected.push({ sourceRecordId: id, reason: 'missing coordinates' });
      continue;
    }
    if (!inMadrid(lat, lon)) {
      result.rejected.push({ sourceRecordId: id, reason: 'coordinates outside Madrid' });
      continue;
    }
    const radar: Radar = {
      country: 'ES',
      type: 'red_light',
      sourceId: ES_MAD_RED_LIGHT.id,
      sourceRecordId: id,
      point: { lat, lon },
      direction: 'unknown',
      province: 'MADRID',
      original: Object.fromEntries(Object.entries(row)),
    };
    const name = clean(row['nombre']);
    if (name) radar.locationName = name;
    const since = clean(row['fecha_denuncia']).match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
    if (since) radar.inServiceSince = `${since[1]}-${since[2]}-${since[3]}`;
    result.radars.push(radar);
  }
  return result;
}
