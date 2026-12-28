import { View, font } from './view.ts';
import { slopeAt, bandOf, BANDS } from '../core/slope.ts';
import { pointInPolygon, dist } from '../core/geo.ts';

export const COLORS = ['#fdfdf6', '#fbe183', '#fbb04a', '#ee6c2b', '#c2232d', '#5d0f38'];
export const bandLabels = [`0–${BANDS[0]}%`, ...BANDS.slice(1).map((b, i) => `${BANDS[i]}–${b}`), `${BANDS.at(-1)}+`];
const rgb = COLORS.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const CELL = .5, FINE = 5; // slope every 0.5 m, painted at 0.1 m

export class GreenMap {
  declare cache: any; declare up: any; declare v: any;
  constructor(canvas) { this.v = new View(canvas); this.v.maxK = 90; this.cache = new Map(); }
  /** Slope field and its picture. Depends only on the green, so it is worked out once. */
  field(hole, id) {
    const key = id + hole.green.center; if (this.cache.has(key)) return this.cache.get(key);
    const g = hole.green, xs = g.poly.map((p) => p[0]), ys = g.poly.map((p) => p[1]), x0 = Math.min(...xs) - 1, y0 = Math.min(...ys) - 1;
    const nx = Math.ceil((Math.max(...xs) + 1 - x0) / CELL) + 1, ny = Math.ceil((Math.max(...ys) + 1 - y0) / CELL) + 1, S = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) S[j * nx + i] = slopeAt(g.grid, [x0 + i * CELL, y0 + j * CELL])?.percent ?? 0;
    const W = (nx - 1) * FINE, H = (ny - 1) * FINE, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), im = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = Math.floor(x / FINE), j = Math.floor(y / FINE), fx = x / FINE - i, fy = y / FINE - j, k = j * nx + i;
      const s = (S[k] * (1 - fx) + S[k + 1] * fx) * (1 - fy) + (S[k + nx] * (1 - fx) + S[k + nx + 1] * fx) * fy, q = rgb[bandOf(s)], o = 4 * (y * W + x);
      im.data[o] = q[0]; im.data[o + 1] = q[1]; im.data[o + 2] = q[2]; im.data[o + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    const arrows = [], step = Math.max(2.4, Math.sqrt(g.poly.length ? (nx * ny * CELL * CELL) / 95 : 9));
    for (let y = y0 + step / 2; y < y0 + ny * CELL; y += step) for (let x = x0 + step / 2; x < x0 + nx * CELL; x += step) {
      const p: [number, number] = [x, y]; if (!pointInPolygon(p, g.poly)) continue; const s = slopeAt(g.grid, p); if (s && s.percent >= .5) arrows.push({ p, d: s.downhill, pc: s.percent });
    }
    const f = { img: cv, x0, y0, arrows, step }; this.cache.set(key, f); return f;
  }
  draw({ hole, id, pin, ball, me, meNear, dark, hideSlope, bunkers, top = 60 }) {
    const v = this.v, c = v.ctx, g = hole.green; v.resize(); if (!v.w) return;
    const l = hole.line, a = l[l.length - 2], up = [g.center[0] - a[0], g.center[1] - a[1]];
    v.bounds = [g.center[0] - 30, g.center[1] - 30, g.center[0] + 30, g.center[1] + 30];
    v.fit(g.poly, up, { t: top, r: 30, b: 40, l: 30 }); this.up = up;
    c.fillStyle = dark ? '#2d3d26' : '#a9c983'; c.fillRect(0, 0, v.w, v.h);
    c.fillStyle = dark ? '#cdb98a' : '#f4e2b5'; c.strokeStyle = '#6b5320'; c.lineWidth = 2;
    for (const b of bunkers) if (dist(b[0], g.center) < 60) { v.path(b); c.fill(); c.stroke(); }
    const f = hideSlope ? null : this.field(hole, id);
    c.save(); v.path(g.poly); c.clip();
    if (hideSlope) { c.fillStyle = '#e9f7c4'; c.fillRect(0, 0, v.w, v.h); } else { c.imageSmoothingEnabled = true; v.image(f.img, f.x0, f.y0, CELL / FINE); }
    c.restore(); v.path(g.poly); c.strokeStyle = '#000'; c.lineWidth = 3; c.stroke();
    if (!hideSlope) for (const q of f.arrows) {
      const L = f.step * .36 * Math.min(1.25, .7 + q.pc / 8), s = v.to([q.p[0] - q.d[0] * L, q.p[1] - q.d[1] * L]), e = v.to([q.p[0] + q.d[0] * L, q.p[1] + q.d[1] * L]);
      const t = Math.atan2(e[1] - s[1], e[0] - s[0]), hd = Math.min(11, L * v.k * .8); c.strokeStyle = q.pc >= 4 ? '#fff' : '#000'; c.lineWidth = 2.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(...s); c.lineTo(...e); c.moveTo(e[0] - hd * Math.cos(t - .55), e[1] - hd * Math.sin(t - .55)); c.lineTo(...e); c.lineTo(e[0] - hd * Math.cos(t + .55), e[1] - hd * Math.sin(t + .55)); c.stroke();
    }
    const P = v.to(pin), B = v.to(ball);
    for (const [w, s] of [[6, '#fff'], [3, '#0b57d0']]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(...B); c.lineTo(...P); c.stroke(); }
    if (meNear) { const m = v.to(me); c.fillStyle = '#0b57d0'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(m[0], m[1], 8, 0, 7); c.fill(); c.stroke(); }
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.arc(B[0], B[1], 12, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.arc(P[0], P[1], 8, 0, 7); c.fillStyle = '#000'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = '#000'; c.lineWidth = 4; c.beginPath(); c.moveTo(P[0], P[1]); c.lineTo(P[0], P[1] - 46); c.stroke(); c.fillStyle = '#c4161c'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(P[0] + 1, P[1] - 48); c.lineTo(P[0] + 30, P[1] - 37); c.lineTo(P[0] + 1, P[1] - 26); c.closePath(); c.fill(); c.stroke();
    c.font = font(19); c.fillStyle = dark ? '#fff' : '#000'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (!v.user) c.fillText('Front of green', v.w / 2, v.h - 18);
  }
}
