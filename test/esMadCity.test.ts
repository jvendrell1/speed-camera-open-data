import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parseMadCity } from '../src/adapters/esMadCity.js';

// Synthetic fixture (see fixtures/README.md).
const csv = readFileSync(new URL('./fixtures/es_mad_city_SYNTHETIC.csv', import.meta.url), 'utf8');

describe('Ayuntamiento de Madrid adapter', () => {
  const r = parseMadCity(csv);

  it('parses fixed and section cameras and rejects the rest with a reason', () => {
    expect(r.radars.map((x) => [x.sourceRecordId, x.type])).toEqual([
      ['1', 'fixed'],
      ['2', 'fixed'],
      ['3', 'section'],
    ]);
    expect(r.rejected).toEqual([
      { sourceRecordId: '4', reason: 'coordinates outside Madrid' },
      { sourceRecordId: '5', reason: 'unknown type: Móvil' },
    ]);
  });

  it('maps a fixed camera with lane, limit, direction name and kilometre point', () => {
    expect(r.radars[0]).toMatchObject({
      point: { lat: 40.47934148, lon: -3.67433808 },
      road: 'X-30',
      lane: 'Fijo carril 4',
      directionName: 'Calzada interior',
      speedLimitKmh: 90,
      km: 0.5,
      direction: 'unknown',
    });
  });

  it('reads a quoted multi-line field and builds the section from start to exit camera', () => {
    const s = r.radars[2]!;
    expect(s.original?.['PK']).toBe('Inicio: TEST A\nFin: TEST B');
    expect(s.sectionStart).toEqual({ lat: 40.387572, lon: -3.69938 });
    expect(s.sectionEnd).toEqual(s.point);
    expect(s.sectionLengthM).toBeGreaterThan(900);
    expect(s.km).toBeUndefined();
  });
});
