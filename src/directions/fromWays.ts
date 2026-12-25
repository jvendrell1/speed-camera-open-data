/**
 * Infer the direction of travel a camera enforces from the road it stands on.
 *
 * Only one-way ways give a direction: each half of a dual carriageway is a separate one-way way
 * in OpenStreetMap (motorways and roundabouts are one-way by default). On a two-way road the
 * camera may face either way, so no direction is inferred.
 */
export interface OsmWay {
  id: number;
  /** Way tags that matter here. */
  tags: { highway?: string; oneway?: string; junction?: string };
  /** Node positions in way order, [lat, lon]. */
  coords: Array<[number, number]>;
}

export interface InferredHeading {
  heading: number;
  wayId: number;
  distance: number;
}

const ROAD = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road)(_link)?$/;

/** +1 forward, -1 reversed, 0 two-way. */
export function onewayDirection(tags: OsmWay['tags']): 1 | -1 | 0 {
  const o = tags.oneway;
  if (o === '-1' || o === 'reverse') return -1;
  if (o === 'yes' || o === 'true' || o === '1') return 1;
  if (o === 'no' || o === 'false' || o === '0' || o === 'alternating' || o === 'reversible') return 0;
  if (tags.highway === 'motorway' || tags.highway === 'motorway_link' || tags.junction === 'roundabout') return 1;
  return 0;
}

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Local metres east/north of `o`. */
function local(o: [number, number], p: [number, number]): [number, number] {
  return [rad(p[1] - o[1]) * R * Math.cos(rad(o[0])), rad(p[0] - o[0]) * R];
}

/** Distance from `p` to segment a–b, metres, and the segment's bearing a→b. */
function segment(p: [number, number], a: [number, number], b: [number, number]) {
  const [ax, ay] = local(p, a);
  const [bx, by] = local(p, b);
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
  return { distance: Math.hypot(cx, cy), bearing: (bearing + 360) % 360 };
}

/**
 * The heading at the nearest road segment within `maxDistance` metres, if that road is one-way.
 * Two-way roads, or a one-way and a two-way road about equally close, give no heading.
 */
export function inferHeading(point: { lat: number; lon: number }, ways: readonly OsmWay[], maxDistance = 25): InferredHeading | null {
  const p: [number, number] = [point.lat, point.lon];
  let best: { d: number; bearing: number; way: OsmWay } | null = null;
  let bestTwoWay = Infinity;
  for (const w of ways) {
    if (!w.tags.highway || !ROAD.test(w.tags.highway)) continue;
    for (let i = 0; i + 1 < w.coords.length; i++) {
      const s = segment(p, w.coords[i]!, w.coords[i + 1]!);
      if (s.distance > maxDistance) continue;
      const dir = onewayDirection(w.tags);
      if (dir === 0) bestTwoWay = Math.min(bestTwoWay, s.distance);
      else if (!best || s.distance < best.d) best = { d: s.distance, bearing: dir === 1 ? s.bearing : (s.bearing + 180) % 360, way: w };
    }
  }
  if (!best) return null;
  // A two-way road at least as close (within 3 m) makes it ambiguous: leave the camera both-ways.
  if (bestTwoWay <= best.d + 3) return null;
  return { heading: Math.round(best.bearing), wayId: best.way.id, distance: Math.round(best.d * 10) / 10 };
}

export type RoadKind = 'single' | 'dual';

export interface Snap {
  /** Nearest point on a drivable road, [lat, lon]. */
  point: [number, number];
  /** Distance from the published position to that point, metres. */
  offset: number;
  /**
   * `dual`: one carriageway of a divided road (a one-way main road that is not a roundabout or
   * a slip road): the other direction runs on a separate carriageway. `single`: anything else.
   */
  road: RoadKind;
  highway: string;
  wayId: number;
  /**
   * Bearing of the road at that point, degrees from north in the way's drawing order
   * (0–360). The street's axis is this bearing or its opposite.
   */
  bearing: number;
}

const MAIN = /^(motorway|trunk|primary|secondary|tertiary)$/;

/** Nearest drivable road within `maxDistance` metres, with the road kind there. */
export function snapToRoad(point: { lat: number; lon: number }, ways: readonly OsmWay[], maxDistance = 300): Snap | null {
  const p: [number, number] = [point.lat, point.lon];
  let best: { d: number; at: [number, number]; way: OsmWay; bearing: number } | null = null;
  for (const w of ways) {
    if (!w.tags.highway || !ROAD.test(w.tags.highway)) continue;
    for (let i = 0; i + 1 < w.coords.length; i++) {
      const a = w.coords[i]!;
      const b = w.coords[i + 1]!;
      const [ax, ay] = local(p, a);
      const [bx, by] = local(p, b);
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      const d = Math.hypot(ax + t * dx, ay + t * dy);
      if (d <= maxDistance && (!best || d < best.d))
        best = { d, at: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], way: w, bearing: ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360 };
    }
  }
  if (!best) return null;
  const hw = best.way.tags.highway!;
  const dual = onewayDirection(best.way.tags) !== 0 && MAIN.test(hw) && best.way.tags.junction !== 'roundabout';
  return {
    point: [Math.round(best.at[0] * 1e6) / 1e6, Math.round(best.at[1] * 1e6) / 1e6],
    offset: Math.round(best.d * 10) / 10,
    road: dual ? 'dual' : 'single',
    highway: hw,
    wayId: best.way.id,
    bearing: Math.round(best.bearing) % 360,
  };
}
