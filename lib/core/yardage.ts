// Distances for one hole from one spot. Everything is metres in, metres out.
import { YARD, dist, distToPolygon, lineLength, locateOnLine, pointInPolygon, pointAlong, rayThroughPolygon } from './geo.ts';

/**
 * Front and back are where the straight line from you through the middle of the green
 * enters and leaves it. On the green itself only the centre distance means anything.
 * Where the map has no outline (green.about), only the middle is known, and the green is a plain circle so there's something to draw.
 */
export function greenDistances(p, green) {
  const centerD = dist(p, green.center);
  if (pointInPolygon(p, green.poly)) return { onGreen: true, front: null, center: centerD, back: null };
  if (green.about) return { onGreen: false, front: null, center: centerD, back: null };
  const r = rayThroughPolygon(p, green.center, green.poly);
  return { onGreen: false, front: r.near, center: centerD, back: r.far, frontPoint: r.nearPoint, backPoint: r.farPoint };
}

/**
 * Up/down yardage. One yard of climb plays about one yard longer, and the same coming down.
 * Heights come from the stored elevation at both ends, never from GPS altitude.
 */
export function playsLike(distance, heightFrom, heightTo) {
  const climb = heightTo - heightFrom;
  return { climb, distance: Math.max(0, distance + climb) };
}

const CORRIDOR = 40; // metres either side of the line of play that count as in play
const SAMPLE = 3;    // metres between points tested along a hazard's edge

function densify(poly, closed = true) {
  const out = [];
  for (let i = 0; i < poly.length - (closed ? 0 : 1); i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(dist(a, b) / SAMPLE));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  if (!closed) out.push(poly[poly.length - 1]);
  return out;
}

/** Stretches of the line of play that run through a closed shape: [from, to] in metres along the line. */
function crossings(line, total, shape, green) {
  const out = []; let start = null;
  for (let s = 0; s <= total; s += 1) {
    const q = pointAlong(line, s), inside = pointInPolygon(q, shape) && !pointInPolygon(q, green); // a green can sit in a lake
    if (inside && start === null) start = s;
    if (!inside && start !== null) { out.push([start, s]); start = null; }
  }
  if (start !== null) out.push([start, total]);
  return out.filter(([a, b]) => b - a >= 3);
}
/** Where an open line, like a creek, cuts the line of play. Metres along the line. */
function cuts(line, stream) {
  const out = []; let s = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], len = dist(a, b), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    for (let j = 1; j < stream.length; j++) {
      const c = stream[j - 1], d = stream[j], c1 = ux * (c[1] - a[1]) - uy * (c[0] - a[0]), c2 = ux * (d[1] - a[1]) - uy * (d[0] - a[0]);
      if (c1 > 0 === c2 > 0) continue;
      const t = c1 / (c1 - c2), at = ux * (c[0] + t * (d[0] - c[0]) - a[0]) + uy * (c[1] + t * (d[1] - c[1]) - a[1]);
      if (at >= 0 && at <= len) out.push(s + at);
    }
    s += len;
  }
  return out;
}

/**
 * Hazards on this hole's line of play. Do it once per hole: it doesn't depend on where you stand.
 * A shape far from this line and clearly closer to another hole's is left to that hole.
 */
export function hazardsForHole(hole, features, holes = [hole]) {
  const out = [], total = lineLength(hole.line), last = hole.line[hole.line.length - 1];
  const add = (kind, shape, closed) => {
    const pts = [];
    for (const q of densify(shape, closed)) {
      const l = locateOnLine(q, hole.line), past = l.along >= total - 0.01 ? dist(q, last) : 0;
      if (l.dist <= CORRIDOR && past <= 30) pts.push({ p: q, along: l.along + past, side: l.side, off: l.dist });
    }
    if (!pts.length) return;
    const off = Math.min(...pts.map((q) => q.off));
    if (kind === 'bunker' && off > 18) {
      const mid = [shape.reduce((t, q) => t + q[0], 0) / shape.length, shape.reduce((t, q) => t + q[1], 0) / shape.length];
      const mine = locateOnLine(mid, hole.line).dist;
      if (holes.some((h) => h !== hole && locateOnLine(mid, h.line).dist < mine * 0.8)) return;
    }
    const across = closed ? crossings(hole.line, total, shape, hole.green.poly) : cuts(hole.line, shape).map((s) => [s, s]);
    for (const [a, b] of across) out.push({ kind, shape, closed, where: 'across', from: a, to: b, near: pointAlong(hole.line, a), far: pointAlong(hole.line, b) });
    // What is left of the shape beside the line, once the crossing is accounted for.
    for (const where of ['left', 'right']) {
      const side = pts.filter((q) => (where === 'left' ? q.side < 0 : q.side >= 0) && !across.some(([a, b]) => q.along > a - 12 && q.along < b + 12));
      if (!side.length) continue;
      const span = Math.max(...side.map((q) => q.along)) - Math.min(...side.map((q) => q.along));
      if ((across.length && span < 30) || (!closed && span < 15)) continue;
      if (!across.length && pts.length > side.length * 2) continue; // mostly on the other side
      out.push({ kind, shape, closed, where, pts: side });
    }
  };
  features.bunkers.forEach((b) => add('bunker', b, true));
  features.water.forEach((w) => add('water', w.poly, true));
  features.streams.forEach((s) => add('stream', s, false));
  // The map often draws one creek as a line and as a shape or two. Say each crossing once, by its widest.
  const wet = out.filter((h) => h.where === 'across' && h.kind !== 'bunker').sort((a, b) => (b.to - b.from) - (a.to - a.from)), kept = [];
  for (const h of wet) if (!kept.some((k) => h.from > k.from - 5 && h.to < k.to + 5)) kept.push(h);
  return out.filter((h) => !wet.includes(h) || kept.includes(h));
}

/**
 * reach: nearest edge that is still ahead of you. carry: the far edge.
 * Both are straight-line distances from where you stand. Anything behind you is dropped.
 */
export function hazardDistances(p, hole, hazards) {
  const me = locateOnLine(p, hole.line).along, out = [];
  for (const h of hazards) {
    const inside = h.closed && pointInPolygon(p, h.shape);
    if (h.where === 'across') {
      if (h.to < me - 1) continue;
      out.push({ kind: h.kind, where: h.where, reach: inside || h.from < me ? 0 : dist(p, h.near), carry: dist(p, h.far), reachPoint: h.near, carryPoint: h.far, inside });
      continue;
    }
    let near = null, far = null;
    for (const q of h.pts) {
      if (q.along < me - 2) continue;
      const d = dist(p, q.p);
      if (!near || d < near.d) near = { d, p: q.p };
      if (!far || d > far.d) far = { d, p: q.p };
    }
    if (!near || far.d < 5) continue;
    out.push({ kind: h.kind, where: h.where, reach: inside ? 0 : near.d, carry: far.d, reachPoint: near.p, carryPoint: far.p, inside });
  }
  return out.sort((a, b) => a.reach - b.reach);
}

export const yards = (m) => Math.round(m / YARD);
export { distToPolygon };

/** The line over the yardages. It sits right on top of the middle of the green, so a shot that goes anywhere else says where: "Aim 227, plays 243". */
export const shotLine = (what: string, n: number, plays: number | null) => (what ? `${what} ${n}${plays === null ? '' : `, plays ${plays}`}` : plays === null ? '' : `Plays ${plays}`);
