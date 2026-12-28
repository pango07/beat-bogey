// How far you hit each club: which shots count, what the page says, and which clubs get offered.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPack } from '../public/core/pack.js';
import { YARD } from '../public/core/geo.js';
import { CLUBS, CODES, codeOf, nameOf } from '../public/core/clubs.js';
import { Shots, freeze, lengths, mend, thaw } from '../public/core/shots.js';
import { ENOUGH, guess, hits, hitting, newest, reckon, usual } from '../public/core/hitting.js';
import { rng, spot } from '../public/test-ride.js';
import { REAL, madeUp } from '../public/test-hits.js';
const pack = loadPack(JSON.parse(readFileSync(new URL('../public/courses/oak-creek.json', import.meta.url)))), H = pack.holes;
const shot = (yards, x = {}) => ({ yards, club: '7 iron', tee: false, to: null, about: false, skip: false, at: 1, ...x }), many = (l, x) => l.map((y) => shot(y, x));

test('every club has its own short name, and it goes both ways', () => { assert.equal(CODES.length, CLUBS.length); assert.equal(new Set(CODES).size, CLUBS.length); for (const c of CLUBS) assert.equal(nameOf(codeOf(c)), c); assert.equal(nameOf('11i'), null); assert.equal(codeOf(null), null); });

test('the club goes with its shot: stored, read back, taken off, and old rounds stay as they were', () => {
  const s = new Shots(H), h = H[0]; s.tee(1, spot(h, 0), 2); s.mark(1, spot(h, 200)); s.mark(1, spot(h, 300)); s.hit(1, 1, 'D'); s.hit(1, 2, '7i'); s.skip(1, 2); s.hit(1, 0, '7i'); s.hit(1, 9, '7i');
  const cold = JSON.parse(JSON.stringify(freeze(s.log, pack.origin))); assert.equal(cold[1].s[0].length, 2); assert.deepEqual(cold[1].s[1].slice(2), [0, 'D']); assert.deepEqual(cold[1].s[2].slice(2), [2, '7i']);
  assert.deepEqual(new Shots(H, thaw(cold, pack.origin, 18)).list(1).map((q) => [q.club, q.skip]), [['D', false], ['7i', true]]); assert.deepEqual(lengths(cold[1]).map((q) => q.club), ['D', '7i']);
  mend(cold[1], 1, null); assert.equal(cold[1].s[1].length, 2); mend(cold[1], 1, '3w'); assert.deepEqual(cold[1].s[1].slice(2), [0, '3w']); mend(cold[1], 2, null); assert.deepEqual(cold[1].s[2].slice(2), [2]); mend(cold[1], 1, 'putter'); assert.equal(cold[1].s[1].length, 2);
  const old = { 1: { s: [[33.6, -117.8], [33.601, -117.8], [33.602, -117.8, 1]] } }; assert.deepEqual(freeze(thaw(old, pack.origin, 18), pack.origin), old); assert.ok(lengths(old[1]).every((q) => !('club' in q)));
  assert.ok(!('club' in thaw({ 1: { s: [[33.6, -117.8], [33.601, -117.8, 0, '<b>']] } }, pack.origin, 18)[1].s[1]));
  // Taking out a wrong ball takes its club along, and Undo of a mark isn't used up by a club.
  s.drop(1, 1); assert.deepEqual(s.list(1).map((q) => q.club), ['7i']); s.undo(); assert.equal(s.list(1)[0].club, 'D'); s.hit(1, 1, null); assert.ok(!s.list(1)[0].club);
});

test('one number, and awful shots don’t bend it', () => {
  const good = [148, 152, 139, 144, 150, 146, 141], a = usual(many(good)); assert.equal(a.yards, 146); assert.equal(a.best, 152); assert.ok(a.lo >= 139 && a.hi <= 152);
  const b = usual(many([...good, 12, 60, 88, 290])); assert.equal(b.yards, 146); assert.deepEqual(b.left, { short: 3, touch: 0, long: 1, open: 0 }); assert.equal(b.best, 152, 'two shots measured as one is never the longest');
  assert.equal(usual([]).yards, null); assert.equal(usual(many([150, 60])).yards, 150);
});
test('part swings, filled-in ends and shots taken out don’t count', () => {
  const q = usual([...many([80, 82, 78, 84, 79]), shot(30, { to: 32 }), shot(44, { to: 45 }), shot(55, { to: 56 }), shot(81, { about: true }), shot(300, { skip: true })], { typed: 82 }); assert.equal(q.n, 5); assert.equal(q.yards, 80); assert.equal(q.left.touch, 3);
  const chips = usual(many([20, 25, 31, 18, 22], { to: 24 })); assert.equal(chips.n, 0); assert.equal(chips.yards, null);
});
test('one chunked iron in a round isn’t that club’s number, when you’ve hit it before', () => { const all = many([150, 148, 152, 155, 146, 87]), S = hitting(all.slice(-1), {}, all); assert.equal(S.clubs[0].n, 0); assert.equal(S.clubs[0].left.short, 1); assert.equal(hitting(all.slice(-1)).clubs[0].yards, 87); });
test('a few shots stay a few: no spread until there are enough', () => { const q = usual(many([150, 141])); assert.equal(q.n, 2); assert.equal(q.lo, undefined); assert.ok('lo' in usual(many(Array(ENOUGH).fill(150)))); });

test('drives: old rounds count, a named iron doesn’t, and a bag without a driver uses what leaves the tee', () => {
  const tee = (y, club = null, x = {}) => shot(y, { club, tee: true, ...x }), S = hitting([tee(240), tee(250), tee(235, 'Driver'), tee(190, '5 iron'), tee(120), shot(150, { club: null }), shot(230, { club: 'Driver' })]);
  assert.equal(S.drives.n, 4); assert.equal(S.drives.bare, 2); assert.equal(S.drives.left.short, 1); assert.deepEqual(S.clubs.map((c) => c.name), ['5 iron']); assert.equal(S.bare, 4);
  assert.equal(hitting([tee(210, '3 wood'), tee(205, '3 wood')], { '3 wood': 210 }).drives.n, 2); assert.equal(hitting([tee(210, '3 wood'), tee(205, '3 wood')], { Driver: 240, '3 wood': 210 }).drives.n, 0);
});
test('from what the phone keeps: pars pick the drives, a finished hole says how far was left', () => {
  const at = (h, l) => l.map((a) => spot(H[h - 1], a)), s = new Shots(H), four = H.find((h) => h.par === 4).n, three = H.find((h) => h.par === 3).n; for (const [n, l] of [[four, [0, 210, H[four - 1].length]], [three, [0, H[three - 1].length]]]) { const [t, ...b] = at(n, l); s.tee(n, t, 2); b.forEach((p) => s.mark(n, p)); }
  const store = [{ course: 'oak-creek', day: '2026-12-1', at: 5, round: 'r', holes: freeze(s.log, pack.origin) }, { course: 'gone', at: 9, holes: {} }], L = hits(store, (id) => (id === 'oak-creek' ? H.map((h) => h.par) : null)), a = L.filter((h) => h.hole === four), b = L.filter((h) => h.hole === three);
  assert.deepEqual(a.map((h) => h.tee), [true, false]); assert.ok(!b[0].tee); assert.ok(Math.abs(a[0].yards - 210 / YARD) < 12); assert.ok(Math.abs(a[1].to - a[1].yards) <= 1); assert.equal(newest(store, 5).length, 1); assert.ok(hits(store, () => null).every((h) => !h.tee));
});

test('the club you hit is one of the three offered, nearly every time', () => {
  const real = { Driver: 238, '3 wood': 215, '5 wood': 200, '5 iron': 172, '6 iron': 161, '7 iron': 150, '8 iron': 138, '9 iron': 126, 'Pitching wedge': 112, 'Sand wedge': 84 }, R = rng(7), n = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R()), pct = (bag, list = []) => {
    let ok = 0, all = 0; for (let i = 0; i < 3000; i++) {
      const tee = i % 3 === 0, to = tee ? 330 + 90 * R() : 70 + 180 * R(), names = Object.keys(real), club = tee ? (R() < 0.8 ? 'Driver' : '3 wood') : names.slice(1).reduce((b, c) => (Math.abs(real[c] - to) < Math.abs(real[b] - to) ? c : b)), bad = R() < 0.15 ? 0.55 + 0.3 * R() : 1, yards = Math.round(real[club] * bad * (1 + 0.05 * n()));
      const g = guess({ yards, tee, to: Math.round(to) }, bag, list); assert.equal(g.length, 3); assert.equal(new Set(g).size, 3); all++; ok += g.includes(club);
    } return ok / all;
  };
  const typed = pct(reckon([], real)), blank = pct(reckon([], {})); console.log(`offered in the first three: ${Math.round(typed * 100)} in 100 with the clubs typed in, ${Math.round(blank * 100)} with none`); assert.ok(typed > 0.95); assert.ok(blank > 0.6);
});
test('the club tapped under This shot is always offered, longest first', () => { const g = guess({ yards: 150, tee: false, to: 152 }, reckon([], {}), [], '9 iron'); assert.ok(g.includes('9 iron')); assert.deepEqual(g, [...g].sort((a, b) => CLUBS.indexOf(a) - CLUBS.indexOf(b))); });
test('holes with no tap on the green don’t make the irons look short', () => {
  const rounds = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, course: 'oak-creek', day: '2026-12-1', at: i })), pars = H.map((h) => h.par), typed = Object.fromEntries(Object.entries(REAL).map(([n, y]) => [n, Math.round(y * 1.1)]));
  for (const how of ['forgot', 'filled in']) for (let seed = 1; seed < 7; seed++) {
    const m = madeUp(pack, rounds, { off: 0.27, seed }); for (const r of m) for (const [n, L] of Object.entries(r.holes)) if (n % 3) { if (how === 'forgot') { L.s.pop(); delete L.done; } else { const e = L.s.at(-1); L.s[L.s.length - 1] = [e[0], e[1], 1, ...e.slice(3)]; } }
    const S = hitting(hits(m, () => pars), typed); assert.ok(Math.abs(S.drives.yards - REAL.Driver) <= 6); assert.ok(S.clubs.some((c) => c.left.open > 0));
    for (const c of S.clubs) if (c.n >= 5) assert.ok(Math.abs(c.yards - REAL[c.name]) <= 18, `${how}, seed ${seed}: ${c.name} ${c.yards}, really ${REAL[c.name]}`);
  }
});
test('a topped tee shot on a par 4 still offers the driver', () => { for (const y of [60, 165, 240]) assert.ok(guess({ yards: y, tee: true, to: 374 }, reckon([], { Driver: 245, '3 wood': 225, '6 iron': 175, '7 iron': 162, '8 iron': 150 })).includes('Driver')); });
test('your own drives set the scale when nothing is typed in', () => { const l = [240, 262, 255, 251].map((y) => shot(y, { club: null, tee: true })), b = reckon(l, {}); assert.equal(b.Driver, 253); assert.ok(b['7 iron'] > 155 && b['7 iron'] < 170); assert.equal(reckon(l, { '7 iron': 150 })['7 iron'], 150); });
test('a season of made-up golf, mishits and chips and GPS wobble in it, gives back the player it was made from', () => {
  const rounds = Array.from({ length: 20 }, (_, i) => ({ id: `r${i}`, course: 'oak-creek', day: '2026-12-1', at: i })), L = hits(madeUp(pack, rounds), () => H.map((h) => h.par)), S = hitting(L), off = []; assert.ok(S.drives.n > 100); off.push(['Driver', S.drives.n, S.drives.yards - REAL.Driver]); for (const c of S.clubs) if (c.n >= 10) off.push([c.name, c.n, c.yards - REAL[c.name]]);
  console.log(off.map(([n, k, d]) => `${n} ${d > 0 ? '+' : ''}${d} (${k})`).join(', ')); assert.ok(off.length >= 7); assert.ok(off.every(([, , d]) => Math.abs(d) <= 6));
});
