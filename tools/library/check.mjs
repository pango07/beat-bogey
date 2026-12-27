// Runs the app's own code over finished builds: a scripted walk with GPS wobble must show the right hole all the way,
// every yardage must make sense, and every hole must cut out in 3D. check.mjs LIB WORKERS -> LIB.bad.json
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { loadPack } from '../../public/core/pack.js';
import { loadScene, sceneForHole } from '../../public/core/scene.js';
import { AutoHole } from '../../public/core/autohole.js';
import { pointAlong, pointInPolygon, dist } from '../../public/core/geo.js';
import { greenDistances, hazardsForHole, hazardDistances } from '../../public/core/yardage.js';
import { slopeAt } from '../../public/core/slope.js';
export function faults(pack, scene) {
  const bad = [], a = new AutoHole(pack.holes); let t = 0, prev = null, wrong = 0, n = 0;
  for (const h of pack.holes) {
    if (!pointInPolygon(h.green.center, h.green.poly)) bad.push(`middle of green ${h.n} is off it`);
    if (h.green.grid && !slopeAt(h.green.grid, h.green.center)) bad.push(`no slope on green ${h.n}`); // no grid is fine: the course says so in `lacks`
    const g = greenDistances(h.line[0], h.green); if (!h.green.about && !(g.front < g.center && g.center < g.back)) bad.push(`green ${h.n} front and back`);
    const hz = hazardsForHole(h, pack.features, pack.holes); for (const f of [0, .5]) for (const d of hazardDistances(pointAlong(h.line, h.length * f), h, hz)) if (!(d.reach <= d.carry) || !(d.carry < h.length * (1 - f) + 80)) bad.push(`hazard on ${h.n}`);
    const s = h.line[0]; if (prev) for (let k = 1; k <= 20; k++) a.update([prev[0] + (s[0] - prev[0]) * k / 20, prev[1] + (s[1] - prev[1]) * k / 20], t += 3000);
    for (let k = 0; k < 30; k++) a.update(s, t += 1000);
    let w0 = 0; for (let x = 0; x <= h.length; x += 4) { const c = pointAlong(h.line, x), w = 8 * Math.sin(x / 40); n++; if (a.update([c[0] + w, c[1] + w], t += 3000) !== h.n) { wrong++; w0++; } }
    if (w0 * 4 > h.length * .25) bad.push(`GPS shows the wrong hole on ${h.n}`); prev = h.green.center;
    if (scene) { const q = sceneForHole(scene, pack, h.n); if (!(q.slab?.length > 5) || q.ground.z.some(Number.isNaN)) bad.push(`3D of ${h.n}`); }
  }
  if (wrong / n > .03) bad.push(`GPS shows the wrong hole ${Math.round(100 * wrong / n)}% of the way`);
  return [...new Set(bad)];
}
const read = (f) => JSON.parse(readFileSync(f));
if (isMainThread && process.argv[1]?.endsWith('check.mjs')) {
  const [lib, k] = [process.argv[2].replace(/\/$/, ''), +process.argv[3] || 4], old = existsSync(lib + '.bad.json') ? read(lib + '.bad.json') : {}, when = existsSync(lib + '.bad.json') ? statSync(lib + '.bad.json').mtimeMs : 0, ids = readdirSync(lib).filter((f) => f.endsWith('-trees.json')).map((f) => f.slice(0, -11)).filter((i) => !(i in old) || statSync(`${lib}/${i}-trees.json`).mtimeMs > when), out = old; let left = k;
  for (let i = 0; i < k; i++) new Worker(new URL(import.meta.url), { workerData: { lib, ids: ids.filter((_, j) => j % k === i) } }).on('message', (m) => { out[m.id] = m.bad; }).on('exit', () => { if (--left) return; writeFileSync(lib + '.bad.json', JSON.stringify(out)); const f = Object.entries(out).filter(([, b]) => b.length); console.log(Object.keys(out).length, 'checked,', f.length, 'with faults'); for (const [i, b] of f.slice(0, 25)) console.log(' ', i, b.slice(0, 4).join('; ')); });
} else if (!isMainThread) for (const id of workerData.ids) { let bad; try { const f = `${workerData.lib}/${id}`, p = loadPack(read(f + '.json')); bad = faults(p, loadScene(read(f + '-ground.json'), read(f + '-trees.json').trees)); } catch (e) { bad = ['broke: ' + e.message]; } parentPort.postMessage({ id, bad }); }
