// Asking for a course that's missing or can't be played yet, and hearing about it here once it's in. It's on the phone first and goes out
// when there's a signal. gg.asks: { id, list: [{ name, city, lat?, lon?, at }], dirty }. The random number is only for this, so one phone
// counts once. No account, no position. docs/REQUESTS.md
import { $, el, btn } from './bits.ts';
import { check, close, keyOf, Known, LONGEST, MOST } from '../core/requests.ts';
import { still } from '../core/library.ts';

export class Requests {
  declare box: any; declare busy: any; declare d: any; declare done: any; declare full: any; declare io: any; declare made: any; declare met: any; declare note: any; declare stuck: any; declare timer: any; declare tried: any; declare v: any;
  /** io: { store, newId(), api(path, body), on(), courses(), wait(), saved(id), get(course), row(course, how), away(course), changed() } */
  constructor(io) {
    this.io = io; this.d = { id: '', list: [], ...io.store.get('asks', {}) }; this.box = $('askBox'); $('askClose').onclick = () => this.box.close(); this.full = false;
    addEventListener('online', () => this.send()); document.addEventListener('visibilitychange', () => this.send());
  }
  keep() { this.io.store.set('asks', this.d); }
  find(r) { const k = keyOf(r); return this.d.list.find((a) => keyOf(a) === k); }
  /** The lists, ready to look things up in. Made again only when they change. */
  get known() { const c = this.io.courses(), w = this.io.wait(); if (this.made?.c !== c || this.made.w !== w) this.made = { c, w, k: new Known(c, w) }; return this.made.k; }

  add({ name, city, lat, lon }) {
    if (this.find({ name, city })) return true; this.full = this.d.list.length >= MOST; if (this.full) { this.io.changed(); return false; }
    this.d.id ||= this.io.newId(); this.d.list = [...this.d.list, { name, city, ...(Number.isFinite(lat) && { lat, lon }), at: Date.now() }]; $('askSay').textContent = `Requested ${name}`; this.changed(); return true;
  }
  undo(r) { const k = keyOf(r); this.d.list = this.d.list.filter((a) => keyOf(a) !== k); this.full = false; $('askSay').textContent = `Took back ${r.name}`; this.changed(); }
  changed() { this.d.dirty = (this.d.dirty || 0) + 1; this.keep(); clearTimeout(this.timer); this.timer = setTimeout(() => this.send(), 2500); this.io.changed(); }
  /** The whole list goes each time, so a call that got lost, or went twice, does no harm. */
  async send() {
    if (!this.d.dirty || this.busy || !this.io.on()) return; this.busy = true; clearTimeout(this.timer); const was = this.d.dirty;
    try { await this.io.api('/request', { id: this.d.id, want: this.d.list.map(({ name, city }) => ({ name, city })) }); if (this.d.dirty === was) this.d.dirty = 0; this.stuck = false; this.keep(); this.io.changed(); } catch { if (!this.stuck) { this.stuck = true; this.io.changed(); } } // it goes the next time there's a signal
    finally { this.busy = false; }
    if (this.d.dirty > was) this.send();
  }
  /** For the iPhone's home screen app, which starts with nothing: the same number, so it's still one phone. */
  bag() { return this.d.list.length ? { id: this.d.id, list: this.d.list, dirty: this.d.dirty } : undefined; }
  adopt(d) { if (!/^[\w-]{20,40}$/.test(d?.id) || !Array.isArray(d.list) || this.d.id) return; this.d = { id: d.id, list: d.list.filter((a) => !check(a).wrong).slice(0, MOST), dirty: d.dirty ? 1 : 0 }; this.keep(); }

  get says() { return this.d.dirty && (this.stuck || navigator.onLine === false) ? 'Requested. It goes out when you have a signal.' : 'Requested. We add the most wanted ones first.'; }
  /** A course on our list that can't be played yet: one tap asks for it. */
  row(c) {
    const has = this.find(c), got = has && this.inNow(has); if (got) return this.inRow(has, got); const b = has ? btn('Undo', () => this.undo(c), 'bb-btn-quiet bb-btn') : btn('Request', () => this.add(c), 'bb-btn'); b.setAttribute('aria-label', `${b.textContent}${has ? ' the request for' : ''} ${c.name}`);
    return el('li', { className: has ? 'asked' : 'later' }, el('div', { className: 'item' }, el('b', { textContent: c.name }), has ? el('small', {}, c.city, el('span', { textContent: this.says })) : el('small', { textContent: `${c.city}. ${c.why}` }), this.io.on() && el('span', { className: 'end' }, b)));
  }
  /** Close ones, when a search finds nothing. */
  near(text, spot) { const c = this.io.courses(), w = this.io.wait(), key = [text, c.length, w.length, spot?.lat].join('|'); if (this.tried?.key !== key) this.tried = { key, list: still(close([...c, ...w], text, spot, 4), c).slice(0, 3) }; return this.tried.list; }
  /** What's under the list. any: how many the search found, near: how many it only guessed. */
  paintBar(text, any, near) {
    const bar = $('askBar'), mine = !text && this.d.list.filter((a) => !this.inNow(a)), typed = text && this.d.list.find((a) => keyOf({ name: a.name }) === keyOf({ name: text })); bar.hidden = !this.io.on(); if (bar.hidden) return;
    const none = text && !any, ask = btn(!none ? 'Can’t find your course? Request it' : near ? 'None of these? Request it' : 'Request it', () => this.open(text), none ? `bb-btn wide${near ? '' : ' bb-btn-primary'}` : 'bb-btn-quiet bb-btn wide');
    bar.replaceChildren(...[this.full && el('p', { className: 'bad', role: 'alert', textContent: `You have ${MOST} requests open. Take one back first.` }), none && typed ? el('ul', { className: 'list' }, this.row(typed)) : ask,
      mine?.length > 0 && el('section', {}, el('h2', { className: 'bb-h2', textContent: mine.length < this.d.list.length ? 'Your other requests' : 'Your requests' }), el('ul', { className: 'list' }, ...[...mine].reverse().map((a) => this.row({ city: '', ...a }))))].filter(Boolean));
  }

  /** For a course that's on no list: its name, and where it is. */
  open(name = '') { this.v = { name, city: '' }; this.note = ''; this.met = null; this.done = null; this.paint(); this.box.showModal(); $('askBody').querySelector(name ? '[name=city]' : '[name=name]')?.focus(); }
  submit() {
    const c = check(this.v); if (c.wrong) { this.note = c.wrong; return this.paint(); } const m = this.known.match(c); this.note = '';
    if (m?.open) this.met = m; else if (this.add(m || c)) this.done = m || c; else this.note = `You have ${MOST} requests open. Take one back first.`; this.paint();
  }
  paint() {
    const p = (textContent, className = 'lead') => el('p', { className, textContent }), close = () => this.box.close(), body = $('askBody'); $('askTitle').textContent = this.done ? 'Got it' : this.met ? 'We have that one' : 'Request a course'; $('askClose').textContent = this.done ? 'Done' : 'Close';
    if (this.done) return body.replaceChildren(p(`${this.done.name}${this.done.city ? ` in ${this.done.city}` : ''} is on the list.`), p('We add the most wanted courses first. If yours gets in, the Play screen will tell you.', ''));
    if (this.met) { const c = this.io.courses().find((x) => keyOf(x) === this.met.key), has = c && this.io.saved(c.id); return body.replaceChildren(p(`${this.met.name} in ${this.met.city} is ready to play.`), has ? p('It’s already on your phone.', '') : btn('Get it', () => { close(); this.io.get(c); }, 'bb-btn bb-btn-primary wide'), btn('Mine’s a different one', () => { this.met = null; this.note = 'Then add what tells them apart, like the name of the course there.'; this.paint(); }, 'bb-btn-quiet bb-btn wide')); }
    const field = (k, label, more) => { const i = el('input', { type: 'text', name: k, value: this.v[k], maxLength: LONGEST[k], autocomplete: 'off', oninput: () => { this.v[k] = i.value; }, ...more }); return el('label', {}, label, i); };
    body.replaceChildren(el('form', { className: 'form', noValidate: true, onsubmit: (e) => { e.preventDefault(); this.submit(); } }, field('name', 'Name of the course', { autocapitalize: 'words' }), field('city', 'Town and state', { placeholder: 'Like Reno, NV', autocapitalize: 'words' }),
      this.note && el('p', { className: 'bad', role: 'alert', textContent: this.note }), el('button', { className: 'bb-btn bb-btn-primary', textContent: 'Request it' })), el('p', { className: 'fine' }, 'No account needed. ', el('a', { href: 'privacy.html#requests', textContent: 'What we keep' })));
  }

  /** The course somebody asked for, once it can be played. */
  inNow(a) { const m = this.known.match(a); return (m?.open && this.io.courses().find((x) => keyOf(x) === m.key)) || null; }
  /** Courses that got in since they were asked for. */
  arrived() { return this.d.list.map((a) => ({ a, c: this.inNow(a) })).filter((x) => x.c); }
  /** The same in the course list, newest first, where a phone with no course yet starts. */
  inRows() { return this.arrived().reverse().filter((x, i, all) => all.findIndex((y) => y.c === x.c) === i).map(({ a, c }) => ({ c, row: this.inRow(a, c) })); }
  inRow(a, c) {
    const has = this.io.saved(c.id), hide = !has && btn('Hide', () => { for (const x of this.arrived()) if (x.c === c) this.drop(x.a); this.io.changed(); }, 'bb-btn-quiet bb-btn'); if (hide) hide.setAttribute('aria-label', `Hide ${c.name}`);
    return this.io.row(c, { className: 'asked in', quiet: hide, line: [[c.city, this.io.away(c)].filter(Boolean).join('. '), el('span', { textContent: has ? 'It’s in, and saved on this phone.' : 'It’s in. Get it on Wi-Fi.' })] });
  }
  /** The card on the Play screen, one course at a time, until it's saved or put away. This all happens on the phone: nothing gets sent to anyone. */
  paintCard() {
    const box = $('askCard'), next = this.d.list.length && this.io.courses().length ? this.arrived() : []; for (const { a, c } of next.filter((x) => this.io.saved(x.c.id))) this.drop(a);
    const n = next.find((x) => !this.io.saved(x.c.id)); box.hidden = !n; if (!n) { box.replaceChildren(); return; } const { a, c } = n; if (box.dataset.id === c.id && box.children.length) return; box.dataset.id = c.id;
    const get = btn('Get it', () => { get.disabled = true; get.textContent = 'Getting it'; this.io.get(c).then(() => { box.dataset.id = ''; this.paintCard(); }); }, 'bb-btn'); box.replaceChildren(el('p', { className: 'bb-label', textContent: 'You asked for it' }), el('h2', { className: 'bb-h2', textContent: `${c.name} is in` }), el('p', { className: 'words', textContent: `${c.city}. Get it on Wi-Fi and it works with no signal.` }), el('div', { className: 'row' }, get, btn('Hide', () => { this.drop(a); this.paintCard(); }, 'bb-btn')));
  }
  /** It's in, so there's nothing left to ask. The server leaves it out by itself, so this doesn't need telling. */
  drop(a) { this.d.list = this.d.list.filter((x) => x !== a); this.keep(); }
}

/* ---------- the owner's list ---------- */
const WHY = { holes: 'No holes on the map', numbers: 'Holes have no numbers', greens: 'Some greens missing', par: 'Some pars missing', survey: 'No height survey', check: 'Didn’t pass a check' };
/** The most wanted, for the growth page. What people typed only ever goes in as text, and says it was typed. */
export function wanted(list, { all, more, off }) {
  if (!Array.isArray(list)) return ''; const show = all ? list : list.slice(0, 5), n = (v) => v.toLocaleString('en-US');
  const rows = show.map((g) => el('li', {}, el('span', {}, el('b', { textContent: g.name }), el('small', { textContent: [g.city || (g.listed ? '' : 'No town given'), g.listed ? WHY[g.code] || '' : 'Typed in, not on our list'].filter(Boolean).join('. ') }), !g.listed && all && btn('Not a course', (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to take it off'; return; } e.target.disabled = true; off(g); }, 'bb-btn-quiet bb-btn')), el('strong', {}, n(g.players), el('small', { textContent: g.players === 1 ? 'player' : 'players' }))));
  return el('section', { id: 'wanted' }, el('h3', { textContent: 'Most wanted courses' }), list.length ? el('ol', {}, ...rows) : el('p', { className: 'fine', textContent: 'Nobody has requested one yet.' }), list.length > 5 && !all ? btn(`See all ${n(list.length)}`, more, 'bb-btn wide') : list.some((g) => !g.listed) && !all ? btn('See more', more, 'bb-btn-quiet bb-btn wide') : '');
}
