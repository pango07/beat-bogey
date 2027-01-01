// Courses people ask for: telling which course somebody means, however they spell it, and putting the most wanted first.
// Plain logic, used by the app and by the server, so both agree. docs/REQUESTS.md says how it all fits together.
import { miles } from './library.ts';

/** How many one phone can have open, and how long a name can be. */
export const MOST = 30, LONGEST = { name: 60, city: 60 };
const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9#]+/g, ' ').trim();
/** Words that half of all courses have, so "Pelican Hill" and "The Pelican Hill Golf Club" are one course. */
const FILLER = new Set('the a at of and golf course courses club country cc gc links resort'.split(' ')), one = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
/** What's left of a name without those words. "The Golf Club" keeps all of it, because it has nothing else. */
export const core = (name) => { const all = plain(name).split(' ').filter(Boolean), w = all.filter((x) => !FILLER.has(x)); return (w.length ? w : all).map(one).join(' '); };

const STATES = Object.fromEntries('AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,PR Puerto Rico,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming,AB Alberta,BC British Columbia,MB Manitoba,NB New Brunswick,NL Newfoundland,NS Nova Scotia,ON Ontario,PE Prince Edward Island,QC Quebec,SK Saskatchewan,NT Northwest Territories,YT Yukon,NZ New Zealand'.split(',').map((s) => [plain(s.slice(3)), s.slice(0, 2)]));
const CODES = new Set(Object.values(STATES));
/** "Reno, Nevada", "reno nv" or just "NV": the town and the state, as far as they're there. */
export function place(text) {
  const w = plain(text).split(' ').filter(Boolean); if (!w.length) return { town: '', state: '' };
  for (let n = Math.min(4, w.length); n; n--) { const end = w.slice(-n).join(' '), state = STATES[end] || (n === 1 && CODES.has(end.toUpperCase()) && end.toUpperCase()); if (state) return { town: w.slice(0, -n).join(' '), state }; }
  return { town: w.join(' '), state: '' };
}
/** One spelling's own key. What's the same course gets worked out later, in rank(), so nothing is lost if that gets smarter. */
export const keyOf = (r) => `${plain(r.name).slice(0, 80)}|${plain(r.city || '').slice(0, 80)}`;

const line = (v, most) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim() : '').slice(0, most).trim();
/** A name and a town, checked: { name, city }, or { wrong: a line to show }. Links, emails and phone numbers aren't courses. */
export function check(r) {
  const name = line(r?.name, LONGEST.name), city = line(r?.city, LONGEST.city);
  if ((name.match(/\p{L}|\d/gu) || []).length < 2) return { wrong: 'Type the name of the course.' };
  if (/[<>@]|https?:|www\.|\.(com|net|org|io)\b/i.test(name + ' ' + city) || /\d{5,}|\d{3}[ .-]\d{3,4}/.test(name + ' ' + city)) return { wrong: 'Just the course’s name and town, please.' };
  return { name, city };
}

/** An email address somebody typed, tidied, or '' when it can't be one. */
export function mail(v) { const s = typeof v === 'string' ? v.trim() : ''; return s.length < 255 && /^[^\s@<>(),;:"[\]\\\p{C}]{1,64}@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/iu.test(s) && !/\.\.|^\.|\.@/.test(s) ? s : ''; }

/** How many letters apart two words are, giving up past `most`. Two letters the wrong way round is one slip. */
function apart(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1; let before = [], row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? before[j - 2] + 1 : 99); low = Math.min(low, next[j]); }
    if (low > most) return most + 1; before = row; row = next;
  }
  return row[b.length];
}
/** A slip in a long word is a typo. In a short one it's another word, and north and south stay two courses. */
const slips = (w) => (/\d/.test(w) ? 0 : w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0), sameWord = (a, b) => a === b || apart(a, b, Math.min(slips(a), slips(b))) <= Math.min(slips(a), slips(b));
/** Two names without their filler: the same but for spacing or a typo. */
export function alike(a, b) { if (a === b || a.replace(/ /g, '') === b.replace(/ /g, '')) return true; const x = a.split(' '), y = b.split(' '); return x.length === y.length && x.every((w, i) => sameWord(w, y[i])); }

/** The lists, ready for looking things up. wait and ready are { name, city, lat, lon } rows. */
export class Known {
  declare cores: any; declare exact: any; declare states: any; declare towns: any;
  constructor(ready, wait) {
    this.exact = new Map(); this.cores = new Map(); this.states = new Map(); this.towns = new Map(); const byName = new Map(); for (const c of ready) byName.set(c.name, [...(byName.get(c.name) || []), c]);
    const drawn = (w) => (byName.get(w.name) || []).some((c) => miles(c, w) < 2); // in the app since the waiting list was made, like still() in library.ts
    for (const [list, open] of [[wait.filter((w) => !drawn(w)), false], [ready, true]]) for (const c of list) {
      const k = keyOf(c), e = { ...c, open, key: k, core: core(c.name), at: place(c.city) }, had = this.exact.get(k); if (!had || (had.open && !open)) this.exact.set(k, e);
      for (const [map, by] of [[this.cores, e.core.replace(/ /g, '')], [this.states, e.at.state], [this.towns, e.at.town]]) if (map.has(by)) map.get(by).push(e); else map.set(by, [e]);
    }
  }
  /** Which listed course somebody means, or null. Only when there's no doubt: the right name in the right state, and just one of them. */
  match(r) {
    const hit = this.exact.get(keyOf(r)); if (hit) return hit; const at = place(r.city || ''), c = core(r.name), fits = (list) => { const l = list.filter((e) => !at.state || e.at.state === at.state), near = at.town ? l.filter((e) => e.at.town === at.town) : []; const pick = near.length ? near : l; return new Set(pick.map((e) => e.key)).size === 1 ? pick[0] : null; };
    const same = this.cores.get(c.replace(/ /g, '')); if (same) return fits(same); if (!at.state) return at.town ? null : this.town(r.name, c); // too many courses in the country to guess from a typo alone
    return fits((this.states.get(at.state) || []).filter((e) => alike(c, e.core)));
  }
  /** Somebody typed only a town, like "Ellijay", where the course goes by another name. Only when that town has one course on our lists, and no course anywhere else has the word in its name. */
  town(name, c) {
    const t = plain(name), l = this.towns.get(t) || this.towns.get(c) || [], w = c.replace(/ /g, ''); if (w.length < 5 || new Set(l.map((e) => e.key)).size !== 1) return null;
    for (const [k, es] of this.cores) if (k.includes(w) && es.some((e) => e.key !== l[0].key)) return null; return l[0];
  }
}

/** What somebody may have meant when a search finds nothing. Every word has to be close to one in the name or the town, and the nearest courses come first. */
export function close(list, text, here, most = 3) {
  const at = place(text), want = (at.town && at.state ? `${at.town} ${at.state.toLowerCase()}` : plain(text)).split(' ').filter((w) => w && !FILLER.has(w)); if (!want.length || want.join('').length < 4) return [];
  const got = list.filter((c) => { const has = (c.near ||= plain(`${c.name} ${c.city}`).split(' ')); return want.every((w) => has.some((x) => x.startsWith(w) || (slips(w) && x.length >= w.length - 1 && (sameWord(w, x) || (x.length > w.length && sameWord(w, x.slice(0, w.length))))))) || (want.join('').length > 5 && has.join('').includes(want.join(''))); });
  return (here ? got.sort((a, b) => miles(a, here) - miles(b, here)) : got).slice(0, most);
}

/**
 * The most wanted first. rows: { key, name, city, who: [numbers], last }, one for each spelling. off: keys the owner took off.
 * Spellings of one course are put together and everyone counts once. Courses that can be played by now are left out.
 * A row with `listed` is on our own list, under our own name. Without it, the name is what somebody typed.
 */
export function rank(rows, known, off = new Set()) {
  const groups = new Map(), typed = [];
  const add = (id, r, more) => { const g = groups.get(id) || { ...more, keys: [], who: new Set(), last: 0, names: new Map() }; groups.set(id, g); g.keys.push(r.key); for (const w of r.who) g.who.add(w); g.last = Math.max(g.last, r.last || 0); g.names.set(r.name, (g.names.get(r.name) || 0) + r.who.length); return g; };
  for (const r of rows) { const m = known.match(r); if (m?.open) continue; if (m) add(`= ${m.key}`, r, { listed: true, name: m.name, city: m.city, lat: m.lat, lon: m.lon, code: m.code }); else if (!off.has(r.key)) typed.push({ ...r, core: core(r.name), at: place(r.city || '') }); }
  const made = []; for (const r of typed.sort((a, b) => b.who.length - a.who.length || (a.key < b.key ? -1 : 1))) {
    // the same name in the same place, and not in two states or two towns
    const same = made.find((x) => alike(x.core, r.core) && x.at.state === r.at.state && (!x.at.town || !r.at.town || alike(x.at.town, r.at.town)));
    const t = same || { id: `? ${r.key}`, core: r.core, at: { ...r.at }, city: r.city }; if (!same) made.push(t); else if (!t.at.town && r.at.town) { t.at = { ...r.at }; t.city = r.city; } t.g = add(t.id, r, { listed: false });
  }
  for (const t of made) { t.g.name = [...t.g.names].sort((a, b) => b[1] - a[1])[0][0]; t.g.city = t.city; }
  return [...groups.values()].map(({ who, names, ...g }) => ({ ...g, players: who.size })).sort((a, b) => b.players - a.players || b.last - a.last || (a.name < b.name ? -1 : 1));
}
