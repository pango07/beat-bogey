// The guide that puts the app on a phone's home screen. On Android it's one button. An iPhone only lets you do it by hand, so there the
// taps are listed big, at the top, where Safari's own menus don't cover them, with an arrow at the button to start from.
// Which taps: core/phone.js. Why it works this way: docs/HOME_SCREEN.md.
import { phone, another, WAYS } from '../core/phone.js';
import { $, el } from './bits.js';

// Our own drawings, close enough to recognise.
const ICONS = {
  lines: '<path d="M4 7h16M4 12h16M4 17h10"/>', dots: '<g class="dot"><circle cx="5" cy="12" r="2.4"/><circle cx="12" cy="12" r="2.4"/><circle cx="19" cy="12" r="2.4"/></g>', dots3: '<g class="dot"><circle cx="12" cy="5" r="2.4"/><circle cx="12" cy="12" r="2.4"/><circle cx="12" cy="19" r="2.4"/></g>',
  share: '<path d="M12 15V3M8 6.6L12 3l4 3.6M8 10H5v11h14V10h-3"/>', down: '<path d="M5 9l7 7 7-7"/>', plus: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M12 7v8M9 12l3 3 3-3"/>', out: '<path d="M10 5H4v15h15v-6M14 4h6v6M20 4l-9 9"/>', compass: '<circle cx="12" cy="12" r="9.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>', web: '<rect x="1.5" y="7" width="21" height="10" rx="5"/><path d="M7 12h10"/>',
};
const icon = (k, word) => { const e = el('span', { className: `sign ${k}` }); e.setAttribute('aria-hidden', 'true'); if (k === 'add') e.textContent = word; else e.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[k]}</svg>`; return e; };

/* The pictures: the part of the screen that matters, with everything else left gray and a ring round the one thing to tap. */
const at = (k, x, y, size = 24) => `<svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="0 0 24 24">${ICONS[k]}</svg>`, gray = (x, y, w, h = 9) => `<rect class="gray" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`, word = (t, x, y, c = '') => `<text x="${x}" y="${y}" class="${c}">${t}</text>`;
const ring = (x, y, w, h = w) => `<rect class="ring" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}"/>`, page = '<rect class="page" x="0" y="0" width="320" height="260"/>';
const bar = (left, right) => `${page}<rect class="up" x="66" y="190" width="188" height="44" rx="22"/><circle class="up" cx="36" cy="212" r="22"/><circle class="up" cx="284" cy="212" r="22"/><path d="M40 204l-8 8 8 8"/>${word('beatbogey.com', 172, 218, 'mid site')}${left}${right}`;
const row = (k, t, y) => `${at(k, 72, y)}${word(t, 98, y + 6)}`, blank = (y, w) => `<rect class="gray" x="62" y="${y - 9}" width="18" height="18" rx="5"/>${gray(98, y - 5, w)}`;
const rounds = (y, last) => [52, 124, 196].map((x) => `<circle class="gray" cx="${x}" cy="${y}" r="24"/>${gray(x - 20, y + 34, 40, 7)}`).join('') + `<circle class="btn" cx="268" cy="${y}" r="24"/>${at('down', 268, y)}${word(last, 268, y + 44, 'mid small')}`;
const PICTURES = {
  lines: bar(`${at('lines', 90, 212)}${ring(90, 212, 46)}`, '<rect x="277" y="202" width="13" height="13" rx="3"/><path d="M281 219h9v-9"/>'),
  dots: bar('', `${at('dots', 284, 212)}${ring(284, 212, 56)}`),
  middle: `${page}<rect class="up" x="0" y="196" width="320" height="64"/><path d="M34 217l-9 9 9 9M88 217l9 9-9 9"/>${at('share', 160, 225, 28)}<path d="M214 217h22v18h-22zM225 217v18M280 217h14v14h-14z"/>${ring(160, 226, 56)}`,
  menu: `${page}<rect class="up" x="42" y="22" width="236" height="250" rx="24"/>${row('share', 'Share', 56)}${blank(98, 120)}${blank(136, 96)}${blank(174, 130)}${blank(212, 88)}${ring(160, 56, 220, 44)}`,
  sheet: `${page}<rect class="up" x="6" y="26" width="308" height="250" rx="28"/>${[52, 124, 196, 268].map((x) => `<rect class="gray" x="${x - 23}" y="50" width="46" height="46" rx="12"/>`).join('')}<path class="thin" d="M24 118h272"/>${rounds(160, 'View More')}${ring(268, 160, 64)}`,
  list: `${page}<rect class="up" x="6" y="-30" width="308" height="320" rx="28"/><rect class="btn" x="22" y="14" width="276" height="216" rx="22"/>${blank(44, 130)}${blank(88, 110)}${blank(132, 90)}${row('plus', 'Add to Home Screen', 190)}${ring(160, 190, 264, 52)}`,
  add: `${page}<rect class="up" x="0" y="22" width="320" height="250" rx="28"/><circle class="btn" cx="36" cy="60" r="20"/><path d="M30 54l12 12M42 54L30 66"/>${word('Add to Home Screen', 146, 65, 'mid site')}<rect class="blue" x="246" y="40" width="62" height="40" rx="20"/>${word('Add', 277, 66, 'mid white')}<rect class="btn" x="16" y="104" width="288" height="66" rx="18"/><image href="icons/icon-180.png" x="28" y="114" width="46" height="46"/>${word('Beat Bogey', 88, 142)}<rect class="btn" x="16" y="184" width="288" height="46" rx="18"/>${gray(30, 203, 120)}<rect class="green" x="244" y="194" width="46" height="26" rx="13"/><circle class="up" cx="277" cy="207" r="11"/>${ring(277, 60, 78, 54)}`,
};

export class PhoneGuide {
  /** io: { show(), rounds(), me(), leave() } where show() puts the guide on screen and leave() keeps a copy for the home screen app. */
  constructor(store, io) {
    this.store = store; this.io = io; this.p = phone(navigator.userAgent, navigator.maxTouchPoints); this.prompt = null; this.then = () => {};
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.prompt = e; if (this.p && !$('phone').hidden && !$('phoneOffer').hidden) this.paintOffer(); });
    $('phoneSkip').onclick = () => (this.pic ? this.picture(this.pic - 1) : this.quit()); $('phoneQuit').onclick = () => this.quit(); $('phoneOther').onclick = () => this.steps(another(this.way, this.first)); $('phonePics').onclick = () => this.picture(1); $('phoneBack').onclick = () => this.steps(this.first);
    $('phoneOut').onclick = () => { $('phoneSkip').textContent = 'It didn’t open'; this.stuck = true; };
  }
  /** On a phone or tablet, in a browser. Once it's on the home screen nobody sees any of this. */
  get can() { return !!this.p && !document.documentElement.classList.contains('app'); }
  /** Not asked yet. After that there's the card on the first tab, until they hide it, and the row under You. */
  get due() { return this.can && !this.store.get('phone'); }
  get card() { return this.can && this.store.get('phone') !== 'hide'; }
  hide() { this.store.set('phone', 'hide'); }
  part(id) { for (const s of $('phoneIn').children) s.hidden = s.id !== id; $('phoneIn').scrollTop = 0; this.pic = 0; const h = $(id).querySelector('h1'); h.focus({ preventScroll: true }); return h; }
  buttons(go, skip, act) { $('phoneBar').hidden = !go; $('phoneOut').hidden = true; $('phoneGo').hidden = !go; $('phoneGo').textContent = go || ''; $('phoneGo').onclick = act; $('phoneSkip').hidden = !skip; $('phoneSkip').textContent = skip || ''; $('phoneArrow').hidden = true; }
  quit() { if (this.stuck) { this.stuck = false; return this.steps(this.first); } if (!this.store.get('phone')) this.store.set('phone', 'asked'); this.then(); }

  /** Why, and one button. `then` is where they were headed. */
  offer(then) { this.then = then; this.stuck = false; this.way = this.first = this.p?.way; this.io.show(); this.io.leave(); this.paintOffer(); this.part('phoneOffer'); }
  paintOffer() {
    const ios = this.p.os === 'ios', n = this.io.rounds(), me = this.io.me(), out = { inside: ['Open in Safari', `x-safari-${location.origin}/?phone`], chrome: ['Open in Chrome', `intent://${location.host}/?phone#Intent;scheme=https;package=com.android.chrome;end`] }[this.p.way];
    $('phoneWhy').replaceChildren(...['Opens with one tap, like your other apps', 'Fills the whole screen', ios && 'Keeps your scores. A browser can erase them after a week.', 'Free, with no app store'].filter(Boolean).map((t) => el('li', { textContent: t })));
    $('phoneNote').textContent = out ? `You’re inside another app right now, and it can’t do this. ${ios ? 'Safari' : 'Chrome'} can.` : ios && n && !me ? (this.p.carries ? `Your ${n === 1 ? 'round comes' : `${n} rounds come`} along too.` : `Your ${n === 1 ? 'round stays' : `${n} rounds stay`} here in the browser. The app starts fresh.`) : '';
    this.buttons(this.prompt ? 'Put it on my phone' : 'Show me how', 'Not now, just play', () => this.go());
    if (out) { $('phoneGo').hidden = true; $('phoneOut').hidden = false; [$('phoneOut').textContent, $('phoneOut').href] = out; }
  }
  async go() {
    if (!this.prompt) return this.steps(this.first); const p = this.prompt; this.prompt = null; p.prompt(); // a prompt works once
    if ((await p.userChoice).outcome !== 'accepted') this.paintOffer();
  }
  /** Android says when it's done. An iPhone never does. */
  done() { if ($('phone').hidden) return; this.part('phoneDone'); this.buttons('Keep going', '', () => this.then()); }

  steps(way) {
    this.way = way; const w = WAYS[way], list = w.steps, h = this.part('phoneSteps'), last = w.else === 'first' && way !== this.first; h.textContent = w.fix || `${list.length} taps and it’s done`; this.buttons('');
    $('phoneList').replaceChildren(...list.map((s) => el('li', {}, icon(s.icon, s.say[1]), el('span', {}, `${s.say[0]} `, el('b', { textContent: s.say[1] }), s.note && el('small', { textContent: s.note })))));
    $('phoneThen').hidden = !!w.fix; $('phonePics').hidden = !list.every((s) => s.pic); $('phoneBack').hidden = way === this.first || !(w.fix || last); $('phoneBack').textContent = way === 'hidden' ? 'OK, they’re back' : 'Show the first steps again';
    $('phoneOther').hidden = w.else === 'first'; $('phoneOther').textContent = way === 'hidden' ? 'They didn’t come back' : `I don’t see ${/^\d/.test(list[0].say[1]) ? 'the ' : ''}${list[0].say[1]}`;
    const a = $('phoneArrow'); a.hidden = !w.at; if (w.at) { a.dataset.edge = w.at[0]; a.style.setProperty('--x', `${w.at[1]}%`); a.classList.toggle('right', w.at[1] > 45); }
  }
  /** One step at a time, for anyone who'd like to see it first. */
  picture(n) {
    const list = WAYS[this.way].steps; if (n < 1 || n > list.length) return this.steps(this.way); const s = list[n - 1], h = this.part('phonePic'); this.pic = n;
    h.textContent = `Tap ${n} of ${list.length}`; $('phoneArt').innerHTML = `<svg viewBox="0 0 320 260">${PICTURES[s.pic]}</svg>`; $('phoneSay').replaceChildren(`${s.say[0]} `, el('b', { textContent: s.say[1] }), ...(s.note ? [el('small', { textContent: s.note })] : []));
    this.buttons(n === list.length ? 'Now do it yourself' : 'Next', 'Back', () => this.picture(n + 1));
  }
}
