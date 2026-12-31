// The Rounds tab: the handicap estimate, every round, one round's card, and the screen at the end of a round.
import { $, el, btn, over, dayName, scoreMark } from './bits.ts';
import { tally } from '../core/rounds.ts';
import { match, tell, mark } from '../core/bogey.ts';
import { half, NINES, part, span } from '../core/setup.ts';
import { due, shown } from '../core/nudge.ts';
import { count, used } from './count.ts';
import { handicap, show, teeOk, counted, NEEDS, METHOD } from '../core/handicap.ts';

const strokes = (r) => Object.values(r.scores).reduce((a, b) => a + b, 0);
const cap = (t) => t && t[0].toUpperCase() + t.slice(1);
const own = METHOD === 'own', BLOWUP = 'A blow-up hole counts as double bogey plus the strokes you’d get there, or 5 over par while you have no estimate yet.';
const HOW = {
  own: ['Each full round counts as your strokes over the course rating, the number printed on the scorecard for your tees. Open a round to type it in. Until you do, it goes by par, which is rougher.', 'Then it averages the better half of your last 20 rounds. Two nine-hole rounds make one.', BLOWUP, 'This is our own math, kept simple on purpose. It won’t match an official number.'],
  usual: ['Each full round is measured against the course’s rating and slope, the two numbers printed on the scorecard for your tees. Open a round to type them in. Until you do, it goes by par, which is rougher.', 'Then it averages your best few of the last 20 rounds: 1 of your first 3, up to 8 of 20. Two nine-hole rounds make one.', BLOWUP, 'It leaves out the weather adjustment and the limits official systems put on sudden jumps.'],
};
export const ASK = own ? 'Course rating, for your handicap estimate' : 'Rating and slope, for your handicap estimate', LEFT = 'This course isn’t in Beat Bogey right now. Your scores are still here.';

export class Rounds {
  declare io: any; declare now: any;
  /** io: { rounds(), change(round), remove(round), course(id, round), gone(id), today(), tee(id), setTee(id, tee), account, resume(round), rate() asks how the app was, nudge { get(), set() } keeps how often a free account was offered, closed(round), extend(round) plays the other nine too, recap(round, course) where its strokes went, hits(round) how far you hit it that day, hitCard() paints the way to all of it } */
  constructor(io) { this.io = io; $('roundBox').addEventListener('close', () => { this.now = null; }); $('hcpClose').onclick = () => $('hcpBox').close(); $('hcp').onclick = () => { this.paintHcp(); $('hcpBox').showModal(); }; }
  get estimate() { return handicap(this.io.rounds(), (r) => this.io.course(r.course, r)?.pars || null); }

  paint() {
    this.io.hitCard();
    const h = this.estimate, list = [...this.io.rounds()].sort((a, b) => b.at - a.at), a = this.io.account;
    $('hcp').replaceChildren(el('span', { className: 'num', textContent: show(h.value) }), el('span', {}, el('b', { textContent: 'Handicap estimate' }), el('small', { textContent: h.value === null ? `Shows up after ${h.need === NEEDS ? `${NEEDS} full rounds` : h.need === 1 ? '1 more round' : `${h.need} more rounds`}.` : `Unofficial. ${this.how(h)}${h.rough ? ' Add course ratings to sharpen it.' : ''}` })));
    $('roundsNote').textContent = a.me ? a.state() : list.length ? 'Only on this device. Create an account to keep them safe.' : '';
    $('roundsList').replaceChildren(...(list.length ? list.map((r) => {
      const c = this.io.course(r.course, r), t = c ? tally(r.scores, c.pars) : null, live = this.live(r), res = h.results[r.id];
      return el('li', {}, el('button', { onclick: () => { if (!live) used('round_recap'); this.open(r); } }, el('b', { textContent: c?.name || this.io.gone(r.course)?.name || 'A course that left the library' }), el('small', { textContent: `${dayName(r)}. ${live && t ? `Through ${t.thru}. ` : t && part(r, c.pars.length) ? `${cap(part(r, c.pars.length))}. ` : ''}${t ? tell({ ...match(r.scores, c.pars), over: !live }) : ''}${res && h.used.has(r.id) ? '. Counts' : r.skip ? '. Not in your handicap' : ''}` }), this.io.friends().withWhom(r) && el('small', { textContent: this.io.friends().withWhom(r) }), el('span', { className: 'end num' }, String(t?.total ?? strokes(r)), t && el('small', { textContent: over(t.over) }))));
    }) : [el('p', { className: 'lead', textContent: 'No rounds yet. Your scores show up here as you play.' })]));
  }
  how(h) { return `Your best ${h.best} of the last ${h.of}.`; }
  live(r) { return !r.done && r.day === this.io.today(); }

  /* ---------- the estimate ---------- */
  paintHcp() {
    const h = this.estimate, T = h.trend, out = [el('p', { className: 'num', style: 'font-size:92px;line-height:.9', textContent: show(h.value) })];
    if (h.value === null) out.push(el('p', { className: 'lead', textContent: `It needs ${NEEDS} rounds, and you have ${NEEDS - h.need}.${h.half ? ' One nine is waiting for another to pair with.' : ''}` })); else out.push(el('p', { className: 'lead', textContent: this.how(h) }));
    if (T.length > 1) out.push(this.trend(T.slice(-20)));
    out.push(el('p', { className: 'fine', textContent: 'This is Beat Bogey’s own estimate, for you and your friends. It isn’t an official handicap, and a club or a tournament won’t take it. For an official one, join through your golf association.' }));
    out.push(el('details', { className: 'fine' }, el('summary', { textContent: 'How it’s worked out' }), ...HOW[METHOD].map((t) => el('p', { textContent: t }))));
    $('hcpBody').replaceChildren(...out);
  }
  trend(T) {
    const lo = Math.min(...T.map((t) => t.value)), hi = Math.max(...T.map((t) => t.value)), W = 400, H = 60, x = (i) => 8 + (i / (T.length - 1)) * (W - 60), y = (v) => 18 + (hi === lo ? H / 2 : ((hi - v) / (hi - lo)) * H), last = T.at(-1), s = document.createElement('div');
    s.innerHTML = `<svg class="trend" viewBox="0 0 ${W} 96" role="img" aria-label="From ${show(T[0].value)} to ${show(last.value)} over ${T.length} rounds"><path d="M${T.map((t, i) => `${x(i).toFixed(1)} ${y(t.value).toFixed(1)}`).join('L')}"/><circle cx="${x(T.length - 1)}" cy="${y(last.value)}" r="7"/><text x="${x(T.length - 1) + 14}" y="${y(last.value) + 5}">${show(last.value)}</text></svg>`; return s.firstChild;
  }

  /* ---------- one round ---------- */
  card(r, c?) { const box = el('div', { className: 'card' }), n = c?.pars.length || this.io.gone(r.course)?.holes || Math.max(0, ...Object.keys(r.scores).map(Number)), [a, b] = c ? span(r, n, r.scores) : [1, n]; for (let i = a - 1; i < b; i++) { const v = r.scores[i + 1]; box.append(el('div', {}, el('small', { textContent: i + 1 }), scoreMark(v, c ? mark(v, c.pars[i]) : ''))); } return box; }
  /** The course rating, typed from the card, and the slope if METHOD uses it. Kept for the course, so it's only asked once. */
  tee(r, c, after) {
    const hint = own ? 'It’s printed on the scorecard, for the tees you play.' : 'Both are printed on the scorecard, for the tees you play.', t = r?.tee || this.io.tee(c.id) || {}, box = el('div', { className: 'tee' }), make = (label, key, step, min, max) => el('label', {}, label, el('input', { type: 'number', inputMode: 'decimal', step, min, max, value: t[key] ?? '', oninput: read })), note = el('p', { className: 'fine', role: 'status', style: 'grid-column:1/-1', textContent: hint });
    function read() { const [a, b] = [...box.querySelectorAll('input')].map((i) => (i.value === '' ? null : +i.value)), v = { rating: a, ...((own ? t.slope : b) && { slope: own ? t.slope : b }) }; if (a === null && !b) after(null); else if (teeOk(v) && (own || b)) { note.textContent = 'Saved for this course.'; after(v); } else note.textContent = own ? 'Rating is usually between 60 and 78.' : a !== null && b !== null ? 'Rating is usually between 60 and 78, and slope between 55 and 155.' : hint; }
    box.append(make(own ? 'Course rating' : 'Rating', 'rating', 0.1, 20, 85), ...(own ? [] : [make('Slope', 'slope', 1, 55, 155)]), note); return box;
  }
  setTee(r, c, v) { this.io.setTee(c.id, v); if (r) { if (v) r.tee = v; else delete r.tee; this.io.change(r); } }
  /** shots: opens it at the shots of that day, to say which clubs they were. */
  open(r, shots?) {
    const c = this.io.course(r.course, r), box = $('roundBox'), shut = btn('Done', () => box.close(), 'bb-btn wide'); let sure = false;
    const drop = btn('Delete round', () => { if (!sure) { sure = true; drop.textContent = 'Tap again to delete it for good'; drop.classList.add('bb-btn-danger'); return; } box.close(); this.io.remove(r); this.paint(); }, 'bb-btn wide');
    this.now = r;
    if (!c) $('roundBody').replaceChildren(el('h2', { className: 'bb-h2', textContent: this.io.gone(r.course)?.name || 'A course that left the library' }), el('p', { className: 'lead', textContent: `${dayName(r)}. ${strokes(r)}${Object.keys(r.scores).length < this.io.gone(r.course)?.holes ? ` through ${Object.keys(r.scores).length}` : ''}` }), this.card(r), el('p', { className: 'fine', textContent: LEFT }), drop, shut);
    else {
      const t = tally(r.scores, c.pars), live = this.live(r), h = this.estimate, res = h.results[r.id];
      $('roundBody').replaceChildren(...[el('h2', { className: 'bb-h2', textContent: c.name }), el('p', { className: 'lead', textContent: `${dayName(r)}. ${t.total}, ${over(t.over)}${part(r, c.pars.length) ? `, ${part(r, c.pars.length)}` : ''}` }), el('p', { textContent: tell({ ...match(r.scores, c.pars), over: !live }), style: 'margin-bottom:14px' }), this.card(r, c), this.now && this.io.friends().report(r), !live && this.io.recap(r, c), this.io.hits(r, shots),
        el('h3', { textContent: 'For your handicap estimate' }), el('p', { className: 'fine', textContent: r.skip ? 'You left this round out of your estimate.' : res ? `This round came out at ${res.diff.toFixed(1)}${res.ids.length > 1 ? ', paired with another nine' : ''}.${h.used.has(r.id) ? ' It’s one of the ones that count right now.' : ''}` : counted(r.scores, c.pars.length) ? 'This nine is waiting for another to pair with.' : 'It needs a full nine or eighteen to count.' }), !r.skip && this.tee(r, c, (v) => { this.setTee(r, c, v); this.paint(); }), btn(r.skip ? 'Count it for my handicap' : 'Leave it out of my handicap', () => { if (r.skip) delete r.skip; else r.skip = true; this.io.change(r); this.open(r); this.paint(); }, 'bb-btn wide'), c.gone && el('p', { className: 'fine', textContent: LEFT }),
        live && !c.gone && btn('Keep playing', () => { box.close(); this.io.resume(r); }, 'bb-btn bb-btn-primary wide'), live && btn('Finish round', () => { this.finish(r); }, 'bb-btn wide'), drop, shut].filter(Boolean));
    }
    if (!box.open) { box.showModal(); box.scrollTop = 0; } if (shots) box.querySelector('.today')?.scrollIntoView(); this.io.friends().catchUp(true);
  }
  /** A free account, offered and easy to turn down: core/nudge.ts says how often. */
  keepIt(all, up) {
    this.io.nudge.set(shown(this.io.nudge.get(), all)); const card = el('section', { className: 'keep' }, el('h3', { textContent: 'Want to keep this round safe?' }), el('p', { textContent: 'It’s only on this phone right now. A free account backs it up. You never need one to play.' }),
      el('div', { className: 'row' }, btn('Make a free account', up, 'bb-btn'), btn('No thanks', () => { this.io.nudge.set({ ...this.io.nudge.get(), no: true }); card.replaceChildren(el('p', { role: 'status', textContent: 'No problem. We won’t ask again. It’s under You if you ever want it.' })); }, 'bb-btn-quiet bb-btn')));
    return card;
  }
  /** Closes a round and shows how it went. */
  finish(r) {
    const c = this.io.course(r.course, r), before = handicap(this.io.rounds().filter((q) => q !== r), (r) => this.io.course(r.course, r)?.pars || null).value; r.done = true; this.io.closed(r); this.io.change(r); this.io.friends().finished(r); this.now = r;
    const t = tally(r.scores, c.pars); count('round_finished', { holes: c.pars.length, played: t.thru });
    const m = { ...match(r.scores, c.pars), over: true }, marks = Object.entries(r.scores).map(([h, v]) => mark(v, c.pars[+h - 1])), n = (k) => marks.filter((x) => x === k).length, plural = (k, one, many) => k > 0 && el('span', { textContent: `${k} ${k === 1 ? one : many}` }), box = $('roundBox'), a = this.io.account;
    const line = el('p', { className: 'lead' }), say = () => { const now = this.estimate.value; line.textContent = r.skip ? 'Left out of your handicap estimate.' : now === null ? '' : before === null || before === now ? `Handicap estimate: ${show(now)}` : `Handicap estimate: ${show(now)}, was ${show(before)}`; }; say();
    $('roundBody').replaceChildren(el('div', { className: 'done' }, el('img', { src: 'brand/ball.svg', alt: '' }), el('h2', { className: 'bb-title', tabIndex: -1, autofocus: true, textContent: tell(m) }), el('p', { className: 'num', textContent: t.total }), el('p', { className: 'lead', textContent: `${over(t.over)} at ${c.name}${part(r, c.pars.length) ? `, ${part(r, c.pars.length)}` : ''}` }),
      el('div', { className: 'medals' }, plural(n('eagle'), 'eagle', 'eagles'), plural(n('birdie'), 'birdie', 'birdies'), plural(n('par'), 'par', 'pars'), plural(n('bogey'), 'bogey', 'bogeys')), line), this.io.rate() || '', this.card(r, c), this.io.recap(r, c) || '', this.io.hits(r) || '');
    { const nine = half(r, c.pars.length, r.scores); if (nine && counted(r.scores, c.pars.length) && r.day === this.io.today() && !c.gone) $('roundBody').append(btn(`Play the ${NINES[3 - nine]} too`, () => { box.close(); this.io.extend(r); }, 'bb-btn wide')); }
    if (!r.skip && counted(r.scores, c.pars.length) && !teeOk(r.tee)) $('roundBody').append(el('h3', { textContent: 'Sharpen your handicap estimate' }), this.tee(r, c, (v) => { this.setTee(r, c, v); say(); }));
    { const with_ = this.io.friends().report(r, true); if (with_) $('roundBody').querySelector('.done').after(with_); }
    const all = this.io.rounds().filter((q) => q.done).length; if (!a.me && a.on !== false && due(this.io.nudge.get(), all)) $('roundBody').append(this.keepIt(all, () => { box.close(); a.open('up'); }));
    $('roundBody').append(btn('Done', () => box.close(), 'bb-btn bb-btn-primary wide'));
    if (!box.open) { box.showModal(); box.scrollTop = 0; } this.paint();
  }
}
