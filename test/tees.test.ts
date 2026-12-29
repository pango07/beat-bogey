// Matching a color to its tee boxes. test/tees.json is 14 courses where OpenStreetMap has at least two colors on every hole, so the right answer is known.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadPack } from '../lib/core/pack.ts';
import { dist, lineLength } from '../lib/core/geo.ts';
import { ALL, doubt, lengthFrom, mapped, place, reach, spotAt, teeSpot, teesOk } from '../lib/core/tees.ts';
import { Shots } from '../lib/core/shots.ts';
import { read, link } from '../lib/ui/move.ts';

const json = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url))), sum = (l) => l.reduce((a, b) => a + b, 0);
const known = Object.values(json('./tees.json')).map(({ row, holes }) => ({ row, holes: holes.map((h, i) => ({ n: i + 1, line: h.line, length: lineLength(h.line), tees: h.tees.map((c) => ({ c })) })) }));
const pack = (id) => loadPack(json(`../public/courses/${id}.json`)), total = (P) => sum(P.map((q) => q.yards));

test('one total from the card finds the right tee on most holes, and says where it is less sure', () => {
  const sure = [], soft = []; for (const { row, holes } of known) for (const [c, map] of Object.entries(mapped(row, holes))) {
    const truth = place(holes, {}, map), P = place(holes, { yards: total(truth) }); P.forEach((q, i) => (q.about ? soft : sure).push(Math.abs(lengthFrom(q.p, holes[i]) - truth[i].yards)));
  }
  const good = (l) => l.filter((e) => e <= 10).length / l.length; assert.ok(sure.length > 400, `${sure.length} sure`); assert.ok(good(sure) > 0.88, `sure ${good(sure)}`); assert.ok(good([...sure, ...soft]) > 0.78, `all ${good([...sure, ...soft])}`); assert.ok(sure.length > soft.length);
});
test('it beats the back tee by a lot, for everyone who is not on it', () => {
  let ours = 0, back = 0, n = 0; for (const { row, holes } of known) for (const map of Object.values(mapped(row, holes))) { const truth = place(holes, {}, map); if (total(truth) > reach(holes).long * 0.95) continue; place(holes, { yards: total(truth) }).forEach((q, i) => { n++; ours += Math.abs(q.yards - truth[i].yards); back += Math.abs(holes[i].length / 0.9144 - truth[i].yards); }); }
  assert.ok(n > 200); assert.ok(ours * 4 < back, `${(ours / n).toFixed(1)} against ${(back / n).toFixed(1)} yards`);
});
test('a shorter total never moves a tee back', () => {
  for (const { holes } of known.slice(0, 5)) { const R = reach(holes); let last = null; for (let y = R.long; y >= R.short; y -= 100) { const P = place(holes, { yards: y }).map((q) => lengthFrom(q.p, holes[q.n - 1])); if (last) P.forEach((d, i) => assert.ok(d <= last[i] + 13, `hole ${i + 1}`)); last = P; } } // 13: from a drawn box to the spot where one is missing
});
test('a hole typed from the card counts, and the others make up the rest', () => {
  const { holes } = known[0], R = reach(holes), y = Math.round((R.long + R.short) / 2), P = place(holes, { yards: y }), want = P[4].yards + 60, Q = place(holes, { yards: y, fix: { 5: want } });
  assert.equal(Q[4].yards, want); assert.equal(Q[4].about, false); assert.ok(Math.abs(lengthFrom(Q[4].p, holes[4]) - want) <= 12.5); assert.ok(sum(Q.filter((q) => q.n !== 5).map((q) => q.yards)) <= sum(P.filter((q) => q.n !== 5).map((q) => q.yards)));
});
test('holes with one box, or none: an estimate, and marked as one', () => {
  const holes = known[0].holes.map((h) => ({ ...h, tees: h.tees.slice(0, 1) })), R = reach(holes), P = place(holes, { yards: Math.round(R.long * 0.85) });
  for (const q of P) { const e = lengthFrom(q.p, holes[q.n - 1]); assert.ok(Math.abs(e - q.yards) < 1.5); if (q.yards > 90) assert.equal(q.about, true); } assert.ok(Math.abs(total(P) - R.long * 0.85) < 60);
  assert.ok(place(holes, { yards: R.long }).every((q) => !q.about && q.box === 0)); const none = holes.map((h) => ({ ...h, tees: [] })); assert.ok(place(none, { yards: reach(none).long }).every((q) => q.about && q.box === -1));
});
// A hole takes a box within 25 yards of its share, so on a par 60 a total can be further out than 7%.
test('every course that comes with the code: any total in range gives a spot on every hole', () => {
  for (const f of readdirSync(new URL('../public/courses/', import.meta.url)).filter((f) => f !== 'index.json')) {
    const H = pack(f.slice(0, -5)).holes, R = reach(H); for (const k of [1.1, 1, 0.9, 0.8, 0.7]) { const y = Math.round(R.long * k), P = place(H, { yards: y }); assert.equal(P.length, H.length); for (const q of P) { assert.ok(q.p.every(Number.isFinite), f); const d = lengthFrom(q.p, H[q.n - 1]); assert.ok(Math.abs(d - q.yards) < 6, `${f} ${q.n}: ${d} ${q.yards}`); } if (y > R.short) assert.ok(Math.abs(total(P) - y) < Math.max(y * 0.07, 18 * H.length), `${f} ${y} ${total(P)}`); }
  }
});
test('spotAt: that many yards out, behind the start too', () => { for (const h of pack('oak-creek').holes) for (const y of [100, 140, h.length / 0.9144 + 25]) if (y > 100 || h.par > 3) assert.ok(Math.abs(lengthFrom(spotAt(h, y), h) - y) < 0.5); });
test('a total that cannot be this course is questioned', () => {
  const H = pack('oak-creek').holes, R = reach(H); assert.equal(doubt(H, R.long), ''); assert.equal(doubt(H, Math.round(R.long / 2)), 'nine'); assert.equal(doubt(H, 9000), 'long'); assert.equal(doubt(H, 1200), 'short'); assert.equal(doubt(H, 372), 'short');
  const nine = H.slice(0, 9); assert.equal(doubt(nine, reach(nine).long * 2), 'double'); assert.equal(place(H, {}), null); assert.equal(place(H, { fix: { 1: 300 } }), null);
});
test('the map’s own colors: used as they are, dropped when the course file has changed', () => {
  const { row, holes } = known[0], M = mapped(row, holes), c = Object.keys(M)[0], P = place(holes, {}, M[c]); assert.ok(P.every((q) => !q.about && q.box === M[c][q.n]));
  assert.deepEqual(mapped(row, [...holes.slice(1), { ...holes[0], tees: [] }]), {}); assert.deepEqual(mapped(undefined, holes), {}); assert.ok(place(holes, { yards: reach(holes).short }, M[c]).some((q) => q.box !== M[c][q.n])); // what you typed wins
  const T = json('../public/tees.json').courses; assert.ok(Object.keys(T).length > 300); for (const [id, r] of Object.entries(T)) { assert.match(r.boxes, /^([0-9a-z]{9}|[0-9a-z]{18})$/, id); const C = Object.keys(r).filter((k) => k !== 'boxes'); assert.ok(C.length && C.every((k) => ALL.includes(k) && r[k].length === r.boxes.length && [...r[k]].every((v, i) => v === '-' || parseInt(v, 36) < parseInt(r.boxes[i], 36))), id); }
});
test('shots start from your tee when the app never saw you hit', () => {
  const h = pack('oak-creek').holes[0], far = spotAt(h, 100), a = new Shots([h]).live(1, far); assert.equal(a.d, dist(h.line[0], far)); const mine = spotAt(h, h.length / 0.9144 - 60); h.from = { p: mine }; assert.deepEqual(teeSpot(h), mine);
  const s = new Shots([h]), b = s.live(1, far); assert.ok(Math.abs(a.d - b.d - 55) < 8); s.mark(1, far); assert.deepEqual(s.spots(1)[0], { p: mine, about: 1 }); delete h.from;
});
test('kept picks are checked, and come along in the link from the old address', async () => {
  assert.deepEqual(teesOk({ use: 'White', set: { White: { yards: 6104.4, fix: { 7: 155, 40: 300, 2: 'x' }, rating: { rating: 69.8 } }, Pink: { yards: 6000 }, Red: { yards: 5 } } }), { use: 'White', set: { White: { yards: 6104, fix: { 7: 155 }, rating: { rating: 69.8 } }, Red: {} } });
  assert.deepEqual(teesOk(null), { set: {} }); assert.deepEqual(teesOk({ use: 'White', set: {} }), { set: {} });
  const u = await link({ rounds: [], teebox: { 'oak-creek': { use: 'Blue', set: { Blue: { yards: 6400 } } }, nowhere: { use: 'Blue', set: { Blue: {} } } } }), d = await read(new URL(u).hash, [{ id: 'oak-creek', pars: [] }]); assert.deepEqual(d.teebox, { 'oak-creek': { use: 'Blue', set: { Blue: { yards: 6400 } } } });
});
