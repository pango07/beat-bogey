// Plane geometry on local metres. x is east, y is north, both from the pack's origin.
// No browser APIs in core/: this folder is what gets ported to Kotlin.

/** Metres east and north of the course's origin. */
export type Point = number[];
export type Origin = { lat: number; lon: number; mPerDegLat: number; mPerDegLon: number };

export const YARD = 0.9144;
export const toYards = (m: number) => m / YARD;

/** Latitude/longitude to local metres, using the scale stored in the course file. */
export function project(origin: Origin, lat: number, lon: number): Point {
  return [(lon - origin.lon) * origin.mPerDegLon, (lat - origin.lat) * origin.mPerDegLat];
}
export function unproject(origin: Origin, [x, y]: Point) {
  return { lat: origin.lat + y / origin.mPerDegLat, lon: origin.lon + x / origin.mPerDegLon };
}

export const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function pointInPolygon([x, y]: Point, poly: Point[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function nearestOnSegment(p: Point, a: Point, b: Point) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  const q: Point = [a[0] + t * dx, a[1] + t * dy];
  return { point: q, t, dist: dist(p, q) };
}

/** Distance to the outline, or 0 when inside. */
export function distToPolygon(p: Point, poly: Point[]) {
  if (pointInPolygon(p, poly)) return 0;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) best = Math.min(best, nearestOnSegment(p, poly[i], poly[(i + 1) % poly.length]).dist);
  return best;
}

export function lineLength(line: Point[]) {
  let s = 0;
  for (let i = 1; i < line.length; i++) s += dist(line[i - 1], line[i]);
  return s;
}

/** Closest place on a path: along = metres from its start, side = + right of play, - left. */
export function locateOnLine(p: Point, line: Point[]) {
  let best: { point: Point; dist: number; along: number; side: number } | null = null, s = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], len = dist(a, b), n = nearestOnSegment(p, a, b);
    if (!best || n.dist < best.dist) {
      const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      best = { point: n.point, dist: n.dist, along: s + n.t * len, side: cross > 0 ? -n.dist : n.dist };
    }
    s += len;
  }
  return best;
}

export function pointAlong(line: Point[], d: number): Point {
  if (d <= 0) return line[0];
  for (let i = 1; i < line.length; i++) {
    const l = dist(line[i - 1], line[i]);
    if (d <= l) return [line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * d) / l, line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * d) / l];
    d -= l;
  }
  return line[line.length - 1];
}

/** Where the ray from `from` through `through` crosses the outline, nearest and farthest. */
export function rayThroughPolygon(from: Point, through: Point, poly: Point[]) {
  const d = dist(from, through);
  if (d < 1e-6) return null;
  const ux = (through[0] - from[0]) / d, uy = (through[1] - from[1]) / d, hits: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ca = ux * (a[1] - from[1]) - uy * (a[0] - from[0]), cb = ux * (b[1] - from[1]) - uy * (b[0] - from[0]);
    if (ca > 0 === cb > 0) continue;
    const t = ca / (ca - cb), x = a[0] + t * (b[0] - a[0]), y = a[1] + t * (b[1] - a[1]);
    hits.push(ux * (x - from[0]) + uy * (y - from[1]));
  }
  const ahead = hits.filter((h) => h > 0).sort((p, q) => p - q);
  if (!ahead.length) return null;
  const at = (h: number): Point => [from[0] + ux * h, from[1] + uy * h];
  const near = ahead[0], far = ahead[ahead.length - 1];
  return { near, far, nearPoint: at(near), farPoint: at(far) };
}
