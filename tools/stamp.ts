// Before a build: gives each course in public/courses/index.json its files' versions and download size, because courses are saved one at a time.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../public/', import.meta.url), index = new URL('courses/index.json', root);
const courses = JSON.parse(readFileSync(index, 'utf8')), seen: Record<string, { v: string; kb: number }> = {};
const look = (file: string) => (seen[file] ||= ((b) => ({ v: createHash('sha256').update(b).digest('hex').slice(0, 8), kb: Math.round(gzipSync(b).length / 1024) }))(readFileSync(new URL(file, root))));
for (const c of courses) {
  const files = [`courses/${c.id}.json`, `scenes/${c.scene}.json`, `scenes/${c.scene}-trees.json`].map(look);
  c.v = files.map((f) => f.v); c.kb = files.reduce((sum, f) => sum + f.kb, 0);
}
writeFileSync(index, '[\n' + courses.map((c) => JSON.stringify(c)).join(',\n') + '\n]\n');

// The app's styles live in styles/ and Next serves them under names of its own. Recordings from before that still ask for these addresses.
for (const [from, to] of [['app.css', 'app.css'], ['tokens.css', 'brand/tokens.css'], ['components.css', 'brand/components.css']]) copyFileSync(new URL(`../styles/${from}`, import.meta.url), new URL(to, root));
