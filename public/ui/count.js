// Counts how the app gets used: PostHog for how people use it, the Meta Pixel for whether ads work. docs/TRACKING.md says what's sent.
// Nothing runs unless the build was given IDs (tools/count.mjs). Your position never comes near this file, and course names,
// scores, names and emails don't either: clean() drops everything that isn't listed here. The app never waits for any of it.
const OFF = 'gg.nocount', LATER = 'gg.later', arrived = Date.now(), test = /\/test-/.test(location.pathname);
/** An invite, a password link, or someone's rounds from the old address. A visit that starts with one isn't counted at all. */
const secret = /[?&](invite|reset)=/.test(location.search) || /^#bring=/.test(location.hash);
/** Outside the US, the Meta Pixel stays off and PostHog keeps nothing on the device. The courses are all in the US. */
const US = /^(US\/|Pacific\/Honolulu|America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Yakutat|Metlakatla|Menominee|Adak|Indianapolis|Indiana\/|Fort_Wayne|Louisville|Kentucky\/|North_Dakota\/))/;
const inUS = () => { try { return US.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return false; } };

/** Every event there is, and the only details that can go with it. */
export const EVENTS = {
  landing_viewed: [], start_chosen: ['choice'], account_created: [], course_picked: ['holes', 'kind'], play_opened: ['practice'],
  round_started: ['holes'], round_finished: ['holes', 'played'], app_installed: [],
};
/** The four that go to Meta, with no details. */
const META = { landing_viewed: ['track', 'PageView'], account_created: ['track', 'CompleteRegistration'], round_started: ['trackCustom', 'RoundStarted'], start_chosen: (d) => d.choice === 'play' && ['trackCustom', 'StartPlaying'] };
/** What PostHog's own code may add: which browser and screen, which visit, and which link or ad brought you. */
const KEEP = ['token', 'distinct_id', '$device_id', '$session_id', '$window_id', '$insert_id', '$time', '$lib', '$lib_version', '$is_identified', '$process_person_profile', '$browser', '$browser_version', '$os', '$os_version', '$device', '$device_type', '$browser_language',
  '$screen_height', '$screen_width', '$viewport_height', '$viewport_width', '$host', '$pathname', '$referring_domain', '$prev_pageview_id', '$pageview_id', '$prev_pageview_pathname', '$prev_pageview_duration', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const plain = (v) => typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && /^[a-z_]{1,20}$/.test(v));

/** The last stop before PostHog. An event or detail that isn't on the lists above doesn't go. */
export function clean(e) {
  if (!e || !allowed() || !(e.event in EVENTS || e.event === '$pageview' || e.event === '$pageleave')) return null;
  const p = e.properties || {}, own = EVENTS[e.event] || [], late = p.late === true, out = { $current_url: location.origin + location.pathname };
  for (const k of KEEP) if (['string', 'number', 'boolean'].includes(typeof p[k]) && !(late && /^\$(session_id|window_id|pageview_id|time)$/.test(k))) out[k] = k.startsWith('utm_') ? String(p[k]).replace(/[^\w .-]/g, '').slice(0, 80) : p[k];
  for (const k of own) if (plain(p[k])) out[k] = p[k];
  if (late) out.late = true; if (p.$referring_domain) out.$referrer = p.$referring_domain === '$direct' ? '$direct' : `https://${p.$referring_domain}/`;
  return { uuid: e.uuid, event: e.event, timestamp: Number.isFinite(p.at) ? new Date(p.at) : e.timestamp, properties: out }; // set here, because telling PostHog's code an old time makes it start a new visit
}

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
/** The browser itself says no: Global Privacy Control, or the older Do Not Track. */
export const signal = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
let no = false; // for a browser that won't save the choice
/** gg.nocount: '1' is Only necessary, '0' is OK, and nothing means they haven't picked yet. */
export const optedOut = () => no || read(OFF) === '1';
const allowed = () => !secret && !signal() && !optedOut();

/** The banner's two buttons, and the switch on the privacy page. False means the browser wouldn't save it. */
export function choose(yes) {
  no = !yes; let kept = true; try { localStorage.setItem(OFF, yes ? '0' : '1'); } catch { kept = false; }
  if (no) stop(); ask(); return kept;
}
/** Only necessary: drops what's waiting to go, and clears what the two of them kept here. */
function stop() {
  if (hog) { for (const q of [hog._requestQueue, hog._retryQueue]) if (q) q._queue = []; hog.set_config({ disable_persistence: true }); }
  box?.remove(); box = frame = null;
  try { for (const s of [localStorage, sessionStorage]) for (const k of Object.keys(s)) if (k === LATER || /^(__)?ph_/.test(k)) s.removeItem(k); } catch { /* nothing was kept */ }
  for (const c of ['_fbp', '_fbc']) for (const d of ['', location.hostname, location.hostname.replace(/^www\./, '')]) document.cookie = `${c}=; path=/; max-age=0${d && `; domain=${d}`}`;
}
/** The banner, until they've picked. It tells --ask how tall it is, so app.css can move things out from under it. */
function ask() {
  const b = typeof document === 'object' && document.getElementById?.('cookies'); if (!b) return;
  b.hidden = !(ids?.posthog || ids?.meta) || !allowed() || read(OFF) !== null; document.getElementById('cookieAds').hidden = !ids?.meta || !inUS();
  document.getElementById('cookieOk').onclick = () => { choose(true); b.hidden = true; }; document.getElementById('cookieNo').onclick = () => { choose(false); };
  const fit = () => { document.documentElement.style.setProperty('--ask', `${b.offsetHeight}px`); }; fit(); if (!b.watched && globalThis.ResizeObserver) { b.watched = true; new ResizeObserver(fit).observe(b); }
}

let ids = null, hog = null, frame = null, box = null, asked = null;
const waiting = () => { try { return JSON.parse(read(LATER)) || []; } catch { return []; } };
const keep = (list) => { try { if (list.length) localStorage.setItem(LATER, JSON.stringify(list.slice(-50))); else localStorage.removeItem(LATER); } catch { /* private browsing */ } };

/** Rounds get finished where there's no signal, so an event waits on the device until there is one. */
export function count(name, details = {}) {
  if ((test && !asked) || !allowed() || !(name in EVENTS)) return;
  keep([...waiting(), { name, details, at: Date.now() }]); flush();
}
function flush() {
  if (!ids || navigator.onLine === false) return; if (!allowed() || !(ids.posthog || ids.meta)) return keep([]);
  if (ids.posthog && !hog) return; const list = waiting(); keep([]);
  for (const { name, details, at } of list) {
    const late = at < arrived || Date.now() - at > 60e3; // a day-old round finished isn't part of this visit
    hog?.capture(name, { ...details, late, at }); if (!late) toMeta(name, details);
  }
}

/** Meta's code runs in an empty page of its own (meta.html), where there are no forms, names, courses or scores for it to read. */
function toMeta(name, details) {
  const say = typeof META[name] === 'function' ? META[name](details) : META[name]; if (!ids.meta || !say || !inUS()) return;
  frame ||= new Promise((ready) => {
    const f = box = document.createElement('iframe'), ad = new URLSearchParams(location.search).get('fbclid'); f.hidden = true; f.title = 'Ad measurement'; f.referrerPolicy = 'no-referrer'; f.src = `meta.html${/^[\w-]{1,500}$/.test(ad || '') ? `?fbclid=${ad}` : ''}`;
    f.onload = () => { const fbq = f.contentWindow?.fbq; if (!fbq) return; fbq('set', 'autoConfig', false, ids.meta); fbq('init', ids.meta); ready(fbq); }; document.body.append(f);
  });
  frame.then((fbq) => { if (allowed()) fbq(...say); });
}

/** Called once as the app opens. `given` is only for test-count.html. */
export function start(given) {
  if (test && !given) return asked; return asked ||= (async () => {
    addEventListener('online', () => { begin(given); }); for (const t of ['pageshow', 'storage']) addEventListener(t, (e) => { if (e.key && e.key !== OFF) return; if (read(OFF) === '0') no = false; if (optedOut()) stop(); ask(); }); // they picked on the privacy page, or in another tab
    await begin(given);
  })();
}
async function begin(given) {
  if (!allowed()) return; try {
    if (!ids) { const r = given ? null : await fetch('count.json', { cache: 'no-store' }); ids = given || (r.ok ? await r.json() : {}); }
    ask();
    if (ids.posthog && !hog) {
      const { default: posthog } = await import('../vendor/posthog.js'); if (hog || !allowed()) return;
      posthog.init(ids.posthog.token, {
        api_host: ids.posthog.host, defaults: '2026-08-30', before_send: clean, person_profiles: 'identified_only', persistence: inUS() ? 'localStorage' : 'memory', // no cookie either way
        autocapture: false, capture_pageview: false, capture_pageleave: true, // its click tracking would send what's written on the buttons, like courses near you
        disable_session_recording: true, disable_surveys: true, capture_heatmaps: false, capture_dead_clicks: false, capture_exceptions: false, capture_performance: false, rageclick: false, advanced_disable_flags: true, disable_external_dependency_loading: true,
      });
      hog = posthog; hog.capture('$pageview');
    }
  } catch { /* no signal, or a blocker: the app doesn't need this */ }
  flush();
}
