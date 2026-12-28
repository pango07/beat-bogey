// How far you really hit each club, worked out from the shots measured on the course. No browser APIs. docs/HITTING.md says why it's done this way.
//
// A stored shot knows both its ends and, if you said, its club. It doesn't know what you meant to do. So a club's number is the middle one of
// its full shots, and shots that can't have been full ones are left out and counted on the side, never quietly.
import { CLUBS, nameOf } from './clubs.ts';
import { apart, lengths } from './shots.ts';

/** Yards a fair amateur gets. Only used to guess which club to offer first, until you have numbers of your own. Never shown. */
const PLAIN = { Driver: 215, '3 wood': 195, '5 wood': 183, '7 wood': 172, '3 hybrid': 180, '4 hybrid': 172, '5 hybrid': 163, '3 iron': 175, '4 iron': 167, '5 iron': 158, '6 iron': 149, '7 iron': 139, '8 iron': 128, '9 iron': 116, 'Pitching wedge': 104, 'Gap wedge': 90, 'Sand wedge': 76, 'Lob wedge': 60 };
const USUAL_BAG = ['Driver', '3 wood', '5 wood', '4 hybrid', '5 iron', '6 iron', '7 iron', '8 iron', '9 iron', 'Pitching wedge', 'Gap wedge', 'Sand wedge'];
export const GROUPS = [['Woods and hybrids', CLUBS.slice(1, 7)], ['Irons', CLUBS.slice(7, 14)], ['Wedges', CLUBS.slice(14)]];
const LONG = new Set(CLUBS.slice(0, 7));

export const TOUCH = 50;    // yards to the green: closer than this nobody makes a full swing
export const ENOUGH = 5;    // full shots before a club has a number to go by
const SHORT = 0.7, DOUBLE = 1.3, PART = 0.75; // against your good ones: shorter was a mishit or a punch, longer was two shots measured as one. PART: a target this much closer than your typed yards is a part swing
const middle = (l) => { const n = l.length; return n ? (l[(n - 1) >> 1] + l[n >> 1]) / 2 : 0; };
const at = (l, q) => l[Math.round(q * (l.length - 1))];

/**
 * Every measured shot, oldest first: { yards, club: name or null, tee, to, about, skip, hole, i, at, day, course, round }.
 * shots: what gg.shots holds. parsOf(course, round id) gives [par, ...] or null.
 * tee: a tee shot on a par 4 or 5. to: yards from where it was hit to the green, when the hole was finished, or null.
 * open: nobody tapped on the green there, so the shot that got there is missing and the ones that fell short aren't.
 */
export function hits(shots, parsOf) {
  const out = []; for (const s of [...shots].sort((a, b) => a.at - b.at)) {
    let pars = null; try { pars = parsOf(s.course, s.round); } catch { /* a course that's gone */ }
    for (const [n, L] of Object.entries(s.holes || {})) { const end = L.done ? L.s.at(-1) : null, open = !end || !!((end[2] || 0) & 1); lengths(L).forEach((q, k) => out.push({ yards: q.yards, club: nameOf(q.club), tee: k === 0 && pars?.[+n - 1] >= 4, to: end && Math.round(apart(L.s[k], end)), about: q.about, skip: q.skip, open, hole: +n, i: k + 1, at: s.at, day: s.day, course: s.course, round: s.round })); }
  } return out;
}
/** The newest n rounds that have any shots. */
export const newest = (shots, n) => [...shots].filter((s) => Object.values(s.holes || {}).some((L) => L.s.length > 1)).sort((a, b) => a.at - b.at).slice(-n);

/** Why a shot can't say anything about its club: 'about' the app filled in an end, 'skip' you took it out, 'touch' it wasn't a full swing, 'open' only its misses were measured on that hole. A tee shot on a par 4 or 5 is measured either way. */
export const out = (h, typed) => (h.about ? 'about' : h.skip ? 'skip' : !h.tee && h.to !== null && (h.to < TOUCH || h.to < typed * PART) ? 'touch' : h.open && !h.tee ? 'open' : '');

/**
 * What a pile of shots with one club comes to: { n, yards, lo, hi, best, used, left: { short, touch, long, open } }.
 * yards is the middle one of the full shots. lo to hi holds the middle 60 in 100, once there are ENOUGH. most: nobody's farther than this with it.
 * known: what you usually get with it, from more shots than these. It judges a handful, where one bad shot can't be told from a good one.
 */
export function usual(list, { typed = 0, most = 400, known = 0 } = {}) {
  const left = { short: 0, touch: 0, long: 0, open: 0 }; let l = []; for (const h of list) { const w = out(h, typed); if (w === 'touch' || w === 'open') left[w]++; else if (!w) l.push(h); }
  l = l.filter((h) => h.yards <= most || !++left.long).sort((a, b) => a.yards - b.yards); const good = l.length < ENOUGH && known ? known : middle(l.slice(l.length >> 1).map((h) => h.yards)); // the better half says what a good one is
  l = l.filter((h) => out(h, good) !== 'touch' || !++left.touch); // and that says which swings were only part of one
  l = l.filter((h) => h.yards >= good * SHORT || !++left.short); if (l.length >= 4) { const m = middle(l.map((h) => h.yards)); l = l.filter((h) => h.yards <= m * DOUBLE || !++left.long); }
  const y = l.map((h) => h.yards), n = y.length; return { n, yards: n ? Math.round(middle(y)) : null, ...(n >= ENOUGH && { lo: at(y, 0.2), hi: at(y, 0.8) }), best: n ? y[n - 1] : null, used: new Set(l), left };
}
const most = (name, typed) => Math.max(PLAIN[name] * 1.7, (typed || 0) * 1.4);

/**
 * The page. typed: { name: yards } from My clubs. every: all your shots, when list is only some of them, like one round's.
 * drives: the driver, plus tee shots on par 4s and 5s that never got a club, which is all of them from before the app asked. A bag without a driver counts whichever wood or hybrid leaves the tee.
 * clubs: the rest, in the order they sit in a bag. bare: measured shots still without a club, tee shots included.
 */
export function hitting(list, typed: Record<string, number> = {}, every = null) {
  const whole = every && hitting(every, typed), known = (q) => (q?.n >= ENOUGH ? q.yards : 0);
  const none = Object.values(typed).some((v) => v > 0) && !(typed.Driver > 0) && !list.some((h) => h.club === 'Driver'), is = (h) => h.club === 'Driver' || (h.tee && (!h.club || (none && LONG.has(h.club))));
  const all = list.filter(is), drives = { ...usual(all, { most: most('Driver', typed.Driver), known: known(whole?.drives) || typed.Driver }), all }; drives.bare = [...drives.used].filter((h) => !h.club).length;
  const clubs = CLUBS.slice(1).map((name) => { const mine = list.filter((h) => h.club === name); return mine.length && { name, typed: typed[name] || null, all: mine, ...usual(mine, { typed: typed[name] || 0, most: most(name, typed[name]), known: known(whole?.clubs.find((c) => c.name === name)) || typed[name] }) }; }).filter((c) => c && (c.n || c.left.touch || c.left.short || c.left.long || c.left.open));
  return { drives, clubs, bare: list.filter((h) => !h.club && !h.about && !h.skip).length };
}

/** What the app thinks you get from each club: measured, or else typed in, or else a plain guess scaled to your drives. { name: yards } */
export function reckon(list, typed: Record<string, number> = {}) {
  const S = hitting(list, typed), mine: Record<string, number> = {}; for (const [n, y] of Object.entries(typed)) if (y > 0) mine[n] = y; for (const c of S.clubs) if (c.n >= ENOUGH || (c.n && !mine[c.name])) mine[c.name] = c.yards; const known = Object.values(typed).some((v) => v > 0);
  if (S.drives.n >= ENOUGH || !known) mine.Driver = S.drives.n >= 3 ? S.drives.yards : mine.Driver || PLAIN.Driver; if (known) return mine;
  const k = mine.Driver / PLAIN.Driver; for (const n of USUAL_BAG) mine[n] ??= Math.round(PLAIN[n] * k); return mine;
}
/**
 * The three clubs it most likely was, longest first. shot: { yards, tee, to: yards that were left to the green }. picked: the one tapped under This shot.
 * On the tee of a par 4 or 5 the driver is always one of them. A shot that came up short was still hit with a club for the whole way, so both distances count. Nobody hits a club much farther than it goes.
 */
export function guess(shot, bag, list = [], picked = null) {
  const names = CLUBS.filter((n) => bag[n] > 0), top = Math.max(...names.map((n) => bag[n])), used = {}; if (shot.tee) for (const h of list) if (h.tee && h.club) used[h.club] = (used[h.club] || 0) + 1;
  const cost = (n) => { const y = bag[n], d = shot.yards - y; let c = Math.min(Math.abs(d), shot.to && shot.to <= top + 10 ? Math.abs(shot.to - y) + 6 : 999) + Math.max(0, d - y * 0.12) * 2; if (n === picked) c -= 1e3; if (shot.tee) c -= n === 'Driver' ? 500 : (LONG.has(n) ? 15 : 0) + Math.min(40, (used[n] || 0) * 8); else if (n === 'Driver') c += 40; return c; };
  return [...names].sort((a, b) => cost(a) - cost(b)).slice(0, 3).sort((a, b) => CLUBS.indexOf(a) - CLUBS.indexOf(b));
}
