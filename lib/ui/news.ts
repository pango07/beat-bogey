// Messages from whoever runs Beat Bogey. The newest one shows on the Play screen until it's closed, all of them are under You, News, and
// a phone can have them as notifications. gg.news: { list, seen: the time of the newest one closed, off: 1 when they don't want them on Play }.
import { $, el, btn } from './bits.ts';
import { Push } from './push.ts';
import { used } from './count.ts';
const when = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'the link'; } };
const link = (m) => m.link && el('a', { className: 'bb-btn', href: m.link, target: '_blank', rel: 'noopener', textContent: `Go to ${host(m.link)}` });

export class News {
  declare box: any; declare d: any; declare io: any; declare note: any;
  /** io: { store, api(path, body), push, saw(id) } */
  constructor(io) { this.io = io; this.d = { list: [], ...io.store.get('news', {}) }; this.note = ''; this.box = $('newsBox'); $('newsClose').onclick = () => this.box.close(); }
  keep() { this.io.store.set('news', this.d); }
  /** What was sent before someone's first day isn't news to them. */
  async start() { this.d.seen ??= Date.now(); try { this.d.list = (await this.io.api('/news')).news; } catch { /* what's here will do */ } this.keep(); this.paintCard(); }
  get next() { return this.d.off ? null : this.d.list.find((m) => m.at > (this.d.seen ?? Infinity)); }
  paintCard() {
    const box = $('newsCard'), m = this.next, p = this.io.push; $('newsNote').textContent = this.d.list[0] ? this.d.list[0].title : 'What’s new in Beat Bogey'; box.hidden = !m; if (!m) return; if (box.dataset.id !== m.id || !box.children.length) { box.dataset.id = m.id;
      const close = () => { this.d.seen = m.at; this.keep(); this.paintCard(); }, ring = !p.block && !p.kinds.includes('news') && btn('Send these to my phone', () => this.set(true).then(() => { ring.textContent = 'You’ll get the next one'; ring.disabled = true; }, (e) => { ring.replaceWith(el('p', { className: 'fine', textContent: e.message })); }), 'bb-btn-quiet bb-btn wide');
      box.replaceChildren(el('p', { className: 'bb-label', textContent: 'From Beat Bogey' }), el('h2', { className: 'bb-h2', textContent: m.title }), el('p', { className: 'words', textContent: m.body }), el('div', { className: 'row' }, link(m), btn('Got it', close, 'bb-btn')), ring); if (ring) p.warm().catch(() => { /* it says so when it's tapped */ }); }
    if (!$('home').hidden && !$('tabPlay').hidden) this.io.saw(m.id);
  }
  set(on) { return this.io.push.set(['news'], on).then((r) => { if (on) used('notifications_on'); return r; }); }
  open() { this.note = ''; this.paint(); if (!this.box.open) this.box.showModal(); this.io.push.warm().catch(() => {}); this.start().then(() => { this.paint(); for (const m of this.d.list.slice(0, 1)) this.io.saw(m.id); if (this.d.list[0]) { this.d.seen = Math.max(this.d.seen, this.d.list[0].at); this.keep(); this.paintCard(); } }); }
  paint() {
    const p = this.io.push, why = p.block, bell = el('input', { type: 'checkbox', checked: p.kinds.includes('news'), disabled: !!why, onchange: async () => { this.note = ''; try { await this.set(bell.checked); } catch (e) { this.note = e.message || 'No signal. Try again when you have one.'; } this.paint(); } }), card = el('input', { type: 'checkbox', checked: !this.d.off, onchange: () => { this.d.off = card.checked ? undefined : 1; this.keep(); this.paintCard(); } });
    $('newsBody').replaceChildren(
      el('label', {}, bell, el('span', {}, el('b', { textContent: 'Notifications on this phone' }), el('small', { textContent: why ? Push.why[why] : 'New courses and features, now and then. Turn it off here any time.' }))), el('label', {}, card, el('span', {}, el('b', { textContent: 'Show news on the Play screen' }), el('small', { textContent: 'Never while you’re on a hole.' }))),
      this.note ? el('p', { className: 'bad', role: 'alert', textContent: this.note }) : '',
      ...(this.d.list.length ? this.d.list.map((m) => el('article', {}, el('h3', { textContent: m.title }), el('p', { className: 'fine', textContent: when(m.at) }), el('p', { className: 'words', textContent: m.body }), link(m) || '')) : [el('p', { className: 'lead', textContent: 'Nothing yet.' })]));
  }
}

/** What a tap can open in the iPhone app. server/news.ts has the same words. */
const SCREENS = { '': 'The News page', putting: 'Putting', range: 'Driving range', friends: 'Friends', courses: 'Courses' }, BLANK = { title: '', body: '', link: '', screen: '', appOnly: false };

/** The owner's side: write one, look at it, try it on their own phone, then send. */
export class Writer {
  declare box: any; declare down: any; declare good: any; declare id: any; declare io: any; declare list: any; declare m: any; declare missed: any; declare note: any; declare reach: any; declare rest: any; declare sure: any;
  /** io: { store, api(path, body), push, newId(), sent() } */
  constructor(io) { this.io = io; this.m = { ...BLANK, ...io.store.get('draft', {}) }; this.box = $('writeBox'); $('writeClose').onclick = () => this.box.close(); }
  async open() { this.sure = false; this.note = this.good = ''; this.paint(); this.box.showModal(); await this.load(); }
  async load() { try { const d = await this.io.api('/news/sent'); this.reach = d.reach; this.list = d.list; this.missed = false; } catch { this.missed = true; } this.paintRest(); }
  get full() { return !!(this.m.title.trim() && this.m.body.trim()); }
  paint() {
    const field = (k, label, most, tag, more = {}) => { const left = el('small', { className: 'left' }), i = el(tag, { className: 'bb-input', name: k, value: this.m[k], maxLength: most, ...more, oninput: () => { this.m[k] = i.value; this.io.store.set('draft', this.m); this.sure = false; this.id = null; this.good = this.note = ''; tell(); this.paintRest(); } }), tell = () => { left.textContent = most - i.value.length < 60 && k !== 'link' ? `${most - i.value.length} left` : ''; }; tell(); return el('label', {}, label, left, i); };
    const changed = () => { this.io.store.set('draft', this.m); this.sure = false; this.id = null; this.good = this.note = ''; this.paintRest(); };
    const only = el('input', { type: 'checkbox', name: 'appOnly', checked: this.m.appOnly, onchange: () => { this.m.appOnly = only.checked; changed(); } });
    // Putting is only in the iPhone app, so a message about it starts out for the app only.
    const opens = el('select', { className: 'bb-input', name: 'screen', onchange: () => { this.m.screen = opens.value; if (opens.value === 'putting') this.m.appOnly = only.checked = true; changed(); } }, ...Object.entries(SCREENS).map(([value, textContent]) => el('option', { value, textContent }))); opens.value = this.m.screen;
    this.rest = el('div'); $('writeBody').replaceChildren(el('div', { className: 'form' }, field('title', 'Title', 60, 'input', { type: 'text', placeholder: '200 new courses' }), field('body', 'Message', 400, 'textarea', { rows: 4, placeholder: 'What’s new, in a line or two.' }), field('link', 'Link, if there is one', 500, 'input', { type: 'url', inputMode: 'url', placeholder: 'https://' }), el('label', {}, 'In the iPhone app, a tap opens', opens), el('label', { className: 'tick' }, only, 'Only for the iPhone app')), this.rest); this.paintRest();
  }
  paintRest() {
    if (!this.rest) return; const out = [], r = this.reach, m = this.m, buzz = m.appOnly ? r?.app : r?.phones, all = m.appOnly ? ' with the iPhone app' : '', phones = (n) => (n === 1 ? '1 phone' : `${n.toLocaleString('en-US')} phones`), act = (job) => async (e) => { e.target.disabled = true; this.note = this.good = ''; try { await job(); } catch (x) { this.note = x.status ? x.message : 'No answer. Check your signal, then try again. The same message can’t go out twice.'; } this.paintRest(); };
    if (this.full) out.push(el('h3', { textContent: 'How it looks' }), el('div', { className: 'bb-card preview' }, el('p', { className: 'bb-label', textContent: 'From Beat Bogey' }), el('h2', { className: 'bb-h2', textContent: m.title }), el('p', { className: 'words', textContent: m.body }), m.link && el('p', { className: 'fine', textContent: `Button: Go to ${host(m.link)}` })));
    if (this.sure) out.push(el('p', { className: 'lead', textContent: buzz ? `This buzzes ${phones(buzz)} now, and everyone${all} sees it the next time they open Beat Bogey. You can’t take it back off a phone.` : /* Yes isn't where Send was, so a double tap can't send it */ `Nobody${all} has notifications on yet, so no phone buzzes. Everyone${all} sees it the next time they open Beat Bogey.` }),
      btn('Keep editing', () => { this.sure = false; this.paintRest(); }, 'bb-btn wide'), btn(m.appOnly ? 'Yes, send it to the app' : 'Yes, send it to everyone', act(async () => { this.id ||= this.io.newId(); await this.io.api('/news', { ...m, id: this.id }); this.id = null; this.m = { ...BLANK }; this.io.store.set('draft', null); this.sure = false; this.good = 'Sent.'; this.io.sent(); await this.load(); this.paint(); }), 'bb-btn bb-btn-primary wide'));
    else out.push(...(this.io.push.kinds.some((k) => k !== 'news') ? [btn('Try it on my phone', act(async () => { const d = await this.io.api('/news/test', m); this.good = d.took ? 'Sent to your phone only.' : 'It didn’t reach your phone. Turn alerts off and on again under Growth.'; }), 'bb-btn wide')] : [el('p', { className: 'fine', textContent: 'Turn on alerts under Growth, and you can try a message on your own phone first.' })]), btn(m.appOnly ? 'Send to the iPhone app' : 'Send to everyone', () => { this.sure = true; this.good = this.note = ''; this.paintRest(); }, 'bb-btn bb-btn-primary wide'));
    for (const b of out.filter((x) => x.tagName === 'BUTTON')) if (!this.full) b.disabled = true;
    if (this.note) out.push(el('p', { className: 'bad', role: 'alert', textContent: this.note })); if (this.good) out.push(el('p', { className: 'lead', role: 'status', textContent: this.good }));
    if (r) out.push(el('p', { className: 'fine', textContent: `${phones(buzz)} ${buzz === 1 ? 'has' : 'have'} news notifications on${m.appOnly ? ' in the iPhone app' : ''}. ${r.players.toLocaleString('en-US')} ${r.players === 1 ? 'player' : 'players'} opened the app in the last 30 days.` })); if (this.missed) out.push(el('p', { className: 'fine', textContent: 'No signal. You can write now and send later.' }));
    if (this.list?.length) out.push(el('h3', { textContent: 'Sent' }), el('ul', { className: 'latest' }, ...this.list.map((x) => { const sure = this.down === x.id; return el('li', {}, el('span', {}, el('b', { textContent: x.title }), el('small', { textContent: `${when(x.at)}. ${x.phones ? (x.took || Date.now() - x.at > 6e4 ? `Notified ${phones(x.took)}. ` : 'Going out now. ') : ''}${x.appOnly ? 'Only in the iPhone app.' : `Seen by ${x.seen === 1 ? '1 player' : `${x.seen.toLocaleString('en-US')} players`}.`}${x.gone ? ' Taken down.' : ''}` })), !x.gone && btn(sure ? 'Tap to confirm' : 'Take down', act(async () => { if (!sure) { this.down = x.id; return; } this.down = null; await this.io.api('/news/gone', { id: x.id }); await this.load(); }), sure ? 'danger' : '')); })));
    this.rest.replaceChildren(...out);
  }
}
