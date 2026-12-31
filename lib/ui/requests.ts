// Asking for a course that's missing or can't be played yet, and hearing about it here once it's in. It's on the phone first and goes out
// when there's a signal. gg.asks: { id, list: [{ name, city, lat?, lon?, at }], dirty, mail?, post?, heard? }. The random number is only for this,
// so one phone counts once. No account, no position. mail is where to write once a course is in, only if they want that. docs/REQUESTS.md
import { $, el, btn } from './bits.ts';
import { check, close, keyOf, Known, LONGEST, mail, MOST } from '../core/requests.ts';
import { still } from '../core/library.ts';

const HOUR = 3600e3, ODD = 'That email doesn’t look right.', MAILBOX = { type: 'email', inputMode: 'email', autocomplete: 'email', maxLength: 254, placeholder: 'name@example.com' };
export class Requests {
  declare box: any; declare busy: any; declare d: any; declare done: any; declare full: any; declare io: any; declare made: any; declare met: any; declare note: any; declare stuck: any; declare timer: any; declare tried: any; declare v: any; declare writing: any;
  /** io: { store, newId(), api(path, body), on(), courses(), wait(), saved(id), get(course), row(course, how), away(course), changed(), asked() one more, tells(): can the server send mail, email(): the account's */
  constructor(io) {
    this.io = io; this.d = { id: '', list: [], ...io.store.get('asks', {}) }; this.box = $('askBox'); $('askClose').onclick = () => this.box.close(); this.full = false;
    addEventListener('online', () => this.send()); document.addEventListener('visibilitychange', () => this.send());
  }
  keep() { this.io.store.set('asks', this.d); }
  find(r) { const k = keyOf(r); return this.d.list.find((a) => keyOf(a) === k); }
  /** The lists, ready to look things up in. Made again only when they change. */
  get known() { const c = this.io.courses(), w = this.io.wait(); if (this.made?.c !== c || this.made.w !== w) this.made = { c, w, k: new Known(c, w) }; return this.made.k; }

  add({ name, city, lat, lon }) {
    if (this.find({ name, city })) return true; this.tidy(); this.full = this.d.list.length >= MOST; if (this.full) { this.io.changed(); return false; }
    this.d.id ||= this.io.newId(); this.d.list = [...this.d.list, { name, city, ...(Number.isFinite(lat) && { lat, lon }), at: Date.now() }]; $('askSay').textContent = `Requested ${name}`; this.io.asked?.(); this.changed(); return true;
  }
  undo(r) { const k = keyOf(r); this.d.list = this.d.list.filter((a) => keyOf(a) !== k); this.tidy(); this.full = false; $('askSay').textContent = `Took back ${r.name}`; this.changed(); }
  changed() { this.soon(); this.io.changed(); }
  soon() { this.d.dirty = (this.d.dirty || 0) + 1; this.keep(); clearTimeout(this.timer); this.timer = setTimeout(() => this.send(), 2500); }
  /** Where to write, or '' to take it back. post says it hasn't gone out yet: it only goes along when it changed. */
  setMail(to) { if (to) this.d.mail = to; else delete this.d.mail; this.d.post = (this.d.post || 0) + 1; }
  /** With nothing left to wait for, there's no reason for us to have their address. */
  tidy() { if (this.d.mail && !this.d.list.some((a) => !this.inNow(a))) this.setMail(''); }
  /** The whole list goes each time, so a call that got lost, or went twice, does no harm. */
  async send() {
    if (this.d.mail && !this.d.dirty && Date.now() - (this.d.heard || 0) > HOUR) this.d.dirty = 1; // is it still there? They may have taken it back from an email, or it's done its job
    if (!this.d.dirty || this.busy || !this.io.on()) return; this.busy = true; clearTimeout(this.timer); const was = this.d.dirty, post = this.d.post;
    try {
      const r = await this.io.api('/request', { id: this.d.id, want: this.d.list.map(({ name, city }) => ({ name, city })), ...(post && { mail: this.d.mail || '' }) }); if (this.d.dirty === was) this.d.dirty = 0; this.d.heard = Date.now();
      if (this.d.post === post) { delete this.d.post; if (r?.mail === false) delete this.d.mail; } this.stuck = false; this.keep(); this.io.changed();
    } catch { if (!this.stuck) { this.stuck = true; this.io.changed(); } } // it goes the next time there's a signal
    finally { this.busy = false; }
    if (this.d.dirty > was) this.send();
  }
  /** For the iPhone's home screen app, which starts with nothing: the same number, so it's still one phone. */
  bag() { return this.d.list.length ? { id: this.d.id, list: this.d.list, dirty: this.d.dirty, mail: this.d.mail, post: this.d.post } : undefined; }
  adopt(d) { if (!/^[\w-]{20,40}$/.test(d?.id) || !Array.isArray(d.list) || this.d.id) return; this.d = { id: d.id, list: d.list.filter((a) => !check(a).wrong).slice(0, MOST), dirty: d.dirty ? 1 : 0, ...(mail(d.mail) && { mail: mail(d.mail) }), ...(d.post && { post: 1 }) }; this.keep(); }

  get says() { return this.d.dirty && (this.stuck || navigator.onLine === false) ? 'Requested. It goes out when you have a signal.' : this.d.mail ? 'Requested. We’ll email you when it’s in.' : 'Requested. We add the most wanted ones first.'; }
  /** Asks once, under the newest one, and never gets in the way: whoever doesn't want it just carries on. */
  mailBtn(a) { return this.io.tells() && !this.d.mail && a === this.d.list.at(-1) && btn('Email me when it’s in', () => this.openMail(a), 'bb-btn tell'); }
  /** A course on our list that can't be played yet: one tap asks for it. */
  row(c) {
    const has = this.find(c), got = has && this.inNow(has); if (got) return this.inRow(has, got); const b = has ? btn('Undo', () => this.undo(c), 'bb-btn-quiet bb-btn') : btn('Request', () => this.add(c), 'bb-btn'); b.setAttribute('aria-label', `${b.textContent}${has ? ' the request for' : ''} ${c.name}`);
    return el('li', { className: has ? 'asked' : 'later' }, el('div', { className: 'item' }, el('b', { textContent: c.name }), has ? el('small', {}, c.city, el('span', { textContent: this.says })) : el('small', { textContent: `${c.city}. ${c.why}` }), this.io.on() && el('span', { className: 'end' }, b), has && this.mailBtn(has)));
  }
  /** Close ones, when a search finds nothing. */
  near(text, spot) { const c = this.io.courses(), w = this.io.wait(), key = [text, c.length, w.length, spot?.lat].join('|'); if (this.tried?.key !== key) this.tried = { key, list: still(close([...c, ...w], text, spot, 4), c).slice(0, 3) }; return this.tried.list; }
  /** What's under the list. any: how many the search found, near: how many it only guessed. */
  paintBar(text, any, near) {
    const bar = $('askBar'), mine = !text && this.d.list.filter((a) => !this.inNow(a)), typed = text && this.d.list.find((a) => keyOf({ name: a.name }) === keyOf({ name: text })); bar.hidden = !this.io.on(); if (bar.hidden) return;
    const none = text && !any, ask = btn(!none ? 'Can’t find your course? Request it' : near ? 'None of these? Request it' : 'Request it', () => this.open(text), none ? `bb-btn wide${near ? '' : ' bb-btn-primary'}` : 'bb-btn-quiet bb-btn wide');
    bar.replaceChildren(...[this.full && el('p', { className: 'bad', role: 'alert', textContent: `You have ${MOST} requests open. Take one back first.` }), none && typed ? el('ul', { className: 'list' }, this.row(typed)) : ask,
      mine?.length > 0 && el('section', {}, el('h2', { className: 'bb-h2', textContent: mine.length < this.d.list.length ? 'Your other requests' : 'Your requests' }), el('ul', { className: 'list' }, ...[...mine].reverse().map((a) => this.row({ city: '', ...a }))),
        this.d.mail && el('p', { className: 'told' }, 'When one is in, we’ll email ', el('b', { textContent: this.d.mail }), '.'), this.d.mail && btn('Change or remove my email', () => this.openMail(), 'bb-btn wide'))].filter(Boolean));
  }

  /** For a course that's on no list: its name, and where it is. */
  open(name = '') { this.v = { name, city: '', mail: '' }; this.writing = null; this.note = ''; this.met = null; this.done = null; this.paint(); this.box.showModal(); $('askBody').querySelector(name ? '[name=city]' : '[name=name]')?.focus(); }
  submit() {
    const c = check(this.v), to = mail(this.v.mail); if (c.wrong) { this.note = c.wrong; return this.paint(); } const m = this.known.match(c); this.note = '';
    if (m?.open) this.met = m; else if (this.v.mail.trim() && !to) this.note = `${ODD} Fix it, or leave it empty.`; else if (this.add(m || c)) { this.done = m || c; if (to) { this.setMail(to); this.changed(); } } else this.note = `You have ${MOST} requests open. Take one back first.`; this.paint();
  }
  /** Just the address, for whoever tapped Request. a: the request they tapped it under. */
  openMail(a?: any) { this.v = { mail: this.d.mail || this.io.email() || '' }; this.writing = a || {}; this.note = ''; this.met = this.done = null; this.paint(); this.box.showModal(); if (!this.v.mail) $('askBody').querySelector('[name=mail]')?.focus(); }
  submitMail() { const to = mail(this.v.mail); if (!to) this.note = ODD; else { this.setMail(to); this.changed(); this.writing = { ...this.writing, sent: 'on' }; } this.paint(); }
  paintMail(body, p, field) {
    const w = this.writing, one = this.d.list.filter((a) => !this.inNow(a)).length < 2; $('askTitle').textContent = w.sent === 'on' ? 'Got it' : w.sent ? 'Your email is removed' : this.d.mail ? 'Your email' : 'Want an email when it’s in?'; $('askClose').textContent = w.sent ? 'Done' : this.d.mail ? 'Close' : 'No thanks';
    if (w.sent === 'on') return body.replaceChildren(p(`We’ll email ${this.d.mail} ${one ? `when ${w.name || 'your course'} is in.` : 'when your courses are in, once for each.'}`), p('Changed your mind? It’s under “Your requests”, below the course list.', ''));
    if (w.sent) return body.replaceChildren(p('We won’t email you. Your requests are still in, and the app’s first screen will tell you when one is ready.'));
    body.replaceChildren(...[p(`${one ? 'One email, when it’s in.' : 'One email for each course you asked for, when it’s in.'} We won’t use your address for anything else.`), this.form([field('mail', 'Your email', MAILBOX)], this.d.mail ? 'Save' : 'Email me', () => this.submitMail()),
      this.d.mail && btn('Remove my email', () => { this.setMail(''); this.changed(); this.writing = { sent: 'off' }; this.paint(); }, 'bb-btn wide'), el('p', { className: 'fine' }, el('a', { href: 'privacy#requests', textContent: 'What we keep' }))].filter(Boolean));
  }
  form(fields, go, submit) { return el('form', { className: 'form', noValidate: true, onsubmit: (e) => { e.preventDefault(); submit(); } }, ...fields, this.note && el('p', { className: 'bad', role: 'alert', textContent: this.note }), el('button', { className: 'bb-btn bb-btn-primary', textContent: go })); }
  paint() {
    const p = (textContent, className = 'lead') => el('p', { className, textContent }), close = () => this.box.close(), body = $('askBody');
    const field = (k, label, more, small?) => { const i = el('input', { type: 'text', name: k, value: this.v[k], maxLength: LONGEST[k], autocomplete: 'off', oninput: () => { this.v[k] = i.value; }, ...more }); return el('label', {}, label, small && el('small', { textContent: small }), i); };
    if (this.writing) return this.paintMail(body, p, field); $('askTitle').textContent = this.done ? 'Got it' : this.met ? 'We have that one' : 'Request a course'; $('askClose').textContent = this.done ? 'Done' : 'Close';
    if (this.done) return body.replaceChildren(p(`${this.done.name}${this.done.city ? ` in ${this.done.city}` : ''} is on the list.`), p(`We add the most wanted courses first. ${this.d.mail ? `When it’s in, we’ll email ${this.d.mail}.` : 'If yours gets in, the app’s first screen will tell you.'}`, ''));
    if (this.met) { const c = this.io.courses().find((x) => keyOf(x) === this.met.key), has = c && this.io.saved(c.id); return body.replaceChildren(p(`${this.met.name} in ${this.met.city} is ready to play.`), has ? p('It’s already on your phone.', '') : btn('Get it', () => { close(); this.io.get(c); }, 'bb-btn bb-btn-primary wide'), btn('Mine’s a different one', () => { this.met = null; this.note = 'Then add what tells them apart, like the name of the course there.'; this.paint(); }, 'bb-btn-quiet bb-btn wide')); }
    body.replaceChildren(this.form([field('name', 'Name of the course', { autocapitalize: 'words' }), field('city', 'Town and state', { placeholder: 'Like Reno, NV', autocapitalize: 'words' }),
      this.io.tells() && (this.d.mail ? p(`When it’s in, we’ll email ${this.d.mail}.`, 'fine') : field('mail', 'Your email, if you like', MAILBOX, 'We’ll write once, when it’s in. You can leave this empty.'))], 'Request it', () => this.submit()), el('p', { className: 'fine' }, 'No account needed. ', el('a', { href: 'privacy#requests', textContent: 'What we keep' })));
  }

  /** The course somebody asked for, once it can be played. */
  inNow(a) { const m = this.known.match(a); return (m?.open && this.io.courses().find((x) => keyOf(x) === m.key)) || null; }
  /** Courses that got in since they were asked for. */
  arrived() { return this.d.list.map((a) => ({ a, c: this.inNow(a) })).filter((x) => x.c); }
  /** The same in the course list, newest first, where a phone with no course yet starts. */
  inRows() { return this.arrived().reverse().filter((x, i, all) => all.findIndex((y) => y.c === x.c) === i).map(({ a, c }) => ({ c, row: this.inRow(a, c) })); }
  inRow(a, c) {
    const has = this.io.saved(c.id), hide = !has && btn('Hide', () => { for (const x of this.arrived()) if (x.c === c) this.drop(x.a); this.io.changed(); }, 'bb-btn-quiet bb-btn'); if (hide) hide.setAttribute('aria-label', `Hide ${c.name}`);
    return this.io.row(c, { className: 'asked in', quiet: hide, line: [[c.city, this.io.away(c)].filter(Boolean).join('. '), el('span', { textContent: has ? 'It’s in, and saved on this phone.' : 'It’s in. Get it before you play.' })] });
  }
  /** The card on the Play screen, one course at a time, until it's saved or put away. The phone works it out by itself. */
  paintCard() {
    const box = $('askCard'), next = this.d.list.length && this.io.courses().length ? this.arrived() : []; for (const { a, c } of next.filter((x) => this.io.saved(x.c.id))) this.drop(a);
    const n = next.find((x) => !this.io.saved(x.c.id)); box.hidden = !n; if (!n) { box.replaceChildren(); return; } const { a, c } = n; if (box.dataset.id === c.id && box.children.length) return; box.dataset.id = c.id;
    const get = btn('Get it', () => { get.disabled = true; get.textContent = 'Getting it'; this.io.get(c).then(() => { box.dataset.id = ''; this.paintCard(); }); }, 'bb-btn'); box.replaceChildren(el('p', { className: 'bb-label', textContent: 'You asked for it' }), el('h2', { className: 'bb-h2', textContent: `${c.name} is in` }), el('p', { className: 'words', textContent: `${c.city}. Get it now, on cellular or Wi-Fi, and it works with no signal.` }), el('div', { className: 'row' }, get, btn('Hide', () => { this.drop(a); this.paintCard(); }, 'bb-btn')));
  }
  /** It's in, so there's nothing left to ask. The server leaves it out by itself, so this only needs telling when they'd get an email about something they've already found. */
  drop(a) { const wrote = this.d.mail; this.d.list = this.d.list.filter((x) => x !== a); this.tidy(); if (wrote) this.soon(); else this.keep(); }
}

/* ---------- the owner's list ---------- */
const WHY = { holes: 'No holes on the map', numbers: 'Holes have no numbers', greens: 'Some greens missing', par: 'Some pars missing', survey: 'No height survey', check: 'Didn’t pass a check' };
/** The most wanted, for the growth page. What people typed only ever goes in as text, and says it was typed. */
export function wanted(list, { all, more, off }) {
  if (!Array.isArray(list)) return ''; const show = all ? list : list.slice(0, 5), n = (v) => v.toLocaleString('en-US');
  const rows = show.map((g) => el('li', {}, el('span', {}, el('b', { textContent: g.name }), el('small', { textContent: [g.city || (g.listed ? '' : 'No town given'), g.listed ? WHY[g.code] || '' : 'Typed in, not on our list'].filter(Boolean).join('. ') }), !g.listed && all && btn('Not a course', (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to take it off'; return; } e.target.disabled = true; off(g); }, 'bb-btn-quiet bb-btn')), el('strong', {}, n(g.players), el('small', { textContent: g.players === 1 ? 'player' : 'players' }))));
  return el('section', { id: 'wanted' }, el('h3', { textContent: 'Most wanted courses' }), list.length ? el('ol', {}, ...rows) : el('p', { className: 'fine', textContent: 'Nobody has requested one yet.' }), list.length > 5 && !all ? btn(`See all ${n(list.length)}`, more, 'bb-btn wide') : list.some((g) => !g.listed) && !all ? btn('See more', more, 'bb-btn-quiet bb-btn wide') : '');
}

/** Courses that are in by now, with people waiting to hear it. The email only leaves on the owner's second press, which isn't where the first one was. */
export class Teller {
  declare good: any; declare io: any; declare note: any; declare open: any;
  /** io: { api(path, body), changed(), gone(row, left) } */
  constructor(io) { this.io = io; this.reset(); }
  reset() { this.open = this.note = this.good = ''; }
  paint(list) {
    if (!Array.isArray(list) || (!list.length && !this.good)) return ''; const who = (n) => (n === 1 ? '1 player' : `${n.toLocaleString('en-US')} players`);
    const act = (job) => async (e) => { e.target.disabled = true; this.note = this.good = ''; try { await job(); } catch (x) { this.note = x.status ? x.message : 'No answer. Open this page again to see who’s left. Nobody gets it twice.'; } this.io.changed(); }, pick = (id) => () => { this.open = id; this.note = this.good = ''; this.io.changed(); };
    const send = (g) => act(async () => {
      const r = await this.io.api('/wanted/tell', { id: g.id }), n = r.left; this.open = ''; this.io.gone(g, n);
      this.good = [`${r.pretend ? 'This is a private copy, so nothing really went out. It would have emailed' : 'Emailed'} ${who(r.sent)} about ${g.name}.`, r.bad && `${r.bad === 1 ? '1 address' : `${r.bad} addresses`} didn’t work.`, r.unsure && `For ${r.unsure} we can’t tell, so they won’t be tried again.`, n && `${who(n)} to go. Press again${r.sent ? '' : ' later'}.`].filter(Boolean).join(' ');
    });
    const row = (g) => el('li', {}, el('div', {}, el('span', {}, el('b', { textContent: g.name }), el('small', { textContent: [g.city, `${who(g.people)} asked for an email`].filter(Boolean).join('. ') })), this.open !== g.id && btn('See email', pick(g.id), 'bb-btn')), this.open === g.id && el('div', { className: 'letter' }, el('div', { className: 'bb-card preview' }, el('b', { textContent: g.subject }), el('p', { className: 'words', textContent: g.text })),
      btn('Not now', pick(''), 'bb-btn wide'), btn('Send me a test', act(async () => { const r = await this.io.api('/wanted/tell', { id: g.id, test: true }); this.good = r.pretend ? 'This is a private copy, so the test didn’t really go out.' : 'Sent to your own email only.'; }), 'bb-btn wide'), btn(`Email ${who(g.people)}`, send(g), 'bb-btn bb-btn-primary wide')));
    return el('section', { id: 'teller' }, el('h3', { textContent: 'Tell them it’s in' }), list.length > 0 && el('p', { className: 'fine', textContent: 'They asked for a course that’s in now, and want an email. Nothing goes out until you press.' }), this.good && el('p', { className: 'lead', role: 'status', textContent: this.good }), this.note && el('p', { className: 'bad', role: 'alert', textContent: this.note }), el('ul', {}, ...list.map(row)));
  }
}
