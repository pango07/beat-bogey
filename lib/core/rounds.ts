// Rounds, syncing them and ranking them. No browser APIs: the server uses this file too, and it moves to Kotlin with core/.
// A round: { id, course, day, at, scores: { hole: strokes }, done?, tee?: { rating, slope? }, pars?: [corrected pars],
// nine?, from? (setup.ts), skip?: true when it's left out of the handicap, hide?: true when it's off the leaderboard,
// share?: true once friends may see it, note?: a line to them with it, edited, synced? }. edited and synced are times in ms.
import { teeOk } from './handicap.ts';
import { half, neat } from './setup.ts';
import { noteOf } from './friends.ts';

/** The round being played here today, if any. A finished one is closed, so the next score starts another. */
export const current = (rounds, course, day) => rounds.findLast((r) => r.course === course && r.day === day && !r.done) || null;
export const unsaved = (rounds) => rounds.filter((r) => r.edited !== r.synced);
/** Rounds saved before accounts existed get an id and a time. */
export const upgrade = (rounds, id) => rounds.map((r) => (r.id ? r : { ...r, id: id(), edited: r.at }));

/** The server's full list laid over this device's. A round changed here since it was sent stays as it is and goes next time. */
export function merge(local, server) {
  const theirs = new Map<string, any>(server.map((r) => [r.id, r])), out = [];
  for (const r of local) {
    const s = theirs.get(r.id); theirs.delete(r.id);
    if (s && s.edited >= r.edited) out.push({ ...s, synced: s.edited }); else if (s) out.push({ ...r, synced: s.edited }); else if (r.edited !== r.synced) out.push(r); // else deleted on another device
  }
  for (const s of theirs.values()) out.push({ ...s, synced: s.edited });
  return out.sort((a, b) => a.at - b.at);
}

export const parsOk = (p, n) => Array.isArray(p) && p.length === n && p.every((v) => Number.isInteger(v) && v >= 3 && v <= 6);
const DAY = /^20\d\d-\d{1,2}-\d{1,2}$/;
/** A round from a device, checked and trimmed to known fields, or null. courses: every course there is or was, each with pars, or a hole count once it's gone. */
export function clean(r, courses, now) {
  const c = r && courses.find((x) => x.id === r.course); if (!c || typeof r.id !== 'string' || !/^[\w-]{8,64}$/.test(r.id) || !DAY.test(r.day) || !(r.at > 1.6e12 && r.at < now + 2 * 86400e3) || !(r.edited > 0)) return null;
  const holes = c.pars?.length ?? c.holes, scores = {}; for (const [h, v] of Object.entries(r.scores || {})) { if (!(+h >= 1 && +h <= holes && Number.isInteger(+h) && Number.isInteger(v) && v >= 1 && v <= 25)) return null; scores[+h] = v; }
  return { id: r.id, course: r.course, day: r.day, at: Math.round(r.at), scores, done: !!r.done, ...(teeOk(r.tee) && { tee: { rating: Math.round(r.tee.rating * 10) / 10, ...(r.tee.slope && { slope: r.tee.slope }) } }), ...(parsOk(r.pars, holes) && { pars: [...r.pars] }), ...neat(r, holes), ...(r.skip === true && { skip: true }), ...(r.hide === true && { hide: true }), ...(r.share === true && { share: true, ...(noteOf(r.note) && { note: noteOf(r.note) }) }), edited: Math.min(Math.round(r.edited), now + 60e3) };
}

/** Strokes, holes played and strokes over par. */
export function tally(scores, pars) {
  const h = Object.keys(scores).map(Number), total = h.reduce((s, n) => s + scores[n], 0); return { total, thru: h.length, over: total - h.reduce((s, n) => s + pars[n - 1], 0) };
}
/** Adds places: 1, T2, T2, 4. */
export function place(rows, same) {
  let at = 0; const nums = rows.map((r, i) => (i && same(r, rows[i - 1]) ? at : (at = i + 1))); return rows.map((r, i) => ({ ...r, place: `${nums.filter((n) => n === nums[i]).length > 1 ? 'T' : ''}${nums[i]}` }));
}
/** Everyone's rounds at one course into its boards, without the ones they keep off it. rounds carry { user, name }. */
export function boards(rounds, pars, day, year) {
  const live = rounds.filter((r) => !r.hide && Object.keys(r.scores).length).map((r) => ({ ...r, ...tally(r.scores, pars), nine: half(r, pars.length, r.scores) })), row = (r) => ({ user: r.user, name: r.name, total: r.total, thru: r.thru, over: r.over, day: r.day, ...(r.nine && { nine: r.nine }) });
  const each = (list, better) => { const m = new Map(); for (const r of list) if (!m.has(r.user) || better(r, m.get(r.user))) m.set(r.user, r); return [...m.values()]; };
  const today = each(live.filter((r) => r.day === day), (a, b) => a.at > b.at).sort((a, b) => a.over - b.over || b.thru - a.thru);
  const best = each(live.filter((r) => r.thru === pars.length), (a, b) => a.total < b.total || (a.total === b.total && a.at < b.at)).sort((a, b) => a.total - b.total || a.at - b.at);
  const holes = pars.map((par, i) => { const h = live.filter((r) => r.scores[i + 1]), low = h.length ? Math.min(...h.map((r) => r.scores[i + 1])) : null, by = new Map(h.filter((r) => r.scores[i + 1] === low).map((r) => [r.user, r.name])); return { hole: i + 1, par, low, users: [...by.keys()], names: [...by.values()] }; });
  const under = new Map<string, { user: string; name: string; birdies: number; rounds: number }>(); for (const r of live.filter((r) => r.day.startsWith(`${year}-`))) { const u = under.get(r.user) || { user: r.user, name: r.name, birdies: 0, rounds: 0 }; u.rounds++; u.birdies += Object.entries(r.scores).filter(([n, v]) => v < pars[+n - 1]).length; under.set(r.user, u); }
  return {
    today: place(today.map(row), (a, b) => a.over === b.over), best: place(best.map(row), (a, b) => a.total === b.total), holes,
    birdies: place([...under.values()].sort((a, b) => b.birdies - a.birdies || a.rounds - b.rounds), (a, b) => a.birdies === b.birdies),
  };
}
