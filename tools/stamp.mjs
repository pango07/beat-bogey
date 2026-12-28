// Lists the app's own files in the service worker and gives it a version from their contents.
// Courses are saved one at a time instead, so the course list gets each one's versions and download size.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
const root = new URL('../public/', import.meta.url).pathname, files = [];
(function walk(d) { for (const f of readdirSync(root + d).sort()) { const p = d + f; if (statSync(root + p).isDirectory()) walk(p + '/'); else if (!['sw.js', 'count.json', 'meta.html', 'robots.txt', 'sitemap.xml', 'vendor/posthog.js', 'vendor/recorder.js', 'vendor/player.js'].includes(p) && !/^((fonts|vendor)\/LICENSE|test-(?!gps\.html|ride\.js|hits\.js)|shots\/|splash\/|icons\/share)/.test(p) && !/^(courses\/(?!index\.)|scenes\/|library\/)/.test(p)) files.push(p); } })('');
const list0 = JSON.parse(readFileSync(root + 'courses/index.json')), seen = {};
const look = (f) => (seen[f] ||= ((b) => ({ v: createHash('sha256').update(b).digest('hex').slice(0, 8), kb: Math.round(gzipSync(b).length / 1024) }))(readFileSync(root + f)));
for (const c of list0) { const x = [`courses/${c.id}.json`, `scenes/${c.scene}.json`, `scenes/${c.scene}-trees.json`].map(look); c.v = x.map((y) => y.v); c.kb = x.reduce((s, y) => s + y.kb, 0); }
writeFileSync(root + 'courses/index.json', '[\n' + list0.map((c) => JSON.stringify(c)).join(',\n') + '\n]\n');
const src = readFileSync(new URL('./sw.src.js', import.meta.url), 'utf8'), h = createHash('sha256').update(src);
for (const f of files) h.update(f).update(readFileSync(root + f));
const list = ['./', ...files.filter((f) => f !== 'index.html')], v = h.digest('hex').slice(0, 10);
writeFileSync(root + 'sw.js', src.replace("'__VERSION__'", `'${v}'`).replace('__FILES__', JSON.stringify(list)));
console.log(v, list.length, 'files');
