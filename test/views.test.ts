import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { loadPack } from '../lib/core/pack.ts'; import { loadScene, sceneForHole } from '../lib/core/scene.ts'; import { YARD, dist, distToPolygon, pointInPolygon, pointAlong } from '../lib/core/geo.ts';
import { bag, clubFor, reach, plays, judge, ringSize, bests, metal, lastRound, match } from '../lib/core/clubs.ts';
const read = (p) => JSON.parse(readFileSync(new URL('../public/' + p, import.meta.url))), packs = readdirSync(new URL('../public/courses', import.meta.url)).filter((f) => f !== 'index.json').map((f) => loadPack(read('courses/' + f)));
const box = (q) => [Math.min(...q.map((v) => v[0])), Math.min(...q.map((v) => v[1])), Math.max(...q.map((v) => v[0])), Math.max(...q.map((v) => v[1]))], inBox = (t, b) => t[0] >= b[0] && t[0] <= b[2] && t[1] >= b[1] && t[1] <= b[3];
const scenes = {}; const sceneOf = (p) => (scenes[p.scene] ||= loadScene(read(`scenes/${p.scene}.json`), read(`scenes/${p.scene}-trees.json`).trees));

test('every hole has 3D ground that agrees with the yardage heights', () => {
  let worst = 0; const bad = []; for (const p of packs) for (const h of p.holes) {
    const H = sceneForHole(sceneOf(p), p, h.n), id = `${p.id} ${h.n}`; if (!H.ground.has(h.line[0]) || !H.ground.has(h.green.center)) bad.push(id + ' off the ground'); if (!pointInPolygon(h.line[0], H.slab) || !h.green.poly.every((q) => pointInPolygon(q, H.slab))) bad.push(id + ' slab');
    for (let s = 0; s <= h.length; s += 10) { const q = pointAlong(h.line, s); if (H.water.some((w) => pointInPolygon(q, w))) continue; const e = Math.abs(H.ground.heightAt(q) - p.elevation.heightAt(q)); worst = Math.max(worst, e); if (e >= 2.5) bad.push(`${id} at ${s} m differs ${e.toFixed(1)}`); }
    if (!p.hills) continue;
    const g = Math.abs(H.ground.heightAt(h.green.center) - h.green.grid.heightAt(h.green.center)); if (g >= 0.35) bad.push(`${id} green height ${g.toFixed(2)}`);
  }
  console.log('3D ground vs yardage heights on the line of play, worst', worst.toFixed(2), 'm'); assert.deepEqual(bad, []);
});
test('no tree stands in a fairway, green, tee, bunker or pond, or on the line off the tee', () => {
  let n = 0; for (const p of packs) { const S = sceneOf(p), F = p.features, L = [['green', p.holes.map((h) => h.green.poly)], ['tee', p.holes.flatMap((h) => h.tees.map((x) => x.poly))], ['fairway', F.fairways], ['bunker', F.bunkers]].flatMap(([k, l]) => l.map((q) => [k, q, box(q)])), off = p.holes.flatMap((h) => Array.from({ length: 16 }, (_, i) => [h.n, pointAlong(h.line, i * 4)])); for (const t of S.trees) {
    n++; for (const [k, q, b] of L) if (inBox(t, b) && pointInPolygon(t, q)) assert.fail(`${p.id} tree in a ${k} at ${t}`);
    for (const [h, q] of off) if (dist(t, q) <= 5) assert.fail(`${p.id} ${h} tree on the tee line`);
  } } console.log(n, 'trees checked');
});
test('ponds are level', () => { const bad = []; for (const p of packs) { const S = sceneOf(p); for (const w of p.features.water) { let lo = 1e9, hi = -1e9, g = S.ground, b = box(w.poly), at = (v, o, n) => Math.max(0, Math.min(n, Math.round((v - o) / g.step))); for (let j = at(b[1], g.y0, g.ny); j < at(b[3], g.y0, g.ny - 1) + 1; j++) for (let i = at(b[0], g.x0, g.nx); i < at(b[2], g.x0, g.nx - 1) + 1; i++) { const q = [g.x0 + i * g.step, g.y0 + j * g.step]; if (pointInPolygon(q, w.poly) && !packs.some((c) => c.scene === p.scene && c.holes.some((h) => dist(q, h.green.center) < 45 && distToPolygon(q, h.green.poly) < 5 || h.tees.some((t) => dist(q, t.c) < 25 && distToPolygon(q, t.poly) < 3)))) { const z = g.z[j * g.nx + i]; lo = Math.min(lo, z); hi = Math.max(hi, z); } } if (hi - lo >= 0.06) bad.push(`${p.id} pond ${p.features.water.indexOf(w)} ${(hi - lo).toFixed(2)}`); } } assert.deepEqual(bad, []); });
test('clubs: only what you entered, closest to what it plays', () => {
  assert.equal(clubFor(bag({}), 150), null); const b = bag({ '7 iron': 155, Driver: 240, '9 iron': 130, '8 iron': 0 }); assert.deepEqual(b.map((c) => c.name), ['Driver', '7 iron', '9 iron']);
  assert.equal(clubFor(b, 150).name, '7 iron'); assert.equal(clubFor(b, 260), null); assert.equal(clubFor(b, 40), null);
});
test('where a club lands undoes what the shot plays like', () => {
  const p = packs[0], z = (q) => p.elevation.heightAt(q); for (const wind of [null, { speed: 12, from: 40 }]) for (const yd of [90, 155, 240]) for (let a = 0; a < 6.2; a += 0.7) {
    const u = [Math.cos(a), Math.sin(a)], from = p.holes[4].line[0], r = reach(from, u, yd, z, wind); assert.ok(Math.abs(plays(from, [from[0] + u[0] * r, from[1] + u[1] * r], z, wind).total / YARD - yd) < 1, `${yd} ${a}`);
  }
});
test('called shots: long, short, left, right', () => {
  const c = { from: [0, 0], to: [0, 150] }; let j = judge(c, [4, 156]); assert.ok(Math.abs(j.long - 6) < 1e-9 && Math.abs(j.right - 4) < 1e-9 && j.inRing); j = judge(c, [-12, 140]); assert.ok(j.long < 0 && j.right < 0 && !j.inRing); assert.equal(ringSize(20), 5); assert.equal(ringSize(400), 16);
});
test('scores: bests, medals and the match', () => {
  const R = [{ course: 'a', day: '1', at: 1, scores: { 1: 5, 2: 3, 3: 4 } }, { course: 'b', day: '2', at: 2, scores: { 1: 2 } }, { course: 'a', day: '3', at: 3, scores: { 1: 4, 2: 4 } }];
  assert.deepEqual(bests(R, 'a').slice(0, 4), [4, 3, 4, null]); assert.equal(metal(3, 4), 'gold'); assert.equal(metal(4, 4), 'silver'); assert.equal(metal(5, 4), 'bronze'); assert.equal(metal(7, 4), 'played'); assert.equal(metal(null, 4), '');
  const last = lastRound(R, 'a', '3'); assert.equal(last.day, '1'); const m = match(R[2].scores, last); assert.equal(m.up, 0); assert.equal(m.played, 2); assert.deepEqual(m.holes.slice(0, 3), [1, -1, null]); assert.equal(lastRound(R, 'b', '2'), null);
});
