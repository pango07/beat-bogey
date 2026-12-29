// The real service worker, on a pretend phone: install it, cut the network, and ask for everything the app needs.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { page, served } from './built.ts';
const root = new URL('../public/', import.meta.url).pathname, sw = readFileSync(root + 'sw.js', 'utf8'), HOST = 'https://golf.test/';
const FILES = JSON.parse(sw.match(/const FILES = (\[.*?\]);/s)[1]), PAGES = ['help', 'privacy', 'terms'];
/** Not kept: PostHog's own code, pictures only the first visit shows, what an iPhone shows while it opens, and code for browsers too old for the app. */
const OLD = JSON.parse(readFileSync(new URL('../.next/build-manifest.json', import.meta.url), 'utf8')).polyfillFiles.map((f) => `_next/${f}`), LEFT_OUT = (p) => /^(vendor|shots|splash)\/|^icons\/share-/.test(p) || OLD.includes(p);

test('every file the app loads is in the offline list', () => {
  const have = new Set(FILES), seen = new Set(), todo = ['', ...PAGES], miss = [];
  const need = (from, u) => {
    if (/^(https?:|data:|#|mailto:|\/api)/.test(u) || u === './') return; const p = new URL(u, HOST + from).pathname.slice(1); if (p === '') return;
    if (!served(p)) { if (!p.startsWith('vendor/')) miss.push(`${from} asks for ${p}, which doesn’t exist`); return; } if (LEFT_OUT(p)) return; if (!have.has(p)) miss.push(`${from || 'the app'} asks for ${p}, which isn’t stored`); if ((/\.(js|css|webmanifest)$/.test(p) || PAGES.includes(p)) && !seen.has(p)) todo.push(p);
  };
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f); const isPage = f === '' || PAGES.includes(f), t = isPage ? page(`/${f}`) + String(served(f)) : String(served(f));
    if (f.endsWith('.js')) { for (const m of t.matchAll(/["'`]static\/([^"'`]+?\.(?:js|css))/g)) need('', `/_next/static/${m[1]}`); for (const m of t.matchAll(/["'`]\/?((?:brand|icons|vendor|fonts)\/[\w./-]+\.\w+)["'`]/g)) need('', m[1]); }
    if (f.endsWith('.css')) for (const m of t.matchAll(/url\(["']?([^"')]+)/g)) need(f, m[1]);
    if (isPage) for (const m of t.matchAll(/(?:src|href)="([^"]+)"/g)) need(f, m[1]);
    if (f.endsWith('.webmanifest')) for (const i of JSON.parse(t).icons) need(f, i.src);
  }
  assert.deepEqual(miss, []); assert.ok(seen.size > 15); assert.ok([...seen].some((f) => /^_next.*\.js$/.test(f) && String(served(f)).includes('WebGLRenderer')), 'the 3D is one of them');
  assert.deepEqual(FILES.filter((f) => f !== './' && !served(f)), [], 'nothing on the list is missing, or no phone could store the app'); assert.ok(!FILES.some((f) => /test-|posthog|recorder/.test(f)));
});

test('with no signal the app opens and a saved course plays', async () => {
  let online = true; const stores = new Map(), on = {}, key = (r) => new URL(typeof r === 'string' ? r : r.url, HOST);
  class Store { m = new Map(); async put(r, v) { this.m.set(key(r).href, await v.arrayBuffer?.() ?? v); } async match(r, o = {}) { const u = key(r); for (const [k, v] of this.m) if (k === u.href || (o.ignoreSearch && k.split('?')[0] === u.href.split('?')[0])) return new Response(v); } async keys() { return [...this.m.keys()].map((url) => ({ url })); } async delete(r) { return this.m.delete(key(r).href); } }
  const caches = { open: async (n) => { if (!stores.has(n)) stores.set(n, new Store()); return stores.get(n); }, keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n), match: async (r, o) => stores.get(o.cacheName)?.match(r, o) };
  const net = async (r) => { if (!online) throw new TypeError('no signal'); const got = served(key(r).pathname); return { ok: !!got, redirected: false, type: 'basic', arrayBuffer: async () => got }; };
  // left behind by the version before: a course stored with the app, and one saved by the player
  await (await caches.open('golf-gps-old')).put('/courses/oak-creek.json', new Response(readFileSync(root + 'courses/oak-creek.json'))); await (await caches.open('golf-courses')).put('/scenes/oak-creek.json?v=1', new Response('{}'));
  const self = { addEventListener: (t, f) => (on[t] = f), registration: { active: null }, skipWaiting() {}, clients: { claim: async () => {} } };
  vm.runInNewContext(sw, { self, caches, fetch: net, location: new URL(HOST), URL, Response, console });
  const run = (t) => { let p; on[t]({ waitUntil: (x) => (p = x) }); return p; }, ask = async (path, mode = 'cors') => { let p = null; on.fetch({ request: { url: HOST + path, method: 'GET', mode }, respondWith: (x) => (p = x) }); return p; };
  await run('install'); await run('activate'); assert.ok(!stores.has('golf-gps-old'), 'the old version is cleared out'); online = false;
  assert.match(await (await ask('', 'navigate')).text(), /Use it in your browser/); assert.match(await (await ask('?x=1', 'navigate')).text(), /Use it in your browser/); for (const f of FILES.slice(1)) assert.ok(await ask(f), `${f} with no signal`);
  assert.equal(JSON.parse(await (await ask('courses/oak-creek.json')).text()).id, 'oak-creek', 'a course from before the update still opens'); assert.ok(await ask('scenes/oak-creek.json'));
  assert.equal((await ask('index.html?join=K7RM2P', 'navigate')).headers.get('location'), `${HOST}?join=K7RM2P`);
  for (const f of PAGES) { const was = await ask(`${f}.html?a=1`, 'navigate'); assert.equal(new URL(was.headers.get('location'), HOST).href, `${HOST}${f}?a=1`, 'an address from before Next, with no signal'); assert.match(await (await ask(f, 'navigate')).text(), /<h1/); }
  assert.equal(await ask('api/me'), null, 'accounts never come from storage');
});
