// Made-up shots for a made-up player, on a real course, the way the phone keeps them. For test-gps?hits=12 and the tests.
import { dist } from '../core/geo.ts';
import { CLUBS, codeOf } from '../core/clubs.ts';
import { Shots, freeze } from '../core/shots.ts';
import { rng, spot } from './ride.ts';

/** What this player really gets, ball at rest. */
export const REAL = { Driver: 236, '3 wood': 212, '5 wood': 197, '5 iron': 171, '6 iron': 160, '7 iron': 149, '8 iron': 137, '9 iron': 125, 'Pitching wedge': 111, 'Sand wedge': 82 };
/** rounds: [{ id, course, day, at }]. off: how many shots are caught badly. bare: how many of the oldest were played before the app asked for a club. said: how often they tap one. slice: metres their tee shots leak to the right. */
export function madeUp(pack, rounds, { bare = 0, said = 0.92, seed = 5, off = 0.14, slice = 0 } = {}) {
  const R = rng(seed), n = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R()), yd = 0.9144, wobble = () => n() * 2.6;
  return rounds.map((r, i) => {
    const s = new Shots(pack.holes); for (const h of pack.holes) {
      let p = spot(h, 0), k = 0, along = 0; s.tee(h.n, p, 2);
      while (k < 6 && dist(p, h.green.center) > 14) {
        const to = dist(p, h.green.center) / yd, tee = !k && h.par >= 4, best = (l) => l.find((c) => REAL[c] <= to + 4) || 'Sand wedge', club = tee ? (h.length / yd < 330 || R() < 0.1 ? '3 wood' : 'Driver') : best(CLUBS.slice(1).filter((c) => REAL[c]));
        const part = to < REAL['Sand wedge'] - 4, bad = !part && R() < off, go = part ? to * (off > 0.2 && R() < 0.35 ? 0.3 : 1 + 0.12 * n()) : REAL[club] * (bad ? 0.35 + 0.4 * R() : 1 + 0.065 * n()); along = Math.min(h.length + 6, along + go * yd); k++;
        const q = spot(h, along, along > h.length - 25 ? n() * 5 : n() * 9 + (tee ? slice : 0)), m = [q[0] + wobble(), q[1] + wobble()]; if (s.mark(h.n, m) && i >= bare && R() < said) s.hit(h.n, s.spots(h.n).length - 1, codeOf(club)); p = m; if (s.log[h.n].done) break;
      }
    } return { course: r.course, day: r.day, at: r.at, round: r.id, holes: freeze(s.log, pack.origin) };
  });
}
