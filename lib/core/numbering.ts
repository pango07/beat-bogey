// Courses whose greens the map has and whose hole numbers it doesn't. You say which green each hole is, once, and it plays like any other.
// The file is a golfopen/1: the greens in no order, some with the hole's line and tees (docs/COURSE_FORMAT.md, "Not numbered").
// What you say is kept as places, not as positions in the file, so a course that gets rebuilt still fits: { "7": [green lat, lon, tee lat, lon] }.
// The tee is only there when the map has no line for that green. 0 means you took back a number the map had. No browser APIs: this moves to Kotlin with core/.
import { Grid } from './pack.ts';
import { YARD, dist, lineLength, project, unproject } from './geo.ts';

const SAME = 15;   // metres: the green you picked, in a file that was built again
const TEE = 25;    // metres round the spot you gave for the tee whose boxes count as this hole's
const FAR = 1e6;   // a hole without a number is kept way off the course, so nothing can measure to it by accident
export const SHORT = 45, LONG = 720; // yards a hole can be
const six = (v) => Math.round(v * 1e6) / 1e6, at = (o, p) => { const g = unproject(o, p); return [six(g.lat), six(g.lon)]; };

export const isOpen = (json) => json.format === 'golfopen/1';
/** The par a length suggests. The player sees it with a question mark until they say. */
export const parFor = (yards) => (yards <= 235 ? 3 : yards <= 465 ? 4 : 5);

/** Which green each hole is by now: { 7: { g: which green, tee: [x, y] or null } }. The map's own numbers first, then yours on top. */
export function picks(open, mine = {}) {
  const out = {}; open.greens.forEach((g, i) => { if (g.n) out[g.n] = { g: i, tee: null, map: true }; });
  for (const [n, v] of Object.entries(mine || {})) {
    if (!(+n >= 1 && +n <= open.size)) continue; if (!Array.isArray(v) || !v.every(Number.isFinite)) { delete out[n]; continue; }
    const p = project(open.origin, v[0], v[1]); let best = -1; open.greens.forEach((g, i) => { if (dist(g.center, p) < SAME && (best < 0 || dist(g.center, p) < dist(open.greens[best].center, p))) best = i; });
    const tee = v.length > 3 ? project(open.origin, v[2], v[3]) : null; if (best < 0 || (!tee && !open.greens[best].line)) { delete out[n]; continue; } out[n] = { g: best, tee };
  }
  return out;
}
/** One hole out of its green and, where the map has no line, the spot it starts from. */
function hole(open, n, { g: i, tee }) {
  const { line, tees = [], par, si, n: _, ...green } = open.greens[i], own = !!tee || !line, L = own ? [tee, green.center] : line, yards = Math.round(lineLength(L) / YARD), p = par || parFor(yards);
  return { n, gi: i, par: p, ...(!par && { parGuess: p }), ...(si && { si }), yards: { Map: yards }, line: L, length: lineLength(L), lineSource: own ? 'player' : 'OpenStreetMap', ...(own && { straight: true }), tees: own ? open.tees.filter((t) => dist(t.c, tee) < TEE).map((t) => ({ ...t, colors: [] })) : tees.map((t) => ({ ...t, colors: [] })), green };
}
const blank = (n) => ({ n, unset: true, par: 4, parGuess: 4, yards: { Map: 0 }, line: [[FAR, FAR + 100], [FAR, FAR]], length: 100, tees: [], green: { about: true, center: [FAR, FAR], poly: [[FAR - 5, FAR - 5], [FAR + 5, FAR - 5], [FAR + 5, FAR + 5], [FAR - 5, FAR + 5]] } });

/** A pack like loadPack() gives, with open: true. Holes nobody has numbered yet are marked unset. */
export function openPack(json, mine?) {
  if (!isOpen(json) || ![9, 18].includes(json.size) || !(json.greens?.length >= json.size)) throw new Error('not a golfopen/1 file');
  const open = { ...json, greens: json.greens.map((g) => ({ ...g, grid: g.grid && new Grid(g.grid) })) }, { greens, tees, size, ...rest } = json;
  return number({ ...rest, open, elevation: new Grid(json.elevation), hills: !json.elevation.rough, holes: Array.from({ length: size }, (_, i) => blank(i + 1)) }, mine);
}
/** Fills in the holes from what has been said so far. The list stays the same one, because the screen, the GPS and the shots all hold on to it. */
export function number(pack, mine) { const P = picks(pack.open, mine); pack.holes.forEach((h, i) => { pack.holes[i] = P[i + 1] ? hole(pack.open, i + 1, P[i + 1]) : blank(i + 1); }); return pack; }
/** What to keep for a hole: its green, and the tee when it came from you. */
export const entry = (pack, gi, tee) => [...at(pack.origin, pack.open.greens[gi].center), ...(tee ? at(pack.origin, tee) : [])];
/** Whether a spot can be where a hole to this green starts. */
export const canStart = (p, green) => { const y = dist(p, green.center) / YARD; return y >= SHORT && y <= LONG; };
export const left = (pack) => pack.holes.filter((h) => h.unset).map((h) => h.n);
/** The next one without a number after this hole, going round, or 0. */
export function nextLeft(pack, n) { const N = pack.holes.length; for (let k = 1; k <= N; k++) { const m = ((n - 1 + k) % N) + 1; if (pack.holes[m - 1].unset) return m; } return 0; }
/** The ground to cut out for the 3D model, where the course file has no shape for it: a rounded strip along the line. */
export function strip(line, r = 60) {
  const [a, b] = [line[0], line.at(-1)], t = Math.atan2(b[1] - a[1], b[0] - a[0]), arc = (c, from) => Array.from({ length: 13 }, (_, i) => [c[0] + r * Math.cos(from + (i * Math.PI) / 12), c[1] + r * Math.sin(from + (i * Math.PI) / 12)]);
  return [...arc(b, t - Math.PI / 2), ...arc(a, t + Math.PI / 2)];
}
/** What's kept for all courses, checked. It can come from the browser's copy on the way to the home screen. */
export function numbersOk(all) {
  const out = {}; for (const [id, m] of Object.entries(all || {})) { const good = Object.fromEntries(Object.entries(m || {}).filter(([n, v]) => +n >= 1 && +n <= 18 && (v === 0 || (Array.isArray(v) && [2, 4].includes(v.length) && v.every((x, i) => Number.isFinite(x) && Math.abs(x) <= (i % 2 ? 180 : 90)))))); if (/^[a-z0-9-]+$/.test(id) && Object.keys(good).length) out[id] = good; } return out;
}
