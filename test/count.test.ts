// What leaves the device when counting is on, and when nothing may.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { page as built } from './built.ts';
const root = new URL('../', import.meta.url).pathname; let nth = 0;
/** count.ts on a pretend browser. */
async function browser(url = 'https://www.beatbogey.com/', { nav = {}, kept = {}, app = false, referrer = '', cookie = '' } = {}) {
  const u = new URL(url), store = Object.assign(Object.create({ getItem(k) { return this[k] ?? null; }, setItem(k, v) { this[k] = String(v); }, removeItem(k) { delete this[k]; } }), kept);
  for (const [k, value] of Object.entries({ location: { origin: u.origin, pathname: u.pathname, search: u.search, hash: u.hash, hostname: u.hostname }, navigator: { onLine: false, ...nav }, localStorage: store, sessionStorage: store, addEventListener() {}, document: { cookie, referrer }, matchMedia: () => ({ matches: app }) })) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  return { ...(await import(`../lib/ui/count.ts?${++nth}`)), kept: store };
}
const sent = (event, properties = {}) => ({ uuid: 'u', event, timestamp: new Date(0), properties, $set: { email: 'jo@example.com' }, $set_once: { $initial_current_url: 'https://x/?reset=abc' } });

test('PostHog gets only what’s on the list', async () => {
  const { clean } = await browser('https://www.beatbogey.com/?utm_source=ig&lat=33.654');
  const e = clean(sent('round_started', { holes: 18, lat: 33.654, lon: -117.765, course: 'Oak Creek', name: 'Jo', email: 'jo@example.com', $session_id: 's', $current_url: 'https://www.beatbogey.com/?lat=33.654', $referrer: 'https://mail.example.com/inbox/jo?token=abc', $referring_domain: 'mail.example.com', $timezone: 'America/Los_Angeles', $raw_user_agent: 'x', utm_source: 'ig', utm_campaign: 'spring@<b>33' }));
  assert.deepEqual(e, { uuid: 'u', event: 'round_started', timestamp: new Date(0), properties: { $current_url: 'https://www.beatbogey.com/', $session_id: 's', $referring_domain: 'mail.example.com', $referrer: 'https://mail.example.com/', utm_source: 'ig', utm_campaign: 'springb33', holes: 18, place: 'browser', first_source: 'ig' } });
  assert.equal(clean(sent('course_picked', { kind: 'Oak Creek, Irvine' })).properties.kind, undefined, 'a listed detail can’t carry a name'); assert.equal(clean(sent('course_picked', { holes: { lat: 1 } })).properties.holes, undefined);
  for (const other of ['$autocapture', '$snapshot', '$identify', '$exception', '$web_vitals', 'anything']) assert.equal(clean(sent(other)), null, other);
  const old = clean(sent('round_finished', { holes: 18, late: true, at: 5e11, $session_id: 's', $window_id: 'w' })), late = old.properties; assert.equal(late.late, true); assert.equal(+old.timestamp, 5e11, 'it keeps the time it happened'); assert.ok(!('at' in late)); assert.ok(!('$session_id' in late || '$window_id' in late), 'yesterday’s round isn’t part of this visit');
});

test('nothing is counted after a no, or from a private link', async () => {
  for (const [why, url, more] of [['invite', '?invite=ABC'], ['password link', '?x=1&reset=abc'], ['rounds in the link', '#bring=abcdefgh'], ['Global Privacy Control', '', { nav: { globalPrivacyControl: true } }], ['Do Not Track', '', { nav: { doNotTrack: '1' } }], ['the switch', '', { kept: { 'gg.nocount': '1' } }]]) {
    const b = await browser(`https://www.beatbogey.com/${url}`, more); b.count('round_started', { holes: 18 }); assert.equal(b.kept['gg.later'], undefined, why); assert.equal(b.clean(sent('round_started')), null, why);
  }
});

test('with no signal it waits on the device, and the switch clears it', async () => {
  const b = await browser(); for (let i = 0; i < 60; i++) b.count('round_finished', { holes: 18, played: 18 }); b.count('not_an_event', {});
  const wait = JSON.parse(b.kept['gg.later']); assert.equal(wait.length, 50); assert.equal(wait[0].name, 'round_finished'); assert.ok(Date.now() - wait[49].at < 5e3);
  localStorage.setItem('ph_x_posthog', '1'); assert.ok(b.choose({ analytics: false, ads: false })); assert.equal(b.kept['ph_x_posthog'], undefined); b.count('round_started', {}); assert.equal(b.kept['gg.later'], undefined); assert.ok(b.choose({ analytics: true, ads: true })); b.count('round_started', {}); assert.ok(b.kept['gg.later']);
});

test('each switch works on its own', async () => {
  const names = (b) => JSON.parse(b.kept['gg.later'] || '[]').map((e) => e.name), both = (b) => { b.count('round_started', { holes: 18 }); b.count('course_picked', { holes: 18, kind: 'library' }); return names(b); };
  for (const [saved, pick, analytics, ads] of [['0', { analytics: true, ads: true }, true, true], ['ads', { analytics: true, ads: false }, true, false], ['analytics', { analytics: false, ads: true }, false, true], ['1', { analytics: false, ads: false }, false, false]]) {
    const b = await browser(); b.choose(pick); assert.equal(b.kept['gg.nocount'], saved); assert.equal(b.left('analytics'), analytics, saved); assert.equal(b.left('ads'), ads, saved);
    const again = await browser(undefined, { kept: { 'gg.nocount': saved } }); assert.equal(again.left('analytics'), analytics, `${saved}, next visit`); assert.equal(again.left('ads'), ads, `${saved}, next visit`);
    assert.equal(!!again.clean(sent('round_started')), analytics, `${saved}: PostHog`); assert.deepEqual(both(again), analytics ? ['round_started', 'course_picked'] : ads ? ['round_started'] : [], `${saved}: only what the one that’s on may get`);
  }
  const b = await browser(); b.kept.setItem = undefined; Object.defineProperty(b.kept, 'setItem', { value() { throw new Error('full'); } }); assert.equal(b.choose({ analytics: false, ads: true }), false, 'it says when it can’t save'); assert.ok(!b.left('analytics') && b.left('ads'), 'and still does it');
});

test('the banner and its settings name nobody, and the privacy page names both', () => {
  const page = built('/'), box = page.slice(page.indexOf('<section id="cookies"'), page.indexOf('</dialog>', page.indexOf('id="cookieBox"'))); assert.match(box, /Analytics[^]*Advertising/); assert.doesNotMatch(box, /meta|posthog|facebook/i);
  const privacy = built('/privacy'); for (const w of ['PostHog', 'Meta', 'choiceAnalytics', 'choiceAds']) assert.ok(privacy.includes(w), w);
});

test('the cookie banner shows until they pick, and only when something is on', async () => {
  const on = { posthog: { token: 'x', host: 'https://x.invalid' }, meta: '1234567890' }, show = async (given, more) => {
    const b = await browser(undefined, more), el = {}; document.getElementById = (id) => (el[id] ||= { hidden: true, offsetHeight: 90 }); document.documentElement = { style: { setProperty() {} } };
    await b.start(given); return { b, el };
  };
  const real = Intl.DateTimeFormat.prototype.resolvedOptions, zone = (timeZone) => { Intl.DateTimeFormat.prototype.resolvedOptions = function () { return { ...real.call(this), timeZone }; }; }; zone('America/Los_Angeles');
  try {
  const { b, el } = await show(on); assert.equal(el.cookies.hidden, false); assert.ok(b.left('analytics') && b.left('ads'), 'on until they say no'); assert.ok(el.cookieAnalytics.checked && el.cookieAds.checked);
  el.cookieAds.checked = false; el.cookieAds.onchange(); assert.equal(el.cookies.hidden, true); assert.equal(b.kept['gg.nocount'], 'ads', 'a switch works right away'); assert.ok(b.left('analytics'));
  const ok = await show(on); ok.el.cookieOk.onclick(); assert.equal(ok.el.cookies.hidden, true); assert.equal(ok.b.kept['gg.nocount'], '0');
  const done = await show(on); done.el.cookieBox.close = () => {}; done.el.cookieDone.onclick(); assert.equal(done.b.kept['gg.nocount'], '0', 'Done with nothing changed is an OK');
  zone('Europe/Paris'); const far = await show(on); assert.equal(far.el.cookieAdsRow.hidden, true, 'no advertising there'); assert.doesNotMatch(far.el.cookieUse.textContent, /ads/); far.el.cookieAnalytics.checked = false; far.el.cookieAnalytics.onchange(); assert.equal(far.b.kept['gg.nocount'], '1', 'so a no is a no to both');
  const taped = { ...on, replay: true }, old = { kept: { 'gg.nocount': '0' } }; zone('America/Los_Angeles');
  const first = await show(taped); assert.equal(first.el.cookieTape.hidden, false); assert.equal(first.el.cookieNew.hidden, true); first.el.cookieOk.onclick(); assert.equal(first.b.kept['gg.told'], '2'); assert.equal(first.el.cookies.hidden, true);
  const again = await show(taped, old); assert.equal(again.el.cookies.hidden, false, 'they said OK when only the first screens were recorded, so it asks once more'); assert.equal(again.el.cookieNew.hidden, false); again.el.cookieOk.onclick(); assert.equal(again.el.cookies.hidden, true);
  for (const [why, more] of [['they’ve answered this one', { kept: { 'gg.nocount': '0', 'gg.told': '2' } }], ['Analytics is off', { kept: { 'gg.nocount': '1' } }], ['only ads are on', { kept: { 'gg.nocount': 'analytics' } }], ['nothing is recorded for someone saving data', { ...old, nav: { connection: { saveData: true } } }]] as const) assert.equal((await show(taped, more)).el.cookies.hidden, true, why);
  zone('Europe/Paris'); assert.equal((await show(taped, old)).el.cookies.hidden, true, 'nor outside the US');
  } finally { Intl.DateTimeFormat.prototype.resolvedOptions = real; }
  for (const [why, given, more] of [['no IDs', {}], ['said OK', on, { kept: { 'gg.nocount': '0' } }], ['said no', on, { kept: { 'gg.nocount': '1' } }], ['turned one off', on, { kept: { 'gg.nocount': 'ads' } }], ['the browser says no', on, { nav: { globalPrivacyControl: true } }]]) assert.notEqual((await show(given, more)).el.cookies?.hidden, false, why);
});

const zoned = async (timeZone, job) => { const real = Intl.DateTimeFormat.prototype.resolvedOptions; Intl.DateTimeFormat.prototype.resolvedOptions = function () { return { ...real.call(this), timeZone }; }; try { return await job(); } finally { Intl.DateTimeFormat.prototype.resolvedOptions = real; } };
const AD = '?utm_source=meta&utm_medium=paid_social&utm_campaign=free_test&utm_content=no_paywall&fbclid=abc', facts = (b, p = {}) => Object.fromEntries(Object.entries(b.clean(sent('round_finished', p)).properties).filter(([k]) => /^(first_|place|matched)/.test(k)));

test('what brought someone stays with them', () => zoned('America/Los_Angeles', async () => {
  const ad = { first_source: 'meta', first_medium: 'paid_social', first_campaign: 'free_test', first_ad: 'no_paywall' }, b = await browser(`https://www.beatbogey.com/${AD}`); assert.deepEqual(facts(b), { place: 'browser', ...ad });
  const later = await browser('https://www.beatbogey.com/', { kept: { 'gg.first': b.kept['gg.first'] } }); assert.deepEqual(facts(later), { place: 'browser', ...ad }, 'a visit next week still belongs to the ad'); assert.deepEqual(facts(later, { late: true }), ad, 'and so does a round that waited for a signal');
  later.choose({ analytics: false, ads: true }); assert.equal(later.kept['gg.first'], undefined, 'Analytics off throws it away');
  const FB = 'Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/FBIOS;FBAV/1]', IG = 'Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 455.0';
  for (const [why, url, more, source, place = 'browser'] of [['an untagged Facebook link', '?fbclid=abc', { nav: { userAgent: FB } }, 'facebook', 'facebook_app'], ['Instagram', '', { nav: { userAgent: IG } }, 'instagram', 'instagram_app'], ['a search', '', { referrer: 'https://www.google.com/' }, 'search'], ['another site', '', { referrer: 'https://news.example.com/x?email=jo@example.com' }, 'other_site'], ['our own redirect', '', { referrer: 'https://beatbogey.com/' }, 'direct'], ['typed in', '', {}, 'direct'], ['here before we kept this', '', { kept: { 'gg.started': '1' } }, 'earlier_visit'], ['the home screen, with nothing to go by', '', { app: true }, 'unknown', 'home_screen']])
    assert.deepEqual(facts(await browser(`https://www.beatbogey.com/${url}`, more)), { place, ...(more.app && { matched: false }), first_source: source }, why);
}));

test('outside the US it isn’t kept', () => zoned('Europe/Paris', async () => { const b = await browser(`https://www.beatbogey.com/${AD}`); assert.equal(facts(b).first_ad, 'no_paywall'); assert.equal(b.kept['gg.first'], undefined); assert.equal(b.ticketLink(), ''); }));

test('the home screen app takes over the browser’s number, unless it has one or they said no', () => zoned('America/Los_Angeles', async () => {
  const id = '01a2b340-ce07-7354-9541-dea45cfd0277', first = { source: 'meta', medium: 'paid_social', campaign: 'x', ad: 'y', at: 'browser' }, app = (kept = {}) => browser(undefined, { app: true, cookie: 'bb_go=2.0', kept });
  const b = await app(); b.adopt({ id, first }); assert.equal(JSON.parse(b.kept['gg.first']).id, id); assert.deepEqual(facts(b), { place: 'home_screen', matched: true, first_source: 'meta', first_medium: 'paid_social', first_campaign: 'x', first_ad: 'y' });
  const no = await app({ 'gg.nocount': 'analytics' }); no.adopt({ id, first }); assert.equal(no.kept['gg.first'], undefined); const has = await app({ ph_x_posthog: '{}' }); has.adopt({ id, first }); assert.equal(has.kept['gg.first'], undefined);
  const bad = await app(); bad.adopt({ id: '<b>', first }); assert.equal(JSON.parse(bad.kept['gg.first']).id, undefined);
}));

test('the app only counts events and details that are listed, and the docs list them all', async () => {
  const { EVENTS } = await browser(), docs = readFileSync(root + 'docs/TRACKING.md', 'utf8'), used = new Set(['feature_used']); // features have their own test
  for (const [name, own] of Object.entries(EVENTS)) for (const taken of ['at', 'late']) assert.ok(!own.includes(taken), `${name}: ${taken} already says when it happened`);
  for (const f of readdirSync(root + 'lib/ui').filter((x) => x !== 'count.ts')) for (const m of readFileSync(`${root}lib/ui/${f}`, 'utf8').matchAll(/\bcount\('([$\w]+)'(?:, \{ ([^}]*) \})?\)/g)) { used.add(m[1]); assert.ok(EVENTS[m[1]], `${f} counts ${m[1]}, which isn’t listed`); for (const k of (m[2] || '').split(', ').filter(Boolean)) assert.ok(EVENTS[m[1]].includes(k.split(':')[0]), `${f}: ${m[1]} can’t carry ${k}`); }
  assert.deepEqual([...used].sort(), Object.keys(EVENTS).sort()); for (const e of used) assert.ok(docs.includes(`\`${e}\``), `docs/TRACKING.md is missing ${e}`);
});

test('every feature is counted somewhere, the docs list them all, and only their names go out', async () => {
  const { FEATURES, clean, used, kept } = await browser(), docs = readFileSync(root + 'docs/TRACKING.md', 'utf8'), app = readFileSync(root + 'lib/ui/app.ts', 'utf8'), found = new Set();
  for (const f of readdirSync(root + 'lib/ui')) for (const m of readFileSync(`${root}lib/ui/${f}`, 'utf8').matchAll(/\bused\('(\w+)'\)/g)) found.add(m[1]);
  for (const [list, name] of [[/const OPENS = \{(.*)\};/, /: '(\w+)'/g], [/const TAPS = \[(.*)\];/, /'(\w+)'\]/g]] as const) for (const m of list.exec(app)[1].matchAll(name)) found.add(m[1]);
  assert.deepEqual([...found].sort(), [...FEATURES].sort()); for (const f of FEATURES) { assert.match(f, /^[a-z_]{1,20}$/); assert.ok(docs.includes(`\`${f}\``), `docs/TRACKING.md is missing ${f}`); }
  assert.deepEqual(Object.entries(clean(sent('feature_used', { feature: 'record_shot', yards: 214, course: 'Oak Creek', score: 4 })).properties).filter(([k]) => !/^(\$|place|first_)/.test(k)), [['feature', 'record_shot']]);
  for (const feature of [undefined, 'oak_creek', 'Record shot', 7, { a: 1 }]) assert.equal(clean(sent('feature_used', { feature })), null, String(feature));
  for (let i = 0; i < 90; i++) used('record_shot'); used('wind'); assert.deepEqual(JSON.parse(kept['gg.later']).map((e) => e.details.feature), ['record_shot', 'wind'], 'how many shots stays here');
});

test('using something again counts after ten minutes, and not at all after a no', async () => {
  const b = await browser(), real = Date.now, uses = () => JSON.parse(b.kept['gg.later'] || '[]').length; let ahead = 0; Date.now = () => real() + ahead;
  try { b.used('aim_dot'); ahead = 9 * 60e3; b.used('aim_dot'); assert.equal(uses(), 1); ahead = 11 * 60e3; b.used('aim_dot'); assert.equal(uses(), 2); b.choose({ analytics: false, ads: true }); b.used('wind'); assert.equal(uses(), 0); assert.equal(b.clean(sent('feature_used', { feature: 'wind' })), null); } finally { Date.now = real; }
});

test('a long round with no signal keeps its start, whatever got used on the way', async () => {
  const b = await browser(), names = () => JSON.parse(b.kept['gg.later']).map((e) => e.name); b.count('round_started', { holes: 18 }); for (let i = 0; i < 200; i++) b.count('feature_used', { feature: 'record_shot' }); b.count('round_finished', { holes: 18, played: 18 });
  assert.equal(names().length, 152); assert.equal(names()[0], 'round_started'); assert.equal(names().at(-1), 'round_finished');
});

test('IDs come from settings, and only a real build uses them', () => {
  const out = root + 'public/count.json', run = (args, env) => { const r = spawnSync(process.execPath, ['tools/count.ts', ...args], { cwd: root, env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(readFileSync(out)); };
  const all = { POSTHOG_TOKEN: 'phc_abc', POSTHOG_HOST: 'https://us.i.posthog.com/', META_PIXEL_ID: '1234567890' };
  try {
    assert.deepEqual(run(['--build'], { ...all, VERCEL_ENV: 'production' }), { posthog: { token: 'phc_abc', host: 'https://us.i.posthog.com' }, meta: '1234567890' });
    assert.deepEqual(run(['--build'], { ...all, VERCEL_ENV: 'preview' }), {}, 'a preview copy'); assert.deepEqual(run([], all), {}, 'npm run dev and tests');
    assert.deepEqual(run(['--build'], {}), {}, 'someone else’s copy');
    const db = { DATABASE_URL: 'postgres://x', BETTER_AUTH_SECRET: 'x' }; assert.deepEqual(run(['--build'], db), {}, 'someone else’s copy with accounts'); assert.deepEqual(run(['--build'], { ...db, COUNT_PLAYERS: '1' }), { players: true }); assert.equal(run(['--build'], { ...all, ...db, VERCEL_ENV: 'production' }).players, true); assert.deepEqual(run(['--build'], { ...all, ...db, VERCEL_ENV: 'preview' }), { players: true }, 'a preview copy, into its own tables'); assert.deepEqual(run([], { ...all, ...db }), {}, 'npm run dev'); assert.deepEqual(run(['--build'], { ...all, POSTHOG_HOST: '', META_PIXEL_ID: '<script>' }), {}, 'settings that can’t be right');
  } finally { run([], {}); }
  for (const f of ['lib/ui/count.ts', 'app/meta/route.ts', 'app/(app)/layout.tsx', 'tools/count.ts', '.env.example', 'README.md', 'docs/TRACKING.md', 'docs/DEPLOY.md']) assert.doesNotMatch(readFileSync(root + f, 'utf8'), /phc_\w{8}|fbq\('init', '\d/, `${f} has someone’s ID in it`);
});

test('shots stay out of it: where you hit from, how far, and how many', async () => {
  const { clean, EVENTS } = await browser(), spots = { s: [[33.654321, -117.765432], [33.655, -117.764]], done: 1 };
  for (const e of [...Object.keys(EVENTS), '$pageview', '$pageleave']) { const got = JSON.stringify(clean(sent(e, { shots: { 2: spots }, shot: 214, yards: 214, from: [33.654321, -117.765432], p: [33.655, -117.764], d: 195.7, left: 168 })) || {}); assert.doesNotMatch(got, /33\.6|117\.7|214|195|168|shot/, e); }
  for (const f of ['core/shots.ts', 'ui/shots.ts', 'ui/holemap.ts', 'ui/scene3d.ts', 'ui/world.ts']) assert.doesNotMatch(readFileSync(`${root}lib/${f}`, 'utf8'), /count\.ts|posthog|fbq|fetch\(|sendBeacon/, `${f} has no way to send anything`);
});
