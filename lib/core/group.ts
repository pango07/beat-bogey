// Playing with friends: one scorecard for everyone, kept on one phone or on several at once. No browser APIs: the server uses this file too.
// A group: { id, course, day, at, pars?: { v: [...], t }, plan?: { nine?, from?, t }, players: { p1: { name, at, by, t, gone? } }, scores: { p1: { hole: [strokes, t] } } }.
// t is when that one thing was last changed, in ms. Two copies are put together one player and one score at a time, and the newer one wins,
// so phones can change things with no signal, in any order, and still end up with the same card. Strokes of 0 mean a score was cleared.
// `by` is the phone that keeps a player's score, a random number made for that group.
import { parsOk, place, tally } from './rounds.ts';
import { neat as holesOk, span } from './setup.ts';

export const MOST = 8, NAME = 14, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LONG = 6;
const ID = /^[\w-]{4,64}$/, DAY = /^20\d\d-\d{1,2}-\d{1,2}$/;

/** Strokes on a hole, and when that was last changed. */
type Score = [strokes: number, t: number];
type Player = { name?: string; at?: number; by?: string; t: number; gone?: boolean };
export type Group = { id: string; course: string; day: string; at: number; pars?: { v: number[]; t: number }; plan?: { nine?: number; from?: number; t: number }; players: Record<string, Player>; scores: Record<string, Record<string, Score>> };

/** A name as it goes on the card: one line, no more than fits. */
export const neat = (s) => Array.from(String(s ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, NAME).join('').trim();
/** A code as somebody typed it, or null. Nothing in it looks like something else: no O or 0, no I or 1. */
export const codeOf = (s) => { const c = String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === LONG && [...c].every((x) => LETTERS.includes(x)) ? c : null; };
/** Easier to read out: K7R M2P. */
export const spaced = (c) => `${c.slice(0, 3)} ${c.slice(3)}`;
export const makeCode = (random) => Array.from({ length: LONG }, () => LETTERS[random(LETTERS.length)]).join('');

/** A putting game, not a round: the putts go where the strokes would. Only the iPhone app plays those, and what the game is goes in its id. */
export const isPutts = (g) => /^putt-/.test(g.id);

/** The same thing always gives the same text, whatever order its parts are in. */
export const flat = (v) => (v && typeof v === 'object' ? (Array.isArray(v) ? `[${v.map(flat)}]` : `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${k}:${flat(v[k])}`)}}`) : JSON.stringify(v));

/** What a group is without what only this phone knows, checked and trimmed, or null. Somebody else's phone wrote it. courses: as for rounds.ts clean(). */
export function clean(g, courses, now) {
  const c = g && courses.find((x) => x.id === g.course); if (!c || typeof g.id !== 'string' || !/^[\w-]{8,64}$/.test(g.id) || !DAY.test(g.day) || !(g.at > 1.6e12 && g.at < now + 2 * 86400e3)) return null;
  const holes = c.pars?.length ?? c.holes, time = (t) => (t > 0 ? Math.min(Math.round(t), now + 60e3) : 0), out = { id: g.id, course: g.course, day: g.day, at: Math.round(g.at), players: {}, scores: {} } as Group;
  if (parsOk(g.pars?.v, holes) && time(g.pars.t)) out.pars = { v: [...g.pars.v], t: time(g.pars.t) }; if (time(g.plan?.t)) out.plan = { ...holesOk(g.plan, holes), t: time(g.plan.t) };
  for (const [id, p] of Object.entries(g.players && typeof g.players === 'object' ? g.players : {}).slice(0, 40)) {
    if (!ID.test(id) || !p || !time(p.t)) continue; if (p.gone) { out.players[id] = { gone: true, t: time(p.t) }; continue; } // nothing else is kept about someone who left
    const name = neat(p.name); if (!name || !ID.test(p.by) || !time(p.at)) continue; out.players[id] = { name, at: time(p.at), by: p.by, t: time(p.t) };
    const mine = {}; for (const [h, s] of Object.entries(g.scores?.[id] || {})) if (+h >= 1 && +h <= holes && Number.isInteger(+h) && Array.isArray(s) && Number.isInteger(s[0]) && s[0] >= 0 && s[0] <= 25 && time(s[1])) mine[+h] = [s[0], time(s[1])];
    if (Object.keys(mine).length) out.scores[id] = mine;
  }
  return Object.values(out.players).some((p) => !p.gone) ? out : null;
}

const newer = (a, b, t) => (!a ? b : !b ? a : t(a) !== t(b) ? (t(a) > t(b) ? a : b) : flat(a) >= flat(b) ? a : b); // a tie goes the same way on every phone
/** Two copies of one group put together. Neither changes. */
export function merge(a, b) {
  const out = { ...a, players: {}, scores: {} }, pars = newer(a.pars, b.pars, (x) => x.t), plan = newer(a.plan, b.plan, (x) => x.t); if (pars) out.pars = pars; if (plan) out.plan = plan;
  for (const id of new Set([...Object.keys(a.players), ...Object.keys(b.players)])) {
    const p = (out.players[id] = newer(a.players[id], b.players[id], (x) => x.t)); if (p.gone) continue;
    const x = a.scores[id] || {}, y = b.scores[id] || {}, s = {}; for (const h of new Set([...Object.keys(x), ...Object.keys(y)])) s[h] = newer(x[h], y[h], (q) => q[1]); if (Object.keys(s).length) out.scores[id] = s;
  }
  // Two people can join at the same moment, one on each phone. Everybody drops the same ones.
  for (const [id] of Object.entries(out.players).filter(([, p]) => !p.gone).sort(inOrder).slice(MOST)) { delete out.players[id]; delete out.scores[id]; }
  return out;
}
const inOrder = ([i, a], [j, b]) => a.at - b.at || (i < j ? -1 : 1);

/** Everyone in it, whoever's phone this is first, then in the order they came. */
export const people = (g, me?) => Object.entries(g.players).filter(([, p]) => !p.gone).sort(inOrder).map(([id, p]) => ({ id, ...p })).sort((a, b) => +(b.id === me) - +(a.id === me));
/** One player's scores as a round has them: { hole: strokes }. */
export const scoresOf = (g, id) => Object.fromEntries(Object.entries(g.scores[id] || {}).filter(([, s]) => s[0]).map(([h, s]) => [h, s[0]]));
/** The first and last hole on the card. */
export const holes = (g, n) => span(g.plan, n, ...people(g).map((p) => scoresOf(g, p.id)));
/** Changes one score. Always later than what's there, even on a phone whose clock is slow. */
export function put(g, id, hole, strokes, now) { const s = (g.scores[id] ||= {}); s[hole] = [strokes || 0, Math.max(now, (s[hole]?.[1] || 0) + 1)]; }
export function change(g, id, what, now) { g.players[id] = { ...g.players[id], ...what, t: Math.max(now, (g.players[id]?.t || 0) + 1) }; if (what.gone) { g.players[id] = { gone: true, t: g.players[id].t }; delete g.scores[id]; } }
/** Whose score this phone still has to ask for on a hole. */
export const missing = (g, hole, by, me) => people(g, me).filter((p) => p.by === by && !g.scores[p.id]?.[hole]?.[0]);

/** Who's ahead, by strokes over par so far, so someone two holes behind still compares. No scores yet comes last. */
export function standing(g, pars, me) {
  const rows = people(g, me).map((p) => ({ id: p.id, name: p.name, ...tally(scoresOf(g, p.id), pars), holes: 0 })); for (let h = 1; h <= pars.length; h++) { const w = holeWon(g, h); if (w?.ids.length === 1) rows.find((r) => r.id === w.ids[0]).holes++; }
  const on = rows.filter((r) => r.thru).sort((a, b) => a.over - b.over || b.thru - a.thru); return [...place(on, (a, b) => a.over === b.over), ...rows.filter((r) => !r.thru).map((r) => ({ ...r, place: '' }))];
}
/** Who had the lowest score on a hole, once everyone has one. More than one is a tie. */
export function holeWon(g, hole) {
  const all = people(g).map((p) => [p.id, g.scores[p.id]?.[hole]?.[0]]); if (all.length < 2 || all.some(([, s]) => !s)) return null;
  const low = Math.min(...all.map(([, s]) => s)); return { low, ids: all.filter(([, s]) => s === low).map(([id]) => id) };
}
const list = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** The hole in words, or '' until everyone's in. */
export function holeSays(g, hole, me) {
  const w = holeWon(g, hole); if (!w) return ''; if (w.ids.length > 1) return `Hole ${hole} is tied`;
  return w.ids[0] === me ? `You win hole ${hole}` : `${g.players[w.ids[0]].name} wins hole ${hole}`;
}
/** How it stands in words. `over` once this player's round is done: it's only a win when everyone who played is in. */
export function says(rows, me, over) {
  const on = rows.filter((r) => r.thru), who = (r) => (r.id === me ? 'You' : r.name), mine = on.find((r) => r.id === me); if (!on.length) return 'No scores yet'; if (on.length < 2) return rows.length > 1 ? `Waiting for ${list(rows.filter((r) => !r.thru).map(who))}` : '';
  const top = on.filter((r) => r.over === on[0].over), done = over && on.every((r) => r.thru === on[0].thru), next = on[top.length], by = next && next.over - top[0].over, s = (r) => (r.id === me ? '' : 's');
  if (top.length === on.length) return done ? 'All tied' : 'All level'; if (top.length > 1) return `${list(top.map(who))} ${done ? 'tied for the win' : 'share the lead'}`;
  const back = mine && !top.includes(mine) ? mine.over - top[0].over : 0; if (done) return `${who(top[0])} won by ${by}`;
  return back ? `${top[0].name} lead${s(top[0])}, you’re ${back} back` : `${who(top[0])} lead${s(top[0])} by ${by}`;
}
/** A few words for the corner of the hole screen. */
export function brief(rows, me) {
  const on = rows.filter((r) => r.thru), mine = on.find((r) => r.id === me); if (!mine || on.length < 2) return ''; const best = Math.min(...on.filter((r) => r !== mine).map((r) => r.over)), d = best - mine.over;
  return d > 0 ? `${d} ahead` : d < 0 ? `${-d} back` : 'Tied for first';
}
/** What came in from other phones: [{ id, hole, strokes }], only scores that are different now. */
export function fresh(before, after) {
  const out = []; for (const p of people(after)) { const a = scoresOf(before, p.id), b = scoresOf(after, p.id); for (const h of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[h] !== b[h]) out.push({ id: p.id, hole: +h, strokes: b[h] || 0 }); } return out;
}
