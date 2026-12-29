// Picking the tees you play. The first time you pick a color at a course, the app asks for one number from the scorecard, that color's total,
// and works out which tee box it is on each hole. core/tees.ts has the sums. What you typed stays on this device.
import { $, el, btn } from './bits.ts';
import { ALL, MORE, TEES, doubt, mapped, place, reach, teesOk } from '../core/tees.ts';

export const PAINT = { Black: '#17191a', Blue: '#1667c7', White: '#fff', Red: '#d3202c', Gold: '#e3a917', Green: '#1c8f4b' };
const yd = (n) => n.toLocaleString('en-US'), dot = (c) => { const i = el('i', { className: 'peg' }); i.style.background = PAINT[c]; return i; };
let colors = null; // the map's own, for a few hundred courses

export class TeePicker {
  declare all: any; declare io: any; declare map: any; declare more: any; declare store: any;
  /** io: { id(), holes(), n() of the course on screen, rating(id), setRating(id, rating), changed(old) the tee moved from there, say(t), shut() } */
  constructor(store, io) { this.store = store; this.io = io; this.all = store.get('teebox', {}); $('teesClose').onclick = () => $('teesBox').close(); $('teesBox').addEventListener('close', () => io.shut()); }
  /** The map's colors, read once. It's one of the app's own files, so it's there with no signal. A round never waits long for it. */
  ready() { colors ||= fetch('tees.json').then((r) => r.json()).then((d) => d.courses).catch(() => { colors = null; return {}; }); return Promise.race([colors, new Promise((ok) => { setTimeout(ok, 1500, {}); })]); }
  /** A course opens. map: what ready() gave. */
  start(id, holes, map) { this.map = mapped(map?.[id], holes); this.lay(holes); }
  keep() { this.store.set('teebox', this.all); }
  /** What came along from the browser. Picks made here stay. */
  adopt(d) { for (const [id, t] of Object.entries(d || {})) if (!this.all[id]) this.all[id] = teesOk(t); this.keep(); }
  mine(id = this.io.id()) { return this.all[id] || { set: {} }; }
  use(id?) { return this.mine(id).use || ''; }
  /** Where a color's tees are on every hole, or null when nobody has said yet. */
  spots(c, holes = this.io.holes()) { return place(holes, this.mine().set[c], this.map[c]); }
  lay(holes) { const c = this.use(), P = c && this.spots(c, holes); holes.forEach((h, i) => { if (P) h.from = { ...P[i], paint: PAINT[c] }; else delete h.from; }); }
  /** The same for a course that isn't on screen. Returns the color, or ''. */
  dress(id, holes, map) { const c = this.use(id), P = c && place(holes, this.mine(id).set[c], mapped(map?.[id], holes)[c]); holes.forEach((h, i) => { if (P) h.from = { ...P[i], paint: PAINT[c] }; else delete h.from; }); return P ? c : ''; }
  /** The color that's being measured from on the course on screen, or ''. */
  get on() { return (this.io.holes()?.[0].from && this.use()) || ''; }
  get name() { return this.on ? `the ${this.on} tee` : this.io.plain?.() ? 'the tee' : 'the back tee'; }

  dot() { return dot(this.on); }

  /** Play a color, or '' for the back tees. The course rating belongs to the tees, so each color keeps its own. */
  pick(c) {
    const id = this.io.id(), t = (this.all[id] ||= { set: {} }), was = t.use || '';
    if (was !== c) { const now = this.io.rating(id); if (c) t.set[c] ||= {}; if (was) { if (now) t.set[was].rating = now; else delete t.set[was].rating; } if (was || t.set[c]?.rating) this.io.setRating(id, t.set[c]?.rating || null); if (c) t.use = c; else delete t.use; }
    this.moved();
  }
  moved() { const h = this.io.holes(), n = this.io.n(), old = h[n - 1].from?.p || h[n - 1].line[0]; this.keep(); this.lay(h); this.io.changed(old); }
  /** A number from the card: the color's total, or one hole's. */
  card(c, yards) { const t = (this.all[this.io.id()] ||= { set: {} }), s = (t.set[c] ||= {}); s.yards = yards; this.pick(c); }
  fix(c, n, yards) { const s = this.mine().set[c]; s.fix = { ...s.fix }; if (yards) s.fix[n] = yards; else delete s.fix[n]; if (!Object.keys(s.fix).length) delete s.fix; this.moved(); }

  /* ---------- the sheet ---------- */
  open() { this.more = false; this.choose(); const b = $('teesBox'); if (!b.open) b.showModal(); b.scrollTop = 0; }
  /** One orange button at a time: shut is what closing the sheet is called, and main makes that the orange one. */
  show(title, shut, main, ...kids) { $('teesClose').textContent = shut; $('teesClose').className = `bb-btn wide ${main ? 'bb-btn-primary' : 'bb-btn-quiet'}`; $('teesTitle').textContent = title; $('teesBody').replaceChildren(...kids.filter(Boolean)); $('teesBox').scrollTop = 0; $('teesTitle').focus({ preventScroll: true }); }
  choose() {
    const now = this.on, known = (c) => { const P = this.spots(c); return P && (this.mine().set[c]?.yards || P.reduce((a, q) => a + q.yards, 0)); };
    const more = this.more || MORE.some((c) => c === now || known(c)), list = more ? ALL : TEES;
    const one = (c) => { const y = known(c), b = el('button', { type: 'button', onclick: () => this.tap(c, !!y) }, dot(c), el('span', {}, el('b', { textContent: c }), y && el('small', { textContent: `${this.mine().set[c]?.yards ? '' : 'About '}${yd(y)} yards` }))); b.setAttribute('aria-pressed', c === now); return b; };
    this.show('Which tees are you playing?', 'Close', false, !now && el('p', { textContent: 'Pick a color that’s on your scorecard.' }), el('div', { className: 'pegs' }, ...list.map(one)),
      !more && btn('More colors', () => { this.more = true; this.choose(); }, 'bb-btn wide'), now && btn(`Check the ${now} yardages`, () => this.check(now), 'bb-btn wide'), now && btn('Use the back tees', () => { this.pick(''); $('teesBox').close(); this.io.say('Measuring from the back tees.'); }, 'bb-btn-quiet bb-btn wide'));
  }
  tap(c, known) {
    if (!known) return this.ask(c); const first = !this.mine().set[c]; this.pick(c); if (first) return this.check(c, true);
    $('teesBox').close(); this.io.say(`Measuring from the ${c} tees.`);
  }
  ask(c) {
    const H = this.io.holes(), nine = H.length === 9; let sure = 0;
    const input = el('input', { className: 'bb-input', type: 'text', inputMode: 'numeric', autocomplete: 'off', enterKeyHint: 'done', maxLength: 6, value: this.mine().set[c]?.yards || '', ariaLabel: `Total yards for the ${c} tees` }), note = el('p', { className: 'bad', role: 'alert' }), go = el('button', { className: 'bb-btn bb-btn-primary wide', textContent: `Play the ${c} tees` });
    const form = el('form', { noValidate: true, onsubmit: (e) => {
      e.preventDefault(); const y = +input.value.replace(/\D/g, ''); if (!y) { note.textContent = 'Type the total from the scorecard.'; input.focus(); return; }
      const d = doubt(H, y), R = reach(H); if (d && sure !== y) {
        if (d === 'long' || d === 'short') { sure = y; go.textContent = 'It’s right, use it'; }
        note.textContent = { nine: 'That looks like nine holes. Type the total for all 18.', double: 'That looks like 18 holes. This course has nine here, so type the total for nine.', long: `That’s longer than we have it. The longest tees on our map add up to about ${yd(R.long)}. Is it the right row?`, short: `That’s shorter than we have it. The shortest tees on our map add up to about ${yd(R.short)}. Is it the right row?` }[d]; return;
      }
      this.card(c, y); this.check(c, true);
    } }, input, note, go); input.oninput = () => { if (sure) { sure = 0; go.textContent = `Play the ${c} tees`; } note.textContent = ''; };
    this.show(`${c} tees`, 'Not now', false, el('p', { className: 'lead' }, dot(c), `What’s the ${c} total on the scorecard?`), el('p', { className: 'fine', textContent: `Find the ${c} row and look at the end of it, under ${nine ? '“Total” or “Out”' : '“Total”'}. That one number tells us which tee box is yours on every hole.` }), form, btn('Pick another color', () => this.choose(), 'bb-btn-quiet bb-btn wide')); input.focus();
  }
  /** Every hole's yardage, to hold against the card. Tap one to put it right. */
  check(c, done?) {
    const P = this.spots(c), s = this.mine().set[c] || {}, soft = P.filter((q) => q.about).length, typed = s.yards;
    const grid = el('div', { className: 'marks' }, ...P.map((q) => { const b = el('button', { type: 'button', onclick: () => this.one(c, q) }, el('small', { textContent: q.n }), el('b', { textContent: `${q.about ? '~' : ''}${q.yards}` })); b.setAttribute('aria-label', `Hole ${q.n}, ${q.about ? 'about ' : ''}${q.yards} yards${s.fix?.[q.n] ? ', from your card' : ''}. Change it`); if (s.fix?.[q.n]) b.className = 'typed'; return b; }));
    this.show(done ? `You’re on the ${c} tees` : `${c} tees`, 'Done', true, el('p', { textContent: typed ? 'Hold these against your card. Tap one to fix it.' : `The map already has the ${c} tees here, so there’s nothing to type. Tap one if your card says something else.` }), grid,
      soft > 0 && el('p', { className: 'fine', textContent: `~ means we’re less sure: that tee isn’t on the map, or two are close together. ${soft === P.length ? 'That’s every hole here.' : ''}` }), el('p', { className: 'fine', textContent: 'Out on the course, yardages always come from where you’re standing.' }), btn(typed ? 'Change the total' : 'Type the total instead', () => this.ask(c), 'bb-btn wide'), btn('Pick another color', () => this.choose(), 'bb-btn-quiet bb-btn wide'));
  }
  one(c, q) {
    const fixed = this.mine().set[c]?.fix?.[q.n], input = el('input', { className: 'bb-input', type: 'text', inputMode: 'numeric', autocomplete: 'off', enterKeyHint: 'done', maxLength: 3, value: fixed || '', placeholder: q.yards, ariaLabel: `Yards on the card for hole ${q.n}` }), note = el('p', { className: 'bad', role: 'alert' });
    const form = el('form', { noValidate: true, onsubmit: (e) => { e.preventDefault(); const y = +input.value.replace(/\D/g, ''); if (!input.value && !fixed) return this.check(c); if (input.value && (y < 50 || y > 800)) { note.textContent = 'That doesn’t look like one hole. Type its yards, like 372.'; return; } this.fix(c, q.n, y); this.check(c); } }, input, note, el('button', { className: 'bb-btn bb-btn-primary wide', textContent: 'Save' }));
    this.show(`Hole ${q.n}, ${c} tees`, 'Close', false, el('p', { className: 'lead', textContent: `What does the card say for hole ${q.n}?` }), form, fixed && btn('Forget this one', () => { this.fix(c, q.n, 0); this.check(c); }, 'bb-btn wide'), btn('Back to all holes', () => this.check(c), 'bb-btn-quiet bb-btn wide')); input.focus();
  }
}
