// Record a shot, from Home: one number, one button. It's the hole screen with everything else put away, so the shot lands in the same place
// as one recorded during a round. The measuring is ui/shots.ts. Where you hit from is taken the moment GPS is steady.
import { $, el } from './bits.ts';
import { label, nameOf } from '../core/clubs.ts';
import { dist } from '../core/geo.ts';
import { yards } from '../core/yardage.ts';

const text = (id, v) => { const e = $(id); if (e.textContent !== String(v)) e.textContent = v; };

export class Recorder {
  declare club: any; declare io: any; declare on: any; declare start: any;
  /** io: { track: ui/shots.ts, n(), me() on the course or null, found() whether it's sure which hole this is, miles() from the course or null, name() of the course, gps, ask(title, now, then) every club, close() } */
  constructor(io) {
    this.io = io; this.on = false; $('recClose').onclick = () => io.close(); $('recUndo').onclick = () => { $('undoBtn').click(); };
    $('recGo').onclick = () => { if ($('recGo').dataset.k === 'done') io.close(); else io.track.tap(); };
    $('recClub').onclick = () => { const X = io.track.now(), q = X?.kind === 'done' ? X.q : null; io.ask(q ? `${yards(q.d)} yards` : 'The one you just hit', q ? nameOf(q.club) : this.club, (c) => { if (q) io.track.said(q.k, c); else this.club = c; this.paint(); }); };
  }
  open() { this.on = true; this.start = true; this.club = null; }
  shut() { this.on = false; }
  /** The shot went in. If you'd said the club on the way, it goes with it. */
  marked() { if (this.on && this.club) { const c = this.club; this.club = null; queueMicrotask(() => { const X = this.io.track.now(); if (X?.kind === 'done') this.io.track.said(X.q.k, c); }); } }
  show(say, num, note, { go = '', kind = 'ball', ready = true, club = '', undo = false } = {}) {
    text('recSay', say); text('recNum', num); $('recNum').hidden = num === ''; text('recNote', note); text('recGo', go); $('recGo').dataset.k = kind; $('recGo').hidden = !go; $('recGo').disabled = !ready; text('recClub', club); $('recClub').hidden = !club; $('recUndo').hidden = !undo;
  }
  paint() {
    const io = this.io, g = io.gps, t = io.track, me = io.me(), n = io.n(), far = io.miles(), a = g.fix && yards(g.fix.acc), old = g.age > 15;
    text('recGps', g.state === 'denied' || !g.fix ? '' : old ? 'GPS is lost for the moment' : g.fix.acc <= 12 ? `GPS good, within ${a} yards` : `GPS is weak, within ${a} yards`);
    if (g.state === 'denied') return this.show('Location is off', '', 'Allow it for this site in your browser’s settings, then try again.'); if (g.state === 'none') return this.show('No GPS here', '', 'This device has no GPS the browser can use.');
    if (far !== null) return this.show(`You’re ${far} from ${io.name()}`, '', 'Come back to this when you’re on a hole, and it measures from where you hit to your ball.'); if (!me || !io.found()) return this.show('Finding GPS', '–', 'Stand in the open. The first time can take a few minutes.');
    if (this.start && t.begin()) this.start = false; const X = t.now(), last = t.t.spots(n).at(-1);
    if (!X || (!last && X.kind !== 'live')) return this.show(X ? 'Finding GPS' : 'You’re not on a hole yet', X ? '–' : '', X ? 'It needs a few steady seconds.' : 'Stand where you’re going to hit from.');
    if (X.kind === 'again') return this.show('Back on the tee?', '', 'Your last tee shot here is still in.', { go: 'Tee off again' });
    if (X.kind === 'done') { const c = nameOf(X.q.club), end = !X.act; return this.show(X.q.k === 1 ? 'Tee shot recorded' : 'Shot recorded', X.big, end ? 'yards, and you’re on. Putts aren’t measured.' : 'yards. Hit the next one from here and walk on.', { go: 'Done', kind: 'done', club: c ? label(c) : 'Which club?', undo: X.undo }); }
    const d = yards(dist(me, last ? last.p : X.kind === 'live' ? t.t.live(n, me).from : me)), live = X.kind === 'live'; this.show(live ? 'Walk to your ball' : 'Hit it, then walk to your ball', d, 'yards from where you hit', { go: t.want ? 'Hold on…' : 'My ball is here', ready: live, club: this.club ? label(this.club) : 'Club' });
  }
}
