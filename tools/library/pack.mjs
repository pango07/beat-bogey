// Turns public/library into what the courses repo holds: one archive a state, province or country, and the two lists. Needs GNU tar.
// pack.mjs OUT [LIBRARY]. README.md says where the files go.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archive } from './archive.mjs';
const out = resolve(process.argv[2]), lib = resolve(process.argv[3] || fileURLToPath(new URL('../../public/library', import.meta.url))), root = fileURLToPath(new URL('../../', import.meta.url)); mkdirSync(out, { recursive: true });
const by = {}; for (const r of JSON.parse(readFileSync(lib + '/catalog.json')).courses) (by[archive(r[2])] ||= []).push(r[0] + '.json');
for (const [s, files] of Object.entries(by).sort()) {
  writeFileSync(out + '/list', files.sort().join('\n') + '\n');
  // same files in, same archive out
  const t = spawnSync('tar', ['--owner=0', '--group=0', '--mtime=2026-01-01', '-czf', `${out}/${s}.tar.gz`, '-C', root, 'DATA-LICENSE.md', '-C', lib, '-T', out + '/list'], { env: { ...process.env, GZIP: '-n' }, encoding: 'utf8' }); if (t.status) throw new Error(t.stderr);
  console.log(s, files.length);
}
spawnSync('rm', [out + '/list']); for (const f of ['catalog.json', 'waiting.json']) copyFileSync(`${lib}/${f}`, `${out}/${f}`);
copyFileSync(root + 'DATA-LICENSE.md', out + '/DATA-LICENSE.md');
