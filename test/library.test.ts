import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expand, waiting, still, find, order, area, forecasts, miles, recent, addedOn } from '../lib/core/library.ts';
import { loadPack, missing } from '../lib/core/pack.ts';
import { greenDistances } from '../lib/core/yardage.ts';
import { loadScene } from '../lib/core/scene.ts';
import { lengthFrom, mapped, place } from '../lib/core/tees.ts';
import { Known } from '../lib/core/requests.ts';
import { faults } from '../tools/library/check.ts';
import { archive } from '../tools/library/archive.ts';
const dir = new URL('../public/library/', import.meta.url), raw = (f) => readFileSync(new URL(f, dir)), cat = JSON.parse(raw('catalog.json')), list = cat.courses.map((r) => expand(r, cat.base)), late = JSON.parse(raw('waiting.json')).courses.map(waiting);
const own = JSON.parse(readFileSync(new URL('../public/courses/index.json', import.meta.url)));

test('every library course has a file, one id each, and none repeats a course the app already has', () => {
  const have = new Set(readdirSync(dir)), ids = new Set([...own, ...list].map((c) => c.id)); assert.equal(ids.size, own.length + list.length);
  assert.deepEqual(list.filter((c) => !have.has(c.id + '.json')).map((c) => c.id), []); assert.equal(have.size, list.length + (cat.open || []).length + 2);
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
test('miles are right nearby, across an ocean and across the date line', () => {
  const at = (lat, lon) => ({ lat, lon }), near = (a, b, want, off) => assert.ok(Math.abs(miles(a, b) - want) < off, `${miles(a, b)} isn’t ${want}`);
  near(at(33.66, -117.88), at(33.74, -117.78), 7.98, .1); near(at(33.66, -117.9), at(-36.9, 174.74), 6530, 40); near(at(-18, 179.9), at(-18, -179.9), 13.1, .2);
});
test('a course with gaps says so before you play it, and shows no number it doesn’t have', () => {
  const c = (lacks, n = 18) => missing({ lacks, pars: Array(n).fill(4) });
  assert.deepEqual(c(''), []); assert.deepEqual(missing({ pars: [4] }), []); assert.deepEqual(c('h p18'), ['No green slopes or hills', 'Pars are a guess']);
  assert.deepEqual(c('g1 s2 p4'), ['Middle of the green only on 1 hole', 'No slope map on 2 greens', '4 pars are a guess']); assert.deepEqual(c('g9', 9), ['Middle of the green only']);
  assert.equal(expand(['x', 'X', 'Y, CA', 33, -117, '444444444', 3000, '', 50, 'abc', '', 'h']).lacks, 'h'); assert.equal('lacks' in expand(['x', 'X', 'Y, CA', 33, -117, '4', 3000, '', 50, 'abc']), false);
  const g = { center: [0, 100], poly: [[-9, 91], [9, 91], [9, 109], [-9, 109]] }; assert.ok(greenDistances([0, 0], g).front > 90); assert.deepEqual(greenDistances([0, 0], { ...g, about: true }), { onGreen: false, front: null, center: 100, back: null });
});
test('every gap in a course file is in its list row, and the other way round', () => {
  for (const c of list.filter((x) => x.lacks)) {
    const { course: k } = JSON.parse(raw(c.id + '.json')), H = k.holes, n = (f) => H.filter(f).length, rough = !!k.elevation.rough, g = n((h) => h.green.about), s = n((h) => !h.green.about && !h.green.grid), p = n((h) => h.parGuess);
    assert.equal(c.lacks, [rough && 'h', g && `g${g}`, !rough && s && `s${s}`, p && `p${p}`].filter(Boolean).join(' '), c.id);
  }
  for (const c of list.filter((x, i) => !x.lacks && i % 60 === 0)) assert.ok(JSON.parse(raw(c.id + '.json')).course.holes.every((h) => h.green.grid && !h.green.about && !h.parGuess), c.id);
});
test('before Near me: the area comes from the connection, rounded, and a useless guess is dropped', async () => {
  const { default: handle } = await import('../server/app.ts'), ask = async (h) => { const r = await handle(new Request('https://golf.test/api/around', { headers: h })); assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'no-store'); return r.json(); };
  const at = (lat, lon, city) => ({ 'x-vercel-ip-latitude': lat, 'x-vercel-ip-longitude': lon, 'x-vercel-ip-city': city });
  const home = await ask(at('33.6638', '-117.9047', 'Costa%20Mesa')); assert.deepEqual(home, { lat: 33.7, lon: -117.9, city: 'Costa Mesa' }); assert.match(order([...own, ...list], area(home, own))[0].city, /, CA$/);
  assert.deepEqual(await ask({}), {}); assert.deepEqual(await ask(at('x', '1', '')), {}); assert.equal((await ask(at('33.7', '-117.9', '%E0%A4%A'))).city, '');
  assert.equal(area({}, own), null); assert.equal(area(null, own), null); assert.equal(area({ on: false }, own), null); assert.equal(area({ lat: 51.5, lon: -.1, city: 'London' }, own), null);
});
test('recently added: the newest first, gone after 60 days, and never the ones with no date', () => {
  const now = Date.parse('2027-01-10T12:00Z'), c = (name, added) => ({ name, ...(added && { added }) }), names = (l) => l.map((x) => x.name);
  const L = [c('Old', '2026-10-01T00:00Z'), c('First', '2026-12-27T21:11Z'), c('Always here'), c('Last', '2027-01-10T04:30Z'), c('Slow clock', '2027-01-10T15:00Z'), c('B', '2026-12-28T03:30Z'), c('A', '2026-12-28T03:30Z')];
  assert.deepEqual(names(recent(L, now)), ['Slow clock', 'Last', 'A', 'B', 'First']); assert.deepEqual(recent(L, now + 90 * 864e5), []); assert.deepEqual(recent([], now), []);
  const at = new Date(2026, 11, 27, 21, 0), said = (...d) => addedOn({ added: at.toISOString() }, +new Date(...d)); assert.equal(said(2026, 11, 27, 23, 59), 'Added today'); assert.equal(said(2026, 11, 28, 0, 1), 'Added yesterday'); assert.equal(said(2026, 11, 29, 8), 'Added Dec 27'); assert.equal(said(2027, 0, 5), 'Added Dec 27'); assert.equal(said(2026, 11, 27, 20), 'Added today', 'a phone with a slow clock');
  const got = recent(own, Date.parse('2026-12-29T00:00Z')); assert.deepEqual(got.slice(-3).map((x) => x.id), ['the-hamptons-golf-club-fl', 'river-birch-golf-course-id', 'newport-beach-gc']); assert.ok(own.every((x) => !x.added || Number.isFinite(Date.parse(x.added)))); assert.ok(!own.find((x) => x.id === 'oak-creek').added);
});
test('listing the courses dates a new one, and leaves the others as they were', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bogey-')), from = new URL('../public/courses/', import.meta.url), go = () => { const r = spawnSync('python3', [join(dir, 'tools/build_index.py')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return Object.fromEntries(JSON.parse(readFileSync(join(dir, 'public/courses/index.json'))).map((c) => [c.id, c.added])); };
  try {
    mkdirSync(join(dir, 'tools')); mkdirSync(join(dir, 'public/courses'), { recursive: true }); cpSync(new URL('../tools/build_index.py', import.meta.url), join(dir, 'tools/build_index.py'));
    for (const f of ['oak-creek', 'newport-beach-gc', 'river-birch-golf-course-id']) cpSync(new URL(`${f}.json`, from), join(dir, 'public/courses', `${f}.json`));
    writeFileSync(join(dir, 'public/courses/index.json'), JSON.stringify([{ id: 'oak-creek' }, { id: 'newport-beach-gc', added: '2026-12-27T21:11Z' }]));
    const a = go(); assert.equal(a['oak-creek'], undefined); assert.equal(a['newport-beach-gc'], '2026-12-27T21:11Z'); assert.ok(Math.abs(Date.now() - Date.parse(a['river-birch-golf-course-id'])) < 2 * 60e3); assert.deepEqual(go(), a, 'and the same again the next time');
  } finally { rmSync(dir, { recursive: true, force: true }); }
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
test('River Birch Golf Course in Star, drawn by hand: every hole plays, and four of the card’s five tees are where the card says', () => {
  const rd = (f) => JSON.parse(readFileSync(new URL('../public/' + f, import.meta.url))), id = 'river-birch-golf-course-id', p = loadPack(rd(`courses/${id}.json`)); assert.deepEqual(faults(p, loadScene(rd(`scenes/${id}.json`), rd(`scenes/${id}-trees.json`).trees)), []);
  const card = { Black: [501, 374, 396, 167, 356, 421, 360, 191, 543, 527, 466, 403, 214, 179, 346, 384, 337, 591], Blue: [471, 350, 374, 157, 347, 385, 347, 171, 504, 494, 443, 360, 188, 168, 319, 378, 313, 533], White: [463, 312, 351, 144, 278, 376, 317, 149, 448, 486, 434, 348, 158, 162, 314, 347, 305, 487], Red: [432, 246, 253, 122, 264, 337, 276, 130, 412, 378, 304, 281, 117, 103, 221, 260, 235, 432] };
  const m = mapped(rd('tees.json').courses[id], p.holes); assert.deepEqual(Object.keys(m), Object.keys(card)); for (const c in card) for (const [i, t] of place(p.holes, {}, m[c]).entries()) assert.ok(Math.abs(t.yards - card[c][i]) < 10, `${c} on hole ${i + 1} is ${t.yards}, and the card says ${card[c][i]}`);
  p.holes.forEach((h, i) => assert.ok(Math.abs(lengthFrom(h.line[0], h) - card.Black[i]) < 6, `hole ${h.n}`)); assert.equal(p.holes.reduce((a, h) => a + h.par, 0), 72);
});
test('whoever asked for River Birch in Star hears it’s in, picked or typed, and not about the one in South Carolina', () => {
  const row = waiting(['River Birch Golf Course', 'Star, ID', 43.724, -116.464, 'holes'], 0), other = { name: 'River Birch Golf Course', city: 'Bamberg County, SC', lat: 33.314, lon: -81.022 }, known = new Known([...own, other], [row]);
  for (const [name, city] of [[row.name, row.city], ['River Birch', 'Star, Idaho'], ['river birch gc', 'star id']]) { const c = known.match({ name, city }); assert.ok(c.open && c.city === 'Star, ID', name); }
  assert.deepEqual(still([row], own), []);
});
test('The Hamptons in Auburndale, drawn by hand: every hole plays, all four of the card’s tees are where the card says, and whoever asked hears it’s in', () => {
  const rd = (f) => JSON.parse(readFileSync(new URL('../public/' + f, import.meta.url))), id = 'the-hamptons-golf-club-fl', p = loadPack(rd(`courses/${id}.json`)); assert.deepEqual(faults(p, loadScene(rd(`scenes/${id}.json`), rd(`scenes/${id}-trees.json`).trees)), []);
  const card = { Blue: [205, 140, 150, 301, 120, 186, 140, 307, 296, 275, 135, 120, 111, 280, 118, 191, 120, 293], White: [197, 130, 139, 270, 113, 157, 115, 261, 246, 258, 130, 113, 104, 232, 110, 148, 115, 275], Red: [174, 120, 116, 147, 105, 109, 80, 189, 221, 185, 95, 95, 84, 195, 78, 101, 90, 190], Gold: [187, 120, 125, 208, 107, 120, 100, 199, 231, 195, 125, 100, 90, 205, 100, 120, 110, 235] };
  const m = mapped(rd('tees.json').courses[id], p.holes); assert.deepEqual(Object.keys(m), Object.keys(card)); for (const c in card) for (const [i, t] of place(p.holes, {}, m[c]).entries()) assert.ok(Math.abs(t.yards - card[c][i]) < 6, `${c} on hole ${i + 1} is ${t.yards}, and the card says ${card[c][i]}`);
  assert.equal(p.holes.reduce((a, h) => a + h.par, 0), 61);
  const row = waiting(['The Hamptons Golf Club', 'Polk County, FL', 28.057, -81.847, 'holes'], 0), known = new Known(own, [row]);
  for (const [name, city] of [[row.name, row.city], ['The Hamptons', 'Auburndale, Florida'], ['hamptons golf club', 'fl']]) { const c = known.match({ name, city }); assert.ok(c?.open && c.city === 'Auburndale, FL', name); }
  assert.deepEqual(still([row], own), []);
});
test('Riverside in San Antonio, drawn from a photo after its rebuild: every hole plays, the tees are where the card says but for one, and the list says it has no slopes', () => {
  const rd = (f) => JSON.parse(readFileSync(new URL('../public/' + f, import.meta.url))), id = 'riverside-golf-course-san-antonio-tx', p = loadPack(rd(`courses/${id}.json`)); assert.deepEqual(faults(p, loadScene(rd(`scenes/${id}.json`), rd(`scenes/${id}-trees.json`).trees)), []);
  const card = { Black: [518, 362, 177, 460, 345, 382, 187, 409, 480, 343, 386, 550, 366, 420, 180, 389, 362, 431], Blue: [488, 347, 153, 441, 333, 351, 177, 393, 471, 329, 361, 508, 359, 400, 158, 369, 327, 339], White: [469, 315, 139, 387, 301, 311, 165, 375, 453, 317, 331, 483, 353, 378, 148, 340, 317, 310], Red: [420, 265, 95, 315, 215, 250, 115, 250, 340, 240, 273, 400, 261, 306, 95, 291, 237, 260] };
  const m = mapped(rd('tees.json').courses[id], p.holes); assert.deepEqual(Object.keys(m), Object.keys(card)); const far = []; for (const c in card) for (const [i, t] of place(p.holes, {}, m[c]).entries()) if (Math.abs(t.yards - card[c][i]) > 13) far.push(`${c} ${i + 1}`);
  assert.deepEqual(far, ['Black 18']); assert.match(p.card.notes.join(' '), /On 18, the farthest tee on the photo is about 358 yards out/); assert.equal(p.holes.reduce((a, h) => a + h.par, 0), 72);
  const c = own.find((x) => x.id === id); assert.deepEqual(missing(c), ['No green slopes or hills']); assert.equal(c.flight, ''); assert.ok(!p.hills && p.holes.every((h) => !h.green.grid && !h.green.about));
  const row = waiting(['Riverside Golf Course', 'San Antonio, TX', 29.379, -98.486, 'holes'], 0), other = waiting(['Riverside Golf Course', 'Victoria, TX', 28.817, -97.019, 'holes'], 1); assert.deepEqual(still([row, other], own), [other]);
  assert.ok(new Known(own, [row]).match({ name: row.name, city: row.city })?.open);
});
