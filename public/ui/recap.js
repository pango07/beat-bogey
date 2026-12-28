// Where the strokes went, at the end of a round and on any finished one. The counting is in core/recap.js, on this device, and nothing is sent.
import { el, scoreMark } from './bits.js';
import { mark } from '../core/bogey.js';
import { CLOSE, recap } from '../core/recap.js';

const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`), cap = (t) => t[0].toUpperCase() + t.slice(1), SHOWN = 3;
/** What a hole's strokes went on: only the parts that took more than a bogey's share. */
const spent = (h) => { const p = h.parts, t = h.took, l = p ? [p.long > 0 && `${s(t.long, 'shot')} to get within ${CLOSE} yards`, p.close > 0 && `${s(t.close, 'shot')} from inside ${CLOSE} yards`, p.green > 0 && `${s(t.green, 'stroke')} once you were on`].filter(Boolean) : []; return l.length ? `${cap(and(l))}.` : ''; };
const worst = (q) => (q ? `${q.tee || q.i === 1 ? `Tee shot${q.club ? `, ${q.club}` : ''}` : `${q.club || `Shot ${q.i}`} from ${q.to} out`}: ${q.yards} yards, ${q.left ? `${q.left} left` : 'on the green'}.` : '');
const ONE = {
  tee: (q) => ['Your tee shots', `${q.short} of ${q.of} went well short of your usual drive.`, 'Tee off with the club you trust most, even if it’s shorter. Bogey leaves you room for it.'],
  long: (q) => ['The shots before the green', `You took ${q.strokes} more than a bogey round needs to get within ${CLOSE} yards.`, 'Take the club you hit cleanly, not the one that could just get there.'],
  close: (q) => [`Getting on from inside ${CLOSE} yards`, `It took you ${q.count} shots on ${q.holes} holes, and one each is enough for bogey.`, 'Play for the middle of the green, not for the flag.'],
  green: (q) => ['After you’re on the green', `${q.strokes} strokes went past two a hole. That’s putts, and any penalties.`, 'On a long putt, just try to finish within a step of the hole.'],
};

/** r: a finished round, c: its course, list: that day's shots from hits(), drive: their usual drive or 0. null when there's too little to say. */
export function recapView(r, c, list, drive) {
  const R = recap({ scores: r.scores, pars: c.pars, list, drive }); if (!R) return null; const top = R.holes.slice(0, SHOWN), notes = [];
  const box = el('section', { className: 'recap' }, el('h3', { textContent: 'Where the strokes went' }), el('p', { className: 'lead', textContent: R.holes.length ? `Bogey or better on ${R.kept} of ${R.played}. ${R.holes.length === 1 ? 'The other one' : R.kept ? `The other ${R.holes.length}` : 'They'} cost you ${s(R.cost, 'stroke')}.` : `Bogey or better on all ${R.played}. Nothing got away.` }));
  if (R.one) { const [title, why, tip] = ONE[R.one.kind](R.one); box.append(el('div', { className: 'one' }, el('small', { textContent: 'One thing to work on' }), el('b', { textContent: title }), el('p', { textContent: why }), el('p', { textContent: tip }))); }
  else if (R.pars) box.append(el('p', { textContent: `Par ${R.pars.par}s cost you the most: ${s(R.pars.cost, 'stroke')} past bogey on ${R.pars.holes} holes.` })); else if (R.known && R.cost > 3) box.append(el('p', { textContent: 'No one part of your game stands out.' }));
  if (top.length) box.append(el('ul', { className: 'worst' }, ...top.map((h) => el('li', {}, scoreMark(h.score, mark(h.score, h.par)), el('div', {}, el('b', { textContent: `Hole ${h.n}, par ${h.par}` }), ...[spent(h), worst(h.shot)].filter(Boolean).map((t) => el('small', { textContent: t })))))));
  if (R.holes.length) { if (!list.length) notes.push('No shots were measured on this device, so it can only go by your scores.'); else if (R.known < R.played) notes.push(R.known ? `Shots are counted from the ${s(R.known, 'hole')} where you marked every one.` : 'No hole had every shot marked.'); if (R.known < R.played / 2) notes.push('Tap “I’m at my ball” at every shot, the one on the green too, and it can say what cost you.'); }
  if (/\bp\d/.test(c.lacks || '') || c.open) notes.push('Some pars here are a guess.'); if (notes.length) box.append(el('p', { className: 'fine', textContent: notes.join(' ') })); return box;
}
