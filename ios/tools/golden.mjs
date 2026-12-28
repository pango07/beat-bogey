// Writes BogeyCore/Tests/BogeyCoreTests/Golden/golden.json: what the web app's own code answers, for the Swift tests to match.
// Run it again after changing public/core/:  node ios/tools/golden.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { loadPack } from '../../public/core/pack.js';
import { pointAlong } from '../../public/core/geo.js';
import { greenDistances, hazardsForHole, hazardDistances } from '../../public/core/yardage.js';
import { slopeAt, puttLine } from '../../public/core/slope.js';
import { plays } from '../../public/core/clubs.js';
import { AutoHole } from '../../public/core/autohole.js';
import { match, tell } from '../../public/core/bogey.js';
import { handicap } from '../../public/core/handicap.js';
import { loadScene, sceneForHole } from '../../public/core/scene.js';

const root = new URL('../../', import.meta.url), read = (f) => JSON.parse(readFileSync(new URL('public/' + f, root)));
const r = (v) => (v == null ? null : Math.round(v * 1e6) / 1e6), index = read('courses/index.json');
let seed = 9; const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

const courses = ['oak-creek', 'ranch-laguna', 'costa-mesa-mesa-linda', 'monarch-beach', 'newport-beach-gc', 'black-gold'].map((id) => {
  const pack = loadPack(read(`courses/${id}.json`)), E = pack.elevation, scene = loadScene(read(`scenes/${index.find((c) => c.id === id).scene}.json`), read(`scenes/${index.find((c) => c.id === id).scene}-trees.json`).trees);
  const spots = pack.holes.flatMap((h) => {
    const hz = hazardsForHole(h, pack.features, pack.holes);
    return [0, 0.45, 0.8].map((k) => {
      const c = pointAlong(h.line, h.length * k), at = [c[0] + 9 * k, c[1] - 7 * k], wind = { speed: 12, from: 250 }, g = greenDistances(at, h.green), p = plays(at, h.green.center, (q) => E.heightAt(q), wind);
      return { hole: h.n, at, front: r(g.front), center: r(g.center), back: r(g.back), climb: r(p.climb), wind: r(p.wind), hazards: hazardDistances(at, h, hz).map((z) => [z.kind, z.where, r(z.reach), r(z.carry)]) };
    });
  });
  const greens = pack.holes.filter((h) => h.green.grid).map((h) => { const s = slopeAt(h.green.grid, h.green.center), p = puttLine(h.green.grid, h.green.poly[0], h.green.center); return { hole: h.n, percent: r(s.percent), downhill: s.downhill.map(r), length: r(p.length), climb: r(p.climb), cross: r(p.cross) }; });
  const auto = new AutoHole(pack.holes), walk = []; let t = 0, prev = null;
  for (const h of pack.holes) {
    const start = h.tees[0]?.c || h.line[0], step = (p) => walk.push([r(p[0]), r(p[1]), (t += 3), auto.update([r(p[0]), r(p[1])], t * 1000)]);
    if (prev) for (let k = 1; k <= 8; k++) step([prev[0] + ((start[0] - prev[0]) * k) / 8, prev[1] + ((start[1] - prev[1]) * k) / 8]);
    for (let s = 0; s <= h.length; s += 25) { const c = pointAlong(h.line, s), w = 14 * Math.sin(s / 40); step([c[0] + w, c[1] + w]); }
    prev = h.green.center;
  }
  const scenes = [1, 7].map((n) => { const H = sceneForHole(scene, pack, n); let sum = 0; for (const z of H.ground.z) sum += z; return { hole: n, nx: H.ground.nx, ny: H.ground.ny, mean: r(sum / H.ground.z.length), slab: H.slab.length, own: H.own.length, fairways: H.fairways.length, bunkers: H.bunkers.length, water: H.water.length }; });
  return { id, spots, greens, walk, scenes };
});

const pars = [4, 5, 3, 4, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 4, 5], rounds = [], ladder = [];
for (let i = 0; i < 26; i++) {
  const scores = {}, holes = i % 7 === 3 ? 9 : i % 11 === 5 ? 12 : 18; for (let h = 1; h <= holes; h++) scores[h] = pars[h - 1] + Math.floor(rand() * 4 + (rand() < 0.06 ? 5 : 0)) - (rand() < 0.2 ? 1 : 0);
  rounds.push({ id: `round-${i}`, course: 'x', at: 1.7e12 + i * 1e8, scores }); const h = handicap(rounds, () => pars), m = match(scores, pars); ladder.push({ value: h.value, need: h.need, up: m.up, played: m.played, tell: tell(m) });
}
writeFileSync(new URL('BogeyCore/Tests/BogeyCoreTests/Golden/golden.json', new URL('../', import.meta.url)), JSON.stringify({ courses, pars, rounds, ladder }));
