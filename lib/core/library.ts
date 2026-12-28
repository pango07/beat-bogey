// The course library: thousands of courses you can search, each saved only when you ask for it.
// The app ships with a short list of its own. The long list is fetched once and kept, so searching works with no signal.
// Format: docs/COURSE_FORMAT.md, "golflibrary/1".

/** The last part of a course's place: a US state, a Canadian province, or a country's name. */
export const region = (city) => city.split(', ').pop();
const PROVINCES = { AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick', NL: 'Newfoundland and Labrador', NS: 'Nova Scotia', NT: 'Northwest Territories', NU: 'Nunavut', ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Quebec', SK: 'Saskatchewan', YT: 'Yukon' };
/** The National Weather Service covers the US and nowhere else. */
export const forecasts = (c) => { const r = region(c.city); return r.length === 2 && !PROVINCES[r]; };
/** One line of the long list, in the shape the rest of the app uses. */
export function expand([id, name, city, lat, lon, pars, yards, flight, kb, v, access, lacks], base = '') {
  const p = Array.from(pars, Number);
  return { id, name, city, lat, lon, pars: p, par: p.reduce((a, b) => a + b, 0), yards, flight: String(flight).replace('-', ' to '), kb, v: [v], scene: id, lib: true, base, ...(access ? { access } : {}), ...(lacks ? { lacks } : {}), ...(/\bn$/.test(lacks || '') ? { open: true } : {}) };
}
/** Every course that plays. The ones the player numbers have a list of their own, `open`, because versions of the app from before them can't play those. */
export const rows = (json) => [...json.courses, ...(json.open || [])];
/** Why a course can't be saved yet, in the player's words. */
export const REASONS = {
  holes: 'The map doesn’t have its holes drawn yet.', numbers: 'The map doesn’t say which hole is which yet.', greens: 'The map is missing some of its greens.',
  par: 'The map doesn’t give every par yet.', survey: 'There’s no detailed height survey of its greens yet.', check: 'It didn’t pass the checks yet.',
};
export const waiting = ([name, city, lat, lon, why], i) => ({ id: `waiting-${i}`, name, city, lat, lon, why: REASONS[why] || REASONS.check });
/** The waiting list without the courses that have been drawn by hand since it was made. */
export const still = (wait, courses) => wait.filter((w) => !courses.some((c) => c.name === w.name && miles(c, w) < 2));

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '');
/** Every word has to start some word of the name, the city, the state or the country. */
export function find(list, text) {
  const want = plain(text).split(/[\s,.-]+/).filter(Boolean); if (!want.length) return list;
  return list.filter((c) => { const words = (c.words ||= ' ' + plain(`${c.name} ${c.city} ${PROVINCES[region(c.city)] ? `${PROVINCES[region(c.city)]} Canada` : ''}`).replace(/[\s,.()/&-]+/g, ' ')); return want.every((w) => words.includes(' ' + w)); });
}
/** Good to a mile nearby, and across the date line too. Far away it's a true great circle, since a flat map would put New Zealand much too far. */
export function miles(c, here) {
  const r = Math.PI / 180, a = Math.sin(((c.lat - here.lat) * r) / 2) ** 2 + Math.cos(c.lat * r) * Math.cos(here.lat * r) * Math.sin(((c.lon - here.lon) * r) / 2) ** 2;
  return 7917.6 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** Nearest first when we know where you are, or else by name. Ready courses come before ones that aren't, unless you searched. */
export function order(list, here) {
  const d = here ? new Map<any, number>(list.map((c) => [c, miles(c, here)])) : null;
  return [...list].sort((a, b) => (d ? d.get(a) - d.get(b) : 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

const DAY = 864e5;
/** Courses that came in one at a time lately, newest first. tools/build_index.py writes `added` when it first sees a course. The library's big batches have none, or they'd bury these. */
export const recent = (list, now, days = 60) => list.filter((c) => c.added && now - Date.parse(c.added) < days * DAY).sort((a, b) => Date.parse(b.added) - Date.parse(a.added) || (a.name < b.name ? -1 : 1));
/** "Added today", by the calendar where the player is. */
export function addedOn(c, now) {
  const at = new Date(c.added), day = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY), ago = day(new Date(now)) - day(at);
  return ago <= 0 ? 'Added today' : ago === 1 ? 'Added yesterday' : `Added ${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}

/** The server's guess at the area, or null when it has none or the nearest course is so far off that the guess is no help, like abroad. */
export function area(guess, list) {
  if (!Number.isFinite(guess?.lat) || !Number.isFinite(guess?.lon) || !list.some((c) => miles(c, guess) < 100)) return null;
  return { lat: guess.lat, lon: guess.lon, city: typeof guess.city === 'string' ? guess.city : '' };
}

const STORE = 'golf-library', URLS = { ready: 'library/catalog.json', wait: 'library/waiting.json' };
export class Library {
  declare ready: any; declare state: any; declare wait: any;
  constructor() { this.ready = []; this.wait = []; this.state = 'none'; }
  take(key, json) {
    if (json.format !== 'golflibrary/1') throw new Error('not a course library');
    if (key === 'ready') this.ready = rows(json).map((r) => expand(r, json.base)); else this.wait = json.courses.map(waiting);
  }
  /** The copy kept on this device first, then a fresh one when there's signal. changed() runs after each that brings something new. */
  async load(changed) {
    let store = null; try { store = await caches.open(STORE); } catch { /* private browsing */ }
    for (const key of ['ready', 'wait']) {
      const had = await store?.match(URLS[key]).catch(() => null); let tag = null;
      if (had) { try { tag = had.headers.get('x-tag'); this.take(key, await had.json()); this.state = 'kept'; changed(); } catch { tag = null; } }
      try {
        const r = await fetch(URLS[key], { cache: 'no-cache', credentials: 'same-origin' }); if (!r.ok || r.redirected || !/json/.test(r.headers.get('content-type'))) throw new Error('no list');
        const now = r.headers.get('etag'); if (now && now === tag) { this.state = 'fresh'; continue; }
        const text = await r.text(); this.take(key, JSON.parse(text)); this.state = 'fresh'; await store?.put(URLS[key], new Response(text, { headers: { 'content-type': 'application/json', 'x-tag': now || '' } })).catch(() => {}); changed();
      } catch { if (this.state === 'none') this.state = 'missing'; }
    }
    changed();
  }
}
