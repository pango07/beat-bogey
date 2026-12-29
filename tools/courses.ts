// Gets course files from github.com/pango07/beat-bogey-courses and puts them in public/library, where the app looks for them.
//   npm run courses -- CA NV      the courses in those states. Canadian provinces work too, and NZ is New Zealand
//   npm run courses -- all        everything, about 1.1 GB to download and 3.3 GB on disk
//   npm run courses               says what you have
// The build runs it too, with the states in the COURSES setting ("CA,NV" or "all"). With none, the app has the courses in public/courses.
// COURSES_FROM points it at a copy somewhere else: a web address, or a folder.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archive } from './library/archive.ts';

// The exact version of the course files this version of the app goes with. Going back to an older app brings its courses back too.
const VERSION = '24d679a7fdc66af7085d54bfd672ed8409a970a7';
const FROM = process.env.COURSES_FROM || `https://raw.githubusercontent.com/pango07/beat-bogey-courses/${VERSION}`;
const dir = fileURLToPath(new URL('../public/library/', import.meta.url)), has = (f) => existsSync(dir + f), read = (f) => JSON.parse(readFileSync(dir + f, 'utf8')), state = (row) => archive(row[2]);
const lines = (list) => '[\n' + list.map((r) => JSON.stringify(r)).join(',\n') + '\n]', both = (d) => [...d.courses, ...(d.open || [])]; // open: the ones whose holes the player numbers
const save = (f, list, open = []) => writeFileSync(dir + f, '{"format":"golflibrary/1"' + (f === 'catalog.json' ? ',"base":""' : '') + ',"courses":' + lines(list) + (open.length ? ',"open":' + lines(open) : '') + '}\n');
const stop = (why) => { console.error(why); process.exit(1); };

async function get(name, maybe?) { // maybe: it's fine if it isn't there
  if (!/^https?:/.test(FROM)) { try { return readFileSync(join(resolve(FROM), name)); } catch { if (maybe) return null; stop(`There's no ${name} in ${FROM}.`); } }
  for (let i = 0; ; i++) {
    try { const r = await fetch(`${FROM}/${name}`); if (r.ok) return Buffer.from(await r.arrayBuffer()); if (r.status === 404) { if (maybe) return null; stop(`${FROM}/${name} isn't there.`); } throw new Error(`the server said ${r.status}`); }
    catch (e) { if (i === 3) stop(`Couldn't download ${name}: ${e.message}. Run it again to carry on.`); await new Promise((f) => setTimeout(f, 1000 * 2 ** i)); }
  }
}

mkdirSync(dir, { recursive: true });
if (!has('catalog.json')) save('catalog.json', []);
if (!has('waiting.json')) save('waiting.json', []);
const quiet = process.argv.includes('--quiet'), asked = process.argv.slice(2).filter((a) => a !== '--quiet'), want = (asked.length ? asked : (process.env.COURSES || '').split(/[\s,]+/)).filter(Boolean).map((s) => s.toUpperCase());

if (want.length) {
  const theirs = JSON.parse(String(await get('catalog.json'))), all = both(theirs), states = [...new Set(all.map(state))].sort(), pick = want.includes('ALL') ? states : [...new Set(want)], odd = pick.filter((s) => !states.includes(s));
  if (odd.length) stop(`No courses for ${odd.join(', ')}. Use the two-letter codes: ${states.join(' ')}`);
  const right = (row) => has(row[0] + '.json') && createHash('sha256').update(readFileSync(`${dir}${row[0]}.json`)).digest('hex').slice(0, 8) === row[9];
  for (const s of pick) {
    const rows = all.filter((r) => state(r) === s); if (rows.every(right)) { console.log(`${s}: ${rows.length} courses, already here`); continue; }
    const tmp = mkdtempSync(join(tmpdir(), 'bogey-'));
    try {
      // CA.tar.gz first, then CA-2.tar.gz and so on, which hold what was added or changed later, until every course is here
      for (let n = 1, need = rows.filter((r) => !right(r)); need.length; n++) {
        const name = n === 1 ? s : `${s}-${n}`, data = await get(`${name}.tar.gz`, n > 1); if (!data) stop(`${need[0][1]} in ${s} didn't arrive whole. Run it again.`);
        const at = join(tmp, String(n)); mkdirSync(at); writeFileSync(join(at, 'x.tar.gz'), data); const t = spawnSync('tar', ['-xzf', 'x.tar.gz'], { cwd: at }); if (t.status !== 0) stop(`Couldn't unpack ${name}: ${t.error?.message || t.stderr}`);
        need = need.filter((r) => {
          const f = join(at, r[0] + '.json'), data = existsSync(f) && readFileSync(f); if (!data || createHash('sha256').update(data).digest('hex').slice(0, 8) !== r[9]) return true;
          writeFileSync(`${dir}${r[0]}.part`, data); renameSync(`${dir}${r[0]}.part`, `${dir}${r[0]}.json`); return false;
        });
        rmSync(at, { recursive: true, force: true });
      }
      console.log(`${s}: ${rows.length} courses`);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  const here = (list = []) => list.filter((r) => has(r[0] + '.json')); save('catalog.json', here(theirs.courses), here(theirs.open));
  save('waiting.json', JSON.parse(String(await get('waiting.json'))).courses.filter((r) => pick.includes(archive(r[1])) || both(read('catalog.json')).some((c) => state(c) === archive(r[1]))));
}
if (!quiet || want.length) {
  const n = both(read('catalog.json')).length, own = readdirSync(new URL('../public/courses/', import.meta.url)).length - 1;
  console.log(`${n + own} courses in the app: ${own} that come with the code${n ? ` and ${n.toLocaleString('en-US')} from the library` : '. Add a state with: npm run courses -- CA'}`);
}
