// Canvas plumbing shared by the hole map and the green map.
export class View {
  declare bounds: any; declare c: any; declare canvas: any; declare ctx: any; declare dpr: any; declare h: any; declare k: any; declare k0: any; declare maxK: any; declare ox: any; declare oy: any; declare up: any; declare user: any; declare w: any; declare whole: any;
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.c = [0, 0]; this.k = 1; this.up = [0, 1]; this.ox = this.oy = 0; this.user = null; this.k0 = 1; this.maxK = 16; this.bounds = null; }
  resize() {
    const r = this.canvas.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
    this.w = r.width; this.h = r.height; this.dpr = d;
    const W = Math.round(r.width * d), H = Math.round(r.height * d);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  /** Fit points on screen with `up` pointing to the top. pad = {t,r,b,l} in px. */
  fit(pts, up, pad, minSpan = 0) {
    const m = Math.hypot(...up) || 1; this.up = [up[0] / m, up[1] / m];
    const [ux, uy] = this.up, A = pts.map(([x, y]) => [x * uy - y * ux, x * ux + y * uy]);
    let x0 = Math.min(...A.map((a) => a[0])), x1 = Math.max(...A.map((a) => a[0])), y0 = Math.min(...A.map((a) => a[1])), y1 = Math.max(...A.map((a) => a[1]));
    if (y1 - y0 < minSpan) { const e = (minSpan - y1 + y0) / 2; y0 -= e; y1 += e; }
    const w = this.w - pad.l - pad.r, h = this.h - pad.t - pad.b;
    this.k = Math.min(w / (x1 - x0), h / (y1 - y0));
    const X = (x0 + x1) / 2, Y = (y0 + y1) / 2; this.c = [X * uy + Y * ux, -X * ux + Y * uy];
    this.ox = pad.l + w / 2; this.oy = pad.t + h / 2; this.k0 = this.k; this.whole = { c: this.c, ox: this.ox, oy: this.oy };
    if (this.user) this.look(this.user.c, this.user.k);
  }
  /** Zoom and pan. `user` holds the view someone chose by hand, and is null while the whole hole or green is shown. */
  look(c, k) {
    const b = this.bounds; if (b) c = [Math.max(b[0], Math.min(b[2], c[0])), Math.max(b[1], Math.min(b[3], c[1]))];
    this.user = { c, k }; this.c = c; this.k = k; this.ox = this.w / 2; this.oy = this.h / 2;
  }
  zoomAt(f, sx, sy) {
    const p = this.from(sx, sy), k = Math.min(Math.max(this.maxK, this.k0), this.k * f);
    if (k <= this.k0 * 1.02) { this.reset(); return; }
    const [ux, uy] = this.up, a = (sx - this.w / 2) / k, b = (this.h / 2 - sy) / k;
    this.look([p[0] - (a * uy + b * ux), p[1] - (-a * ux + b * uy)], k);
  }
  pan(dx, dy) { if (this.user) this.look(this.from(this.w / 2 - dx, this.h / 2 - dy), this.k); }
  reset() { this.user = null; if (this.whole) { this.k = this.k0; this.c = this.whole.c; this.ox = this.whole.ox; this.oy = this.whole.oy; } }
  to([x, y]) { const dx = x - this.c[0], dy = y - this.c[1], [ux, uy] = this.up; return [this.ox + (dx * uy - dy * ux) * this.k, this.oy - (dx * ux + dy * uy) * this.k]; }
  from(sx, sy) { const a = (sx - this.ox) / this.k, b = (this.oy - sy) / this.k, [ux, uy] = this.up; return [this.c[0] + a * uy + b * ux, this.c[1] - a * ux + b * uy]; }
  path(pts, close = true) { const c = this.ctx; c.beginPath(); pts.forEach((p, i) => { const s = this.to(p); i ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1]); }); if (close) c.closePath(); }
  /** Draw an image whose pixel (0,0) is world (x0,y0), one pixel = step metres, rows going north. */
  image(img, x0, y0, step) {
    const [ux, uy] = this.up, k = this.k * step, d = this.dpr, o = this.to([x0, y0]), c = this.ctx;
    c.save(); c.setTransform(d * k * uy, -d * k * ux, -d * k * ux, -d * k * uy, d * o[0], d * o[1]); c.drawImage(img, -0.5, -0.5); c.restore();
  }
}
export const font = (px, w = 700) => `${w} ${px}px "Barlow Condensed", sans-serif`;
export function pill(ctx, text, x, y, { bg = '#fff', ink = '#000', edge = '#000', px = 19 } = {}) {
  ctx.font = font(px); const w = ctx.measureText(text).width + px * .8, h = px * 1.35;
  ctx.fillStyle = bg; ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + px * .05);
  return [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
}
/** What to print for a hazard: one number for a creek, near and far for everything else. */
export function range(h, sep) {
  const y = (m) => Math.round(m / .9144), a = y(h.reach), b = y(h.carry);
  if (h.kind === 'stream' && h.where !== 'across') return `from ${a}`;
  return b - a < 3 ? `${a}` : `${a}${sep}${b}`;
}
