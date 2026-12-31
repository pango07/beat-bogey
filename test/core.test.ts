import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadPack } from '../lib/core/pack.ts';
import { project, dist, lineLength, pointAlong, YARD, pointInPolygon } from '../lib/core/geo.ts';
import { greenDistances, hazardsForHole, hazardDistances, playsLike, shotLine } from '../lib/core/yardage.ts';
import { slopeAt, puttLine } from '../lib/core/slope.ts';
import { AutoHole, asksFor, nearestHole } from '../lib/core/autohole.ts';
import { windOnShot, windAt, hourly, bearing, compassName } from '../lib/core/wind.ts';
import { View } from '../lib/ui/view.ts';

const packs = Object.fromEntries(readdirSync('public/courses').filter((f) => f !== 'index.json').map((f) => { const p = loadPack(JSON.parse(readFileSync('public/courses/' + f))); return [p.id, p]; }));
const vectors = JSON.parse(readFileSync('test/vectors.json')).cases;

test('front, center, back match WGS84 geodesics within half a yard', () => {
  let worst = 0;
  for (const v of vectors) {
    const p = packs[v.course], d = greenDistances(project(p.origin, v.lat, v.lon), p.holes[v.hole - 1].green);
    for (const k of ['front', 'center', 'back']) worst = Math.max(worst, Math.abs(d[k] - v[k]));
  }
  console.log(`${vectors.length} positions, worst error ${(worst / YARD).toFixed(3)} yd`);
  assert.ok(worst < 0.45);
});
test('slope matches an independent least squares fit', () => {
  for (const v of vectors) {
    const p = packs[v.course], g = p.holes[v.hole - 1].green, s = slopeAt(g.grid, g.center);
    assert.ok(Math.abs(s.percent - v.slopePct) < 0.02, `${v.course} ${v.hole}`);
    if (s.percent > 0.5) { const a = (Math.atan2(s.downhill[0], s.downhill[1]) * 180 / Math.PI + 360) % 360, e = Math.abs(a - v.downhillDeg); assert.ok(Math.min(e, 360 - e) < 0.6); }
  }
});
test('slope of a known tilted plane, and putt tilt sign', () => {
  const nx = 21, z = new Float32Array(nx * nx); // falls 3% to the east
  for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = 50 - 0.03 * i;
  const g = { x0: 0, y0: 0, nx, ny: nx, step: 1, z }, s = slopeAt(g, [10, 10]);
  assert.ok(Math.abs(s.percent - 3) < 0.01 && s.downhill[0] > 0.999);
  const north = puttLine(g, [10, 5], [10, 15]); // looking north, east is right
  assert.ok(north.cross > 2.9 && Math.abs(north.climb) < 0.01);
  const east = puttLine(g, [5, 10], [15, 10]);
  assert.ok(Math.abs(east.climb + 0.3) < 0.005 && Math.abs(east.cross) < 0.01);
});
test('every course has 9 or 18 sane holes', () => {
  for (const p of Object.values(packs)) assert.ok([9, 18].includes(p.holes.length) && p.holes.every((h, i) => h.n === i + 1), p.id);
  const bad = []; for (const p of Object.values(packs)) for (const h of p.holes) {
    const id = `${p.id} ${h.n}`; assert.ok(pointInPolygon(h.green.center, h.green.poly), id);
    const Y = Object.values(h.yards), L = lineLength(h.line) / YARD; // the map may only draw a forward tee
    if (L > Math.max(...Y) + 42 || L < Math.min(...Y) - 45) bad.push(`${id} ${L.toFixed(0)} card ${Y}`);
    assert.equal(!h.green.grid, !p.hills, `${id} slopes`); if (!p.hills) continue; // rebuilt after its survey, so it has none on any green
    let lo = Infinity, hi = -Infinity; for (const q of h.green.poly) { const z = h.green.grid.heightAt(q); lo = Math.min(lo, z); hi = Math.max(hi, z); }
    if (hi - lo > 4.6) bad.push(`${id} green relief ${hi - lo}`);
  }
  assert.deepEqual(bad, []);
});
test('hazards: reach never beyond carry, nothing behind you', () => {
  for (const p of Object.values(packs)) for (const h of p.holes) {
    const hz = hazardsForHole(h, p.features, p.holes);
    for (const f of [0, .3, .6, .9]) for (const d of hazardDistances(pointAlong(h.line, h.length * f), h, hz)) { assert.ok(d.reach <= d.carry); assert.ok(d.carry < h.length * (1 - f) + 80, `${p.id} ${h.n} ${f} ${d.kind} ${d.carry}`); }
  }
});
test('an island green ends the water in front of it', () => {
  const ring = (r, x, y) => Array.from({ length: 24 }, (_, i) => [x + r * Math.cos(i * Math.PI / 12), y + r * Math.sin(i * Math.PI / 12)]), me = [0, 0];
  const h = { n: 1, par: 3, line: [me, [0, 130]], length: 130, tees: [], green: { poly: ring(12, 0, 130), center: [0, 130] } }, features = { fairways: [], bunkers: [], greens: [], streams: [], water: [{ poly: [[-60, 70], [60, 70], [60, 180], [-60, 180]], name: null }] };
  const w = hazardDistances(me, h, hazardsForHole(h, features, [h])).find((d) => d.kind === 'water'); assert.ok(Math.abs(w.reach - 70) < 1, `${w.reach}`); assert.ok(Math.abs(w.carry - greenDistances(me, h.green).front) < 4, `${w.carry}`);
});
test('a creek drawn twice is one crossing', () => { const p = packs['ranch-laguna'], h = p.holes[7]; assert.equal(hazardDistances(h.line[0], h, hazardsForHole(h, p.features, p.holes)).filter((d) => d.where === 'across' && d.kind !== 'bunker').length, 1); });
test('uphill plays longer, downhill shorter', () => { assert.equal(playsLike(100, 10, 15).distance, 105); assert.equal(playsLike(100, 15, 10).distance, 95); });
test('auto hole follows a full walked round on every course', () => {
  const miss = [];
  for (const p of Object.values(packs)) {
    const a = new AutoHole(p.holes); let t = 0, wrong = 0, n = 0, prev = null;
    for (const h of p.holes) {
      const start = h.tees[0]?.c || h.line[0];
      if (prev) for (let k = 1; k <= 20; k++) a.update([prev[0] + (start[0] - prev[0]) * k / 20, prev[1] + (start[1] - prev[1]) * k / 20], t += 3000);
      for (let k = 0; k < 30; k++) a.update(start, t += 1000);
      for (let s = 0; s <= h.length; s += 4) { const c = pointAlong(h.line, s), w = 14 * Math.sin(s / 40); n++; if (a.update([c[0] + w, c[1] + w], t += 3000) !== h.n) wrong++; }
      if (a.n !== h.n && a.n !== (h.n % p.holes.length) + 1) miss.push(`${p.id} ${h.n} shows ${a.n}`); prev = h.green.center;
    }
    console.log(p.id, 'wrong hole on', wrong, 'of', n, 'fixes'); if (wrong / n >= 0.01) miss.push(`${p.id} ${wrong} of ${n}`);
  }
  assert.deepEqual(miss, []);
});
test('swipe override holds', () => { const p = packs['oak-creek'], a = new AutoHole(p.holes); a.update(p.holes[0].line[0], 0); a.choose(5); assert.equal(a.update(p.holes[4].line[0], 1000), 5); assert.equal(nearestHole(p.holes[8].line[0], p.holes), 9); });
test('looking at another hole from where you stand never counts as playing it', () => {
  const p = packs['oak-creek'], tee = (n) => p.holes[n - 1].line[0], stand = (a, at, from) => { const seen = []; for (let k = 0; k < 120; k++) { a.update(at, from + k * 1000); if (a.left) seen.push(a.left); } return seen; };
  for (const [here, look] of [[1, 18], [6, 5], [2, 1]]) { const a = new AutoHole(p.holes); a.update(tee(here), 0); a.choose(look); assert.deepEqual(stand(a, tee(here), 1000), [], `on ${here}, looked at ${look}`); assert.equal(a.n, here, 'and it comes back to your hole'); }
});
test('walking off a green asks for that hole once, also when you’d picked the hole yourself', () => {
  const p = packs['oak-creek'], h = p.holes[4], tee = p.holes[5].line[0];
  for (const picked of [false, true]) { const a = new AutoHole(p.holes); let t = 0; if (picked) a.choose(5); else a.update(h.line[0], t); a.update(h.green.center, (t += 6e4)); const left = []; for (let k = 0; k < 60; k++) { a.update(tee, (t += 1000)); if (a.left) left.push(a.left); } assert.deepEqual(left, [5]); assert.equal(a.n, 6); }
});
test('the score question is about the hole you left, on that hole or the next, and waits on any other', () => {
  assert.equal(asksFor(5, 6, 6), 5); assert.equal(asksFor(5, 6, 5), 5); assert.equal(asksFor(5, 6, 13), null); assert.equal(asksFor(null, 6, 6), null); assert.equal(asksFor(18, undefined, 18), 18, 'practice asks on the hole itself');
});
test('the end of a round’s green card is styled there only, not on a shot you’ve just recorded', () => {
  assert.ok(!/\.front \.done/.test(readFileSync(new URL('../styles/app.css', import.meta.url), 'utf8')));
});
test('wind: into, behind, across, and split by angle', () => {
  const up = [0, 0], n = [0, 150 * YARD], y = (m) => m / YARD, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`);
  near(y(windOnShot(up, n, { speed: 10, from: 0 }).adjust), 15);     // north wind, hitting north: into it, 1% per mph
  near(y(windOnShot(up, n, { speed: 10, from: 180 }).adjust), -7.5); // behind: half
  const w = windOnShot(up, n, { speed: 10, from: 270 }); near(w.adjust, 0); near(w.push, 10); // west wind pushes a northbound ball right
  near(windOnShot(up, n, { speed: 10, from: 90 }).push, -10);
  near(y(windOnShot(up, n, { speed: 10, from: 45 }).adjust), 15 * Math.SQRT1_2);
  assert.equal(windOnShot(up, n, null).adjust, 0); assert.equal(bearing([0, 0], [5, 0]), 90); assert.equal(compassName(359), 'north');
});
test('Weather Service forecast unpacks to hours, eases between them, crosses north, and runs out', () => {
  const T = Date.parse('2026-12-25T20:00:00+00:00') / 1000, v = (h, len, value) => ({ validTime: `2026-12-25T${h}:00:00+00:00/${len}`, value });
  const f = hourly({ windSpeed: { uom: 'wmoUnit:km_h-1', values: [v(20, 'PT2H', 16.09344), v(22, 'PT1H', 32.18688)] }, windDirection: { uom: 'wmoUnit:degree_(angle)', values: [v(20, 'PT1H', 200), v(21, 'PT1H', 350), v(22, 'P1DT2H', 10)] }, windGust: { uom: 'wmoUnit:km_h-1', values: [v(21, 'PT1H', 24.14016)] } });
  assert.deepEqual(f, { t0: T, s: [10, 10, 20], d: [200, 350, 10], g: [10, 15, 20] });
  const a = windAt(f, T + 5400); assert.equal(a.speed, 15); assert.equal(a.from % 360, 0); assert.equal(a.gust, 15); assert.equal(windAt(f, T).speed, 10);
  assert.equal(windAt(f, T + 7200), null); assert.equal(windAt(f, T - 1), null); assert.equal(windAt(null, 0), null);
  assert.throws(() => hourly({ windSpeed: { uom: 'wmoUnit:m_s-1', values: [] } }));
});
test('zoom keeps the spot under your finger, pans, and returns to the whole hole', () => {
  const v = new View({ getContext: () => ({}) }); v.w = 800; v.h = 600; v.bounds = [-500, -500, 500, 500];
  v.fit([[0, 0], [100, 300]], [100, 300], { t: 40, r: 40, b: 40, l: 40 }); const k = v.k, p0 = v.to([0, 0]);
  const w = v.from(300, 200); v.zoomAt(3, 300, 200); let s = v.to(w); assert.ok(Math.hypot(s[0] - 300, s[1] - 200) < 1e-6); assert.ok(Math.abs(v.k / k - 3) < 1e-9);
  v.pan(25, -10); s = v.to(w); assert.ok(Math.hypot(s[0] - 325, s[1] - 190) < 1e-6);
  v.zoomAt(100, 300, 200); assert.equal(v.k, v.maxK); v.zoomAt(1e-3, 0, 0); assert.equal(v.user, null); assert.deepEqual(v.to([0, 0]), p0);
});

test('what a shot plays like says where to, unless it is the middle of the green', () => {
  assert.equal(shotLine('', 193, 221), 'Plays 221');
  for (const what of ['Aim', 'Target', 'Pin']) { assert.equal(shotLine(what, 227, 243), `${what} 227, plays 243`); assert.equal(shotLine(what, 227, null), `${what} 227`); }
  assert.equal(shotLine('', 193, null), '');
  const app = readFileSync(new URL('../lib/ui/app.ts', import.meta.url), 'utf8');
  assert.equal(app.match(/text\('plays',/g)?.length, 1); // one place writes it
});
