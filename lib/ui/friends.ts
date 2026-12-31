// Playing with friends: adding them, sharing the round, joining one, and the card with everyone on it.
// It all works on one phone with no signal. Once a round is shared the phones meet at server/party.ts, and each keeps the whole card.
// They don't ask all the time, because that keeps the database awake: a phone sends when a score changes, which also brings back everyone
// else's, looks once more a little later, and looks when somebody opens the scorecard. docs/FRIENDS.md has the sums.
import { MOST, NAME, brief, change, clean, codeOf, fresh, holeSays, holeWon, holes as stretch, isPutts, makeCode, merge, missing, neat, people, put, says, scoresOf, spaced, standing } from '../core/group.ts';
import { called, mark } from '../core/bogey.ts';
import { qr, path } from '../core/qr.ts';
import { $, btn, el, over, scoreMark } from './bits.ts';
import { count, used } from './count.ts';

const SOON = 1500, AGAIN = [40e3, 150e3], OPEN = 60e3, PLAYING = 600e3, WAITING = 15e3, SHOW = 300e3; // ms
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const list = (n: string[]) => (n.length < 3 ? n.join(' and ') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`);
const isPhone = /iPhone|iPod/.test(navigator.userAgent);

export class Friends {
  declare again: any; declare all: any; declare asking: any; declare box: any; declare busy: any; declare course: any; declare found: any; declare getting: any; declare io: any; declare link: any; declare looking: any; declare names: any; declare note: any; declare playing: any; declare redo: any; declare shown: any; declare store: any; declare sure: any; declare timer: any; declare tried: any; declare trouble: any; declare typed: any; declare wrong: any;
  /** io: { app, today(), newId(), api(path, body), changed(), me() the account's name,
   *  current(course) my round there today, fixed(course) pars I corrected, pars(group), course(id) once the list has loaded, get(course) saves it on this phone,
   *  mine(group, news) puts scores from another phone into my own round, setPars(group, pars), plan(course) the holes I picked there, setPlan(group, holes), news(group, text), play(course, joined), look(group) at an old one,
   *  here() the course on screen, reading() the group whose card is open, iphone() whether to offer the iPhone app, getApp() how to get it } */
  constructor(store, io) {
    this.store = store; this.io = io; this.all = store.get('groups', []); this.names = store.get('friends', []); this.box = null; this.busy = new Set();
    const asked = new URLSearchParams(location.search), code = asked.get('join') ?? asked.get('putt'); if (code !== null) { history.replaceState(null, '', location.pathname); store.set('join', codeOf(code) || ''); } // out of the address before anything counts the visit
    $('friendsClose').onclick = () => $('friendsBox').close(); $('friendsBox').addEventListener('close', () => { this.tidy(); this.box = null; this.io.changed(); }); $('joinClose').onclick = () => $('joinBox').close();
    addEventListener('online', () => this.catchUp()); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.catchUp(); });
    setInterval(() => this.tick(), 5e3);
  }
  keep() { this.all = this.all.slice(-150); this.store.set('groups', this.all); }
  /** The group playing this course right now, if there is one. */
  live(course) { return this.all.findLast((g) => g.course === course && g.day === this.io.today() && !g.done) || null; }
  /** The group a round was played in. */
  of(round) { return this.all.find((g) => g.round === round) || null; }
  start(course) {
    const now = Date.now(), r = this.io.current(course), me = this.io.newId().slice(0, 8), dev = this.io.newId().slice(0, 12), fix = this.io.fixed(course), plan = this.io.plan(course), g = { id: this.io.newId(), course, day: this.io.today(), at: now, me, dev, players: {}, scores: {}, ...(r && { round: r.id }), ...(fix && { pars: { v: fix, t: now } }), ...(plan && { plan: { ...plan, t: now } }) };
    change(g, me, { name: this.myName() || 'Me', at: now, by: dev }, now); for (const [h, v] of Object.entries(r?.scores || {})) put(g, me, h, v, r.edited); this.all.push(g); return g;
  }
  /** One that nobody was added to isn't a group. */
  tidy() { const n = this.all.length; this.all = this.all.filter((g) => g.code || g.done || people(g).length > 1); if (this.all.length !== n) this.keep(); }
  /** Finished, but the others may still be out there. */
  finished(r) { const g = this.of(r.id) || this.live(r.course); if (!g) return; g.done = true; g.round = r.id; this.changed(g); }
  dropped(round) { this.all = this.all.filter((g) => g.round !== round); this.keep(); }
  wipe() { this.all = []; this.names = []; for (const k of ['groups', 'friends', 'myname']) this.store.set(k, null); }
  /** What goes along to the home screen, and what arrived with it. */
  bag() { return { groups: this.all.slice(-5), friends: this.names, myname: this.store.get('myname', ''), join: this.store.get('join', null) }; }
  adopt(d) { const have = new Set(this.all.map((g) => g.id)); this.all = [...this.all, ...(d.groups || []).filter((g) => !have.has(g.id))].sort((a, b) => a.at - b.at); this.keep(); if (!this.names.length) { this.names = d.friends || []; this.store.set('friends', this.names); } if (d.myname) this.store.set('myname', d.myname); if (d.join && !this.store.get('join')) { this.store.set('join', d.join); this.arrive(); } }
  myName() { return neat(this.store.get('myname', '') || this.io.me()?.split(' ')[0]); }

  /* ---------- scores ---------- */
  score(g, id, hole, v) { put(g, id, hole, v, Date.now()); this.changed(g); }
  /** Whose score this phone still has to ask for on a hole. */
  asks(g, hole) { return missing(g, hole, g.dev, g.me); }
  who(g, id) { return id === g.me ? 'You' : g.players[id]?.name || ''; }
  rows(g) { return standing(g, this.io.pars(g), g.me); }
  says(g, done?) { return says(this.rows(g), g.me, done); }
  brief(g) { return brief(this.rows(g), g.me); }
  won(g, hole) { return holeSays(g, hole, g.me); }
  setPars(g, v) { g.pars = { v: [...v], t: Math.max(Date.now(), (g.pars?.t || 0) + 1) }; this.changed(g); }
  /** Which holes the card is for: one choice for everyone on it. */
  setPlan(g, holes) { g.plan = { ...holes, t: Math.max(Date.now(), (g.plan?.t || 0) + 1) }; this.changed(g); }
  /** Somebody else started it, so they picked the holes. */
  joined(g) { return people(g)[0]?.id !== g.me; }
  /** Playing on after it was finished. */
  reopen(round) { const g = this.of(round); if (!g || g.day !== this.io.today() || this.live(g.course)) return null; g.done = false; this.changed(g); return g; }
  changed(g) { this.keep(); if (!g.code || g.ended) return; g.dirty = (g.dirty || 0) + 1; this.keep(); clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(g), SOON); }

  /* ---------- the other phones ---------- */
  /** Sends what changed and takes what's new, or only looks. */
  async sync(g, look?) {
    if (!g.code || g.ended || this.busy.has(g.id)) return false; this.busy.add(g.id); const dirty = g.dirty; let d;
    try { d = !dirty && look && g.made ? await this.io.api(`/party?code=${g.code}`) : await this.io.api('/party', { code: g.code, group: this.pure(g), make: !g.made }); } catch (e) {
      this.busy.delete(g.id); if (e.status === 404 && g.made) { g.ended = true; this.keep(); } g.missed = Date.now(); if (e.status === 409 && !g.made) { g.code = makeCode(random); return this.sync(g); } this.trouble = e.status ? e.message : ''; this.io.changed(); return false;
    }
    this.busy.delete(g.id); g.made = true; g.missed = 0; this.trouble = ''; if (g.dirty === dirty) g.dirty = 0; this.take(g, d.group); g.seen = Date.now(); this.keep();
    if (dirty && !g.dirty) this.later(g); else if (g.dirty) this.changed(g); this.io.changed(); return true;
  }
  /** What the server gets: never which round it is here, or which phone is mine. */
  pure({ id, course, day, at, pars, plan, players, scores }) { return { id, course, day, at, ...(pars && { pars }), ...(plan && { plan }), players, scores }; }
  /** After a score the others are usually still writing theirs down. Two more looks, while the database is still awake, unless everybody's in. */
  later(g) {
    for (const t of this.again || []) clearTimeout(t); const at = Object.entries(g.scores[g.me] || {}).filter(([, s]) => s[0]).reduce((m, [h, s]) => (s[1] > m[1] ? [+h, s[1]] : m), [0, 0])[0], waiting = () => at && people(g).some((p) => !g.scores[p.id]?.[at]?.[0]);
    this.again = waiting() ? AGAIN.map((ms) => setTimeout(() => { if (document.visibilityState === 'visible' && waiting() && Date.now() - g.seen > WAITING) this.sync(g, true); }, ms)) : [];
  }
  take(g, theirs) {
    const now = clean(theirs, [{ id: g.course, pars: this.io.pars(g) }], Date.now()); if (!now || now.id !== g.id) return; const was = this.pure(g), all = merge(was, now), news = fresh(was, all), pars = all.pars?.t !== was.pars?.t, plan = all.plan?.t !== was.plan?.t;
    Object.assign(g, all); if (!g.players[g.me] || g.players[g.me].gone) return this.left(g); if (pars) this.io.setPars(g, all.pars.v); if (plan) this.io.setPlan(g, all.plan);
    const mine = news.filter((n) => n.id === g.me); if (mine.length) this.io.mine(g, mine);
    const said = news.filter((n) => n.strokes); if (!said.length || !g.seen) return; const names = [...new Set(said.map((n) => (n.id === g.me ? 'you' : this.who(g, n.id))))], one = said[0], par = this.io.pars(g)[one.hole - 1];
    this.io.news(g, said.length === 1 ? `${one.id === g.me ? 'Your score' : names[0]} on ${one.hole}: ${one.strokes}, ${called(one.strokes, par).toLowerCase()}` : `New scores for ${names.length < 3 ? names.join(' and ') : `${names.length} players`}`);
  }
  /** Taken off the card on another phone. My own round stays. */
  left(g) { this.all = this.all.filter((x) => x !== g); this.keep(); }
  /** opened: somebody just opened the card, so they want to know now. */
  catchUp(opened?) { for (const g of this.all.slice(-6)) if (g.code && !g.ended && (g.dirty || !g.made)) this.sync(g); const open = this.box || this.io.reading(), g = open || this.live(this.io.here()); if (g?.code && !g.ended && Date.now() - (g.seen || 0) > (opened ? WAITING : open ? OPEN : PLAYING)) this.sync(g, true); }
  tick() {
    if (document.visibilityState !== 'visible') return; const waiting = this.all.slice(-6).find((g) => g.code && !g.ended && (g.dirty || !g.made) && Date.now() - (g.missed || 0) > OPEN); if (waiting && Date.now() - (this.tried || 0) > OPEN) { this.tried = Date.now(); this.sync(waiting); }
    const g = this.box || this.io.reading(); if (!g?.code || g.ended) return; const every = this.box && Date.now() - this.shown < SHOW ? WAITING : OPEN; if (Date.now() - Math.max(g.seen || 0, g.missed || 0) > every) this.sync(g, true); // waiting for friends to scan the code
  }
  /** How fresh the card is, for under it. */
  state(g) {
    if (!g.code) return ''; if (g.ended) return 'Sharing ended after a week. This phone keeps the card.'; if (!g.seen) return 'Waiting for a signal to share it.';
    const at = clock(g.seen); return g.dirty && g.missed ? `No signal. This is from ${at}, and your scores go out when it’s back.` : `Updated ${at}`;
  }

  /* ---------- the card with everyone on it ---------- */
  /** Who's ahead: one line each. */
  table(g) {
    return el('ol', { className: 'ranks' }, ...this.rows(g).map((r) => el('li', { className: r.id === g.me ? 'mine' : '' }, el('i', { textContent: r.place || '–' }), el('span', { textContent: this.who(g, r.id) }), el('small', { textContent: r.thru ? `${r.total} through ${r.thru}${r.holes ? `. Won ${r.holes === 1 ? '1 hole' : `${r.holes} holes`}` : ''}` : 'No scores yet' }), el('b', { textContent: r.thru ? over(r.over) : '–' }))));
  }
  /** Every hole, every player. Tap a square to change it. */
  card(g, tap?, at?) {
    const P = people(g, g.me), pars = this.io.pars(g), rows = Object.fromEntries(this.rows(g).map((r) => [r.id, r])), half = (a, b) => { const sum = (s) => { let t = 0; for (let h = a; h <= b; h++) t += s[h] || 0; return t || '–'; }; return el('tr', { className: 'sum' }, el('th', { scope: 'row', textContent: a === 1 ? 'Out' : 'In' }), ...P.map((p) => el('td', { textContent: sum(scoresOf(g, p.id)) }))); };
    const row = (h) => { const w = holeWon(g, h); return el('tr', { className: h === at ? 'now' : '' }, el('th', { scope: 'row' }, String(h), el('small', { textContent: `Par ${pars[h - 1]}` })), ...P.map((p) => { const v = g.scores[p.id]?.[h]?.[0], won = w?.ids.length === 1 && w.ids[0] === p.id, s = scoreMark(v, mark(v, pars[h - 1])), say = `${this.who(g, p.id)}, hole ${h}, ${v ? `${v}${won ? ', won the hole' : ''}` : 'no score'}`, cell = el('td', { className: won ? 'won' : '' }); if (tap) { const b = el('button', { type: 'button', onclick: () => tap(h, p.id) }, s); b.setAttribute('aria-label', say); cell.append(b); } else { s.setAttribute('aria-label', say); cell.append(s); } return cell; })); };
    const n = pars.length, [a, b] = stretch(g, n), holes = Array.from({ length: b - a + 1 }, (_, i) => row(a + i)); if (n === 18) { if (b > 9) holes.push(half(10, 18)); if (a === 1) holes.splice(9, 0, half(1, 9)); }
    const t = el('table', { className: P.length > 4 ? 'group many' : 'group' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col', textContent: 'Hole' }), ...P.map((p) => el('th', { scope: 'col' }, el('span', { textContent: this.who(g, p.id) }), el('b', { textContent: rows[p.id].thru ? over(rows[p.id].over) : '–' }))))), el('tbody', {}, ...holes)); return t;
  }
  /** For a round in the Rounds tab, and the screen at the end of one. */
  report(r, done) {
    const g = this.of(r.id); if (!g || people(g).length < 2) return null; const box = el('section', { className: 'party' }), fill = () => box.replaceChildren(el('h3', { textContent: this.says(g, done || r.done) }), this.table(g), el('details', {}, el('summary', { textContent: 'Hole by hole' }), this.card(g), el('p', { className: 'fine', textContent: 'Green means that player won the hole.' })), ...(this.state(g) ? [el('p', { className: 'fine', textContent: this.state(g) })] : []));
    fill(); this.redo = () => { if (!box.isConnected) return; const open = box.querySelector('details').open; fill(); box.querySelector('details').open = open; }; return box;
  }
  /** Who was there, for the list of rounds. */
  withWhom(r) { const g = this.of(r.id), names = g ? people(g, g.me).filter((p) => p.id !== g.me).map((p) => p.name) : []; return names.length ? `With ${names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`}` : ''; }

  /* ---------- who's playing ---------- */
  open(course, playing?) {
    this.playing = playing; this.course = course; this.box = this.live(course) || this.start(course); this.shown = Date.now(); this.asking = this.sure = null; this.note = ''; this.paint(); $('friendsBox').showModal(); if (this.box.code) this.sync(this.box, true);
  }
  repaint() { if (this.box && $('friendsBox').open && !['INPUT'].includes(document.activeElement?.tagName)) this.paint(); this.redo?.(); }
  add(name) {
    const g = this.box, n = neat(name); if (!n) return; if (people(g).length >= MOST) { this.note = `That’s as many as fit, ${MOST} players.`; return this.paint(); } const now = Date.now(); change(g, this.io.newId().slice(0, 8), { name: n, at: now, by: g.dev }, now);
    this.names = [n, ...this.names.filter((x) => x.toLowerCase() !== n.toLowerCase())].slice(0, 12); this.store.set('friends', this.names); this.note = ''; if (people(g).length === 2 && !g.code) count('friends_added'); used('friend_round'); this.changed(g); this.paint();
  }
  remove(p) { if (this.sure !== p.id) { this.sure = p.id; return this.paint(); } this.sure = null; change(this.box, p.id, { gone: true }, Date.now()); this.changed(this.box); this.paint(); }
  paint() {
    const g = this.box, P = people(g, g.me), on = new Set(P.map((p) => p.name.toLowerCase())), rows = Object.fromEntries(this.rows(g).map((r) => [r.id, r])), out = [];
    out.push(el('ul', { className: 'crew' }, ...P.map((p) => { const mine = p.id === g.me, r = rows[p.id], x = btn(this.sure === p.id ? 'Tap to remove' : '', () => this.remove(p), this.sure === p.id ? 'danger' : 'icon'); if (this.sure !== p.id) { x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; x.setAttribute('aria-label', `Remove ${p.name}`); }
      return el('li', {}, el('b', { textContent: mine ? 'You' : p.name }), el('small', { textContent: mine ? (g.code ? `${p.name} to the others` : '') : p.by === g.dev ? 'You keep their score' : 'Scored on another phone' }), r.thru ? el('span', { className: 'num', textContent: over(r.over) }) : el('span'), mine ? el('span') : x); })));
    if (P.length < MOST) {
      const f = el('form', { className: 'add', onsubmit: (e) => { e.preventDefault(); const i = f.querySelector('input'), v = i.value; i.blur(); this.add(v); $('friendsBody').querySelector('.add input')?.focus(); } }, el('input', { className: 'bb-input', placeholder: P.length > 1 ? 'Another friend' : 'Friend’s name', maxLength: NAME, autocomplete: 'off', autocapitalize: 'words', enterKeyHint: 'done' }), el('button', { className: 'bb-btn', textContent: 'Add' })); f.querySelector('input').setAttribute('aria-label', 'Friend’s name'); out.push(f);
      const old = this.names.filter((n) => !on.has(n.toLowerCase())).slice(0, 6); if (old.length) out.push(el('div', { className: 'again' }, ...old.map((n) => { const b = btn('', () => this.add(n)); b.innerHTML = PLUS; b.append(n); return b; })));
    }
    if (this.note) out.push(el('p', { className: 'bad', role: 'alert', textContent: this.note })); out.push(this.sharing(g));
    $('friendsBody').replaceChildren(...out); $('friendsGo').textContent = this.playing === 'setup' ? 'Done' : this.playing || this.io.current(this.course) ? 'Keep playing' : 'Play'; $('friendsGo').onclick = () => { const c = this.course, go = !this.playing; $('friendsBox').close(); if (go) this.io.play(c); }; $('friendsClose').hidden = !!this.playing; $('friendsJoin').hidden = !!g.code || P.length > 1; $('friendsJoin').onclick = () => { $('friendsBox').close(); this.join(''); };
  }
  sharing(g) {
    const box = el('section', { className: 'share' });
    if (this.asking || !g.code) {
      box.append(el('h3', { textContent: 'Do they have their own phones?' }), el('p', { textContent: 'Share the round. Everyone sees every score, and nobody needs an account.' }));
      if (this.asking) { const f = el('form', { className: 'add', onsubmit: (e) => { e.preventDefault(); const n = neat(f.querySelector('input').value); f.querySelector('input').blur(); if (n) { this.store.set('myname', n); this.share(g); } } }, el('input', { className: 'bb-input', placeholder: 'Your name', maxLength: NAME, autocomplete: 'given-name', autocapitalize: 'words' }), el('button', { className: 'bb-btn', textContent: 'Share' })); f.querySelector('input').setAttribute('aria-label', 'Your name'); box.append(f); }
      else box.append(btn('Share the round', () => { if (this.myName()) return this.share(g); this.asking = true; this.paint(); $('friendsBody').querySelector('.share input').focus(); }, 'bb-btn wide'));
      return box;
    }
    if (!g.made) { box.append(el('h3', { textContent: g.missed ? 'It needs a signal' : 'Getting a code…' }), el('p', { textContent: g.missed ? this.trouble || 'Sharing needs a signal to start. Keep playing, and it tries again by itself. You can still tap in everyone’s scores here.' : '' })); return box; }
    if (g.ended) { box.append(el('p', { textContent: this.state(g) })); return box; }
    const url = `${location.origin}/?join=${g.code}`, m = qr(url), p = m && path(m), pic = el('div', { className: 'qr' }); if (p) pic.innerHTML = `<svg viewBox="0 0 ${p.size} ${p.size}" role="img" aria-label="Code to scan with a phone’s camera" shape-rendering="crispEdges"><path d="${p.d}"/></svg>`;
    box.append(el('h3', { textContent: 'Friends join with this' }), pic, el('p', { className: 'code', textContent: spaced(g.code) }), el('p', { textContent: 'Point a phone’s camera at the square, or tap Join a friend’s round in Beat Bogey and type the code.' }),
      btn(navigator.share ? 'Send the link' : 'Copy the link', async (e) => { try { if (navigator.share) await navigator.share({ text: 'Play this round with me on Beat Bogey', url }); else { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } } catch { /* closed */ } }, 'bb-btn wide'), el('p', { className: 'fine', textContent: `${this.state(g)}. Names and scores are shared for a week, with anyone who has the code.` }));
    return box;
  }
  async share(g) { this.asking = false; change(g, g.me, { name: this.myName() }, Date.now()); g.code = makeCode(random); g.made = false; g.missed = 0; this.shown = Date.now(); this.keep(); this.paint(); used('friend_round'); if (await this.sync(g)) count('friends_shared'); this.paint(); }

  /* ---------- joining ---------- */
  /** Came in on a friend's link, now or before it went on the home screen. */
  arrive() { const code = this.store.get('join', null); if (code === null) return false; this.store.set('join', null); this.join(code, true); return true; }
  join(code = '', link = false) { this.found = null; this.link = link; this.wrong = link && !code ? 'That link doesn’t have a whole code in it. Type the code instead.' : ''; this.typed = code; this.paintJoin(); if (!$('joinBox').open) $('joinBox').showModal(); if (code) this.lookUp(code); else $('joinBody').querySelector('input')?.focus(); }
  async lookUp(code) {
    this.looking = true; this.wrong = ''; this.paintJoin(); const had = this.all.find((g) => g.code === code);
    if (had) { this.looking = false; $('joinBox').close(); return this.into(had); }
    try { const d = await this.io.api(`/party?code=${code}`), c = await this.io.course(d.group?.course), g = c && clean(d.group, [c], Date.now()); if (g) this.found = { code, g, c }; else this.wrong = 'That course isn’t in your copy of Beat Bogey. Load the newest version and try again.'; } catch (e) { this.wrong = e.status ? e.message : 'No signal. Joining needs one, just this once.'; }
    this.looking = false; this.paintJoin();
  }
  paintJoin() {
    const out = [], f = this.found; $('joinTitle').textContent = f && isPutts(f.g) ? 'Putt against a friend' : f ? 'Who are you?' : 'Join a friend’s round';
    if (this.looking) out.push(el('p', { className: 'lead', textContent: this.getting ? 'Getting the course…' : 'Finding the round…' }));
    else if (f && isPutts(f.g)) out.push(...this.putts(f));
    else if (f) {
      const P = people(f.g), pick = (id) => () => this.enter(id); out.push(el('p', { className: 'lead', textContent: f.c.name }), el('p', { className: 'fine', textContent: `With ${P.map((p) => p.name).join(', ')}` }));
      const free = P.filter((p) => P.find((x) => x.by === p.by) !== p), taken = P.filter((p) => !free.includes(p)); if (free.length) out.push(el('div', { className: 'stack' }, ...free.map((p) => btn(p.name, pick(p.id), 'bb-btn'))));
      if (P.length < MOST) { const n = el('form', { className: 'add', onsubmit: (e) => { e.preventDefault(); const v = neat(n.querySelector('input').value); if (v) { this.store.set('myname', v); this.enter(null, v); } } }, el('input', { className: 'bb-input', placeholder: 'Your name', value: this.myName(), maxLength: NAME, autocomplete: 'given-name', autocapitalize: 'words' }), el('button', { className: 'bb-btn bb-btn-primary', textContent: 'Join' })); n.querySelector('input').setAttribute('aria-label', 'Your name'); out.push(el('h3', { textContent: free.length ? 'Not on the list?' : 'Your name' }), n); }
      if (taken.length) out.push(el('details', { className: 'fine' }, el('summary', { textContent: 'I’m already on it, on another phone' }), el('div', { className: 'stack' }, ...taken.map((p) => btn(p.name, pick(p.id), 'bb-btn')))));
      if (isPhone && !this.io.app) out.push(el('p', { className: 'hint' }, 'Beat Bogey already on your Home Screen? Open it there, tap Join a friend’s round and type ', el('b', { textContent: spaced(f.code) })));
    } else {
      const c = el('form', { className: 'add', onsubmit: (e) => { e.preventDefault(); const v = c.querySelector('input').value, code = codeOf(v); this.typed = v; if (code) this.lookUp(code); else { this.wrong = 'A code is 6 letters and numbers, like K7R M2P.'; this.paintJoin(); } } }, el('input', { className: 'bb-input code', placeholder: 'K7R M2P', value: this.typed || '', maxLength: 9, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }), el('button', { className: 'bb-btn bb-btn-primary', textContent: 'Join' })); c.querySelector('input').setAttribute('aria-label', 'Code');
      out.push(el('p', { textContent: 'Type the code on your friend’s phone. It’s under Play with friends.' }), c);
    }
    if (this.wrong) out.push(el('p', { className: 'bad', role: 'alert', textContent: this.wrong })); $('joinBody').replaceChildren(...out);
  }
  /** A putting game is played in the iPhone app, so here it only says so and hands over the code. */
  private putts(f) {
    const who = people(f.g).map((p) => p.name), out: any[] = [el('p', { className: 'lead', textContent: `${list(who)} ${who.length > 1 ? 'want' : 'wants'} to putt against you.` }), el('p', { textContent: `You stand an iPhone up at home, putt a real ball, and it rolls on the greens at ${f.c.name}. Fewest putts wins.` })];
    if (this.io.iphone()) out.push(el('a', { className: 'bb-btn bb-btn-primary wide', href: `beatbogey://putt?putt=${f.code}`, textContent: 'I have the iPhone app' }), btn('Get the iPhone app', () => { $('joinBox').close(); this.io.getApp(); }, 'bb-btn wide'));
    out.push(el('p', { className: 'hint' }, `${this.io.iphone() ? 'In' : 'It needs the Beat Bogey app on an iPhone. In'} the app, tap Simulator, Putting, Play friends, then Join with a code, and type `, el('b', { textContent: spaced(f.code) }))); return out;
  }
  /** On the card, as someone who's there or someone new. My own round picks up any scores a friend already kept for me. */
  async enter(id, name?) {
    const { code, g: theirs, c } = this.found, now = Date.now(), dev = this.io.newId().slice(0, 12), me = id || this.io.newId().slice(0, 8), g = { ...theirs, code, made: true, me, dev, seen: now }, r = g.day === this.io.today() ? this.io.current(g.course) : null; this.looking = this.getting = true; this.paintJoin();
    if (!(await this.io.get(c))) { this.looking = this.getting = false; this.wrong = 'Couldn’t get the course. Check your signal and try again.'; return this.paintJoin(); }
    change(g, me, id ? { by: dev } : { name, at: now, by: dev }, now); if (id) this.store.set('myname', g.players[id].name); if (r) { g.round = r.id; for (const [h, v] of Object.entries(r.scores)) if (!g.scores[me]?.[h]) put(g, me, h, v, r.edited); }
    for (const x of this.all) if (x.course === g.course && x.day === g.day && !x.done) { x.done = true; delete x.round; } this.all.push(g); // one card at a time
    const have = Object.entries(scoresOf(g, me)).map(([h, v]) => ({ id: me, hole: +h, strokes: v })); if (have.length) this.io.mine(g, have); if (g.day !== this.io.today()) g.done = true; else if (g.plan) this.io.setPlan(g, g.plan);
    this.names = [...new Set([...people(g, me).filter((p) => p.id !== me).map((p) => p.name), ...this.names])].slice(0, 12); this.store.set('friends', this.names); this.looking = this.getting = false; this.changed(g); this.sync(g); count('friends_joined'); used('friend_round'); $('joinBox').close(); this.into(g);
  }
  into(g) { if (g.day === this.io.today() && !g.done) this.io.play(g.course, true); else this.io.look(g); }
}
