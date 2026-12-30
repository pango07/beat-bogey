// The guide that puts the app on a phone's home screen. On Android it's one button. An iPhone only lets you do it by hand, so there the
// taps are listed big, at the top, where Safari's own menus don't cover them, with a clip that shows them and an arrow at the button to start from.
// Which taps: core/phone.ts. Why it works this way: docs/HOME_SCREEN.md.
import { phone, bars, another, WAYS } from '../core/phone.ts';
import { $, el, still } from './bits.ts';
import { count, ticketLink } from './count.ts';
import { BETA, TESTFLIGHT, invited, opens, step } from '../core/beta.ts';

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
const pill = (x, y, w, h = 44) => `<rect class="up" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`, site = (x, y) => word('beatbogey.com', x, y + 6, 'mid site');
const bar = (left, right, y, x = 172) => `${pill(66, y - 22, 188)}<circle class="up" cx="36" cy="${y}" r="22"/><circle class="up" cx="284" cy="${y}" r="22"/><path d="M40 ${y - 8}l-8 8 8 8"/>${site(x, y)}${left}${right}`;
// Safari's row of five, with Share in the middle.
const five = (y) => `${pill(16, y - 22, 288)}<path class="off" d="M50 ${y - 8}l-8 8 8 8M100 ${y - 8}l8 8-8 8"/>${at('share', 160, y - 1, 26)}<path d="M216 ${y - 6}c-4-3-8-3-11-2v13c3-1 7-1 11 2 4-3 8-3 11-2v-13c-3-1-7-1-11 2zv13M266 ${y - 9}h13v13h-13zM272 ${y + 9}h12V${y - 4}"/>`;
const lines = (y) => bar(at('lines', 90, y), `<rect x="277" y="${y - 10}" width="13" height="13" rx="3"/><path d="M281 ${y + 7}h9v-9"/>`, y), dots = (y) => bar('', at('dots', 284, y), y, 160);
const row = (k, t, y) => `${at(k, 72, y)}${word(t, 98, y + 6)}`, blank = (y, w) => `<rect class="gray" x="62" y="${y - 9}" width="18" height="18" rx="5"/>${gray(98, y - 5, w)}`;
const rounds = (y, last) => [52, 124, 196].map((x) => `<circle class="gray" cx="${x}" cy="${y}" r="24"/>${gray(x - 20, y + 34, 40, 7)}`).join('') + `<circle class="btn" cx="268" cy="${y}" r="24"/>${at('down', 268, y)}${word(last, 268, y + 44, 'mid small')}`;
const sheet = (inside) => `${page}<g class="panel">${inside}</g>`, apps = (y, n) => [52, 124, 196, 268].slice(0, n).map((x) => `<rect class="gray" x="${x - 25}" y="${y}" width="50" height="50" rx="13"/>${gray(x - 18, y + 57, 36, 6)}`).join('');
const PICTURES = {
  lines: `${page}${lines(212)}${ring(90, 212, 46)}`,
  dots: `${page}${dots(212)}${ring(284, 212, 56)}`,
  top: `${page}${pill(16, 14, 288)}${site(160, 36)}${five(222)}${ring(160, 222, 58)}`,
  bottom: `${page}${pill(16, 154, 288)}${site(160, 176)}${five(222)}${ring(160, 222, 54)}`,
  row: `${page}${five(222)}${ring(160, 222, 58)}`,
  menu: sheet(`<rect class="up" x="42" y="22" width="236" height="250" rx="24"/>${row('share', 'Share', 56)}${blank(98, 120)}${blank(136, 96)}${blank(174, 130)}${blank(212, 88)}${ring(160, 56, 220, 44)}`),
  sheet: sheet(`<rect class="up" x="6" y="26" width="308" height="250" rx="28"/>${[52, 124, 196, 268].map((x) => `<rect class="gray" x="${x - 23}" y="50" width="46" height="46" rx="12"/>`).join('')}<path class="thin" d="M24 118h272"/>${rounds(160, 'View More')}${ring(268, 160, 64)}`),
  list: sheet(`<rect class="up" x="6" y="-30" width="308" height="320" rx="28"/><rect class="btn" x="22" y="14" width="276" height="216" rx="22"/>${blank(44, 130)}${blank(88, 110)}${blank(132, 90)}${row('plus', 'Add to Home Screen', 190)}${ring(160, 190, 264, 52)}`),
  add: sheet(`<rect class="up" x="0" y="22" width="320" height="250" rx="28"/><circle class="btn" cx="36" cy="60" r="20"/><path d="M30 54l12 12M42 54L30 66"/>${word('Add to Home Screen', 146, 65, 'mid site')}<rect class="blue" x="246" y="40" width="62" height="40" rx="20"/>${word('Add', 277, 66, 'mid white')}<rect class="btn" x="16" y="104" width="288" height="66" rx="18"/><image href="icons/icon-180.png" x="28" y="114" width="46" height="46"/>${word('Beat Bogey', 88, 142)}<rect class="btn" x="16" y="184" width="288" height="46" rx="18"/>${gray(30, 203, 120)}<rect class="green" x="244" y="194" width="46" height="26" rx="13"/><circle class="up" cx="277" cy="207" r="11"/>${ring(277, 60, 78, 54)}`),
  // Where it ends up: our icon lands among the others.
  home: `<rect class="wall" x="0" y="0" width="320" height="260"/>${apps(22, 4)}${apps(112, 1)}<g class="land"><clipPath id="iconShape"><rect x="96" y="108" width="56" height="56" rx="13"/></clipPath><image href="icons/icon-180.png" x="96" y="108" width="56" height="56" clip-path="url(#iconShape)"/></g>${word('Beat Bogey', 124, 200, 'mid site')}${ring(124, 136, 78)}`,
};
const draw = (pic, tip = '') => `<svg viewBox="0 0 320 260">${PICTURES[pic]}${tip}</svg>`;
/** The fingertip for the clip: it slides in to the middle of the ring and presses. */
const finger = (pic) => { const [, x, y, w, h] = /class="ring" x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)"/.exec(PICTURES[pic]).map(Number), X = x + w / 2, Y = y + h / 2; return `<circle class="wave" cx="${X}" cy="${Y}" r="20"/><g class="finger"><circle cx="${X}" cy="${Y}" r="17"/></g>`; };
/** What the bottom of an iPhone's screen can look like in Safari, and the way that goes with it. */
const LOOKS: [way: (v: number) => string, height: number, art: (v: number) => string, say: (v: number) => string][] = [[(v) => (v > 26 ? 'menu' : 'dots'), 64, (v) => (v > 26 ? lines : dots)(32), (v) => `The web address, with ${v > 26 ? '3 lines' : '3 dots'} next to it`], [() => 'top', 64, () => five(32), () => 'Only a row of buttons, no web address'], [() => 'bottom', 114, () => `${pill(16, 10, 288)}${site(160, 32)}${five(82)}`, () => 'The web address, with a row of buttons under it']];

export class PhoneGuide {
  declare first: any; declare flat: any; declare held: any; declare io: any; declare kind: any; declare p: any; declare pic: any; declare prompt: any; declare reel: any; declare scene: any; declare store: any; declare stuck: any; declare then: any; declare timer: any; declare turned: any; declare watched: any; declare way: any;
  /** io: { show(), rounds(), me(), leave(), card() } where show() puts the guide on screen, leave() keeps a copy for the home screen app and card() is this browser's number in players.ts. */
  constructor(store, io) {
    this.store = store; this.io = io; this.p = phone(navigator.userAgent, navigator.maxTouchPoints); this.prompt = null; this.then = () => {};
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.prompt = e; if (this.p && !$('phone').hidden && !$('phoneOffer').hidden) this.paintOffer(); });
    $('phoneSkip').onclick = () => (this.pic ? this.picture(this.pic - 1) : this.quit()); $('phoneQuit').onclick = () => this.quit(); $('phoneOther').onclick = () => this.steps(another(this.way, this.first)); $('phonePics').onclick = () => this.picture(1); $('phoneBack').onclick = () => this.begin();
    $('phoneClip').onclick = () => { this.hold(!this.held); if (!this.held) this.clip(this.scene); };
    this.flat = matchMedia('(orientation:landscape) and (max-height:480px)'); this.flat.onchange = () => { if (!$('phone').hidden && this.turned !== undefined && this.p?.safari) setTimeout(() => this.begin(), 400); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && this.watched) { this.watched = false; count('guide_left', { step: this.at }); } });
    $('betaFlight').href = TESTFLIGHT; $('betaFlight').onclick = () => { this.stage('flight'); count('beta_step', { step: 'testflight' }); }; $('betaHave').onclick = () => { this.stage('flight'); this.paintStage(2); };
    $('betaBack').onclick = () => { this.stage('offer'); this.paintStage(1); }; $('betaAgain').onclick = () => this.join(1); $('betaUp').onclick = () => this.io.up();
    if ($('betaOpen')) $('betaOpen').onclick = () => { $('betaOpen').href = opens(ticketLink()); count('beta_opened'); }; // the number in it is good for an hour, so it's made as they tap
    if (BETA.link) $('betaApp').href = BETA.link; $('betaApp').onclick = () => { if (!BETA.link) { $('betaTest').hidden = false; this.stage('app'); return setTimeout(() => { if (!$('betaSteps').hidden) this.landed(); }, 3500); } this.stage('app'); count('beta_step', { step: 'app' }); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' || $('phone').hidden || $('betaSteps').hidden) return; const at = this.stage(); if (at === 'flight') this.paintStage(2); else if (at === 'app' && BETA.link) this.landed(); }); // back from the App Store, or from TestFlight
    $('phoneOut').onclick = () => { this.watched = false; count('guide_moved'); $('phoneSkip').textContent = 'It didn’t open'; this.stuck = true; };
  }
  /** On a phone or tablet, in a browser. Once it's on the home screen nobody sees any of this. */
  get can() { return !!this.p && !document.documentElement.classList.contains('app'); }
  /** Not asked yet. After that there's the card on the first tab, until they hide it, and the row under You. */
  get due() { return this.can && !this.store.get('phone'); }
  /** The card on the first tab: 'beta', 'web' or ''. The invite comes back for someone who hid the other one, once, because it's a different offer. It also shows in the home screen app, where the guide has nothing left to say. */
  get card() { return this.beta && !/^(no|app)$/.test(this.store.get('beta', '')) ? 'beta' : this.can && this.store.get('phone') !== 'hide' ? 'web' : ''; }
  hide() { if (this.card === 'beta') this.store.set('beta', 'no'); this.store.set('phone', 'hide'); }
  /** Whether this phone can have the iPhone app, and this build has it to give: core/beta.ts. */
  get beta() { return invited(this.p); }
  stage(at?) { if (at) this.store.set('beta', at); return step(this.store.get('beta')); }
  part(id) { for (const s of $('phoneIn').children) s.hidden = s.id !== id; $('phoneIn').scrollTop = 0; this.pic = 0; clearTimeout(this.timer); this.turned = undefined; const h = $(id).querySelector('h1'); h.focus({ preventScroll: true }); return h; }
  buttons(go, skip?, act?) { $('phoneBar').hidden = !go; $('phoneOut').hidden = true; $('phoneWeb').hidden = true; $('phoneGo').hidden = !go; $('phoneGo').textContent = go || ''; $('phoneGo').onclick = act; $('phoneSkip').hidden = !skip; $('phoneSkip').textContent = skip || ''; $('phoneArrow').hidden = true; }
  /** Which part of the guide they're at, for ui/count.ts. */
  get at() { return !$('betaOffer').hidden ? 'beta' : !$('betaSteps').hidden || !$('betaDone').hidden ? 'beta_steps' : $('phoneOffer').hidden ? 'steps' : 'offer'; }
  /** Instagram opens this same address in the other browser, so while the guide is up the address says who's coming. */
  address(on) { if (this.p?.way === 'instagram') history.replaceState(null, '', location.pathname + (on ? this.link() : '')); }
  /** What a link to the other browser takes along, so one person isn't counted as two. */
  link() { const id = this.io.card()?.id; return `?phone${id ? `=${id}` : ''}${ticketLink()}`; }
  /** PostHog has its number now, which may be after the guide came up. */
  ready() { if ($('phone').hidden) return; this.io.leave(); this.address(true); if (!$('phoneOffer').hidden) this.paintOffer(); }
  quit() { if (this.stuck) { this.stuck = false; return this.begin(); } this.watched = false; count('guide_skipped', { step: this.at }); this.address(false); if (!this.store.get('phone')) this.store.set('phone', 'asked'); clearTimeout(this.timer); this.then(); }

  /** The invite to the iPhone app, with the website one tap away. Everyone else gets the website's own page. */
  invite(then) {
    if (!this.beta) return this.offer(then); this.then = then; this.stuck = false; this.way = this.first = this.p.way; this.io.show(); this.io.leave(); this.kind = 'beta'; this.watched = true; count('guide_shown', { kind: 'beta', first: !this.store.get('phone') });
    if (this.stage() !== 'offer') return this.join(); this.part('betaOffer'); this.buttons('Join the private beta', 'Not now, just play', () => { count('beta_chosen', { choice: 'join' }); this.join(); });
    const web = $('phoneWeb'); web.hidden = !this.can; web.onclick = () => { count('beta_chosen', { choice: 'web' }); this.offer(this.then); };
  }
  join(at?) { this.part('betaSteps'); this.buttons('', ''); $('phoneBar').hidden = false; $('phoneSkip').hidden = false; $('phoneSkip').textContent = 'Not now, just play'; $('betaTest').hidden = true; this.paintStage(at || (this.stage() === 'offer' ? 1 : 2)); }
  paintStage(n) { for (const s of $('betaSteps').querySelectorAll('.stage')) { const k = +s.dataset.stage; s.classList.toggle('now', k === n); s.classList.toggle('past', k < n); } $('phoneIn').scrollTop = 0; }
  landed() { this.watched = false; this.part('betaDone'); $('betaScores').hidden = !this.io.rounds() || !!this.io.me() || !this.io.can(); this.buttons('Keep going here', '', () => { if (!this.store.get('phone')) this.store.set('phone', 'asked'); this.then(); }); }

  /** Why, and one button. `then` is where they were headed. */
  offer(then) { this.then = then; this.stuck = false; this.way = this.first = this.p?.way; this.io.show(); this.io.leave(); this.address(true); this.paintOffer(); this.part('phoneOffer');
    this.kind = this.prompt ? 'button' : /^(instagram|inside|chrome)$/.test(this.way) ? 'move' : 'steps'; this.watched = true; count('guide_shown', { kind: this.kind, first: !this.store.get('phone') });
  }
  paintOffer() {
    const ios = this.p.os === 'ios', n = this.io.rounds(), me = this.io.me(), link = this.link(), out = { inside: ['Open in Safari', `x-safari-${location.origin}/${link}`], chrome: ['Open in Chrome', `intent://${location.host}/${link}#Intent;scheme=https;package=com.android.chrome;end`] }[this.p.way];
    $('phoneWhy').replaceChildren(...['Opens with one tap, like your other apps', 'Fills the whole screen', ios && 'Keeps your scores. A browser can erase them after a week.', 'Free, with no app store'].filter(Boolean).map((t) => el('li', { textContent: t })));
    $('phoneNote').textContent = out ? `You’re inside another app right now, and it can’t do this. ${ios ? 'Safari' : 'Chrome'} can.` : ios && n && !me ? (this.p.carries ? `Your ${n === 1 ? 'round comes' : `${n} rounds come`} along too.` : `Your ${n === 1 ? 'round stays' : `${n} rounds stay`} here in the browser. The app starts fresh.`) : '';
    this.buttons(this.prompt ? 'Put it on my phone' : 'Show me how', 'Not now, just play', () => this.go());
    if (out) { $('phoneGo').hidden = true; $('phoneOut').hidden = false; [$('phoneOut').textContent, $('phoneOut').href] = out; }
  }
  async go() {
    if (!this.prompt) { count('guide_steps', { kind: this.kind }); return this.begin(); } const p = this.prompt; this.prompt = null; p.prompt(); // a prompt works once
    const yes = (await p.userChoice).outcome === 'accepted'; count('guide_answered', { yes }); if (!yes) this.paintOffer();
  }
  /** Android says when it's done. An iPhone never does. */
  done() { this.watched = false; if ($('phone').hidden) return; this.part('phoneDone'); this.buttons('Keep going', '', () => this.then()); }

  /** The steps for this phone. Safari's buttons depend on where it has its address bar, so on an iPhone that's measured first, and asked when it isn't clear. */
  begin() {
    const p = this.p; if (!p.safari) return this.steps(p.way);
    if (this.flat.matches) { this.part('phoneTurn'); this.buttons('', 'Not now, just play'); $('phoneBar').hidden = false; this.turned = true; return; } // sideways, Safari moves everything
    if (p.way === 'share') return this.steps('share');
    const b = bars({ screen: [screen.width, screen.height], width: innerWidth, inner: innerHeight, tall: $('phoneTall').offsetHeight, text: parseFloat(getComputedStyle($('phone')).fontSize) }, p.version);
    this.steps(!b ? 'ask' : b === 'compact' ? p.way : b);
  }
  ask() {
    const v = this.p.version; this.part('phoneAsk'); this.buttons(''); this.turned = false;
    $('phoneLooks').replaceChildren(...LOOKS.map(([way, h, art, say]) => { const b = el('button', { type: 'button', innerHTML: `<svg viewBox="0 0 320 ${h}">${art(v)}</svg>`, onclick: () => this.steps(way(v)) }); b.setAttribute('aria-label', say(v)); return b; }));
    $('phoneNone').onclick = () => this.steps('hidden');
  }
  steps(way) {
    this.way = way; if (way === 'ask') return this.ask();
    const w = WAYS[way], list = w.steps, h = this.part('phoneSteps'), last = w.else === 'first' && way !== this.first, seen = list.every((s) => s.pic); h.textContent = w.fix || `${list.length} taps and it’s done`; this.buttons(''); this.turned = false;
    $('phoneList').replaceChildren(...list.map((s) => el('li', {}, icon(s.icon, s.say[1]), el('span', {}, `${s.say[0]} `, el('b', { textContent: s.say[1] }), s.note && el('small', { textContent: s.note })))));
    $('phoneThen').hidden = !!w.fix; $('phonePics').hidden = !seen; $('phoneBack').hidden = !(way === 'hidden' || (way !== this.first && (w.fix || last))); $('phoneBack').textContent = way === 'hidden' ? 'OK, they’re back' : 'Show the first steps again';
    $('phoneOther').hidden = w.else === 'first'; $('phoneOther').textContent = way === 'hidden' ? 'They didn’t come back' : `I don’t see ${/^\d/.test(list[0].say[1]) ? 'the ' : ''}${list[0].say[1]}`;
    const a = $('phoneArrow'); a.hidden = !w.at; if (w.at) { a.style.setProperty('--x', `${w.at}%`); a.classList.toggle('right', w.at > 60); }
    // The clip, or the same pictures standing still for anyone who has motion turned off.
    this.reel = seen ? [...list.map((s) => s.pic), 'home'] : []; $('phoneClip').hidden = !seen || still; $('phoneStills').hidden = !seen || !still;
    if (seen && still) $('phoneStills').replaceChildren(...this.reel.map((pic, i) => el('figure', { innerHTML: draw(pic) }, el('b', { textContent: i < list.length ? i + 1 : '✓' })))); else if (seen) { this.hold(false); this.clip(0); }
  }
  hold(on) { this.held = on; clearTimeout(this.timer); $('phoneClip').classList.toggle('held', on); $('phoneClip').setAttribute('aria-label', on ? 'Play the clip' : 'Pause the clip'); }
  /** One tap of the clip, then the next. It's drawn, not a video, so it's tiny, sharp, always matches the steps above it, and plays without being asked. */
  clip(n) {
    clearTimeout(this.timer); this.scene = n; const end = n === this.reel.length - 1; $('phoneTap').textContent = end ? '✓' : n + 1; $('phoneFilm').innerHTML = draw(this.reel[n], finger(this.reel[n]));
    this.timer = setTimeout(() => this.clip(end ? 0 : n + 1), end ? 4600 : 3400);
  }
  /** One step at a time, for anyone who'd like to see it first. */
  picture(n) {
    const list = WAYS[this.way].steps; if (n < 1 || n > list.length) return this.steps(this.way); const s = list[n - 1], h = this.part('phonePic'); this.pic = n;
    h.textContent = `Tap ${n} of ${list.length}`; $('phoneArt').innerHTML = draw(s.pic); $('phoneSay').replaceChildren(`${s.say[0]} `, el('b', { textContent: s.say[1] }), ...(s.note ? [el('small', { textContent: s.note })] : []));
    this.buttons(n === list.length ? 'Now do it yourself' : 'Next', 'Back', () => this.picture(n + 1));
  }
}
