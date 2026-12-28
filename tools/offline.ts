// After next build: writes public/sw.js, the service worker that keeps the whole app on the phone, with a list of every file it needs and a version made
// from what's in them. The list is read out of what Next just built, so nothing has to be added by hand. Courses aren't in it: they're saved one at a time.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname, pages = `${root}.next/server/app/`, built = `${root}.next/static/`, pub = `${root}public/`;
/** The address of every page the app has, and the file Next made for it. */
const PAGES = { './': 'index.html', 'help.html': 'help.html.html', 'privacy.html': 'privacy.html.html', 'terms.html': 'terms.html.html' };
/** Things in public/ a phone never needs with no signal: the tests, pictures only the first visit shows, PostHog's code, and addresses kept for old recordings. */
const SKIP = /^(sw\.js|count\.json|meta\.html|robots\.txt|sitemap\.xml|app\.css|vendor\/.*|fonts\/LICENSE.*|test-.*|shots\/.*|splash\/.*|icons\/share.*|brand\/.*\.css|courses\/(?!index\.).*|scenes\/.*|library\/.*)$/;

const list = (dir: string, under = ''): string[] => readdirSync(dir + under).sort().flatMap((f) => (statSync(dir + under + f).isDirectory() ? list(dir, `${under}${f}/`) : [under + f]));

/** Every script and style the pages ask for, and every one those ask for later on, like the 3D. */
function chunks(html: string[]) {
  const old = new Set((JSON.parse(readFileSync(`${root}.next/build-manifest.json`, 'utf8')).polyfillFiles as string[]).map((f) => f.replace('static/', ''))); // for browsers too old to run the app at all
  const found = new Set<string>(), look = (text: string) => { for (const [, f] of text.matchAll(/static\/((?:chunks|media|css)\/[\w~./-]+?\.(?:js|css|woff2|wasm))/g)) if (!found.has(f) && !old.has(f) && existsSync(built + f)) { found.add(f); if (/\.(js|css)$/.test(f)) look(readFileSync(built + f, 'utf8')); } };
  html.forEach(look); return [...found].sort();
}

const html = Object.values(PAGES).map((f) => readFileSync(pages + f, 'utf8')), src = readFileSync(new URL('./sw.src.js', import.meta.url), 'utf8');
const parts = chunks(html), files = list(pub).filter((f) => !SKIP.test(f));
const hash = createHash('sha256').update(src);
Object.keys(PAGES).forEach((name, i) => hash.update(name).update(html[i].replace(/([?&]|\\u0026)dpl=[\w-]+|\bdpl_\w+/g, ''))); // Vercel's number for the build isn't a change
for (const f of parts) hash.update(f).update(readFileSync(built + f));
for (const f of files) hash.update(f).update(readFileSync(pub + f));
const all = [...Object.keys(PAGES), ...parts.map((f) => `_next/static/${f}`), ...files], version = hash.digest('hex').slice(0, 10);
writeFileSync(`${pub}sw.js`, src.replace("'__VERSION__'", `'${version}'`).replace('__FILES__', JSON.stringify(all)));
console.log(`Offline copy ${version}: ${all.length} files, ${parts.length} of them built by Next`);
