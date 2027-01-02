import type { NextConfig } from 'next';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { offline } from './tools/offline.ts';

type Header = Awaited<ReturnType<NonNullable<NextConfig['headers']>>>[number];
const NOINDEX = [{ key: 'X-Robots-Tag', value: 'noindex' }];
const ANYONE = [{ key: 'Access-Control-Allow-Origin', value: '*' }]; // so a recording of the first screen can be played back with its fonts and pictures: docs/TRACKING.md
/** Links that belong to one person. */
const PRIVATE = ['join', 'friend', 'invite', 'reset', 'phone'];

/** The TestFlight link, and what's in the testers' build, for lib/core/beta.ts. Vercel's private copies show the invite without one, so it can be tried before it's real. */
const BETA = { BETA_LINK: (process.env.TESTFLIGHT_LINK || '').trim(), BETA_HAS: (process.env.TESTFLIGHT_HAS || '').trim(), BETA_TEST: process.env.VERCEL_ENV === 'preview' || process.env.TRY_BETA === '1' ? '1' : '' };

/** Exported for test/search.test.ts. */
export const headers = (): Header[] => [
  { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  { source: '/(fonts|brand|icons|shots|_next/static)/(.*)', headers: ANYONE },
  { source: '/app.css', headers: ANYONE },
  // Search engines get five pages at one address, and nothing else: docs/DEPLOY.md
  { source: '/(.*)', missing: [{ type: 'host', value: 'www.beatbogey.com' }], headers: NOINDEX },
  { source: '/((?!$|(?:help|privacy|terms)(?:\\.html)?$|putting$|robots\\.txt$|sitemap\\.xml$|favicon\\.ico$|(?:brand|icons|shots)/).*)', headers: NOINDEX },
  ...PRIVATE.map((key): Header => ({ source: '/(.*)', has: [{ type: 'query', key }], headers: NOINDEX })),
  { source: '/(.*)', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
];

/** The same source gives the same build, name and all, so phones are only told about a new version when there is one. */
function sourceHash() {
  const hash = createHash('sha256'), root = `${import.meta.dirname}/`;
  const add = (path: string) => { if (statSync(root + path).isDirectory()) for (const f of readdirSync(root + path).sort()) add(`${path}/${f}`); else hash.update(path).update(readFileSync(root + path)); };
  hash.update(JSON.stringify(BETA)); for (const path of ['app', 'components', 'lib', 'styles', 'package-lock.json', 'next.config.ts']) add(path);
  return hash.digest('hex').slice(0, 16);
}

const config: NextConfig = {
  env: BETA,
  generateBuildId: sourceHash,
  compiler: { runAfterProductionCompile: async () => offline(sourceHash()) },
  headers: async () => headers(),
  // The addresses from before Next. Anything after a ? goes along, and browsers keep what's after a #.
  redirects: async () => [{ source: '/index.html', destination: '/', permanent: true }, { source: '/:page(help|privacy|terms|meta|test-gps|test-count|test-phone|test-friends|test-frames|test-live|test-putting).html', destination: '/:page', permanent: true }],
  supportsImmutableAssets: true, // the same addresses here as on Vercel, so what's tested here is what goes out
  poweredByHeader: false,
  devIndicators: false,
};
export default config;
