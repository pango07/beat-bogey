// Before a build: lists every text that's in the app's own code, in public/vendor/words.json. A recording (lib/ui/replay.ts) shows those and stars for the rest,
// so a course, a name or a number can't get in. Nothing loads the list unless a visit gets recorded.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { CLUBS } from '../lib/core/clubs.ts';
import { called } from '../lib/core/bogey.ts';
import { ALL as TEES } from '../lib/core/tees.ts';
const root = new URL('../', import.meta.url).pathname;

/** In the code, and still yours: what you made on a hole, your clubs, your tees, a word that's also somebody's first name, and two that say how you play. */
const YOURS = new Set([...CLUBS, ...TEES, 'Chip', 'Back tees', 'Level with Bogey', ...Array.from({ length: 12 }, (_, i) => called(i + 1, 4)), 'Me', 'You'].map((t) => t.toLowerCase()));

/** Every text in a piece of code, and every text between the tags of a page. One that gets something put into it is left out. Next brings this parser along, and if it ever stops, the build says so. */
const { parse } = createRequire(import.meta.url)('next/dist/compiled/babel/parser');
export function strings(code: string): string[] {
  const out: string[] = [], look = (n) => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(look);
    if (n.type === 'StringLiteral' || n.type === 'JSXText') out.push(n.value); if (n.type === 'TemplateLiteral') { if (n.quasis.length === 1) out.push(n.quasis[0].value.cooked); else for (const q of n.quasis) out.push(...inHtml(q.value.cooked)); }
    for (const k in n) if (k !== 'loc') look(n[k]);
  };
  look(parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'] }).program.body); return out;
}
/** Shapes and labels inside a piece of HTML that's written out as one string. */
const inHtml = (t: string) => [...t.matchAll(/ (?:d|aria-label)="([^"]+)"/g)].map((m) => m[1]);
export const neat = (t: string) => t.replace(/\s+/g, ' ').trim();
/** Our own words, and nothing that could be somebody's: no numbers, unless it's the shape of an icon. Two to four capitals is a club, like PW. */
export const fine = (t: string) => t.length > 1 && t.length < 600 && !YOURS.has(t.toLowerCase()) && (/^[MmLlHhVvCcSsQqTtAaZz\d\s.,-]+$/.test(t) && /^M/.test(t) ? /\d/.test(t) : /[a-z]/i.test(t) && !/\d/.test(t) && !/^[a-z]+([A-Z_-][a-z]*)*$/.test(t) && (!/^[A-Z]{2,4}$/.test(t) || t === 'OK') && !/[{}=;]|=>/.test(t));

export function words() {
  const found = new Set<string>(); // library.ts is skipped for its names of states and provinces
  for (const dir of ['lib/ui/', 'lib/core/', 'components/']) for (const f of readdirSync(root + dir).filter((x) => /\.tsx?$/.test(x) && x !== 'library.ts')) { const code = readFileSync(root + dir + f, 'utf8'), all = strings(code); for (const t of [...all, ...all.flatMap(inHtml)].map(neat)) if (fine(t)) found.add(t); }
  return [...found].sort();
}
if (import.meta.main) writeFileSync(`${root}public/vendor/words.json`, JSON.stringify(words()) + '\n');
