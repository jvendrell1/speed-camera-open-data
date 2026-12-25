import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { decodeBody } from '../src/fetch.js';
import { FEEDS, parseWith } from '../src/feeds/registry.js';
import { SOURCES } from '../src/sources.js';
// The adapters these feeds had before the registry, kept only to prove the output is unchanged.
import { parseDonostia, parseMalagaRedLight, parseSalamancaFixed, parseSalamancaSections } from './legacy/esCityGeoJson.js';
import { parseMadCity } from './legacy/esMadCity.js';
import { parseMadRedLight } from './legacy/esMadRedLight.js';
import { parsePamplona } from './legacy/esPamplona.js';
import { parseFrInterieur } from './legacy/frInterieur.js';

const bytes = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
const fixture = (name: string) => decodeBody(bytes(name));

const CASES: Array<[string, string, (body: string) => unknown]> = [
  ['es_mad_city', 'es_mad_city_SYNTHETIC.csv', parseMadCity],
  ['es_mad_red_light', 'es_mad_red_light_SYNTHETIC.csv', parseMadRedLight],
  ['es_pamplona_city', 'es_pamplona_SYNTHETIC.geojson', parsePamplona],
  ['es_malaga_red_light', 'es_malaga_red_light_SYNTHETIC.geojson', parseMalagaRedLight],
  ['es_donostia_city', 'es_donostia_SYNTHETIC.geojson', parseDonostia],
  ['es_salamanca_fixed', 'es_salamanca_fixed_SYNTHETIC.geojson', parseSalamancaFixed],
  ['es_salamanca_sections', 'es_salamanca_sections_SYNTHETIC.geojson', parseSalamancaSections],
  ['fr_interieur_fixed', 'fr_interieur_SYNTHETIC.csv', parseFrInterieur],
];

describe('generic reader gives the same output as the adapters it replaces', () => {
  for (const [id, file, legacy] of CASES)
    it(id, () => {
      const feed = FEEDS.find((f) => f.source.id === id)!;
      expect('spec' in feed.read).toBe(true);
      const body = fixture(file);
      const { warnings: _w, ...result } = parseWith(feed, body);
      expect(result).toStrictEqual(legacy(body));
    });

  it('also on edge cases: empty type, out-of-range coordinates, a feature with no properties', () => {
    const mad = 'Nº RADAR;Tipo;Latitud;Longitud\n1;;40.4;-3.7\n2;Fijo;95;-3.7\n3;Radar de tramo;40.41;-3.69\n';
    const same = (id: string, body: string, legacy: (b: string) => unknown) => {
      const { warnings: _w, ...result } = parseWith(FEEDS.find((f) => f.source.id === id)!, body);
      expect(result).toStrictEqual(legacy(body));
    };
    same('es_mad_city', mad, parseMadCity);
    const fr = 'Numéro de radar;Type de radar;Date de mise en service;VMA;Latitude;Longitude\n1;;01/01/2020;90;45;2\n2;ETF;01/01/2020;NA;95;2\n3;ETF;bad;90;45;2\n';
    same('fr_interieur_fixed', fr, parseFrInterieur);
    const gj = JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', id: 5, geometry: { type: 'Point', coordinates: [-1.97, 43.32] }, properties: null }] });
    same('es_donostia_city', gj, parseDonostia);
  });
});

describe('registry', () => {
  it('has one entry per source, with licence, attribution, coverage and a refresh status', () => {
    expect(FEEDS.map((f) => f.source.id).sort()).toEqual(SOURCES.map((s) => s.id).sort());
    for (const f of FEEDS) {
      expect(f.source.licence).not.toBe('');
      expect(f.source.attribution).not.toBe('');
      expect(f.source.url).toMatch(/^https:\/\//);
      expect(f.covers.length).toBeGreaterThan(0);
      if (f.refresh.status === 'paused') expect(f.refresh.reason).not.toBe('');
    }
  });

  it('only DGT DATEX II and the Catalan fixed-width file keep adapters of their own', () => {
    expect(FEEDS.filter((f) => 'adapter' in f.read).map((f) => f.source.id).sort()).toEqual(['es_cat_sct', 'es_dgt_datex2']);
  });

  it('a new city layer is one entry: a GeoJSON spec reads it with no new code', () => {
    const spec = {
      format: 'geojson' as const,
      country: 'ES' as const,
      id: ['ref'],
      position: { geometry: 'point' as const },
      missingPosition: 'missing coordinates',
      area: { box: [39.4, 39.55, -0.45, -0.3] as [number, number, number, number], reason: 'outside the city', outside: 'reject' as const },
      type: { field: 'kind', rules: [{ equals: 'velocidad', type: 'fixed' as const }, { equals: 'semaforo', type: 'red_light' as const }], unknown: 'unknown kind: {value}' },
      limit: 'vmax',
      location: ['calle'],
      original: 'text' as const,
    };
    const body = JSON.stringify({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'Point', coordinates: [-0.376, 39.47] }, properties: { ref: 'A1', kind: 'Semaforo', calle: 'Calle Inventada', vmax: null } },
        { type: 'Feature', geometry: { type: 'Point', coordinates: [-0.38, 39.46] }, properties: { ref: 'A2', kind: 'velocidad', calle: 'Avenida de Prueba', vmax: '50' } },
        { type: 'Feature', geometry: { type: 'Point', coordinates: [-0.38, 39.46] }, properties: { ref: 'A3', kind: 'movil' } },
      ],
    });
    const r = parseWith({ ...FEEDS[0]!, source: { ...FEEDS[0]!.source, id: 'es_new_city' }, read: { spec } }, body);
    expect(r.radars.map((x) => [x.sourceRecordId, x.type, x.speedLimitKmh, x.locationName])).toEqual([
      ['A1', 'red_light', undefined, 'Calle Inventada'],
      ['A2', 'fixed', 50, 'Avenida de Prueba'],
    ]);
    expect(r.rejected).toEqual([{ sourceRecordId: 'A3', reason: 'unknown kind: movil' }]);
  });
});

describe('schema drift', () => {
  it('warns when a described field is missing from the data, and still reads the rest', () => {
    const feed = FEEDS.find((f) => f.source.id === 'es_mad_city')!;
    const r = parseWith(feed, 'Nº RADAR;Tipo;Latitud;Longitud\n1;Fijo;40.4;-3.7\n');
    expect(r.radars).toHaveLength(1);
    expect(r.warnings).toContain('field not in the data: Velocidad límite');
  });

  it('no warnings when the layout is as described', () => {
    const feed = FEEDS.find((f) => f.source.id === 'es_mad_red_light')!;
    expect(parseWith(feed, fixture('es_mad_red_light_SYNTHETIC.csv')).warnings).toBeUndefined();
  });

  it('a CSV without its position columns cannot be read', () => {
    const feed = FEEDS.find((f) => f.source.id === 'fr_interieur_fixed')!;
    expect(() => parseWith(feed, 'Numéro;Type\n1;ETF\n')).toThrow(/latitude/);
  });
});
