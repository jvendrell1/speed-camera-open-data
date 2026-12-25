import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parseDonostia, parseMalagaRedLight, parseSalamancaFixed, parseSalamancaSections } from '../src/adapters/esCityGeoJson.js';
import { SOURCES } from '../src/sources.js';

// Synthetic fixtures (see fixtures/README.md).
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('Málaga red-light cameras', () => {
  const r = parseMalagaRedLight(fixture('es_malaga_red_light_SYNTHETIC.geojson'));
  it('maps points as red_light with name and the direction text', () => {
    expect(r.radars.map((x) => [x.sourceRecordId, x.type])).toEqual([
      ['90001', 'red_light'],
      ['90002', 'red_light'],
    ]);
    expect(r.radars[0]).toMatchObject({
      point: { lat: 36.7149806, lon: -4.44834349 },
      locationName: 'Foto-Rojo Plaza Inventada, sentido este',
      directionName: 'sentido este',
      province: 'MÁLAGA',
    });
    expect(r.radars[1]!.directionName).toBe('dirección Hospital');
    expect(r.rejected).toEqual([
      { sourceRecordId: '90003', reason: 'missing coordinates' },
      { sourceRecordId: '90004', reason: 'coordinates outside the city' },
    ]);
  });
});

describe('Donostia speed cameras', () => {
  const r = parseDonostia(fixture('es_donostia_SYNTHETIC.geojson'));
  it('maps points as fixed cameras with street and limit', () => {
    expect(r.radars.map((x) => [x.sourceRecordId, x.speedLimitKmh])).toEqual([
      ['0', 30],
      ['1', 50],
    ]);
    expect(r.radars[0]).toMatchObject({ type: 'fixed', locationName: 'Kale asmatua', province: 'GIPUZKOA' });
    expect(r.rejected).toEqual([{ sourceRecordId: '2', reason: 'coordinates outside the city' }]);
  });
});

describe('Salamanca', () => {
  it('reads fixed cameras from one-point MultiPoints, ignoring the UTM-valued Latitud/Longitud fields', () => {
    const r = parseSalamancaFixed(fixture('es_salamanca_fixed_SYNTHETIC.geojson'));
    expect(r.radars.map((x) => [x.sourceRecordId, x.point, x.speedLimitKmh])).toEqual([
      ['1', { lat: 40.95233426, lon: -5.67012994 }, 50],
      ['2', { lat: 40.94945195, lon: -5.66292203 }, 30],
    ]);
    expect(r.rejected).toEqual([{ sourceRecordId: '3', reason: 'missing coordinates' }]);
  });

  it('reads sections from start to end along the line, dropping repeated lines', () => {
    const r = parseSalamancaSections(fixture('es_salamanca_sections_SYNTHETIC.geojson'));
    expect(r.radars.map((x) => x.sourceRecordId)).toEqual(['1', '2']);
    expect(r.excluded).toEqual([{ sourceRecordId: '3', reason: 'same line as another record' }]);
    const s = r.radars[1]!;
    expect(s).toMatchObject({ type: 'section', speedLimitKmh: 30, sectionStart: { lat: 40.96529924, lon: -5.68286491 } });
    expect(s.sectionEnd).toEqual(s.point);
    expect(s.sectionLengthM).toBeGreaterThan(600);
    expect(s.sectionLengthM).toBeLessThan(800);
  });
});

describe('share-alike sources', () => {
  it('each has its own licence note file and its own data file', () => {
    const sa = SOURCES.filter((s) => s.shareAlike);
    expect(sa.map((s) => s.id).sort()).toEqual(['es_donostia_city', 'es_malaga_red_light', 'es_salamanca_fixed', 'es_salamanca_sections']);
    for (const s of sa) {
      expect(readFileSync(new URL(`../data/${s.licenceFile}`, import.meta.url), 'utf8')).toContain(s.licence.split(' ')[0]);
      expect(SOURCES.filter((o) => o.output === s.output)).toHaveLength(1);
    }
  });
});
