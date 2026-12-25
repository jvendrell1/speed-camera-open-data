import type { Radar } from './types.js';

type Position = [number, number];

export interface RadarFeature {
  type: 'Feature';
  id: string;
  geometry: { type: 'Point'; coordinates: Position } | { type: 'LineString'; coordinates: Position[] };
  properties: Record<string, string | number | Position | Record<string, string> | null>;
}

export interface RadarFeatureCollection {
  type: 'FeatureCollection';
  features: RadarFeature[];
}

const pos = (p: { lat: number; lon: number }): Position => [p.lon, p.lat];

/**
 * GeoJSON (RFC 7946, [longitude, latitude]).
 * Fixed cameras are Points. Sections are LineStrings from start to end, with the
 * enforcement point (the section end) repeated in `enforcement_point`.
 * Features are sorted by id so unchanged data gives a byte-identical file.
 */
export function toFeatureCollection(radars: readonly Radar[]): RadarFeatureCollection {
  const features = radars.map((r): RadarFeature => {
    const geometry: RadarFeature['geometry'] =
      r.type === 'section' && r.sectionStart && r.sectionEnd
        ? { type: 'LineString', coordinates: [pos(r.sectionStart), pos(r.sectionEnd)] }
        : { type: 'Point', coordinates: pos(r.point) };
    return {
      type: 'Feature',
      id: `${r.sourceId}:${r.sourceRecordId}`,
      geometry,
      properties: {
        country: r.country,
        type: r.type,
        source: r.sourceId,
        source_record_id: r.sourceRecordId,
        enforcement_point: pos(r.point),
        section_length_m: r.sectionLengthM ?? null,
        road: r.road ?? null,
        km: r.km ?? null,
        direction: r.direction ?? 'unknown',
        direction_name: r.directionName ?? null,
        province: r.province ?? null,
        road_category: r.roadCategory ?? null,
        speed_limit_kmh: r.speedLimitKmh ?? null,
        lane: r.lane ?? null,
        location_name: r.locationName ?? null,
        device_type: r.deviceType ?? null,
        in_service_since: r.inServiceSince ?? null,
        original: r.original ?? null,
        ...(r.correction ? { correction: r.correction } : {}),
      },
    };
  });
  features.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { type: 'FeatureCollection', features };
}
