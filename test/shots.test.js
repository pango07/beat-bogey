// Shot tracking on a made-up cart ride, with GPS that drifts the way a phone's does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPack } from '../public/core/pack.js';
import { dist, YARD, pointInPolygon } from '../public/core/geo.js';
import { AutoHole } from '../public/core/autohole.js';
import { Shots, freeze, thaw, lengths } from '../public/core/shots.js';
import { Ride, spot, balls } from '../public/test-ride.js';
const pack = loadPack(JSON.parse(readFileSync(new URL('../public/courses/oak-creek.json', import.meta.url)))), H = pack.holes, yd = (m) => m / YARD;

/** Feeds a ride to the same two pieces the app uses, in the same order, and taps when the ride says so. */
function play(ride, { log, n = 1, each } = {}) {
  const s = new Shots(H, log), auto = new AutoHole(H); auto.choose(n); let cur = n;
  for (const f of ride.fixes) {
    auto.busy = s.open(cur); const at = auto.update(f.g, f.t); if (at !== cur) { s.close(cur, H[cur - 1].green.center); cur = at; }
    s.update(cur, f.g, f.t); each?.(f, s, cur);
    if (f.do === 'ball') s.mark(cur, s.here(f.g)); else if (f.do?.ball) s.mark(cur, f.do.ball, f.g); else if (f.do === 'again') s.again(cur, s.here(f.g)); else if (f.do === 'undo') s.undo();
  }
  return s;
}
const first = (h) => spot(h, 0, 14);

test('eighteen holes in a cart: one tap a ball, and every shot measured', () => {
  const miss = [], tee = []; let shots = 0, count = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const r = new Ride(first(H[0]), { seed }), truth = {}; for (const h of H) { r.hole(h, balls(h, seed)); truth[h.n] = r.truth; }
    const s = play(r); for (const h of H) {
      const want = truth[h.n], got = s.list(h.n); assert.equal(got.length, want.length - 1, `seed ${seed}, hole ${h.n}: ${got.length} shots, not ${want.length - 1}`);
      got.forEach((g, i) => { const e = Math.abs(yd(g.d - dist(want[i], want[i + 1]))); miss.push(e); count++; }); shots += got.length; tee.push(yd(dist(s.spots(h.n)[0].p, want[0]))); assert.ok(!s.spots(h.n)[0].about); assert.ok(s.log[h.n].done, `hole ${h.n} is finished`);
    }
  }
  miss.sort((a, b) => a - b); tee.sort((a, b) => a - b); const at = (l, q) => l[Math.floor(q * (l.length - 1))].toFixed(1);
  console.log(`${shots} shots, off by ${at(miss, .5)} yd in the middle, ${at(miss, .9)} at 9 in 10, ${at(miss, 1)} at worst. Tee spot off by ${at(tee, .5)}, worst ${at(tee, 1)}`);
  assert.ok(+at(miss, .5) < 4 && +at(miss, .9) < 9 && +at(miss, 1) < 20);
});
test('the number climbs from the tee as you ride, and stays quiet on the tee', () => {
  const h = H[0], seen = [], onTee = []; const r = new Ride(first(h), { seed: 4 }).hole(h, [[210, 8]], { green: false }); play(r, { each(f, s, n) { const l = s.live(n, f.g); if (dist(f.p, r.tee) < 6) onTee.push(l); else if (l && l.k === 1) seen.push([yd(l.d), yd(dist(r.tee, f.p))]); } });
  assert.ok(onTee.every((l) => !l), 'nothing shows while you’re still on the tee'); assert.ok(seen.length > 60); assert.ok(seen.every(([a, b]) => Math.abs(a - b) < 14)); assert.ok(Math.max(...seen.map((x) => x[0])) > 200);
});
test('waiting beside the back tee and hitting from a forward one uses the forward one', () => {
  const h = H.find((x) => x.tees.length > 1), mid = h.tees.map((t) => [t.poly.reduce((a, q) => a + q[0], 0) / t.poly.length, t.poly.reduce((a, q) => a + q[1], 0) / t.poly.length]).sort((a, b) => dist(b, h.green.center) - dist(a, h.green.center)), fwd = mid.at(-1); assert.ok(dist(mid[0], fwd) > 20);
  const r = new Ride(first(h), { seed: 2 }).stand(30).walk(fwd).stand(30).walk(spot(h, 60, 24)).drive(h, 180, 24).tap('ball'), s = play(r, { n: h.n }); assert.ok(yd(dist(s.spots(h.n)[0].p, fwd)) < 8);
});
test('stopping at a partner’s ball counts for nothing, and waiting on a forward tee doesn’t move yours', () => {
  const h = H.find((x) => x.par === 4 && x.tees.length > 1), r = new Ride(first(h), { seed: 3 }).hole(h, [[200, -9]], { green: false }), s = play(r, { n: h.n }); assert.equal(s.list(h.n).length, 1);
  const c = h.tees.map((t) => t.poly[0]).sort((a, b) => dist(a, h.green.center) - dist(b, h.green.center))[0], r2 = new Ride(first(h), { seed: 3 }).walk(h.line[0]).stand(40).walk(c).stand(40).drive(h, 200, 20).tap('ball'), s2 = play(r2, { n: h.n }); assert.ok(yd(dist(s2.spots(h.n)[0].p, h.line[0])) < 8);
});
test('the signal drops on the way: the shot still measures from the tee', () => {
  const h = H[0], r = new Ride(first(h), { seed: 5 }).walk(h.line[0]).stand(40); r.dark((q) => q.walk(first(h)).drive(h, 150, 24).stand(60)); r.drive(h, 205, 24).walk(spot(h, 205, 5)).stand(8).tap('ball'); const s = play(r), [a] = s.list(1);
  assert.ok(Math.abs(yd(a.d - dist(h.line[0], spot(h, 205, 5)))) < 10); assert.ok(!a.about);
});
test('the phone was locked on the tee: it counts from the back tee and says about', () => {
  const h = H[0], r = new Ride(spot(h, 170, 24), { seed: 6 }).stand(20).walk(spot(h, 200, 4)).stand(8); let live; r.tap('ball'); const s = play(r, { each(f, x, n) { live ||= x.live(n, f.g); } }); assert.ok(live.guess && live.about); const [a] = s.list(1); assert.ok(a.about); assert.ok(Math.abs(yd(a.d) - yd(dist(h.line[0], spot(h, 200, 4)))) < 8);
});
test('the ball is over there: mark it from the cart, and yardages come from the ball', () => {
  const h = H[0], ball = spot(h, 200, -20), r = new Ride(first(h), { seed: 7 }).walk(h.line[0]).stand(40).walk(first(h)).drive(h, 200, 24).stand(5).tap({ ball }); let from = [], gone = 0;
  const cut = r.fixes.length; r.walk(ball).stand(25).walk(spot(h, 200, 24)).drive(h, 300, 24); let i = 0; const s = play(r, { each(f, x, n) { if (++i > cut) { from.push(!!x.ball(n)); if (x.live(n, f.g)) gone++; } } });
  assert.ok(from[1], 'from the ball while you walk to it'); assert.ok(!from.at(-1)); assert.ok(gone > 20, 'the next shot starts by itself'); assert.equal(s.list(1).length, 1); assert.ok(dist(s.spots(1)[1].p, ball) < 0.01);
});
test('a shot marked at the wrong ball: undo it, take it out later, or drag it', () => {
  const h = H[0], wrong = spot(h, 150, 18), right = spot(h, 205, -6), start = () => new Ride(first(h), { seed: 8 }).walk(h.line[0]).stand(40).walk(first(h)).drive(h, 150, 24).walk(wrong).stand(6).tap('ball');
  const a = play(start().stand(4).tap('undo').drive(h, 205, 20).walk(right).tap('ball')); assert.equal(a.list(1).length, 1); assert.ok(Math.abs(yd(a.list(1)[0].d - dist(h.line[0], right))) < 9);
  const b = play(start().walk(spot(h, 150, 24)).drive(h, 205, 20).walk(right).tap('ball')); assert.equal(b.list(1).length, 2); b.drop(1, 1); assert.equal(b.list(1).length, 1); assert.ok(Math.abs(yd(b.list(1)[0].d - dist(h.line[0], right))) < 9);
  b.undo(); assert.equal(b.list(1).length, 2); b.keep(1); b.move(1, 1, right); assert.ok(dist(b.spots(1)[1].p, right) < 0.01); b.skip(1, 1); assert.ok(b.list(1)[0].skip); b.undo(); b.undo(); assert.ok(dist(b.spots(1)[1].p, wrong) < 9);
});
test('hitting another from the tee', () => {
  const h = H[0], went = (r) => r.walk(h.line[0]).stand(40).walk(first(h)).drive(h, 210, 24), back = (r) => r.drive(h, 0, 14).walk(spot(h, 1, 2)).stand(30), out = (r) => r.walk(first(h)).drive(h, 190, 24).walk(spot(h, 190, 3)).stand(6).tap('ball');
  // Lost it, nothing marked: it just starts over from where you stand.
  let s = play(out(back(went(new Ride(first(h), { seed: 9 })).walk(spot(h, 215, 40)).stand(60)))); assert.equal(s.list(1).length, 1); assert.ok(Math.abs(yd(s.list(1)[0].d - dist(spot(h, 1, 2), spot(h, 190, 3)))) < 9);
  // Marked a ball that turned out not to be yours: it offers to start over, and does nothing until you say so.
  let offered = 0; const r = back(went(new Ride(first(h), { seed: 9 })).walk(spot(h, 210, 5)).tap('ball').stand(20)); s = play(r, { each(f, x, n) { offered += x.now(n).again; } }); assert.ok(offered > 5); assert.equal(s.list(1).length, 1);
  s = play(out(r.tap('again'))); assert.equal(s.list(1).length, 1); assert.ok(Math.abs(yd(s.list(1)[0].d - dist(spot(h, 1, 2), spot(h, 190, 3)))) < 9);
});
test('a forgotten shot goes in where you stopped, and a long gap to the flag is left open', () => {
  const h = H.find((x) => x.par === 4 && x.length > 330), b = [[185, 6], [h.length - 4, 1]], r = new Ride(first(h), { seed: 10 }).hole(h, b, { tap: () => null, partner: false }), s = play(r, { n: h.n }); s.close(h.n, h.green.center);
  assert.equal(s.list(h.n).length, 0, 'that was two shots, so it isn’t written down as one'); s.add(h.n, 1, h.green.center); assert.ok(dist(s.spots(h.n)[1].p, spot(h, 185, 6)) < 9 || dist(s.spots(h.n)[1].p, spot(h, 185, 24)) < 30); assert.ok(s.close(h.n, h.green.center)); assert.equal(s.list(h.n).length, 2);
});
test('the last one closes at the flag by itself when you don’t tap on the green', () => {
  const s = play(new Ride(first(H[0]), { seed: 11 }).hole(H[0], balls(H[0]), { tap: (i, q) => (i < balls(H[0]).length - 1 ? 'ball' : null) }).hole(H[1], balls(H[1]))); const l = s.list(1); assert.equal(l.length, balls(H[0]).length); assert.ok(l.at(-1).about && !l[0].about); assert.ok(pointInPolygon(l.at(-1).to, H[0].green.poly));
});
test('stored shots come back the same, and nonsense doesn’t come in', () => {
  const s = play(new Ride(first(H[0]), { seed: 12 }).hole(H[0], balls(H[0]))); s.skip(1, 1); const cold = JSON.parse(JSON.stringify(freeze(s.log, pack.origin))), warm = new Shots(H, thaw(cold, pack.origin, 18));
  s.list(1).forEach((a, i) => { const b = warm.list(1)[i]; assert.ok(Math.abs(a.d - b.d) < 0.3); assert.deepEqual([a.about, a.skip], [b.about, b.skip]); assert.ok(Math.abs(lengths(cold[1])[i].yards - yd(a.d)) < 1.2); });
  assert.deepEqual(thaw({ 1: { s: [['x', 2]] }, 40: { s: [[33, -117]] }, 2: null }, pack.origin, 18), {}); assert.deepEqual(thaw(null, pack.origin, 18), {});
});
