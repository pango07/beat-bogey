// A made-up cart ride with GPS that wobbles the way a phone's does. The tests and test-gps.html?ride=1 both use it.
// Every fix: { t: ms, p: where you really are, g: what the GPS says, acc, do? }. do is something you tap at that moment.
import { dist, distToPolygon, pointAlong, locateOnLine } from '../core/geo.ts';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** x metres along the hole's line, side metres to the right of it. */
export function spot(h, along, side = 0) { const a = pointAlong(h.line, Math.max(0, along - 4)), b = pointAlong(h.line, Math.min(h.length, along + 4)), d = dist(a, b) || 1, p = along < 0 ? [h.line[0][0] + ((b[0] - a[0]) / d) * along, h.line[0][1] + ((b[1] - a[1]) / d) * along] : pointAlong(h.line, along); return [p[0] + ((b[1] - a[1]) / d) * side, p[1] - ((b[0] - a[0]) / d) * side]; }

export class Ride {
  declare R: any; declare fixes: any; declare off: any; declare p: any; declare quiet: any; declare t: any; declare tee: any; declare truth: any; declare wobble: any;
  /** wobble: metres of slow drift (one sigma) that a phone's GPS has under open sky. */
  constructor(start, { seed = 1, wobble = 2.5, t = 0 } = {}) { this.R = rng(seed); this.p = [...start]; this.t = t; this.wobble = wobble; this.off = [this.n() * wobble, this.n() * wobble]; this.fixes = []; this.quiet = false; }
  n() { return Math.sqrt(-2 * Math.log(1 - this.R())) * Math.cos(6.2832 * this.R()); }
  tick(what?) {
    this.t += 1000; const k = Math.exp(-1 / 40), s = this.wobble * Math.sqrt(1 - k * k); this.off = this.off.map((o) => o * k + this.n() * s);
    if (!this.quiet) this.fixes.push({ t: this.t, p: [...this.p], g: this.p.map((v, i) => v + this.off[i] + this.n() * 0.4), acc: 4 + 2 * this.wobble * this.R(), ...(what && { do: what }) }); return this;
  }
  stand(sec) { for (let i = 0; i < sec; i++) { const p = this.p; this.p = p.map((v) => v + this.n() * 0.25); this.tick(); this.p = p; } return this; }
  go(to, speed) { const a = [...this.p], d = dist(a, to), n = Math.max(1, Math.round(d / speed)); for (let i = 1; i <= n; i++) { this.p = [a[0] + ((to[0] - a[0]) * i) / n, a[1] + ((to[1] - a[1]) * i) / n]; this.tick(); } return this; }
  walk(to) { return this.go(to, 1.4); }
  /** Drive beside the hole, staying side metres off its line, to a place that far along. */
  drive(h, along, side, speed = 5) { const from = locateOnLine(this.p, h.line).along, n = Math.max(1, Math.round(Math.abs(along - from) / 15)); this.go(spot(h, from, side), speed); for (let i = 1; i <= n; i++) this.go(spot(h, from + ((along - from) * i) / n, side), speed); return this; }
  /** A tap: a word, or a word and a place. */
  tap(what) { return this.tick(what); }
  /** No fixes at all, while whatever is in it goes on: the phone is locked, or trees and a canyon. */
  dark(f) { this.quiet = true; f(this); this.quiet = false; return this; }

  /** One hole as people play it: cart by the tee, tee shot, stop at a partner's ball, walk to yours, and so on. balls: [[along, side], ...], the last one on the green. */
  hole(h, balls, { path = 24, tee = [0, 0], tap = (_shot?: number, _at?: number[]): any => 'ball', partner = true, green = true } = {}) {
    this.tee = spot(h, tee[0], tee[1]); this.go(spot(h, tee[0], 14), 4).stand(25).walk(this.tee).stand(40).walk(spot(h, tee[0] + 3, 14)).stand(12);
    this.truth = [[...this.tee]];
    balls.forEach(([along, side], i) => {
      const last = i === balls.length - 1, ball = spot(h, along, side), was = locateOnLine(this.p, h.line).along;
      if (partner && i === 0 && along - was > 90) this.drive(h, along - 45, path).stand(35);
      this.drive(h, Math.min(along, h.length - 25), path).stand(6).walk(ball).stand(6); const w = tap(i, ball); if (w) this.tap(w); this.truth.push(ball);
      if (last && green) this.stand(60); else this.stand(20); this.walk(spot(h, Math.min(along, h.length - 25), path)).stand(6);
    });
    return this;
  }
}
/** Some believable places for the ball on a hole, for a fair player. */
export function balls(h, seed = 1) { const R = rng(seed * 97 + h.n), out = []; let left = h.length, along = 0; while (left > 40) { const d = Math.min(left, (out.length || h.par === 3 ? 125 : 185) + 30 * R()); along += d; left = h.length - along; out.push([left < 12 ? h.length - 6 * R() : along, left < 12 ? 6 * R() - 3 : 34 * R() - 17]); } if (left > 12) out.push([h.length - 5, 2]);
  for (const b of out.slice(0, -1)) while (distToPolygon(spot(h, b[0], b[1]), h.green.poly) < 9) b[0] -= 3; return out; } // a yard off the green and on it look the same to GPS
