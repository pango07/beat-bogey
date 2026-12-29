import { View, pill, font, range } from './view.ts';
import { dist, pointInPolygon, locateOnLine, pointAlong, distToPolygon } from '../core/geo.ts';
import { yards } from '../core/yardage.ts';
import { ownFairways } from '../core/scene.ts';
import { teeSpot } from '../core/tees.ts';

// The yardage book page: near-white rough, strong edges, big shapes. Made to be read in full sun.
const DAY = { rough: '#f6f9ef', fairway: '#c5e594', edge: '#3c5a20', other: '#e4eed2', otherEdge: '#b9c4a4', fringe: '#dcebc2', green: '#8ed35c', bunker: '#f6e3ae', bunkerEdge: '#5d4714', water: '#2f86d6', waterEdge: '#0a3f77', tee: '#c5e594', tree: '#d0e0be', treeEdge: '#7d9668', path: '#c9c6ba', arc: '#000', halo: '#fff', shade: .3 };
const NIGHT = { rough: '#1c271a', fairway: '#4d6f3b', edge: '#0c130a', other: '#2f4127', otherEdge: '#0c130a', fringe: '#3d5732', green: '#a9d477', bunker: '#cdb98a', bunkerEdge: '#2a2210', water: '#1f5c9c', waterEdge: '#7db7f0', tee: '#6d8f55', tree: '#263a20', treeEdge: '#45603a', path: '#6b6a62', arc: '#fff', halo: '#000', shade: .5 };

function hillshade(g) {
  const cv = document.createElement('canvas'); cv.width = g.nx; cv.height = g.ny;
  const x = cv.getContext('2d'), im = x.createImageData(g.nx, g.ny), z = (i, j) => g.z[Math.max(0, Math.min(g.ny - 1, j)) * g.nx + Math.max(0, Math.min(g.nx - 1, i))];
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const dx = (z(i + 1, j) - z(i - 1, j)) / (2 * g.step), dy = (z(i, j + 1) - z(i, j - 1)) / (2 * g.step), n = 1 / Math.sqrt(1 + 4 * (dx * dx + dy * dy));
    const s = Math.max(0, (n * (1 + 2 * (dx * .7 - dy * .7) * -1 * -1 * .9)) * .82), v = Math.min(255, 255 * s), k = 4 * (j * g.nx + i);
    im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); return cv;
}

export class HoleMap {
  declare dragging: any; declare force: any; declare frameAt: any; declare frameKey: any; declare own: any; declare pack: any; declare shade: any; declare sizeKey: any; declare strip: any; declare trees: any; declare v: any;
  constructor(canvas) { this.v = new View(canvas); this.frameKey = null; }
  setPack(pack) { this.pack = pack; this.shade = hillshade(pack.elevation); this.frameKey = null; this.v.user = null;
    const E = pack.elevation; this.v.bounds = [E.x0, E.y0, E.x0 + (E.nx - 1) * E.step, E.y0 + (E.ny - 1) * E.step];
    // Which fairways belong to which hole, so the others can fade back.
    this.own = pack.holes.map((h) => ownFairways(h, pack.features.fairways)); this.trees = null;
  }

  /** near: just this stretch, in order from the tee end to the green end, and not the whole hole. */
  frame(hole, me, onHole, extra = [], solo = false, near: any[] = null) {
    if (near) { const a = near[0], b = near.at(-1), key = `${hole.n}|${this.v.w}x${this.v.h}|${a}|${b}`; if (this.v.user || (this.frameKey === key && !this.force)) return; this.frameKey = key; this.force = false; this.v.fit([...near, ...extra], [b[0] - a[0], b[1] - a[1]], { t: 40, r: 30, b: 26, l: 30 }, 50); return; }
    // Hold the picture still until you've moved a real distance, so it doesn't swim with GPS noise.
    const size = `${hole.n}|${this.v.w}x${this.v.h}|${this.strip}`; if (this.v.user && this.sizeKey === size) return; // zoomed in by hand: leave it alone
    const start = onHole ? me : teeSpot(hole), key = `${size}|${onHole}`;
    if (this.frameKey === key && this.frameAt && dist(this.frameAt, start) < 12 && !this.force) return;
    if (this.dragging && this.frameKey === key) return;
    this.frameKey = key; this.sizeKey = size; this.frameAt = start; this.force = false;
    const l = locateOnLine(start, hole.line), pts = [start, ...hole.green.poly, hole.green.center, ...extra];
    for (let s = l.along; s < hole.length; s += 20) pts.push(pointAlong(hole.line, s));
    let up = [hole.green.center[0] - start[0], hole.green.center[1] - start[1]]; if (solo && this.v.w > 1.5 * this.v.h) up = [-up[1], up[0]]; // a wide, low picture: the hole runs across it
    this.v.fit(pts, this.v.user || dist(start, hole.green.center) < 20 ? this.v.up : up, { t: 46, r: this.strip ? 104 : 64, b: 46, l: 64 }, 70);
  }

  draw({ hole, me, live, onHole, acc, hazards, target, pin, dark, sim, club, strip, plain, shots, solo, extra, ball, spread, near }: Record<string, any>) {
    const v = this.v, c = v.ctx, P = dark ? NIGHT : DAY, F = this.pack.features; v.resize(); if (!v.w) return;
    this.strip = !!strip; this.frame(hole, me, onHole, extra, solo, near);
    c.fillStyle = P.rough; c.fillRect(0, 0, v.w, v.h);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const fill = (list, color, edge?, lw?) => { for (const p of list) { v.path(p); if (color) { c.fillStyle = color; c.fill(); } if (edge) { c.strokeStyle = edge; c.lineWidth = lw; c.stroke(); } } };
    fill(F.range, P.fairway); fill(F.scrub, P.tree + '66');
    fill(F.fairways, P.other, P.otherEdge, 1); fill(this.own[hole.n - 1], P.fairway, P.edge, 2);
    if (this.pack.open) { fill(this.pack.open.tees.map((t) => t.poly), P.tee, P.otherEdge, 1); fill(this.pack.open.greens.map((g) => g.poly), P.fringe, '#0006', 1); }
    for (const h of this.pack.holes) fill(h.tees.map((t) => t.poly), P.tee, h.n === hole.n ? P.edge : P.otherEdge, 1);
    c.strokeStyle = P.path; c.lineWidth = Math.max(1.5, 2.4 * v.k); for (const s of F.paths) { v.path(s, false); c.stroke(); }
    if (!plain) {
    // Outside the height grid, match the tone of flat ground so its edge doesn't show.
    const E = this.pack.elevation, X = E.x0 + (E.nx - 1) * E.step, Y = E.y0 + (E.ny - 1) * E.step, q = [[E.x0, E.y0], [X, E.y0], [X, Y], [E.x0, Y]].map((p) => v.to(p));
    c.beginPath(); c.rect(0, 0, v.w, v.h); q.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = `rgba(0,0,0,${.18 * P.shade})`; c.fill('evenodd');
    c.imageSmoothingEnabled = true; c.globalCompositeOperation = 'multiply'; c.globalAlpha = P.shade; v.image(this.shade, this.pack.elevation.x0, this.pack.elevation.y0, this.pack.elevation.step); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    fill(F.water.map((w) => w.poly), P.water, P.waterEdge, 2);
    c.strokeStyle = P.water; c.lineWidth = Math.max(2.5, 2 * v.k); for (const s of F.streams) { v.path(s, false); c.stroke(); }
    c.fillStyle = P.tree; c.strokeStyle = P.treeEdge; c.lineWidth = 1.2; for (const t of this.trees || F.trees) { const r = Math.max(2.5, (t[3] || 3.2) * v.k), q = v.to(t); if (q[0] < -r || q[1] < -r || q[0] > v.w + r || q[1] > v.h + r) continue; c.beginPath(); c.arc(q[0], q[1], r, 0, 7); c.fill(); c.stroke(); }
    fill(F.bunkers, P.bunker, P.bunkerEdge, 1.5);
    fill(F.greens, P.fringe, '#0006', 1);
    for (const h of this.pack.holes) fill([h.green.poly], h.n === hole.n ? P.green : P.fringe, h.n === hole.n ? '#000' : '#0006', h.n === hole.n ? 2.5 : 1);

    // 100, 150 and 200 yards from the middle of the green
    const g = v.to(hole.green.center); c.setLineDash([7, 7]); c.lineWidth = 2; c.strokeStyle = P.arc;
    for (const y of solo ? [] : [100, 150, 200]) {
      if (dist(me, hole.green.center) < y * .9144 + 8 && onHole) continue;
      if (hole.length < y * .9144 + 25) continue;
      const q = v.to(pointAlong(hole.line, Math.max(0, hole.length - y * .9144))), a = Math.atan2(q[1] - g[1], q[0] - g[0]), r = y * .9144 * v.k, w = Math.min(.5, 60 / r);
      c.beginPath(); c.arc(g[0], g[1], r, a - w, a + w); c.stroke();
      c.font = font(17); c.fillStyle = P.arc; c.strokeStyle = P.halo; c.lineWidth = 4; c.setLineDash([]); c.textAlign = 'center'; c.textBaseline = 'middle';
      const e = [g[0] + r * Math.cos(a + w + 14 / r), g[1] + r * Math.sin(a + w + 14 / r)]; c.strokeText(y, ...e); c.fillText(y, ...e); c.setLineDash([7, 7]); c.lineWidth = 2; c.strokeStyle = P.arc;
    }
    c.setLineDash([]);
    const m = v.to(me);
    if (club) { // where the chosen club lands today, wind and hill counted
      const t = v.to(club.at), a = Math.atan2(t[1] - m[1], t[0] - m[0]), r = Math.hypot(t[0] - m[0], t[1] - m[1]), e = .085;
      c.beginPath(); c.arc(m[0], m[1], r * 1.05, a - e, a + e); c.arc(m[0], m[1], r * .95, a + e, a - e, true); c.closePath(); c.fillStyle = '#ff7a1a99'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke();
    }
    if (shots && !solo) this.trail(shots, P);
    const aim = target ? v.to(target) : null, line = [m, ...(aim ? [aim] : []), v.to(pin || hole.green.center)];
    if (!solo) for (const [w, s] of [[5.5, '#fff'], [2.5, '#000']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); line.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); }

    // flag
    const f = v.to(pin || hole.green.center); c.strokeStyle = '#000'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(...f); c.lineTo(f[0], f[1] - 26); c.stroke();
    c.fillStyle = '#c4161c'; c.beginPath(); c.moveTo(f[0], f[1] - 27); c.lineTo(f[0] + 17, f[1] - 20.5); c.lineTo(f[0], f[1] - 14); c.fill();

    if (spread) { this.dots(spread); return; }
    if (solo) { this.trail(shots, P); return; }

    // hazard numbers, nearest first, skipping any that would cover another
    const boxes = [[f[0] - 14, f[1] - 34, f[0] + 24, f[1] + 8], [m[0] - 22, m[1] - 22, m[0] + 22, m[1] + 22]];
    if (strip) boxes.push([v.w - 58, 0, v.w, v.h]); if (club) { const t = v.to(club.at); const x = t[0] + (t[0] > v.w * .55 ? -86 : 86); boxes.push([x - 62, t[1] - 14, x + 62, t[1] + 14]); }
    if (aim) boxes.push([aim[0] - 40, aim[1] - 60, aim[0] + 40, aim[1] + 60]);
    const hit = (b) => boxes.some((q) => b[0] < q[2] + 3 && b[2] > q[0] - 3 && b[1] < q[3] + 3 && b[3] > q[1] - 3);
    for (const h of hazards) {
      if (h.reach > 290 || (h.kind === 'stream' && h.where !== 'across')) continue;
      const a = v.to(h.reachPoint), b = v.to(h.carryPoint); if (v.user && [a, b].every((q) => q[0] < 0 || q[1] < 0 || q[0] > v.w || q[1] > v.h)) continue;
      const mx = Math.max(34, Math.min(v.w - 34, (a[0] + b[0]) / 2)), my = (a[1] + b[1]) / 2;
      const text = range(h, '–'), dx = h.where === 'left' ? -40 : h.where === 'right' ? 40 : 0;
      for (const [ox, oy] of [[dx, 0], [dx * 1.6, 0], [dx, 20], [dx, -20], [-dx, 0]]) {
        const x = Math.max(36, Math.min(v.w - 36, mx + ox)), y = my + oy, box = [x - 34, y - 13, x + 34, y + 13];
        if (y < 16 || y > v.h - 16 || hit(box)) continue;
        pill(c, text, x, y, h.kind === 'bunker' ? { bg: '#fff3d1', px: 18 } : { bg: '#0a3f77', ink: '#fff', edge: '#fff', px: 18 }); boxes.push(box); break;
      }
    }
    if (v.user) { // scale bar
      const y = [5, 10, 20, 50, 100].find((n) => n * .9144 * v.k > 60) || 100, L = y * .9144 * v.k; c.lineCap = 'butt';
      for (const [w, s] of [[7, '#000'], [3, '#fff']] as [number, string][]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(14 - (w - 3) / 4, 34); c.lineTo(14 + L + (w - 3) / 4, 34); c.stroke(); }
      c.font = font(18); c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#000'; c.fillStyle = '#fff'; c.strokeText(`${y} yd`, 14, 18); c.fillText(`${y} yd`, 14, 18);
    }
    if (aim) {
      // A ring with an open middle, so you can see the exact spot under it.
      for (const [w, s] of [[7, '#000'], [3.5, '#fff']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.arc(aim[0], aim[1], 13, 0, 7); c.stroke(); }
      c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.arc(aim[0], aim[1], 3.5, 0, 7); c.fill(); c.stroke();
      pill(c, `${yards(dist(me, target))} to here`, aim[0], Math.min(v.h - 18, aim[1] + 34), { px: 21 }); pill(c, `${yards(dist(target, pin || hole.green.center))} left`, aim[0], Math.max(18, aim[1] - 34), { px: 21 });
    }
    if (club && !(aim && dist(club.at, target) * v.k < 60)) { const t = v.to(club.at); pill(c, `${club.name} ${yards(dist(me, club.at))}`, t[0] + (t[0] > v.w * .55 ? -86 : 86), t[1], { bg: '#ff7a1a', px: 19 }); }
    if (strip && !v.user) this.profile(hole, me, onHole, P, dark);
    if (ball) { c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.arc(m[0], m[1], 9, 0, 7); c.fill(); c.stroke(); return; } // your ball, not you
    if (acc && !sim) { c.fillStyle = '#0b57d033'; c.beginPath(); c.arc(m[0], m[1], acc * v.k, 0, 7); c.fill(); }
    if (!live) { const tee = hole.from?.paint; if (tee) { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(m[0] - 12, m[1] - 12, 24, 24, 6); c.fill(); } c.fillStyle = tee || '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.roundRect(m[0] - 9, m[1] - 9, 18, 18, 4); c.fill(); c.stroke(); return; } // the tee, not you
    c.fillStyle = '#fff'; c.beginPath(); c.arc(m[0], m[1], sim ? 17 : 13, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = '#000'; c.stroke();
    c.fillStyle = '#0b57d0'; c.beginPath(); c.arc(m[0], m[1], sim ? 12 : 9, 0, 7); c.fill();
  }
  /** The shots you've hit here, tee first, and the one on its way as dashes. Orange always sits in an ink edge, so it shows on grass. */
  trail(S, P) {
    const v = this.v, c = v.ctx, seg = (a, b, w, col, dash = []) => { c.setLineDash(dash); c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(...v.to(a)); c.lineTo(...v.to(b)); c.stroke(); c.setLineDash([]); };
    if (S.live) { seg(S.live.from, S.live.to, 7, '#0b1f17', [10, 9]); seg(S.live.from, S.live.to, 3.5, '#ff6618', [10, 9]); }
    for (const q of S.list) { seg(q.from, q.to, 8, '#0b1f17'); seg(q.from, q.to, 4.5, q.skip ? '#c9d3cc' : '#ff6618'); }
    const r = S.handles ? 13 : 6; S.pts.forEach((p, i) => { const [x, y] = v.to(p), on = S.handles && S.pick === i && i; c.fillStyle = on ? '#ff6618' : '#fff'; c.strokeStyle = '#0b1f17'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); if (S.handles) { c.fillStyle = '#0b1f17'; c.font = font(17); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i ? i : 'T', x, y + 1); } });
    const taken = []; for (const q of S.list) { const a = v.to(q.from), b = v.to(q.to), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, off = S.handles ? 40 : 34, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (q.skip || L < 46 || x < 30 || x > v.w - 30 || y < 16 || y > v.h - 16) continue; const X = Math.max(34, Math.min(v.w - 34, x + (Math.abs(b[1] - a[1]) / L) * off)), Y = y + (Math.abs(b[0] - a[0]) / L) * -26; if (taken.some((t) => Math.abs(t[0] - X) < 56 && Math.abs(t[1] - Y) < 28)) continue; taken.push([X, Y]); pill(c, `${q.about ? '~' : ''}${yards(q.d)}`, X, Y, { px: 20 }); }
  }
  /** Where tee shots finished: { list: [{ p, off }], ring }. off is one to look at, in orange. The ring goes under them. */
  dots({ list, ring }) {
    const v = this.v, c = v.ctx;
    if (ring) {
      const cos = Math.cos(ring.turn), sin = Math.sin(ring.turn); v.path(Array.from({ length: 48 }, (_, i) => { const t = (i / 24) * Math.PI, x = ring.a * Math.cos(t), y = ring.b * Math.sin(t); return [ring.c[0] + x * cos - y * sin, ring.c[1] + x * sin + y * cos]; }));
      c.fillStyle = '#ffffff66'; c.fill(); for (const [w, s] of [[7, '#0b1f17'], [3.5, '#fff']] as [number, string][]) { c.lineWidth = w; c.strokeStyle = s; c.stroke(); }
    }
    for (const q of [...list].reverse()) { const [x, y] = v.to(q.p); c.beginPath(); c.arc(x, y, 8, 0, 7); c.fillStyle = q.off ? '#ff5b1f' : '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#0b1f17'; c.stroke(); }
  }
  /** Side strip: how the ground climbs and falls from you, at the bottom, to the green at the top. */
  profile(h, me, onHole, P, dark) {
    const v = this.v, c = v.ctx, E = this.pack.elevation, w = 50, x0 = v.w - w, y1 = v.h - 24, y0 = 52, S = onHole ? locateOnLine(me, h.line).along : 0, n = 48, z = Array.from({ length: n + 1 }, (_, i) => E.heightAt(pointAlong(h.line, S + ((h.length - S) * i) / n))), lo = Math.min(...z), hi = Math.max(...z, lo + 6), X = (q) => x0 + 7 + 34 * ((q - lo) / (hi - lo)), Y = (i) => y1 - ((y1 - y0) * i) / n;
    c.fillStyle = dark ? '#10160f' : '#fff'; c.fillRect(x0, 0, w, v.h); c.fillStyle = P.arc; c.fillRect(x0, 0, 1.5, v.h);
    c.beginPath(); c.moveTo(x0 + 1.5, y1); z.forEach((q, i) => c.lineTo(X(q), Y(i))); c.lineTo(x0 + 1.5, y0); c.closePath(); c.fillStyle = '#8a6a45'; c.fill();
    c.beginPath(); z.forEach((q, i) => (i ? c.lineTo(X(q), Y(i)) : c.moveTo(X(q), Y(i)))); c.strokeStyle = dark ? '#7fd39a' : '#165c33'; c.lineWidth = 4; c.stroke();
    const ft = Math.round((z[n] - z[0]) * 3.281); c.fillStyle = P.arc; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(18); c.fillText(`${Math.abs(ft)} ft`, x0 + w / 2, 17); c.font = '600 14px Barlow'; c.fillText(ft < 0 ? 'down' : 'up', x0 + w / 2, 35); c.fillText('you', x0 + w / 2, y1 + 13);
  }
}
export { distToPolygon };
