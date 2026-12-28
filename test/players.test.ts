// Our own count of who plays: what leaves the browser, when, and that one phone is one player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
let nth = 0; const real = Intl.DateTimeFormat.prototype.resolvedOptions, zone = (timeZone) => { Intl.DateTimeFormat.prototype.resolvedOptions = function () { return { ...real.call(this), timeZone }; }; }; zone('America/Los_Angeles');
async function browser({ kept = {}, nav = {}, ids = { players: true }, app = false, ready = true } = {}) {
  const store = Object.assign(Object.create({ getItem(k) { return this[k] ?? null; }, setItem(k, v) { this[k] = String(v); }, removeItem(k) { delete this[k]; } }), kept), sent = []; let day = '2026-12-26', up = true;
  for (const [k, value] of Object.entries({ location: { origin: 'https://golf.test', pathname: '/', search: '', hash: '', hostname: 'golf.test' }, navigator: { onLine: true, ...nav }, localStorage: store, sessionStorage: store, addEventListener() {}, document: { cookie: '', addEventListener() {} }, fetch: async () => new Response(JSON.stringify(ids)) })) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  // players.ts takes count.ts from its own import, so both come fresh: a copy of each, tied together
  const dir = new URL('../lib/ui/', import.meta.url), tag = `${process.pid}-${++nth}`, count = await import(`${dir}count.ts?p=${tag}`), src = stripTypeScriptTypes(readFileSync(new URL('players.ts', dir), 'utf8')).replace("'./count.ts'", `'${dir}count.ts?p=${tag}'`), { Players } = await import(`data:text/javascript,${encodeURIComponent(src)}`);
  const s = { get(k, d) { try { return JSON.parse(store.getItem('gg.' + k)) ?? d; } catch { return d; } }, set(k, v) { store.setItem('gg.' + k, JSON.stringify(v)); } };
  const p = new Players({ store: s, today: () => day, newId: () => `random-number-${tag}-000000`, app, ready, api: async (path, body) => { if (!up) throw new Error('no signal'); sent.push(JSON.parse(JSON.stringify({ path, ...body }))); return {}; } });
  return { p, s, count, sent, store, day: (d) => (day = d), signal: (v) => (up = v) };
}
test('a new player says hello once, and again when they play', async () => {
  const b = await browser(); await b.p.hello(); assert.equal(b.sent.length, 0, 'looking at the first screen isn’t playing'); b.p.began(); await b.p.hello(); await b.p.hello();
  assert.equal(b.sent.length, 1); assert.deepEqual(b.sent[0], { path: '/hello', id: b.s.get('player').id, days: { '2026-12-26': [0, 0] }, app: false, from: '2026-12-26' });
  b.count.count('round_started', { holes: 18 }); b.count.count('course_picked', {}); await b.p.hello(); b.count.count('round_finished', {}); await b.p.hello(); assert.deepEqual(b.sent.slice(1).map((x) => x.days['2026-12-26']), [[1, 0], [1, 1]]);
  b.day('2026-12-27'); await b.p.hello(); await b.p.hello(); assert.equal(b.sent.length, 4); assert.equal(b.sent[3].from, '2026-12-26'); assert.deepEqual(Object.keys(b.s.get('player').days), ['2026-12-27'], 'yesterday is done with');
});
test('a message that was on the screen is counted once', async () => {
  const b = await browser(); b.p.began(); await b.p.hello(); b.p.saw('message-one'); b.p.saw('message-one'); await b.p.hello(); b.p.saw('message-one'); await b.p.hello(); assert.equal(b.sent.length, 2); assert.deepEqual(b.sent[1].seen, ['message-one']); b.p.saw('message-two'); await b.p.hello(); assert.deepEqual(b.sent[2].seen, ['message-two']);
});
test('with no signal, days wait on the phone', async () => {
  const b = await browser(); b.p.began(); b.signal(false); b.count.count('round_started', {}); await b.p.hello(); b.day('2026-12-28'); await b.p.hello(); assert.equal(b.sent.length, 0); b.signal(true); await b.p.hello(); assert.deepEqual(b.sent[0].days, { '2026-12-26': [1, 0], '2026-12-28': [0, 0] });
});
test('someone who played before we counted isn’t new', async () => { const b = await browser({ kept: { 'gg.started': '1' } }); b.p.began(); await b.p.hello(); assert.ok(!('from' in b.sent[0])); });
test('nothing goes when they said no, or when a copy doesn’t count', async () => {
  for (const [why, more] of [['analytics off', { kept: { 'gg.nocount': 'analytics' } }], ['only necessary', { kept: { 'gg.nocount': '1' } }], ['Global Privacy Control', { nav: { globalPrivacyControl: true } }], ['Do Not Track', { nav: { doNotTrack: '1' } }], ['not switched on', { ids: {} }]]) { const b = await browser(more); b.p.began(); b.count.count('round_started', {}); await b.p.hello(); assert.equal(b.sent.length, 0, why); assert.ok(why === 'not switched on' || !b.store['gg.player'], why); }
  zone('Europe/Paris'); const far = await browser(); far.p.began(); await far.p.hello(); assert.equal(far.sent.length, 0, 'outside the US'); assert.ok(!far.store['gg.player']); zone('America/Los_Angeles');
  const b = await browser(); b.p.began(); await b.p.hello(); assert.ok(b.store['gg.player']); b.count.choose({ analytics: false, ads: true }); assert.ok(!b.store['gg.player'] && !b.store['gg.began'], 'and saying no later throws the number away'); b.count.choose({ analytics: true, ads: true }); await b.p.hello(); assert.ok(!('from' in b.sent.at(-1)), 'changing your mind doesn’t make you new'); assert.notEqual(b.sent.length, 1);
});
test('the browser’s number comes along to the home screen', async () => {
  const a = await browser(); a.p.began(); await a.p.hello(); const card = JSON.parse(JSON.stringify(a.p.card())), b = await browser({ app: true, ready: Promise.resolve(true) }); b.p.began(); b.p.adopt(card); await b.p.hello(); assert.equal(b.sent[0].id, a.sent[0].id); assert.equal(b.sent[0].app, true);
  const c = await browser({ app: true, ready: Promise.resolve(false) }); c.p.began(); await c.p.hello(); assert.equal(c.sent.length, 0, 'if it couldn’t be read yet, wait rather than count twice'); const d = await browser(); d.p.began(); d.p.adopt({ id: '<script>' }); assert.equal(d.s.get('player', null), null);
});
