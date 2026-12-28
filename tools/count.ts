// Turns on the counting in lib/ui/count.ts, for a build that was given IDs. Writes public/count.json, which git ignores.
// Only a real build gets them: npm run dev, the tests and Vercel's preview copies always get an empty file, so trying things out never lands in the numbers.
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
const E = process.env, pub = new URL('../public/', import.meta.url), lib = new URL('vendor/posthog.js', pub), from = new URL('../node_modules/posthog-js/dist/module.slim.no-external.js', import.meta.url);
const build = process.argv.includes('--build'), real = build && (!E.VERCEL_ENV || E.VERCEL_ENV === 'production'), odd = (name, want) => { console.warn(`${name} doesn't look right, so it's off. It should be ${want}.`); };
const token = (E.POSTHOG_TOKEN || '').trim(), host = (E.POSTHOG_HOST || '').trim().replace(/\/+$/, ''), pixel = (E.META_PIXEL_ID || '').trim(), ids: { posthog?: { token: string; host: string }; meta?: string; players?: boolean; replay?: boolean } = {};
if (real) {
  if (token) { if (!/^phc_\w+$/.test(token)) odd('POSTHOG_TOKEN', 'the project token that starts with phc_'); else if (!/^https:\/\/[\w.-]+$/.test(host)) odd('POSTHOG_HOST', 'like https://us.i.posthog.com'); else ids.posthog = { token, host }; }
  if (pixel) { if (/^\d{8,20}$/.test(pixel)) ids.meta = pixel; else odd('META_PIXEL_ID', 'the number Meta gave the pixel'); }
}
// The app's own count of who plays (server/players.ts), for the owner's growth page. A preview copy counts too, in its own test tables.
if (build && (E.DATABASE_URL || E.POSTGRES_URL) && E.BETTER_AUTH_SECRET && (ids.posthog || E.COUNT_PLAYERS === '1' || E.VERCEL_ENV === 'preview')) ids.players = true;
// Recording the first screens needs the database, which counts them so they stay within PostHog's free ones.
if (ids.posthog && (E.DATABASE_URL || E.POSTGRES_URL) && E.BETTER_AUTH_SECRET && E.REPLAYS_PER_DAY !== '0') ids.replay = true;
if (existsSync(from)) for (const [name, to] of [['module.slim.no-external', 'posthog'], ['recorder', 'recorder'], ...(E.VERCEL_ENV === 'production' ? [] : [['rrweb', 'player']])]) copyFileSync(new URL(`${name}.js`, from), new URL(`vendor/${to}.js`, pub)); // nothing loads them unless there's an ID, or on test-count.html, which plays recordings back
writeFileSync(new URL('count.json', pub), JSON.stringify(ids) + '\n');
if (ids.posthog && !existsSync(lib)) console.warn('posthog-js isn’t installed, so PostHog won’t run. Run npm install and build again.');
if (build) console.log(`Counting: PostHog ${ids.posthog ? 'on' : 'off'}, Meta Pixel ${ids.meta ? 'on' : 'off'}, players ${ids.players ? 'on' : 'off'}, recordings ${ids.replay ? 'on' : 'off'}${real ? '' : ' (this is a preview copy)'}`);
