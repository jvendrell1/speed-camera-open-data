import { describe, expect, it } from 'vitest';

import { toFeatureCollection } from '../src/geojson.js';
import type { Radar } from '../src/types.js';

const section: Radar = {
  country: 'ES',
  type: 'section',
  sourceId: 's',
  sourceRecordId: 'b',
  point: { lat: 2, lon: 20 },
  sectionStart: { lat: 1, lon: 10 },
  sectionEnd: { lat: 2, lon: 20 },
  sectionLengthM: 1000,
};
const fixed: Radar = { country: 'ES', type: 'fixed', sourceId: 's', sourceRecordId: 'a', point: { lat: 3, lon: 30 } };

describe('toFeatureCollection', () => {
  const fc = toFeatureCollection([section, fixed]);
  it('sorts features by id', () => expect(fc.features.map((f) => f.id)).toEqual(['s:a', 's:b']));
  it('writes fixed cameras as [lon, lat] Points', () =>
    expect(fc.features[0]!.geometry).toEqual({ type: 'Point', coordinates: [30, 3] }));
  it('writes sections as start-to-end LineStrings with the enforcement point', () => {
    const f = fc.features[1]!;
    expect(f.geometry).toEqual({ type: 'LineString', coordinates: [[10, 1], [20, 2]] });
    expect(f.properties).toMatchObject({ type: 'section', enforcement_point: [20, 2], section_length_m: 1000 });
  });
});
