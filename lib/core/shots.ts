// Follows you from where you hit to where your ball is, and keeps the shots on each hole.
// GPS can see where you teed off and that you left. It can't see your ball, so you say when you're at it. No browser APIs: this moves to Kotlin with core/.
//
// A hole's log: { s: [{ p, about?, skip?, club? }], done?, green? }. s holds every spot you hit from, tee first, so a shot runs from one spot to the next.
// about: the app filled the spot in, nobody measured it. skip: don't count the shot that ended here. club: what that shot was hit with, as in CODES, when you said. done: the last spot is on the green.
import { YARD, dist, distToPolygon, locateOnLine, pointInPolygon, unproject, project } from './geo.ts';
import { ON_TEE, teeDistance } from './autohole.ts';
import { teeSpot } from './tees.ts';
import { CODES } from './clubs.ts';

const GONE = 14, BACK = 8;      // metres from a spot before you count as having left it, and close enough to count as back
const LOOK = 10e3, CALM = 3;    // standing still: over this many ms your average position moved less than this many metres
const HOLD = 10e3;              // ms still in a tee box before it counts as where you teed off
const PAUSE = 15e3;             // ms still anywhere else before it's worth remembering as a place you may have hit from
const SAME = 15;                // metres: the same teeing spot as before
const CHIP = 6;                 // metres: from off the green onto it, even a shot this short counts
const SURE = 230 * YARD;        // a last shot longer than this was probably two, so the app doesn't close it by itself
const mean = (l) => [l.reduce((s, f) => s + f.p[0], 0) / l.length, l.reduce((s, f) => s + f.p[1], 0) / l.length];

export class Shots {
  declare fixes: any; declare holes: any; declare log: any; declare past: any; declare spell: any; declare v: any;
  constructor(holes, log = {}) { this.holes = holes; this.log = log; this.v = {}; this.fixes = []; this.spell = null; this.past = []; }
  hole(n) { return this.holes[n - 1]; }
  spots(n) { return this.log[n]?.s || []; }
  /** What isn't stored: q is how sure the tee spot is (0 passed through, 1 stood beside, 2 stood in it), far is how far away you were when you said where the ball is. */
  now(n) { return (this.v[n] ||= { q: this.log[n] ? 2 : -1, gone: false, far: 0, out: false, stops: [], key: -1 }); }

  /** A position every second or so. t in ms. Returns true when the hole's log changed. */
  update(n, p, t) {
    const h = this.hole(n), v = this.now(n), old = this.fixes.at(-1); let changed = false;
    if (old && (t - old.t > 30e3 || t < old.t)) { this.fixes = []; this.settle(n); }
    this.fixes.push({ p, t }); while (this.fixes[0].t < t - LOOK) this.fixes.shift();
    this.still(n, p, t);
    const L = this.log[n], first = L?.s[0]?.p, open = !L || (L.s.length < 2 && !L.done);
    if (first && dist(p, first) > 60) v.out = true;
    const s = this.spell, held = s && s.to - s.from >= HOLD, c = held ? s.c : p, near = teeDistance(c, h), in_ = held && h.tees.some((x) => distToPolygon(c, x.poly) < 2);
    v.again = false;
    if (near < ON_TEE) {
      const q = in_ ? 2 : held ? 1 : 0, here = !first || dist(c, first) < SAME;
      // Back at the same tee after being out: another ball. With nothing marked since, it's simply where you're hitting from now.
      if (open) { if (v.out && held && here) { v.q = -1; v.out = false; } if (q > v.q || (q === v.q && q && here)) changed = this.tee(n, c, q); }
      else if (held && (here || L.s[0].about) && dist(c, L.s.at(-1).p) > 30) v.again = true;
    } else if (open && v.q < 1 && !v.out && held && !pointInPolygon(c, h.green.poly)) { // a forward tee the map doesn't have
      const l = locateOnLine(c, h.line); if (l.dist < 15 && l.along < Math.min(130, h.length * 0.35)) changed = this.tee(n, c, 1);
    }
    if (this.log[n] && !this.log[n].green && distToPolygon(p, h.green.poly) < 2) { this.log[n].green = 1; changed = true; }
    this.leave(n, p); return changed;
  }
  /** Standing still, however much the GPS wobbles: compare where you were in the first half of the last few seconds with the second half. */
  still(n, p, t) {
    const f = this.fixes, mid = t - LOOK / 2, a = f.filter((x) => x.t < mid), b = f.filter((x) => x.t >= mid), calm = a.length && t - f[0].t >= LOOK * 0.75 && dist(mean(a), mean(b)) < CALM;
    if (!calm) return this.settle(n);
    if (!this.spell) this.spell = { c: mean(f), k: f.length, from: f[0].t, to: t }; else { const s = this.spell; s.k++; s.c = [s.c[0] + (p[0] - s.c[0]) / s.k, s.c[1] + (p[1] - s.c[1]) / s.k]; s.to = t; }
  }
  settle(n) { const s = this.spell; this.spell = null; if (s && s.to - s.from >= PAUSE) { const l = this.now(n).stops; l.push({ p: s.c, ms: s.to - s.from }); if (l.length > 30) l.shift(); } }
  tee(n, p, q) { const L = (this.log[n] ||= { s: [] }); L.s[0] = { p: [...p] }; this.now(n).q = q; this.now(n).key = -1; return true; }
  leave(n, p) {
    const v = this.now(n), s = this.spots(n), last = s.at(-1); if (!last) return; const d = dist(p, last.p);
    if (v.key !== s.length) { v.key = s.length; v.gone = false; v.far = 0; }
    if (v.far) { if (d < BACK) v.far = 0; else if (d > v.far + SAME) { v.far = 0; v.gone = true; } } else v.gone = d > (v.gone ? BACK : GONE) && !(s.length === 1 && d < 30 && teeDistance(p, this.hole(n)) < 3); // walking about on the tee isn't leaving it
  }

  /** Where you are, steadier than the last fix alone. */
  here(p) { const s = this.spell; if (s && dist(p, s.c) < 6) return s.c; const t = this.fixes.at(-1)?.t, l = this.fixes.filter((f) => f.t > t - 4e3 && dist(f.p, p) < 5); return l.length ? mean(l) : p; }
  /** The shot on its way: metres from where you last hit. When the app never saw you on the tee, it counts from the tee you picked, or the back one, and says so. null when there's nothing to follow. */
  live(n, p) {
    const s = this.spots(n), v = this.now(n), h = this.hole(n); if (this.log[n]?.done) return null;
    if (s.length) return v.gone || this.chip(n, p) ? { d: dist(s.at(-1).p, p), from: s.at(-1).p, k: s.length, about: !!s.at(-1).about } : null;
    const l = locateOnLine(p, h.line), tee = teeSpot(h); return l.dist < 45 && l.along - locateOnLine(tee, h.line).along > 80 && teeDistance(p, h) > 30 ? { d: dist(tee, p), from: tee, k: 1, about: true, guess: true } : null;
  }
  /** Too close to have left the last spot, but that one was off the green and this one is on it. */
  chip(n, p) { const last = this.spots(n).at(-1); return !!last && !this.now(n).far && dist(p, last.p) > CHIP && this.on(n, p) && !this.on(n, last.p); }
  /** Are you anywhere on this hole? Not in the car park, and not looking at another one. */
  near(n, p) { const h = this.hole(n); return this.spots(n).length > 0 || teeDistance(p, h) < 40 || locateOnLine(p, h.line).dist < 60; }
  /** Teed off here and not at the green yet. */
  open(n) { const L = this.log[n]; return !!L && !L.done && !L.green && (this.now(n).out || L.s.length > 1); }
  /** Your ball, while you're not beside it: yardages count from here. */
  ball(n) { const v = this.v[n]; return v?.far ? this.spots(n).at(-1).p : null; }

  /** On the green, give or take what GPS is off by. Putts are too short for it, so a hole's shots end here. */
  on(n, p) { return distToPolygon(p, this.hole(n).green.poly) < 3; }

  /* ---------- what you say ---------- */
  keep(n) { this.past.push({ n, was: JSON.stringify(this.log[n] || null) }); if (this.past.length > 20) this.past.shift(); }
  /** You're about to hit from here. Only matters when the app doesn't know that yet. sure: how sure it is that this is the tee. A 1 still gives way to standing in a tee box later. */
  hitFrom(n, p, sure = 2) { const s = this.spots(n); if (!s.length) { this.keep(n); this.tee(n, p, sure); } else if (s.length === 1 && !this.now(n).gone) this.tee(n, p, sure); }
  /** The same from the button on the hole screen, which is there before you've reached the tee too. */
  start(n, p) { this.hitFrom(n, p, teeDistance(p, this.hole(n)) < ON_TEE ? 2 : 1); }
  /** Practice puts you on the tee: nothing hit here yet, and nothing to undo. */
  fresh(n, p) { delete this.log[n]; this.v[n] = undefined; this.past = this.past.filter((u) => u.n !== n); this.fixes = []; this.spell = null; this.tee(n, p, 2); }
  /** Your ball is at p, and you're standing at me. Closes the shot, and the next one starts there. */
  mark(n, p, me = p, about = false) {
    const h = this.hole(n), v = this.now(n); if (this.log[n]?.done) return null; if (this.log[n] && dist(this.log[n].s.at(-1).p, p) < 3) return null;
    this.keep(n); const L = (this.log[n] ||= { s: [{ p: [...teeSpot(h)], about: 1 }] }); L.s.push({ p: [...p], ...(about && { about: 1 }) }); if (this.on(n, p)) L.done = 1;
    v.key = L.s.length; v.gone = false; v.far = dist(me, p) > BACK ? dist(me, p) : 0; return this.list(n).at(-1);
  }
  /** Leaving the hole. If you never said where the last one finished, it went to the flag, as long as that's one believable shot. */
  close(n, flag) {
    const L = this.log[n], h = this.hole(n); if (!L || L.done || !L.green) return false; const d = dist(L.s.at(-1).p, flag); if (d > SURE && !(h.par === 3 && L.s.length === 1)) return false;
    if (d > GONE || L.s.length < 2) L.s.push({ p: [...flag], about: 1 }); L.done = 1; return true;
  }
  /** Tee off again: forget this hole's marks and start from where you stand. */
  again(n, p) { this.keep(n); delete this.log[n]; this.v[n] = undefined; this.tee(n, p, 2); }
  undo() { const u = this.past.pop(); if (!u) return null; const was = JSON.parse(u.was); if (was) this.log[u.n] = was; else delete this.log[u.n]; const v = this.now(u.n); v.key = -1; v.again = false; if (!was) v.q = -1; return u.n; }

  /* ---------- putting it right afterwards. i counts spots, the tee is 0 ---------- */
  move(n, i, p) { const s = this.spots(n)[i]; s.p = [...p]; delete s.about; if (i === this.spots(n).length - 1 && !this.on(n, p)) delete this.log[n].done; else if (i === this.spots(n).length - 1 && i) this.log[n].done = 1; }
  drop(n, i) { this.keep(n); const L = this.log[n], last = i === L.s.length - 1; L.s.splice(i, 1); if (last) delete L.done; if (!L.s.length) { delete this.log[n]; this.v[n] = undefined; } }
  skip(n, i) { this.keep(n); const s = this.log[n].s[i]; if (s.skip) delete s.skip; else s.skip = 1; }
  /** What you hit shot i with. null takes it back. Undo leaves it alone, because that's for the marks. */
  hit(n, i, club) { const s = this.spots(n)[i]; if (!s || !i) return; if (CODES.includes(club)) s.club = club; else delete s.club; }
  /** A shot you forgot to mark, put into shot k: at the longest stop you made on the way, or half way. Drag it from there. */
  add(n, k, end) {
    this.keep(n); const L = (this.log[n] ||= { s: [{ p: [...teeSpot(this.hole(n))], about: 1 }] }), a = L.s[k - 1].p, b = L.s[k]?.p || end, D = dist(a, b);
    const at = this.now(n).stops.filter((x) => dist(x.p, a) > 20 && dist(x.p, b) > 20 && dist(x.p, a) < D + 20 && dist(x.p, b) < D + 20).sort((x, y) => y.ms - x.ms)[0]?.p || [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    L.s.splice(k, 0, { p: [...at], about: 1 }); return k;
  }

  /** Every measured shot: [{ k, from, to, d, left, about, skip, club? }], metres. left is to flag. */
  list(n, flag = this.hole(n).green.center) { const s = this.spots(n); return s.slice(1).map((q, i) => ({ k: i + 1, from: s[i].p, to: q.p, d: dist(s[i].p, q.p), left: dist(q.p, flag), about: !!(q.about || s[i].about), skip: !!q.skip, ...(q.club && { club: q.club }) })); }
}

/* ---------- stored as latitude and longitude, so a course rebuilt later still fits ---------- */
const six = (v) => Math.round(v * 1e6) / 1e6;
const spotOf = (lat, lon, f, club) => [lat, lon, ...(f || club ? [f] : []), ...(club ? [club] : [])]; // [lat, lon, flags?, club?]
export function freeze(log, origin) { const out = {}; for (const [n, L] of Object.entries(log)) if (L?.s.length) out[n] = { s: L.s.map((q) => { const g = unproject(origin, q.p); return spotOf(six(g.lat), six(g.lon), (q.about ? 1 : 0) + (q.skip ? 2 : 0), q.club); }), ...(L.done && { done: 1 }), ...(L.green && { green: 1 }) }; return out; }
export function thaw(saved, origin, holes) { const out = {}; for (const [n, L] of Object.entries(saved || {})) if (+n >= 1 && +n <= holes && Array.isArray(L?.s) && L.s.length && L.s.every((q) => Number.isFinite(q?.[0]) && Number.isFinite(q[1]))) out[n] = { s: L.s.map(([lat, lon, f = 0, club], i) => ({ p: project(origin, lat, lon), ...(f & 1 && { about: 1 }), ...(f & 2 && { skip: 1 }), ...(i && CODES.includes(club) && { club }) })), ...(L.done && { done: 1 }), ...(L.green && { green: 1 }) }; return out; }
/** The club on a stored hole's shot i, without its course file. */
export function mend(L, i, club) { const [lat, lon, f = 0] = L.s[i]; L.s[i] = spotOf(lat, lon, f, CODES.includes(club) ? club : null); }
/** Yards between two stored spots. */
export function apart([a, b], [lat, lon]) { const r = Math.PI / 180, m = ((lat + a) / 2) * r, x = (lon - b) * (111412.84 * Math.cos(m) - 93.5 * Math.cos(3 * m)), y = (lat - a) * (111132.95 - 559.82 * Math.cos(2 * m)); return Math.hypot(x, y) / YARD; }
/** Shot lengths of a stored hole in yards, without its course file. */
export function lengths(L) { return L.s.slice(1).map((q, i) => { const [, , f = 0, club] = q; return { yards: Math.round(apart(L.s[i], q)), about: !!((f | (L.s[i][2] || 0)) & 1), skip: !!(f & 2), ...(CODES.includes(club) && { club }) }; }); }
