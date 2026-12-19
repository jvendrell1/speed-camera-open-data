import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parseFrInterieur } from '../src/adapters/frInterieur.js';
import { decodeBody } from '../src/fetch.js';

// Synthetic fixture (see fixtures/README.md), Windows-1252 like the published file.
const csv = decodeBody(readFileSync(new URL('./fixtures/fr_interieur_SYNTHETIC.csv', import.meta.url)));

describe('Ministère de l\'Intérieur adapter', () => {
  const r = parseFrInterieur(csv);

  it('decodes Windows-1252 headers', () => expect(csv.startsWith('Numéro de radar')).toBe(true));

  it('maps every device code to its type', () =>
    expect(Object.fromEntries(r.radars.map((x) => [x.deviceType, x.type]))).toEqual({
      ETF: 'fixed',
      ETD: 'fixed',
      ETT: 'fixed',
      ETU: 'fixed',
      ETVM: 'section',
      ETFR: 'red_light',
      ETPN: 'level_crossing',
    }));

  it('keeps limit, service date and original values', () => {
    expect(r.radars[0]).toMatchObject({
      country: 'FR',
      sourceRecordId: '90001',
      point: { lat: 45.361, lon: 4.2526 },
      speedLimitKmh: 70,
      inServiceSince: '2011-10-31',
      direction: 'unknown',
    });
    expect(r.radars[0]!.original?.['Numéro de radar']).toBe('90001');
    expect(r.radars.find((x) => x.deviceType === 'ETD')!.speedLimitKmh).toBeUndefined(); // "NA"
  });

  it('publishes an ETVM section as a single point', () => {
    const s = r.radars.find((x) => x.type === 'section')!;
    expect(s.sectionStart).toBeUndefined();
    expect(s.point).toEqual({ lat: 47.2, lon: 1.5 });
  });

  it('excludes overseas records and rejects bad rows with reasons', () => {
    expect(r.excluded).toEqual([{ sourceRecordId: '90008', reason: 'outside metropolitan France (overseas territory)' }]);
    expect(r.rejected).toEqual([
      { sourceRecordId: '90009', reason: 'unknown device type: ETZ' },
      { sourceRecordId: '90010', reason: 'missing or invalid coordinates' },
    ]);
  });
});
