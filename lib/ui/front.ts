// Home: the course you're most likely at, how far the green is, the wind, and two buttons. It fits on one screen, and that's the point of it.
// What the numbers are comes from core/ahead.ts. The old Home is still here for anyone who switches this one off in Settings: paintHome() in app.ts.
import { $, el } from './bits.ts';
import { ahead, showing, windOn } from '../core/ahead.ts';
import { project } from '../core/geo.ts';

const say = (id, v) => { const e = $(id), t = String(v ?? ''); if (e.textContent !== t) e.textContent = t; };

export class Front {
  declare c: any; declare io: any; declare pack: any; declare r: any; declare turn: any;
  /** io: { pack(course) a promise of its file with your tees on it, next(course, pack) which hole is up, pars(course), fix() { lat, lon } when it's fresh, wind(course), tee(course) its color or '', facts(course), tell(round, course) how it stands,
   *  group(course), says(group), play(course), record(course), friends(course), open(course), find() } */
  constructor(io) {
    this.io = io; this.turn = 0; const on = (id, f) => { $(id).onclick = () => (this.c ? f(this.c) : io.find()); };
    on('nowGo', io.play); on('nowShot', io.record); on('nowFriends', io.friends); on('nowTop', io.open);
  }
  /** c: the course, or undefined before there is one. r: the round under way there, or null. */
  async paint(c, r) {
    const io = this.io, g = c && io.group(c), turn = ++this.turn; if (this.c?.id !== c?.id) this.pack = null; this.c = c; this.r = r;
    say('nowName', c ? c.name : 'Where do you play?'); say('nowLine', !c ? 'Get a course once, on cellular or Wi-Fi. After that it works with no signal.' : r ? io.tell(r, c) : io.facts(c)); $('nowTop').disabled = !c;
    say('nowGo', !c ? 'Find a course' : r ? 'Keep playing' : 'Start round'); $('nowShot').hidden = $('nowFriends').hidden = !c; if (!c) { $('nowYards').hidden = $('nowWind').hidden = true; return; }
    $('nowFriends').replaceChildren(el('span', {}, el('b', { textContent: g ? io.says(g) : 'Play with friends' }), el('small', { textContent: g ? 'See the card' : 'Everyone’s score on one card' })));
    if (!this.pack) $('nowYards').hidden = $('nowWind').hidden = true; try { const P = await io.pack(c); if (turn !== this.turn) return; this.pack = P; } catch { return; } this.moved();
  }
  /** A new position, a new forecast, or the course's file has arrived. */
  moved() {
    const P = this.pack, io = this.io, c = this.c; if (!P || !c) return; const f = io.fix(), me = f && project(P.origin, f.lat, f.lon), n = showing(P.holes, io.next(c, P), me), h = P.holes[n - 1]; $('nowYards').hidden = !h || !!h.unset; if (!h || h.unset) { $('nowWind').hidden = true; return; }
    const A = ahead(h, me), tee = io.tee(c), par = io.pars(c)[n - 1] || h.par;
    say('nowHole', A.on ? `Hole ${n}, par ${par}, on the green` : `Hole ${n}, par ${par}, yards to the green`); for (const [id, v] of [['nowFront', A.front], ['nowMid', A.center], ['nowBack', A.back]] as [string, any][]) say(id, v ?? '–'); $('nowYards').classList.toggle('midonly', A.front === null);
    say('nowFrom', A.you ? 'From where you’re standing' : tee ? `From the ${tee} tee` : P.open ? 'From the tee' : 'From the back tee');
    const w = io.wind(c); $('nowWind').hidden = !w; if (!w) return; const W = windOn(A.p, h, w); say('nowMph', W.text === 'calm' ? 'Calm' : `${Math.round(w.speed)} mph, ${W.text}`); const svg = $('nowWind').querySelector('svg'); svg.style.display = W.text === 'calm' ? 'none' : ''; svg.style.transform = `rotate(${W.turn}deg)`;
  }
}
