// Asking for a course: which one somebody means, and what ends up on top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page } from './built.ts';
import { alike, check, close, core, keyOf, Known, LONGEST, mail, MOST, place, rank } from '../lib/core/requests.ts';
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
test('only a town typed: the one course there, or nobody', () => {
  const k = new Known([c('Made Up Hills', 'Ellville, GA'), c('Two Oaks', 'Pairtown, GA'), c('Two Elms', 'Pairtown, GA'), c('Old Mill', 'Namesake, CO'), c('Namesake South', 'Akron, OH'), c('The Links', 'Reno, NV')], [c('Waiting Woods', 'Farview, AL')]), m = (name, city = '') => k.match({ name, city })?.name ?? null;
  assert.equal(m('Ellville'), 'Made Up Hills'); assert.equal(m('ellville golf course'), 'Made Up Hills'); assert.equal(m('Farview'), 'Waiting Woods'); assert.equal(rank([row('Ellville', '', ['a'])], k).length, 0, 'so it comes off the list');
  assert.equal(m('Pairtown'), null, 'two courses there'); assert.equal(m('Namesake'), null, 'another course has that name'); assert.equal(m('Reno'), null, 'too short to be sure'); assert.equal(m('Elville'), null, 'a typo'); assert.equal(m('Ellville', 'Ohio'), null); assert.equal(m('Ellville', 'Elsewhere'), null);
});
test('only names get in', () => {
  assert.deepEqual(check({ name: '  Sample\n Creek\u202e ', city: 'Reno,  NV' }), { name: 'Sample Creek', city: 'Reno, NV' }); assert.equal(check({ name: 'x'.repeat(500), city: 'y'.repeat(500) }).name.length, LONGEST.name); assert.deepEqual(check({ name: 'Pine Valley' }), { name: 'Pine Valley', city: '' });
  for (const bad of [null, {}, { name: '' }, { name: '.' }, { name: ['a'] }, { name: 'see https://example.com' }, { name: 'www.example' }, { name: 'cheap golf example.com' }, { name: 'me@example' }, { name: '<b>Pine</b>' }, { name: 'call 555-1234' }, { name: 'Pine', city: '5551234567' }]) assert.ok(check(bad).wrong, JSON.stringify(bad)); assert.ok(!check({ name: 'Links at 1757', city: 'Loudoun County, VA' }).wrong);
});
test('an email address, or nothing', () => {
  for (const ok of ['jo@example.com', "o'neil+golf@mail.example.co.uk", 'a@b.museum', 'JO@Example.COM']) assert.equal(mail(` ${ok} `), ok); for (const bad of [null, 5, '', 'jo', 'jo@', '@example.com', 'jo@example', 'jo@example.', 'jo@-a.com', 'jo..x@example.com', '.jo@example.com', 'jo@example.com, al@example.com', '<jo@example.com>', 'jo@example.com\nbcc: al@example.com', `${'x'.repeat(65)}@example.com`, `jo@${'x.'.repeat(130)}com`]) assert.equal(mail(bad), '', String(bad));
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
const { Requests } = await (async () => { const e = () => ({ dataset: {}, children: [], append() {}, setAttribute() {}, replaceChildren() {}, showModal() {}, close() {}, querySelector: () => null }), ids = {}; for (const [k, value] of Object.entries({ matchMedia: () => ({ matches: false }), addEventListener() {}, document: { getElementById: (id) => (ids[id] ||= e()), createElement: e, addEventListener() {} } })) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }); return import('../lib/ui/requests.ts'); })();
function phone(kept) {
  const store = { asks: kept }, sent = [], io: any = { up: true, lists: ready }; let nth = 0; const r = new Requests({ store: { get: (k, d) => (store[k] ? JSON.parse(store[k]) : d), set: (k, v) => { store[k] = JSON.stringify(v); } }, newId: () => `made-up-number-for-asks-${++nth}`, on: () => true, courses: () => io.lists, wait: () => wait, saved: () => false, get: async () => {}, changed() {}, tells: () => true, email: () => '', api: async (path, body) => { if (!io.up) throw new Error('no signal'); sent.push(JSON.parse(JSON.stringify(body))); if ('mail' in body) io.kept = !!body.mail; return { ok: true, mail: !!io.kept }; } }); return { r, sent, store, io, off: () => clearTimeout(r.timer) };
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
const JO = 'jo@example.com', leave = (a, to) => { a.r.v = { mail: to }; a.r.writing = {}; a.r.submitMail(); };
test('an email goes along once, and only if they left one', async () => {
  const a = phone(); a.r.add(wait[0]); a.off(); await a.r.send(); assert.ok(!('mail' in a.sent[0]), 'nobody has to'); leave(a, 'jo@'); assert.equal(a.r.d.mail, undefined); assert.match(a.r.note, /look right/); a.io.up = false; leave(a, ` ${JO} `); a.off(); await a.r.send(); assert.match(a.store.asks, /jo@example/, 'it waits for a signal');
  const b = phone(a.store.asks); await b.r.send(); assert.equal(b.sent[0].mail, JO); b.r.add(wait[1]); b.off(); await b.r.send(); assert.ok(!('mail' in b.sent[1]), 'and isn’t sent again'); assert.match(b.r.says, /email you/);
  const c = phone(); c.r.open('Nowhere Ranch'); c.r.v.mail = 'jo@example'; c.r.submit(); assert.equal(c.r.d.list.length, 0); assert.match(c.r.note, /leave it empty/); c.r.v.mail = JO; c.r.submit(); c.off(); await c.r.send(); assert.deepEqual([c.sent[0].want.length, c.sent[0].mail], [1, JO]); const d = phone(); d.r.open('Nowhere Ranch'); d.r.submit(); d.off(); assert.equal(d.r.d.list.length, 1); assert.equal(d.r.d.post, undefined);
});
test('the address goes with the last request, and when they say so', async () => {
  const a = phone(); a.r.add(wait[0]); a.r.add(wait[1]); leave(a, JO); a.off(); await a.r.send(); a.r.undo(wait[0]); assert.equal(a.r.d.mail, JO, 'still waiting for the other'); a.r.undo(wait[1]); a.off(); await a.r.send(); assert.deepEqual(a.sent.at(-1), { id: 'made-up-number-for-asks-1', want: [], mail: '' }); assert.ok(!a.store.asks.includes('jo@'));
  const b = phone(); b.r.add(wait[0]); leave(b, JO); b.off(); await b.r.send(); b.io.kept = false; await b.r.send(); assert.equal(b.sent.length, 1, 'just heard'); b.r.d.heard -= 2 * 3600e3; await b.r.send(); assert.equal(b.r.d.mail, undefined, 'taken back from the email, so the app stops saying we have it');
  const c = phone(); c.r.add(wait[0]); leave(c, JO); c.off(); await c.r.send(); c.io.lists = [...ready, { ...wait[0], code: undefined }]; c.r.drop(c.r.d.list[0]); c.off(); await c.r.send(); assert.equal(c.sent.at(-1).mail, '', 'found in the app first, so no email about it');
});
test('the address comes along to the home screen app', () => { const a = phone(); a.r.add(wait[0]); leave(a, JO); a.off(); const b = phone(); b.r.adopt(JSON.parse(JSON.stringify(a.r.bag()))); assert.equal(b.r.d.mail, JO); assert.ok(b.r.d.post); const d = phone(); d.r.adopt({ id: 'made-up-number-for-asks-9', list: [], mail: '<b>' }); assert.equal(d.r.d.mail, undefined); });
test('the page behind the link in the email', () => { const t = page('/email'); assert.match(t, /Take back your email address/); assert.doesNotMatch(t, /Done\. We/); });
test('the privacy page says it', () => { const t = page('/privacy'); assert.match(t, /id="requests"/); assert.match(t, /courses you asked for/); assert.match(t, /id="course-email"/); });
