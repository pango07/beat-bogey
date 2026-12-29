// "Where your tee shots go": one hole from above with a dot for every tee shot you've recorded there, and the ring most of them land in.
// Worked out on this device from the shots kept here. Nothing on it is sent anywhere. core/spread.ts, docs/HITTING.md
import { $, el, btn } from './bits.ts';
import { HoleMap } from './holemap.ts';
import { pointers } from './pointers.ts';
import { RING, played, span, spread, teeShots } from '../core/spread.ts';
import { YARD, locateOnLine, pointAlong } from '../core/geo.ts';
import { ownFairways } from '../core/scene.ts';
import { teeSpot } from '../core/tees.ts';

const SPANS = [[5, 'Last 5'], [10, 'Last 10'], [0, 'Past year']] as [number, string][];
const MISSED = { left: 'missed left', right: 'missed right', short: 'came up short', long: 'went long' };
const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, sum = (o) => (Object.values(o) as number[]).reduce((a, b) => a + b, 0);

export class Spread {
  declare course: any; declare io: any; declare map: any; declare n: any; declare pack: any; declare span: any; declare turn: any;
  /** io: { shots(), course(id), pack(course) a promise of its file, saved(id), get(course) saves it here again, dark(), on() whether shots are measured, turnOn() } */
  constructor(io) {
    this.io = io; this.span = 10; this.turn = 0; $('spreadClose').onclick = () => $('spreadBox').close(); $('spreadCard').onclick = () => this.open(); $('spreadPrev').onclick = () => this.go(-1); $('spreadNext').onclick = () => this.go(1);
    $('spreadCourse').onchange = () => this.show($('spreadCourse').value);
    new ResizeObserver(() => { if (this.map && $('spreadBox').open) { this.map.force = true; this.paint(); } }).observe($('spreadMap'));
  }
  /** Courses with a tee shot recorded that the app still knows. */
  get courses() { return played(this.io.shots()).filter((c) => { const k = this.io.course(c.course); return k && !k.gone; }); }
  /** How many tee shots are here for a course, or for one hole of it. */
  count(id, n?) { const c = played(this.io.shots()).find((x) => x.course === id); return !c ? 0 : n ? c.holes[n] || 0 : sum(c.holes); }

  /** On the My game tab. */
  card() {
    const list = this.courses, all = list.reduce((t, x) => t + sum(x.holes), 0);
    $('spreadCard').replaceChildren(el('img', { src: 'brand/ball.svg', alt: '' }), el('span', {}, el('b', { textContent: 'Where your tee shots go' }), el('small', { textContent: all ? `${s(all, 'tee shot')} on ${list.length === 1 ? this.io.course(list[0].course).name : `${list.length} courses`}. See your miss, hole by hole.` : 'Play a hole a few times and see which side you miss on.' })));
  }

  /* ---------- the page ---------- */
  /** Opens on a course and hole, or on the hole you've recorded most at the course you played last. */
  open(id?, n?) { this.span = 10; if (!$('spreadBox').open) $('spreadBox').showModal(); $('spreadBox').scrollTop = 0; return this.show(id || this.courses[0]?.course, n); }
  async show(id, n?) {
    const list = this.courses, c = id && this.io.course(id), turn = ++this.turn; this.course = c; this.pack = null; this.n = n || 0;
    const pick = $('spreadCourse'), known = !id || list.some((x) => x.course === id) ? list : [{ course: id, holes: {} }, ...list]; pick.hidden = known.length < 2; pick.replaceChildren(...known.map((x) => el('option', { value: x.course, textContent: this.io.course(x.course).name, selected: x.course === id })));
    if (!c) return this.none(); if (!this.io.saved(id)) return this.away(c);
    let P; try { P = await this.io.pack(c); } catch { if (turn === this.turn) this.away(c); return; } if (turn !== this.turn) return;
    const has = Object.entries(known.find((x) => x.course === id).holes) as [string, number][]; this.pack = P; this.n ||= +(has.sort((a, b) => b[1] - a[1] || +a[0] - +b[0])[0]?.[0] || P.holes.find((h) => !h.unset)?.n || 1);
    this.make(); this.paint();
  }
  /** The next hole that's on the map. */
  go(k) { if (!this.pack) return; const N = this.pack.holes.length; for (let i = 0, n = this.n; i < N; i++) { n = ((n - 1 + k + N) % N) + 1; if (!this.pack.holes[n - 1].unset) { this.n = n; break; } } this.map.v.user = null; this.map.force = true; this.paint(); }
  make() {
    const first = !this.map; this.map = new HoleMap($('spreadMap')); this.map.setPack(this.pack); if (!first) return; const v = () => this.map.v, again = () => this.paint(); // the picture zooms and swipes like the other maps
    pointers($('spreadMap'), { zoomAt: (a, b, c) => v().zoomAt(a, b, c), pan: (a, b) => v().pan(a, b), get user() { return v().user; } }, { view: again, swipe: (k) => this.go(k), tap() {}, down: () => null, drag() {}, drop() {} });
  }
  head(title, sub, bare) { $('spreadTitle').textContent = title; $('spreadSub').textContent = sub; $('spreadMap').hidden = $('spreadPrev').hidden = $('spreadNext').hidden = bare; }
  none() {
    this.head('Your tee shots', '', true); const on = this.io.on();
    $('spreadBody').replaceChildren(el('div', { className: 'none' }, el('img', { src: 'brand/ball.svg', alt: '' }), el('p', { className: 'lead', textContent: on ? 'Record your tee shots, and every hole you play again gets a picture of where they go.' : 'Measuring shots is switched off.' }), on && el('p', { textContent: 'Tap Record shot when you get to your ball. It all stays on this device.' })), ...(on ? [] : [btn('Measure my shots', () => { this.io.turnOn(); this.none(); }, 'bb-btn bb-btn-primary wide')]));
  }
  /** Its shots are here and its map isn't. */
  away(c) {
    this.head(c.name, 'Your tee shots', true); const b = btn('Get the course', async () => { b.disabled = true; b.textContent = 'Getting it'; await this.io.get(c); if (this.course !== c) return; if (this.io.saved(c.id)) this.show(c.id, this.n); else { b.disabled = false; b.textContent = 'Try again'; } }, 'bb-btn bb-btn-primary wide');
    $('spreadBody').replaceChildren(el('p', { className: 'lead', textContent: 'The map of this course isn’t on this device. Get it to see your tee shots on it.' }), b);
  }
  paint() {
    if (!this.pack) return; const h = this.pack.holes[this.n - 1], all = teeShots(this.io.shots(), this.pack, this.n), now = Date.now(), list = span(all, this.span, now), S = spread(list, h), three = h.par === 3, fair = ownFairways(h, this.pack.features.fairways).length > 0;
    const spot = three ? 'on the green' : fair ? 'in the fairway' : 'near the middle', side = S.miss && S.missed > S.hit ? S.miss : '', off = (q) => (side ? q.miss === side : q.miss !== 'hit'), some = list.some(off);
    this.head(`Hole ${h.n}`, `${this.course.name}, your tee shots`, false);
    this.map.draw({ solo: true, plain: true, hole: h, me: teeSpot(h), live: false, onHole: false, hazards: [], pin: h.green.center, dark: this.io.dark(), near: this.near(h, list), extra: list.map((q) => q.p), spread: { list: list.map((q) => ({ p: q.p, off: off(q) })), ring: S.ring } });
    const seg = all.length > 5 && el('div', { className: 'seg' }, ...SPANS.map(([k, t]) => { const b = btn(t, () => { this.span = k; this.paint(); }); b.setAttribute('aria-pressed', k === this.span); return b; }));
    if (!list.length) { $('spreadBody').replaceChildren(...[seg, el('p', { className: 'say', textContent: all.length ? 'None in the past year' : 'No tee shots here yet' }), el('p', { textContent: all.length ? 'Your older ones are under Last 5 and Last 10.' : 'Next time you play it, tap Record shot when you get to your ball.' })].filter(Boolean)); return; }
    const line = side ? (S.n === 1 ? `One tee shot. It ${MISSED[side]}` : `${S.missed} of ${S.n} ${MISSED[side]}`) : S.n === 1 ? `One tee shot, ${spot}` : `${S.hit === S.n ? (S.n === 2 ? 'Both' : `All ${S.n}`) : `${S.hit} of ${S.n}`} ${spot}`;
    const note = [some && `Orange ${side ? MISSED[side] : `isn’t ${spot}`}.`, S.ring ? `The ring holds ${S.ring.inside} of your ${S.n}.` : `${s(S.n, 'tee shot')} can’t show a pattern yet. At ${RING} you get a ring round where most of them go.`, !three && !fair && 'The map has no fairway for this hole, so it goes by the middle.'].filter(Boolean).join(' ');
    const big = (v, t) => el('div', {}, el('b', { className: 'num', textContent: v ?? '–' }), el('small', { textContent: t }));
    $('spreadBody').replaceChildren(...[seg, el('p', { className: 'say', textContent: line }), el('p', { className: 'fine', textContent: note }), el('div', { className: 'two' }, big(S.usual, S.usual === null ? 'no yards, because the app didn’t see you on the tee' : S.n < RING ? `yards, ${S.n === 1 ? 'that one' : 'your usual'} so far` : 'yards, your usual tee shot here'), S.n > 1 && big(S.wide, 'yards from far left to far right')), this.how()].filter(Boolean));
  }
  /** The stretch to show: from a little short of the shortest ball to the green, or 110 yards past the longest one. With no balls it's the whole hole. */
  near(h, list) {
    if (!list.length) return null; const at = list.map((q) => locateOnLine(q.p, h.line).along), from = Math.max(0, Math.min(...at) - 20 * YARD), to = Math.min(h.length, Math.max(...at) + 110 * YARD);
    return [pointAlong(h.line, from), ...(to > h.length - 40 * YARD ? h.green.poly : []), pointAlong(h.line, to > h.length - 40 * YARD ? h.length : to)];
  }
  how() {
    return el('details', { className: 'fine' }, el('summary', { textContent: 'How it’s worked out' }), ...['Each dot is where you tapped Record shot after your tee shot. GPS can be off by about 5 yards.', 'The ring is centered on your dots and sized so it should hold about two in three.', 'Left out: spots the app filled in, shots you took out, and anything too long to be one shot.', 'It comes from your last 150 rounds on this device. It stays here, and goes when you delete a round or log out.'].map((t) => el('p', { textContent: t })));
  }
}
