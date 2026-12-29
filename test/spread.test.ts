// Where your tee shots go on one hole: which balls count, which side they missed on, and saying little when there's little to go on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPack } from '../lib/core/pack.ts';
import { YARD, dist, pointInPolygon } from '../lib/core/geo.ts';
import { ownFairways } from '../lib/core/scene.ts';
import { Shots, freeze } from '../lib/core/shots.ts';
import { RING, played, ring, span, spread, teeShots, where } from '../lib/core/spread.ts';
import { spot } from '../lib/testing/ride.ts';
import { madeUp } from '../lib/testing/hits.ts';
const load = (id) => loadPack(JSON.parse(readFileSync(new URL(`../public/courses/${id}.json`, import.meta.url), 'utf8'))), pack = load('oak-creek'), H = pack.holes, own = (h, P = pack) => ownFairways(h, P.features.fairways);
/** One round with a tee shot to each [hole, metres along, metres right]. */
const round = (i, list, x = {}) => { const s = new Shots(H); for (const [n, along, side] of list) { s.tee(n, spot(H[n - 1], 0), 2); s.mark(n, spot(H[n - 1], along, side)); } return { course: pack.id, day: `2026-12-${i}`, at: Date.UTC(2026, 11, i), round: `r${i}`, holes: freeze(s.log, pack.origin), ...x }; };
const four = H.find((h) => h.par === 4 && own(h).length), three = H.find((h) => h.par === 3);
/** Metres along where the fairway is widest open around the line. */
const inFairway = (h) => { for (let s = 200; s < h.length; s += 5) if (own(h).some((f) => pointInPolygon(spot(h, s), f))) return s; throw new Error('no fairway'); };

test('left, right, short and long, against the fairway on a par 4 and the green on a par 3', () => {
  const O = own(four), a = inFairway(four), at = (s, x) => where(spot(four, s, x), four, O); assert.equal(at(a, 0), 'hit'); assert.equal(at(a, 60), 'right'); assert.equal(at(a, -60), 'left'); assert.equal(at(25, 0), 'short'); assert.equal(where(four.green.center, four, O), 'hit');
  const L = three.length, b = (s, x) => where(spot(three, s, x), three, []); assert.equal(where(three.green.center, three, []), 'hit'); assert.equal(b(L - 45, 0), 'short'); assert.equal(b(L, 40), 'right'); assert.equal(b(L, -40), 'left');
  const c = three.green.center, t = three.line[0], d = dist(t, c); assert.equal(where([c[0] + ((c[0] - t[0]) / d) * 40, c[1] + ((c[1] - t[1]) / d) * 40], three, []), 'long');
  assert.equal(where(spot(four, a, 8), four, []), 'hit', 'no fairway on the map: near the line is fine'); assert.equal(where(spot(four, a, 30), four, []), 'right');
});
test('only balls somebody stood at: nothing filled in, nothing taken out, no two shots measured as one', () => {
  const n = four.n, a = inFairway(four), good = [1, 2, 3, 4].map((i) => round(i, [[n, a, i]])), s = new Shots(H); s.tee(n, spot(four, 0), 2); s.mark(n, spot(four, a), undefined, true);
  const filled = { ...good[0], round: 'x', holes: freeze(s.log, pack.origin) }, out = structuredClone(good[1]); out.holes[n].s[1][2] = 2; const two = round(9, [[n, Math.min(four.length - 20, a * 1.6), 0]]);
  assert.equal(teeShots([...good, filled, out], pack, n).length, 4); assert.equal(teeShots([...good, two], pack, n).length, 4); assert.deepEqual(teeShots(good, pack, n).map((q) => q.round), ['r4', 'r3', 'r2', 'r1'], 'newest first');
  assert.equal(teeShots(good.map((g) => ({ ...g, course: 'black-gold' })), pack, n).length, 0); assert.equal(teeShots([{ course: pack.id, at: 1 }], pack, n).length, 0);
  const blind = structuredClone(good); blind[0].holes[n].s[0][2] = 1; const l = teeShots(blind, pack, n); assert.equal(l.length, 4); assert.equal(l.filter((q) => q.yards === null).length, 1, 'never seen on the tee: the ball counts, the yards don’t');
  assert.ok(Math.abs(l[0].yards - a / YARD) < 12);
});
test('the ring and the side wait for enough shots', () => {
  const n = four.n, a = inFairway(four), many = (k, side) => teeShots(Array.from({ length: k }, (_, i) => round(i + 1, [[n, a + (i % 3) * 6, side(i)]])), pack, n), few = spread(many(3, () => 60), four);
  assert.equal(few.ring, null); assert.equal(few.n, 3); assert.equal(few.missed, 3); assert.equal(few.miss, 'right');
  const S = spread(many(10, (i) => (i < 6 ? 55 : 0)), four); assert.equal(S.miss, 'right'); assert.equal(S.missed, 6); assert.equal(S.hit, 4); assert.ok(S.ring); assert.ok(Math.abs(S.wide - 55 / YARD) < 8); assert.ok(Math.abs(S.usual - a / YARD) < 14);
  const even = spread(many(6, (i) => (i % 2 ? 60 : -60)), four); assert.equal(even.miss, '', 'three each way isn’t a side'); assert.equal(spread([], four).usual, null); assert.equal(ring(many(RING - 1, () => 0)), null); assert.ok(ring(many(RING, () => 0)));
});
test('the ring holds about two in three', () => {
  const rounds = Array.from({ length: 60 }, (_, i) => ({ id: `r${i}`, course: pack.id, day: '2026-1-1', at: i })), made = madeUp(pack, rounds, { off: 0 }), share = H.filter((h) => h.par > 3).map((h) => { const l = teeShots(made, pack, h.n), R = ring(l); return R.inside / l.length; }), all = share.reduce((x, y) => x + y, 0) / share.length;
  assert.ok(all > 0.58 && all < 0.76, `${all}`);
});
test('last 5, last 10, past year', () => {
  const now = Date.UTC(2026, 11, 29), l = Array.from({ length: 14 }, (_, i) => ({ at: now - i * 40 * 864e5 })); assert.equal(span(l, 5, now).length, 5); assert.equal(span(l, 10, now).length, 10); assert.equal(span(l, 0, now).length, 10); assert.equal(span(l.slice(0, 3), 5, now).length, 3);
});
test('which courses and holes have any', () => {
  const p = played([round(1, [[1, 200, 0], [2, 150, 0]]), round(2, [[1, 210, 0]]), { ...round(3, [[4, 200, 0]]), course: 'black-gold' }, { course: 'empty', at: 9e15, holes: {} }]); assert.deepEqual(p.map((c) => c.course), ['black-gold', 'oak-creek']); assert.deepEqual(p[1].holes, { 1: 2, 2: 1 }); assert.equal(p[1].rounds, 2); assert.deepEqual(played([]), []);
});
test('every course that comes with the app can be asked about every hole', () => {
  for (const c of JSON.parse(readFileSync(new URL('../public/courses/index.json', import.meta.url), 'utf8'))) { const P = load(c.id); for (const h of P.holes) { const m = where(spot(h, h.length * 0.6, 45), h, own(h, P)); assert.ok(['hit', 'left', 'right', 'short', 'long'].includes(m)); } }
});
