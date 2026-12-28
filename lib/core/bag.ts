// Which yards the app goes by for each club, and which club a shot asks for. No browser APIs: this moves to Kotlin with core/. docs/COACH.md has the why.
//
// Typed yards are how far a club flies. Measured yards are where the ball stopped, roll included. The two are never mixed up:
// a tip compares where the ball stops, and anything that has to be flown over is held against the flight, which for a measured club is its yards less the roll.
import { CLUBS } from './clubs.ts';
import { ENOUGH, hitting } from './hitting.ts';

/** How much of a shot is roll, on ordinary ground. Rough on purpose, and a bit high, so a carry over water is never a close call. */
const ROLL = { Driver: 0.1, '3 wood': 0.09, '5 wood': 0.08, '7 wood': 0.07, '3 hybrid': 0.08, '4 hybrid': 0.07, '5 hybrid': 0.07, '3 iron': 0.08, '4 iron': 0.08, '5 iron': 0.07, '6 iron': 0.06, '7 iron': 0.06, '8 iron': 0.05, '9 iron': 0.04, 'Pitching wedge': 0.03, 'Gap wedge': 0.03, 'Sand wedge': 0.02, 'Lob wedge': 0.02 };
const LONG = new Set(CLUBS.slice(0, 4)), family = (n) => (LONG.has(n) ? 0 : 1); // how you hit your driver says nothing about your 7 iron
const SPARE = 4;   // yards to spare over anything that has to be flown over
const LOW = 0.7, HIGH = 1.15; // a club you typed never moves further than this to match the ones that were measured

/**
 * Your bag the way the app should count on it, longest first: [{ name, yards, carry, stop, from, typed? }].
 * yards: what a tip goes by. carry: how far it flies. stop: where it ends up. from: 'real' measured from at least ENOUGH full shots, 'typed',
 * or 'about', typed but moved by as much as your measured clubs came out different.
 * list: every measured shot, from hits(). real: false goes by what was typed only.
 */
export function bagFor(list, typed: Record<string, number> = {}, real = true) {
  const said = CLUBS.filter((n) => typed[n] > 0), S = real && list.length ? hitting(list, typed) : null, got: Record<string, number> = {};
  if (S) { for (const c of S.clubs) if (c.n >= ENOUGH) got[c.name] = c.yards; if (S.drives.n >= ENOUGH && (typed.Driver > 0 || !said.length || list.some((h) => h.club === 'Driver'))) got.Driver = S.drives.yards; }
  const both = said.filter((n) => got[n]).map((n) => ({ n, y: typed[n], k: Math.max(LOW, Math.min(HIGH, got[n] / (typed[n] * (1 + ROLL[n])))) }));
  return CLUBS.filter((n) => got[n] || typed[n] > 0).map((name) => {
    const r = ROLL[name], t = typed[name] || 0, one = (yards, from) => ({ name, yards, carry: Math.round(Math.min(yards * (1 - r), from === 'real' && t ? t : 1e3)), stop: yards, from, ...(t && { typed: t }) });
    if (got[name]) return one(got[name], 'real');
    const near = both.filter((b) => family(b.n) === family(name)).sort((a, b) => Math.abs(a.y - t) - Math.abs(b.y - t)), up = near.find((b) => b.y >= t), down = near.find((b) => b.y <= t);
    if (!near.length) return { name, yards: t, carry: t, stop: Math.round(t * (1 + r)), from: 'typed', typed: t };
    const k = up && down && up !== down ? down.k + ((up.k - down.k) * (t - down.y)) / (up.y - down.y || 1) : near[0].k; return one(Math.round(t * (1 + r) * k), 'about');
  }).sort((a, b) => b.yards - a.yards);
}

/** Clubs a plan needs before it's worth anything. */
export const PLENTY = 4;

/**
 * The club for a shot: { club, over? }. yards: what the shot plays, hill and wind in it. null when it's past your longest, or a touch shot.
 * over: [{ kind, yards }] what lies across the way, yards being what it takes to fly over it, on the same count. back: the back edge of the green, when that's where you're going.
 * If the closest club wouldn't fly over it, the shortest one that does and still stays on the green is taken, and over says what for. With none, over.no is true.
 */
export function tip(bag, yards, { over = [], back = 0 }: { over?: { kind: string; yards: number }[]; back?: number } = {}) {
  if (!bag.length || yards > bag[0].yards + 10 || yards < bag.at(-1).yards * 0.6) return null;
  const club = bag.reduce((b, c) => (Math.abs(c.yards - yards) < Math.abs(b.yards - yards) ? c : b)), most = over.reduce((a, o) => (o.yards > (a?.yards || 0) ? o : a), null);
  if (!most || club.carry >= most.yards + SPARE) return { club };
  const need = most.yards + SPARE, up = [...bag].reverse().find((c) => c.carry >= need && c.yards <= Math.max(back, yards) + 10); return { club: up || club, over: { ...most, yards: need, first: club.name, ...(!up && { no: true }) } };
}
