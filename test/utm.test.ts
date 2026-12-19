import { describe, expect, it } from 'vitest';

import { haversineM } from '../src/geo.js';
import { utmToLatLon } from '../src/utm.js';

describe('utmToLatLon', () => {
  it('matches a pair published by Ayuntamiento de Madrid to within a metre (zone 30)', () => {
    // Same record in the official file: X 442843.00, Y 4481180.00 -> -3.67433808, 40.47934148.
    const p = utmToLatLon(30, 442843, 4481180);
    expect(haversineM(p, { lat: 40.47934148, lon: -3.67433808 })).toBeLessThan(1);
  });
  it('returns the central meridian at the false easting', () => {
    expect(utmToLatLon(31, 500000, 4600000).lon).toBeCloseTo(3, 6);
  });
});
