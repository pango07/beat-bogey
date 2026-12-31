// Decides which hole you're on from a stream of positions. Deliberately slow to change its mind:
// a ball in the next fairway must not flip the screen to the next hole.
import { distToPolygon, locateOnLine, dist } from './geo.ts';

export const ON_TEE = 10;      // metres from a tee box that count as standing on it
const LOST = 110;       // metres off the current hole that count as having left it
const DWELL = 25000;    // ms on another tee, or off the hole, before switching without finishing

export const teeDistance = (p, h) => Math.min(...h.tees.map((t) => distToPolygon(p, t.poly)), dist(p, h.line[0]));
const holeDistance = (p, h) => locateOnLine(p, h.line).dist;

export function nearestHole(p, holes) {
  let best = null;
  for (const h of holes) {
    const tee = teeDistance(p, h), d = tee < ON_TEE ? tee - 100 : holeDistance(p, h);
    if (!best || d < best.d) best = { n: h.n, d };
  }
  return best.n;
}

/** The hole to ask a score for with hole n on screen, or null. It asks about `hole` there and on `next`, the one you were moved to when you walked off. Look at any other and it waits. */
export const asksFor = (hole, next, n) => (hole && (n === hole || n === next) ? hole : null);

export class AutoHole {
  declare busy: any; declare finished: any; declare holes: any; declare n: any; declare next: any; declare pending: any; declare play: any; declare left: any; declare sure: any;
  /** next(n): the hole played after n. play(): the holes being played, so the first look doesn't pick one of the others. */
  constructor(holes, next = (n) => (n % holes.length) + 1, play = () => null) { this.holes = holes; this.next = next; this.play = play; this.n = null; this.finished = false; this.pending = null; this.busy = false; this.sure = false; this.left = null; }
  hole(n) { return this.holes[n - 1]; }
  /** The hole you'd go to from here: the next one of your round, or simply the next number, for someone who plays on after nine. */
  follows(n) { return n === this.next(this.n) || n === (this.n % this.holes.length) + 1; }
  /** Player swiped to a hole: stay there until they finish it or clearly walk onto another tee. */
  choose(n, sure = false) { this.n = n; this.finished = false; this.pending = null; this.sure = sure; this.left = null; }
  /** You've walked on. `left` is the hole you came off, so the app can ask for its score. A hole you'd only looked at from somewhere else isn't one you came off, unless GPS saw you reach its green. */
  go(n) { const left = (this.sure || this.finished) && this.follows(n) ? this.n : null; this.choose(n, true); this.left = left; }
  /** Returns the hole number for this position. time in ms. */
  update(p, time) {
    this.left = null;
    if (this.n === null) { const only = this.play(); this.n = nearestHole(p, only ? this.holes.filter((h) => only.includes(h.n)) : this.holes); this.sure = true; return this.n; }
    const cur = this.hole(this.n);
    if (distToPolygon(p, cur.green.poly) < 6) { this.finished = true; this.pending = null; return this.n; } // still putting
    let want = null;
    if (teeDistance(p, cur) > ON_TEE) {
      let best = null;
      for (const h of this.holes) {
        if (h.n === this.n) continue;
        const d = teeDistance(p, h) - (this.follows(h.n) ? 6 : 0); // lean to the next hole
        if (d < ON_TEE && (!best || d < best.d)) best = { n: h.n, d };
      }
      if (best) want = best.n;
      else if (holeDistance(p, cur) > LOST) { const n = nearestHole(p, this.holes); if (n !== this.n && holeDistance(p, this.hole(n)) < LOST / 2) want = n; }
    }
    // Walking up to this green past the next tee isn't being on it.
    if (want !== null && !this.finished && teeDistance(p, this.hole(want)) > 3 && distToPolygon(p, cur.green.poly) < 25) want = null;
    if (want === null) { this.pending = null; return this.n; }
    if (this.finished && this.follows(want)) { this.go(want); return this.n; }
    if (!this.pending || this.pending.n !== want) this.pending = { n: want, since: time };
    // The next tee can sit right beside the way to this green, so wait longer while you're still on this hole's line,
    // or in the middle of it: a shot from this tee is still on its way to the green (busy).
    else if (time - this.pending.since >= (this.busy || holeDistance(p, cur) < 20 ? 3 * DWELL : DWELL)) this.go(want);
    return this.n;
  }
}
