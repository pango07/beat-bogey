import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { current, unsaved, upgrade, merge, clean, tally, boards } from '../public/core/rounds.js';
const courses = JSON.parse(readFileSync(new URL('../public/courses/index.json', import.meta.url))), oc = courses.find((c) => c.id === 'oak-creek'), now = Date.now();
const all = (over) => Object.fromEntries(oc.pars.map((p, i) => [i + 1, p + (i < over ? 1 : 0)]));
const R = (x) => ({ id: 'round-000' + Math.random(), course: 'oak-creek', day: '2026-12-25', at: now, scores: {}, edited: 1, ...x });

test('pars in the course list match the course files', () => { for (const c of courses) assert.deepEqual(c.pars, JSON.parse(readFileSync(new URL(`../public/courses/${c.id}.json`, import.meta.url))).holes.map((h) => h.par)); });
test('old rounds are kept and get an id', () => { const [r] = upgrade([{ course: 'oak-creek', day: '2026-12-25', at: 5, scores: { 1: 4 } }], () => 'new-id'); assert.equal(r.id, 'new-id'); assert.equal(r.edited, 5); assert.equal(unsaved([r]).length, 1); });
test('a finished round is closed', () => { const a = R({ done: true }), b = R({}); assert.equal(current([a], 'oak-creek', '2026-12-25'), null); assert.equal(current([a, b], 'oak-creek', '2026-12-25'), b); });
test('merge keeps the newest of each and loses nothing', () => {
  const local = [R({ id: 'same', edited: 5, synced: 5 }), R({ id: 'newer-here', edited: 9, synced: 5 }), R({ id: 'only-here', edited: 3 }), R({ id: 'deleted-there', edited: 4, synced: 4 })];
  const out = merge(local, [R({ id: 'same', edited: 7, scores: { 1: 3 } }), R({ id: 'newer-here', edited: 5 }), R({ id: 'only-there', edited: 2 })]), by = Object.fromEntries(out.map((r) => [r.id, r]));
  assert.deepEqual(Object.keys(by).sort(), ['newer-here', 'only-here', 'only-there', 'same']); assert.equal(by.same.scores[1], 3); assert.equal(by['newer-here'].edited, 9);
  assert.deepEqual(unsaved(out).map((r) => r.id).sort(), ['newer-here', 'only-here']);
});
test('bad rounds are refused', () => {
  const ok = R({ id: 'abcdefgh', scores: { 1: 4 }, edited: now }); assert.ok(clean(ok, courses, now)); assert.equal(clean({ ...ok, extra: 1 }, courses, now).extra, undefined);
  for (const x of [{ id: 'x' }, { course: 'augusta' }, { day: 'today' }, { scores: { 19: 4 } }, { scores: { 1: 0 } }, { scores: { 1: 4.5 } }, { scores: { 1: '4' } }, { at: now + 9e9 }]) assert.equal(clean({ ...ok, ...x }, courses, now), null, JSON.stringify(x));
  assert.ok(clean({ ...ok, edited: now + 9e9 }, courses, now).edited <= now + 60e3);
});
test('leaderboards', () => {
  const rounds = [
    { user: 'a', name: 'Ann', day: '2026-12-25', at: 3, scores: { 1: oc.pars[0] - 1, 2: oc.pars[1] } }, { user: 'b', name: 'Bo', day: '2026-12-25', at: 4, scores: { 1: oc.pars[0] } }, { user: 'c', name: 'Cy', day: '2026-12-25', at: 4, scores: { 1: oc.pars[0], 2: oc.pars[1] } },
    { user: 'a', name: 'Ann', day: '2026-12-20', at: 1, scores: all(9) }, { user: 'a', name: 'Ann', day: '2026-12-21', at: 2, scores: all(5) }, { user: 'b', name: 'Bo', day: '2026-12-21', at: 2, scores: all(5) }, { user: 'c', name: 'Cy', day: '2025-12-21', at: 0, scores: { 3: 1 } }];
  const b = boards(rounds, oc.pars, '2026-12-25', '2026');
  assert.deepEqual(b.today.map((r) => [r.place, r.user, r.over, r.thru]), [['1', 'a', -1, 2], ['T2', 'c', 0, 2], ['T2', 'b', 0, 1]]);
  assert.deepEqual(b.best.map((r) => [r.place, r.user, r.total]), [['T1', 'a', oc.par + 5], ['T1', 'b', oc.par + 5]]);
  assert.deepEqual([b.holes[2].low, b.holes[2].names], [1, ['Cy']]); assert.deepEqual([b.holes[0].low, b.holes[0].users], [oc.pars[0] - 1, ['a']]);
  assert.deepEqual(b.birdies.map((r) => [r.user, r.birdies]), [['a', 1], ['c', 0], ['b', 0]]);
  assert.deepEqual(tally({ 1: 5, 2: 4 }, [4, 4]), { total: 9, thru: 2, over: 1 });
});
