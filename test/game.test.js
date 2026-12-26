import test from 'node:test';
import assert from 'node:assert/strict';
import { match, tell, called, mark } from '../public/core/bogey.js';
import { readFileSync } from 'node:fs';
import { handicap, estimate, counted, show, teeOk, METHOD } from '../public/core/handicap.js';

const pars = [4, 5, 3, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 4, 5, 4], par = pars.reduce((a, b) => a + b); // 72
const even = (over) => { const s = Object.fromEntries(pars.map((p, i) => [i + 1, p])); for (let i = 0; i < over; i++) s[(i % 18) + 1]++; return s; };
const round = (i, over, x = {}) => ({ id: `r${i}`, course: 'c', at: 1e12 + i * 864e5, scores: even(over), ...x }), of = ({ course: id }) => (id === 'c' ? pars : id === 'n' ? pars.slice(0, 9) : null);

test('the match against Bogey', () => {
  const m = match({ 1: 3, 2: 5, 3: 4, 4: 6 }, pars); assert.deepEqual([m.up, m.won, m.lost, m.played], [1, 2, 1, 4]); assert.equal(m.holes[2], 0); assert.equal(m.holes[4], null);
  assert.equal(tell(m), '1 up on Bogey'); assert.equal(tell(match({ 1: 9 }, pars)), 'Bogey’s 1 up'); assert.equal(tell(match(even(18), pars)), 'All square with Bogey'); assert.equal(tell(match(even(10), pars)), 'You beat Bogey, 8 up');
  assert.equal(called(1, 3), 'Ace'); assert.equal(called(3, 5), 'Eagle'); assert.equal(called(8, 4), '+4'); assert.deepEqual([3, 4, 5, 6, 2].map((v) => mark(v, 4)), ['birdie', 'par', 'bogey', 'double', 'eagle']);
});
test('our own sum: the better half of the last 20', () => {
  assert.equal(estimate([1, 2]), null); assert.equal(METHOD, 'own');
  for (const [n, k] of Object.entries({ 3: 2, 4: 2, 5: 3, 10: 5, 19: 10, 20: 10 })) { const e = estimate(Array(+n).fill(10)); assert.deepEqual([e.best, e.of, e.value], [k, +n, 10]); }
  assert.equal(estimate([4, 6, 8, 20]).value, 5); assert.equal(estimate([...Array(5).fill(1), ...Array(20).fill(12)]).value, 12, 'only the last 20 count'); assert.equal(estimate(Array(3).fill(80)).value, 54);
});
test('the common sum still adds up for anyone who switches to it', () => {
  const want = { 3: [1, -2], 4: [1, -1], 5: [1, 0], 6: [2, -1], 7: [2, 0], 8: [2, 0], 9: [3, 0], 11: [3, 0], 12: [4, 0], 14: [4, 0], 15: [5, 0], 16: [5, 0], 17: [6, 0], 18: [6, 0], 19: [7, 0], 20: [8, 0] };
  for (const [n, [k, add]] of Object.entries(want)) { const e = estimate(Array(+n).fill(10), 'usual'); assert.equal(e.best, k); assert.equal(e.value, 10 + add); }
  // 85 on a 71.4 / 128 course: 113 / 128 x 13.6 = 12.0. Three of those: 12.0 - 2.0.
  const h = handicap([1, 2, 3].map((i) => round(i, 13, { tee: { rating: 71.4, slope: 128 } })), of, 'usual'); assert.equal(h.results.r1.diff, 12); assert.equal(h.value, 10);
});
test('a worked example with a course rating', () => {
  // 85 on a course rated 71.4 is 13.6 over, whatever the slope says.
  for (const tee of [{ rating: 71.4 }, { rating: 71.4, slope: 128 }]) { const h = handicap([1, 2, 3].map((i) => round(i, 13, { tee })), of); assert.equal(h.results.r1.diff, 13.6); assert.equal(h.value, 13.6); assert.equal(h.rough, false); assert.deepEqual([h.best, h.of, h.need], [2, 3, 0]); }
  assert.ok(teeOk({ rating: 71.4 })); assert.ok(!teeOk({ rating: 71.4, slope: 20 })); assert.ok(!teeOk({ slope: 120 }));
});
test('without a rating it goes by par and says so', () => { const h = handicap([1, 2, 3].map((i) => round(i, 10)), of); assert.equal(h.results.r1.diff, 10); assert.equal(h.rough, true); assert.equal(h.value, 10); });
test('nines pair up, and part rounds wait', () => {
  const nine = (i, x) => ({ id: `n${i}`, course: 'n', at: 1e12 + i * 864e5, scores: Object.fromEntries(pars.slice(0, 9).map((p, k) => [k + 1, p + 1])), ...x });
  let h = handicap([nine(1)], of); assert.equal(h.half, true); assert.equal(h.need, 3);
  h = handicap([nine(1), nine(2, { tee: { rating: 35.1 } })], of); assert.equal(h.need, 2); assert.equal(h.results.n1.diff, 18.9, '9 over par, plus 9.9 over the rating');
  assert.deepEqual(counted(even(0), 18), [1, 18]); const front = Object.fromEntries(Object.entries(even(0)).filter(([k]) => +k <= 12)); assert.deepEqual(counted(front, 18), [1, 9]); assert.equal(counted({ 1: 4 }, 18), null);
});
test('a blow-up hole is limited, before and after you have an estimate', () => {
  const s = { ...even(0), 1: 15 }; let h = handicap([{ ...round(1, 0), scores: s }], of); assert.equal(h.results.r1.diff, 5, 'par + 5 while you have none');
  h = handicap([round(1, 0), round(2, 0), round(3, 0), { ...round(4, 0), scores: s }], of); assert.equal(h.results.r4.diff, 2, 'double bogey for a scratch player');
});
test('which rounds counted, the trend, and plus players', () => {
  const h = handicap([5, 12, 9, 7, 20].map((o, i) => round(i, o)), of); assert.deepEqual([...h.used].sort(), ['r0', 'r2', 'r3']); assert.equal(h.trend.length, 3); assert.equal(h.value, 7);
  assert.equal(show(-1.24), '+1.2'); assert.equal(show(9), '9.0'); assert.equal(show(null), '–'); assert.equal(handicap([{ ...round(1, 0), course: 'gone' }], of).of, 0);
});
test('a round on a course that came off the app still syncs', async () => {
  const { clean } = await import('../public/core/rounds.js'), read = (f) => JSON.parse(readFileSync(new URL(`../public/${f}.json`, import.meta.url))), retired = read('retired'), own = read('courses/index'), now = Date.now();
  assert.ok(retired.every((c) => c.id && c.name && c.city && (c.holes === 18 || c.holes === 9)) && !retired.some((c) => own.some((o) => o.id === c.id)));
  const r = { id: 'old-round-1', course: retired[0].id, day: '2026-12-20', at: now - 6 * 864e5, scores: { 1: 5, 18: 4 }, done: true, edited: now }, all = [...own, ...retired];
  assert.deepEqual(clean(r, all, now), r); assert.equal(clean({ ...r, scores: { 19: 4 } }, all, now), null); assert.deepEqual(clean({ ...r, pars: Array(18).fill(4) }, all, now).pars.length, 18); assert.equal(clean({ ...r, course: 'never-was' }, all, now), null);
});

test('pars of a course that came off are read from the copy on the phone, and never from the network', async () => {
  const { keptPars } = await import('../public/ui/saved.js'), before = globalThis.caches, course = JSON.stringify({ holes: pars.map((par) => ({ par })) });
  globalThis.caches = { open: async () => ({ match: async (f) => (f === 'courses/coto-north.json' ? new Response(course) : undefined) }) };
  try { assert.deepEqual(await keptPars('coto-north'), pars); assert.equal(await keptPars('big-canyon'), null); } finally { globalThis.caches = before; }
});

test('rounds, clubs and tees survive the move to the new address, and a made-up link can’t bring in nonsense', async () => {
  const { link, read } = await import('../public/ui/move.js'), courses = [{ id: 'oak-creek', pars: Array(18).fill(4) }], now = Date.now(), d = new Date(now), pars = [5, ...Array(17).fill(4)];
  const round = { id: 'round-one', course: 'oak-creek', day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, at: now, scores: { 1: 4, 2: 5 }, done: false, tee: { rating: 70.1, slope: 121 }, pars, edited: now }, url = await link({ rounds: [round], clubs: { Driver: 240 }, tees: { 'oak-creek': { rating: 70.1, slope: 121 } }, courses: ['oak-creek', 'nowhere'] });
  assert.match(url, /^https:\/\/www\.beatbogey\.com\/#bring=/); const got = await read(new URL(url).hash, courses, now);
  assert.deepEqual(got.rounds[0], round); assert.deepEqual(got.clubs, { Driver: 240 }); assert.deepEqual(got.tees['oak-creek'], { rating: 70.1, slope: 121 }); assert.deepEqual(got.courses, ['oak-creek']); assert.equal(got.lost, 0);
  const bad = await read(new URL(await link({ rounds: [{ ...round, scores: { 1: 99, 40: 2 } }, { ...round, course: 'x' }], clubs: { Driver: 9999, '<b>': 100 }, tees: { 'oak-creek': { rating: 1, slope: 1 } } })).hash, courses, now);
  assert.equal(bad.rounds.filter((r) => r.course !== 'oak-creek').length, 0); assert.ok(bad.rounds.every((r) => Object.values(r.scores).every((v) => v < 21))); assert.deepEqual(bad.clubs, {}); assert.deepEqual(bad.tees, {}); assert.equal(await read('#bring=not-a-real-link', courses), null);
});
