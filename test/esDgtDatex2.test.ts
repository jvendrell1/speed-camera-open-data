import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parseDgtDatex2 } from '../src/adapters/esDgtDatex2.js';

// Synthetic fixture: invented values shaped like the real feed.
const xml = readFileSync(new URL('./fixtures/dgt_datex2_v1_SYNTHETIC.xml', import.meta.url), 'utf8');

describe('DGT DATEX II v1.0 adapter', () => {
  const r = parseDgtDatex2(xml);

  it('reads the publication time', () => expect(r.publicationTime).toBe('2030-01-02T03:04:05.000+01:00'));

  it('emits one record per outer predefinedLocation, not per nested geometry', () =>
    expect(r.radars.map((x) => x.sourceRecordId).sort()).toEqual(['SYN_POINT_2', 'SYN_SECTION_1']));

  it('parses a section with start, end, road, direction and length from kilometre points', () => {
    const s = r.radars.find((x) => x.sourceRecordId === 'SYN_SECTION_1')!;
    expect(s.type).toBe('section');
    expect(s.sectionStart).toEqual({ lat: 40.7, lon: -4.1 });
    expect(s.sectionEnd).toEqual({ lat: 40.72, lon: -4.13 });
    expect(s.point).toEqual(s.sectionEnd);
    expect(s.road).toBe('X-1');
    expect(s.direction).toBe('positive');
    expect(s.directionName).toBe('TESTTOWN');
    expect(s.province).toBe('TESTPROVINCE');
    expect(s.roadCategory).toBe('AUTOPISTA / AUTOVÍA');
    expect(s.km).toBe(53.126);
    expect(s.sectionLengthM).toBe(3482);
  });

  it('parses a point as a fixed camera', () => {
    const f = r.radars.find((x) => x.sourceRecordId === 'SYN_POINT_2')!;
    expect(f).toMatchObject({ type: 'fixed', point: { lat: 39.47, lon: -0.38 }, road: 'X-2', direction: 'negative', km: 202.33 });
  });

  it('rejects, never drops, unusable records', () =>
    expect(r.rejected).toEqual([
      { sourceRecordId: 'SYN_POINT_OUTSIDE', reason: 'coordinates outside Spain' },
      { sourceRecordId: 'SYN_POINT_NO_COORDS', reason: 'point without coordinates' },
    ]));
});
