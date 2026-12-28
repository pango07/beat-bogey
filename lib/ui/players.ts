// Our own count of who plays, for the owner's growth page: a random number for this browser, which days it opened the app, and how many
// rounds it started and finished, and which of the owner's messages it showed. No course, no scores, no name, and it isn't tied to an account. It goes by the Analytics switch, like
// everything in count.ts. What the server does with it: server/players.ts.
import { counting, listen, start } from './count.ts';

export class Players {
  declare again: any; declare busy: any; declare io: any; declare timer: any;
  /** io: { store, today(), newId(), api(path, body), app, ready } where ready is done once anything from the iPhone's browser has come along. */
  constructor(io) {
    this.io = io; listen((name) => { const i = ['round_started', 'round_finished'].indexOf(name); if (i >= 0) this.round(i); }); addEventListener('online', () => this.hello());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.hello(); });
  }
  /** They pressed play or logged in. The day only counts the first time, and tells a new player from one who was here before we counted. */
  began() { const s = this.io.store; if (!s.get('started')) s.set('began', this.io.today()); s.set('started', 1); }
  /** This browser's number, made when it's first needed. Nothing if it may not count, or they haven't started. */
  card() {
    const s = this.io.store; if (!counting() || !s.get('started')) return undefined; let p = s.get('player', null);
    if (!p?.id) { p = { id: this.io.newId(), from: s.get('began') || null, days: {} }; s.set('player', p); } return p;
  }
  /** The same number from the browser this app came from, so one phone isn't two players. */
  adopt(d) { const s = this.io.store; if (!s.get('player') && /^[\w-]{20,40}$/.test(d?.id) && counting()) { s.set('player', { id: d.id, from: d.from || null, days: {} }); } }
  round(i) { const p = this.card(); if (!p) return; (p.days[this.io.today()] ||= [0, 0])[i]++; this.io.store.set('player', p); clearTimeout(this.timer); this.timer = setTimeout(() => this.hello(), 1500); }

  /** A message from the owner was on the screen. */
  saw(id) { const p = this.card(); if (!p || p.saw?.includes(id)) return; p.saw = [...(p.saw || []), id].slice(-20); p.seen = [...(p.seen || []), id].slice(-10); this.io.store.set('player', p); clearTimeout(this.timer); this.timer = setTimeout(() => this.hello(), 1500); }

  /** At most once a day, unless a round started or finished. With no signal it waits here and goes the next time. */
  async hello() {
    if (this.busy) { this.again = true; return; } this.busy = true;
    try {
      await start(); if ((await this.io.ready) === false || !counting(true)) return; const p = this.card(); if (!p) return; const today = this.io.today(); p.days[today] ||= [0, 0]; this.io.store.set('player', p);
      const say = { id: p.id, days: p.days, app: this.io.app, ...(p.from && { from: p.from }), ...(p.seen?.length && { seen: p.seen }) }, text = JSON.stringify(say); if (text === p.sent) return;
      await this.io.api('/hello', say); const now = this.io.store.get('player', null); if (now?.id !== p.id) return; // they switched it off meanwhile
      for (const d of Object.keys(now.days)) if (d !== today && JSON.stringify(now.days[d]) === JSON.stringify(p.days[d])) delete now.days[d];
      const { seen, ...rest } = say; now.seen = now.seen?.filter((x) => !seen?.includes(x)); this.io.store.set('player', { ...now, sent: JSON.stringify({ ...rest, days: { [today]: say.days[today] } }) });
    } catch { /* the next time */ } finally { this.busy = false; if (this.again) { this.again = false; this.hello(); } }
  }
}
