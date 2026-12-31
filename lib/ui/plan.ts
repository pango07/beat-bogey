// The game plan on the hole screen: the line over the yardages, and the sheet behind it. The sums are in core/plan.ts and docs/COACH.md.
// Worked out on this device each time, with nothing kept and nothing sent. In tournament mode there is none, because the Rules don't let a device pick a club or a line.
import { $, el, btn } from './bits.ts';
import { HoleMap } from './holemap.ts';
import { even, heed, plan, sums } from '../core/plan.ts';
import { PLENTY } from '../core/bag.ts';
import { label } from '../core/clubs.ts';
import { hazardDistances, hazardsForHole } from '../core/yardage.ts';
import { dist, lineLength } from '../core/geo.ts';
import { teeSpot } from '../core/tees.ts';

const HOLD = 12; // metres you can shift about before it's worked out again, so it doesn't change its mind while you tee up
const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);

export class GamePlan {
  declare at: any; declare had: any; declare hz: any; declare io: any; declare map: any; declare now: any; declare view: any; declare want: any;
  /** io: { on(), pack(), hole(n), n(), bag(), extra(a, b), key() changes when wind or hills do, tee() whose tees, dark(), render(), clubs() opens My clubs, live() whether you're out there } */
  constructor(io) {
    this.io = io; this.had = null; this.view = 0; $('planRow').onclick = () => this.open(); $('planClose').onclick = () => $('planBox').close(); $('planPrev').onclick = () => this.turn(-1); $('planNext').onclick = () => this.turn(1); $('planClubs').onclick = () => { $('planBox').close(); this.io.clubs(); };
    new ResizeObserver(() => { if (this.map) { this.map.force = true; this.draw(); } }).observe($('planMap'));
  }
  get enough() { return this.io.bag().length >= PLENTY; }
  make(n, from, used) { const h = this.io.hole(n), P = this.io.pack(); return plan({ hole: h, features: P.features, bag: this.io.bag(), from, used, extra: this.io.extra }); }
  /** The plan from here, or null while it's still being worked out. It takes a moment on a slow phone, so the yardages go up first. */
  from(p, used) {
    const n = this.io.n(), key = `${this.io.pack().id}|${n}|${used}|${this.io.hole(n).par}|${this.io.key()}|${this.io.bag().map((c) => c.name + c.yards).join()}`, h = this.had;
    if (h?.key === key && dist(h.at, p) < HOLD) return h.plan; if (this.want?.key === key && dist(this.want.at, p) < HOLD) return null;
    const w = (this.want = { key, at: [...p] }); setTimeout(() => { if (this.want !== w || this.io.pack()?.id !== key.split('|')[0]) return; this.had = { ...w, plan: this.make(n, w.at, used) }; this.want = null; this.io.render(); }, 20); return null;
  }
  forget() { this.had = this.want = null; }

  /** at: { p, used } where you'd hit from now, or null for no row. The row is only the clubs: what to keep away from is on the hole, and in the sheet. Returns the plan that shows. */
  paint(at) {
    const row = $('planRow'), n = this.io.n(), h = this.io.hole(n); this.at = at; if (!at || !this.io.on()) { row.hidden = true; return null; }
    if (!this.enough) { row.hidden = true; return null; }
    const q = this.from(at.p, at.used); if (at.used && (!q || q.steps.length < 2)) { row.hidden = true; return null; } row.hidden = false; if (!q) { this.put(`w${n}`, 'wait', [el('b', { textContent: 'Game plan' })]); return null; }
    const say = heed(q.steps[0], this.ahead(n, q.steps[0].from)) || sums(q), names = q.steps.map((s) => (s.chip ? 'Chip' : label(s.name))); this.put(`${names}|${say}`, names.length > 3 ? 'many' : '', names.map((t, i) => el('b', { textContent: t, className: i ? '' : 'now' }))); row.setAttribute('aria-label', `Game plan: ${names.join(', then ')}. ${say}`); return q;
  }
  /** Without enough clubs there's no plan, only how it adds up: in the sheet about the shot. */
  few() { if (this.enough || !this.io.on() || this.at?.used !== 0) return ''; const h = this.io.hole(this.io.n()), e = even(h.par, lineLength(h.line)); return `${e.yards ? `${e.shots} shots of ${e.yards} get you on.` : 'On in 2 still makes bogey.'} Add your clubs for a game plan.`; }
  put(sig, cls, cells) { const row = $('planRow'); if (row.dataset.s === sig) return; row.dataset.s = sig; row.className = cls; row.removeAttribute('aria-label'); row.replaceChildren(...cells); }
  ahead(n, p) { const h = this.io.hole(n), P = this.io.pack(); this.hz ||= new WeakMap(); if (!this.hz.has(h)) this.hz.set(h, hazardsForHole(h, P.features, P.holes)); return hazardDistances(p, h, this.hz.get(h)); }

  /* ---------- the sheet ---------- */
  open() { this.view = this.io.n(); $('planBox').showModal(); this.sheet(); $('planBox').scrollTop = 0; }
  turn(k) { const H = this.io.pack().holes.length; do this.view = ((this.view - 1 + k + H) % H) + 1; while (this.io.hole(this.view).unset && this.view !== this.io.n()); this.sheet(); }
  sheet() {
    const n = this.view, h = this.io.hole(n), here = n === this.io.n() && this.at, F = this.io.pack().features, few = !this.enough, used = here ? this.at.used : 0, from = here ? this.at.p : teeSpot(h), q = few ? null : here && this.had?.plan && dist(this.had.at, from) < HOLD ? this.had.plan : this.make(n, from, used), say = [];
    $('planTitle').textContent = `Hole ${n} game plan`; $('planClubs').hidden = !few; this.now = { h, from, q };
    if (few) { const e = even(h.par, lineLength(h.line)); $('planList').replaceChildren(el('li', { className: 'plain' }, el('b', { textContent: e.yards ? `${e.shots} shots of ${e.yards} get you on.` : 'You have 2 shots to get on.' }), el('small', { textContent: 'Two putts from there makes bogey.' }))); $('planSum').textContent = `Type in how far you hit at least ${PLENTY} clubs, and this says which ones to hit and what to keep away from.`; } else {
      $('planList').replaceChildren(...q.steps.map((s) => { const note = heed(s, this.ahead(n, s.from)), d = s.chip ? `${s.yards} yards or so to the middle.` : s.green ? `${s.yards} yards, at the green.` : `${s.club.from === 'about' ? 'About ' : ''}${s.yards} yards. Leaves ${s.left}.`; return el('li', {}, el('b', { textContent: s.chip ? 'Chip on' : `${s.name}${s.part ? ', part swing' : ''}` }), el('small', { textContent: d }), note && el('span', { textContent: note })); }));
      $('planSum').textContent = sums(q);
      const soft = [...new Set(q.steps.filter((s) => s.club?.from === 'about').map((s) => s.name))], real = q.steps.some((s) => s.club?.from === 'real'), typed = q.steps.some((s) => s.club?.from === 'typed');
      if (soft.length) say.push(`You typed in the ${and(soft)}. ${soft.length === 1 ? 'It’s' : 'They’re'} moved to match the clubs you’ve been measured with.`); if (!real && typed) say.push(`It goes by the yards you typed. After 5 good shots with a club, it goes by what you really hit.`);
    }
    if (!here || !this.io.live()) say.push(`From ${this.io.tee()}.`); if (h.parGuess === h.par) say.push('The par is a guess, so check it against the card.'); if (!F.bunkers.length && !F.water.length && !F.streams.length) say.push('The map has no bunkers or water for this course, so look before you pick.'); else if (!few) say.push('It only knows the water and sand on the map. Trees and out of bounds are yours to see.');
    $('planNote').textContent = say.join(' '); $('planHow').hidden = few; if (!this.map) { this.map = new HoleMap($('planMap')); } if (this.map.pack !== this.io.pack()) this.map.setPack(this.io.pack()); this.map.force = true; this.draw();
  }
  draw() {
    if (!$('planBox').open || !this.now) return; const { h, from, q } = this.now, L = q ? q.steps.map((s) => ({ from: s.from, to: s.to, d: dist(s.from, s.to) })) : [];
    this.map.draw({ solo: true, plain: true, hole: h, me: from, live: false, onHole: true, hazards: [], pin: null, dark: this.io.dark(), extra: L.map((l) => l.to), shots: { pts: L.map((l) => l.from), list: L, live: null } });
  }
}
