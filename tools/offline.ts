// Writes public/sw.js from lib/sw.ts, the service worker that keeps the whole app on the phone, with a list of every file it needs and a version made from what's in them.
// next.config.ts runs it in the middle of next build: the scripts are there by then, and Vercel hasn't packed up public/ yet. The list is read out of what Next just built, so nothing has to be added by hand. Courses aren't in it: they're saved one at a time.
import { createHash } from 'node:crypto';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname, pages = `${root}.next/server/app/`, built = `${root}.next/static/`, pub = `${root}public/`;
/** The address of every page the app has, and the folder with what Next knows about it. */
const PAGES = { './': '(app)/page', help: '(docs)/help/page', privacy: '(docs)/privacy/page', terms: '(docs)/terms/page', 'test-gps': '(app)/test-gps/page' };
/** Things in public/ a phone never needs with no signal: the tests, pictures only the first visit shows, PostHog's code, and addresses kept for old recordings. */
const SKIP = /^(sw\.js|count\.json|robots\.txt|sitemap\.xml|app\.css|vendor\/.*|fonts\/LICENSE.*|test-.*|shots\/.*|splash\/.*|icons\/share.*|brand\/.*\.css|courses\/(?!index\.).*|scenes\/.*|library\/.*)$/;

const list = (dir: string, under = ''): string[] => readdirSync(dir + under).sort().flatMap((f) => (statSync(dir + under + f).isDirectory() ? list(dir, `${under}${f}/`) : [under + f]));

/** Every script and style the pages ask for, and every one those ask for later on, like the 3D. */
function chunks() {
  const old = new Set((JSON.parse(readFileSync(`${root}.next/build-manifest.json`, 'utf8')).polyfillFiles as string[]).map((f) => f.replace('static/', ''))); // for browsers too old to run the app at all
  const found = new Set<string>(), look = (text: string) => { for (const [, f] of text.matchAll(/static\/([\w~./-]+?\.(?:js|css|woff2|wasm))/g)) if (!found.has(f) && !old.has(f) && existsSync(built + f)) { found.add(f); if (/\.(js|css)$/.test(f)) look(readFileSync(built + f, 'utf8')); } };
  for (const page of Object.values(PAGES)) {
    const needs: Record<string, any> = {}; runInNewContext(readFileSync(`${pages}${page}_client-reference-manifest.js`, 'utf8'), needs); // Next writes this list as a script
    look(readFileSync(`${pages}${page}/build-manifest.json`, 'utf8')); look(JSON.stringify(needs.__RSC_MANIFEST));
    if (!Object.keys(needs.__RSC_MANIFEST?.[`/${page}`]?.clientModules || {}).length) throw new Error(`Next's list for ${page} looks different now, so the offline copy would miss files.`);
  }
  // On Vercel, Next keeps its files in another folder than anywhere else. A phone that stores the app without them can't open it with no signal, so stop the build.
  if (!found.size) throw new Error('Next’s scripts aren’t where the offline copy looks for them.'); return [...found].sort();
}

/** `id` stands for the pages themselves, because Next makes those last. The same source gives the same id (next.config.ts). */
export function offline(id: string) {
  const src = stripTypeScriptTypes(readFileSync(new URL('../lib/sw.ts', import.meta.url), 'utf8')), parts = chunks(), files = list(pub).filter((f) => !SKIP.test(f));
  const hash = createHash('sha256').update(src).update(id);
  for (const f of parts) hash.update(f).update(readFileSync(built + f));
  for (const f of files) hash.update(f).update(readFileSync(pub + f));
  const all = [...Object.keys(PAGES), ...parts.map((f) => `_next/static/${f}`), ...files], version = hash.digest('hex').slice(0, 10);
  writeFileSync(`${pub}sw.js`, src.replace("'__VERSION__'", `'${version}'`).replace('__FILES__', JSON.stringify(all)));
  console.log(`Offline copy ${version}: ${all.length} files, ${parts.length} of them built by Next`);
}
