// Small helpers the screens share.
export const $ = (id: string): any => document.getElementById(id);
export const el = (tag: string, props: Record<string, any> = {}, ...kids: any[]): any => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false)); return e; };
export const btn = (textContent: string | number, onclick: (e?: any) => any, className = ''): any => el('button', { type: 'button', textContent, onclick, className });
/** Puts a text on the screen, if it isn't there already. It changes the words in place, which is less work than new ones each time you take a step, and keeps recordings small (replay.ts). */
export const text = (id: string, v: any) => { const e = $(id), t = String(v ?? ''), n = e.firstChild; if (e.textContent === t) return; if (n?.nodeType === 3 && n === e.lastChild && t) n.data = t; else e.textContent = t; };
export const over = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`);
export const dayName = (r) => { const [y, m, d] = r.day.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(y !== new Date().getFullYear() && { year: 'numeric' }) }); };
/** A score with golf's own mark round it. mark comes from core/bogey.ts. */
export const scoreMark = (v, m) => { const s = el('span', { className: 'bb-score', textContent: v || '–' }); s.dataset.s = m; return s; };
export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

/** The whole course from above, as a small picture. Drawn from the saved course, so it works with no signal. */
export function thumb(canvas, pack) {
  const d = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth || +canvas.width, h = canvas.clientHeight || +canvas.height, c = canvas.getContext('2d'); if (!w || !h) return; canvas.width = w * d; canvas.height = h * d;
  const holes = pack.open ? pack.open.greens.map((g) => ({ line: g.line || [g.center], green: g })) : pack.holes, pts = holes.flatMap((q) => [...q.line, ...q.green.poly]); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const turn = (x1 - x0 < y1 - y0) === (w > h), W = turn ? y1 - y0 : x1 - x0, H = turn ? x1 - x0 : y1 - y0, k = Math.min((w - 16) / W, (h - 16) / H), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; // long side along the long side
  const to = ([x, y]) => (turn ? [w / 2 + (y - my) * k, h / 2 + (x - mx) * k] : [w / 2 + (x - mx) * k, h / 2 - (y - my) * k]), path = (p, shut = true) => { c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...to(q))); if (shut) c.closePath(); }, F = pack.features;
  c.scale(d, d); c.fillStyle = '#9cc46a'; c.fillRect(0, 0, w, h); c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#7dab52'; for (const t of F.trees || []) { c.beginPath(); c.arc(...to(t), Math.max(0.7, (t[3] || 3.5) * k * 1.3), 0, 7); c.fill(); }
  c.fillStyle = '#c9ec8f'; c.strokeStyle = '#c9ec8f'; c.lineWidth = Math.max(1, 26 * k); for (const q of holes) { path(q.line, false); c.globalAlpha = 0.45; c.stroke(); c.globalAlpha = 1; } for (const p of F.fairways) { path(p); c.fill(); }
  c.fillStyle = '#2f86d6'; for (const q of F.water) { path(q.poly); c.fill(); }
  c.fillStyle = '#fbe9bd'; for (const p of F.bunkers) { path(p); c.fill(); }
  c.fillStyle = '#1e9e54'; c.strokeStyle = '#0b1f17'; c.lineWidth = h > 90 ? 1.4 : 0.8; for (const q of holes) { path(q.green.poly); c.fill(); c.stroke(); }
  if (h > 90) for (const q of holes) { const [x, y] = to(q.green.center), s = 7; c.strokeStyle = '#0b1f17'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 2 * s); c.stroke(); c.fillStyle = '#ff6618'; c.beginPath(); c.moveTo(x, y - 2 * s); c.lineTo(x + s * 1.15, y - 1.5 * s); c.lineTo(x, y - s); c.fill(); }
}

/** The moment after a score. It never takes a tap and is gone in under two seconds. */
let cheerTimer;
export function cheer(box, { word, line, party }) {
  clearTimeout(cheerTimer); const bits = [];
  if (party && !still) for (let i = 0; i < 26; i++) { const b = document.createElement('i'), a = Math.random() * 6.28, r = 140 + Math.random() * 230; b.style.cssText = `--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 60}px;--r:${Math.random() * 900 - 450}deg;background:${['#ff6618', '#ffc91f', '#1e9e54', '#fff', '#1667c7'][i % 5]};animation-delay:${Math.random() * 90}ms`; bits.push(b); }
  box.className = ''; box.replaceChildren(...bits, el('div', {}, el('b', { textContent: word }), line && el('span', { textContent: line }))); box.hidden = false;
  return new Promise<void>((done) => { cheerTimer = setTimeout(() => { box.className = 'out'; cheerTimer = setTimeout(() => { box.hidden = true; done(); }, 240); }, party ? 1600 : 1250); });
}
