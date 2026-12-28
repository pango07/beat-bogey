// The game plan, the clubs a tip goes by, and where a round's strokes went.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadPack } from '../public/core/pack.js';
import { YARD, dist } from '../public/core/geo.js';
import { CLUBS } from '../public/core/clubs.js';
import { bagFor, tip } from '../public/core/bag.js';
import { even, heed, plan, putts, sums } from '../public/core/plan.js';
import { hazardDistances, hazardsForHole } from '../public/core/yardage.js';
import { recap, takes } from '../public/core/recap.js';
import { hits, usual } from '../public/core/hitting.js';
import { REAL, madeUp } from '../public/test-hits.js';
const read = (id) => loadPack(JSON.parse(readFileSync(new URL(`../public/courses/${id}.json`, import.meta.url)))), oak = read('oak-creek'), H = oak.holes;
const MID = { Driver: 215, '3 wood': 195, '5 wood': 180, '4 hybrid': 170, '5 iron': 158, '6 iron': 148, '7 iron': 138, '8 iron': 127, '9 iron': 115, 'Pitching wedge': 102, 'Sand wedge': 75 }, SHORT = { Driver: 165, '3 wood': 150, '5 wood': 140, '5 hybrid': 126, '7 iron': 105, '8 iron': 95, '9 iron': 85, 'Pitching wedge': 74, 'Sand wedge': 52 };
const shots = (club, y, n = 6, x = {}) => Array.from({ length: n }, (_, i) => ({ yards: y + ((i % 3) - 1) * 3, club, tee: false, to: 160, about: false, skip: false, at: i, ...x })), get = (b, n) => b.find((c) => c.name === n);

/* ---------- which yards count ---------- */
test('nothing measured: every club stays exactly as it was typed', () => { const b = bagFor([], MID); assert.deepEqual(b.map((c) => [c.name, c.yards]), Object.entries(MID)); assert.ok(b.every((c) => c.from === 'typed' && c.carry === c.yards)); assert.deepEqual(bagFor([], {}), []); });
test('five good shots, and a club goes by what it really does, less the roll in the air', () => {
  const b = bagFor(shots('7 iron', 126), MID), seven = get(b, '7 iron'); assert.equal(seven.yards, 126); assert.equal(seven.from, 'real'); assert.ok(seven.carry < 126 && seven.carry > 112); assert.equal(seven.typed, 138);
  assert.equal(get(bagFor(shots('7 iron', 126, 4), MID), '7 iron').yards, 138, 'four shots aren’t enough'); assert.equal(get(bagFor(shots('7 iron', 126), MID, false), '7 iron').yards, 138, 'switched off');
});
test('the irons around a measured one move with it and stay in order, and the woods don’t', () => {
  const b = bagFor([...shots('7 iron', 126), ...shots('Pitching wedge', 98)], MID), I = CLUBS.slice(4).map((n) => get(b, n)).filter(Boolean); for (let i = 1; i < I.length; i++) assert.ok(I[i].yards < I[i - 1].yards, `${I[i].name} is shorter than ${I[i - 1].name}`);
  assert.equal(get(b, '8 iron').from, 'about'); assert.ok(get(b, '8 iron').yards < 126 && get(b, '8 iron').yards > 98); assert.equal(get(b, 'Driver').yards, 215); assert.equal(get(b, 'Driver').from, 'typed');
});
test('drives nobody named count for the driver, but not in a bag without one', () => { const d = shots(null, 190, 6, { tee: true, to: 380 }); assert.equal(get(bagFor(d, MID), 'Driver').yards, 190); assert.equal(get(bagFor(d, { '3 wood': 200, '7 iron': 140 }), 'Driver'), undefined); assert.equal(get(bagFor(d, {}), 'Driver').yards, 190); });
test('a made-up season gives tips from the player it was made from, whatever they typed', () => {
  const rounds = Array.from({ length: 14 }, (_, i) => ({ id: `r${i}`, course: 'oak-creek', day: '2026-12-1', at: i })), typed = Object.fromEntries(Object.entries(REAL).map(([n, y]) => [n, Math.round(y * 1.1)])), b = bagFor(hits(madeUp(oak, rounds), () => H.map((h) => h.par)), typed);
  for (const c of b) assert.ok(Math.abs(c.yards - REAL[c.name]) <= (c.from === 'real' ? 7 : 12), `${c.name} ${c.yards}, really ${REAL[c.name]}, ${c.from}`);
});

/* ---------- the club for a shot ---------- */
test('a tip is the closest club, and none when it’s out of reach or a touch shot', () => { const b = bagFor([], MID); assert.equal(tip(b, 140).club.name, '7 iron'); assert.equal(tip(b, 300), null); assert.equal(tip(b, 30), null); assert.equal(tip([], 140), null); });
test('water in front is held against the flight, not the roll', () => {
  const b = bagFor([...shots('7 iron', 140), ...shots('6 iron', 151)], {}), wet = (y) => [{ kind: 'water', yards: y }]; assert.equal(tip(b, 141, { over: wet(120), back: 155 }).club.name, '7 iron');
  const t = tip(b, 141, { over: wet(133), back: 155 }); assert.equal(t.club.name, '6 iron', 'the 7 stops at 140 but flies 132'); assert.equal(t.over.first, '7 iron'); assert.ok(!t.over.no);
  assert.ok(tip(b, 141, { over: wet(150), back: 152 }).over.no, 'nothing flies it and stays on'); assert.equal(tip(bagFor([], { '7 iron': 140, '6 iron': 151 }), 141, { over: wet(133) }).club.name, '7 iron', 'typed yards are the flight already');
});

/* ---------- the plan ---------- */
const make = (pack, h, typed, x = {}) => plan({ hole: h, features: pack.features, bag: bagFor([], typed), from: h.line[0], ...x });
test('every hole of every course here gets a plan that adds up', () => {
  let slow = 0; for (const f of readdirSync(new URL('../public/courses/', import.meta.url)).filter((f) => f !== 'index.json')) {
    const pack = read(f.replace('.json', '')); for (const h of pack.holes) for (const typed of [MID, SHORT]) {
      const t = performance.now(), q = make(pack, h, typed), at = `${pack.id} ${h.n}`; slow = Math.max(slow, performance.now() - t); assert.ok(q.steps.length >= 1 && q.steps.length <= 6, at); assert.equal(q.on, q.steps.length); assert.ok(q.steps.at(-1).green, `${at} ends on the green`);
      assert.ok(q.on <= q.goal + 2, `${at}: on in ${q.on}`); q.steps.slice(1).forEach((s, i) => { assert.ok(dist(s.from, h.green.center) < dist(q.steps[i].from, h.green.center), `${at} gets closer`); assert.ok(s.chip || s.name !== 'Driver', `${at} no driver off the grass`); });
      for (const s of q.steps) { assert.ok(!s.club || s.club.yards > 0); assert.ok(!pack.features.water.some((w) => !s.green && inside(s.to, w.poly)), `${at} never aims at water`); const note = heed(s, hazardDistances(s.from, h, hazardsForHole(h, pack.features, pack.holes))); assert.ok(note.length < 72 && !/undefined|NaN/.test(note), note); } assert.ok(sums(q).length < 72);
    }
  } console.log(`slowest plan: ${Math.round(slow)} ms`);
});
const inside = ([x, y], p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
/** A straight hole, for trouble put exactly where the test wants it. */
const straight = (yards, par, F = {}) => { const m = yards * YARD, c = [0, m], poly = Array.from({ length: 16 }, (_, i) => [13 * Math.cos((i * Math.PI) / 8), m + 13 * Math.sin((i * Math.PI) / 8)]); return { hole: { n: 1, par, line: [[0, 0], c], length: m, tees: [], green: { center: c, poly } }, features: { fairways: [[[-16, 30], [16, 30], [16, m - 20], [-16, m - 20]]], bunkers: [], water: [], streams: [], ...F } }; };
const box = (a, b, l, r) => ({ poly: [[l, a * YARD], [r, a * YARD], [r, b * YARD], [l, b * YARD]] }), go = (S, typed = MID, x) => plan({ ...S, bag: bagFor([], typed), from: [0, 0], ...x });
test('a pond across the drive: a club that stays short of it', () => { const open = go(straight(330, 4)), pond = go(straight(330, 4, { water: [box(200, 235, -60, 60)] })); assert.equal(open.steps[0].name, 'Driver'); assert.ok(pond.steps[0].yards <= 185, `${pond.steps[0].name} ${pond.steps[0].yards}`); assert.match(heed(pond.steps[0], hazardDistances([0, 0], straight(330, 4).hole, hazardsForHole(straight(330, 4).hole, { bunkers: [], streams: [], water: [box(200, 235, -60, 60)] }))), /short of the water at 200/); });
test('water all down one side: lean the other way', () => { const q = go(straight(400, 4, { water: [box(120, 330, 14, 70)] })); assert.equal(q.steps[0].side, -1); });
test('too far for two: three easy ones, and no driver twice', () => { const q = go(straight(400, 4), SHORT); assert.equal(q.on, 3); assert.equal(sums(q), 'On in 3 and two putts makes bogey.'); });
test('after a poor tee shot it plans from there', () => { const S = straight(400, 4), q = go(S, MID, { from: [0, 90 * YARD], used: 1 }); assert.ok(q.on >= 3); assert.notEqual(q.steps[0].name, 'Driver'); });
test('uphill and into the wind it takes more club', () => { const S = straight(150, 3); assert.ok(go(S, MID, { extra: () => 18 }).steps[0].club.yards > go(S).steps[0].club.yards); });
test('its golf is ordinary golf: putts and what a round comes to', () => { assert.ok(putts(1, 1) > 0.7 && putts(1, 3) < 0.35 && putts(2, 9) > 0.8 && putts(2, 18) < 0.72); assert.equal(putts(4, 30), 1); });
test('without clubs it only splits the hole up', () => { assert.deepEqual(even(4, 384 * YARD), { shots: 3, yards: 130 }); assert.equal(even(3, 150).yards, null); assert.equal(plan({ ...straight(300, 4), bag: [], from: [0, 0] }), null); });

/* ---------- where the strokes went ---------- */
const hole = (n, l, x = {}) => { let to = l[0]; const out = []; l.slice(1).concat(0).forEach((left, i) => { out.push({ hole: n, i: i + 1, to, yards: Math.max(5, to - left), club: null, tee: i === 0 && l[0] > 250, about: false, skip: false, ...x }); to = left; }); return out; }; // l: yards left before each shot
test('parts add up to what the hole cost, to the stroke', () => { const list = [...hole(1, [380, 170, 40, 22]), ...hole(2, [160, 30]), ...hole(3, [500, 310, 140]), ...hole(4, [390, 200, 60, 20])], R = recap({ scores: { 1: 7, 2: 4, 3: 8, 4: 7 }, pars: [4, 3, 5, 4], list }); assert.equal(R.known, 4); for (const h of R.holes) assert.equal(h.parts.long + h.parts.close + h.parts.green, h.cost); assert.equal(R.kept, 1); assert.equal(R.cost, 2 + 2 + 2); });
test('chips that take three are the thing to work on', () => { const list = [1, 2, 3, 4, 5].flatMap((n) => hole(n, [380, 170, 40, 25, 15])), R = recap({ scores: { 1: 7, 2: 7, 3: 7, 4: 7, 5: 7 }, pars: [4, 4, 4, 4, 4], list }); assert.deepEqual(R.one, { kind: 'close', strokes: 10, count: 15, holes: 5 }); });
test('topped tee shots are named as that', () => { const list = [1, 2, 3, 4, 5, 6].flatMap((n) => hole(n, [380, 320, 180, 40])), R = recap({ scores: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, 6])), pars: Array(6).fill(4), list, drive: 210 }); assert.equal(R.one.kind, 'tee'); assert.equal(R.one.short, 6); assert.equal(R.holes[0].shot.tee, true); });
test('it says nothing it can’t know', () => {
  assert.equal(recap({ scores: { 1: 5, 2: 5 }, pars: [4, 4] }), null); const only = recap({ scores: { 1: 5, 2: 7, 3: 6, 4: 8, 5: 9 }, pars: [4, 4, 3, 5, 5] }); assert.equal(only.one, null); assert.equal(only.known, 0); assert.deepEqual(only.pars, { par: 5, holes: 2, cost: 5 }); assert.ok(!only.holes[0].parts);
  const loose = hole(1, [380, 170, 40]); loose[2].about = true; const R = recap({ scores: { 1: 8, 2: 4, 3: 4 }, pars: [4, 4, 4], list: loose }); assert.equal(R.known, 0, 'a last shot the app filled in may hide a chip'); assert.equal(recap({ scores: { 1: 2, 2: 4, 3: 4 }, pars: [4, 4, 4], list: hole(1, [380, 170, 40]) }).known, 0, 'more shots than strokes');
  const best = recap({ scores: { 1: 4, 2: 5, 3: 3 }, pars: [4, 4, 4] }); assert.equal(best.holes.length, 0); assert.equal(best.kept, 3);
});
test('the curve goes up all the way', () => { for (let y = 1; y < 600; y++) assert.ok(takes(y) > takes(y - 1)); });
test('a made-up round reads as golf', () => { const r = [{ id: 'a', course: 'oak-creek', day: '2026-12-1', at: 1 }], list = hits(madeUp(oak, r, { seed: 9 }), () => H.map((h) => h.par)), by = {}; for (const h of list) by[h.hole] = (by[h.hole] || 0) + 1; const scores = Object.fromEntries(H.map((h) => [h.n, (by[h.n] || 1) + 2 + (h.n % 4 === 0)])), R = recap({ scores, pars: H.map((h) => h.par), list }); assert.ok(R.known >= 12); for (const h of R.holes) if (h.parts) assert.equal(h.parts.long + h.parts.close + h.parts.green, h.cost); assert.ok(usual(list).n > 0); });
