// Reads a golfscene/1 file: fine ground, the land around and trees, for drawing holes in 3D.
// Pictures only. Yardages never use this file. Format: docs/COURSE_FORMAT.md
import { Grid, unpackHeights } from './pack.ts';
export { unpackHeights };
import { dist, pointAlong, pointInPolygon } from './geo.ts';
import { strip } from './numbering.ts';

const MARGIN = 85; // metres of ground kept around a hole. tools/library/build.py uses the same number.
const LAND = 1000;  // metres of coarse land drawn past that

class Ground {
  declare nx: any; declare ny: any; declare step: any; declare x0: any; declare x1: any; declare y0: any; declare y1: any; declare z: any;
  constructor(g, z) { Object.assign(this, { x0: g.x0, y0: g.y0, nx: g.nx, ny: g.ny, step: g.step, z }); this.x1 = g.x0 + (g.nx - 1) * g.step; this.y1 = g.y0 + (g.ny - 1) * g.step; }
  has([x, y]) { return x >= this.x0 && x <= this.x1 && y >= this.y0 && y <= this.y1; }
  heightAt(p) { return Grid.prototype.heightAt.call(this, p); }
  /** The part of the grid that covers a box, sharing its cells' positions. */
  crop([x0, y0, x1, y1]) {
    const s = this.step, a = Math.max(0, Math.floor((x0 - this.x0) / s)), b = Math.max(0, Math.floor((y0 - this.y0) / s)), c = Math.min(this.nx - 1, Math.ceil((x1 - this.x0) / s)), d = Math.min(this.ny - 1, Math.ceil((y1 - this.y0) / s));
    const nx = c - a + 1, ny = d - b + 1, z = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) z.set(this.z.subarray((b + j) * this.nx + a, (b + j) * this.nx + a + nx), j * nx);
    return new Ground({ x0: this.x0 + a * s, y0: this.y0 + b * s, nx, ny, step: s }, z);
  }
}
/** An outline with a point at least every `most` metres, so its edge can follow the ground. */
const cut = (ring, most) => ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(dist(a, b) / most)); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
/** trees: [[x, y, height, crown radius]] in metres, from their own small file because the flat view draws them too. */
export function loadScene(json, trees) {
  if (json.format !== 'golfscene/1') throw new Error('not a golfscene/1 file');
  const slabs = json.edge ? Object.fromEntries(Object.entries(json.slabs).map(([k, list]) => [k, list.map((r) => r && cut(r, json.edge))])) : json.slabs;
  return { flight: json.flight, slabs, trees, ground: new Ground(json.ground, unpackHeights(json.ground)), around: new Ground(json.around, unpackHeights(json.around)) };
}
/** Fairways the line of play runs through for more than 25 m. */
export const ownFairways = (hole, fairways) => fairways.filter((f) => { let n = 0; for (let s = 0; s < hole.length; s += 8) n += +pointInPolygon(pointAlong(hole.line, s), f); return n * 8 > 25; });

/** Rounds off banks too steep for the grid, which otherwise draw as saw teeth. For the picture only. */
function soften(g) {
  const { nx, ny, z, step } = g; for (let pass = 0; pass < 3; pass++) { const a = z.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i, l = Math.min(a[k - 1], a[k + 1], a[k - nx], a[k + nx]), h = Math.max(a[k - 1], a[k + 1], a[k - nx], a[k + nx]); if (h - l > step * 0.7) z[k] = (a[k] * 2 + a[k - 1] + a[k + 1] + a[k - nx] + a[k + nx]) / 6; } }
  return g;
}

/** Everything the 3D views draw for one hole, in course metres. */
export function sceneForHole(scene, pack, n) {
  const hole = pack.holes[n - 1], F = pack.features, P = [...hole.line, ...hole.green.poly], xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const ground = soften(scene.ground.crop([Math.min(...xs) - MARGIN, Math.min(...ys) - MARGIN, Math.max(...xs) + MARGIN, Math.max(...ys) + MARGIN]));
  const near = (l) => l.filter((q) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of q) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return a < ground.x1 + 30 && c > ground.x0 - 30 && b < ground.y1 + 30 && d > ground.y0 - 30; });
  const own = ownFairways(hole, F.fairways), others = pack.holes.filter((h) => h.n !== n && !h.unset), spare = pack.open ? pack.open.greens.filter((g, i) => !pack.holes.some((h) => h.gi === i)).map((g) => g.poly) : [];
  return { n, hole, ground, all: scene.ground, around: scene.around.crop([ground.x0 - LAND, ground.y0 - LAND, ground.x1 + LAND, ground.y1 + LAND]), slab: (pack.open ? !hole.straight && scene.slabs[pack.id][hole.gi] : scene.slabs[pack.id][n - 1]) || cut(strip(hole.line), 4), trees: scene.trees.filter((t) => ground.has(t)), line: hole.line, green: hole.green, tees: hole.tees.map((t) => t.poly), own,
    fairways: near(F.fairways.filter((f) => !own.includes(f))), greens: near([...F.greens, ...spare, ...others.map((h) => h.green.poly)]), otherTees: near(pack.open ? pack.open.tees.map((t) => t.poly) : others.flatMap((h) => h.tees.map((t) => t.poly))), bunkers: near(F.bunkers), water: near(F.water.map((w) => w.poly)), allWater: F.water.map((w) => w.poly), scrub: near(F.scrub), paths: near(F.paths), streams: near(F.streams), range: near(F.range) };
}
/** Metres from a tree or any spot to the line of play. */
export function offLine(p, line) { let b = 1e9; for (let i = 1; i < line.length; i++) for (let s = 0; s <= 1; s += 0.1) b = Math.min(b, dist(p, [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * s, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * s])); return b; }
