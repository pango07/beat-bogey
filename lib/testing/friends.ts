// Three phones on one screen, each with its own storage, running the real app against this copy's own server and test tables. Never on the real site.
// ?run=1 plays a round on them and checks it. &stop=3 stops after that part, to look at it, and &holes=7 stops the round there with the cards open. &w=390&h=844 is the size. &course=oak-creek. &dark=1 is the dark screen. &log=0 hides the list.
import { flat } from '../core/group.ts';

export async function run() {
  const q = new URLSearchParams(location.search), log = document.getElementById('log'), out = [], say = (t) => { out.push(t); log.textContent = out.join('\n'); }, ok = (v, what) => { say(`${v ? 'ok' : 'FAILED'}  ${what}`); if (!v) throw new Error(what); }, nap = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const course = q.get('course') || 'oak-creek', names = ['a', 'b', 'c'], F: Record<string, any> = {}, calls = { a: 0, b: 0, c: 0 }; document.body.style.setProperty('--w', `${q.get('w') || 390}px`); document.body.style.setProperty('--h', `${q.get('h') || 844}px`); log.hidden = q.get('log') === '0';
  const until = async (what, f, ms = 15e3) => { const end = performance.now() + ms; for (;;) { let v; try { v = f(); } catch { v = null; } if (v) return v; if (performance.now() > end) { ok(false, what); } await nap(60); } };
  const get = (n, k) => JSON.parse(localStorage.getItem(`phone-${n}:gg.${k}`)), put = (n, k, v) => localStorage.setItem(`phone-${n}:gg.${k}`, JSON.stringify(v)), D = (n) => F[n].contentDocument, $ = (n, id) => D(n).getElementById(id);
  /** Turns a phone on: at a hole, or from a friend's link. */
  async function phone(n, more) {
    F[n] ||= document.getElementById('phones').appendChild(Object.assign(document.createElement('iframe'), { title: `Phone ${n}` })); F[n].src = `test-gps.html?phone=${n}&tag=0&view=book&wx=off&${more}`; await new Promise((r) => { F[n].onload = r; });
    const w = F[n].contentWindow, real = w.fetch; w.fetch = (u, o) => { if (String(u).includes('/api/')) { if (w.dark) return Promise.reject(new TypeError('no signal')); if (String(u).includes('/party')) calls[n]++; } return real.call(w, u, o); };
  }
  const group = (n) => get(n, 'groups')?.at(-1), card = (n) => { const { course, day, at, pars, players, scores } = group(n); return flat({ course, day, at, pars, players, scores }); }, round = (n) => get(n, 'rounds')?.at(-1), P = (n, name) => Object.entries(group(n).players).find(([, p]) => p.name === name)?.[0];
  const button = (n, words, inside = 'dialog[open]') => [...D(n).querySelectorAll(`${inside} button`)].find((b) => b.offsetParent && b.textContent.trim().startsWith(words)), tap = async (n, words, inside?) => (await until(`${n} has “${words}”`, () => button(n, words, inside))).click();
  const type = async (n, label, text) => { const i = await until(`${n} can type ${label}`, () => [...D(n).querySelectorAll('dialog[open] input')].find((x) => x.offsetParent && x.getAttribute('aria-label') === label)); i.value = text; i.form.requestSubmit(); };
  /** Enters scores the way a person does: the button under the yardages, then a number for each name it moves to. */
  async function score(n, hole, ...v) {
    D(n).querySelector('#chip:not([hidden]),#scoreBtn').click(); await until('the scorecard opens', () => $(n, 'scoreBox').open); [...D(n).querySelectorAll('#card tbody tr')].filter((r) => !r.className.includes('sum'))[hole - 1].querySelector('button').click();
    for (const x of v) { const b = [...D(n).querySelectorAll('#strokes button')].find((s) => parseInt(s.textContent, 10) === x) || (D(n).querySelector('#strokes button:last-child').click(), [...D(n).querySelectorAll('#strokes button')].find((s) => parseInt(s.textContent, 10) === x)); b.click(); } if ($(n, 'scoreBox').open) $(n, 'scoreClose').click();
  }
  const same = (what, ms = 20e3) => until(what, () => card('a') === card('b') && card('b') === card('c'), ms);
  /** Everyone looks at the card, once the last look is old enough for a new one. */
  const look = async () => { for (const n of names) $(n, 'scoreBox').close(); await nap(Math.max(0, ...names.map((n) => group(n).seen + 15.2e3 - Date.now()))); for (const n of names) { $(n, 'chip').click(); await until('the card opens', () => $(n, 'scoreBox').open); } };

  const parts = [
    async () => { // one phone, no signal, nobody asks the server anything
      await phone('a', `course=${course}&hole=1&start=0.3`); await until('the hole shows', () => $('a', 'scoreBtn')?.offsetParent && $('a', 'center').textContent > 0); F.a.contentWindow.dark = true;
      $('a', 'menuBtn').click(); await tap('a', 'Play with friends'); await type('a', 'Friend’s name', 'Bo'); await until('Bo is on it', () => group('a')?.players && P('a', 'Bo')); await tap('a', 'Keep playing');
      await score('a', 1, 4, 5); ok(round('a').scores[1] === 4, 'my score is my round'); ok(group('a').scores[P('a', 'Bo')][1][0] === 5, 'and Bo’s is on the card'); await until('it says who won the hole', () => /You win hole 1/.test($('a', 'cheer').textContent)); ok(get('a', 'rounds').length === 1, 'Bo’s score isn’t a round of mine'); ok(calls.a === 0, 'no signal, and no calls to the server');
    },
    async () => { // sharing it
      F.a.contentWindow.dark = false; await until('the cheer is over', () => $('a', 'cheer').hidden); $('a', 'menuBtn').click(); await tap('a', 'Friends and sharing'); await tap('a', 'Share the round'); await type('a', 'Your name', 'Ann'); await until('there’s a code to scan', () => D('a').querySelector('.qr path') && group('a').made); ok(/^[A-Z2-9]{6}$/.test(group('a').code), `the code is ${group('a').code}`);
    },
    async () => { // B comes in on the link and is Bo, C types the code
      const code = group('a').code; await phone('b', `join=${code}`); await until('it asks who they are', () => /Who are you/.test($('b', 'joinTitle').textContent)); ok(!F.b.contentWindow.location.search.includes('join'), 'the code is out of the address'); await tap('b', 'Bo'); await until('straight to the hole', () => $('b', 'play') && !$('b', 'play').hidden && $('b', 'center').textContent > 0, 30e3); ok(round('b').scores[1] === 5, 'the score Ann kept for Bo is Bo’s own round now');
      await phone('c', 'x=1'); await until('the first screen', () => $('c', 'goPlay')?.offsetParent); $('c', 'goPlay').click(); (await until('somewhere to join', () => ['joinBtn', 'joinBtn2'].map((id) => $('c', id)).find((b) => b?.offsetParent))).click(); await type('c', 'Code', 'zzzzzz'); await until('a wrong code says so', () => /No round with that code/.test($('c', 'joinBody').textContent)); await type('c', 'Code', ` ${code.slice(0, 3).toLowerCase()} ${code.slice(3)}`); await type('c', 'Your name', 'Cy'); await until('Cy is playing', () => !$('c', 'play').hidden && group('c')?.players && P('c', 'Cy'), 30e3);
      await until('Ann’s phone sees them both', () => P('a', 'Cy') && group('a').players[P('a', 'Bo')].by !== group('a').dev, 40e3); await tap('a', 'Keep playing');
    },
    async () => { // everyone scores their own, one of them with no signal
      F.c.contentWindow.dark = true; await score('b', 2, 3); await score('c', 1, 4); await score('c', 2, 4); await score('a', 2, 5); await nap(2500); ok(!group('a').scores[P('a', 'Cy')], 'Cy’s scores wait on Cy’s phone'); ok(round('c').scores[2] === 4, 'where they’re safe');
      F.c.contentWindow.dark = false; F.c.contentWindow.dispatchEvent(new Event('online')); await until('they go out when it’s back', () => !group('c').dirty); await look(); await same('all three phones have the same card'); ok(round('b').scores[2] === 3 && round('a').scores[2] === 5 && round('c').scores[1] === 4, 'and each their own round');
      for (const n of names) $(n, 'scoreBox').close();
    },
    async () => { // fixing somebody else's score, and a par
      $('a', 'chip').click(); await until('the card', () => $('a', 'scoreBox').open); D('a').querySelectorAll('#card tbody tr')[0].querySelectorAll('button')[1].click(); [...D('a').querySelectorAll('#strokes button')].find((b) => parseInt(b.textContent, 10) === 6).click(); if ($('a', 'scoreBox').open) $('a', 'scoreClose').click(); await until('it goes out', () => !group('a').dirty); await look(); await until('Bo’s own round has the 6', () => round('b').scores[1] === 6, 30e3); await same('and so does everyone'); for (const n of names) $(n, 'scoreBox').close();
    },
    async () => { // the rest of the round
      const pars = [...D('a').querySelectorAll('#card tbody tr:not(.sum) small')].map((x) => +x.textContent.replace(/\D/g, '')); $('a', 'chip').click(); await nap(200); const p = [...D('a').querySelectorAll('#card tbody tr:not(.sum) small')].map((x) => +x.textContent.replace(/\D/g, '')); $('a', 'scoreBox').close(); const n = (p.length || pars.length), at = { a: [0, 1, 1, 0, 2, 0, 1, 0, 1, -1], b: [1, 1, 0, 1, 1, 2, 0, 1, 1, 0], c: [0, 0, 1, 1, 0, 1, 0, 0, 1, 1] };
      const to = +(q.get('holes') || n); for (let h = 3; h <= to; h++) await Promise.all(names.map((x) => score(x, h, p[h - 1] + at[x][h % 10]))); if (to < n) { await look(); return; } await Promise.all(names.map((x) => until(`${x} is finished`, () => $(x, 'roundBox').open, 20e3))); for (const x of names) F[x].contentWindow.dispatchEvent(new Event('online')); await until('everything went out', () => names.every((x) => !group(x).dirty), 20e3); await nap(500);
      await until('the last to look has the result', () => /won by|tied for the win/.test(D('a').querySelector('.party h3')?.textContent), 70e3); say(`    “${D('a').querySelector('.party h3').textContent}”`); await until('and so do the others', () => names.every((x) => /won by|tied for the win/.test(D(x).querySelector('.party h3')?.textContent)), 70e3); await same('the cards still match', 5e3);
      ok(names.every((x) => round(x).done && Object.keys(round(x).scores).length === n && get(x, 'rounds').length === 1), 'one full round each'); say(`    calls to the server: ${names.map((x) => calls[x]).join(', ')}, for ${n} holes in a hurry`);
    },
  ];
  try {
    if (!/-git-|^localhost/.test(location.hostname)) throw new Error('This only runs on a test copy.'); if (!q.has('keep')) for (const k of Object.keys(localStorage)) if (k.startsWith('phone-')) localStorage.removeItem(k); if (q.has('dark')) for (const n of names) put(n, 'opt', { dark: true }); for (const n of names) put(n, 'phone', 'asked');
    if (!q.has('run')) { await phone('a', `course=${course}&hole=1&start=0.3`); await phone('b', 'x=1'); await phone('c', 'x=1'); } else { for (const p of parts.slice(0, +(q.get('stop') || 99))) await p(); say('\nALL PASSED'); } document.title = 'Friends, done';
  } catch (e) { say(`\nSTOPPED: ${e.message}`); document.title = 'Friends, stopped'; }
}
