// Asking for a course: which one somebody means, and what ends up on top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alike, check, close, core, keyOf, Known, LONGEST, MOST, place, rank } from '../public/core/requests.js';
const c = (name, city, lat = 40, lon = -100, more = {}) => ({ name, city, lat, lon, ...more }), wait = [c('Sample Creek Golf Club', 'Reno, NV', 39.5, -119.8, { code: 'holes' }), c('Riverside Golf Course', 'Fresno, CA', 36.8, -119.8, { code: 'par' }), c('Riverside Golf Course', 'Tyler, TX', 32.3, -95.3, { code: 'par' }), c('The Golf Club', 'Dover, NH', 43.2, -70.9, { code: 'holes' }), c('Drawn Since', 'Bend, OR', 44, -121, { code: 'holes' })];
const ready = [c('Pretend Pines North', 'San Diego, CA', 32.9, -117.2), c('Pretend Pines South', 'San Diego, CA', 32.9, -117.2), c('Drawn Since', 'Bend, OR', 44.01, -121)], K = new Known(ready, wait), row = (name, city, who, last = 1) => ({ key: keyOf({ name, city }), name, city, who, last });

test('one course, however it’s spelled', () => {
  assert.equal(core('The Pelican Hill Golf Club & Resort'), 'pelican hill'); assert.equal(core('Pelican Hills'), 'pelican hill'); assert.equal(core('The Golf Club'), 'the golf club', 'a name made of nothing else keeps it'); assert.equal(core('Rancho Cañada'), 'rancho canada');
  for (const [t, want] of [['Reno, NV', ['reno', 'NV']], ['reno nevada', ['reno', 'NV']], ['Fargo, North Dakota', ['fargo', 'ND']], ['Virginia Beach, West Virginia', ['virginia beach', 'WV']], ['tx', ['', 'TX']], ['Reno', ['reno', '']], ['', ['', '']], ['Kansas City, MO', ['kansas city', 'MO']], ['Auckland, New Zealand', ['auckland', 'NZ']]]) assert.deepEqual(Object.values(place(t)), want, t);
  assert.ok(alike('stone ridge', 'stoneridge') && alike('pelican hill', 'pelcan hill') && alike('adrian', 'adrain')); for (const [a, b] of [['pine north', 'pine south'], ['oak east', 'oak west'], ['pine 1', 'pine 2'], ['lake', 'lark'], ['oak hill', 'oak']]) assert.ok(!alike(a, b), `${a} and ${b} are two courses`);
});
test('a typed name finds the course on our list, but only when there’s no doubt', () => {
  const m = (name, city = '') => { const e = K.match({ name, city }); return e && `${e.name}, ${e.city}${e.open ? ' ready' : ''}`; };
  assert.equal(m('sample creek', 'reno nevada'), 'Sample Creek Golf Club, Reno, NV'); assert.equal(m('Sample Creek'), 'Sample Creek Golf Club, Reno, NV', 'the only one in the country'); assert.equal(m('Sampel Creek', 'NV'), 'Sample Creek Golf Club, Reno, NV'); assert.equal(m('Sampel Creek'), null, 'a typo and no state'); assert.equal(m('Sample Creek', 'Ohio'), null);
  assert.equal(m('Riverside'), null, 'two of those'); assert.equal(m('Riverside', 'Texas'), 'Riverside Golf Course, Tyler, TX'); assert.equal(m('pretend pines south', 'san diego, ca'), 'Pretend Pines South, San Diego, CA ready'); assert.equal(m('Pretend Pines', 'San Diego, CA'), null); assert.equal(m('Drawn Since', 'Bend, OR'), 'Drawn Since, Bend, OR ready', 'the waiting list can be older than the course');
});
test('only names get in', () => {
  assert.deepEqual(check({ name: '  Sample\n Creek\u202e ', city: 'Reno,  NV' }), { name: 'Sample Creek', city: 'Reno, NV' }); assert.equal(check({ name: 'x'.repeat(500), city: 'y'.repeat(500) }).name.length, LONGEST.name); assert.deepEqual(check({ name: 'Pine Valley' }), { name: 'Pine Valley', city: '' });
  for (const bad of [null, {}, { name: '' }, { name: '.' }, { name: ['a'] }, { name: 'see https://example.com' }, { name: 'www.example' }, { name: 'cheap golf example.com' }, { name: 'me@example' }, { name: '<b>Pine</b>' }, { name: 'call 555-1234' }, { name: 'Pine', city: '5551234567' }]) assert.ok(check(bad).wrong, JSON.stringify(bad)); assert.ok(!check({ name: 'Links at 1757', city: 'Loudoun County, VA' }).wrong);
});
test('the most wanted first: one phone counts once, spellings go together, and what’s in comes off', () => {
  const list = rank([row('Sample Creek Golf Club', 'Reno, NV', ['a', 'b']), row('sample creek', 'nevada', ['b', 'c']), row('Pretend Pines North', 'San Diego, CA', ['a', 'b', 'c', 'd', 'e']), row('Nowhere Ranch', 'Reno, NV', ['a', 'd', 'e', 'f']), row('nowhere rnach', 'NV', ['f', 'g']), row('Nowhere Ranch', 'Boise, ID', ['h']), row('Nowhere Ranch', 'Elko, NV', ['i']), row('Riverside Golf Course', 'Tyler, TX', ['z'], 5), row('asdf', '', ['y'])], K, new Set(['asdf|']));
  assert.deepEqual(list.map((g) => [g.name, g.city, g.players, g.listed]), [['Nowhere Ranch', 'Reno, NV', 5, false], ['Sample Creek Golf Club', 'Reno, NV', 3, true], ['Riverside Golf Course', 'Tyler, TX', 1, true], ['Nowhere Ranch', 'Boise, ID', 1, false], ['Nowhere Ranch', 'Elko, NV', 1, false]]);
  assert.equal(list[0].keys.length, 2, 'the owner takes off every spelling at once'); assert.equal(list[1].code, 'holes'); assert.ok(!JSON.stringify(list).includes('"who"'), 'no phones’ numbers on it'); assert.deepEqual(rank([], K), []);
});
test('a search that finds nothing offers the close ones, nearest first', () => {
  const all = [...ready, ...wait], n = (t, here) => close(all, t, here).map((x) => x.city); assert.deepEqual(n('smaple creek'), ['Reno, NV']); assert.deepEqual(n('samplecreek'), ['Reno, NV']); assert.deepEqual(n('riversde texas'), ['Tyler, TX']); assert.deepEqual(n('riversde', { lat: 32, lon: -95 }), ['Tyler, TX', 'Fresno, CA']); for (const t of ['xyzzy', 'golf club', 'a', '']) assert.deepEqual(n(t), [], t);
});

/* ---------- the phone's side ---------- */
const { Requests } = await (async () => { const e = () => ({ dataset: {}, children: [], append() {}, setAttribute() {}, replaceChildren() {}, showModal() {}, close() {}, querySelector: () => null }), ids = {}; for (const [k, value] of Object.entries({ matchMedia: () => ({ matches: false }), addEventListener() {}, document: { getElementById: (id) => (ids[id] ||= e()), createElement: e, addEventListener() {} } })) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }); return import('../public/ui/requests.js'); })();
function phone(kept) {
  const store = { asks: kept }, sent = [], io = { up: true, lists: ready }; let nth = 0; const r = new Requests({ store: { get: (k, d) => (store[k] ? JSON.parse(store[k]) : d), set: (k, v) => { store[k] = JSON.stringify(v); } }, newId: () => `made-up-number-for-asks-${++nth}`, on: () => true, courses: () => io.lists, wait: () => wait, saved: () => false, get: async () => {}, changed() {}, api: async (path, body) => { if (!io.up) throw new Error('no signal'); sent.push(JSON.parse(JSON.stringify(body))); } }); return { r, sent, store, io, off: () => clearTimeout(r.timer) };
}
test('a request with no signal waits on the phone, even through a restart', async () => {
  const a = phone(); a.io.up = false; a.r.add(wait[0]); a.off(); await a.r.send(); assert.equal(a.sent.length, 0); assert.match(a.store.asks, /Sample Creek/);
  const b = phone(a.store.asks); await b.r.send(); assert.deepEqual(b.sent, [{ id: 'made-up-number-for-asks-1', want: [{ name: 'Sample Creek Golf Club', city: 'Reno, NV' }] }], 'a name and a town, and nothing about where the phone is'); await b.r.send(); assert.equal(b.sent.length, 1, 'and goes once');
});
test('asking twice, taking it back, and a change while one is on its way', async () => {
  const a = phone(); a.r.add(wait[0]); a.r.add({ ...wait[0] }); assert.equal(a.r.d.list.length, 1); const going = a.r.send(); a.r.add(wait[1]); await going; await a.r.send(); assert.deepEqual(a.sent.at(-1).want.map((w) => w.city), ['Reno, NV', 'Fresno, CA']); a.r.undo(wait[0]); a.r.undo(wait[1]); await a.r.send(); assert.deepEqual(a.sent.at(-1).want, [], 'the server hears it’s empty'); a.off();
  for (let i = 0; i < MOST; i++) assert.ok(a.r.add(c(`Course ${i}x`, 'Reno, NV'))); assert.equal(a.r.add(c('One more', 'Reno, NV')), false); a.off();
});
test('a course that got in is noticed on the phone, and the home screen app is still the same phone', () => {
  const a = phone(); a.r.add(wait[0]); a.r.add({ name: 'pretend pine nroth', city: 'CA' }); a.r.add(c('Nowhere Ranch', '')); a.off(); assert.deepEqual(a.r.arrived().map((x) => x.c.name), ['Pretend Pines North']); a.io.lists = [...ready, c('Sample Creek Golf Club', 'Reno, NV', 39.5, -119.8)]; assert.deepEqual(a.r.arrived().map((x) => x.c.name), ['Sample Creek Golf Club', 'Pretend Pines North']);
  const b = phone(); b.r.adopt(JSON.parse(JSON.stringify(a.r.bag()))); assert.equal(b.r.d.id, a.r.d.id); assert.equal(b.r.d.list.length, 3); b.r.adopt({ id: 'some-other-number-000000', list: [] }); assert.equal(b.r.d.id, a.r.d.id); const d = phone(); d.r.adopt({ id: '<script>', list: [] }); assert.equal(d.r.d.id, '');
});
test('the course list says a request is in, however it was typed, and Hide takes it off', () => {
  const rows = [], a = phone(); a.r.add({ name: 'pretend pine nroth', city: 'CA' }); a.r.add(wait[0]); a.r.add(ready[0]); a.off(); a.r.io.row = (x, how) => { rows.push([x, how]); return x.name; }; a.r.io.away = () => '';
  assert.deepEqual(a.r.inRows().map((x) => x.row), ['Pretend Pines North'], 'asked for under two spellings, shown once'); assert.equal(a.r.inNow(a.r.find(wait[0])), null);
  assert.equal(a.r.row({ name: 'pretend pine nroth', city: 'CA' }), 'Pretend Pines North', 'and in a search that finds nothing'); const { quiet } = rows[0][1]; assert.ok(quiet); quiet.onclick(); assert.deepEqual(a.r.d.list.map((x) => x.name), ['Sample Creek Golf Club']); assert.deepEqual(a.r.inRows(), []);
});
test('the privacy page says it', () => { const t = readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8'); assert.match(t, /id="requests"/); assert.match(t, /courses you asked for/); });
