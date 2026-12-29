// Signing in, saving rounds to the account, and the leaderboard. Everything still works with no signal and no account:
// rounds live on the device first and go up when they can.
import { merge, unsaved } from '../core/rounds.ts';
import { NINES } from '../core/setup.ts';

import { $, el, btn, over, dayName } from './bits.ts';
import { count } from './count.ts';

const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
class NoSignal extends Error {}

export class Account {
  declare again: any; declare busy: any; declare course: any; declare deleting: any; declare expired: any; declare first: any; declare gone: any; declare invite: any; declare io: any; declare joined: any; declare leaving: any; declare link: any; declare mail: any; declare tell: any; declare me: any; declare members: any; declare mode: any; declare note: any; declare on: any; declare open4all: any; declare reset: any; declare sent: any; declare stale: any; declare store: any; declare sure: any; declare tab: any; declare timer: any; declare typed: any;
  /** io: { rounds(), setRounds(list), clubs(), setClubs(saved), courses(), course(), today(), painted(), entered() } */
  constructor(store, io) {
    this.store = store; this.io = io; this.me = store.get('me', null); this.gone = store.get('gone', []); this.on = null; this.first = false; this.open4all = false; this.mail = false; this.tell = null; this.expired = false; this.note = ''; this.tab = 'today'; this.mode = 'in';
    const p = new URLSearchParams(location.search); this.invite = p.get('invite') || ''; this.reset = p.get('reset') || ''; if (this.invite || this.reset) history.replaceState(null, '', location.pathname);
    addEventListener('online', () => this.start()); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.start(); });
    setInterval(() => { if (document.visibilityState !== 'visible') return; if (this.waiting()) this.sync(); if (this.boardUp()) this.loadBoard(); if (this.me?.role === 'owner' && !this.expired) this.api('/me').then((d) => { this.joined = d.joined || null; this.io.painted(); }).catch(() => { /* no signal */ }); }, 60e3);
    $('accountClose').onclick = () => $('accountBox').close();
    $('boardCourse').onchange = () => { this.course = $('boardCourse').value; this.paintBoard(); this.loadBoard(); };
  }
  boardUp() { return !$('boardBox').hidden && !$('home').hidden; }
  waiting() { return unsaved(this.io.rounds()).length + this.gone.length; }

  async api(path, body?, headers = {}) {
    let r, data; if (navigator.onLine === false) throw new NoSignal();
    try { r = await fetch(`/api${path}`, { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout?.(15e3), headers: { ...(body && { 'content-type': 'application/json' }), ...headers }, body: body && JSON.stringify(body) }); data = await r.json(); } catch { throw new NoSignal(); }
    if (!r.ok) throw Object.assign(new Error(data.message || 'That didn’t work. Try again.'), { status: r.status, code: data.code }); return data;
  }
  async start() {
    try {
      const d = await this.api('/me'); this.on = d.on; this.first = !!d.first; this.open4all = !!d.open; this.mail = !!d.mail; this.tell = !!d.tell; this.joined = d.joined || null; if (!d.on) return;
      if (d.user && (!this.me || this.me.id === d.user.id)) { this.setMe(d.user); await this.sync(); } else if (this.me) this.expired = true;
    } catch { /* no signal: try again when there is one */ } finally { this.paint(); }
  }
  setMe(u) { this.me = u; this.expired = false; this.store.set('me', u); }
  dropped(id) { this.gone.push(id); this.store.set('gone', this.gone); this.soon(); }
  soon() { clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), 1500); }
  async sync() {
    if (!this.me || this.expired || this.on === false) return; if (this.busy) { this.again = true; return; } this.busy = true;
    try {
      const gone = [...this.gone], bag = this.io.clubs(), d = await this.api('/sync', { rounds: unsaved(this.io.rounds()).slice(0, 500), gone, bag });
      this.gone = this.gone.filter((x) => !gone.includes(x)); this.store.set('gone', this.gone); this.setMe(d.user);
      this.io.setRounds(merge(this.io.rounds(), d.rounds).filter((r) => !this.gone.includes(r.id))); if (d.bag && d.bag.edited > (this.io.clubs()?.edited || 0)) this.io.setClubs(d.bag);
    } catch (e) { if (e.status === 401) this.expired = true; } finally { this.busy = false; this.paint(); if (this.again) { this.again = false; this.soon(); } }
  }
  state() { const n = this.waiting(), s = n === 1 ? '1 round' : `${n} rounds`; return this.expired ? 'Log in again to keep saving your rounds.' : n ? `${s} waiting to be saved. It happens by itself when there’s a signal.` : 'All your rounds are saved to your account.'; }
  paint() { if ($('accountBox').open && !$('accountBody').contains(document.activeElement)) this.paintAccount(); this.io.painted(); }

  /* ---------- account ---------- */
  /** mode: 'up' to make an account, 'in' to log in. */
  open(mode = 'in') { this.mode = mode; this.note = ''; this.link = null; this.members = null; this.paintAccount(); $('accountBox').showModal(); if (this.on === null) this.start().then(() => this.paintAccount()); }
  /** Opened from an invite or a password link. */
  arrive() { if (this.invite || this.reset) this.open(this.invite ? 'up' : 'in'); }
  async run(form, job) { const b = form.querySelector('.bb-btn-primary'); b.disabled = true; try { await job(); this.note = ''; } catch (e) { this.note = e instanceof NoSignal ? 'No signal. Try again when you have one.' : e.message; } b.disabled = false; this.paintAccount(); }
  form(fields, label, job) {
    const f = el('form', { className: 'form', noValidate: false, onsubmit: (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); this.typed = { ...this.typed, ...v }; this.run(f, () => job(v)); } });
    for (const [name, text, props] of fields) f.append(props.type === 'checkbox' ? el('label', { className: 'tick' }, el('input', { name, ...props }), el('span', { textContent: text })) : el('label', {}, text, el('input', { name, required: true, value: (props.type !== 'password' && (this.typed?.[name] ?? props.start)) || '', ...props })));
    if (this.note) f.append(el('p', { className: 'bad', role: 'alert', textContent: this.note })); f.append(el('button', { className: 'bb-btn bb-btn-primary', textContent: label })); return f;
  }
  paintAccount() {
    this.io.seen?.(this.me && !this.expired ? 'account' : this.mode === 'up' || this.first ? 'sign_up' : 'log_in'); const box = $('accountBody'), fine = (t) => el('p', { className: 'fine', textContent: t }), out = [], email = ['email', 'Email', { type: 'email', autocomplete: 'username', inputMode: 'email', start: this.expired ? this.me.email : '' }];
    const pass = (text, fresh?) => ['password', text, { type: 'password', autocomplete: fresh ? 'new-password' : 'current-password', minLength: 8 }];
    $('accountTitle').textContent = this.reset ? 'New password' : this.me && !this.expired ? this.me.name : this.mode === 'up' || this.first ? 'Create your account' : 'Log in';
    if (this.on === false) out.push(fine('Accounts aren’t switched on yet. Your scores are kept on this device.'));
    else if (this.reset) out.push(this.form([pass('New password, 8 characters or more', true)], 'Save password', async (v) => { await this.api('/auth/reset-password', { newPassword: v.password, token: this.reset }); this.reset = ''; this.mode = 'in'; this.typed = {}; }));
    else if (this.me && !this.expired) out.push(...this.signedIn(fine));
    else if (this.on === null) out.push(fine('You need a signal for this. Your scores are kept on this device, and go to your account once you’re in.'));
    else if (this.mode === 'up' || this.first) {
      if (this.first) out.push(fine('You’re the first one here, so this account runs Beat Bogey: it can invite players and remove them.'));
      out.push(this.form([['name', 'Name on the leaderboard', { type: 'text', autocomplete: 'name', maxLength: 30 }], email, pass('Password, 8 characters or more', true), ...(this.first || this.open4all ? [] : [['invite', 'Invite code', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', start: this.invite }]]), ['listed', 'Show my name and scores on leaderboards. Everyone with an account can see them.', { type: 'checkbox', required: false, checked: !this.open4all }]], 'Create account',
        async (v) => { await this.api('/auth/sign-up/email', { name: v.name.trim(), email: v.email.trim(), password: v.password, listed: !!v.listed }, { 'x-invite': (v.invite || '').trim() }); count('account_created'); await this.signedInAs(); }));
      if (this.io.rounds().length) out.push(fine(`Your ${this.io.rounds().length === 1 ? 'round' : `${this.io.rounds().length} rounds`} on this device will come along.`));
      out.push(el('p', { className: 'fine' }, 'What’s kept and who sees it: ', el('a', { href: 'privacy', textContent: 'Privacy' }), ', ', el('a', { href: 'terms', textContent: 'Terms' })));
      if (!this.first) out.push(btn('I have an account', () => { this.mode = 'in'; this.note = ''; this.paintAccount(); }, 'bb-btn wide'));
    } else {
      if (this.expired) out.push(fine('You were signed out. Your rounds are safe on this device.'));
      out.push(this.form([email, pass('Password')], 'Log in', async (v) => { await this.api('/auth/sign-in/email', { email: v.email.trim(), password: v.password, rememberMe: true }); return this.signedInAs(); }));
      out.push(this.expired ? btn('Sign out on this device', () => this.signOut(), 'bb-btn wide') : btn(this.open4all ? 'Create an account' : 'I have an invite', () => { this.mode = 'up'; this.note = ''; this.paintAccount(); }, 'bb-btn wide'));
      if (!this.mail) out.push(fine('Forgot your password? Ask whoever runs your group for a new password link.'));
      else out.push(btn(this.sent || 'Forgot your password?', async () => { const e = $('accountBody').querySelector('[name=email]'); if (!e.reportValidity()) return; this.typed = { ...this.typed, email: e.value }; try { await this.api('/auth/request-password-reset', { email: e.value.trim() }); this.sent = 'Check your email for a link'; } catch (x) { this.note = x instanceof NoSignal ? 'No signal. Try again when you have one.' : x.message; } this.paintAccount(); }, 'bb-btn-quiet bb-btn wide'));
    }
    box.replaceChildren(...out);
  }
  async signedInAs() {
    const d = await this.api('/me'); if (this.me && d.user.id !== this.me.id) { await this.api('/auth/sign-out', {}); throw new Error(`This device still has ${this.me.name}’s rounds. Sign out ${this.me.name} first.`); }
    this.typed = {}; this.invite = ''; this.mode = 'in'; this.first = false; this.on = true; this.setMe(d.user); this.io.entered(); $('accountBox').close(); await this.sync();
  }
  signedIn(fine) {
    const out = [el('p', { className: 'lead', textContent: this.state() }), fine(this.me.email)], show = el('input', { type: 'checkbox', checked: this.me.listed, onchange: async () => { const want = show.checked; try { await this.api('/auth/update-user', { listed: want }); this.setMe({ ...this.me, listed: want }); } catch { show.checked = !want; this.note = 'No signal. Try again when you have one.'; this.paintAccount(); } } });
    out.push(el('label', {}, show, el('span', {}, el('b', { textContent: 'Show me on the leaderboard' }), el('small', { textContent: 'Your name and scores, to everyone with an account here.' }))));
    if (this.me.role === 'owner') {
      const act = (job) => async () => { this.note = ''; try { await job(); } catch (e) { this.note = e instanceof NoSignal ? 'No signal. Try again when you have one.' : e.message; } this.paintAccount(); };
      out.push(el('div', { className: 'row' }, btn('Invite a player', act(async () => { const d = await this.api('/invite', {}); this.link = { text: `Invite code ${d.code}. It works once, for 14 days.`, url: d.link }; })), btn('Players', act(async () => { this.members = this.members ? null : (await this.api('/members')).members; }))));
      if (this.link) out.push(el('div', { className: 'link' }, el('p', { textContent: this.link.text }), btn(navigator.share ? 'Send the link' : 'Copy the link', async (e) => { try { if (navigator.share) await navigator.share({ url: this.link.url }); else { await navigator.clipboard.writeText(this.link.url); e.target.textContent = 'Copied'; } } catch { /* closed */ } }, 'bb-btn bb-btn-primary')));
      for (const m of this.members || []) {
        const sure = this.sure === m.id, row = el('div', { className: 'who' }, el('div', {}, el('b', { textContent: m.name }), el('small', { textContent: `${m.email}, ${m.rounds === 1 ? '1 round' : `${m.rounds} rounds`}` })));
        if (m.role !== 'owner') row.append(btn('Password link', act(async () => { const d = await this.api('/members/reset', { id: m.id }); this.link = { text: `A new password link for ${m.name}. It works once, for a day.`, url: d.link }; })), btn(sure ? 'Tap to confirm' : 'Remove', act(async () => { if (!sure) { this.sure = m.id; return; } this.sure = null; await this.api('/members/remove', { id: m.id }); this.members = (await this.api('/members')).members; }), sure ? 'danger' : ''));
        out.push(row);
      }
    }
    if (this.note) out.push(el('p', { className: 'bad', role: 'alert', textContent: this.note }));
    if (this.leaving) out.push(el('p', { className: 'bad', textContent: this.waiting() ? `${this.waiting()} not saved yet. Signing out now deletes them for good.` : 'This clears your rounds and clubs from this device. They stay in your account.' }));
    out.push(el('div', { className: 'row' }, btn(this.leaving ? 'Tap again to sign out' : 'Sign out', () => { if (!this.leaving) { this.leaving = true; return this.paintAccount(); } this.signOut(); }, this.leaving ? 'danger' : ''), this.me.role !== 'owner' && !this.deleting && btn('Delete my account', () => { this.deleting = true; this.paintAccount(); })));
    if (this.deleting) out.push(this.form([['password', 'Your password, to delete your account and every round in it', { type: 'password', autocomplete: 'current-password' }]], 'Delete for good', async (v) => { await this.api('/auth/delete-user', { password: v.password }); this.deleting = false; this.clear(); }));
    return out;
  }
  async signOut() { try { await this.api('/auth/sign-out', {}); } catch { /* the device is cleared either way */ } this.clear(); this.paint(); this.paintAccount(); }
  clear() { this.me = null; this.expired = this.leaving = false; this.members = this.link = null; this.mode = 'in'; this.gone = []; this.store.set('me', null); this.store.set('gone', []); this.store.set('boards', {}); this.joined = null; this.io.setRounds([]); this.io.setClubs(null); this.io.cleared?.(); }

  /* ---------- leaderboard ---------- */
  openBoard() {
    if (!this.io.courses().length) return; const mine = this.io.mine(), all = this.io.boards().sort((a, b) => a.name.localeCompare(b.name)), group = (label, list) => list.length && el('optgroup', { label }, ...list.map((c) => el('option', { value: c.id, textContent: c.name, selected: c.id === this.course })));
    this.course = [this.io.course(), this.course, [...this.io.rounds()].sort((a, b) => b.at - a.at)[0]?.course].find((id) => all.some((c) => c.id === id)) || (all.find((c) => mine.has(c.id)) || all[0]).id; $('boardCourse').replaceChildren(...[group('Played or saved', all.filter((c) => mine.has(c.id))), group('Nearby', all.filter((c) => !mine.has(c.id)))].filter(Boolean));
    this.paintBoard(); this.loadBoard();
  }
  async loadBoard() {
    if (!this.me || this.expired) return; const c = this.course; $('boardNote').textContent = 'Getting the latest…';
    try { if (this.waiting()) await this.sync(); const d = await this.api(`/board?course=${c}&day=${this.io.today()}`), all = this.store.get('boards', {}); all[c] = { ...d, day: this.io.today() }; this.store.set('boards', all); this.stale = false; } catch { this.stale = true; }
    if (this.course === c) this.paintBoard();
  }
  paintBoard() {
    if (!this.course) return this.openBoard();
    const B = this.store.get('boards', {})[this.course], list = $('boardList'), tabs = { today: 'Today', best: 'Best rounds', holes: 'Holes', birdies: 'Birdies' };
    $('boardTabs').replaceChildren(...Object.entries(tabs).map(([k, t]) => { const b = btn(t, () => { this.tab = k; this.paintBoard(); }); b.setAttribute('aria-pressed', k === this.tab); return b; }));
    const empty = (t) => list.replaceChildren(el('p', { className: 'lead', textContent: t }));
    if (!this.me || this.expired) { $('boardNote').textContent = ''; list.replaceChildren(el('p', { className: 'lead', textContent: this.on === false ? 'The leaderboard needs accounts, and those aren’t switched on yet.' : 'Log in to see how everyone’s doing.' }), ...(this.on === false ? [] : [btn('Create an account', () => this.open('up'), 'bb-btn bb-btn-primary wide'), btn('Log in', () => this.open('in'), 'bb-btn-quiet bb-btn wide')])); return; }
    if (!B) return empty(this.stale ? 'No signal. The leaderboard shows up the next time you have one.' : 'Getting the leaderboard…');
    $('boardNote').textContent = this.stale ? `No signal. This is from ${B.day === this.io.today() ? clock(B.at) : `${dayName(B)}, ${clock(B.at)}`}.` : `Updated ${clock(B.at)}.`;
    const mine = (r) => (r.user === this.me.id || r.users?.includes(this.me.id) ? 'mine' : ''), line = (r, big, small) => el('li', { className: mine(r) }, el('i', { textContent: r.place }), el('span', { textContent: r.name }), el('small', { textContent: small }), el('b', { textContent: big }));
    if (this.tab === 'holes') {
      const any = B.holes.some((h) => h.low); if (!any) return empty('No scores here yet. The first one takes the record.');
      return list.replaceChildren(el('ol', {}, ...B.holes.map((h) => el('li', { className: h.low ? mine(h) : '' }, el('i', { textContent: h.hole }), el('span', { textContent: h.low ? h.names.length > 2 ? `${h.names[0]} and ${h.names.length - 1} others` : h.names.join(' and ') : 'Nobody yet' }), el('small', { textContent: `Par ${h.par}` }), el('b', { textContent: h.low ?? '–' })))));
    }
    const rows = this.tab === 'today' ? (B.day === this.io.today() ? B.today : []).map((r) => line(r, over(r.over), r.thru === B.holes.length ? `${r.total}, finished` : r.nine && r.thru === 9 ? `${r.total}, ${NINES[r.nine]}` : `${r.total} through ${r.thru}`)) : this.tab === 'best' ? B.best.map((r) => line(r, r.total, `${over(r.over)}, ${dayName(r)}`)) : B.birdies.map((r) => line(r, r.birdies, r.rounds === 1 ? '1 round' : `${r.rounds} rounds`));
    if (!rows.length) return empty({ today: 'Nobody has a score here today.', best: 'No full rounds here yet.', birdies: 'No rounds here this year.' }[this.tab]);
    list.replaceChildren(el('ol', {}, ...rows)); if (this.tab === 'birdies') list.append(el('p', { className: 'fine', textContent: 'Holes under par this year.' }));
  }

}
