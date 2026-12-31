// Friends with accounts: the list on the Friends page, and adding one by their link, their code or a picture of it. docs/FRIENDS.md.
// The other friends, who share one card while they play, are in friends.ts.
import { friendCode } from '../core/friends.ts';
import { path, qr } from '../core/qr.ts';
import { tally } from '../core/rounds.ts';
import { $, btn, el, over } from './bits.ts';
import { used } from './count.ts';

type Friend = { id: string; name: string };
type Round = { id: string; user: string; name: string; pars: number[]; scores: Record<string, number>; done?: boolean; at: number };
type Page = { code: string; friends: Friend[]; rounds: Round[] };
type Io = { api: (path: string, body?: any) => Promise<any>; me: () => string | null; on: () => boolean; up: () => void; log: () => void; iphone: () => boolean; browser: () => boolean };

const half = (c: string) => `${c.slice(0, 4)} ${c.slice(4)}`;
/** A code from whatever was typed or pasted: the code, the link, or a message with the link in it. */
export const codeIn = (s: unknown) => friendCode(/[?&]friend=([a-z0-9]*)/i.exec(String(s ?? ''))?.[1] ?? s);
export const linkFor = (code: string) => `${location.origin}/?friend=${code}`;

/** What a picture says, if there's a code in it. A big one is tried smaller first, which is quicker. */
async function readPicture(file: Blob) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url; await img.decode(); const { find } = await import('../core/qrread.ts');
    for (const most of [1000, 2000, 500]) {
      const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true })!;
      x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, gray = new Uint8Array(w * h); for (let i = 0; i < gray.length; i++) gray[i] = (d[4 * i] * 77 + d[4 * i + 1] * 150 + d[4 * i + 2] * 29) >> 8;
      const text = find(gray, w, h); if (text) return text;
    }
    return null;
  } finally { URL.revokeObjectURL(url); }
}

export class Crew {
  store; io: Io; page: Page | null; asked = 0; sure: string | null = null; typed = ''; note = ''; said = ''; busy = false; missed = false;
  /** A friend's link that's waiting for a yes. It's kept until then, because making an account can come between. */
  sent: string | null;
  constructor(store, io: Io) {
    this.store = store; this.io = io; this.page = store.get('crew', null); this.sent = store.get('add', null);
    const code = new URLSearchParams(location.search).get('friend'); if (code !== null) { history.replaceState(null, '', location.pathname); this.wait(friendCode(code) || ''); } // out of the address before anything counts it
    $('crewAdd').onclick = () => this.open(); $('friendClose').onclick = () => $('friendBox').close(); $('friendBox').addEventListener('close', () => { if (!this.leaving) this.wait(null); this.leaving = false; });
  }
  leaving = false;
  private wait(code: string | null) { this.sent = code; this.store.set('add', code); }
  wipe() { this.page = null; this.asked = 0; this.wait(null); this.store.set('crew', null); this.paint(); }

  async load(old = 15e3) {
    if (!this.io.me() || Date.now() - this.asked < old) return; const who = this.io.me();
    try { const p = await this.io.api('/friends'); if (this.io.me() !== who) return; this.asked = Date.now(); this.page = { code: p.code, friends: p.friends, rounds: p.rounds }; this.store.set('crew', this.page); this.missed = false; } catch { this.missed = true; }
    this.paint(); if ($('friendBox').open && document.activeElement?.tagName !== 'INPUT') this.paintBox();
  }

  /* ---------- on the Friends page ---------- */
  private line(f: Friend) {
    const r = this.page!.rounds.find((x) => x.user === f.id); if (!r) return 'No rounds to see yet'; const t = tally(r.scores, r.pars);
    return `${r.done || t.thru >= r.pars.length ? t.total : `Through ${t.thru}`} at ${r.name}, ${t.over ? over(t.over) : 'even par'}`;
  }
  paint() {
    $('crewList').replaceChildren(...((this.io.me() && this.page?.friends) || []).map((f) => {
      const sure = this.sure === f.id, x = btn(sure ? 'Tap to remove' : '', () => this.drop(f), sure ? 'danger' : 'icon'); if (!sure) { x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; x.setAttribute('aria-label', `Remove ${f.name}`); }
      return el('li', {}, el('b', { textContent: f.name }), el('small', { textContent: this.line(f) }), x);
    }));
  }
  private async drop(f: Friend) {
    if (this.sure !== f.id) { this.sure = f.id; return this.paint(); } this.sure = null;
    try { await this.io.api('/friends/gone', { id: f.id }); this.page!.friends = this.page!.friends.filter((x) => x !== f); } catch { /* still there, to try again */ } this.paint(); this.load(0);
  }

  /* ---------- adding one ---------- */
  /** They came in on a friend's link, or just got the account it was waiting for. `yes`: they already said so. */
  arrive(yes = false) { if (this.sent === null) return; this.open(); if (!this.sent) { this.wait(null); this.note = 'That link is missing its code. Ask your friend to send it again.'; this.paintBox(); } else if (yes && this.io.me()) this.add(this.sent); }
  private open() { this.note = this.said = this.typed = ''; this.paintBox(); if (!$('friendBox').open) $('friendBox').showModal(); this.load(); }
  private async add(code: string) {
    this.busy = true; this.note = this.said = ''; this.paintBox();
    try { const { friend } = await this.io.api('/friends/add', { code }); used('friend_add'); this.said = `You and ${friend.name} are friends`; this.typed = ''; this.wait(null); await this.load(0); } catch (e) { this.note = e.status ? e.message : 'No signal. Try again when you have one.'; if (e.status && e.status !== 401) this.wait(null); }
    this.busy = false; this.paintBox(); $('friendTitle').focus();
  }
  private type(text: string) { this.typed = text; const code = codeIn(text); if (code) return this.add(code); this.note = 'A friend code is 8 letters and numbers.'; this.said = ''; this.paintBox(); }
  private async picture(file?: File) {
    if (!file) return; this.busy = true; this.note = this.said = ''; this.paintBox(); let text: string | null = null, bad = false; try { text = await readPicture(file); } catch { bad = true; } this.busy = false;
    const code = text && codeIn(text); if (code) return this.add(code); this.note = bad ? 'That picture didn’t open. Try another one.' : text ? 'That’s not a friend code.' : 'There’s no code in that picture. Try one where the whole square shows.'; this.paintBox();
  }
  /** Off to make an account or log in. The link waits. */
  private go(how: () => void) { this.leaving = true; $('friendBox').close(); how(); }

  paintBox() {
    const out: any[] = [], me = this.io.me(), p = (t: string, className = '') => el('p', { className, textContent: t }); $('friendTitle').textContent = this.sent ? 'Be friends?' : 'Add a friend';
    if (this.said) out.push(el('p', { className: 'lead', role: 'status', textContent: this.said }));
    if (this.busy) out.push(p('One moment…', 'lead'));
    else if (!this.io.on()) out.push(p('Accounts aren’t switched on yet, and friends need one.'));
    else if (!me) {
      out.push(p(this.sent ? 'A friend sent you their code. With a free account you can say yes and see the rounds they show you.' : 'With a free account you and a friend can add each other, and you see the rounds they show you.'), btn('Create a free account', () => this.go(this.io.up), 'bb-btn bb-btn-primary wide'), btn('I have an account', () => this.go(this.io.log), 'bb-btn wide'));
      if (this.sent && this.io.browser()) out.push(el('p', { className: 'hint' }, 'Beat Bogey already on your Home Screen? Open it there, tap Friends, then Add a friend, and type ', el('b', { textContent: half(this.sent) })));
    } else if (this.sent) out.push(p('A friend sent you their code. You’ll see the rounds they show you, and they’ll see any you show.'), btn('Add them', () => this.add(this.sent!), 'bb-btn bb-btn-primary wide'));
    else out.push(...this.trade());
    if (this.sent && !this.busy && this.io.iphone()) out.push(el('a', { className: 'bb-btn wide', href: `beatbogey://friend?friend=${this.sent}`, textContent: 'I have the iPhone app', onclick: () => this.store.set('add', null) })); // the app takes it from here, so it isn't asked again next time
    if (this.note) out.push(el('p', { className: 'bad', role: 'alert', textContent: this.note })); $('friendBody').replaceChildren(...out);
  }
  /** Room for theirs, then yours to give away. */
  private trade() {
    const f: any = el('form', { className: 'add', onsubmit: (e) => { e.preventDefault(); this.type(f.querySelector('input').value); } }, el('input', { className: 'bb-input code', placeholder: 'Their code', value: this.typed, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'done' }), el('button', { className: 'bb-btn bb-btn-primary', textContent: 'Add' })); f.querySelector('input').setAttribute('aria-label', 'Their code');
    const pick = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => this.picture(pick.files[0]) }), out = [f, pick, btn('Use a picture of it', () => pick.click(), 'bb-btn wide')], code = this.page?.code, box = el('section', { className: 'share' }); out.push(box);
    if (!code) { box.append(el('p', { textContent: this.missed ? 'You need a signal to get your own code.' : 'Getting your code…' })); return out; }
    const url = linkFor(code), m = path(qr(url)!), pic = el('div', { className: 'qr' }); pic.innerHTML = `<svg viewBox="0 0 ${m.size} ${m.size}" role="img" aria-label="Your code, to scan" shape-rendering="crispEdges"><path d="${m.d}"/></svg>`;
    box.append(el('h3', { textContent: 'Or give them yours' }), btn(navigator.share ? 'Send my link' : 'Copy my link', async (e) => { try { if (navigator.share) await navigator.share({ text: 'Be my friend on Beat Bogey', url }); else { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } } catch { /* closed */ } }, 'bb-btn bb-btn-primary wide'), pic, el('p', { className: 'code', textContent: half(code) }), el('p', { className: 'fine', textContent: 'They tap the link, scan the square or type the code. Friends see the rounds you show them, and nothing else.' }));
    return out;
  }
}
