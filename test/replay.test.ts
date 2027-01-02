// What a recording may hold, and when it ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { page as built } from './built.ts';
import { CLUBS } from '../lib/core/clubs.ts';
import { words as list, strings, fine } from '../tools/words.ts';
const here0 = () => ({ origin: 'https://www.beatbogey.com', pathname: '/', href: 'https://www.beatbogey.com/' }), listeners = {}, root = new URL('../', import.meta.url).pathname, hidden = new Set(['start', 'phone']);
globalThis.location = here0() as any; globalThis.document = { visibilityState: 'visible', addEventListener(t, f) { listeners[t] = f; }, removeEventListener(t) { delete listeners[t]; }, getElementById: (id) => (id === 'putting' ? null : { hidden: hidden.has(id) }) } as any;
const { SAME, BLOCK, know, words, attribute, piece, Tape } = await import('../lib/ui/replay.ts'), here = here0(), ours = list(); know(ours);

/** Something on a page: 'button#hitEdit.gold', inside something else. Knows only the simple rules replay.ts asks for. */
function on(path: string) {
  const all = path.split(' > ').map((p) => ({ tag: /^[a-z]*/.exec(p)[0], id: /#(\w+)/.exec(p)?.[1], cls: [...p.matchAll(/\.([\w-]+)/g)].map((m) => m[1]) }));
  const is = (one, rule) => { const not = /:not\(#(\w+)\)/.exec(rule)?.[1]; if (not && one.id === not) return false; rule = rule.replace(/:not.*/, ''); const r = { tag: /^[a-z]*/.exec(rule)[0], id: /#(\w+)/.exec(rule)?.[1], cls: [...rule.matchAll(/\.([\w-]+)/g)].map((m) => m[1]) }; return (!r.tag || r.tag === one.tag) && (!r.id || r.id === one.id) && r.cls.every((c) => one.cls.includes(c)); };
  const fits = (n, rule) => { const parts = rule.split(' '); if (!is(all[n], parts.at(-1))) return false; return parts.length < 2 || all.slice(0, n).some((a) => is(a, parts[0])); };
  return { id: all.at(-1).id || '', tagName: all.at(-1).tag.toUpperCase(), closest: (rules) => { for (let n = all.length - 1; n >= 0; n--) if (rules.split(', ').some((r) => fits(n, r))) return { getAttribute: () => '0 0 24 24' }; return null; } };
}

test('only our own words show', () => {
  const at = on('body > main#home > p'); for (const t of ['Start round', 'Record a shot', ' Done ', 'Waiting for GPS']) assert.equal(words(t, at), t);
  for (const t of ['Oak Creek Golf Club', 'Irvine, CA', '152', '+3', 'Jo Alvarez', 'jo@example.com', 'Driver', '7 iron', 'Birdie', 'Blue', 'Oak Creek · 152 yards', 'California']) assert.equal(words(t, at), '*****', t);
  assert.equal(words('  \n', at), '  \n'); assert.equal(words('Done', null), ''); assert.equal(words('Beat Bogey', on('html > head > title')), '');
  assert.equal(words('You beat Bogey', on('div#card > p')), '*****', 'our own words, but they say how it went'); assert.equal(words('Share', on('div#card > button')), 'Share'); assert.equal(words('All tied', on('div#hud > button#chip > b')), '*****', 'who’s ahead');
  assert.equal(words('You', on('nav#tabs > button')), 'You'); assert.equal(words('You', at), '*****', 'your own row on a card');
  assert.equal(words('Your 3 rounds are still on this device.', on('main#start > p#guestNote')), '**** * ****** *** ***** ** **** *******'); assert.equal(words('Free. 18 holes.', on('main#start > p')), 'Free. 18 holes.', 'the same for everybody');
});

test('the list of our words has nothing of yours on it', () => {
  const low = new Set(ours.map((t) => t.toLowerCase())); for (const t of ['done', 'start round', 'not now', 'your name']) assert.ok(low.has(t), t);
  const STATES = 'Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Hawaii Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada Ohio Oklahoma Oregon Pennsylvania Tennessee Texas Utah Vermont Virginia Washington Wisconsin Wyoming'.split(' ');
  for (const t of [...CLUBS, ...STATES, 'Alberta', 'Ontario', 'British Columbia', 'Otago', 'eagle', 'birdie', 'bogey', 'double bogey', 'black', 'blue', 'white', 'red', 'gold', 'sw', 'pw']) assert.ok(!low.has(String(t).toLowerCase()), String(t));
  for (const t of ours) assert.ok(/^M[\d\s.,a-zA-Z-]+$/.test(t) || !/\d/.test(t), `no numbers: ${t}`);
  for (const f of readdirSync(`${root}public/courses`).filter((x) => x.endsWith('.json'))) { const n = JSON.parse(readFileSync(`${root}public/courses/${f}`, 'utf8')).name; if (n) assert.ok(!low.has(n.toLowerCase()), n); }
  assert.deepEqual(strings("const a = 'One', b = `Two`, c = `${n} yards`, d = /it's/.test(x) ? \"Three\" : ''; // 'not this'\n/* `or this` */").filter(fine), ['One', 'Two', 'Three']); assert.deepEqual(strings('const A = () => <p title="Four">It’s five{n}<b>Six</b></p>;').filter(fine), ['Four', 'It’s five', 'Six']);
});

test('every place it names is still there', () => {
  const all = [built('/'), built('/putting'), ...readdirSync(`${root}lib/ui`).filter((f) => f !== 'replay.ts').map((f) => readFileSync(`${root}lib/ui/${f}`, 'utf8'))].join('\n'), code = readFileSync(`${root}lib/ui/replay.ts`, 'utf8'), named = new Set([...[SAME, BLOCK, /const QUIET = '([^']+)'/.exec(code)[1], /const LINES = '([^']+)'/.exec(code)[1]].join(' ').matchAll(/#([a-zA-Z]+)/g)].map((m) => m[1]));
  assert.ok(named.size > 40); for (const id of named) assert.match(all, new RegExp(`id(="|: '|\\s*=\\s*')${id}['"]`), id);
  for (const a of ['/', '/help', '/privacy', '/terms', '/putting']) assert.match(built(a), /id="cookieTape"/, `${a} says it may be recorded`); assert.doesNotMatch(built('/email'), /id="cookies"/, 'its address belongs to one person');
});

test('details lose what’s yours', () => {
  const at = on('main#play > div'), a = (k, v, e = at) => attribute(k, v, e as any); assert.equal(a('href', 'x-safari-https://www.beatbogey.com/?phone=abc', on('main#start > a')), '#'); assert.equal(a('value', 'jo@example.com', on('main#start > input')), '');
  assert.equal(a('src', 'shots/hole.webp?v=2', on('main#start > img')), 'shots/hole.webp'); assert.equal(a('href', 'https://www.beatbogey.com/_next/static/chunks/2g5yf629s0xy6.css', on('html > head > link')), 'https://www.beatbogey.com/app.css');
  assert.equal(a('class', 'bb-btn gold won'), 'bb-btn'); assert.equal(a('aria-label', 'Hole 7, 4 strokes'), ''); assert.equal(a('aria-label', 'Close'), 'Close'); assert.equal(a('title', 'Oak Creek'), ''); assert.equal(a('data-id', 'oak-creek'), ''); assert.equal(a('style', 'left: 40%; display: none'), ' display: none');
  assert.equal(a('src', 'https://www.beatbogey.com/courses/oak-creek.png', on('main#library > img')), ''); assert.equal(a('src', 'brand/logo.svg', on('main#library > img')), 'https://www.beatbogey.com/brand/logo.svg');
});

test('what’s kept of each piece', () => {
  assert.equal(piece({ type: 4, data: { href: 'https://www.beatbogey.com/?fbclid=abc', width: 390 } }, undefined, undefined, here as any).data.href, 'https://www.beatbogey.com/');
  for (const [type, source] of [[3, 5], [3, 9], [3, 10], [3, 11], [3, 14], [5], [6], [0], [1]]) assert.equal(piece({ type, data: { source } }), null, `${type}, ${source}`); assert.ok(piece({ type: 2, data: {} }) && piece({ type: 3, data: { source: 2 } }));
  const box = (id) => id === 7; assert.equal(piece({ type: 3, data: { source: 2, id: 7 } }, undefined, box), null, 'a tap on a score'); assert.ok(piece({ type: 3, data: { source: 2, id: 8 } }, undefined, box));
  for (const list of ['found', 'topList', 'teesBody', 'strokes', 'clubPick']) assert.match(BLOCK, new RegExp(`#${list}\\b`), `${list}: which one they tap says it`);
  assert.equal(piece({ type: 3, data: { source: 6, positions: [{ id: 7 }] } }, undefined, box), null); assert.deepEqual(piece({ type: 3, data: { source: 1, positions: [{ id: 7 }, { id: 8 }] } }, undefined, box).data.positions, [{ id: 8 }]);
  const seen = new Map(), yards = () => ({ type: 3, data: { source: 0, texts: [{ id: 5, value: '*****' }], attributes: [{ id: 6, attributes: { class: 'a' } }], adds: [], removes: [] } }); assert.ok(piece(yards(), seen)); assert.equal(piece(yards(), seen), null, 'stars that stay stars aren’t sent again');
});

/** A recorder that does what it's told. */
const rig = () => { const sent = [], why = [], films = []; let emit, off = 0; const t = new Tape((o) => { emit = o.emit; films.push(o.blockSelector); assert.ok(o.blockSelector.startsWith(BLOCK) && o.maskAllInputs && o.maskTextSelector === 'html' && !o.recordCanvas && o.maskInputFn('x') === ''); return () => { off++; }; }, (p, n, going) => sent.push([p.length, going]), (w) => why.push(w)); return { t, sent, why, films, emit: (e: any = { type: 3, data: { source: 3 } }) => emit(e), get off() { return off; } }; };
const line = (onLine) => Object.defineProperty(globalThis, 'navigator', { value: { onLine }, configurable: true });
test('it goes when the page does, and ends for good', () => {
  line(true); const r = rig(); r.emit({ type: 2, data: {} }); r.emit(); document.visibilityState = 'hidden' as any; listeners.visibilitychange(); assert.deepEqual(r.sent, [[2, true]]);
  r.emit(); r.t.stop(); assert.deepEqual(r.sent[1], [1, false]); assert.equal(r.off, 1); r.emit(); r.t.flush(); r.t.stop(); assert.equal(r.sent.length, 2); assert.equal(r.off, 1); assert.ok(!listeners.visibilitychange); document.visibilityState = 'visible' as any;
});
test('switching it off throws away what hadn’t gone, and there’s a most', () => {
  const r = rig(); r.emit(); r.t.stop(true); assert.equal(r.sent.length, 0); const big = rig(); big.emit({ type: 2, data: { x: 'a'.repeat(5.9e6) } }); big.emit({ type: 2, data: { x: 'a'.repeat(2e5) } }); assert.deepEqual(big.sent, [[1, false]]); assert.equal(big.off, 1); assert.deepEqual(big.why, ['full']);
});
test('with no signal it waits, up to a point', () => {
  line(false); const r = rig(); r.emit(); r.t.flush(); assert.equal(r.sent.length, 0); line(true); r.t.flush(); assert.deepEqual(r.sent, [[1, false]]);
  line(false); r.emit({ type: 2, data: { x: 'a'.repeat(1.6e6) } }); r.t.flush(); line(true); assert.equal(r.sent.length, 1); assert.deepEqual(r.why, ['signal']); assert.equal(r.off, 1);
});
test('the first screens come in when they’re shown', () => {
  const r = rig(); assert.match(r.films[0], /, #start, #phone$/); r.t.screen('play'); assert.equal(r.films.length, 1); hidden.delete('start'); r.t.screen('start'); assert.match(r.films[1], /, #phone$/); hidden.add('start'); r.t.stop();
});
