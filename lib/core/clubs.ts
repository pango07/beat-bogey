// Your clubs, called shots and scores. No browser APIs: this gets ported to Kotlin with the rest of core/.
import { YARD, dist } from './geo.ts';
import { playsLike } from './yardage.ts';
import { windOnShot } from './wind.ts';

export const CLUBS = ['Driver', '3 wood', '5 wood', '7 wood', '3 hybrid', '4 hybrid', '5 hybrid', '3 iron', '4 iron', '5 iron', '6 iron', '7 iron', '8 iron', '9 iron', 'Pitching wedge', 'Gap wedge', 'Sand wedge', 'Lob wedge'];
/** The same clubs as a stored shot has them, and as they're stamped on the club. In CLUBS' order. */
export const CODES = ['D', '3w', '5w', '7w', '3h', '4h', '5h', '3i', '4i', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW'];
export const codeOf = (name) => CODES[CLUBS.indexOf(name)] || null, nameOf = (code) => CLUBS[CODES.indexOf(code)] || null;
/** Short enough for a button: wedges go by their letters. */
export const label = (name) => (/wedge/.test(name) ? codeOf(name) : name);
/** { name: yards } as typed in, to a list with the longest first. Blank clubs aren't carried. */
export const bag = (saved) => CLUBS.filter((c) => saved[c] > 0).map((name) => ({ name, yards: saved[name] })).sort((a, b) => b.yards - a.yards);
/** The club whose distance is closest to what the shot plays. None when it's well past your longest, or a touch shot. */
export function clubFor(clubs, yards) {
  if (!clubs.length || yards > clubs[0].yards + 10 || yards < clubs[clubs.length - 1].yards * 0.6) return null;
  return clubs.reduce((b, c) => (Math.abs(c.yards - yards) < Math.abs(b.yards - yards) ? c : b));
}
/** What a shot plays like, in metres: hill, then wind, each only when it's switched on. */
export function plays(from, to, heightAt, wind, hill = true) {
  const d = dist(from, to), climb = hill ? playsLike(d, heightAt(from), heightAt(to)).climb : 0, w = windOnShot(from, to, wind);
  return { d, climb, wind: w.adjust, total: d + climb + w.adjust };
}
/** Where a club lands along a direction once hill and wind are counted. */
export function reach(from, dir, clubYards, heightAt, wind, hill = true) {
  const full = clubYards * YARD; let r = full;
  for (let i = 0; i < 8; i++) r += (full - plays(from, [from[0] + dir[0] * r, from[1] + dir[1] * r], heightAt, wind, hill).total) * 0.8;
  return Math.max(0, r);
}

/** Radius of the ring you call: 7% of the shot, never under 5 m or over 16 m. */
export const ringSize = (d) => Math.max(5, Math.min(16, d * 0.07));
/** How a shot finished against its call. long and right are metres, negative for short and left. */
export function judge(call, ball) {
  const d = dist(call.from, call.to) || 1, ux = (call.to[0] - call.from[0]) / d, uy = (call.to[1] - call.from[1]) / d, dx = ball[0] - call.to[0], dy = ball[1] - call.to[1];
  const long = dx * ux + dy * uy, right = dx * uy - dy * ux, miss = Math.hypot(dx, dy); return { long, right, miss, inRing: miss <= ringSize(d) };
}

/* Rounds: [{ course, day, at, scores: { hole: strokes } }], newest last. */
/** Best score on each hole over every round, or null. */
export const bests = (rounds, course, n = 18) => Array.from({ length: n }, (_, i) => rounds.filter((r) => r.course === course && r.scores[i + 1]).reduce((b, r) => (b === null ? r.scores[i + 1] : Math.min(b, r.scores[i + 1])), null));
export const metal = (best, par) => (best === null ? '' : best < par ? 'gold' : best === par ? 'silver' : best === par + 1 ? 'bronze' : 'played');
/** The round to play against: the latest earlier one here with at least nine scores, or failing that the latest with any. a and b: the holes being played, so a front nine isn't held against a back nine. */
export function lastRound(rounds, course, day, [a, b]: number[] = [1, 18]) {
  const old = rounds.filter((r) => r.course === course && (r.day !== day || r.done) && Object.keys(r.scores).some((h) => +h >= a && +h <= b)).sort((a, b) => b.at - a.at);
  return old.find((r) => Object.keys(r.scores).length >= 9) || old[0] || null;
}
/** Hole by hole against that round: 1 won, -1 lost, 0 halved, null when either has no score. */
export function match(now, then, n = 18) {
  const holes = Array.from({ length: n }, (_, i) => { const a = now[i + 1], b = then?.scores[i + 1]; return a && b ? Math.sign(b - a) : null; });
  return { holes, up: holes.reduce((s, v) => s + (v || 0), 0), played: holes.filter((v) => v !== null).length };
}
