// The screen between picking a course and playing it: how many holes, where you start, your tees, who's with you and what to keep.
// Tees, friends, shot measuring and tournament mode belong to other parts of the app. This only shows them and changes them there, so nothing
// is kept twice. What's this screen's own is which holes, and whether the round counts: core/setup.ts, docs/SETUP.md.
import { $, el, btn, thumb } from './bits.ts';
import { extend, half, neat, order, span } from '../core/setup.ts';
import { missing } from '../core/pack.ts';

const some = (names) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`);

export class Setup {
  declare draft: any; declare editing: any; declare grid: any; declare holes: any; declare id: any; declare io: any; declare last: any; declare more: any; declare now: any; declare store: any;
  /** io: { pack(), course() on screen, today(), round(id) unfinished today, rounds(), group(id), people(group) their names, scores(group) everyone's, opt, set(name, on), facts(course),
   *  picker, friends(id), listed() on leaderboards at all, save(round), share(group, holes), start(), back(), change() } */
  constructor(store, io) {
    this.store = store; this.io = io; const s = store.get('setup', {}); this.last = s.last || {}; this.now = s.now || null; this.draft = null;
    $('setupBack').onclick = () => { if (this.editing) this.go(); else { this.shut(); io.back(); } }; $('setupGo').onclick = () => this.go();
  }
  keep() { this.store.set('setup', { last: this.last, now: this.now }); }
  /** What was picked here today, before the first score made it a round. */
  picked(id) { return this.now?.course === id && this.now.day === this.io.today() ? this.now : null; }
  /** The holes being played on a course, and whether they count: the round's own once there is one, then the card shared with friends, then what was picked. */
  plan(id) { const r = this.io.round(id); if (r) return r; const g = this.io.group(id), p = this.picked(id) || {}; return g?.plan ? { ...p, nine: g.plan.nine, from: g.plan.from } : p; }
  /** What a round that starts now takes along. */
  bits(id, n) { const p = this.plan(id); return { ...neat(p, n), ...(p.skip && { skip: true }), ...(p.hide && { hide: true }) }; }
  /** What came along from the browser. */
  adopt(d) { if (!this.now && typeof d?.course === 'string') { this.now = d; this.keep(); } }
  /** A finished round is done with it. */
  clear(id) { if (this.now?.course === id) { this.now = null; this.keep(); } }

  /** Where the screen starts from: today's picks, the friends' card, the nine that's left after finishing the other one, or the same as last time here. */
  first(id, n) {
    const p = this.plan(id), r = this.io.round(id); if (this.picked(id) || r || this.io.group(id)?.plan) return { ...(r && !half(r, n, r.scores) ? extend(r, n) : neat(p, n)), skip: !!p.skip, hide: !!p.hide };
    const one = this.io.rounds().findLast((r) => r.course === id && r.day === this.io.today() && r.done), was = one && half(one, n, one.scores); return neat({ nine: was ? 3 - was : this.last[id] }, n);
  }
  open(editing?) { this.editing = !!editing; this.holes = this.io.pack().holes.length; this.id = this.io.pack().id; this.draft = this.first(this.id, this.holes); this.grid = false; this.more = null; this.paint(); }
  shut() { this.draft = null; }
  /** Everything picked goes where it belongs. */
  go() {
    const { nine, from, skip, hide } = this.draft, id = this.id, holes = neat({ nine, from }, this.holes), r = this.io.round(id), g = this.io.group(id); this.shut();
    if (this.holes === 18) this.last[id] = nine || 0; this.now = { course: id, day: this.io.today(), ...holes, ...(skip && { skip }), ...(hide && { hide }) }; this.keep();
    if (r) { for (const k of ['nine', 'from', 'skip', 'hide']) delete r[k]; Object.assign(r, this.bitsOf(this.now)); this.io.save(r); }
    if (g) { const was = g.plan || {}; if (was.nine !== holes.nine || was.from !== holes.from) this.io.share(g, holes); }
    this.io.start(this.editing);
  }
  bitsOf(p) { return { ...neat(p, this.holes), ...(p.skip && { skip: true }), ...(p.hide && { hide: true }) }; }
  /** The holes changed on a friend's phone. */
  heard(id, holes) { const r = this.io.round(id), p = this.picked(id); for (const x of [r, p, this.id === id && this.draft]) if (x) { delete x.nine; delete x.from; Object.assign(x, holes); } if (p) this.keep(); if (r) this.io.save(r); if (this.draft) this.paint(); }

  pick(change) { Object.assign(this.draft, change); this.paint(); }
  paint() {
    if (!this.draft) return; const io = this.io, P = io.pack(), c = io.course(), n = this.holes, D = this.draft, g = io.group(this.id), r = io.round(this.id), scores = [r?.scores, ...(g ? io.scores(g) : [])], begun = scores.some((s) => Object.keys(s || {}).length), out = [];
    const at = (document.activeElement as HTMLElement)?.dataset?.k, key = (e, k) => { e.dataset.k = k; return e; }, held = $('setupBody').querySelector('canvas'), pars = (a, b) => P.holes.slice(a - 1, b).reduce((t, h) => t + h.par, 0), way = order(D, n, ...scores), [a, b] = span(D, n);

    const cv = held?.dataset.id === this.id ? held : el('canvas', { width: 400, height: 110 }); cv.dataset.id = this.id; cv.setAttribute('aria-hidden', 'true'); const lacks = missing(c);
    out.push(el('section', { className: 'where' }, cv, el('div', {}, el('h2', { textContent: c.name }), el('p', { textContent: [c.city, io.facts(c)].filter(Boolean).join('. ') }), lacks.length > 0 && el('p', { className: 'lacks', textContent: `${lacks.join('. ')}.` })), !this.editing && key(btn('Change', () => { this.shut(); io.change(); }, 'bb-btn'), 'course')));

    if (n === 18) {
      const one = (nine, name, x, y) => { const e = key(btn(name, () => this.pick({ nine: nine || undefined, from: !nine && begun && way[0] > 1 ? way[0] : undefined })), `nine${nine}`); e.append(el('small', { textContent: P.open ? `${y - x + 1 === 18 ? 'All' : `${x} to ${y}`}` : `Par ${pars(x, y)}` })); e.setAttribute('aria-pressed', (D.nine || 0) === nine); e.disabled = nine > 0 && span({ nine }, n, ...scores).join() !== `${x},${y}`; return e; };
      out.push(el('section', {}, el('h3', { textContent: 'How many holes?' }), el('div', { className: 'picks3' }, one(0, '18 holes', 1, 18), one(1, 'Front 9', 1, 9), one(2, 'Back 9', 10, 18))));
    }

    const row = (k, label, small, value, act, more?) => { const e = key(el('button', { type: 'button', onclick: act }, el('b', { textContent: label }), small && el('small', { textContent: small }), el('span', { className: 'end' }, ...value)), k); return el('li', {}, e, more); }, rows = [];
    if (!begun) {
      const grid = this.grid && el('div', { className: 'starts' }, ...Array.from({ length: b - a + 1 }, (_, i) => { const h = a + i, e = key(btn(h, () => { this.grid = false; this.pick({ from: h === a ? undefined : h }); $('setupBody').querySelector('[data-k=from]')?.focus({ preventScroll: true }); }), `h${h}`); e.setAttribute('aria-label', `Start on hole ${h}`); e.setAttribute('aria-pressed', h === way[0]); return e; }));
      const e = row('from', 'Start on', '', [`Hole ${way[0]}`], () => { this.grid = !this.grid; this.paint(); }, grid); e.firstChild.setAttribute('aria-expanded', !!this.grid); rows.push(e);
    }
    if (!P.open) {
      const on = io.picker.on, H = P.holes.slice(a - 1, b), typed = b - a + 1 === n && on && io.picker.mine().set[on]?.yards, yd = typed || H.reduce((t, h) => t + (h.from?.yards ?? Object.values(h.yards)[0]), 0), about = !typed && H.some((h) => h.from?.about || h.straight);
      rows.push(row('tees', 'Your tees', yd ? `${about ? 'About ' : ''}${Math.round(yd).toLocaleString('en-US')} yards` : '', on ? [io.picker.dot(), on] : ['Back tees'], () => io.picker.open()));
    }
    const names = g ? io.people(g) : []; rows.push(row('who', 'Who’s playing', g?.code ? 'Sharing scores' : '', [names.length ? `You${names.length < 2 ? ' and' : ','} ${some(names)}` : 'Just you'], () => io.friends(this.id)));
    out.push(el('ul', { className: 'list sets' }, ...rows));

    const track = (on, name) => { const e = key(btn(name, () => { io.set('shots', on); this.paint(); }), `shots${+on}`); e.setAttribute('aria-pressed', !!io.opt.shots === on); return e; };
    out.push(el('section', {}, el('h3', { textContent: 'What to keep' }), el('div', { className: 'picks2' }, track(false, 'Scores'), track(true, 'Scores and shots')), el('p', { className: 'fine', textContent: io.opt.shots ? 'Also measures each shot. Tap once when you reach your ball.' : 'One tap a hole.' })));

    const box = (k, on, name, small, act) => { const i = key(el('input', { type: 'checkbox', checked: on, onchange: () => { act(i.checked); this.paint(); } }), k); return el('label', {}, i, el('span', {}, el('b', { textContent: name }), el('small', { textContent: small }))); }, board = io.listed() && !P.open;
    const odd = [io.opt.tour && 'Tournament mode is on', D.skip && 'Not in your handicap', D.hide && board && 'Not on the leaderboard'].filter(Boolean); this.more ??= odd.length > 0;
    const more = el('details', { className: 'more', open: this.more, ontoggle: () => { this.more = more.open; } }, key(el('summary', {}, el('b', { textContent: 'More settings' }), el('small', { textContent: odd.length ? `${odd.join('. ')}.` : `Tournament mode${board ? ', handicap and leaderboard' : ' and handicap'}` })), 'more'), el('div', { className: 'switches' },
      box('tour', !!io.opt.tour, 'Tournament mode', 'For events played by the Rules of Golf. Hides hill and wind yardage, green slopes and club picks.', (v) => io.set('tour', v)),
      box('count', !D.skip, 'Count it for my handicap', 'Turn it off to leave this round out of your estimate.', (v) => { D.skip = !v; }),
      board && box('board', !D.hide, 'Show it on the leaderboard', `Turn it off to keep this round off it.${g ? ' Friends on your card still see your scores.' : ''}`, (v) => { D.hide = !v; })));
    out.push(more); if (g && names.length && this.editing) out.push(el('p', { className: 'fine', textContent: 'The holes are the same for everyone on the card.' }));

    $('setupTitle').textContent = this.editing ? 'Round setup' : 'Set up your round'; $('setupGo').textContent = this.editing ? 'Keep playing' : `Tee off on hole ${way[0]}`; $('setupBody').replaceChildren(...out); if (cv !== held) thumb(cv, P);
    if (at) $('setupBody').querySelector(`[data-k=${at}]`)?.focus({ preventScroll: true });
  }
}
