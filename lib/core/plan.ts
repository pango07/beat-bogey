// The game plan: the way to play a hole that most often ends in bogey or better, with your clubs. No browser APIs: this moves to Kotlin with core/.
//
// Bogey gives you one more shot than par does, so the plan is about using it: which clubs get you on in par less one, away from the trouble the map knows.
// It tries every club from every 7 metres of the hole, with the misses people who shoot 90 to 110 really have, and keeps what works out best.
// Those misses are ordinary ones, not yours, so the app never shows a chance or a percentage. docs/COACH.md has the numbers and where they come from.
import { YARD, dist, distToPolygon, lineLength, locateOnLine, pointAlong, pointInPolygon } from './geo.ts';

const CELL = 3, ROOM = 75, STEP = 7; // metres: the map's cells, how far beside the line it reaches, and between the spots a plan is worked out from
const GREEN = 1, WATER = 2, SAND = 3, SHORT = 4, ROUGH = 5, FAR = 6; // what's under a ball
const COST = { [SHORT]: 0, [ROUGH]: 0.12, [SAND]: 0.4, [FAR]: 0.5 };  // how much of a stroke a bad spot takes off the next shot
const WIDE = 38;      // metres off the line that count as out of position when the map has no fairway there
export const CHIP = 50; // yards: closer than this it's a chip or a pitch, not a club to pick
const Z = [-1.47, -0.79, -0.37, 0, 0.37, 0.79, 1.47]; // seven equal slices of a spread
/** How many shots are caught badly. A long club off the grass is the hardest shot there is for most people, and that's what makes the plan easy or not. */
const DUFF = { tee: 0.14, wood: 0.34, hybrid: 0.24, long: 0.28, middle: 0.2, short: 0.15, touch: 0.16 };
const sort = (n) => (/Driver|wood/.test(n) ? 'wood' : /hybrid/.test(n) ? 'hybrid' : /[345] iron/.test(n) ? 'long' : /[67] iron/.test(n) ? 'middle' : n ? 'short' : 'touch');
const wide = (n) => (/Driver|wood/.test(n) ? 0.12 : /hybrid|[34] iron/.test(n) ? 0.11 : 0.1); // how far off line, as a share of the shot
const TIE = 0.02;     // plans this close are as good as each other
/** What a finish is worth, by strokes to spare against bogey. A bogey is the goal, a par is a bit better, and a double isn't the end of the world. */
const worth = (spare) => (spare > 0 ? 1.15 : spare === 0 ? 1 : spare === -1 ? 0.5 : spare === -2 ? 0.2 : 0);
/** Chance to be down in n putts or fewer from so many metres, for somebody who shoots in the 90s. */
export function putts(n, m) { const ft = Math.max(1, m / 0.3048), one = 1 / (1 + (ft / 5.8) ** 1.7), three = 1 / (1 + (85 / ft) ** 1.7); return n < 1 ? 0 : n === 1 ? one : n === 2 ? Math.max(one, 1 - three) : n === 3 ? 1 - three * 0.1 : 1; }

/** Like locateOnLine, without the parts nobody needs here: this runs for every cell. */
function nearLine([x, y]: number[], L) { let m = Infinity, along = 0, s = 0; for (let i = 1; i < L.length; i++) { const [ax, ay] = L[i - 1], dx = L[i][0] - ax, dy = L[i][1] - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), ex = ax + t * dx - x, ey = ay + t * dy - y, q = ex * ex + ey * ey, len = Math.sqrt(l2); if (q < m) { m = q; along = s + t * len; } s += len; } return { dist: Math.sqrt(m), along }; }
/** The ground around one hole, as cells, so looking up a spot costs nothing. */
class Ground {
  declare go: any; declare kind: any; declare mapped: any; declare nx: any; declare ny: any; declare total: any; declare x0: any; declare y0: any;
  constructor(hole, F) {
    const L = hole.line, xs = [...L, ...hole.green.poly].map((p) => p[0]), ys = [...L, ...hole.green.poly].map((p) => p[1]); this.total = lineLength(L);
    this.x0 = Math.min(...xs) - ROOM; this.y0 = Math.min(...ys) - ROOM; this.nx = Math.ceil((Math.max(...xs) + ROOM - this.x0) / CELL); this.ny = Math.ceil((Math.max(...ys) + ROOM - this.y0) / CELL);
    const box = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; }, x1 = this.x0 + this.nx * CELL, y1 = this.y0 + this.ny * CELL;
    const near = (l) => l.map((p) => ({ p, b: box(p) })).filter(({ b }) => b[0] < x1 && b[2] > this.x0 && b[1] < y1 && b[3] > this.y0), hit = (l, q) => l.some(({ p, b }) => q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3] && pointInPolygon(q, p));
    const wet = near(F.water.map((w) => w.poly)), sand = near(F.bunkers), cut = near(F.fairways), creeks = near(F.streams), kind = (this.kind = new Uint8Array(this.nx * this.ny)), go = (this.go = new Float32Array(this.nx * this.ny)); this.mapped = cut.length > 0;
    for (let j = 0, k = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++, k++) {
      const q = [this.x0 + (i + 0.5) * CELL, this.y0 + (j + 0.5) * CELL], l = nearLine(q, L), left = this.total - l.along, d = dist(q, hole.green.center);
      go[k] = left < 1 || d < 90 ? d : Math.max(left, Math.min(d, left + l.dist)); // past the last bend it's simply how far away you are
      if (l.dist > ROOM + CELL) { kind[k] = FAR; continue; } if (d < 60 && distToPolygon(q, hole.green.poly) < 0.5) { kind[k] = GREEN; continue; }
      if (hit(wet, q)) kind[k] = WATER; else if (hit(sand, q)) kind[k] = SAND; else if (hit(cut, q)) kind[k] = SHORT; else kind[k] = l.dist > WIDE && d > 60 ? FAR : this.mapped || d < 40 ? ROUGH : SHORT;
    }
    for (const { p } of creeks) for (let i = 1; i < p.length; i++) { const n = Math.ceil(dist(p[i - 1], p[i])); for (let s = 0; s <= n; s++) { const k = this.at(p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * s) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * s) / n); if (k >= 0 && kind[k] !== GREEN) kind[k] = WATER; } }
  }
  at(x, y) { const i = Math.floor((x - this.x0) / CELL), j = Math.floor((y - this.y0) / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? -1 : j * this.nx + i; }
}
const grounds = new WeakMap(); // one per hole, for as long as the course is open
const groundOf = (hole, F) => { let g = grounds.get(hole); if (!g || g.of !== hole.line) { g = new Ground(hole, F); g.of = hole.line; grounds.set(hole, g); } return g; };

/** The spot on the line of play a straight shot of m metres from p gets to, or the middle of the green when that's closer. */
function ahead(p, hole, m, total) {
  const c = hole.green.center; if (dist(p, c) <= m * 1.08) return null; let s = locateOnLine(p, hole.line).along; while (s < total && dist(pointAlong(hole.line, s), p) < m) s += 1; return pointAlong(hole.line, Math.min(s, total));
}

/**
 * bag: from bagFor(), longest first. from: where you're hitting. used: strokes so far. extra(a, b): metres a shot plays longer, hill and wind in it. tee: this shot is off a tee.
 * Returns { on, goal, steps: [{ club, name, yards, from, to, side, green?, chip?, left }] } or null when there aren't enough clubs to say.
 * on: how many strokes it takes to be on the green, the ones you've had included. goal: how many bogey allows for that. side: -1 or 1 when it's worth favouring the left or the right.
 */
export function plan({ hole, features, bag, from, used = 0, tee = used === 0, extra = (_a: number[], _b: number[]) => 0 }) {
  if (!bag.length) return null; const G = groundOf(hole, features), { total } = G, center = hole.green.center, N = Math.ceil((total + 40) / STEP), short = bag.at(-1), limit = hole.par + 1;
  /** Every place a shot can end, as [weight, node, share of a stroke lost, metres from the hole if it's on the green]. */
  const spread = (p, to, club, off?) => {
    const full = club.name !== '', d = dist(p, to) || 1, ux = (to[0] - p[0]) / d, uy = (to[1] - p[1]) / d, mean = full ? club.yards * YARD - extra(p, to) : d, fly = full ? (club.carry / club.yards) : 0.75, run = full ? Math.max(0, (club.stop - club.yards) * YARD) : 0;
    const sl = full ? mean * 0.095 : 2.5 + mean * 0.13, sw = full ? mean * wide(club.name) : 1.8 + mean * 0.08, duff = off && full ? DUFF.tee : DUFF[sort(club.name)], out = [];
    const ball = (w, fw, fly, side, run) => {
      const x = p[0] + ux * fw - uy * side, y = p[1] + uy * fw + ux * side; let k = G.at(x, y), kind = k < 0 ? FAR : G.kind[k];
      for (let s = fly; s < fw + run; s += CELL) { const q = G.at(p[0] + ux * s - uy * side, p[1] + uy * s + ux * side); if (q >= 0 && G.kind[q] === GREEN && s < fw) break; if (q >= 0 && (G.kind[q] === WATER || (G.kind[q] === SAND && s < fw))) { k = q; kind = G.kind[q]; break; } }
      if (kind === GREEN) { out.push([w, -1, 0, dist([x, y], center)]); return; }
      let go = k < 0 ? Math.max(dist([x, y], center), 60) : G.go[k]; if (kind === WATER) { for (let s = fw; s > 0; s -= CELL) { const q = G.at(p[0] + ux * s - uy * side, p[1] + uy * s + ux * side); if (q >= 0 && G.kind[q] !== WATER && s < fly + 1) { go = G.go[q]; break; } } }
      out.push([w, Math.min(N, Math.max(0, Math.round(go / STEP))), kind === WATER ? 1 : COST[kind], 0]);
    };
    for (const a of Z) { for (const b of Z) ball((1 - duff) / 49, mean + a * sl, (mean + a * sl) * fly, b * sw, run); if (a === Z[1] || a === 0 || a === Z[5]) ball(duff / 3, mean * (full ? 0.66 : 0.4), mean * (full ? 0.3 : 0.05), (a * sw) / 1.5, 0); }
    return out;
  };
  const touch = { name: '' };
  /** Nobody plays from a pond or to a bunker. When the line on the map runs through one, the spot moves to the nearest good ground beside it. */
  const under = (q) => { const k = G.at(q[0], q[1]); return k < 0 ? FAR : G.kind[k]; }, beside = (q) => {
    if (under(q) !== WATER && under(q) !== SAND) return q; const a = locateOnLine(q, hole.line).along, u = pointAlong(hole.line, Math.max(0, a - 4)), v = pointAlong(hole.line, Math.min(total, a + 4)), e = dist(u, v) || 1;
    for (let o = 4; o <= 60; o += 4) for (const w of [o, -o]) { const t = [q[0] + ((v[1] - u[1]) / e) * w, q[1] - ((v[0] - u[0]) / e) * w]; if (under(t) !== WATER && under(t) !== SAND) return t; } return q;
  };
  const choices = (p, d, off, sides) => {
    const l = [], wet = [], add = (club, to, side) => l.push({ club, to, side, out: spread(p, to, club, off) }); if (d <= short.yards * YARD) l.push({ club: touch, to: center, side: 0, out: spread(p, center, touch) });
    for (const c of bag) { if (c.name === 'Driver' && !off && bag.length > 1) continue; const m = c.yards * YARD, mid = ahead(p, hole, m - extra(p, center) * Math.min(1, m / d), total), to = mid && (under(mid) === WATER ? null : beside(mid)); if (mid && !to) { wet.push([c, mid]); continue; } if (!to) { if (m < d * 1.3) add(c, center, 0); continue; } add(c, to, 0); if (!sides) continue; const e = dist(p, to) || 1, w = Math.min(11, e * 0.06); for (const s of [-1, 1]) { const t = [to[0] + ((to[1] - p[1]) / e) * w * s, to[1] - ((to[0] - p[0]) / e) * w * s]; if (under(t) !== WATER) add(c, t, s); } }
    if (!l.some((c) => c.club !== touch)) for (const [c, q] of wet) add(c, beside(q), 0); // every club ends in the water on the map's line: go round it
    if (!l.length) l.push({ club: short, to: center, side: 0, out: spread(p, center, short, off) });
    return l;
  };
  // best[k][j]: what it's worth to have k strokes left before a bogey is gone, j steps from the hole. k runs below zero, because the hole isn't over then.
  const LOW = 3, spots = Array.from({ length: N + 1 }, (_, j) => { const p = beside(pointAlong(hole.line, Math.max(0, total - j * STEP))); return { p, l: null }; }), best = [];
  const greens = {}, onIt = (k, m) => (greens[k * 100 + Math.min(99, Math.round(m))] ??= [1, 2, 3, 4].reduce((v, n) => v + (putts(n, Math.round(m)) - putts(n - 1, Math.round(m))) * worth(k - 1 - n), 0));
  const value = (k, o) => { let v = 0; for (const [w, j, lost, m] of o) { if (j < 0) { v += w * onIt(k, m); continue; } const a = best[k - 1 + LOW]?.[j] || 0; v += w * (lost ? a * (1 - lost) + lost * (best[k - 2 + LOW]?.[j] || 0) : a); } return v; };
  for (let k = -LOW; k <= limit; k++) { best.push(new Float32Array(N + 1)); for (let j = 0; j <= N; j++) { const s = spots[j], d = dist(s.p, center); s.l ||= choices(s.p, Math.max(d, 4), false, false); let b = 0; for (const c of s.l) b = Math.max(b, value(k, c.out)); best.at(-1)[j] = b; } }

  const steps = []; let p = from, k = Math.max(-LOW, limit - used), off = tee;
  for (let i = 0; i < 6; i++) {
    const d = dist(p, center); if (distToPolygon(p, hole.green.poly) < 1) break; if (d < CHIP * YARD) { steps.push({ chip: true, green: true, from: p, to: center, yards: Math.round(d / YARD), left: 0 }); break; }
    const l = choices(p, d, off, true).map((c) => ({ ...c, v: value(k, c.out) - (c.side ? 0.012 : 0) })), top = Math.max(...l.map((c) => c.v)); // leaning to one side has to be worth saying
    const same = l.filter((c) => c.v >= top - TIE), at = same.filter((c) => c.to === center), need = (d + extra(p, center)) / YARD, y = (c) => c.club.yards || need;
    // As good as each other: the club that fits when it's for the green, and otherwise the longer one off the tee, because nearer is nearer, and the shorter one off the grass, because it's easier to hit.
    const pick = (off || !at.length) && !at.some((c) => c.v === top) && same.length > at.length ? same.filter((c) => c.to !== center).sort((a, b) => (y(b) - y(a)) * (off ? 1 : -1) || b.v - a.v)[0] : at.sort((a, b) => Math.abs(y(a) - need) - Math.abs(y(b) - need))[0], green = pick.to === center || distToPolygon(pick.to, hole.green.poly) < 1, name = pick.club.name || short.name;
    steps.push({ club: pick.club.name ? pick.club : short, name, part: !pick.club.name, yards: Math.round(dist(p, pick.to) / YARD), from: p, to: pick.to, side: pick.side, v: pick.v, ...(green && { green: true }), left: green ? 0 : Math.round(dist(pick.to, center) / YARD) });
    if (green) break; p = pick.to; k--; off = false;
  }
  return { steps, on: used + steps.length, goal: hole.par - 1 };
}

const NAMES = { bunker: 'Bunker', water: 'Water', stream: 'Creek' }, wet = (h) => h.kind !== 'bunker', yd = (m) => Math.round(m / YARD);
/**
 * The one thing to know about a shot in the plan, in a few words, or ''. list: hazardDistances() from where it's hit, so near and far edges in metres.
 * Water counts before sand, and what's across the way before what's beside it.
 */
export function heed(step, list) {
  if (step.chip) return ''; const y = step.yards, L = list.filter((h) => !h.inside).map((h) => ({ ...h, a: yd(h.reach), b: yd(h.carry) })).sort((p, q) => +wet(q) - +wet(p) || p.a - q.a), across = L.filter((h) => h.where === 'across');
  if (step.green) {
    const by = L.filter((h) => h.where !== 'across' && h.b > y - 25 && h.a < y + 20), front = across.find((h) => h.b < y && h.b > y - 45), side = (w, only) => by.some((h) => h.where === w && (!only || wet(h))); if (front) return `${NAMES[front.kind]} in front. It takes ${front.b} to clear it.`;
    for (const only of [true, false]) { const l = side('left', only), r = side('right', only), what = only ? 'Water' : 'Bunker'; if (l && r) return only ? 'Water on both sides. Aim for the middle.' : 'Bunkers on both sides. Aim for the middle.'; if (l || r) return `${what} on the ${l ? 'left' : 'right'}. ${l ? 'Right' : 'Left'} is the safer side.`; } return '';
  }
  const over = across.filter((h) => h.b < y * 0.97).at(-1), stop = across.find((h) => h.a >= y * 0.97 && h.a < y * 1.25), beside = L.filter((h) => h.where !== 'across' && h.kind !== 'stream'), away = step.side < 0 ? 'right' : 'left', side = (step.side && beside.find((h) => h.where === away && h.b > y * 0.7 && h.a < y * 1.3)) || beside.find((h) => h.b > y * 0.85 && h.a < y * 1.1), lean = step.side ? ` Favor the ${step.side < 0 ? 'left' : 'right'}.` : '';
  if (stop && wet(stop)) return `Stays short of the ${stop.kind === 'stream' ? 'creek' : 'water'} at ${stop.a}.${lean}`; if (over && wet(over) && over.b > y * 0.5) return `It takes ${over.b} to clear the ${over.kind === 'stream' ? 'creek' : 'water'}.${lean}`;
  if (side) return `${NAMES[side.kind]} ${side.where}, ${side.b - side.a < 3 ? `at ${side.a}` : `${side.a} to ${side.b}`}.${lean}`; return step.side ? `Favor the ${step.side < 0 ? 'left' : 'right'}. It’s the safer side.` : '';
}
const WORDS = ['No', 'One', 'Two', 'Three'];
/** How the strokes add up, for when there's nothing to warn about. used: strokes so far. */
export function sums({ on, goal }) { return on > goal ? `On in ${on}. It’s a long one, so bogey takes one putt.` : on === goal ? `On in ${on} and two putts makes bogey.` : `${WORDS[goal - on]} to spare. On in ${goal} still makes bogey.`; }
/** Without clubs to go by: the hole split into even shots. yards is null on a par 3, where the first one is for the green anyway. */
export const even = (par, metres, used = 0) => { const n = Math.max(1, par - 1 - used); return { shots: n, yards: par === 3 ? null : Math.ceil(metres / YARD / n / 5) * 5 }; };
