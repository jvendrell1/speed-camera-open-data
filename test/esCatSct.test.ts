import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parseCatSct } from '../src/adapters/esCatSct.js';

// Synthetic fixture (see fixtures/README.md).
const text = readFileSync(new URL('./fixtures/es_cat_sct_SYNTHETIC.txt', import.meta.url), 'utf8');

describe('Servei Català de Trànsit adapter', () => {
  const r = parseCatSct(text);

  it('reads every data row and rejects, never drops, bad ones', () => {
    expect(r.radars).toHaveLength(5);
    expect(r.rejected).toEqual([{ sourceRecordId: 'X-5|10|900000,0000|4580000,0000', reason: 'coordinates are not valid UTM 31N inside Catalonia as published (not corrected)' }]);
  });

  it('cuts columns by header offset, keeping road names with spaces', () => {
    const nord = r.radars.find((x) => x.road === 'X-2 nord')!;
    expect(nord).toMatchObject({ type: 'fixed', km: 85, speedLimitKmh: 120, direction: 'unknown' });
  });

  it('converts UTM 31N to WGS84', () => {
    const x1 = r.radars.find((x) => x.road === 'X-1')!;
    expect(x1.point.lat).toBeCloseTo(41.55, 1);
    expect(x1.point.lon).toBeCloseTo(0.45, 1);
    expect(x1.km).toBe(445.35);
  });

  it('reads a PK range as an average-speed section: start point and length, no guessed end', () => {
    const range = r.radars.find((x) => x.road === 'X-3cc')!;
    expect(range).toMatchObject({ type: 'section', km: 1.8, sectionLengthM: 1200, direction: 'positive' });
    expect(range.sectionStart).toEqual(range.point);
    expect(range.sectionEnd).toBeUndefined();
    expect(range.original).toEqual({ Via: 'X-3cc', PK: '1,8 -3,0', Velocitat: '90', X: '431016,9542', Y: '4590851,6618' });
  });

  it('gives identical rows distinct, stable ids', () => {
    const ids = r.radars.filter((x) => x.road === 'X-4').map((x) => x.sourceRecordId);
    expect(ids).toEqual(['X-4|18,5|430500,0000|4580000,0000', 'X-4|18,5|430500,0000|4580000,0000|2']);
  });
});

describe('known lost decimal points', () => {
  const file = [
    '(ETRS89)',
    '',
    'Via       PK              Velocitat X              Y',
    'B-10      18,5            80        42552972       457695385',
    'B-10      18,5            80        42552972       457695385',
    'C-16      2,103-5,148     80        42617478       42412504',
    '',
  ].join('\n');
  const r = parseCatSct(file);

  it('restores the decimal point of a listed record (and its repeat), keeping the published values', () => {
    expect(r.radars.map((x) => x.sourceRecordId)).toEqual(['B-10|18,5|42552972|457695385', 'B-10|18,5|42552972|457695385|2']);
    const p = r.radars[0]!;
    expect(p.point.lat).toBeCloseTo(41.3406, 3);
    expect(p.point.lon).toBeCloseTo(2.1099, 3);
    expect(p.original).toMatchObject({ X: '42552972', Y: '457695385' });
    expect(p.correction).toMatch(/decimal point restored/);
  });

  it('leaves other invalid rows rejected', () => {
    expect(r.rejected.map((x) => x.sourceRecordId)).toEqual(['C-16|2,103-5,148|42617478|42412504']);
  });
});
