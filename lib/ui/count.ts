// Counts how the app gets used: PostHog for how people use it, the Meta Pixel for whether ads work. docs/TRACKING.md says what's sent.
// Nothing runs unless the build was given IDs (tools/count.ts). Your position never comes near this file, and course names,
// scores, names and emails don't either: clean() drops everything that isn't listed here. The app never waits for any of it.
import * as carry from './carry.ts';
import { INSIDE } from '../core/phone.ts';
/** Loads one of PostHog's own files as it is. They're only there when the build was given IDs, so they stay out of the app's bundle and its offline copy. */
const outside = (file: string) => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ file);
const OFF = 'gg.nocount', TOLD = 'gg.told', WORDING = '2', FIRST = 'gg.first', LATER = 'gg.later', TAPED = 'gg.taped', arrived = Date.now(), test = /\/test-/.test(location.pathname);
/** An invite, a password link, or someone's rounds from the old address. A visit that starts with one isn't counted at all. */
const secret = /[?&](invite|reset)=/.test(location.search) || /^#bring=/.test(location.hash);
/** Outside the US, the Meta Pixel and our own count stay off, and PostHog keeps nothing on the device. The courses are all in the US. */
const US = /^(US\/|Pacific\/Honolulu|America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Yakutat|Metlakatla|Menominee|Adak|Indianapolis|Indiana\/|Fort_Wayne|Louisville|Kentucky\/|North_Dakota\/))/;
const inUS = () => { try { return US.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return false; } };

/** Every event there is, and the only details that can go with it. */
export const EVENTS = {
  landing_viewed: [], start_chosen: ['choice'], account_created: [], $screen: ['$screen_name'],
  guide_shown: ['kind', 'first'], guide_steps: ['kind'], guide_moved: [], guide_answered: ['yes'], guide_skipped: ['step'], guide_left: ['step'], beta_chosen: ['choice'], beta_step: ['step'], beta_opened: [], app_installed: [],
  course_picked: ['holes', 'kind'], course_saved: ['holes', 'kind'], play_opened: ['practice'], round_started: ['holes'], holes_scored: ['holes', 'played'], round_finished: ['holes', 'played'],
  friends_added: [], friends_shared: [], friends_joined: [], feature_used: ['feature'],
  putting_landing_viewed: ['device', 'fbclid'], testflight_clicked: ['placement', 'device'], directions_viewed: [], faq_opened: ['question'], web_app_clicked: ['placement'], qr_shown: [],
};
/** Every feature that gets counted, by name only. docs/TRACKING.md says what counts as using each one. */
export const FEATURES = ['record_shot', 'score_entry', 'club_pick', 'shot_details', 'view_change', 'flyover', 'aim_dot', 'call_shot', 'green_slope', 'pins', 'wind', 'tees', 'game_plan', 'tournament_mode', 'round_setup', 'practice', 'number_holes',
  'my_shots', 'my_clubs', 'round_recap', 'hitting_stats', 'shot_spread', 'handicap', 'leaderboard', 'friend_round', 'friend_add', 'offline_course', 'course_request', 'rate_round', 'notifications_on'];
/** Using one again within ten minutes is the same use. Without that, the count for Record shot would come close to being your score. */
const SAME = 10 * 60e3;
/** These happen as someone goes, so they're sent that moment instead of with the next few. */
const GOING = ['guide_left', 'guide_moved', 'beta_step', 'beta_opened', 'testflight_clicked', 'web_app_clicked'];
/** The ones that go to Meta, with no details of theirs. The page for a putting ad says which page it is, so Meta can tell it from the first screen. */
const META = { landing_viewed: [['track', 'PageView']], account_created: [['track', 'CompleteRegistration']], round_started: [['trackCustom', 'RoundStarted']], start_chosen: (d) => d.choice === 'play' && [['trackCustom', 'StartPlaying']],
  putting_landing_viewed: [['track', 'PageView'], ['track', 'ViewContent', { content_name: 'putting_landing' }]], testflight_clicked: [['trackCustom', 'TestFlightClick']] };
/** What PostHog's own code may add: which browser and screen, which visit, and which link or ad brought you. */
const KEEP = ['token', 'distinct_id', '$device_id', '$session_id', '$window_id', '$insert_id', '$time', '$lib', '$lib_version', '$is_identified', '$process_person_profile', '$browser', '$browser_version', '$os', '$os_version', '$device', '$device_type', '$browser_language',
  '$screen_height', '$screen_width', '$viewport_height', '$viewport_width', '$host', '$pathname', '$referring_domain', '$prev_pageview_id', '$pageview_id', '$prev_pageview_pathname', '$prev_pageview_duration', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const plain = (v) => typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && /^[a-z_]{1,20}$/.test(v));

/** The last stop before PostHog. An event or detail that isn't on the lists above doesn't go. */
export function clean(e) {
  if (e?.event === '$snapshot') return tape && taping() ? recording(e) : null;
  if (!e || !on('analytics') || !(e.event in EVENTS || e.event === '$pageview' || e.event === '$pageleave')) return null;
  const p = e.properties || {}; if (e.event === 'feature_used' && !FEATURES.includes(p.feature)) return null;
  const own = EVENTS[e.event] || [], late = p.late === true, out: Record<string, any> = { $current_url: location.origin + location.pathname };
  for (const k of KEEP) if (['string', 'number', 'boolean'].includes(typeof p[k]) && !(late && /^\$(session_id|window_id|pageview_id|time)$/.test(k))) out[k] = k.startsWith('utm_') ? String(p[k]).replace(/[^\w .-]/g, '').slice(0, 80) : p[k];
  for (const k of own) if (plain(p[k])) out[k] = p[k];
  Object.assign(out, about(late)); if (late) out.late = true; if (p.$referring_domain) out.$referrer = p.$referring_domain === '$direct' ? '$direct' : `https://${p.$referring_domain}/`;
  return { uuid: e.uuid, event: e.event, timestamp: Number.isFinite(p.at) ? new Date(p.at) : e.timestamp, properties: out }; // set here, because telling PostHog's code an old time makes it start a new visit
}

/** A piece of a recording, from ui/replay.ts, which already took out what's private. */
const recording = (e) => ({ uuid: e.uuid, event: e.event, timestamp: e.timestamp, properties: Object.fromEntries(['token', 'distinct_id', '$session_id', '$window_id', '$snapshot_data', '$snapshot_bytes', '$lib', '$lib_version'].filter((k) => k in e.properties).map((k) => [k, e.properties[k]])) });

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
/** The browser itself says no: Global Privacy Control, or the older Do Not Track. */
export const signal = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';

/* ---------- the same person, from the ad to the round ---------- */
/** Opened from the home screen, or in a browser, or inside another app. */
const home = !!(globalThis.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone), agent = navigator.userAgent || '';
const place = home ? 'home_screen' : /Instagram/.test(agent) ? 'instagram_app' : /FBAN|FBAV|FB_IAB|FBIOS/.test(agent) ? 'facebook_app' : INSIDE.test(agent) ? 'other_app' : 'browser';
const query = new URLSearchParams(location.search), words = (v) => (typeof v === 'string' ? v : '').replace(/[^\w .-]/g, '').slice(0, 80), known = () => { try { return Object.keys(localStorage).some((k) => /^ph_/.test(k)); } catch { return false; } };
/** What brought them, from the tags on the link, or else from the site they came from. Read as the app opens, before the address gets tidied. */
function arrival() {
  const host = (() => { try { return new URL(document.referrer).hostname; } catch { return ''; } })(), tag = (k) => words(query.get(`utm_${k}`)), old = read('gg.started') !== null || known();
  const source = tag('source') || (query.has('join') || query.has('friend') || query.has('putt') ? 'friend' : query.has('fbclid') ? (place === 'instagram_app' ? 'instagram' : 'facebook') : home ? 'unknown' : /(^|\.)instagram\.com$/.test(host) || place === 'instagram_app' ? 'instagram' : /(^|\.)facebook\.com$/.test(host) || place === 'facebook_app' ? 'facebook'
    : /(^|\.)(google|bing|duckduckgo|yahoo|googlequicksearchbox)(\.|$)/.test(host) ? 'search' : host && host.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '') ? 'other_site' : old ? 'earlier_visit' : 'direct');
  return { source, medium: tag('medium'), campaign: tag('campaign'), ad: tag('content'), at: home ? 'home_screen' : 'browser' };
}
const ID = /^[0-9a-f-]{36}$/, HOUR = 3600e3;
let first = null; const came = typeof document === 'object' ? arrival() : null, neat = (d) => (d && typeof d.source === 'string' ? { ...Object.fromEntries(['source', 'medium', 'campaign', 'ad'].map((k) => [k, words(d[k])])), at: d.at === 'home_screen' ? d.at : 'browser', ...(ID.test(d.id || '') && { id: d.id }) } : null);
/** Kept on the device so a round next week still belongs to the ad that started it. Outside the US it's only remembered while the app is open. */
function firstVisit() {
  if (first) return first; if (inUS()) try { first = neat(JSON.parse(read(FIRST))); } catch { /* start again */ }
  if (!first) keepFirst(came); return first;
}
function keepFirst(d) { first = d; if (d && inUS()) try { localStorage.setItem(FIRST, JSON.stringify(d)); } catch { /* it still counts for this visit */ } }
/** What goes with every event: where the app is open, and what first brought this person. `matched` is whether the home screen app knows the browser visit it came from. */
function about(late) {
  const f = firstVisit(), out: Record<string, any> = late ? {} : { place }; if (!f) return out; if (home && !late) out.matched = f.at !== 'home_screen';
  for (const k of ['source', 'medium', 'campaign', 'ad']) if (f[k]) out[`first_${k}`] = f[k]; return out;
}
/** PostHog's number for this browser and what brought them, to take along to the home screen, or from Facebook's browser to Safari. Without it one person looks like two, and the first one looks like they left. */
export function ticket() { const id = hog && on('analytics') && inUS() && hog.get_distinct_id(); return ID.test(id || '') ? { id, first: firstVisit() } : null; }
/** The same, for a link that opens another browser. It's good for an hour, so a link that gets shared doesn't make two people one. */
export function ticketLink() {
  const t = ticket(); if (!t) return ''; const f = t.first, tags = f.source === 'direct' ? [] : [['source', f.source], ['medium', f.medium], ['campaign', f.campaign], ['content', f.ad]].filter(([, v]) => v);
  return `&v=${t.id}.${Math.round(Date.now() / 6e4).toString(36)}${tags.map(([k, v]) => `&utm_${k}=${encodeURIComponent(v)}`).join('')}`;
}
const given = (() => { const [, id, at] = /^([0-9a-f-]{36})\.([0-9a-z]{4,8})$/.exec(query.get('v') || '') || []; return id && Math.abs(Date.now() - parseInt(at, 36) * 6e4) < HOUR ? { id } : null; })();
/** The iPhone's home screen app, opened for the first time: PostHog waits for what the browser left, which needs the app stored first. If they close it before that, it waits for the next time. */
let handOver = null; const awaited = home && !known() && carry.left()?.pieces ? Promise.race([new Promise((ok) => { handOver = ok; }), new Promise((ok) => { setTimeout(ok, 45e3); })]) : null;
export function adopt(t) { if (t && handOver && on('analytics') && inUS()) keepFirst(neat({ ...t.first, id: t.id })); handOver?.(); }

let unsaved = null; // for a browser that won't save the choice
/** gg.nocount: '0' is everything on, '1' is only necessary, 'analytics' or 'ads' means just that one is off, and nothing means they haven't picked yet. */
const picked = () => unsaved ?? read(OFF);
/** Whether they've left a kind on: 'analytics' is PostHog and our own count of players, 'ads' is the Meta Pixel. */
export const left = (kind) => { const p = picked(); return p !== '1' && p !== kind; };
const allowed = () => !secret && !signal(), on = (kind) => allowed() && left(kind);
/** Whether our own count of players (ui/players.ts) may run. Until count.json is here it's only a maybe, and nothing is sent. */
export const counting = (sure?) => on('analytics') && inUS() && !!(ids ? ids.players : !sure);
/** The kinds this visit could use. With no advertising outside the US, there's no switch for it either. */
const kinds = () => [(ids?.posthog || (ids?.players && inUS())) && 'analytics', ids?.meta && inUS() && 'ads'].filter(Boolean);

/** The switches, here and on the privacy page. False means the browser wouldn't save it. */
export function choose({ analytics, ads }) {
  const was = left('analytics'), v = analytics ? (ads ? '0' : 'ads') : ads ? 'analytics' : '1'; let kept = true;
  try { localStorage.setItem(OFF, v); localStorage.setItem(TOLD, WORDING); unsaved = null; } catch { unsaved = v; kept = false; } recent = true;
  if (carry.left()) (again || (() => carry.pack(null, v, WORDING)))(); // what's waiting for the home screen app has the old answer in it
  follow(); globalThis.dispatchEvent?.(new Event('bb:choice')); if (analytics && !was) { hog?.reset({ resetDeviceID: true, bootstrap: {} }); hog?.set_config({ disable_persistence: false }); if (asked) begin(); } else roll(); return kept;
}
let again = null; /** How the app writes that copy again. */ export const onChoice = (f) => { again = f; };
/** Recordings used to stop after the first screens, and the banner said so. WORDING goes up when it says more than what somebody picked under, and then it asks them once more. Until they answer, they get what they said yes to. */
let recent = false; const agreed = () => picked() === null || recent || read(TOLD) === WORDING, stale = () => !agreed() && left('analytics') && canTape();
/** Does what they picked: a kind that's off stops at once, and what it kept here goes. */
function follow() { if (!left('analytics')) stopAnalytics(); if (!left('ads')) stopAds(); ask(); }
const forget = (...cookies) => { for (const c of cookies) for (const d of ['', location.hostname, location.hostname.replace(/^www\./, '')]) document.cookie = `${c}=; path=/; max-age=0${d && `; domain=${d}`}`; };
function stopAnalytics() {
  tape?.stop(true); tape = null; if (hog) { for (const q of [hog._requestQueue, hog._retryQueue]) if (q) q._queue = []; hog.set_config({ disable_persistence: true }); }
  try { for (const s of [localStorage, sessionStorage]) for (const k of Object.keys(s)) if ([LATER, FIRST, TAPED, 'gg.player', 'gg.began'].includes(k) || /^(__)?ph_/.test(k)) s.removeItem(k); } catch { /* nothing was kept */ } first = null;
}
function stopAds() { box?.remove(); box = frame = null; forget('_fbp', '_fbc'); }

/** The banner, until they've picked, and the settings it opens. It tells --ask how tall it is, so app.css can move things out from under it. */
function ask() {
  const $ = (id: string): any => document.getElementById(id), b = typeof document === 'object' && document.getElementById && $('cookies'); if (!b) return; const have = kinds(), box = $('cookieBox'), sw = { analytics: $('cookieAnalytics'), ads: $('cookieAds') };
  b.hidden = !have.length || !allowed() || (picked() !== null && !stale()); $('cookieTape').hidden = !canTape(); $('cookieNew').hidden = !stale(); $('cookieUse').textContent = have.map((k) => ({ analytics: 'see how the app gets used', ads: 'check if our ads work' })[k]).join(' and ');
  const save = () => { const a = sw.analytics.checked; choose({ analytics: a, ads: have.includes('ads') ? sw.ads.checked : a }); }; // no ads switch showing: a no to analytics is a no to both
  for (const k of ['analytics', 'ads']) { sw[k].checked = left(k); sw[k].onchange = save; $(k === 'ads' ? 'cookieAdsRow' : 'cookieAnalyticsRow').hidden = !have.includes(k); }
  $('cookieOk').onclick = () => { choose({ analytics: true, ads: true }); }; $('cookieMore').onclick = () => { box.showModal(); }; $('cookieDone').onclick = () => { save(); box.close(); };
  const fit = () => { document.documentElement.style.setProperty('--ask', `${b.offsetHeight}px`); }; fit(); if (!b.watched && globalThis.ResizeObserver) { b.watched = true; new ResizeObserver(fit).observe(b); }
}

let ids = null, hog = null, frame = null, box = null, asked = null;
const waiting = () => { try { return JSON.parse(read(LATER)) || []; } catch { return []; } };
/** The last 50, and next to them the last 150 features used, so a long round with no signal doesn't push out that it was started. */
const room = (list) => { const used = (e) => e.name === 'feature_used', out = new Set([...list.filter(used).slice(0, -150), ...list.filter((e) => !used(e)).slice(0, -50)]); return out.size ? list.filter((e) => !out.has(e)) : list; };
const keep = (list) => { try { if (list.length) localStorage.setItem(LATER, JSON.stringify(room(list))); else localStorage.removeItem(LATER); } catch { /* private browsing */ } };

/** Rounds get finished where there's no signal, so an event waits on the device until there is one. */
let ear = null; /** Tells ui/players.ts what happened, by name only. */ export const listen = (f) => { ear = f; };
export function count(name, details = {}) {
  ear?.(name);
  if ((test && !asked) || !(name in EVENTS) || !(on('analytics') || (META[name] && on('ads')))) return;
  keep([...waiting(), { name, details, at: Date.now() }]); flush();
}
/** Somebody used a feature on purpose. Not for what shows or runs by itself. */
export function used(feature) { const now = Date.now(); if (now - (last[feature] || 0) < SAME) return; last[feature] = now; count('feature_used', { feature }); }
const last: Record<string, number> = {};
function flush() {
  if (!ids || navigator.onLine === false) return; if (!(ids.posthog && on('analytics')) && !(ids.meta && on('ads'))) return keep([]);
  if (ids.posthog && on('analytics') && !hog) return; const list = waiting(); keep([]);
  for (const { name, details, at } of list) {
    const late = at < arrived || Date.now() - at > 60e3; // a day-old round finished isn't part of this visit
    if (on('analytics')) hog?.capture(name, { ...details, late, at }, GOING.includes(name) ? { send_instantly: true, transport: 'sendBeacon' } : late ? { skip_client_rate_limiting: true } : undefined); if (!late) toMeta(name, details);
  }
}

/** Meta's code runs in an empty page of its own (/meta), where there are no forms, names, courses or scores for it to read. */
function toMeta(name, details) {
  const say = typeof META[name] === 'function' ? META[name](details) : META[name]; if (!ids.meta || !say || !inUS() || !on('ads')) return;
  frame ||= new Promise((ready) => {
    const f = box = document.createElement('iframe'), ad = new URLSearchParams(location.search).get('fbclid'); f.hidden = true; f.title = 'Ad measurement'; f.referrerPolicy = 'no-referrer'; f.src = `meta${/^[\w-]{1,500}$/.test(ad || '') ? `?fbclid=${ad}` : ''}`;
    f.onload = () => { const fbq = f.contentWindow?.fbq; if (!fbq) return; fbq('set', 'autoConfig', false, ids.meta); fbq('init', ids.meta); ready(fbq); }; document.body.append(f);
  });
  const mine = frame; frame.then((fbq) => { if (on('ads') && mine === frame) for (const one of say) fbq(...one); });
}

/* ---------- recordings: ui/replay.ts ---------- */
/** What everybody sees before they play. They have a share of the day's recordings of their own, or an ad would use up the ones of people playing: server/players.ts. */
const BEFORE = ['start', 'phone', 'putting', 'page']; let tape = null, busy = false, full = false, at = ''; const no = new Set<string>();
/** In a US browser, in a build that has a database to keep the day's count. Not for someone saving data. */
const canTape = () => !!(ids?.posthog && ids.replay) && inUS() && !(navigator as any).connection?.saveData, taping = () => canTape() && on('analytics') && !!at && (agreed() || at === 'start' || at === 'phone');
const share = () => (BEFORE.includes(at) ? 'first' : 'app');
/** Which screen just came up. */
export function watching(id) { at = id; if (!taping()) { tape?.stop(); tape = null; } else if (tape) tape.screen(id); else roll(); }
async function roll() {
  if (tape || busy || full || !hog || !taping() || navigator.onLine === false) return; const visit = hog.get_session_id(), which = share(), still = () => taping() && hog.get_session_id() === visit; if (no.has(visit + which)) return; busy = true;
  try {
    if (document.readyState !== 'complete') await new Promise((ok) => { addEventListener('load', ok, { once: true }); }); // the page first
    if (!test && sessionStorage.getItem(TAPED) !== visit) { // the server only lets so many through a day, so it stays free: server/players.ts
      const r = await fetch('/api/replay', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ share: which }) }); if (!r.ok) return; if (!(await r.json()).on) { no.add(visit + which); return; } sessionStorage.setItem(TAPED, visit);
    }
    if (!still()) return; const [{ Tape, know }, list] = await Promise.all([import('./replay.ts'), fetch('/vendor/words.json').then((r) => r.json()), outside('/vendor/recorder.js')]), record = globalThis.__PosthogExtensions__?.rrweb?.record; if (!record || !still()) return; know(list);
    const where = hog.requestRouter.endpointFor('api', '/s/'), { windowId } = hog.sessionManager.checkAndGetSessionAndWindowId(true);
    tape = new Tape(record, (data, bytes, going) => {
      hog.capture('$snapshot', { $snapshot_data: data, $snapshot_bytes: bytes, $session_id: visit, $window_id: windowId, $lib: 'web', $lib_version: hog.version }, { _url: where, _noTruncate: true, _batchKey: 'recordings', skip_client_rate_limiting: true, ...(going && { send_instantly: true, transport: 'sendBeacon' }) });
      if (tape && hog.get_session_id() !== visit) { const old = tape; tape = null; old.stop(); roll(); } // back after half an hour: PostHog calls that a new visit, so it's a recording of its own
    }, (why) => { tape = null; full ||= why === 'full'; });
  } catch { /* no signal, or a blocker */ } finally { busy = false; if (!tape && share() !== which) roll(); } // they moved on while it asked
}

/** Called once as the app opens. `testing` is only for test-count. */
export function start(testing?) {
  if (test && !testing) return asked; return asked ||= (async () => {
    addEventListener('online', () => { tape?.flush(); begin(testing); }); for (const t of ['pageshow', 'storage']) addEventListener(t, (e: any) => { if (e.key ? ![OFF, TOLD].includes(e.key) : !e.persisted) return; if (e.key) unsaved = null; follow(); begin(testing); }); // they picked on the privacy page, or in another tab
    await begin(testing);
  })();
}
async function begin(testing?) {
  if (!allowed()) return; try {
    if (!ids) { const r = testing ? null : await fetch('count.json', { cache: 'no-store' }); ids = testing || (r.ok ? await r.json() : {}); }
    ask();
    if (ids.posthog && on('analytics') && !hog) {
      if (given && !known()) keepFirst({ ...came, ...given }); await awaited;
      const { default: posthog } = await outside('/vendor/posthog.js'), id = !known() && inUS() && firstVisit()?.id; if (hog || !on('analytics')) return flush();
      posthog.init(ids.posthog.token, {
        api_host: ids.posthog.host, defaults: '2026-08-30', before_send: clean, person_profiles: 'identified_only', persistence: inUS() ? 'localStorage' : 'memory', // no cookie either way
        autocapture: false, capture_pageview: false, capture_pageleave: true, // its click tracking would send what's written on the buttons, like courses near you
        ...(id && { bootstrap: { distinctID: id } }), disable_session_recording: true, disable_surveys: true, capture_heatmaps: false, capture_dead_clicks: false, capture_exceptions: false, capture_performance: false, rageclick: false, advanced_disable_flags: true, disable_external_dependency_loading: true,
      });
      hog = posthog; hog.capture('$pageview'); roll();
    }
  } catch { /* no signal, or a blocker: the app doesn't need this */ }
  flush(); roll();
}
