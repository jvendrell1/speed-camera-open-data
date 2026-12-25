import { describe, expect, it } from 'vitest';

import { inferHeading, onewayDirection, snapToRoad, type OsmWay } from '../src/directions/fromWays.js';

// A north–south dual carriageway: the northbound half 12 m east of the southbound half.
const lat0 = 41.45;
const lon0 = 2.25;
const dLon = (m: number) => m / (111_320 * Math.cos((lat0 * Math.PI) / 180));
const dLat = (m: number) => m / 111_320;
const northbound: OsmWay = {
  id: 1,
  tags: { highway: 'motorway', oneway: 'yes' },
  coords: [
    [lat0, lon0 + dLon(6)],
    [lat0 + dLat(1000), lon0 + dLon(6)],
  ],
};
const southbound: OsmWay = {
  id: 2,
  tags: { highway: 'motorway' }, // one-way by default
  coords: [
    [lat0 + dLat(1000), lon0 - dLon(6)],
    [lat0, lon0 - dLon(6)],
  ],
};
const street: OsmWay = { id: 3, tags: { highway: 'residential' }, coords: [[lat0, lon0 + dLon(40)], [lat0 + dLat(1000), lon0 + dLon(40)]] };

describe('inferHeading', () => {
  it('a camera beside the northbound carriageway enforces northbound traffic', () => {
    const h = inferHeading({ lat: lat0 + dLat(500), lon: lon0 + dLon(10) }, [northbound, southbound]);
    expect(h).toMatchObject({ heading: 0, wayId: 1 });
  });
  it('a camera beside the southbound carriageway enforces southbound traffic', () => {
    const h = inferHeading({ lat: lat0 + dLat(500), lon: lon0 - dLon(10) }, [northbound, southbound]);
    expect(h).toMatchObject({ heading: 180, wayId: 2 });
  });
  it('a camera on a two-way street gets no direction', () => {
    expect(inferHeading({ lat: lat0 + dLat(500), lon: lon0 + dLon(42) }, [street])).toBeNull();
  });
  it('nothing within 25 m: no direction', () => {
    expect(inferHeading({ lat: lat0 + dLat(500), lon: lon0 + dLon(80) }, [northbound, southbound, street])).toBeNull();
  });
  it('oneway=-1 reverses the way', () => {
    const w: OsmWay = { ...northbound, tags: { highway: 'primary', oneway: '-1' } };
    expect(inferHeading({ lat: lat0 + dLat(500), lon: lon0 + dLon(8) }, [w])?.heading).toBe(180);
  });
  it('one-way defaults', () => {
    expect(onewayDirection({ highway: 'motorway' })).toBe(1);
    expect(onewayDirection({ highway: 'primary', junction: 'roundabout' })).toBe(1);
    expect(onewayDirection({ highway: 'primary' })).toBe(0);
    expect(onewayDirection({ highway: 'motorway', oneway: 'no' })).toBe(0);
  });
});


import { dropBothWays, type Camera } from '../src/directions/build.js';

describe('dropBothWays', () => {
  it('co-located records for opposite directions get no direction', () => {
    const cams: Camera[] = [
      { source: 's', sourceRecordId: 'a', lat: 41, lon: 2, direction: 'positive' },
      { source: 's', sourceRecordId: 'b', lat: 41.0001, lon: 2, direction: 'negative' },
      { source: 's', sourceRecordId: 'c', lat: 41.01, lon: 2, direction: 'positive' },
    ];
    const feat = (id: string) => ({ properties: { source: 's', source_record_id: id, heading_deg: 10 } });
    const kept = dropBothWays(cams, [feat('a'), feat('b'), feat('c')]);
    expect(kept.map((f) => (f.properties as { source_record_id: string }).source_record_id)).toEqual(['c']);
  });
});

describe('snapToRoad', () => {
  const at = (east: number, north = 500) => ({ lat: lat0 + dLat(north), lon: lon0 + dLon(east) });

  it('places a camera 30 m off a two-way road onto it, as a single road', () => {
    const s = snapToRoad(at(70), [street])!;
    expect(s.road).toBe('single');
    expect(s.offset).toBeCloseTo(30, 0);
    expect(s.point[1]).toBeCloseTo(lon0 + dLon(40), 6);
    expect(s.point[0]).toBeCloseTo(lat0 + dLat(500), 6);
    expect(s.bearing).toBe(0); // the street runs north
  });

  it('a carriageway of a motorway is a dual road', () => {
    const s = snapToRoad(at(10), [northbound, southbound, street])!;
    expect(s).toMatchObject({ road: 'dual', highway: 'motorway', wayId: 1 });
    expect(s.offset).toBeCloseTo(4, 0);
  });

  it('a roundabout or a slip road is not a divided road', () => {
    const ring: OsmWay = { id: 9, tags: { highway: 'primary', junction: 'roundabout' }, coords: northbound.coords };
    const ramp: OsmWay = { id: 10, tags: { highway: 'motorway_link' }, coords: northbound.coords };
    expect(snapToRoad(at(6), [ring])!.road).toBe('single');
    expect(snapToRoad(at(6), [ramp])!.road).toBe('single');
  });

  it('no drivable road within 300 m: no snap', () => {
    expect(snapToRoad(at(400), [street])).toBeNull();
    const path: OsmWay = { id: 11, tags: { highway: 'footway' }, coords: street.coords };
    expect(snapToRoad(at(41), [path])).toBeNull();
  });
});
