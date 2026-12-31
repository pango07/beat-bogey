// The shot row on the hole screen, and the sheet where you look at a hole's shots and put them right.
// Where you hit from stays on this device. It is never part of what accounts send.
import { $, el, btn } from './bits.ts';
import { HoleMap } from './holemap.ts';
import { pointers, grab } from './pointers.ts';
import { Shots, freeze, mend, thaw } from '../core/shots.ts';
import { codeOf, label, nameOf } from '../core/clubs.ts';
import { teeDistance } from '../core/autohole.ts';
import { dist } from '../core/geo.ts';
import { yards } from '../core/yardage.ts';
import { teeSpot } from '../core/tees.ts';

const KEEP = 150; // rounds of shots kept on the device
const NEAR = 60;  // metres: a spot you tap this close to you can be your ball. Farther off, you're aiming.
const APART = 14; // metres: hitting from farther than this from the last spot, so your ball was here
const name = (k) => (k === 1 ? 'Tee shot' : `Shot ${k}`);
const text = (id, v) => { const e = $(id); if (e.textContent !== String(v)) e.textContent = v; };

export class ShotTracker {
  declare all: any; declare asked: any; declare at: any; declare away: any; declare io: any; declare last: any; declare lost: any; declare meant: any; declare pack: any; declare passed: any; declare pick: any; declare seen: any; declare sheet: any; declare sig: any; declare sim: any; declare store: any; declare t: any; declare there: any; declare view: any; declare want: any; declare wired: any;
  /** io: { on(), rounds(), today(), id(), hole(n), n(), me(), live(), steady(), age(), sim(), manual(), target(), from(), aimed(clear), flag(n), judge(p), say(t, ms), render(), dark(), asks() whether to ask for the club, hitting: ui/hitting.ts, club() the one tapped under This shot, marked() a shot was just recorded } */
  constructor(store, io) {
    Object.assign(this, { store, io, all: store.get('shots', []), at: null, t: null, sheet: null, want: 0, away: 0 });
    $('ballBtn').onclick = () => this.tap(); $('undoBtn').onclick = $('hitUndo').onclick = () => { this.t.undo(); this.io.aimed(null); this.touched(); }; $('hitSkip').onclick = () => { const q = this.asking(this.now()); this.passed = q && `${this.io.n()}|${q.k}|${Math.round(q.d)}`; this.io.render(); }; $('trackClose').onclick = () => $('trackBox').close(); $('trackUndo').onclick = () => { const n = this.t.undo(); if (n) { this.view = n; this.pick = 0; this.touched(true); } };
    $('trackPrev').onclick = () => this.turnTo(-1); $('trackNext').onclick = () => this.turnTo(1); $('trackAdd').onclick = () => this.add();
    $('trackBox').addEventListener('close', () => { this.pick = 0; }); new ResizeObserver(() => { if (this.sheet) { this.sheet.force = true; this.paintSheet(); } }).observe($('trackMap'));
  }

  /* ---------- which round these belong to ---------- */
  done(s) { return !!s.round && !this.io.rounds().some((r) => r.id === s.round && !r.done); }
  /** A course opens: carry on with today's shots there, unless that round is finished. Practice keeps its own and drops them. */
  start(pack, sim?) {
    this.pack = pack; this.sim = !!sim; this.want = 0; this.lost = null; this.at = null; this.meant = null;
    if (!sim) this.at = this.all.findLast((s) => s.course === pack.id && s.day === this.io.today() && !this.done(s)) || null;
    this.t = new Shots(pack.holes, thaw(this.at?.holes, pack.origin, pack.holes.length)); this.sheet = null; this.view = 0; this.sig = '';
  }
  /** The hole on screen changed. The one you left closes at the flag. */
  leave(n) { if (!this.t) return; const shut = this.t.close(n, this.io.flag(n)); if (shut) this.save(); this.want = 0; if (!this.sim && this.at && this.done(this.at)) { const p = this.pack; this.start(p); } }
  joined(round) { if (this.at && !this.at.round) { this.at.round = round.id; this.save(); } }
  dropped(id) { this.all = this.all.filter((s) => s.round !== id); if (this.at?.round === id) this.at.round = undefined; this.store.set('shots', this.all); }
  /** Shots go when their round does, and all of them when you sign out. */
  match(list) { const all = this.all.filter((s) => !s.round || list.some((r) => r.id === s.round)); if (all.length !== this.all.length) { this.all = all; this.store.set('shots', all); } }
  /** Shots that came along from the browser, on the way to the home screen. */
  adopt(list) { const have = new Set(this.all.map((s) => s.at)); this.all = [...list.filter((s) => !have.has(s.at)), ...this.all].sort((a, b) => a.at - b.at).slice(-KEEP); this.store.set('shots', this.all); }
  wipe() { this.all = []; this.at = null; this.store.set('shots', []); }
  save() {
    if (this.sim) return; const holes = freeze(this.t.log, this.pack.origin); if (!this.at && !Object.keys(holes).length) return;
    if (!this.at) { const live = this.io.rounds().findLast((r) => r.course === this.pack.id && r.day === this.io.today() && !r.done); this.at = { course: this.pack.id, day: this.io.today(), at: Date.now(), ...(live && { round: live.id }) }; }
    this.at.holes = holes; this.all = this.all.filter((s) => s !== this.at); if (Object.keys(holes).length) this.all.push(this.at); this.all = this.all.slice(-KEEP); this.store.set('shots', this.all);
  }
  /** The club for shot i on a hole of a stored round, said afterwards. */
  hit(id, n, i, name) {
    const s = this.all.find((x) => x.round === id && x.holes[n]?.s[i]); if (!s) return; if (s === this.at && this.t?.log[n]?.s[i]) { this.t.hit(n, i, codeOf(name)); return this.save(); }
    mend(s.holes[n], i, codeOf(name)); this.store.set('shots', this.all);
  }

  /* ---------- the ride ---------- */
  /** Practice starts each hole on its tee. */
  tee() { this.last = null; this.there = false; this.t.fresh(this.io.n(), this.io.me()); }
  /** You picked other tees before hitting: practice starts from the new ones. */
  teed() { const n = this.io.n(); this.last = null; if (this.t.spots(n).length < 2) this.t.tee(n, this.io.me(), 2); }
  moved(p, t) {
    if (!this.t || !this.io.on()) return; const n = this.io.n(), gap = this.seen && t - this.seen, was = this.last; this.seen = t; this.last = p;
    if (this.t.update(n, p, t)) this.save();
    // The phone was locked or in another app. A shot marked before or after still measures right, but one hit meanwhile was missed.
    if (!this.sim && gap > 90e3 && was && dist(was, p) > 60) { this.lost = n; if (this.t.spots(n).length) this.io.say('GPS was off for a bit. Hit one since? It’s in the menu, under Shots on this hole.', 8000); }
    if (this.want) this.tap(true);
  }
  busy() { return !!this.t && this.io.on() && this.t.open(this.io.n()); }
  tick() { if (this.want && Date.now() - this.want > 20e3) { this.want = 0; this.io.say(this.now()?.kind === 'live' ? 'GPS isn’t steady enough here. Tap the map where your ball is instead.' : 'GPS isn’t steady enough yet. Give it a few seconds.', 7000); this.io.render(); } }
  /** A spot you just tapped: could it be your ball? */
  spotted(p) { this.there = !!p && !!this.t?.live(this.io.n(), this.last || p) && (this.io.age() > 15 || dist(p, this.last || p) <= NEAR); }
  /** What the row shows. null hides it. The button is Record shot from the tee until your ball is on the green. */
  now() {
    if (!this.t || !this.io.on()) return null; const n = this.io.n(), t = this.t, me = this.io.me(); if (!me) return null;
    const v = t.now(n), L = t.live(n, me), s = t.spots(n), stale = this.io.age() > 15, act = this.want ? 'Hold on…' : 'Record shot';
    if (v.again) return { kind: 'again', big: '', note: 'Back on the tee?', act: 'Tee off again' };
    if (L && !(L.guess && this.io.manual())) return { kind: 'live', big: stale ? '–' : `${L.about ? '~' : ''}${yards(L.d)}`, note: stale ? 'Waiting for GPS' : `from ${L.guess ? this.io.from() : L.k === 1 ? 'the tee' : 'your last shot'}`, act: !this.want && this.there && this.io.target() ? 'Record it there' : act };
    if (s.length > 1 && !v.gone) { const q = t.list(n).at(-1); return { kind: 'done', big: `${q.about ? '~' : ''}${yards(q.d)}`, note: q.club ? `${name(q.k).toLowerCase()}, ${nameOf(q.club)}` : name(q.k).toLowerCase(), act: t.log[n].done ? '' : act, undo: t.past.at(-1)?.n === n, q }; }
    if (t.log[n]?.done || v.gone || !t.near(n, me)) return null; return { kind: 'ready', big: '', note: stale ? 'Waiting for GPS' : 'at your ball', act };
  }
  tap(again?) {
    const n = this.io.n(), X = this.now(), me = this.io.me(); if (!X) { this.want = 0; return; }
    if (X.kind === 'again') { if (again) this.want = 0; else this.t.again(n, this.t.here(me)); return this.touched(); }
    const there = this.there && this.io.target(); if (this.want && !again) { this.want = 0; return this.io.render(); }
    if (!there && !this.io.steady()) { if (!this.want) { this.want = Date.now(); this.io.render(); } return; } // a second or two under trees: mark it as soon as GPS settles
    this.want = 0; if (X.kind !== 'live') return this.early(n, me);
    const p = there ? [...there] : this.t.here(me), meant = this.io.club(), q = this.t.mark(n, p, me); if (!q) return; this.meant = meant; this.there = false; this.io.aimed(null); this.io.say(''); this.io.judge(p, yards(q.d)); this.io.marked(); this.touched();
  }
  /** Record shot, tapped before you've gone anywhere. There's no shot yet, so it takes this as where you hit from. */
  early(n, me) {
    const over = this.t.ball(n); if (!over) this.t.start(n, this.t.here(me));
    this.io.say(over ? 'That ball’s in. Hit it, then tap Record shot at the next one.' : 'Got it. Walk to your ball, then tap Record shot.', 6000); this.touched();
  }
  /** Record a shot, from Home: this is where you're hitting from, unless there's a shot on its way already. False while GPS isn't steady. */
  begin() { const me = this.io.me(), X = this.now(); if (!me || !X || !this.io.steady()) return false; if (X.kind === 'ready') { this.t.start(this.io.n(), this.t.here(me)); this.touched(); } return true; }
  /** The club for shot k on the hole on screen, or null to take it back. */
  said(k, club) { this.t.hit(this.io.n(), k, codeOf(club)); this.touched(); }
  /** Something made this shot for you: the practice swing. If you'd dragged yourself away from the last spot, your ball was where you swung from, so that one goes in first. */
  landed(from, p) {
    if (!this.io.on()) return; const n = this.io.n(), t = this.t, s = t.spots(n), last = s.at(-1);
    if (s.length < 2 && (!last || teeDistance(from, this.io.hole(n)) < 3)) t.tee(n, from, 2); else if (dist(from, last.p) > APART) t.mark(n, from); t.mark(n, p); this.touched();
  }
  /** You called a shot, so you're standing at your ball. */
  called(from) { if (this.t && this.io.on()) { this.t.hitFrom(this.io.n(), from); this.touched(); } }
  touched(sheet?) { const me = this.io.me(); if (me) this.t.leave(this.io.n(), me); /* an undo can put you well away from the last spot */ this.save(); if (sheet && this.sheet) this.sheet.force = true; this.io.render(); if ($('trackBox').open) this.paintSheet(); }

  /** Which club was that? Asked while you're at your ball, with three guesses. Skip it, or leave it and it goes away when you hit the next one. */
  asking(X) { return X?.kind === 'done' && this.io.asks() && !X.q.club && !X.q.skip && !X.q.about && this.passed !== `${this.io.n()}|${X.q.k}|${Math.round(X.q.d)}` ? X.q : null; }
  paintAsk(X) {
    const q = this.asking(X), n = this.io.n(), sig = q ? `${n}|${q.k}|${Math.round(q.d)}` : ''; $('hitAsk').hidden = !q; if (q) $('playNav').hidden = true; /* it takes the buttons' place, like the score question */ $('hitUndo').hidden = !X?.undo; if (this.asked === sig) return; this.asked = sig; if (!q) return; text('hitAskQ', `${yards(q.d)} yards. What did you hit?`);
    const h = this.io.hole(n), shot = { yards: yards(q.d), tee: q.k === 1 && h.par >= 4, to: yards(dist(q.from, h.green.center)) }, said = (c) => { this.t.hit(n, q.k, codeOf(c)); this.touched(); };
    $('hitPick').replaceChildren(...this.io.hitting.guess(shot, this.meant).map((c) => { const b = btn(label(c), () => said(c)); b.setAttribute('aria-label', c); return b; }), btn('Other', () => this.io.hitting.ask(`${name(q.k)}, ${shot.yards} yards`, null, said)));
  }
  /** One button, with how far the shot has gone under its name. Nothing at all while there's nothing to follow. */
  paint(show) {
    const X = show ? this.now() : null, go = X?.kind === 'live'; $('shotRow').hidden = !X; this.paintAsk(X); $('ballBtn').classList.toggle('bb-btn-primary', go); $('scoreBtn').classList.toggle('bb-btn-primary', X ? !X.act : !!this.io.me() && !this.io.manual()); /* one orange button at a time: this one with a shot on its way, the score once there's nothing left to record, and neither on the tee or on a hole you're only looking at */ if (!X) return; text('shotD', X.big); text('shotWhat', X.note);
    $('shotRow').className = X.kind; $('undoBtn').hidden = !X.undo; $('ballBtn').hidden = !X.act; text('shotAct', X.act);
  }
  /** For the pictures: the spots you hit from, and whether one is on its way. */
  trail() { if (!this.t || !this.io.on()) return null; const n = this.io.n(), me = this.io.me(), l = me && this.t.live(n, me); return this.t.spots(n).length || l ? { pts: this.t.spots(n).map((s) => s.p), list: this.t.list(n, this.io.flag(n)), live: l ? { from: l.from, to: me } : null } : null; }
  ball() { return this.t && this.io.on() ? this.t.ball(this.io.n()) : null; }

  /* ---------- the sheet ---------- */
  open(n = this.io.n()) { this.view = n; this.pick = 0; $('trackBox').showModal(); this.make(); this.paintSheet(); }
  turnTo(k) { const H = this.pack.holes.length; this.view = ((this.view - 1 + k + H) % H) + 1; this.pick = 0; this.sheet.v.user = null; this.sheet.force = true; this.paintSheet(); }
  make() {
    if (this.sheet) { this.sheet.v.user = null; this.sheet.force = true; return; } const m = (this.sheet = new HoleMap($('trackMap'))); m.setPack(this.pack);
    const again = () => this.paintSheet(); if (this.wired) { this.wired.m = m; return; } const w: { m: HoleMap; held?: boolean } = (this.wired = { m }), near = (p) => { let best = -1, d = 34; this.t.spots(this.view).forEach((s, i) => { const q = w.m.v.to(s.p), e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; best = i; } }); return best; };
    const zoom = { zoomAt: (...a) => w.m.v.zoomAt(...a), pan: (...a) => w.m.v.pan(...a), get user() { return w.m.v.user; } };
    pointers($('trackMap'), zoom, {
      view: again, swipe: (k) => this.turnTo(k), tap: () => { this.pick = 0; again(); },
      down: (p) => { const i = near(p); if (i < 0) return null; w.held = false; return grab(i, p, w.m.v.to(this.t.spots(this.view)[i].p)); },
      drag: (i, p) => { if (!w.held) { this.t.keep(this.view); w.held = true; } this.t.move(this.view, i, w.m.v.from(...p)); this.pick = i || 0; again(); },
      drop: (h, tapped) => { if (w.held && !tapped) this.touched(); else { if (w.held) this.t.undo(); this.pick = h.what; again(); } },
    });
  }
  add() {
    const t = this.t, n = this.view, me = n === this.io.n() ? this.io.me() : null, live = me && t.live(n, me), from = t.spots(n).at(-1)?.p || teeSpot(this.io.hole(n)), end = live ? me : this.io.flag(n);
    // It goes into the longest gap, because that's the one that hides a shot.
    const gaps = [...t.list(n).map((q) => [q.k, q.d]), ...(t.log[n]?.done ? [] : [[Math.max(1, t.spots(n).length), dist(from, end)]])].sort((a, b) => b[1] - a[1]);
    this.pick = t.add(n, gaps[0][0], end); this.touched(true);
  }
  paintSheet() {
    if (!$('trackBox').open || !this.t) return; const n = this.view, h = this.io.hole(n), t = this.t, flag = this.io.flag(n), L = t.list(n, flag), here = n === this.io.n(), me = here ? this.io.me() : null, live = me && t.live(n, me), spots = t.spots(n);
    text('trackTitle', `Hole ${n}`); $('trackSpread').hidden = this.sim || this.all.filter((q) => q.course === this.pack.id && q.holes[n]?.s[1]).length < 2; $('trackUndo').hidden = !t.past.length;
    this.sheet.draw({ solo: true, plain: true, hole: h, me: teeSpot(h), live: false, onHole: false, hazards: [], pin: flag, dark: this.io.dark(), extra: spots.map((s) => s.p), shots: { pts: spots.map((s) => s.p), list: L, live: live ? { from: live.from, to: me } : null, pick: this.pick, handles: true } });
    const row = (q) => {
      const on = this.pick === q.k, b = el('button', { type: 'button', onclick: () => { this.pick = on ? 0 : q.k; this.paintSheet(); } }, el('span', {}, el('b', { textContent: name(q.k) }), el('small', { textContent: `${q.club ? `${nameOf(q.club)}. ` : ''}${q.skip ? 'Not counted' : t.on(n, q.to) ? 'On the green' : `${yards(q.left)} left`}` })), el('span', { className: 'end num', textContent: q.skip ? '–' : `${q.about ? '~' : ''}${yards(q.d)}` })); b.setAttribute('aria-expanded', on);
      return el('li', {}, b, on && el('button', { type: 'button', className: 'wide club', textContent: q.club ? 'Change the club' : 'Which club?', onclick: () => this.io.hitting.ask(`${name(q.k)}, ${yards(q.d)} yards`, nameOf(q.club), (c) => { t.hit(n, q.k, codeOf(c)); this.touched(true); }) }), on && el('div', { className: 'row' }, btn('That wasn’t my ball', () => { t.drop(n, q.k); this.pick = 0; this.touched(true); }), btn(q.skip ? 'Count it' : 'Don’t count it', () => { t.skip(n, q.k); this.touched(true); })));
    };
    $('trackList').replaceChildren(...L.map(row), ...(live ? [el('li', { className: 'going' }, el('div', {}, el('span', {}, el('b', { textContent: name(live.k) }), el('small', { textContent: 'On its way' })), el('span', { className: 'end num', textContent: `${live.about ? '~' : ''}${yards(live.d)}` })))] : []));
    text('trackNote', !L.length && !live ? (spots.length ? 'Your tee spot is set. Tap “Record shot” when you get to your ball.' : 'No shots here yet. The app sees where you tee off. When you get to your ball, tap “Record shot”.') : `${this.lost === n ? 'GPS was off for part of this hole, because the phone was locked or in another app. ' : ''}Drag a spot to fix it.${L.some((q) => q.about) ? ' ~ means the app filled in one end.' : ''}`);
  }
}
