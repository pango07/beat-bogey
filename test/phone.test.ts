// The home screen guide: which phone it's on, that every way ends somewhere, and that scores make it across without the server seeing them.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { page as built, served } from './built.ts';
import { phone, bars, WAYS, another } from '../lib/core/phone.ts';
import { cut, fit, left } from '../lib/ui/carry.ts';
import { zip, unzip } from '../lib/ui/move.ts';
const root = new URL('../public/', import.meta.url).pathname, read = (f) => readFileSync(root + f, 'utf8'), ui = (f) => readFileSync(new URL(`../lib/ui/${f}`, import.meta.url), 'utf8');
const IOS = (os, rest) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`, DROID = (rest) => `Mozilla/5.0 (Linux; Android 10; K${rest}`;

test('the right steps for each phone and browser', () => {
  for (const [way, ua, touch] of [
    ['menu', IOS('18_7', 'Version/27.2 Mobile/15E148 Safari/604.1')], ['dots', IOS('18_6', 'Version/26.1 Mobile/15E148 Safari/604.1')], ['share', IOS('18_5', 'Version/18.5 Mobile/15E148 Safari/604.1')],
    ['crios', IOS('18_7', 'CriOS/157.0.0.0 Mobile/15E148 Safari/604.1')], ['inside', IOS('18_7', 'FxiOS/140.0 Mobile/15E148 Safari/605.1.15')], ['inside', IOS('18_7', 'GSA/380.0 Mobile/15E148 Safari/604.1')],
    ['instagram', IOS('18_7', 'Mobile/15E148 Instagram 455.0.0.0 (iPhone15,4; iOS 27_2_1)')], ['inside', IOS('18_7', 'Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]')], ['inside', IOS('18_7', 'Mobile/15E148')],
    ['pad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15', 5], ['oldpad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15', 5],
    ['android', DROID(') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Mobile Safari/537.36')], ['samsung', DROID(') AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36')], ['chrome', DROID('; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/157.0.0.0 Mobile Safari/537.36')],
    [undefined, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15', 0], [undefined, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', 10],
  ]) assert.equal(phone(ua, touch)?.way, way, ua);
  const has = (v, os = '18_6') => phone(IOS(os, `Version/${v} Mobile/15E148 Safari/604.1`)).carries; assert.ok(has('27.0') && has('26.0') && has('17.2')); assert.ok(!has('17.1') && !has('16.6'), 'older iPhones don’t copy anything over');
});

test('where Safari has its bars, from the room they take', () => {
  const is = (w, h, inner, tall, more = {}, version = 26) => bars({ screen: [w, h], width: w, inner, tall, ...more }, version);
  assert.equal(is(393, 852, 641, 793), 'top', 'the iPhone in Julio’s picture: 119 above the page and 92 below'); // 1179 x 2556 at 3x
  assert.equal(is(402, 874, 714, 754), 'compact'); assert.equal(is(402, 874, 654, 754), 'bottom'); assert.equal(is(402, 874, 660, 812), 'top'); assert.equal(is(402, 874, 660, 874), 'top'); // iPhone 17 Pro, simulator
  assert.equal(is(402, 874, 714, 754, {}, 27), 'compact');
  for (const [why, got] of [['folded away', is(402, 874, 754, 754)], ['in between', is(402, 874, 694, 754)], ['a home button', is(375, 667, 553, 600)], ['a zoomed page', is(402, 874, 714, 754, { width: 350 })], ['very large text', is(402, 874, 714, 754, { text: 28 })], ['a fold', is(466, 678, 580, 618)], ['not seen on iOS 27', is(402, 874, 660, 812, {}, 27)]]) assert.equal(got, null, `${why}: ask, don’t guess`);
});

test('every way has steps, a picture we can draw, and a way on when the button isn’t there', () => {
  const drawn = ui('phone.ts');
  for (const [first, w] of Object.entries(WAYS)) {
    for (const s of w.steps || []) { assert.ok(s.icon === 'add' || drawn.includes(`  ${s.icon}: '<`) || drawn.includes(` ${s.icon}: '<`), s.icon); if (s.pic) assert.match(drawn, new RegExp(`^  ${s.pic}: (sheet\\(|\`)`, 'm'), s.pic); } assert.ok(w.steps?.length || first === 'ask');
    const seen = new Set([first]); let way = first; while ((way = another(way, first)) !== first) { assert.ok(WAYS[way] && !seen.has(way), `${first} goes round in circles at ${way}`); seen.add(way); }
  }
  const taps = (way) => WAYS[way].steps.map((s) => s.say[1]); assert.deepEqual(taps('menu'), ['3 lines', 'Share', 'View More', 'Add to Home Screen', 'Add']);
  for (const way of ['top', 'bottom']) { assert.deepEqual(taps(way), ['Share', 'View More', 'Add to Home Screen', 'Add']); assert.equal(WAYS[way].at, 50); }
  assert.deepEqual(Object.keys(WAYS).filter((k) => WAYS[k].at), ['menu', 'dots', 'top', 'bottom', 'hidden', 'share'], 'the arrow only shows in Safari on an iPhone');
});

const course = (i) => ({ id: `course-${i}`, name: `Course number ${i}`, city: 'Irvine, CA', pars: Array(18).fill(4), lib: true }), round = (i) => ({ id: crypto.randomUUID(), course: `course-${i % 9}`, day: `2026-12-${(i % 28) + 1}`, at: 1.79e12 + i * 9e7, edited: 1.79e12 + i * 9e7 + 5, scores: Object.fromEntries(Array.from({ length: 18 }, (_, h) => [h + 1, 3 + ((i * 7 + h * 5) % 5)])) });
const shots = (r) => ({ course: r.course, day: r.day, at: r.at, round: r.id, holes: Object.fromEntries(Array.from({ length: 18 }, (_, h) => [h + 1, { s: [[33.6 + Math.random(), -117.7 - Math.random()], [33.6 + Math.random(), -117.7 - Math.random()], [33.6 + Math.random(), -117.7 - Math.random()]], done: 1 }])) });
test('scores fit in the cookies, and old shots are the first to go', async () => {
  for (const n of [1, 12, 80]) {
    const rounds = Array.from({ length: n }, (_, i) => round(i)), d = { rounds, clubs: { Driver: 240 }, shots: rounds.map(shots), known: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`course-${i}`, course(i)])), saved: ['course-1'] }, c = await fit(d);
    assert.ok(c.length >= 1 && c.length <= 8, `${n} rounds in ${c.length}`); for (const p of c) assert.match(p, /^[\w-]{1,3600}$/); const back = await unzip(c.join(''));
    assert.deepEqual(back.rounds, rounds, `all ${n} rounds`); assert.deepEqual(back.known, d.known); assert.ok(n > 12 || back.shots.length === n, `shots of ${n} rounds`); if (back.shots.length) assert.equal(back.shots.at(-1).round, rounds.at(-1).id);
  }
  assert.equal(cut('x'.repeat(7201)).length, 3);
});

test('the small cookie says only how many pieces there are and the cookie choice', () => {
  assert.deepEqual(left('a=1; bb_go=2.ads; b=2'), { pieces: 2, choice: 'ads' }); assert.deepEqual(left('bb_go=2.0.2'), { pieces: 2, choice: '0', told: '2' }); assert.deepEqual(left('bb_go=0.'), { pieces: 0, choice: null }); for (const bad of ['', 'bb_go=9x', 'bb_go=2.anything', 'xbb_go=1.0']) assert.equal(left(bad), null, bad);
});

test('scores only ever sit in cookies for /carry, and that page comes from the phone', async () => {
  const set = []; globalThis.location = { protocol: 'https:' }; globalThis.document = { set cookie(v) { set.push(v); } }; const { pack, clear } = await import('../lib/ui/carry.ts');
  await pack({ rounds: [round(1)] }, 'ads'); const bring = set.filter((c) => c.startsWith('bb_bring') && !/max-age=0/.test(c)), gone = set.filter((c) => /max-age=0/.test(c)); assert.ok(bring.length >= 1); for (const c of bring) assert.match(c, /; path=\/carry; .*samesite=strict; secure$/);
  assert.equal(gone.filter((c) => c.includes('path=/carry.html;')).length, 8, 'what a version before Next left is out of date now');
  const rest = set.filter((c) => !c.startsWith('bb_bring')); assert.deepEqual(rest, ['bb_go=1.ads; path=/; max-age=604800; samesite=strict; secure']); set.length = 0; clear(); assert.equal(set.length, 17); for (const c of set) assert.match(c, /max-age=0/);
  const on = {}, asked = [], stored = { url: 'stored' }; let have = stored; vm.runInNewContext(read('sw.js'), { self: { addEventListener: (t, f) => (on[t] = f) }, caches: { match: async (r) => (r === 'carry' ? have : undefined) }, fetch: async (r) => asked.push(r.url), location: new URL('https://golf.test/'), URL, Response, console });
  for (const at of ['carry', 'carry.html']) for (have of [stored, undefined]) { let got; on.fetch({ request: { url: `https://golf.test/${at}`, method: 'GET', mode: 'navigate' }, respondWith: (p) => (got = p) }); const r = await got; if (have) assert.equal(r, stored); else assert.equal(r.type, 'error'); }
  assert.deepEqual(asked, [], 'the server is never asked for it'); assert.doesNotMatch(read('sw.js').match(/const FILES = .*/)[0], /carry/, 'storing it doesn’t ask either, because the scores would go along'); assert.equal(served('/carry'), null);
});

test('the home screen app finds scores wherever the browser left them', async () => {
  const { unpack } = await import('../lib/ui/carry.ts'), d = { rounds: [round(1)] }, z = cut(await zip(d)), jar = (p) => p.map((c, i) => `bb_bring${i}=${c}`).join('; '), opened = [];
  const phone = (jars) => { Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: { ready: Promise.resolve(), controller: {} } } }); opened.length = 0; globalThis.document = { createElement: () => ({ remove() {} }), body: { append(f) { opened.push(f.src); f.contentDocument = { cookie: jars[f.src] || '' }; f.onload(); } } }; };
  phone({ '/carry': jar(z) }); assert.deepEqual(await unpack(z.length), d); assert.deepEqual(opened, ['/carry']);
  phone({ '/carry.html': jar(z) }); assert.deepEqual(await unpack(z.length), d, 'left by the site before Next'); assert.deepEqual(opened, ['/carry', '/carry.html']);
  phone({}); assert.equal(await unpack(z.length), null);
});

test('it says nothing about the phone it can’t know, and never shows inside the app', () => {
  const page = built('/'), part = page.slice(page.indexOf('<main id="phone"'), page.indexOf('<main id="home"')); assert.match(part, /Not now, just play/); assert.match(ui('phone.ts'), /!document\.documentElement\.classList\.contains\('app'\)/);
});
