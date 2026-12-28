// Setting up a round: which nine, where it starts, and what that does to scores, the handicap, the leaderboard and a card friends share.
import test from 'node:test';
import assert from 'node:assert/strict';
import { extend, half, neat, order, part, span } from '../public/core/setup.js';
import { boards, clean, merge } from '../public/core/rounds.js';
import { handicap } from '../public/core/handicap.js';
import { lastRound } from '../public/core/clubs.js';
import { AutoHole } from '../public/core/autohole.js';
import * as group from '../public/core/group.js';
const now = 1798400000000, pars = Array(18).fill(4), to = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), made = (a, b, v = 5) => Object.fromEntries(to(a, b).map((h) => [h, v]));
const round = (x) => ({ id: 'round-number-1', course: 'c', day: '2026-12-27', at: now, scores: {}, edited: now, ...x }), courses = [{ id: 'c', pars }, { id: 'nine', pars: pars.slice(9) }];

test('the holes in the order they’re played', () => {
  assert.deepEqual(order({}, 18), to(1, 18)); assert.deepEqual(order(null, 9), to(1, 9)); assert.deepEqual(order({ nine: 1 }, 18), to(1, 9)); assert.deepEqual(order({ nine: 2 }, 18), to(10, 18));
  assert.deepEqual(order({ from: 10 }, 18), [...to(10, 18), ...to(1, 9)]); assert.deepEqual(order({ nine: 2, from: 14 }, 18), [...to(14, 18), ...to(10, 13)]); assert.deepEqual(order({ nine: 1, from: 9 }, 18), [9, ...to(1, 8)]); assert.deepEqual(order({ from: 4 }, 9), [...to(4, 9), 1, 2, 3]);
});
test('only what makes sense is kept', () => {
  assert.deepEqual(neat({ nine: 2, from: 10 }, 18), { nine: 2 }, 'the first hole is where it starts anyway'); assert.deepEqual(neat({ nine: 2, from: 3 }, 18), { nine: 2 }); assert.deepEqual(neat({ nine: 1, from: 5, x: 1 }, 18), { nine: 1, from: 5 });
  assert.deepEqual(neat({ nine: 2, from: 12 }, 9), {}, 'nine holes have no back nine'); assert.deepEqual(neat({ nine: 3, from: 1.5 }, 18), {}); assert.deepEqual(neat(undefined, 18), {}); assert.deepEqual(neat({ from: 1 }, 18), {});
});
test('a score outside the nine makes it a whole round, and taking it back makes it a nine again', () => {
  const p = { nine: 1 }; assert.deepEqual(span(p, 18, made(1, 9)), [1, 9]); assert.deepEqual(span(p, 18, made(1, 10)), [1, 18]); assert.deepEqual(span(p, 18, made(1, 3), made(12, 12)), [1, 18], 'a friend’s score counts too'); assert.equal(half({ nine: 2 }, 18, made(10, 12)), 2);
  assert.deepEqual(order({ nine: 2 }, 18, made(9, 18)), [...to(10, 18), ...to(1, 9)], 'it still starts on 10');
});
test('the other nine too', () => {
  assert.deepEqual(extend({ nine: 1 }, 18), {}); assert.deepEqual(extend({ nine: 2 }, 18), { from: 10 }); assert.deepEqual(extend({ nine: 2, from: 14 }, 18), { from: 14 }); assert.deepEqual(extend({ nine: 1, from: 5 }, 18), { from: 5 });
});
test('how much of a round, in words', () => {
  const p = (x, n = 18) => part(round(x), n); assert.equal(p({ scores: made(1, 18) }), ''); assert.equal(p({ scores: made(1, 7) }), '7 holes'); assert.equal(p({ scores: made(1, 1) }), '1 hole'); assert.equal(p({ nine: 2, scores: made(10, 18) }), 'back 9'); assert.equal(p({ nine: 1, scores: made(1, 7) }), '7 of the front 9'); assert.equal(p({ nine: 1, scores: made(1, 12) }), '12 holes'); assert.equal(p({ scores: made(1, 9) }, 9), '');
});

test('it goes to the server and back, checked', () => {
  const r = clean(round({ nine: 2, from: 14, skip: true, hide: true, scores: made(14, 16) }), courses, now); assert.deepEqual([r.nine, r.from, r.skip, r.hide], [2, 14, true, true]);
  const odd = clean(round({ nine: '2', from: 99, skip: 'yes', hide: 1 }), courses, now); for (const k of ['nine', 'from', 'skip', 'hide']) assert.ok(!(k in odd), k); assert.ok(!('nine' in clean(round({ course: 'nine', nine: 1 }), courses, now)));
  assert.equal(merge([round({ synced: now })], [round({ nine: 1, edited: now + 5 })])[0].nine, 1);
});
test('leaderboards: a nine says so, a hidden round is on none of them', () => {
  const r = (user, x) => ({ ...round(x), user, name: user }), B = boards([r('Ann', { nine: 1, scores: made(1, 9, 4) }), r('Bo', { scores: made(1, 18, 5) }), r('Cy', { hide: true, scores: made(1, 18, 3) }), r('Di', { nine: 2, scores: made(10, 14, 5) })], pars, '2026-12-27', '2026');
  assert.deepEqual(B.today.map((x) => [x.name, x.thru, x.nine]), [['Ann', 9, 1], ['Di', 5, 2], ['Bo', 18, undefined]]); assert.deepEqual(B.best.map((x) => x.name), ['Bo'], 'a nine is no full round'); assert.ok(B.holes.every((h) => h.low >= 4)); assert.ok(!JSON.stringify(B).includes('Cy'));
  assert.equal(boards([r('Ann', { nine: 1, scores: made(1, 12) })], pars, '2026-12-27', '2026').today[0].nine, undefined);
});
test('handicap: nines pair up whichever they are, and a round left out counts for nothing', () => {
  const at = (i, x) => round({ id: `round-number-${i}`, at: now + i, ...x }), full = [1, 2, 3].map((i) => at(i, { scores: made(1, 18) })), P = () => pars, a = handicap(full, P); assert.equal(a.value, 18);
  const nines = [at(4, { nine: 1, scores: made(1, 9, 4) }), at(5, { nine: 2, from: 14, scores: made(10, 18, 4) })]; const b = handicap([...full, ...nines], P); assert.equal(b.of, 4); assert.equal(b.results['round-number-5'].diff, 0); assert.equal(b.half, false);
  const c = handicap([...full, ...nines.map((r) => ({ ...r, skip: true })), at(6, { skip: true, scores: made(1, 18, 9) })], P); assert.equal(c.value, a.value); assert.equal(c.of, 3); assert.equal(c.results['round-number-6'], undefined);
});
test('your last round here is one with the same holes', () => {
  const old = [round({ day: '2026-12-1', at: 1, scores: made(1, 9) }), round({ day: '2026-12-2', at: 2, scores: made(10, 18) })]; assert.equal(lastRound(old, 'c', '2026-12-27', [1, 9]).at, 1); assert.equal(lastRound(old, 'c', '2026-12-27', [10, 18]).at, 2); assert.equal(lastRound(old, 'c', '2026-12-27').at, 2);
});

test('GPS goes from hole to hole in the order of the round', () => {
  const sq = (x, y) => [[x - 3, y - 3], [x + 3, y - 3], [x + 3, y + 3], [x - 3, y + 3]], holes = to(1, 18).map((n) => ({ n, line: [[n * 200, 0], [n * 200, 300]], tees: [{ c: [n * 200, 0], poly: sq(n * 200, 0) }], green: { center: [n * 200, 300], poly: sq(n * 200, 300) } }));
  const way = order({ nine: 2, from: 14 }, 18), next = (n) => way[(way.indexOf(n) + 1) % way.length], A = new AutoHole(holes, next, () => way); assert.equal(A.update([1000, 5], 0), 10, 'by hole 5, but that isn’t in this round');
  A.choose(18); A.update([3600, 300], 1); assert.equal(A.update([2000, 1], 2), 10, 'straight on to the tenth after 18'); A.choose(13); A.update([2600, 300], 3); assert.equal(A.update([2800, 1], 4), 14, 'or someone who plays on');
  const B = new AutoHole(holes, next, () => way); B.choose(14); B.update([600, 1], 0); assert.equal(B.update([600, 1], 30e3), 3, 'and standing on any other tee still counts');
  const C = new AutoHole(holes); C.choose(18); C.update([3600, 300], 1); assert.equal(C.update([200, 1], 2), 1);
});

test('a card friends share has one choice of holes, and the newest one wins', () => {
  const g = { id: 'group-number-1', course: 'c', day: '2026-12-27', at: now, plan: { nine: 1, t: now }, players: { 'p-Jo': { name: 'Jo', at: now, by: 'phone-a', t: now } }, scores: {} }, ok = (x) => group.clean(x, courses, now); assert.deepEqual(ok(g).plan, { nine: 1, t: now }); assert.equal(ok({ ...g, plan: { nine: 1 } }).plan, undefined); assert.deepEqual(ok({ ...g, plan: { nine: 7, from: 'x', t: now } }).plan, { t: now });
  const { plan, ...old } = g; assert.deepEqual(group.merge(g, old).plan, plan, 'a phone with an older app doesn’t lose it'); assert.deepEqual(group.merge(old, g).plan, plan); assert.deepEqual(group.merge(g, { ...g, plan: { t: now + 5 } }).plan, { t: now + 5 }, 'back to all 18');
  assert.deepEqual(group.holes(g, 18), [1, 9]); group.put(g, 'p-Jo', 10, 4, now); assert.deepEqual(group.holes(g, 18), [1, 18]); assert.deepEqual(group.holes(old, 18), [1, 18]);
});
