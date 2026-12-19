import { ES_CAT_SCT } from '../sources.js';
import type { AdapterResult, LatLon, Radar } from '../types.js';
import { utmToLatLon } from '../utm.js';

/**
 * Adapter for the Servei Català de Trànsit fixed speed camera list (radars.txt).
 *
 * The file is fixed-width text: a "(ETRS89)" line, a blank line, then a header
 * "Via  PK  Velocitat  X  Y" whose column offsets define the fields. X/Y are UTM zone 31N
 * (ETRS89); kilometre points and coordinates use a decimal comma. Road names may contain
 * spaces ("C-32 nord") and a PK may be a range ("1,8 -3,0"), so columns are cut by offset,
 * not split on whitespace. The file has no record id, no direction and no device type:
 * the id is derived from road + PK + coordinates, and every record is a fixed camera.
 *
 * Licence: Llicència oberta d'ús d'informació - Catalunya. The content may not be
 * altered, so every record keeps the publisher's values unchanged in `original`.
 */
const UTM_ZONE = 31;
const COLUMNS = ['Via', 'PK', 'Velocitat', 'X', 'Y'] as const;

const decimal = (s: string): number | undefined => {
  if (s.trim() === '') return undefined;
  const n = Number(s.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

function inCatalonia(p: LatLon): boolean {
  return p.lat >= 40.4 && p.lat <= 42.95 && p.lon >= 0.1 && p.lon <= 3.4;
}

export function parseCatSct(text: string): AdapterResult {
  const result: AdapterResult = { sourceId: ES_CAT_SCT.id, radars: [], rejected: [] };
  const lines = text.split(/\r?\n/);
  const headerIndex = lines.findIndex((l) => /^\s*Via\s+PK\s+Velocitat\s+X\s+Y\b/.test(l));
  if (headerIndex < 0) throw new Error('es_cat_sct: header "Via PK Velocitat X Y" not found');
  const header = lines[headerIndex]!;
  const starts = COLUMNS.map((c) => header.indexOf(c));
  const cut = (line: string, i: number) => line.slice(starts[i], i + 1 < starts.length ? starts[i + 1] : undefined).trim();

  const seen = new Map<string, number>();
  for (const line of lines.slice(headerIndex + 1)) {
    if (line.trim() === '') continue;
    const [via, pk, velocitat, x, y] = COLUMNS.map((_, i) => cut(line, i)) as [string, string, string, string, string];
    const base = `${via}|${pk}|${x}|${y}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const id = n === 1 ? base : `${base}|${n}`;

    const easting = decimal(x);
    const northing = decimal(y);
    if (!via || easting === undefined || northing === undefined) {
      result.rejected.push({ sourceRecordId: id, reason: 'missing road or coordinates' });
      continue;
    }
    const point = utmToLatLon(UTM_ZONE, easting, northing);
    if (!inCatalonia(point)) {
      result.rejected.push({ sourceRecordId: id, reason: 'coordinates are not valid UTM 31N inside Catalonia as published (not corrected)' });
      continue;
    }
    const radar: Radar = {
      country: 'ES',
      type: 'fixed',
      sourceId: ES_CAT_SCT.id,
      sourceRecordId: id,
      point,
      direction: 'unknown',
      road: via,
      province: 'CATALUNYA',
      original: { Via: via, PK: pk, Velocitat: velocitat, X: x, Y: y },
    };
    // A single PK only; ranges such as "1,8 -3,0" stay in `original`.
    const km = /^\d+(,\d+)?$/.test(pk) ? decimal(pk) : undefined;
    if (km !== undefined) radar.km = km;
    const limit = decimal(velocitat);
    if (limit !== undefined) radar.speedLimitKmh = limit;
    result.radars.push(radar);
  }
  return result;
}
