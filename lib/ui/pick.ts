// "Which green is hole 5?" The whole course from above, for courses the map has no hole numbers for. Tap the green, and the tee where the map
// has no line to it. core/numbering.ts has the rest. What you tap stays on this phone.
import { $, btn, el } from './bits.ts';
import { View, pill, font } from './view.ts';
import { pointers } from './pointers.ts';
import { dist, pointInPolygon } from '../core/geo.ts';
import { yards } from '../core/yardage.ts';
import { canStart, SHORT } from '../core/numbering.ts';

const DAY = { rough: '#e9f1da', fairway: '#c5e594', edge: '#8fa86f', green: '#4db53a', used: '#cfdcbb', bunker: '#f6e3ae', water: '#2f86d6', tee: '#9ccc66', ink: '#0b1f17', line: '#0b1f1766' }, NIGHT = { rough: '#1c271a', fairway: '#3f5b31', edge: '#0c130a', green: '#7ed957', used: '#3d4f35', bunker: '#cdb98a', water: '#1f5c9c', tee: '#5d8047', ink: '#fff', line: '#ffffff66' };

export class HolePicker {
  declare g: any; declare io: any; declare key: any; declare twice: any; declare v: any;
  /** io: { pack(), n(), me() where you are when you're on the course or null, set(n, green, tee), go(k), undo() the hole that can be taken back or 0, back(), say(t), dark(), render() } */
  constructor(io) {
    this.io = io; this.v = new View($('pickMap')); this.v.maxK = 6; this.g = -1; this.twice = -1;
    pointers($('pickMap'), this.v, { view: () => io.render(), down: () => null, drag() {}, tap: (p) => this.tap(p), swipe: (k) => io.go(k) });
  }
  /** Another course, or another hole: forget a half finished answer. */
  fresh(all?) { this.g = -1; this.twice = -1; if (all) { this.v.user = null; this.v.whole = null; } }
  tap(p) {
    const { open, holes } = this.io.pack(), n = this.io.n(), near = (list, get, most) => { let best = -1, d = most; list.forEach((x, i) => { const q = this.v.to(get(x)), e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; best = i; } }); return best; };
    if (this.g < 0) {
      const w = this.v.from(...p); let i = open.greens.findIndex((g) => pointInPolygon(w, g.poly)); if (i < 0) i = near(open.greens, (g) => g.center, 34); if (i < 0) return this.io.say('Tap one of the green spots.');
      const other = holes.find((h) => h.gi === i && h.n !== n); if (other && this.twice !== i) { this.twice = i; return this.io.say(`That’s hole ${other.n}’s green. Tap it again if they share it.`, 5000); }
      if (open.greens[i].line) return this.done(i, null); this.g = i; return this.io.render();
    }
    const t = near(open.tees, (x) => (canStart(x.c, open.greens[this.g]) ? x.c : [1e9, 1e9]), 26), spot = t >= 0 ? open.tees[t].c : this.v.from(...p); this.start(spot);
  }
  start(p) { const g = this.io.pack().open.greens[this.g]; if (!canStart(p, g)) return this.io.say(yards(dist(p, g.center)) < SHORT ? 'That’s right by the green. Tap where the hole starts.' : 'That’s too far from the green for one hole.'); this.done(this.g, p); }
  done(g, tee) { this.fresh(); this.io.set(this.io.n(), g, tee); }

  paint() {
    const n = this.io.n(), pack = this.io.pack(), me = this.io.me(), tee = this.g >= 0, on = tee && me && canStart(me, pack.open.greens[this.g]), first = pack.holes.every((h) => h.unset), back = this.io.undo(), sig = [pack.id, n, tee, on, first, back].join();
    if ($('pickPanel').dataset.s !== sig) {
      $('pickPanel').dataset.s = sig; $('pickPanel').replaceChildren(el('p', { className: 'q', role: 'status', textContent: tee ? `Where does hole ${n} start?` : `Which green is hole ${n}?` }),
        el('p', { textContent: tee ? (on ? 'Tap the tee on the map, or stand on it.' : 'Tap the tee on the map.') : first ? 'The map here has no hole numbers. Tap each green once and this phone remembers.' : 'Tap it on the map. Pinch to zoom in.' }),
        el('div', { className: 'row' }, on && btn('I’m on the tee', () => this.start(this.io.me() || me), 'bb-btn bb-btn-primary'), tee ? btn('Another green', () => { this.fresh(); this.io.render(); }, 'bb-btn') : back > 0 && btn(`Undo hole ${back}`, () => { this.fresh(); this.io.back(); }, 'bb-btn')));
    }
    this.draw(pack, n, me);
  }
  draw(pack, n, me) {
    const v = this.v, c = v.ctx, P = this.io.dark() ? NIGHT : DAY, F = pack.features, O = pack.open; v.resize(); if (!v.w) return;
    const pts = [...O.greens.flatMap((g) => [g.center, ...(g.line || [])]), ...O.tees.map((t) => t.c)], xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    v.bounds = [Math.min(...xs) - 100, Math.min(...ys) - 100, Math.max(...xs) + 100, Math.max(...ys) + 100]; const pick = O.greens[this.g], from = pick ? O.tees.filter((t) => canStart(t.c, pick)) : O.tees, key = `${pack.id}|${v.w}x${v.h}|${this.g}`; if (this.key !== key) { this.key = key; v.user = null; }
    if (!v.user) v.fit(pick && from.length ? [pick.center, ...from.map((t) => t.c)] : pts, (w > h) === (v.w > v.h) ? [0, 1] : [1, 0], { t: 84, r: 30, b: 30, l: 30 }); // north is up, or east when that makes it bigger. Asking for the tee, only the part it can be in
    c.fillStyle = P.rough; c.fillRect(0, 0, v.w, v.h); c.lineJoin = c.lineCap = 'round'; const fill = (list, color, edge?) => { for (const p of list) { v.path(p); c.fillStyle = color; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = 1; c.stroke(); } } };
    fill(F.fairways, P.fairway, P.edge); fill(F.water.map((q) => q.poly), P.water); c.strokeStyle = P.water; c.lineWidth = 2; for (const s of F.streams) { v.path(s, false); c.stroke(); } fill(F.bunkers, P.bunker);
    const tee = this.g >= 0; for (const t of from) { const q = v.to(t.c), r = tee ? 7 : 3; c.beginPath(); c.roundRect(q[0] - r, q[1] - r, 2 * r, 2 * r, 2); c.fillStyle = tee ? '#fff' : P.tee; c.fill(); if (tee) { c.strokeStyle = '#0b1f17'; c.lineWidth = 2; c.stroke(); } }
    const by = new Map(); for (const q of pack.holes) if (!q.unset) by.set(q.gi, [...(by.get(q.gi) || []), q]);
    for (const q of pack.holes) if (!q.unset) { v.path(q.line, false); c.strokeStyle = P.line; c.lineWidth = 3; c.stroke(); }
    const boxes = [], free = [];
    O.greens.forEach((g, i) => {
      const q = v.to(g.center), used = by.get(i), mine = this.g === i; v.path(g.poly); c.fillStyle = used || (tee && !mine) ? P.used : P.green; c.fill();
      if (used) { const b = pill(c, used.map((x) => x.n).join(', '), q[0], q[1], { bg: '#0b1f17', ink: '#fff', edge: '#fff', px: 19 }); boxes.push(b); return; }
      const r = Math.max(tee && !mine ? 6 : 12, 9 * v.k); c.beginPath(); c.arc(q[0], q[1], r, 0, 7); c.fill(); c.strokeStyle = mine ? '#ff6618' : tee ? P.edge : '#0b1f17'; c.lineWidth = mine ? 6 : tee ? 1 : 3; c.stroke(); boxes.push([q[0] - r, q[1] - r, q[0] + r, q[1] + r]); if (!tee) free.push([g, q, r]);
    });
    if (!me) return; const m = v.to(me);
    // How far each one is from you, where there's room: standing on the tee, that alone often says which it is.
    for (const [g, q, r] of free.sort((a, b) => dist(a[0].center, me) - dist(b[0].center, me))) { if (!canStart(me, g)) continue; const t = yards(dist(me, g.center)), x = q[0], y = q[1] + r + 13, b = [x - 20, y - 12, x + 20, y + 12]; if (boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; boxes.push(b); c.font = font(18); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = P.rough; c.fillStyle = P.ink; c.strokeText(t, x, y); c.fillText(t, x, y); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(m[0], m[1], 12, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = '#000'; c.stroke(); c.fillStyle = '#0b57d0'; c.beginPath(); c.arc(m[0], m[1], 8, 0, 7); c.fill();
  }
}
