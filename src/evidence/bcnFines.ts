/**
 * Build data/es-bcn-fine-locations.geojson: where Barcelona's camera-issued fines were recorded,
 * from the Ajuntament's open fines register ("Denúncies i sancions de trànsit amb detall",
 * CC BY 4.0). Only fines issued by technical means (MITJA_IMPOSICIO = MTO) for speeding
 * (offence codes 1210, 1211, 1213, 1214) or running a red light (1438, 1504, 1505) count, over
 * the newest four quarters. The positions are the fine's address or kilometre point, not the
 * camera, so this only says a camera is working somewhere near: users mark a camera with such
 * a location within a short distance as confirmed.
 *
 * Usage: npm run build-evidence
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { csvRecords } from '../csv.js';
import { fetchBytes, USER_AGENT } from '../fetch.js';

const PACKAGE = 'https://opendata-ajuntament.barcelona.cat/data/api/3/action/package_show?id=denuncies_sancions_transit_bcn_detall';
export const SPEED_CODES = new Set(['1210', '1211', '1213', '1214']);
export const RED_LIGHT_CODES = new Set(['1438', '1504', '1505']);

export interface FineLocation {
  kind: 'speed' | 'red_light';
  lat: number;
  lon: number;
  fines: number;
  street: string;
}

/** Quarterly CSV resources ("2025_4t_..."), newest first. */
export function newestQuarters(resources: Array<{ name: string; url: string; format?: string }>, n = 4) {
  return resources
    .map((r) => ({ ...r, q: /^(\d{4})_(\d)t_/.exec(r.name) }))
    .filter((r) => r.q && (r.format ?? '').toUpperCase() === 'CSV')
    .sort((a, b) => Number(b.q![1]) * 10 + Number(b.q![2]) - (Number(a.q![1]) * 10 + Number(a.q![2])))
    .slice(0, n)
    .map(({ name, url }) => ({ name, url }));
}

/** Camera-issued speed and red-light fines grouped by position (5 decimals). */
export function fineLocations(csvs: readonly string[]): FineLocation[] {
  const byKey = new Map<string, FineLocation>();
  for (const csv of csvs)
    for (const r of csvRecords(csv)) {
      if (r['MITJA_IMPOSICIO'] !== 'MTO') continue;
      const code = r['Infraccio_Codi'] ?? '';
      const kind = SPEED_CODES.has(code) ? 'speed' : RED_LIGHT_CODES.has(code) ? 'red_light' : null;
      const lat = Number(r['Latitud_WGS84']);
      const lon = Number(r['Longitud_WGS84']);
      if (!kind || !Number.isFinite(lat) || !Number.isFinite(lon) || lat === 0) continue;
      const key = `${kind}|${lat.toFixed(5)}|${lon.toFixed(5)}`;
      const e = byKey.get(key);
      if (e) e.fines++;
      else byKey.set(key, { kind, lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)), fines: 1, street: (r['Nom_Carrer'] ?? '').trim() });
    }
  return [...byKey.values()].sort((a, b) => b.fines - a.fines);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pkg = JSON.parse((await fetchBytes(PACKAGE)).body) as { result: { resources: Array<{ name: string; url: string; format?: string }> } };
  const quarters = newestQuarters(pkg.result.resources);
  const csvs: string[] = [];
  for (const q of quarters) csvs.push((await fetchBytes(q.url)).body);
  const locations = fineLocations(csvs);
  await writeFile(
    new URL('../../data/es-bcn-fine-locations.geojson', import.meta.url),
    `${JSON.stringify({
      type: 'FeatureCollection',
      license: 'CC-BY-4.0',
      attribution: 'Contains data from Ajuntament de Barcelona (opendata-ajuntament.barcelona.cat), CC BY 4.0',
      description:
        'Positions (address or kilometre point) of camera-issued speed and red-light fines in Barcelona, newest four quarters, ' +
        'from the open fines register. Evidence that a camera works nearby; not camera positions.',
      quarters: quarters.map((q) => q.name),
      generated_by: USER_AGENT,
      generated_at: new Date().toISOString(),
      features: locations.map((l) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [l.lon, l.lat] },
        properties: { kind: l.kind, fines: l.fines, street: l.street },
      })),
    })}\n`,
  );
  console.log(`quarters ${quarters.map((q) => q.name).join(', ')}; locations ${locations.length} (speed ${locations.filter((l) => l.kind === 'speed').length}, red light ${locations.filter((l) => l.kind === 'red_light').length})`);
}
