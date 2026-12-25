import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { fineLocations, newestQuarters } from '../src/evidence/bcnFines.js';
import { feedById, parseWith } from '../src/feeds/registry.js';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('Barcelona traffic-light inventory', () => {
  const r = parseWith(feedById('es_bcn_city'), fixture('es_bcn_city_SYNTHETIC.csv'));

  it('keeps only camera elements and merges hardware of the same type within 40 m into one site', () => {
    expect(r.radars.map((x) => [x.sourceRecordId, x.type])).toEqual([
      ['900002', 'red_light'],
      ['900005', 'fixed'],
      ['900006', 'fixed'],
    ]);
    const site = r.radars[0]!;
    expect(site.original?.['merged_ids']).toBe('900002,900003');
    expect(site.point.lat).toBeCloseTo(41.3752351, 6);
    expect(site).toMatchObject({ locationName: 'Barri Inventat', inServiceSince: '2024-01-26', province: 'BARCELONA' });
  });

  it('rejects camera rows without coordinates or outside the city; other elements leave no record', () => {
    expect(r.rejected).toEqual([
      { sourceRecordId: '900007', reason: 'missing coordinates' },
      { sourceRecordId: '900008', reason: 'coordinates outside Barcelona' },
    ]);
  });
});

describe('Lleida', () => {
  const r = parseWith(feedById('es_lleida_city'), fixture('es_lleida_SYNTHETIC.geojson'));
  it('keeps active red-light cameras and radars, with the limit when given; signs leave no record', () => {
    expect(r.radars.map((x) => [x.sourceRecordId, x.type, x.speedLimitKmh])).toEqual([
      ['1', 'red_light', undefined],
      ['7', 'fixed', 50],
    ]);
    expect(r.excluded).toEqual([{ sourceRecordId: '8', reason: 'not active' }]);
    expect(r.rejected).toEqual([]);
  });
});

describe('Barcelona fine locations (evidence that a camera works)', () => {
  const head = 'Nom_Carrer,Longitud_WGS84,Latitud_WGS84,Infraccio_Codi,MITJA_IMPOSICIO';
  it('counts camera-issued speed and red-light fines by position; other fines are ignored', () => {
    const q1 = [head, 'Ronda Inventada,2.1,41.4,1211,MTO', 'Ronda Inventada,2.1,41.4,1211,MTO', 'Carrer de Prova,2.2,41.39,1505,MTO', 'Carrer X,2.15,41.38,1071,MTO', 'Carrer Y,2.15,41.38,1211,PGU'].join('\n');
    const q2 = [head, 'Ronda Inventada,2.1,41.4,1210,MTO'].join('\n');
    expect(fineLocations([q1, q2])).toEqual([
      { kind: 'speed', lat: 41.4, lon: 2.1, fines: 3, street: 'Ronda Inventada' },
      { kind: 'red_light', lat: 41.39, lon: 2.2, fines: 1, street: 'Carrer de Prova' },
    ]);
  });

  it('picks the newest four quarterly CSV files', () => {
    const r = (name: string, format = 'CSV') => ({ name, url: `u/${name}`, format });
    expect(
      newestQuarters([r('2024_4t_x.csv'), r('2025_2t_x.csv'), r('2025_1t_x.csv'), r('2025_4t_x.csv'), r('2025_3t_x.csv'), r('2025_x.json', 'JSON')]).map((x) => x.name),
    ).toEqual(['2025_4t_x.csv', '2025_3t_x.csv', '2025_2t_x.csv', '2025_1t_x.csv']);
  });
});
