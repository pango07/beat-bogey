// The owner's page: who's new, whether it's growing, and alerts on this phone. The server only answers the owner (server/app.ts), so
// hiding the button for everyone else is just tidiness.
import { $, el, btn } from './bits.ts';
import { Push } from './push.ts';
import { Teller, wanted } from './requests.ts';
import { rated } from './rate.ts';

const n = (v) => v.toLocaleString('en-US'), s = (v, one, many = `${one}s`) => `${n(v)} ${v === 1 ? one : many}`, DAY = (d) => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'Just now' : m < 60 ? `${s(m, 'minute')} ago` : m < 1440 ? `${s(Math.round(m / 60), 'hour')} ago` : m < 2880 ? 'Yesterday' : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
/** "3 new players and 1 new account", or nothing. */
export const joined = (j) => (j ? [j.players && s(j.players, 'new player'), j.accounts && s(j.accounts, 'new account')].filter(Boolean).join(' and ') : '');
const than = (now, before, what) => (now === before ? `the same as the ${what} before` : `${n(Math.abs(now - before))} ${now > before ? 'more' : 'fewer'} than the ${what} before`);

export class Growth {
  declare all: any; declare box: any; declare d: any; declare io: any; declare missed: any; declare note: any; declare old: any; declare teller: any;
  /** io: { store, api(path, body), today(), push, seen() } */
  constructor(io) { this.io = io; this.d = io.store.get('growth', null); this.note = ''; this.box = $('growthBox'); $('growthClose').onclick = () => this.box.close();
    this.teller = new Teller({ api: io.api, changed: () => { this.paint(); $('teller')?.scrollIntoView({ block: 'start' }); }, gone: (g, left) => { this.d.tell = left ? this.d.tell.map((x) => (x === g ? { ...g, people: left } : x)) : this.d.tell.filter((x) => x !== g); io.store.set('growth', this.d); } }); }
  async open() {
    this.note = ''; this.all = false; this.teller.reset(); this.old = !!this.d; this.paint(); if (!this.box.open) this.box.showModal(); this.io.push.warm().catch(() => { /* says so when it's tapped */ });
    try { this.d = await this.io.api(`/growth?day=${this.io.today()}`); this.old = false; this.io.store.set('growth', this.d); this.paint(); await this.io.api('/growth/seen', { at: this.d.at }); this.io.seen(); } catch { this.missed = true; this.paint(); } finally { this.missed = false; }
  }

  /** One column a day. Tap or slide along it to read a day. */
  chart(days) {
    const top = Math.max(...days.map((d) => d.n)), sum = days.reduce((a, d) => a + d.n, 0), read = el('p', { className: 'read', role: 'status' }), say = (d) => { read.replaceChildren(el('b', { textContent: `${DAY(d.day)}:` }), ` ${d.n ? s(d.n, 'new player') : 'Nobody new'}`); for (const c of cols.children) c.classList.toggle('on', c.day === d.day); };
    const cols = el('div', { className: 'cols' }, ...days.map((d) => { const c = el('i', { day: d.day }); c.style.setProperty('--h', top ? d.n / top : 0); return c; })); cols.setAttribute('role', 'img'); cols.setAttribute('aria-label', `New players a day for the last 30 days: ${n(sum)} in all, ${n(top)} on the best day.`);
    const at = (e) => { const r = cols.getBoundingClientRect(); say(days[Math.max(0, Math.min(days.length - 1, Math.floor((e.clientX - r.left) / r.width * days.length)))]); }; cols.onpointerdown = cols.onpointermove = at;
    say(days.at(-1)); return el('section', { className: 'chart' }, el('h3', { textContent: 'New players, last 30 days' }), read, el('div', { className: 'plot' }, el('span', { className: 'top', textContent: top ? n(top) : '' }), cols), el('div', { className: 'ends' }, el('span', { textContent: DAY(days[0].day) }), el('span', { textContent: 'Today' })));
  }
  /** Alerts on this phone, and why not when it can't. */
  alerts() {
    const p = this.io.push, why = p.block, on = p.kinds.filter((k) => k === 'player' || k === 'account'), act = (job) => async (e) => { e.target.disabled = true; this.note = ''; try { await job(); } catch (x) { this.note = x.message || 'No signal. Try again when you have one.'; } this.paint(); };
    const say = (text) => el('p', { className: 'fine', textContent: text }), out = [el('h3', { textContent: 'Alerts on this phone' })];
    if (why) out.push(say(Push.why[why]));
    else if (!on.length) out.push(say('Get told the moment someone new starts playing, even with Beat Bogey closed.'), btn('Turn on alerts', act(async () => { const r = await p.set(['player', 'account'], true); if (r.sent === false) this.note = 'They’re on, but the first one didn’t go through. Try turning them off and on again.'; }), 'bb-btn bb-btn-primary wide'));
    else for (const [k, title, small] of [['player', 'New players', 'When someone starts playing without an account. After five in an hour, only the round numbers.'], ['account', 'New accounts', 'When someone makes an account, with their name.']]) { const i = el('input', { type: 'checkbox', checked: on.includes(k), onchange: act(() => p.set([k], i.checked)) }); out.push(el('label', {}, i, el('span', {}, el('b', { textContent: title }), el('small', { textContent: small })))); }
    if (this.note) out.push(el('p', { className: 'bad', role: 'alert', textContent: this.note })); return el('section', {}, ...out);
  }
  paint() {
    const d = this.d, body = $('growthBody'); if (!d) return body.replaceChildren(el('p', { className: 'lead', textContent: this.missed ? 'No signal. This page needs one.' : 'Getting the numbers…' }), this.alerts());
    const p = d.players, row = (label, value, small) => el('div', {}, el('dt', {}, label, small && el('small', { textContent: small })), el('dd', { textContent: value }));
    body.replaceChildren(
      this.missed || this.old ? el('p', { className: 'fine', textContent: `From ${ago(d.at).toLowerCase()}. ${this.missed ? 'No signal right now.' : 'Getting the latest…'}` }) : '',
      el('div', { className: 'big' }, el('b', { textContent: n(p.all) }), el('span', { textContent: p.all === 1 ? 'player' : 'players' })),
      el('p', { className: 'lead', textContent: p.week || p.before ? `${n(p.week)} new in the last 7 days, ${than(p.week, p.before, '7')}.` : 'Nobody new in the last 7 days.' }),
      this.old || this.missed ? '' : this.teller.paint(d.tell), this.chart(d.days), rated(d.ratings), wanted(d.wanted, { all: this.all, more: () => { this.all = true; this.paint(); }, off: (g) => this.io.api('/wanted/off', { keys: g.keys }).then(() => { d.wanted = d.wanted.filter((x) => x !== g); this.io.store.set('growth', d); this.paint(); }, () => this.paint()) }), this.alerts(),
      el('dl', { id: 'growthRows' }, row('Played or looked in this week', n(d.active.week), `${n(d.active.before)} the week before`), row('Rounds started this week', n(d.rounds.started), `${n(d.rounds.finished)} finished`),
        row('Came back another day', d.back.of ? `${Math.round(d.back.n / d.back.of * 100)}%` : '–', d.back.of ? `${n(d.back.n)} of the ${n(d.back.of)} who joined over a week ago` : 'Shows once someone has been here a week'),
        row('On a home screen', n(p.app), p.all ? `${Math.round(p.app / p.all * 100)}% of players` : ''), row('Accounts', n(d.accounts), 'Besides yours')),
      d.latest.length ? el('section', {}, el('h3', { textContent: 'Latest' }), el('ul', { className: 'latest' }, ...d.latest.slice(0, 8).map((x) => el('li', {}, el('span', { textContent: x.name ? `${x.name} made an account` : 'New player' }), el('small', { textContent: ago(x.at) }))))) : '',
      el('details', {}, el('summary', { textContent: 'Day by day' }), el('table', {}, ...[...d.days].reverse().slice(0, 14).map((x) => el('tr', {}, el('th', { scope: 'row', textContent: DAY(x.day) }), el('td', { textContent: n(x.n) }))))),
      el('details', { className: 'fine' }, el('summary', { textContent: 'How this is counted' }), el('p', { textContent: `A player is one browser that pressed “Use it in your browser” or logged in, so someone on two phones counts twice. You aren’t counted where you’re logged in. People outside the US, or who switched off Analytics, or whose browser asks not to be tracked, aren’t counted, so the real number is higher.${d.since ? ` Counting began ${DAY(d.since)}.` : ''}${p.early ? ` ${s(p.early, 'player was', 'players were')} already here by then, so they count as players but never as new.` : ''}` })),
    );
  }
}
