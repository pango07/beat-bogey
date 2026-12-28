// Courses unnumbered.py picked up that turn out to have every number on the map after all, each used once. The first pass left them out for a
// line it couldn't place, like a second set of numbers or a hole outside the outline. They become ordinary courses, when they pass the same checks.
// settled.ts LIBRARY, after combine.py --open. Shapes, ids and yards stay as they are.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { loadPack } from '../../lib/core/pack.ts';
import { left, openPack } from '../../lib/core/numbering.ts';
import { loadScene } from '../../lib/core/scene.ts';
import { dist } from '../../lib/core/geo.ts';
import { faults } from './check.ts';
const L = process.argv[2].replace(/\/?$/, '/'), cat = JSON.parse(readFileSync(L + 'catalog.json', 'utf8')), RANGE = { 3: [45, 290], 4: [190, 560], 5: [370, 760] }, stay = [], moved = [];
for (const row of cat.open || []) {
  const f = JSON.parse(readFileSync(`${L}${row[0]}.json`, 'utf8')), c = f.course, p = openPack(c); if (left(p).length) { stay.push(row); continue; }
  const walks = p.holes.slice(1).map((h, i) => dist(h.line[0], p.holes[i].green.center)).sort((a, b) => a - b), off = p.holes.filter((h) => !(h.yards.Map >= RANGE[h.par][0] && h.yards.Map <= RANGE[h.par][1])).length;
  const { size, greens, tees, format, card, ...rest } = c, holes = p.holes.map((h) => { const { n, par, si, line, tees: t = [], ...green } = greens[h.gi]; return { n: h.n, par: h.par, ...(si && { si }), yards: h.yards, line, lineSource: 'OpenStreetMap', tees: t.map((x) => ({ colors: [], ...x })), green, ...(h.parGuess && { parGuess: true }) }; });
  const course = { format: 'golfpack/1', ...rest, card: { ...card, from: 'map' }, features: { ...c.features, greens: [...c.features.greens, ...greens.filter((g, i) => !p.holes.some((h) => h.gi === i)).map((g) => g.poly)] }, holes }, ground = { ...f.ground, slabs: { [c.id]: p.holes.map((h) => f.ground.slabs[c.id][h.gi]) } };
  const why = walks[walks.length >> 1] > 220 || walks.filter((w) => w > 700).length > 2 ? ['the walk between holes'] : off > 2 ? [`${off} lengths don't fit the par`] : faults(loadPack(course), loadScene(ground, f.trees.trees));
  if (why.length) { console.log('  still to number:', row[1], why.slice(0, 3).join('; ')); stay.push(row); continue; }
  const guess = holes.filter((h) => h.parGuess).length, flat = holes.filter((h) => !h.green.grid).length, b = Buffer.from(JSON.stringify({ course, ground, trees: f.trees })), r = [...row]; r[5] = holes.map((h) => h.par).join(''); r[6] = holes.reduce((t, h) => t + h.yards.Map, 0); r[8] = Math.round(gzipSync(b, { level: 6 }).length / 1024); r[9] = createHash('sha256').update(b).digest('hex').slice(0, 8);
  r[11] = [c.elevation.rough ? 'h' : flat && `s${flat}`, guess && `p${guess}`].filter(Boolean).join(' '); if (!r[11]) r.pop(); writeFileSync(`${L}${row[0]}.json`, b); moved.push(r);
}
const list = (R) => '[\n' + R.map((r) => JSON.stringify(r)).join(',\n') + '\n]', by = (a, b) => (a[0] < b[0] ? -1 : 1);
writeFileSync(L + 'catalog.json', `{"format":"golflibrary/1","base":"","courses":${list([...cat.courses, ...moved].sort(by))}${stay.length ? `,"open":${list(stay)}` : ''}}\n`);
console.log(moved.length, 'fully numbered,', stay.length, 'to number'); for (const r of moved) console.log(' ', r[1], r[2], r[5], r[6], r[11] || '');
