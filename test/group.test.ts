// Playing with friends: the card phones share, and what the server does with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOST, brief, change, clean, codeOf, flat, fresh, holeSays, holeWon, isPutts, makeCode, merge, missing, neat, people, put, says, scoresOf, standing } from '../lib/core/group.ts';
import { qr } from '../lib/core/qr.ts';
const now = 1798300000000, pars = Array(18).fill(4), courses = [{ id: 'oak-creek', pars }], copy = (x) => JSON.parse(JSON.stringify(x));
const make = (...names) => { const g = { id: 'group-number-1', course: 'oak-creek', day: '2026-12-26', at: now, players: {}, scores: {} }; names.forEach((n, i) => change(g, `p-${n}`, { name: n, at: now + i, by: 'phone-a' }, now + i)); return g; };

test('names and codes', () => {
  assert.equal(neat('  Ann \n Marie\u202e  '), 'Ann Marie'); assert.equal(neat('x'.repeat(40)).length, 14); assert.equal(neat('  '), ''); assert.equal(neat(null), '');
  assert.equal(codeOf(' k7r-m2p '), 'K7RM2P'); for (const bad of ['K7RM2', 'K7RM2PP', 'K7RM20', 'OOOOOO', '', null]) assert.equal(codeOf(bad), null, String(bad)); assert.equal(codeOf(makeCode((n) => n - 1)), '999999');
});

test('phones that change things apart end up with the same card', () => {
  const start = make('Jo', 'Ann'), a = copy(start), b = copy(start), c = copy(start);
  put(a, 'p-Jo', 1, 4, now + 1000); put(b, 'p-Ann', 1, 5, now + 1500); put(b, 'p-Jo', 1, 6, now + 2000); change(c, 'p-Cy', { name: 'Cy', at: now + 9, by: 'phone-c' }, now + 9); put(a, 'p-Jo', 2, 3, now + 3000);
  const all = [[a, b, c], [c, b, a], [b, a, c], [c, a, b]].map(([x, y, z]) => flat(merge(merge(x, y), z))); assert.equal(new Set(all).size, 1, 'whatever the order'); const g = merge(merge(a, b), c);
  assert.deepEqual(scoresOf(g, 'p-Jo'), { 1: 6, 2: 3 }, 'the newer score wins'); assert.equal(people(g).length, 3); assert.equal(flat(merge(g, a)), flat(g), 'an old copy that turns up late changes nothing'); assert.equal(a.scores['p-Jo'][1][0], 4, 'and neither copy was touched');
  const slow = copy(g); put(slow, 'p-Jo', 1, 5, now - 9e6); assert.equal(scoresOf(merge(g, slow), 'p-Jo')[1], 5, 'a phone with a slow clock can still correct a score it has seen'); put(slow, 'p-Jo', 1, 0, now - 9e6); assert.equal(scoresOf(merge(g, slow), 'p-Jo')[1], undefined, 'and clear it');
});

test('taking somebody off takes their name and scores too', () => {
  const a = make('Jo', 'Ann'), b = copy(a); put(b, 'p-Ann', 1, 5, now + 50); change(a, 'p-Ann', { gone: true }, now + 60); const g = merge(a, b); assert.deepEqual(people(g).map((p) => p.name), ['Jo']); assert.ok(!flat(g).includes('Ann"')); assert.equal(g.scores['p-Ann'], undefined);
});

test('no more than fit, and every phone keeps the same ones', () => {
  const a = make(...'ABCDEFG'), b = copy(a); for (const [g, n, t] of [[a, 'H', 20], [a, 'I', 22], [b, 'J', 21]]) change(g, `p-${n}`, { name: n, at: now + t, by: 'x-phone' }, now + t);
  const g = merge(a, b); assert.equal(people(g).length, MOST); assert.deepEqual(people(g).map((p) => p.name).join(''), 'ABCDEFGH'); assert.equal(flat(merge(b, a)), flat(g));
});

test('what another phone sends is checked', () => {
  const g = make('Jo', 'Ann'); put(g, 'p-Jo', 1, 4, now); g.pars = { v: pars, t: now }; const ok = clean({ ...copy(g), me: 'p-Jo', round: 'secret', extra: 1 }, courses, now); assert.equal(flat(ok), flat(g)); assert.ok(!('me' in ok) && !('round' in ok), 'only the card');
  const bad = (f) => { const x = copy(g); f(x); return clean(x, courses, now); }; for (const f of [(x) => { x.course = 'nowhere'; }, (x) => { x.id = 'a b'; }, (x) => { x.day = 'today'; }, (x) => { x.at = 5; }, (x) => { x.players = {}; }, (x) => { x.players = 'x'; }]) assert.equal(bad(f), null, String(f));
  const x = bad((q) => { q.scores['p-Jo'] = { 1: [99, now], 2: [4], 3: ['4', now], 19: [4, now], 4: [5, now + 9e9], x: [1, now] }; q.players['p-Ann'].name = ' '; q.players['<b>'] = { name: 'x', at: 1, by: 'phone-a', t: 1 }; q.pars.v = [9]; }); assert.deepEqual(x.scores['p-Jo'], { 4: [5, now + 60e3] }, 'and nothing comes from the future'); assert.deepEqual(Object.keys(x.players), ['p-Jo']); assert.equal(x.pars, undefined);
  assert.equal(clean(null, courses, now), null); assert.equal(clean({ ...g, players: { __proto__: null, 'p-Jo': null } }, courses, now), null);
});

test('a putting game goes through as it is, and isn’t taken for a round', () => {
  const g = make('Jo', 'Ann'); g.id = 'putt-1-482913-9-3-3-100-ab12cd34ef'; put(g, 'p-Jo', 4, 2, now); const ok = clean(copy(g), courses, now); assert.equal(flat(ok), flat(g)); assert.ok(isPutts(ok)); assert.ok(!isPutts(make('Jo')));
});

test('who leads, in words', () => {
  const g = make('Jo', 'Ann', 'Bo'), me = 'p-Jo', set = (n, ...v) => v.forEach((s, i) => s && put(g, `p-${n}`, i + 1, s, now + i)), rows = () => standing(g, pars, me), S = (o) => says(rows(), me, o); assert.equal(S(), 'No scores yet');
  set('Jo', 4, 5); assert.equal(S(), 'Waiting for Ann and Bo'); set('Ann', 4, 4); assert.equal(S(), 'Ann leads, you’re 1 back'); assert.equal(brief(rows(), me), '1 back'); put(g, 'p-Jo', 2, 4, now + 9); assert.equal(S(), 'All level'); assert.equal(brief(rows(), me), 'Tied for first');
  set('Bo', 4, 4, 8); assert.equal(S(), 'You and Ann share the lead'); put(g, 'p-Jo', 2, 2, now + 99); assert.equal(S(), 'You lead by 2'); assert.equal(brief(rows(), me), '2 ahead'); assert.deepEqual(rows().map((r) => [r.name, r.place, r.thru]), [['Jo', '1', 2], ['Ann', '2', 2], ['Bo', '3', 3]]);
  assert.equal(S(true), 'You lead by 2', 'not a win while someone has played more holes'); put(g, 'p-Bo', 3, 0, now + 199); put(g, 'p-Bo', 2, 5, now + 199); assert.equal(S(true), 'You won by 2'); assert.equal(says(standing(g, pars, 'p-Ann'), 'p-Ann', true), 'Jo won by 2'); put(g, 'p-Ann', 1, 2, now + 299); assert.equal(S(true), 'You and Ann tied for the win');
  assert.equal(says(standing(make('Jo'), pars, me), me), 'No scores yet');
});

test('who won the hole, once everyone’s in', () => {
  const g = make('Jo', 'Ann'); put(g, 'p-Jo', 1, 4, now); assert.equal(holeWon(g, 1), null); assert.equal(holeSays(g, 1, 'p-Jo'), ''); put(g, 'p-Ann', 1, 5, now); assert.equal(holeSays(g, 1, 'p-Jo'), 'You win hole 1'); assert.equal(holeSays(g, 1, 'p-Ann'), 'Jo wins hole 1'); put(g, 'p-Ann', 1, 4, now + 1); assert.equal(holeSays(g, 1, 'p-Ann'), 'Hole 1 is tied');
  put(g, 'p-Jo', 2, 3, now); put(g, 'p-Ann', 2, 4, now); assert.equal(standing(g, pars)[0].holes, 1);
});

test('a phone only asks for the scores it keeps', () => {
  const g = make('Jo', 'Ann', 'Bo'); assert.deepEqual(missing(g, 1, 'phone-a', 'p-Jo').map((p) => p.name), ['Jo', 'Ann', 'Bo']); change(g, 'p-Ann', { by: 'phone-b' }, now + 50); put(g, 'p-Jo', 1, 4, now + 60); assert.deepEqual(missing(g, 1, 'phone-a', 'p-Jo').map((p) => p.name), ['Bo']); assert.deepEqual(missing(g, 1, 'phone-b', 'p-Ann').map((p) => p.name), ['Ann']);
  const b = copy(g); put(b, 'p-Jo', 1, 6, now + 70); put(b, 'p-Bo', 1, 4, now + 70); assert.deepEqual(fresh(g, merge(g, b)), [{ id: 'p-Jo', hole: 1, strokes: 6 }, { id: 'p-Bo', hole: 1, strokes: 4 }]);
});

test('the square to scan', () => {
  assert.equal(qr('https://www.beatbogey.com/?join=K7RM2P').length, 29); assert.equal(qr('x'.repeat(107)), null);
  assert.deepEqual(qr('HI').map((r) => r.map(Number).join('')), HI); // read back with jsQR when this was written, together with every other size
});
const HI = ['111111100010101111111', '100000100000101000001', '101110101010001011101', '101110100000101011101', '101110100101101011101', '100000100111001000001', '111111101010101111111', '000000001010000000000', '111011111010111000100', '101100011111010101110', '001111111111011101111', '111101000011110111010', '101111111111011100100', '000000001010001000110', '111111101110100010011', '100000101100001000111', '101110101100101010101', '101110100111010101010', '101110101111011101101', '100000101001110111010', '111111101001011101111'];
