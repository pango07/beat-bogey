// The three numbers and the wind on Home, for a hole nobody has opened yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPack } from '../lib/core/pack.ts';
import { greenDistances, yards } from '../lib/core/yardage.ts';
import { bearing } from '../lib/core/wind.ts';
import { teeSpot } from '../lib/core/tees.ts';
import { ahead, onHole, showing, windOn } from '../lib/core/ahead.ts';
import { spot } from '../lib/testing/ride.ts';
const pack = loadPack(JSON.parse(readFileSync(new URL('../public/courses/oak-creek.json', import.meta.url), 'utf8'))), h = pack.holes[0];

test('from the tee until you’re on the hole, then from where you stand', () => {
  const T = greenDistances(teeSpot(h), h.green), a = ahead(h, null); assert.equal(a.you, false); assert.equal(a.center, yards(T.center)); assert.ok(a.front < a.center && a.center < a.back);
  const me = spot(h, h.length / 2, 10), b = ahead(h, me); assert.equal(b.you, true); assert.equal(b.center, yards(greenDistances(me, h.green).center)); assert.ok(b.center < a.center);
  assert.equal(ahead(h, [90000, 90000]).center, a.center, 'at home: the tee'); assert.equal(onHole(spot(h, h.length / 2, 200), h), false); assert.equal(onHole(h.green.center, h), true); assert.equal(ahead(h, h.green.center).on, true);
});
test('the hole that’s up, unless you’re standing on another', () => {
  const at = pack.holes[4], p = spot(at, 30); assert.equal(showing(pack.holes, 1, p), at.n); assert.equal(showing(pack.holes, at.n, p), at.n); assert.equal(showing(pack.holes, 3, null), 3); assert.equal(showing(pack.holes, 3, [90000, 90000]), 3);
  assert.equal(showing(pack.holes.map((h) => ({ ...h, unset: h.n === at.n })), 1, p) === at.n, false, 'a hole nobody has numbered');
});
test('a green the map only has a point for gets one number', () => { const a = ahead({ ...h, green: { ...h.green, about: true } }, null); assert.equal(a.front, null); assert.equal(a.back, null); assert.ok(a.center > 0); });
test('the wind is said the way the player faces', () => {
  const p = teeSpot(h), b = bearing(p, h.green.center), from = (d) => windOn(p, h, { speed: 10, from: (b + d + 360) % 360 });
  assert.equal(from(0).text, 'into you'); assert.equal(from(180).text, 'behind you'); assert.equal(from(270).text, 'left to right'); assert.equal(from(90).text, 'right to left'); assert.equal(windOn(p, h, { speed: 0.3, from: 0 }).text, 'calm');
  assert.ok([0, 360].includes(from(180).turn), 'from behind points at the green'); assert.equal(from(0).turn, 180); assert.equal(from(270).turn, 90);
});
