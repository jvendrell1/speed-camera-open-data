import { csvRecords } from '../../src/csv.js';
import { haversineM } from '../../src/geo.js';
import { ES_MAD_CITY } from '../../src/sources.js';
import type { AdapterResult, LatLon, Radar } from '../../src/types.js';

/**
 * Adapter for the Ayuntamiento de Madrid speed camera list (datos.madrid.es, CC BY 4.0).
 *
 * Semicolon-separated UTF-8 CSV with a BOM; one field can span lines inside quotes.
 * Each row is one camera (one per lane where lanes are listed). "Tipo" is "Fijo" (fixed)
 * or "Radar de tramo" (section). For sections the row holds the exit camera, which is the
 * one that records the offence, with the section start in "Longitud/Latitud inicio tramo"
 * when given. "X/Y (WGS84)" are in fact UTM metres, so "Longitud"/"Latitud" are used.
 * "Sentido" is a free-text destination, kept as directionName.
 */
const num = (s: string | undefined): number | undefined => {
  if (s === undefined || s.trim() === '') return undefined;
  const n = Number(s.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

function inMadrid(p: LatLon): boolean {
  return p.lat >= 40.3 && p.lat <= 40.65 && p.lon >= -3.9 && p.lon <= -3.5;
}

const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

export function parseMadCity(csv: string): AdapterResult {
  const result: AdapterResult = { sourceId: ES_MAD_CITY.id, radars: [], rejected: [] };
  for (const row of csvRecords(csv, ';')) {
    const id = clean(row['Nº RADAR']);
    if (!id) continue;
    const lat = num(row['Latitud']);
    const lon = num(row['Longitud']);
    if (lat === undefined || lon === undefined) {
      result.rejected.push({ sourceRecordId: id, reason: 'missing coordinates' });
      continue;
    }
    const point = { lat, lon };
    if (!inMadrid(point)) {
      result.rejected.push({ sourceRecordId: id, reason: 'coordinates outside Madrid' });
      continue;
    }
    const tipo = clean(row['Tipo']).toLowerCase();
    const type = tipo === 'fijo' ? 'fixed' : tipo.includes('tramo') ? 'section' : undefined;
    if (!type) {
      result.rejected.push({ sourceRecordId: id, reason: `unknown type: ${clean(row['Tipo'])}` });
      continue;
    }
    const radar: Radar = {
      country: 'ES',
      type,
      sourceId: ES_MAD_CITY.id,
      sourceRecordId: id,
      point,
      direction: 'unknown',
      province: 'MADRID',
      original: Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v])),
    };
    const road = clean(row['Carretara o vial']);
    if (road) radar.road = road;
    const location = clean(row['Ubicacion']);
    if (location) radar.locationName = location;
    const sentido = clean(row['Sentido']);
    if (sentido) radar.directionName = sentido;
    const lane = clean(row['Carril']);
    if (lane) radar.lane = lane;
    const limit = num(row['Velocidad límite']);
    if (limit !== undefined) radar.speedLimitKmh = limit;
    const pk = clean(row['PK']).match(/^(\d+)\+(\d+)$/); // "6+700" -> 6.7 km
    if (pk) radar.km = Number(pk[1]) + Number(pk[2]) / 1000;
    if (type === 'section') {
      const sLat = num(row['Latitud inicio tramo']);
      const sLon = num(row['Longitud inicio tramo']);
      if (sLat !== undefined && sLon !== undefined && inMadrid({ lat: sLat, lon: sLon })) {
        radar.sectionStart = { lat: sLat, lon: sLon };
        radar.sectionEnd = point;
        radar.sectionLengthM = Math.round(haversineM(radar.sectionStart, point));
      }
    }
    result.radars.push(radar);
  }
  return result;
}
