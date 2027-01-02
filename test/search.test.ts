// What a search engine is told: the first screen, the putting page, help, privacy and terms can be listed, and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import config, { headers } from '../next.config.ts';
import { page as built } from './built.ts';
const root = new URL('../', import.meta.url).pathname, read = (f) => readFileSync(root + f, 'utf8'), SITE = 'https://www.beatbogey.com';
const rules = headers().filter((r) => r.headers.some((h) => h.key === 'X-Robots-Tag' && h.value === 'noindex'));
/** Reads the rules in next.config.ts the way Next does, for the few things they use. */
const hidden = (address) => { const u = new URL(address), fits = (c) => (c.type === 'host' ? u.host === c.value : u.searchParams.has(c.key)); return rules.some((r) => new RegExp(`^${r.source}$`).test(u.pathname) && (r.has || []).every(fits) && !(r.missing || []).some(fits)); };
const listed = [...read('public/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);

test('the public pages can be listed, at one address each', () => {
  assert.deepEqual(listed, ['/', '/putting', '/help', '/privacy', '/terms'].map((p) => SITE + p));
  for (const u of listed) { const page = built(new URL(u).pathname); assert.ok(!hidden(u), u); assert.ok(page.includes(`<link rel="canonical" href="${u}"/>`), u); assert.doesNotMatch(page, /name="robots"/); assert.match(page, /<meta name="description" content="[^"]{50,160}"\/>/); }
  assert.match(read('public/robots.txt'), new RegExp(`^Sitemap: ${SITE}/sitemap.xml$`, 'm')); assert.doesNotMatch(read('public/robots.txt'), /^Disallow: *\S/m);
  for (const p of ['/robots.txt', '/sitemap.xml', '/favicon.ico', '/icons/share-1200x630.png', '/shots/hole.webp', '/?utm_source=facebook&fbclid=x', '/putting?utm_source=meta&fbclid=x']) assert.ok(!hidden(SITE + p), p);
});

test('everything else stays out', () => {
  for (const f of readdirSync(root + 'public').filter((x) => /\.(html|js|json|css)$/.test(x))) assert.ok(hidden(`${SITE}/${f}`), f);
  for (const p of ['/api/me', '/api/party?code=K7RM2P', '/index.html', '/privacyx', '/xprivacy', '/carry', '/meta', '/email', '/api/request/stop?t=x', '/courses/oak-creek.json', '/library/catalog.json', '/_next/static/chunks/app.js', '/test-gps', '/test-live', '/test-putting', '/putting.html', '/puttingx', '/putting?friend=BGYK72KM', '/test-gps.html', '/?join=K7RM2P', '/?friend=BGYK72KM', '/.well-known/apple-app-site-association', '/?utm_source=x&join=', '/?invite=ABC', '/?reset=ABC', '/?phone=1', '/?phone']) assert.ok(hidden(SITE + p), p);
  for (const h of ['https://golf-gps-seven.vercel.app', 'https://golf-gps-abc.vercel.app', 'https://example.com']) for (const p of ['/', '/privacy', '/robots.txt']) assert.ok(hidden(h + p), h + p);
});

test('no address ends in .html, and the ones from before still get there', async () => {
  const [home, { source, destination, permanent }] = await config.redirects(), made = readdirSync(root + 'app', { recursive: true }).map(String), pages = /\((.*)\)/.exec(source)[1].split('|');
  assert.deepEqual(made.filter((f) => f.includes('.html')), []); assert.deepEqual(readdirSync(root + 'public', { recursive: true }).filter((f) => String(f).endsWith('.html')), []);
  assert.deepEqual(home, { source: '/index.html', destination: '/', permanent: true }); assert.equal(source.replace(/\(.*\)/, ''), '/:page.html'); assert.equal(destination, '/:page'); assert.ok(permanent); for (const p of pages) assert.ok(made.some((f) => new RegExp(`(^|/)${p}/(page\\.tsx|route\\.ts)$`).test(f)), p);
  for (const p of made.map((f) => /(?:^|\/)(test-\w+|help|privacy|terms|meta)\/(?:page\.tsx|route\.ts)$/.exec(f)?.[1]).filter(Boolean)) assert.ok(pages.includes(p), `${p}.html doesn’t go anywhere`);
});
