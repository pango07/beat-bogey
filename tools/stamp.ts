// Before a build: gives each course in public/courses/index.json its files' versions and download size, because courses are saved one at a time.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../public/', import.meta.url), index = new URL('courses/index.json', root);
const courses = JSON.parse(readFileSync(index, 'utf8')), seen: Record<string, { v: string; kb: number }> = {};
const look = (file: string) => (seen[file] ||= ((b) => ({ v: createHash('sha256').update(b).digest('hex').slice(0, 8), kb: Math.round(gzipSync(b).length / 1024) }))(readFileSync(new URL(file, root))));
for (const c of courses) {
  const files = [`courses/${c.id}.json`, `scenes/${c.scene}.json`, `scenes/${c.scene}-trees.json`].map(look);
  c.v = files.map((f) => f.v); c.kb = files.reduce((sum, f) => sum + f.kb, 0);
}
writeFileSync(index, '[\n' + courses.map((c) => JSON.stringify(c)).join(',\n') + '\n]\n');

// Next serves the styles under a name that changes with them. Recordings need them at addresses that stay (docs/TRACKING.md):
// all of the app's at app.css, the putting page's at putting.css, and for recordings from before Next, the other two on their own as well.
const styles = Object.fromEntries(['tokens', 'components', 'app', 'putting'].map((name) => [name, readFileSync(new URL(`../styles/${name}.css`, import.meta.url), 'utf8')]));
writeFileSync(new URL('app.css', root), styles.tokens + styles.components + styles.app); writeFileSync(new URL('putting.css', root), styles.tokens + styles.components + styles.putting);
for (const name of ['tokens', 'components']) writeFileSync(new URL(`brand/${name}.css`, root), styles[name]);
