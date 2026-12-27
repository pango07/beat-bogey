import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { expand, waiting, still, find, order, area, forecasts } from '../public/core/library.js';
import { loadPack } from '../public/core/pack.js';
import { loadScene } from '../public/core/scene.js';
import { lengthFrom } from '../public/core/tees.js';
import { faults } from '../tools/library/check.mjs';
import { archive } from '../tools/library/archive.mjs';
const dir = new URL('../public/library/', import.meta.url), raw = (f) => readFileSync(new URL(f, dir)), cat = JSON.parse(raw('catalog.json')), list = cat.courses.map((r) => expand(r, cat.base)), late = JSON.parse(raw('waiting.json')).courses.map(waiting);
const own = JSON.parse(readFileSync(new URL('../public/courses/index.json', import.meta.url)));

test('every library course has a file, one id each, and none repeats a course the app already has', () => {
  const have = new Set(readdirSync(dir)), ids = new Set([...own, ...list].map((c) => c.id)); assert.equal(ids.size, own.length + list.length);
  assert.deepEqual(list.filter((c) => !have.has(c.id + '.json')).map((c) => c.id), []); assert.equal(have.size, list.length + 2);
  for (const c of list) assert.ok([9, 18].includes(c.pars.length) && c.pars.every((p) => p >= 3 && p <= 6) && (forecasts(c) ? c.lat > 18 && c.lat < 72 && c.lon < -66 : (c.lat > 41 && c.lon < -52) || (c.lat < -34 && c.lat > -48 && c.lon > 166)) && /^[a-z0-9-]+$/.test(c.id) && c.kb > 0, c.id);
  assert.ok(late.every((c) => c.why && !/undefined/.test(c.why)));
});
test('a spread of library courses: right version, right pars, and the app plays every hole', () => {
  const step = Math.max(1, Math.floor(list.length / 40));
  for (const c of list.filter((_, i) => i % step === 0)) {
    const b = raw(c.id + '.json'), f = JSON.parse(b), p = loadPack(f.course); assert.equal(createHash('sha256').update(b).digest('hex').slice(0, 8), c.v[0], c.id);
    assert.deepEqual(p.holes.map((h) => h.par), c.pars, c.id); assert.deepEqual(faults(p, loadScene(f.ground, f.trees.trees)), [], c.id);
  }
});
test('search: any part of the name or city, accents and order aside; nearest first when it knows where you are', () => {
  const L = [{ name: 'Rancho Cañada', city: 'Carmel, CA', lat: 36.5, lon: -121.9 }, { name: 'Torrey Pines, South', city: 'San Diego, CA', lat: 32.9, lon: -117.25 }, { name: 'Pinehurst No. 2', city: 'Pinehurst, NC', lat: 35.2, lon: -79.5 }];
  const n = (t) => find(L, t).map((c) => c.name); assert.deepEqual(n('canada'), ['Rancho Cañada']); assert.deepEqual(n('san diego torrey'), ['Torrey Pines, South']); assert.deepEqual(n('pine'), ['Torrey Pines, South', 'Pinehurst No. 2']); assert.deepEqual(n('ca'), ['Rancho Cañada', 'Torrey Pines, South']); assert.equal(n('  ').length, 3); assert.equal(n('xyz').length, 0);
  assert.deepEqual(order(L, { lat: 33.6, lon: -117.9 }).map((c) => c.name)[0], 'Torrey Pines, South'); assert.equal(order(L, null)[0].name, 'Pinehurst No. 2');
});
test('Canada and New Zealand: found by the names people type, and no US forecast asked for', () => {
  const L = [{ name: 'Grey Silo', city: 'Waterloo, ON' }, { name: 'Akarana', city: 'Auckland, New Zealand' }, { name: 'Torrey Pines', city: 'San Diego, CA' }, { name: 'Ontario Hills', city: 'Ontario, CA' }], n = (t) => find(L, t).map((c) => c.name);
  assert.deepEqual(n('ontario'), ['Grey Silo', 'Ontario Hills']); assert.deepEqual(n('canada'), ['Grey Silo']); assert.deepEqual(n('new zealand'), ['Akarana']); assert.deepEqual(L.map(forecasts), [false, false, true, true]);
  assert.deepEqual(L.map((c) => archive(c.city)), ['ON', 'NZ', 'CA', 'CA']);
});
test('before Near me: the area comes from the connection, rounded, and a useless guess is dropped', async () => {
  const { default: handle } = await import('../server/app.js'), ask = async (h) => { const r = await handle(new Request('https://golf.test/api/around', { headers: h })); assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'no-store'); return r.json(); };
  const at = (lat, lon, city) => ({ 'x-vercel-ip-latitude': lat, 'x-vercel-ip-longitude': lon, 'x-vercel-ip-city': city });
  const home = await ask(at('33.6638', '-117.9047', 'Costa%20Mesa')); assert.deepEqual(home, { lat: 33.7, lon: -117.9, city: 'Costa Mesa' }); assert.match(order([...own, ...list], area(home, own))[0].city, /, CA$/);
  assert.deepEqual(await ask({}), {}); assert.deepEqual(await ask(at('x', '1', '')), {}); assert.equal((await ask(at('33.7', '-117.9', '%E0%A4%A'))).city, '');
  assert.equal(area({}, own), null); assert.equal(area(null, own), null); assert.equal(area({ on: false }, own), null); assert.equal(area({ lat: 51.5, lon: -.1, city: 'London' }, own), null);
});
test('a course drawn by hand leaves the waiting list, and others of its name stay', () => {
  const [here, far] = [[33.66, -117.88], [40.1, -75.2]].map(([lat, lon], i) => waiting(['Newport Beach Golf Course', 'Somewhere', lat, lon, 'holes'], i));
  assert.deepEqual(still([here, far], own), [far]);
});
test('Newport Beach Golf Course, drawn by hand: every hole plays, and starts from the tee on the card', () => {
  const rd = (f) => JSON.parse(readFileSync(new URL('../public/' + f, import.meta.url))), p = loadPack(rd('courses/newport-beach-gc.json'));
  assert.deepEqual(faults(p, loadScene(rd('scenes/newport-beach-gc.json'), rd('scenes/newport-beach-gc-trees.json').trees)), []);
  const card = [146, 108, 90, 294, 113, 115, 279, 134, 152, 207, 129, 93, 156, 146, 320, 271, 235, 218];
  p.holes.forEach((h, i) => { const off = Math.abs(lengthFrom(h.line[0], h) - card[i]); assert.ok(off < 6, `hole ${h.n} is ${off} yards off`); });
});
