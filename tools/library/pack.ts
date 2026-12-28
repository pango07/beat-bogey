// Packs public/library into what the courses repo holds: archives by state, province or country, and the two lists. Needs GNU tar.
// pack.ts OUT [LIBRARY]     OUT is the courses repo. Courses its catalog already has, unchanged, stay in the archive they're in.
// New and changed ones go in the next one, CA-2.tar.gz after CA.tar.gz, so a small update stays small. README.md says where the files go.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archive } from './archive.ts';
const out = resolve(process.argv[2]), lib = resolve(process.argv[3] || fileURLToPath(new URL('../../public/library', import.meta.url))), root = fileURLToPath(new URL('../../', import.meta.url)); mkdirSync(out, { recursive: true });
const rows = (f) => { const d = JSON.parse(readFileSync(f, 'utf8')); return [...d.courses, ...(d.open || [])]; }, old = existsSync(out + '/catalog.json') ? new Map(rows(out + '/catalog.json').map((r) => [r[0], r[9]])) : new Map();
const by = {}; for (const r of rows(lib + '/catalog.json')) if (old.get(r[0]) !== r[9]) (by[archive(r[2])] ||= []).push(r[0] + '.json');
for (const [s, files] of Object.entries(by).sort()) {
  let n = 1; while (existsSync(`${out}/${s}${n > 1 ? `-${n}` : ''}.tar.gz`)) n++; const name = n > 1 ? `${s}-${n}` : s;
  writeFileSync(out + '/list', files.sort().join('\n') + '\n');
  // same files in, same archive out
  const t = spawnSync('tar', ['--owner=0', '--group=0', '--mtime=2026-01-01', '-czf', `${out}/${name}.tar.gz`, '-C', root, 'DATA-LICENSE.md', '-C', lib, '-T', out + '/list'], { env: { ...process.env, GZIP: '-n' }, encoding: 'utf8' }); if (t.status) throw new Error(t.stderr);
  console.log(name, files.length); spawnSync('rm', [out + '/list']);
}
for (const f of ['catalog.json', 'waiting.json']) copyFileSync(`${lib}/${f}`, `${out}/${f}`);
copyFileSync(root + 'DATA-LICENSE.md', out + '/DATA-LICENSE.md');
