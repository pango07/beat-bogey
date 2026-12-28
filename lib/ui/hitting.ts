// "How far you hit it": the page with your distances, the question which club that was, and what one round adds to both.
// All of it is worked out on this device from the shots kept here. Nothing on it is sent anywhere. docs/HITTING.md
import { $, el, btn, dayName } from './bits.ts';
import { CLUBS, label } from '../core/clubs.ts';
import { ENOUGH, GROUPS, TOUCH, guess, hits, hitting, newest, reckon, usual } from '../core/hitting.ts';

const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, SPANS = [[1, 'Last round'], [5, 'Last 5'], [0, 'All']];
const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
/** Which shots didn't count, in words. */
const leftOut = (q) => { const l = [q.left.short && `${q.left.short} that came up well short`, q.left.touch && `${s(q.left.touch, 'part swing')}`, q.left.long && `${q.left.long} too long to be one shot`, q.left.open && `${q.left.open} from holes with no tap on the green`].filter(Boolean); return l.length ? `Left out: ${and(l)}.${q.left.open > q.n ? ' Tap “Record shot” on the green too, and they count.' : ''}` : ''; };
const svg = (w, h, inside, name) => { const d = document.createElement('div'); d.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${name}">${inside}</svg>`; return d.firstChild; };

export class Hitting {
  declare done: any; declare io: any; declare open1: any; declare span: any;
  /** io: { shots(), course(id, round id), rounds(), typed(), on(), turnOn(), openRound(round), openClubs(), hit(round id, hole, i, club) } */
  constructor(io) {
    this.io = io; this.span = 0; this.open1 = ''; $('hitClose').onclick = () => $('hitBox').close(); $('hit').onclick = () => this.open();
    $('whichClose').onclick = () => $('whichBox').close(); $('whichNone').onclick = () => { $('whichBox').close(); this.done?.(null); }; $('whichBox').addEventListener('close', () => { this.done = null; });
  }
  list(shots = this.io.shots()) { return hits(shots, (id, round) => this.io.course(id, round)?.pars || null); }

  /* ---------- which club was that ---------- */
  /** Three guesses for a shot that was just measured. */
  guess(shot, picked) { const list = this.list(), typed = this.io.typed(); return guess(shot, reckon(list, typed), list, picked); }
  /** Every club, big. Yours first, when you've said which you carry. then(club name, or null to take it back). */
  ask(title, now, then) {
    const mine = reckon(this.list(), this.io.typed()), typed = Object.values(this.io.typed()).some((v) => v > 0), has = (n) => mine[n] > 0 || n === now, one = (n) => { const b = btn(label(n), () => { $('whichBox').close(); then(n); }); b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', n === now); return b; };
    const some = CLUBS.filter(has), rest = CLUBS.filter((n) => !has(n)); $('whichSub').textContent = title; $('whichList').replaceChildren(el('div', { className: 'which' }, ...some.map(one)), ...(rest.length ? [el('details', {}, el('summary', { textContent: typed ? 'Clubs you haven’t added' : 'More clubs' }), el('div', { className: 'which' }, ...rest.map(one)))] : []));
    $('whichNone').hidden = !now; $('whichBox').showModal(); $('whichBox').scrollTop = 0; this.done = then;
  }

  /* ---------- on the Rounds tab, and in one round ---------- */
  card() {
    const S = hitting(this.list(), this.io.typed()), d = S.drives, best = S.clubs.filter((c) => c.n >= ENOUGH && /iron/.test(c.name)).sort((a, b) => +(b.name === '7 iron') - +(a.name === '7 iron') || b.n - a.n)[0];
    $('hit').replaceChildren(el('span', { className: 'num', textContent: d.n ? d.yards : '–' }), el('span', {}, el('b', { textContent: 'How far you hit it' }), el('small', { textContent: d.n ? `${d.n >= ENOUGH ? 'Your usual drive' : `Your drives so far, ${d.n}`}.${best ? ` ${best.name}: ${best.yards}.` : ''}` : S.clubs.length ? 'See your irons and wedges.' : 'Your drives and irons, measured as you play.' })));
  }
  /** One round's shots, hole by hole, each a button to say its club. Only on the device that was there. */
  round(r, open) {
    const mine = this.io.shots().filter((x) => x.round === r.id), box = el('section', { className: 'today' }); if (!mine.some((x) => Object.values(x.holes).some((L) => L.s.length > 1))) return null; let shown = !!open;
    const paint = () => {
      const list = this.list(mine), S = hitting(list, this.io.typed(), this.list()), d = S.drives, bare = list.filter((h) => !h.club && !h.about && !h.skip).length, iron = S.clubs.filter((c) => c.n).map((c) => `${label(c.name)} ${c.yards}`), by = {}; for (const h of list) (by[h.hole] ||= []).push(h);
      const more = el('details', { open: shown }, el('summary', { textContent: bare ? `Your shots. ${bare === list.length ? 'Say which clubs' : `${bare} without a club`}` : 'Your shots' }), el('dl', { className: 'shots' }, ...Object.entries(by).map(([n, l]) => el('div', {}, el('dt', { textContent: `Hole ${n}` }), el('dd', {}, ...l.map((h) => {
        const b = btn('', () => this.ask(`Hole ${n}, ${h.i === 1 ? 'tee shot' : `shot ${h.i}`}. ${h.about ? 'About ' : ''}${h.yards} yards`, h.club, (c) => { this.io.hit(r.id, h.hole, h.i, c); paint(); this.card(); })); b.append(el('b', { textContent: h.skip ? '–' : `${h.about ? '~' : ''}${h.yards}` }), el('small', { textContent: h.club ? label(h.club) : 'Club?' })); b.className = h.club ? '' : 'bare'; b.setAttribute('aria-label', `Hole ${n}, ${h.i === 1 ? 'tee shot' : `shot ${h.i}`}, ${h.yards} yards, ${h.club || 'no club yet'}`); return b;
      }))))), el('p', { className: 'fine', textContent: `Tap a shot to say its club.${list.some((h) => h.about) ? ' ~ means the app filled in one end.' : ''} These stay on this device.` })); more.addEventListener('toggle', () => { shown = more.open; });
      box.replaceChildren(el('h3', { textContent: 'How far you hit it' }), ...(d.n ? [el('p', { className: 'lead', textContent: d.n === 1 ? `One drive measured, ${d.yards} yards.` : `${s(d.n, 'drive')}. The usual one went ${d.yards}, the longest ${d.best}.` })] : []), ...(iron.length ? [el('p', { textContent: `${iron.join(', ')}.` })] : []), more, btn('See all your distances', () => this.open(), 'bb-btn wide'));
    }; paint(); return box;
  }

  /* ---------- the page ---------- */
  open() { this.open1 = ''; this.paint(); if (!$('hitBox').open) $('hitBox').showModal(); $('hitBox').scrollTop = 0; }
  paint() {
    const all = this.io.shots(), had = newest(all, 1e3), body = $('hitBody'); if (!had.length) return this.empty(body);
    if (this.span && had.length < 2) this.span = 0; const list = this.list(this.span ? newest(all, this.span) : all), S = hitting(list, this.io.typed(), this.span ? this.list(all) : null), seg = el('div', { className: 'seg' }, ...SPANS.map(([n, t]) => { const b = btn(t, () => { this.span = n; this.open1 = ''; this.paint(); }); b.setAttribute('aria-pressed', n === this.span); return b; }));
    const where = this.span === 1 ? `${dayName(had.at(-1))}. ${this.io.course(had.at(-1).course)?.name || ''}` : `${s(this.span ? Math.min(this.span, had.length) : had.length, 'round')} with shots measured`;
    body.replaceChildren(...[had.length > 1 && seg, el('p', { className: 'fine', textContent: where }), this.drives(S.drives), ...this.clubs(S), this.bare(S, had), this.how()].filter(Boolean));
  }
  drives(d) {
    const box = el('section', { className: 'drives' }, el('h3', { textContent: 'Drives' })); if (!d.n) { box.append(el('p', { textContent: d.all.length ? `No full drive measured here. ${leftOut(d)}` : 'No drives measured here. They come from your tee shots on par 4s and 5s.' })); return box; }
    const sure = d.n >= ENOUGH; box.append(el('div', { className: 'big' }, el('b', { textContent: d.yards }), el('span', { textContent: d.n === 1 ? 'yards, one drive' : sure ? 'yards, your usual drive' : `yards, ${d.n} drives so far` })));
    if (sure) box.append(el('dl', { className: 'facts' }, ...[['Longest', d.best], ['Most go', `${d.lo} to ${d.hi}`], ['Counted', d.n]].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })))));
    if (d.n > 1) box.append(this.strip(d)); const note = [d.bare && d.bare < d.n ? `${s(d.bare, 'tee shot')} with no club picked ${d.bare === 1 ? 'is' : 'are'} in here too.` : d.bare ? 'These are your tee shots on par 4s and 5s.' : '', leftOut(d)].filter(Boolean).join(' '); if (note) box.append(el('p', { className: 'fine', textContent: note })); return box;
  }
  /** Your last 20 drives where they finished, seen from the side of the fairway. Tap one to read it. */
  strip(d) {
    const last = [...d.used].sort((a, b) => a.at - b.at || a.hole - b.hole).slice(-20), W = 400, H = 112, y0 = 10, y1 = 82, lo = Math.floor((Math.min(...last.map((h) => h.yards), d.lo ?? 1e3) - 8) / 25) * 25, hi = Math.ceil((Math.max(...last.map((h) => h.yards)) + 8) / 25) * 25, x = (v) => 12 + ((v - lo) / (hi - lo)) * (W - 24), step = hi - lo > 125 ? 50 : 25;
    const ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v); const pts = last.map((h, i) => [x(h.yards), y0 + 14 + ((i * 29) % 45), h]); // spread up and down so they don't sit on each other. Height means nothing
    const e: any = svg(W, H, `<rect class="grass" x="0" y="${y0}" width="${W}" height="${y1 - y0}" rx="12"/>${d.lo ? `<rect class="band" x="${x(d.lo)}" y="${y0}" width="${Math.max(2, x(d.hi) - x(d.lo))}" height="${y1 - y0}"/>` : ''}${ticks.map((v) => `<path class="tick" d="M${x(v)} ${y0}V${y1}"/><text x="${x(v)}" y="${H - 8}">${v}</text>`).join('')}<path class="mid" d="M${x(d.yards)} ${y0 - 6}V${y1 + 6}"/>${pts.map(([a, b], i) => `<circle data-i="${i}" cx="${a}" cy="${b}" r="7.5"/>`).join('')}`, `Your last ${last.length} drives, from ${Math.min(...last.map((h) => h.yards))} to ${Math.max(...last.map((h) => h.yards))} yards`);
    const read = el('p', { className: 'read', role: 'status' }), say = (i) => { const h = pts[i][2]; read.replaceChildren(el('b', { textContent: `${h.yards} yards` }), ` ${dayName(h)}, hole ${h.hole}${this.io.course(h.course)?.name ? `, ${this.io.course(h.course).name}` : ''}`); for (const c of e.querySelectorAll('circle')) c.classList.toggle('on', +c.dataset.i === i); };
    const near = (q) => { const r = e.getBoundingClientRect(), a = ((q.clientX - r.left) / r.width) * W, b = ((q.clientY - r.top) / r.height) * H; let best = 0, m = 1e9; pts.forEach(([px, py], i) => { const k = Math.hypot(px - a, py - b); if (k < m) { m = k; best = i; } }); say(best); }; e.addEventListener('pointerdown', near); e.addEventListener('pointermove', (q) => { if (q.pointerType === 'mouse' || q.pressure > 0) near(q); });
    say(last.length - 1); return el('div', { className: 'strip' }, e, read);
  }
  /** A row for each club, longest at the top, all on one scale so the gaps between them show. */
  clubs(S) {
    if (!S.clubs.length) return [el('section', {}, el('h3', { textContent: 'Irons and the rest' }), el('p', { textContent: 'Say which club you hit and its number shows up here. The app asks after you tap “Record shot”.' }))];
    const top = Math.max(...S.clubs.map((c) => c.best || 0), 100), low = Math.max(0, Math.min(...S.clubs.flatMap((c) => [...c.used].map((h) => h.yards)), top) - 25), x = (v) => ((v - low) / (top - low)) * 100;
    return GROUPS.map(([title, names]) => [title, S.clubs.filter((c) => names.includes(c.name))]).filter(([, l]) => l.length).map(([title, l]) => el('section', { className: 'ladder' }, el('h3', { textContent: title }), el('ul', {}, ...l.map((c) => {
      const sure = c.n >= ENOUGH, on = this.open1 === c.name, bar = el('span', { className: 'range' }); bar.setAttribute('aria-hidden', 'true'); const put = (cls, left, width?) => { const i = el('i', { className: cls }); i.style.left = `${left}%`; if (width !== undefined) i.style.width = `${width}%`; bar.append(i); };
      if (sure) { put('span', x(c.lo), Math.max(1.5, x(c.hi) - x(c.lo))); put('mid', x(c.yards)); } else for (const h of c.used) put('one', x(h.yards));
      const b = el('button', { type: 'button', onclick: () => { this.open1 = on ? '' : c.name; const at = $('hitBox').scrollTop; this.paint(); $('hitBox').scrollTop = at; } }, el('span', {}, el('b', { textContent: c.name }), el('small', { textContent: !c.n ? 'No full shot yet' : sure ? s(c.n, 'shot') : `${s(c.n, 'shot')} so far` })), bar, el('span', { className: `end num${sure ? '' : ' few'}`, textContent: c.n ? c.yards : '–' })); b.setAttribute('aria-expanded', on);
      return el('li', {}, b, on && el('div', { className: 'about' }, ...[sure ? `Most go ${c.lo} to ${c.hi}. Your longest is ${c.best}.` : c.n > 1 ? `So far: ${and([...c.used].sort((p, q) => q.yards - p.yards).map((h) => String(h.yards)))}. After ${ENOUGH} full shots you can lean on it.` : c.n ? `One full shot, so don’t lean on it yet. It takes ${ENOUGH}.` : '', leftOut(c), c.typed && `You typed ${c.typed} under My clubs. That’s how far it flies. This is where the ball stops, roll included.`].filter(Boolean).map((t) => el('p', { textContent: t }))));
    }))));
  }
  /** Shots nobody named yet, and the way to the newest round that has some. */
  bare(S, had) {
    const r = [...had].reverse().map((x) => [x, this.io.rounds().find((q) => q.id === x.round)]).find(([x, q]) => q && this.list([x]).some((h) => !h.club && !h.about && !h.skip)); if (!S.bare || !r) return null;
    return el('section', {}, el('p', { className: 'hint', textContent: `${s(S.bare, 'shot has', 'shots have')} no club yet. Say which, and ${S.bare === 1 ? 'it counts' : 'they count'} too.` }), btn(r[0] === had.at(-1) ? 'Add clubs to your last round' : `Add clubs to ${dayName(r[1])}`, () => { $('hitBox').close(); this.io.openRound(r[1]); }, 'bb-btn wide'));
  }
  how() {
    return el('details', { className: 'fine' }, el('summary', { textContent: 'How it’s worked out' }), ...[
      'It’s measured from where you hit to where you found your ball, so roll, hills and wind are in it. GPS can be off by about 5 yards on a shot.',
      'The number is the middle one of your full shots with that club, not the average, so one great or awful shot can’t move it much.',
      `Left out: shots far shorter than your good ones, which are mishits or short on purpose, anything from inside ${TOUCH} yards, part swings, and anything too long to be one shot. Putts are never measured.`,
      `A club needs ${ENOUGH} full shots before its number is dark. Until then you see each shot.`,
      'It comes from the last 150 rounds on this device. It stays here, and goes when you delete a round or log out.'].map((t) => el('p', { textContent: t })));
  }
  empty(body) {
    const on = this.io.on(); body.replaceChildren(el('div', { className: 'none' }, el('img', { src: 'brand/ball.svg', alt: '' }), el('p', { className: 'lead', textContent: on ? 'Play a round and your real distances show up here.' : 'Measuring shots is switched off.' })),
      ...(on ? [el('ol', {}, ...[['Tee off.', 'The app sees where you hit from.'], ['Tap “Record shot” when you get to your ball.', 'That measures the shot.'], ['Tap the club you hit.', 'Three guesses, one tap. Skip it any time.']].map(([a, b]) => el('li', {}, el('b', { textContent: a }), el('small', { textContent: b }))))] : [el('p', { textContent: 'Turn it on, and it measures every shot from the tee to your ball.' }), btn('Measure my shots', () => { this.io.turnOn(); this.paint(); }, 'bb-btn bb-btn-primary wide')]));
  }
}
