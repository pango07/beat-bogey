// The end of a round: how was the app, and would they rather have it as an iPhone app. Two taps at most, and Done skips it. The answer is on
// the phone first and goes out when there's a signal. gg.rate: { id, stars, want, shown, dirty }. The random number is only for this, so one
// phone counts once. No account, no course, no score.
import { el, btn } from './bits.ts';
import { check, ID, TIMES } from '../core/ratings.ts';

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.7l-6.1 3.4 1.2-6.9-5-4.8 6.9-.9z"/></svg>';
export class Ratings {
  declare busy: any; declare d: any; declare io: any; declare timer: any;
  /** io: { store, newId(), api(path, body), on(), iphone(), changed() }. iphone: whether the second question makes sense on this device. */
  constructor(io) {
    this.io = io; this.d = { id: '', shown: 0, ...io.store.get('rate', {}) };
    addEventListener('online', () => this.send()); document.addEventListener('visibilitychange', () => this.send());
  }
  keep() { this.io.store.set('rate', this.d); }
  get open() { return !this.d.stars || (!this.d.want && this.io.iphone()); }
  /** For the end of a round, or null when they've answered or let it go by often enough. */
  card() {
    if (!this.io.on() || !this.open || this.d.shown >= TIMES) return null; this.d.shown++; this.keep();
    const first = !this.d.stars, thanks = el('p', { className: 'lead', role: 'status' }), stars = [1, 2, 3, 4, 5].map((n) => { const b = btn('', () => { this.pick('stars', n); paint(); }); b.innerHTML = STAR; b.setAttribute('aria-label', n === 1 ? '1 star' : `${n} stars`); return b; });
    const picks = [['app', 'iPhone app'], ['same', 'Keep it as it is']].map(([k, name]) => { const b = btn(name, () => { this.pick('want', k); paint(); }, 'bb-btn'); b.dataset.k = k; return b; });
    const next = el('div', { className: 'next' }, el('h3', { textContent: 'Would you rather have this as an iPhone app, or keep it as it is?' }), el('div', { className: 'picks' }, ...picks));
    const paint = () => {
      const d = this.d; stars.forEach((b, i) => { b.classList.toggle('on', i < (d.stars || 0)); b.setAttribute('aria-pressed', d.stars === i + 1); }); for (const b of picks) b.setAttribute('aria-pressed', d.want === b.dataset.k);
      next.hidden = !d.stars || !this.io.iphone(); thanks.textContent = this.open ? '' : 'Thanks. That helps us make it better.';
    };
    paint(); return el('section', { className: 'rate' }, first && el('div', {}, el('h3', { textContent: 'How was the app today?' }), el('div', { className: 'stars' }, ...stars), el('div', { className: 'ends' }, el('span', { textContent: 'Not good' }), el('span', { textContent: 'Great' }))), next, thanks);
  }
  pick(what, v) { this.d.id ||= this.io.newId(); this.d[what] = v; this.d.dirty = (this.d.dirty || 0) + 1; this.keep(); clearTimeout(this.timer); this.timer = setTimeout(() => this.send(), 5000); this.io.changed(); } // long enough for both answers to go in one call
  /** Both answers go each time, so a call that got lost, or went twice, does no harm. */
  async send() {
    if (!this.d.dirty || this.busy || !this.io.on()) return; this.busy = true; clearTimeout(this.timer); const was = this.d.dirty, { id, stars, want } = this.d;
    try { await this.io.api('/rate', { id, stars, want: want || null }); if (this.d.dirty === was) this.d.dirty = 0; this.keep(); } catch { /* it goes the next time there's a signal */ } finally { this.busy = false; }
    if (this.d.dirty > was) this.send();
  }
  /** For the iPhone's home screen app, which starts with nothing: the same number, so it's still one phone, and it isn't asked again. */
  bag() { const { id, stars, want, shown, dirty } = this.d; return shown ? { id, stars, want, shown, dirty } : undefined; }
  adopt(d) {
    if (!d || this.d.id || !(d.shown > 0)) return; const r = check(d); if (d.id && (!ID.test(d.id) || !r)) return;
    this.d = { ...this.d, ...(r && { id: r.id, stars: r.stars, ...(r.want && { want: r.want }), dirty: d.dirty ? 1 : 0 }), shown: Math.max(this.d.shown, Math.min(TIMES, Math.round(d.shown))) }; this.keep();
  }
}

/* ---------- the owner's page ---------- */
/** What everybody answered, for the growth page. */
export function rated(r) {
  if (!r) return ''; const n = (v) => v.toLocaleString('en-US'), all = r.stars.reduce((a, b) => a + b, 0), both = r.app + r.same, pct = (v, of) => (of ? Math.round(v / of * 100) : 0);
  const line = (label, v, of) => { const b = el('div', { className: 'tally' }, el('span', { textContent: label }), el('i'), el('b', { textContent: n(v) })); b.style.setProperty('--w', of ? v / of : 0); return b; };
  if (!all) return el('section', { id: 'rated' }, el('h3', { textContent: 'What players say' }), el('p', { className: 'fine', textContent: 'Nobody has answered yet. The app asks at the end of a round.' }));
  return el('section', { id: 'rated' }, el('h3', { textContent: 'What players say' }), el('div', { className: 'big' }, el('b', { textContent: (r.stars.reduce((a, v, i) => a + v * (i + 1), 0) / all).toFixed(1) }), el('span', { textContent: `of 5 stars, from ${n(all)} ${all === 1 ? 'player' : 'players'}` })),
    ...[5, 4, 3, 2, 1].map((s) => line(s === 1 ? '1 star' : `${s} stars`, r.stars[s - 1], all)),
    el('h3', { textContent: 'iPhone app, or keep it as it is?' }), both ? el('p', { className: 'lead', textContent: `${pct(r.app, both)}% of the ${n(both)} who answered would rather have an iPhone app.` }) : el('p', { className: 'fine', textContent: 'Nobody has answered this one yet.' }), both > 0 && line('iPhone app', r.app, both), both > 0 && line('Keep it', r.same, both));
}
