import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { canStart, entry, isOpen, left, nextLeft, number, numbersOk, openPack, parFor, picks, strip } from '../public/core/numbering.js';
import { loadPack, missing } from '../public/core/pack.js';
import { expand, rows, find } from '../public/core/library.js';
import { AutoHole } from '../public/core/autohole.js';
import { dist, pointInPolygon } from '../public/core/geo.js';
import { greenDistances } from '../public/core/yardage.js';
import { loadScene } from '../public/core/scene.js';
import { clean } from '../public/core/rounds.js';
import { faultsOpen } from '../tools/library/check.mjs';

const square = ([x, y], r = 9) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], flat = { x0: -50, y0: -50, nx: 2, ny: 2, step: 2000, base: 0, unit: 1, z: Buffer.from(new Int16Array(4).buffer).toString('base64') };
/** Nine greens in a row, 200 m apart. The first has a line and tees, and the second a number too. */
const made = () => ({ format: 'golfopen/1', id: 'sample', name: 'Sample', city: 'Reno, NV', size: 9, origin: { lat: 39.5, lon: -119.8, mPerDegLat: 111030, mPerDegLon: 86000 }, card: { from: 'player' }, flight: {}, attribution: [], elevation: flat,
  features: { fairways: [], bunkers: [], greens: [], range: [], scrub: [], water: [], streams: [], paths: [], trees: [] }, tees: [{ poly: square([200, 0], 3), c: [200, 0] }, { poly: square([210, 0], 3), c: [210, 0] }, { poly: square([800, 0], 3), c: [800, 0] }],
  greens: Array.from({ length: 9 }, (_, i) => ({ poly: square([i * 200, 350]), center: [i * 200, 350], ...(i < 2 && { line: [[i * 200, 0], [i * 200 + 10, 200], [i * 200, 350]], tees: [{ poly: square([i * 200, 0], 3), c: [i * 200, 0] }] }), ...(i === 1 && { n: 4, par: 4, si: 3 }) })) });

test('a course nobody numbered: nothing to measure until you pick, except what the map numbers', () => {
  const p = openPack(made()); assert.equal(p.holes.length, 9); assert.deepEqual(left(p), [1, 2, 3, 5, 6, 7, 8, 9]); assert.equal(p.holes[3].par, 4); assert.equal('parGuess' in p.holes[3], false); assert.equal(p.holes[3].si, 3);
  for (const h of p.holes.filter((x) => x.unset)) assert.ok(dist(h.green.center, [0, 0]) > 1e5); assert.equal(nextLeft(p, 3), 5); assert.equal(nextLeft(p, 9), 1);
  assert.equal(new AutoHole(p.holes).update([600, 100], 0), 4); // the only hole it knows, however far
});
test('picking a green: its line comes along, or your tee does, and it survives a rebuilt file', () => {
  const p = openPack(made()), mine = { 1: entry(p, 0), 2: entry(p, 2, [205, 0]) }, same = p.holes; number(p, mine); assert.equal(p.holes, same);
  assert.equal(mine[1].length, 2); assert.equal(mine[2].length, 4); assert.equal(p.holes[0].lineSource, 'OpenStreetMap'); assert.equal(p.holes[0].yards.Map, 383); assert.equal(p.holes[0].parGuess, 4);
  const h = p.holes[1]; assert.equal(h.straight, true); assert.equal(h.tees.length, 2); assert.ok(dist(h.line[0], [205, 0]) < .2 && dist(h.line[1], [400, 350]) < .01); const g = greenDistances(h.line[0], h.green); assert.ok(g.front < g.center && g.center < g.back);
  const again = made(); again.greens.reverse(); again.origin = { ...again.origin, lat: 39.5 + 50 / 111030 }; for (const q of again.greens) { q.center = [q.center[0], q.center[1] - 50]; q.poly = q.poly.map(([x, y]) => [x, y - 50]); if (q.line) q.line = q.line.map(([x, y]) => [x, y - 50]); }
  const r = openPack(again, mine); assert.deepEqual(left(r), [3, 5, 6, 7, 8, 9]); assert.equal(r.holes[0].gi, 8); assert.equal(r.holes[1].gi, 6);
});
test('taking a number back, sharing a green, and numbers that can’t be right', () => {
  const p = openPack(made(), { 4: 0, 1: entry(openPack(made()), 0) }); assert.equal(p.holes[3].unset, true); assert.deepEqual(picks(p.open, {})[4], { g: 1, tee: null, map: true });
  number(p, { 1: entry(p, 0), 2: entry(p, 0) }); assert.equal(p.holes[1].gi, 0); assert.equal(left(p).length, 6);
  number(p, { 1: [39.6, -119.8], 2: entry(p, 3), 12: entry(p, 0) }); assert.deepEqual(left(p), [1, 2, 3, 5, 6, 7, 8, 9]); // a green that's gone, one with no line and no tee, and a hole that isn't there
  assert.ok(canStart([0, 0], p.open.greens[0])); assert.ok(!canStart([0, 340], p.open.greens[0])); assert.ok(!canStart([0, -900], p.open.greens[0]));
  assert.deepEqual([140, 235, 236, 465, 500].map(parFor), [3, 3, 4, 4, 5]);
  assert.deepEqual(numbersOk({ sample: { 1: [39.5, -119.8], 2: 0, 3: [1], 40: [1, 2], 5: ['x', 2], 6: [200, 1] }, 'bad id!': { 1: [1, 2] }, empty: {} }), { sample: { 1: [39.5, -119.8], 2: 0 } }); assert.deepEqual(numbersOk(null), {});
});
test('the piece of ground for a hole the player drew holds the whole hole', () => {
  const s = strip([[0, 0], [0, 300]]); assert.ok([[0, 1], [0, 299], [50, 150], [0, -50], [0, 350]].every((p) => pointInPolygon(p, s))); assert.ok(!pointInPolygon([70, 150], s));
});
test('the list says it before you play, and versions of the app from before this never see these courses', () => {
  const c = expand(['x', 'Sample Creek', 'Reno, NV', 39, -119, '444444444', 0, '2021', 50, 'abc', '', 'h n']); assert.equal(c.open, true); assert.deepEqual(missing(c), ['You number the holes, by tapping each green once', 'No green slopes or hills']);
  assert.ok(!expand(['x', 'X', 'Reno, NV', 39, -119, '444', 0, '', 50, 'abc', '', 'h p3']).open); assert.throws(() => loadPack(made()), /golfpack/); assert.throws(() => openPack({ ...made(), size: 18 }));
  assert.deepEqual(rows({ courses: [1], open: [2] }), [1, 2]); assert.deepEqual(rows({ courses: [1] }), [1]); assert.equal(find([c], 'sample').length, 1);
  assert.ok(clean({ id: 'a-round-of-nine', course: 'x', day: '2026-12-27', at: 1.79e12, edited: 1.79e12, scores: { 3: 4 }, pars: [3, 4, 5, 4, 4, 4, 3, 4, 5] }, [c], 1.79e12).pars);
});
const dir = new URL('../public/library/', import.meta.url), cat = JSON.parse(readFileSync(new URL('catalog.json', dir))), open = cat.open || [];
test('every course to number has its file, with the gaps its row says, and every green in it can be picked', { skip: !open.length }, () => {
  const ids = new Set(cat.courses.map((r) => r[0])), step = Math.max(1, Math.floor(open.length / 30));
  for (const [i, r] of open.entries()) {
    assert.ok(!ids.has(r[0]) && existsSync(new URL(r[0] + '.json', dir)) && /(^| )n$/.test(r[11]) && [9, 18].includes(r[5].length), r[0]); if (i % step) continue;
    const b = readFileSync(new URL(r[0] + '.json', dir)), f = JSON.parse(b), k = f.course; assert.equal(createHash('sha256').update(b).digest('hex').slice(0, 8), r[9], r[0]); assert.ok(isOpen(k) && k.size === r[5].length, r[0]);
    const s = k.greens.filter((g) => !g.grid).length, rough = !!k.elevation.rough; assert.equal(r[11], [rough && 'h', !rough && s && `s${s}`, 'n'].filter(Boolean).join(' '), r[0]); assert.deepEqual(faultsOpen(k, loadScene(f.ground, f.trees.trees)), [], r[0]);
  }
});
