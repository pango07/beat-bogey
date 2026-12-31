// The Record shot button, from the tee to the green: the real shot row on a page that isn't there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPack } from '../lib/core/pack.ts';
import { YARD, dist } from '../lib/core/geo.ts';
import { hits } from '../lib/core/hitting.ts';
import { Ride, spot } from '../lib/testing/ride.ts';

const page = {}, fakeEl = () => { const c = new Set(); return { hidden: true, textContent: '', kids: [], classList: { toggle(k, on) { if (on) c.add(k); else c.delete(k); }, contains: (k) => c.has(k) }, setAttribute() {}, addEventListener() {}, replaceChildren(...k) { this.kids = k; }, append(...k) { this.kids.push(...k); }, showModal() {}, close() {}, open: false }; };
globalThis.document = { getElementById: (id) => (page[id] ||= fakeEl()), createElement: fakeEl }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.ResizeObserver = class { observe() {} };
const { ShotTracker } = await import('../lib/ui/shots.ts');
const pack = loadPack(JSON.parse(readFileSync(new URL('../public/courses/oak-creek.json', import.meta.url)))), H = pack.holes, yd = (m) => Math.round(m / YARD);

/** The screen, as far as shots go. */
function screen({ sim = false, n = 1, saved = {} } = {}) {
  const S = { n, me: sim ? H[n - 1].line[0] : null, target: null, said: [], paused: 0, acc: true, on: true, asks: true, manual: false, clock: 0, kept: { ...saved } };
  const store = { get: (k, d) => structuredClone(S.kept[k] ?? d), set: (k, v) => { S.kept[k] = structuredClone(v); } };
  const T = (S.T = new ShotTracker(store, { on: () => S.on, rounds: () => [], today: () => '2026-12-28', hole: (k) => H[k - 1], n: () => S.n, me: () => S.me, age: () => 0, manual: () => S.manual, from: () => 'the back tee', steady: () => S.acc, target: () => S.target, aimed: (p) => { S.target = p; }, flag: (k) => H[k - 1].green.center, judge() {}, say: (t) => S.said.push(t), render: () => T.paint(true), dark: () => false, asks: () => S.asks, hitting: { guess: () => ['Driver', '7 iron', '9 iron'], ask() {} }, club: () => null, marked: () => { S.paused++; } }));
  T.start(pack, sim); if (sim) T.tee(); T.paint(true);
  S.row = () => (T.paint(true), page.shotRow.hidden ? null : { big: page.shotD.textContent.replace(',', ''), says: page.shotWhat.textContent, button: page.ballBtn.hidden ? '' : page.shotAct.textContent, undo: !page.undoBtn.hidden, orange: page.ballBtn.classList.contains('bb-btn-primary'), score: page.scoreBtn.classList.contains('bb-btn-primary'), club: !page.hitAsk.hidden });
  S.go = (p) => { S.me = [...p]; T.moved(S.me, (S.clock += 1000)); T.paint(true); return S.row(); }; S.tap = () => { page.ballBtn.onclick(); return S.row(); }; S.undo = () => { page.undoBtn.onclick(); return S.row(); };
  S.ride = (r) => { for (const f of r.fixes) { S.me = f.g; T.moved(f.g, (S.clock = f.t)); if (f.do) page.ballBtn.onclick(); } return S.row(); }; S.pick = (i) => { page.hitPick.kids[i].onclick(); return S.row(); }; return S;
}
const HINT = 'at your ball', h = H[0];

test('practice: the button is there from the tee to the green, and it asks for the club', () => {
  const S = screen({ sim: true }); assert.deepEqual(S.row(), { big: '', says: HINT, button: 'Record shot', undo: false, orange: false, score: false, club: false }, 'nothing is orange on the tee');
  let r = S.tap(); assert.equal(r.says, HINT); assert.match(S.said.at(-1), /^Got it\. Walk to your ball/); assert.equal(S.T.t.list(1).length, 0, 'nothing is recorded on the tee');
  r = S.go(spot(h, 200)); assert.equal(+r.big, yd(dist(h.line[0], spot(h, 200)))); assert.ok(r.orange && !r.score && r.button === 'Record shot', 'one orange button, and it’s this one');
  r = S.tap(); assert.ok(r.club && r.undo && !r.score && !r.orange); assert.equal(r.button, 'Record shot'); assert.equal(S.paused, 1, 'the walk waits for the answer');
  r = S.pick(1); assert.ok(!r.club); assert.equal(r.says, '7 iron'); r = S.tap(); assert.equal(S.T.t.list(1).length, 1, 'a second tap in the same place adds nothing'); assert.equal(+r.big, yd(S.T.t.list(1)[0].d));
  S.go(spot(h, 320)); S.tap(); r = S.go(h.green.center); assert.equal(r.button, 'Record shot'); r = S.tap(); assert.equal(r.button, '', 'on the green there’s nothing left to record'); assert.ok(r.undo && r.club); assert.equal(S.T.t.list(1).length, 3);
  assert.deepEqual(S.kept, {}, 'practice keeps nothing'); assert.deepEqual(hits(S.T.all, () => null), []);
});
test('practice: Undo goes back to the shot on its way, without waiting for you to move', () => {
  const S = screen({ sim: true }); S.go(spot(h, 200)); S.tap(); let r = S.undo(); assert.ok(r.orange && r.button === 'Record shot' && !r.undo); assert.equal(+r.big, yd(dist(h.line[0], spot(h, 200)))); r = S.tap(); assert.equal(S.T.t.list(1).length, 1); assert.ok(r.club);
});
test('practice: Hit it records its shot, and the walk there as one when you’d dragged yourself on', () => {
  const S = screen({ sim: true }), a = spot(h, 190), b = spot(h, 330); S.go(a); S.T.landed(h.line[0], a); assert.equal(S.T.t.list(1).length, 1); assert.ok(S.row().club);
  const c = spot(h, 260); S.go(c); S.go(b); S.T.landed(c, b); assert.deepEqual(S.T.t.list(1).map((q) => yd(q.d)), [yd(dist(h.line[0], a)), yd(dist(a, c)), yd(dist(c, b))]);
});
test('practice: coming back to a hole, or walking it again, starts it fresh', () => {
  const S = screen({ sim: true }); S.go(spot(h, 200)); S.tap(); S.go(h.green.center); S.tap(); S.n = 2; S.me = H[1].line[0]; S.T.tee(); assert.equal(S.row().says, HINT); S.n = 1; S.me = h.line[0]; S.T.tee(); assert.equal(S.row().says, HINT); assert.ok(!S.row().undo); assert.equal(S.T.t.list(1).length, 0);
});
test('a real hole on made-up GPS: the hint on the tee, live yards after it, and the shot is kept', () => {
  const S = screen(); assert.equal(S.row(), null, 'nothing before there’s a position'); let r = S.ride(new Ride(spot(h, 0, 14), { seed: 3 }).walk(spot(h, 0)).stand(30)); assert.equal(r.says, HINT); assert.equal(r.button, 'Record shot');
  r = S.ride(new Ride(spot(h, 0), { seed: 4, t: S.clock }).walk(spot(h, 3, 14)).drive(h, 205, 24).walk(spot(h, 205, 4)).stand(8).tap('ball')); assert.equal(S.T.t.list(1).length, 1); assert.ok(r.club && r.undo); assert.ok(S.kept.shots[0].holes[1].s.length === 2, 'kept');
});
test('tapped on the way to the tee, it’s only a first guess', () => {
  const S = screen(); S.go(spot(h, -30, 10)); S.tap(); assert.ok(dist(S.T.t.spots(1)[0].p, spot(h, -30, 10)) < 1); S.ride(new Ride(spot(h, -30, 10), { seed: 2, t: S.clock }).walk(h.line[0]).stand(40)); assert.ok(dist(S.T.t.spots(1)[0].p, h.line[0]) < 6, 'the tee box wins');
});
test('a chip from beside the green counts, and wobble next to your ball doesn’t', () => {
  const c = h.green.center, e = [...Array(80).keys()].map((i) => spot(h, h.length - i)).find((p) => !S0(p)); function S0(p) { return screen().T.t.on(1, p); }
  const S = screen({ sim: true }); S.go(e); S.tap(); let r = S.go([e[0] + 3, e[1]]); assert.ok(!r.orange); const inn = [...Array(60).keys()].map((i) => [e[0] + ((c[0] - e[0]) * i) / 60, e[1] + ((c[1] - e[1]) * i) / 60]).find((p) => dist(p, e) > 7); assert.ok(dist(inn, e) < 14); r = S.go(inn); assert.ok(r.orange); r = S.tap(); assert.equal(r.button, ''); assert.equal(S.T.t.list(1).length, 2);
});
test('shaky GPS: it holds on, then records by itself, and a second tap calls it off', () => {
  const S = screen({ sim: true }); S.go(spot(h, 200)); S.acc = false; let r = S.tap(); assert.equal(r.button, 'Hold on…'); r = S.tap(); assert.equal(r.button, 'Record shot'); S.tap(); S.acc = true; r = S.go(spot(h, 201)); assert.equal(S.T.t.list(1).length, 1); assert.ok(r.club);
});
test('marked from the cart: a tap before you’re past the ball leaves it where it is', () => {
  const S = screen({ sim: true }), ball = spot(h, 200, -20); S.go(spot(h, 200, 24)); S.target = ball; S.T.spotted(ball); assert.equal(S.row().button, 'Record it there'); S.tap(); assert.ok(dist(S.T.t.spots(1)[1].p, ball) < 0.01); S.tap(); assert.match(S.said.at(-1), /^That ball’s in/); assert.ok(dist(S.T.t.spots(1)[1].p, ball) < 0.01); assert.equal(S.T.t.list(1).length, 1);
});
test('no row when shots are off, off the course, or looking at a hole you’re nowhere near', () => {
  const S = screen({ sim: true }); S.on = false; assert.equal(S.row(), null); const R = screen(); R.go(h.line[0]); R.manual = true; const far = H.find((x) => dist(x.line[0], h.line[0]) > 300 && !R.T.t.near(x.n, h.line[0])); R.n = far.n; assert.equal(R.row(), null);
});
test('a round from the version before carries on in the middle of a hole', () => {
  const A = screen(); A.ride(new Ride(spot(h, 0, 14), { seed: 3 }).walk(spot(h, 0)).stand(30).walk(spot(h, 3, 14)).drive(h, 205, 24).walk(spot(h, 205, 4)).stand(8).tap('ball')); const was = JSON.stringify(A.kept.shots), S = screen({ saved: A.kept }); let r = S.go(spot(h, 205, 4)); assert.equal(r.button, 'Record shot'); assert.ok(!r.undo); assert.equal(JSON.stringify(S.kept.shots), was); r = S.go(spot(h, 300)); assert.ok(r.orange); S.tap(); assert.equal(S.kept.shots[0].holes[1].s.length, 3);
});
