import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parseMadRedLight } from '../src/adapters/esMadRedLight.js';
import { decodeBody } from '../src/fetch.js';

// Synthetic fixture (see fixtures/README.md), Windows-1252 like the published file.
const csv = decodeBody(readFileSync(new URL('./fixtures/es_mad_red_light_SYNTHETIC.csv', import.meta.url)));

describe('Ayuntamiento de Madrid red-light camera adapter', () => {
  const r = parseMadRedLight(csv);

  it('keeps active cameras as red_light, skips inactive ones and rejects the rest with a reason', () => {
    expect(r.radars.map((x) => [x.sourceRecordId, x.type])).toEqual([
      ['901', 'red_light'],
      ['902', 'red_light'],
    ]);
    expect(r.excluded).toEqual([{ sourceRecordId: '903', reason: 'not active' }]);
    expect(r.rejected).toEqual([
      { sourceRecordId: '904', reason: 'missing coordinates' },
      { sourceRecordId: '905', reason: 'coordinates outside Madrid' },
    ]);
  });

  it('maps position, name (decoded from Windows-1252) and the enforcement start date', () => {
    expect(r.radars[0]).toMatchObject({
      country: 'ES',
      point: { lat: 40.4300319733, lon: -3.7109220647 },
      locationName: 'CALLE INVENTADA - PLAZA FICTICIA',
      inServiceSince: '2016-09-26',
      direction: 'unknown',
      province: 'MADRID',
    });
    expect(r.radars[1]!.locationName).toBe('AVDA. DE PRUEBA, 32');
    expect(r.radars[0]!.speedLimitKmh).toBeUndefined();
  });
});
