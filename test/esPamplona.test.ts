import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parsePamplona } from '../src/adapters/esPamplona.js';

// Synthetic fixture (see fixtures/README.md).
const body = readFileSync(new URL('./fixtures/es_pamplona_SYNTHETIC.geojson', import.meta.url), 'utf8');

describe('Ayuntamiento de Pamplona adapter', () => {
  const r = parsePamplona(body);

  it('parses camera housings as fixed cameras and rejects the rest with a reason', () => {
    expect(r.radars.map((x) => [x.sourceRecordId, x.type])).toEqual([
      ['TEST01', 'fixed'],
      ['TEST02', 'fixed'],
    ]);
    expect(r.rejected).toEqual([
      { sourceRecordId: 'TEST03', reason: 'missing coordinates' },
      { sourceRecordId: 'TEST04', reason: 'coordinates outside Pamplona' },
    ]);
  });

  it('maps position and location, and keeps the housing type in the original fields', () => {
    expect(r.radars[0]).toMatchObject({
      point: { lat: 42.82999253, lon: -1.66448119 },
      locationName: 'Avda. Inventada - Plaza Ficticia',
      province: 'NAVARRA',
      direction: 'unknown',
    });
    expect(r.radars[0]!.original?.['COLOCACION']).toBe('poste');
  });
});
