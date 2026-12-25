import { csvRecords } from '../../src/csv.js';
import { FR_INTERIEUR } from '../../src/sources.js';
import type { AdapterResult, LatLon, Radar, RadarType } from '../../src/types.js';

/**
 * Adapter for "Liste des radars fixes en France" (Ministère de l'Intérieur, data.gouv.fr,
 * Licence Ouverte 2.0).
 *
 * Semicolon CSV (published in Windows-1252), one row per device:
 *   Numéro de radar; Type de radar; Date de mise en service; VMA; Latitude; Longitude
 * Device codes and how they map:
 *   ETF  fixed speed camera                      -> fixed
 *   ETD  "discriminant" speed camera (cars/HGVs) -> fixed
 *   ETT  "tourelle" speed camera (multi-lane)    -> fixed
 *   ETU  urban camera                            -> fixed
 *   ETVM average speed ("vitesse moyenne")       -> section (one published point, no start/end)
 *   ETFR red light ("feu rouge")                 -> red_light
 *   ETPN level crossing ("passage à niveau")     -> level_crossing
 * Unknown codes are rejected, not guessed. Overseas territories are excluded (counted).
 */
const TYPES: Record<string, RadarType> = {
  ETF: 'fixed',
  ETD: 'fixed',
  ETT: 'fixed',
  ETU: 'fixed',
  ETVM: 'section',
  ETFR: 'red_light',
  ETPN: 'level_crossing',
};

/** Header names normalised: accents removed, lower case, single spaces. */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const num = (s: string | undefined): number | undefined => {
  if (s === undefined || s.trim() === '') return undefined;
  const n = Number(s.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

function isMetropolitan(p: LatLon): boolean {
  // Mainland France and Corsica.
  return p.lat >= 41.2 && p.lat <= 51.3 && p.lon >= -5.3 && p.lon <= 9.7;
}

/** "31/10/2011 00:00" -> "2011-10-31". */
function isoDate(s: string | undefined): string | undefined {
  const m = (s ?? '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
}

export function parseFrInterieur(csv: string): AdapterResult {
  const result: AdapterResult = { sourceId: FR_INTERIEUR.id, radars: [], rejected: [], excluded: [] };
  const rows = csvRecords(csv, ';');
  if (rows.length === 0) return result;

  const headers = Object.keys(rows[0]!);
  const col = (pattern: RegExp) => {
    const h = headers.find((k) => pattern.test(norm(k)));
    if (!h) throw new Error(`fr_interieur_fixed: no column matching ${pattern}`);
    return h;
  };
  const cId = col(/^numero/);
  const cType = col(/^type/);
  const cDate = col(/^date/);
  const cVma = col(/^vma/);
  const cLat = col(/^latitude/);
  const cLon = col(/^longitude/);

  for (const row of rows) {
    const id = row[cId] ?? '';
    if (!id) continue;
    const code = (row[cType] ?? '').toUpperCase();
    const type = TYPES[code];
    if (!type) {
      result.rejected.push({ sourceRecordId: id, reason: `unknown device type: ${code || 'missing'}` });
      continue;
    }
    const lat = num(row[cLat]);
    const lon = num(row[cLon]);
    if (lat === undefined || lon === undefined || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      result.rejected.push({ sourceRecordId: id, reason: 'missing or invalid coordinates' });
      continue;
    }
    const point = { lat, lon };
    if (!isMetropolitan(point)) {
      result.excluded!.push({ sourceRecordId: id, reason: 'outside metropolitan France (overseas territory)' });
      continue;
    }
    const radar: Radar = {
      country: 'FR',
      type,
      sourceId: FR_INTERIEUR.id,
      sourceRecordId: id,
      point,
      direction: 'unknown',
      deviceType: code,
      original: { ...row },
    };
    const vma = num(row[cVma]); // "NA" -> no limit
    if (vma !== undefined) radar.speedLimitKmh = vma;
    const since = isoDate(row[cDate]);
    if (since) radar.inServiceSince = since;
    result.radars.push(radar);
  }
  return result;
}
