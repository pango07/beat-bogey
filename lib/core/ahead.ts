// The hole Home shows before you've opened the course: how far it is to its green, from you or from your tee, and what the wind does on it.
// No browser APIs: this moves to Kotlin with core/.
import { distToPolygon, locateOnLine } from './geo.ts';
import type { Point } from './geo.ts';
import { greenDistances, yards } from './yardage.ts';
import { nearestHole, teeDistance } from './autohole.ts';
import { teeSpot } from './tees.ts';
import { bearing, windOnShot } from './wind.ts';

const NEAR = 60; // metres off the line of play that still count as being on the hole, the same as for a shot

/** Are you on this hole: beside its line, on its tee or at its green? */
export const onHole = (p: Point, h) => locateOnLine(p, h.line).dist < NEAR || teeDistance(p, h) < 40 || distToPolygon(p, h.green.poly) < 40;

/** Which hole to show: the one that's up, unless you're standing on another one. */
export function showing(holes, up: number, me: Point | null) {
  const h = holes[up - 1]; if (!me || (h && !h.unset && onHole(me, h))) return up;
  const on = holes.filter((q) => !q.unset && onHole(me, q)); return on.length ? nearestHole(me, on) : up;
}

/** { front, center, back } in yards, front and back null where the map can't say. you: measured from where you're standing, and not from the tee. */
export function ahead(h, me: Point | null) {
  const you = !!me && onHole(me, h), p = you ? me : teeSpot(h), d = greenDistances(p, h.green), y = (m) => (m === null || h.green.about ? null : yards(m));
  return { you, p, on: !!d.onGreen, front: y(d.front), center: yards(d.center), back: y(d.back) };
}

/** What it does to a shot from p to the green: { text: 'into you', turn: which way the arrow points, 0 is straight at the green }. */
export function windOn(p: Point, h, w) {
  const e = windOnShot(p, h.green.center, w), side = Math.abs(e.push), long = Math.abs(e.head);
  return { text: Math.round(w.speed) === 0 ? 'calm' : side > long ? (e.push > 0 ? 'left to right' : 'right to left') : e.head > 0 ? 'into you' : 'behind you', turn: Math.round((((w.from + 180 - bearing(p, h.green.center)) % 360) + 360) % 360) };
}
