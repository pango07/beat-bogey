// Where your tee shots finish on one hole, over every time you've played it. No browser APIs. docs/HITTING.md, "Where your tee shots go", has the why.
//
// It only uses balls you stood at and recorded. A spot the app filled in, or a shot you took out, is never a dot.
import { YARD, dist, distToPolygon, locateOnLine, pointAlong, pointInPolygon, project } from './geo.ts';
import { ownFairways } from './scene.ts';
import { teeSpot } from './tees.ts';
import { apart } from './shots.ts';

export const RING = 5;        // tee shots on a hole before the ring and the yards mean anything
export const YEAR = 365;      // days
const EDGE = 3;               // metres: what GPS is off by, in your favour
const WIDE = 15 * YARD;       // off the line of play by more than this counts as left or right where the map has no fairway
const FAR = 365, DOUBLE = 1.3; // yards nobody drives it, and how far past your middle one means two shots measured as one. The same as hitting.ts
const TWO_THIRDS = 1.5;       // how many standard deviations round the middle hold about two in three
const middle = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; };
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;

/** A tee shot you recorded on a stored hole, or null. */
const ball = (L) => { const q = L?.s?.[1]; return q && !((q[2] || 0) & 3) ? q : null; };

/** Which holes have any, newest course first: [{ course, at, rounds, holes: { "7": how many } }]. */
export function played(shots) {
  const by = new Map(); for (const s of shots) {
    const holes = Object.entries(s.holes || {}).filter(([, L]) => ball(L)); if (!holes.length) continue;
    const c = by.get(s.course) || { course: s.course, at: 0, rounds: 0, holes: {} }; by.set(s.course, c); c.at = Math.max(c.at, s.at); c.rounds++; for (const [n] of holes) c.holes[n] = (c.holes[n] || 0) + 1;
  } return [...by.values()].sort((a, b) => b.at - a.at);
}

/** Which way a ball missed: 'hit', 'left', 'right', 'short' or 'long'. On a par 3 it's against the green, anywhere else against the fairway. */
export function where(p, hole, own) {
  if (distToPolygon(p, hole.green.poly) < EDGE) return 'hit';
  if (hole.par === 3) {
    const a = teeSpot(hole), c = hole.green.center, d = dist(a, c) || 1, u = [(c[0] - a[0]) / d, (c[1] - a[1]) / d], long = (p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1], right = (p[0] - c[0]) * u[1] - (p[1] - c[1]) * u[0];
    return Math.abs(long) > Math.abs(right) ? (long > 0 ? 'long' : 'short') : right > 0 ? 'right' : 'left';
  }
  if (own.some((f) => distToPolygon(p, f) < EDGE)) return 'hit';
  const l = locateOnLine(p, hole.line), side = l.side > 0 ? 'right' : 'left'; if (!own.length) return l.dist > WIDE ? side : 'hit';
  let first = Infinity, last = -1; for (let s = 0; s <= hole.length; s += 4) if (own.some((f) => pointInPolygon(pointAlong(hole.line, s), f))) { first = Math.min(first, s); last = s; }
  return l.dist < WIDE && l.along < first ? 'short' : l.dist < WIDE && l.along > last ? 'long' : side;
}

/**
 * Your tee shots on a hole, newest first: [{ p, yards or null, miss, at, day, round }].
 * yards needs both ends measured. When the app never saw you on the tee, the ball still counts and the distance doesn't.
 */
export function teeShots(shots, pack, n) {
  const hole = pack.holes[n - 1]; if (!hole || hole.unset) return []; const own = ownFairways(hole, pack.features.fairways), out = [];
  for (const s of shots) {
    const L = s.course === pack.id && s.holes?.[n], q = L && ball(L); if (!q) continue; const tee = L.s[0], far = Math.round(apart(tee, q)); if (far > FAR) continue;
    const p = project(pack.origin, q[0], q[1]); out.push({ p, yards: (tee[2] || 0) & 1 ? null : far, far, miss: where(p, hole, own), at: s.at, day: s.day, round: s.round });
  }
  const m = middle(out.map((q) => q.far)); return (out.length >= 4 ? out.filter((q) => q.far <= m * DOUBLE) : out).sort((a, b) => b.at - a.at).map(({ far, ...q }) => q);
}
/** The newest 5 or 10, or everything from the past year. */
export const span = (list, k, now) => (k ? list.slice(0, k) : list.filter((q) => now - q.at <= YEAR * 864e5));

/** The ring that holds about two in three of them: middle, half width and height in metres, how it's turned, and how many are really in it. null until there are enough. */
export function ring(list) {
  if (list.length < RING) return null; const c = [mean(list.map((q) => q.p[0])), mean(list.map((q) => q.p[1]))], D = list.map((q) => [q.p[0] - c[0], q.p[1] - c[1]]), n = list.length - 1;
  const xx = D.reduce((s, [x]) => s + x * x, 0) / n, yy = D.reduce((s, [, y]) => s + y * y, 0) / n, xy = D.reduce((s, [x, y]) => s + x * y, 0) / n, t = Math.atan2(2 * xy, xx - yy) / 2, h = (xx + yy) / 2, k = Math.hypot((xx - yy) / 2, xy);
  const a = Math.max(3, TWO_THIRDS * Math.sqrt(h + k)), b = Math.max(3, TWO_THIRDS * Math.sqrt(Math.max(0, h - k))), cos = Math.cos(t), sin = Math.sin(t);
  return { c, a, b, turn: t, inside: D.filter(([x, y]) => ((x * cos + y * sin) / a) ** 2 + ((y * cos - x * sin) / b) ** 2 <= 1).length };
}

/**
 * What they come to: { n, hit, miss: the side they miss on most or '', missed: how many there, usual: middle yards or null, wide: yards from far left to far right or null, ring }.
 * miss is only named when it beats every other side, so three each way says nothing.
 */
export function spread(list, hole) {
  const n = list.length, count = (k) => list.filter((q) => q.miss === k).length, sides = ['left', 'right', 'short', 'long'].map((k) => [k, count(k)] as [string, number]).sort((a, b) => b[1] - a[1]), top = sides[0][1] > sides[1][1] ? sides[0] : ['', 0] as [string, number];
  const yards = list.map((q) => q.yards).filter((y) => y !== null), R = ring(list); let wide = null;
  if (n >= 2) { const a = teeSpot(hole), m = [mean(list.map((q) => q.p[0])), mean(list.map((q) => q.p[1]))], d = dist(a, m) || 1, u = [(m[0] - a[0]) / d, (m[1] - a[1]) / d], x = list.map(({ p }) => (p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]); wide = Math.round((Math.max(...x) - Math.min(...x)) / YARD); }
  return { n, hit: count('hit'), miss: top[0], missed: top[1], usual: yards.length ? Math.round(middle(yards)) : null, wide, ring: R };
}
