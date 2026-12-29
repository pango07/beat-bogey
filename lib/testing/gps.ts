// Runs the real app with a scripted GPS. ?course=oak-creek&hole=1&speed=8&noise=3&start=0.5
// &soft=1 draws the 3D without a graphics chip (soft=2 also lets the slow-3D fallback happen). &view=tabletop, behind or book.
// &home=1 is somebody looking at the course from 12 miles away.
// &rounds=9&played=7&clubs=1 fills in made-up rounds and clubs. &tag=0 hides the corner note.
// &hits=1 gives those rounds shots with clubs, &hits=old shots from before the app asked for one, and &hits=some both. &show=hit opens the page, and &show=round the newest round. &club=7 iron opens that row.
// &show=home stays on Home, standing on the hole, &show=spread opens where the tee shots on &hole went, and &show=record records a shot from Home. &slice=9 has the tee shots leak 9 metres right. &old=1 is the old Home.
// &recap=1 with &hits gives the scores that fit those shots, so the end of a round can say where they went. &recap=loose forgets the last tap on two holes in three.
// &accounts=out, player or owner shows the account screens with sample people. &wx=off makes the forecast unreachable. &pinch=1 pinches the hole map three seconds in.
// &ride=1 plays a cart ride instead, with real wobble, stops and taps on the app's own button. &until=300 jumps to that second and holds there. &x=10 plays it ten times as fast.
// &case= dark (signal lost on the way), wrong (marked a partner's ball), retee (back to the tee for another), far (tapped the ball on the map from the cart), forgot (no taps). &do=undo, sheet or there taps that at the end.
// &asked=Oak Creek|Irvine, CA;Sample Creek|Reno, NV has asked for those already, so a course that's in shows its card on Play. &nosend=1 keeps requests and ratings from going out. &mail=you@example.com left that address with them.
// &practice=1 is a practice round instead. &steps=record,drag:200,record,club:1,walk:3,undo,hit,next plays it by hand: drag the dot 200 metres along the hole (needs &view=book), walk for 3 seconds.
// The course list: &area=33.7,-117.9,Costa Mesa is what the connection says (off for no answer), &spot=33.66,-117.93 is where Near me finds you (no when they refuse). Add &phone=x and leave out course to come in new.
// &setup=1 opens the screen before a round instead of a hole, the way a tap on Play does.
// A course the player numbers: &nums=5 has the first five holes numbered already (made-up numbers), and &pick=2 taps the answers for the next two. &half=1 taps the green and stops at the tee.
// &phone=a keeps this page's storage apart from the others', so test-friends can have several phones on one screen. &join=K7RM2P comes in on a friend's link.
import { loadPack } from '../core/pack.ts';
import { entry, isOpen, openPack, canStart } from '../core/numbering.ts';
import { pointAlong, unproject, lineLength, dist } from '../core/geo.ts';

export async function run() {
  { const name = new URLSearchParams(location.search).get('phone'), all = window.localStorage; if (name) { const pre = `phone-${name}:`, keys = () => Object.keys(all).filter((k) => k.startsWith(pre)); Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: (k) => all.getItem(pre + k), setItem: (k, v) => all.setItem(pre + k, v), removeItem: (k) => all.removeItem(pre + k), clear: () => keys().forEach((k) => all.removeItem(k)) } }); } }
  const q = new URLSearchParams(location.search), id = q.get('course') || 'oak-creek', speed = +(q.get('speed') || 0), noise = +(q.get('noise') || 0);
  if (q.get('fresh')) { // drop the saved copy first, so the newest files are tested
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); q.delete('fresh'); location.search = String(q); await new Promise(() => {});
  }
  const got = await (await fetch(q.has('lib') ? `library/${id}.json` : `courses/${id}.json`)).json(), J = got.course || got; let pack = isOpen(J) ? openPack(J) : loadPack(J), plan = null; // &lib=1 for a library course
  if (pack.open) { // hole 1 is the first green in the file, and so on
    const O = pack.open, tee = (g) => O.tees.map((t) => t.c).filter((c) => canStart(c, g)).sort((a, b) => dist(a, g.center) - dist(b, g.center))[3] || [g.center[0], g.center[1] - 300]; plan = O.greens.slice(0, J.size).map((g, i) => ({ g: i, tee: g.line ? null : tee(g) }));
    const all = Object.fromEntries(plan.map((p, i) => [i + 1, entry(pack, p.g, p.tee)])), k = +(q.get('nums') || 0); pack = openPack(J, all); if (!q.has('keep')) { localStorage.setItem('gg.nums', JSON.stringify({ [id]: Object.fromEntries(Object.keys(all).map((n) => [n, +n <= k ? all[n] : 0])) })); localStorage.removeItem('gg.pars'); }
    const { HolePicker } = await import('../ui/pick.ts'), paint = HolePicker.prototype.paint; let me = null, todo = +(q.get('pick') || 0); HolePicker.prototype.paint = function (...a) { me = this; return paint.apply(this, a); };
    if (todo) setTimeout(function next() { if (!me || !todo) return; const at = me.io.n(), p = plan[at - 1]; me.tap(me.v.to(O.greens[p.g].center)); if (p.tee && !q.has('half')) setTimeout(() => (me.io.me() ? document.querySelector('#pickPanel .bb-btn-primary')?.click() : me.start(p.tee)), 300); if (--todo) setTimeout(next, 900); }, 2500);
  }
  if (q.has('course')) { const { Saved } = await import('../ui/saved.ts'), lib = q.has('lib') && await import('../core/library.ts'), d = await (await fetch(lib ? 'library/catalog.json' : 'courses/index.json')).json(), c = lib ? lib.expand(lib.rows(d).find((r) => r[0] === id), d.base) : d.find((c) => c.id === id); await new Saved().save(c); if (lib) localStorage.setItem('gg.known', JSON.stringify({ [id]: c })); } // a course has to be saved before it opens
  let n = +(q.get('hole') || 1), s = (+q.get('start') || 0) * pack.holes[n - 1].length, wait = 0, now = null;
  const haversine = (a, b) => { const r = Math.PI / 180, R = 6371008.8, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  // The ride: made up in ride.ts, the same one the tests use. The clock runs with it, so waiting on a tee takes no time here.
  let ride = null; const shown = Date.now.bind(Date); let shift = 0, clock = null, flatMap = null; const later = []; if (q.has('ride')) {
    if (!q.has('keep')) localStorage.removeItem('gg.shots'); // &keep=1 carries on from the ride before, like opening the app again
    const { Ride, spot, balls } = await import('./ride.ts'), h = pack.holes[n - 1], kind = q.get('case'), r = (ride = new Ride(spot(h, 0, 14), { seed: +(q.get('seed') || 1), wobble: +(q.get('wobble') || 2.5) })), b = balls(h, +(q.get('seed') || 1)), at = (a, s = 0) => spot(h, a, s);
    if (kind === 'dark') { r.walk(at(0)).stand(40); r.dark((w) => w.walk(at(2, 14)).drive(h, 160, 24).stand(120)); r.drive(h, b[0][0], 24).walk(at(b[0][0], b[0][1])).stand(8).tap('ball').stand(5); }
    else if (kind === 'wrong') r.walk(at(0)).stand(40).walk(at(2, 14)).drive(h, 150, 24).walk(at(150, 12)).stand(6).tap('ball').stand(4);
    else if (kind === 'retee') r.walk(at(0)).stand(40).walk(at(2, 14)).drive(h, 200, 24).walk(at(200, 8)).tap('ball').stand(20).drive(h, 0, 14).walk(at(1, 2)).stand(25);
    else if (kind === 'far') { r.walk(at(0)).stand(40).walk(at(2, 14)).drive(h, b[0][0], 24).stand(6).tap({ ball: at(b[0][0], -16) }).stand(3); }
    else for (const g of pack.holes.slice(n - 1, n + 1)) r.hole(g, balls(g, +(q.get('seed') || 1)), { tap: () => (kind === 'forgot' ? null : 'ball') });
    Date.now = () => clock ?? shown() + shift;
    const { HoleMap } = await import('../ui/holemap.ts'), draw = HoleMap.prototype.draw; HoleMap.prototype.draw = function (...a) { if (!a[0].solo) flatMap = this; return draw.apply(this, a); };
  }
  const press = (id: string) => document.getElementById(id).click();
  const fake = {
    watchPosition(ok, no) {
      if (q.has('practice')) { setTimeout(() => no({ code: 1 }), 50); return 0; }
      if (ride) {
        const F = ride.fixes, base = shown(), stop = +(q.get('until') || 0) * 1000 || Infinity, x = +(q.get('x') || 0); let i = 0, held = null;
        const step = () => {
          const f = F[i++], g = unproject(pack.origin, f.g); clock = base + f.t; held = { coords: { latitude: g.lat, longitude: g.lon, accuracy: f.acc } }; ok(held); tag.textContent = `${Math.round(f.t / 1000)} s`;
          if (q.has('call') && f.t === 70e3) document.querySelector('#act button')?.click(); // &call=1&view=behind&x=30 calls the tee shot first
          if (f.do === 'ball') press('ballBtn'); else if (f.do?.ball) later.push(f.do.ball);
          shift = clock - shown(); clock = null;
        };
        const more = () => i < F.length && F[i].t <= stop, after = () => { const d = q.get('do'); if (later.length && flatMap) { const cv = document.getElementById('map'), b = cv.getBoundingClientRect(), [px, py] = flatMap.v.to(later[0]); for (const t of ['pointerdown', 'pointerup']) cv.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: b.left + px, clientY: b.top + py, bubbles: true })); if (d === 'there') setTimeout(() => press('ballBtn'), 300); } if (d === 'undo') press('ballBtn'); if (d === 'sheet') press('shotsBtn'); if (d === 'menu') { press('menuShots'); } };
        if (!x) { while (more()) step(); setTimeout(after, 1500); return setInterval(() => held && ok(held), 1000); }
        return setInterval(() => { if (more()) step(); else if (held) ok(held); }, 1000 / x);
      }
      const send = () => {
        const h = pack.holes[n - 1], p = pointAlong(h.line, s), j = () => (Math.random() - .5) * 2 * noise, at = unproject(pack.origin, [p[0] + j() + (q.has('home') ? 2e4 : 0), p[1] + j()]);
        now = { hole: n, truth: Math.round(haversine(at, unproject(pack.origin, h.green.center)) / .9144) };
        tag.textContent = `h${now.hole} true ${now.truth}${window.soft3dFrames ? ` f${window.soft3dFrames}` : ''}`;
        ok({ coords: { latitude: at.lat, longitude: at.lon, accuracy: 4 }, timestamp: Date.now() });
        if (!speed) return;
        s += speed; if (s > lineLength(h.line)) { s = lineLength(h.line); if (++wait > 3 && n < 18) { n++; s = 0; wait = 0; } }
      };
      send(); return setInterval(send, 1000);
    },
    clearWatch(i) { clearInterval(i); }, getCurrentPosition(ok, no) { const w = q.get('spot'); if (w === 'no') setTimeout(() => no({ code: 1 }), 300); else if (w) { const [latitude, longitude] = w.split(',').map(Number); setTimeout(() => ok({ coords: { latitude, longitude, accuracy: 9 } }), 300); } },
  };
  if (q.has('course')) localStorage.setItem('gg.last', JSON.stringify(q.has('setup') || q.has('show') ? null : { id, n, at: Date.now() })); // open straight on this hole
  if (/^(home|spread|record)$/.test(q.get('show') || '')) { localStorage.setItem('gg.here', JSON.stringify({ lat: +pack.origin.lat.toFixed(3), lon: +pack.origin.lon.toFixed(3) })); if (navigator.permissions) navigator.permissions.query = async () => ({ state: q.has('home') ? 'prompt' : 'granted' }) as any; }
  if (q.has('old')) localStorage.setItem('gg.opt', JSON.stringify({ ...JSON.parse(localStorage.getItem('gg.opt') || '{}'), home: q.get('old') !== '1' }));
  Object.defineProperty(navigator, 'geolocation', { value: fake, configurable: true });
  if (q.get('wx') === 'off') { const real = window.fetch; window.fetch = (u, o) => String(u).includes('api.weather.gov') ? Promise.reject(new TypeError('offline')) : real(u, o); }
  if (q.has('asked')) localStorage.setItem('gg.asks', JSON.stringify({ id: 'made-up-number-for-the-test', list: q.get('asked').split(';').map((a) => { const [name, city = ''] = a.split('|'); return { name, city, at: Date.now() }; }), dirty: 0, ...(q.get('mail') && { mail: q.get('mail'), heard: Date.now() }) }));
  if (q.has('nosend')) { const real = window.fetch; window.fetch = (u, o) => (/\/api\/(request|rate)$/.test(String(u)) ? Promise.reject(new TypeError('offline')) : real(u, o)); }
  if (q.has('area')) { const real = window.fetch, [lat, lon, city] = q.get('area').split(','); window.fetch = (u, o) => (String(u) === 'api/around' ? (lat === 'off' ? Promise.reject(new TypeError('offline')) : Promise.resolve(Response.json({ lat: +lat, lon: +lon, city }))) : real(u, o)); }
  if (q.has('course')) localStorage.setItem('gg.started', '1');
  if (q.has('dark')) localStorage.setItem('gg.opt', JSON.stringify({ ...JSON.parse(localStorage.getItem('gg.opt') || '{}'), dark: q.get('dark') === '1' })); // &dark=1 or 0
  if (q.has('tour')) localStorage.setItem('gg.opt', JSON.stringify({ ...JSON.parse(localStorage.getItem('gg.opt') || '{}'), tour: q.get('tour') === '1' })); // tournament mode, the same way
  if (q.has('rounds')) { // &rounds=9&played=7 fills in nine made-up rounds here, and seven holes of today's
    const pars = pack.holes.map((h) => h.par), out = [], put = (back, over, upto, x?) => { const d = new Date(Date.now() - back * 864e5), scores = {}; pars.slice(0, upto).forEach((p, i) => { scores[i + 1] = p + [0, 1, 1, 0, 2, 1, 0, 1, 0, 1, -1, 1, 0, 2, 0, 1, 1, 0][(i + back) % 18] + (i < over ? 1 : 0); }); out.push({ id: `made-up-${back}`, course: id, day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, at: +d, scores, done: upto === pars.length, tee: { rating: 71.2, slope: 128 }, edited: +d, ...x }); };
    for (let i = +q.get('rounds'); i > 0; i--) put(i * 6, [3, 0, 5, 1, 7, 2][i % 6], pars.length); if (q.get('played')) put(0, 0, +q.get('played'));
    const made = q.has('hits') ? (await import('./hits.ts')).madeUp(pack, out.filter((r) => r.done), { bare: { old: 99, some: out.length - 2 }[q.get('hits')] || 0, slice: +(q.get('slice') || 0), ...(q.has('recap') && { off: 0.27, seed: +(q.get('seed') || 3) }) }) : [];
    if (q.has('recap')) for (const m of made) { const r = out.find((x) => x.id === m.round); for (const [n, L] of Object.entries(m.holes)) r.scores[n] = L.s.length - 1 + [2, 1, 2, 3, 2, 2, 4, 2, 1, 2][(+n * 7 + out.indexOf(r)) % 10]; if (q.get('recap') === 'loose') for (const [n, L] of Object.entries(m.holes)) if (+n % 3) { L.s.pop(); delete L.done; } }
    localStorage.setItem('gg.rounds', JSON.stringify(out)); if (made.length) localStorage.setItem('gg.shots', JSON.stringify(made));
  }
  if (q.has('tees')) { const [use, y] = q.get('tees').split(':'); localStorage.setItem('gg.teebox', JSON.stringify(use ? { [id]: { use, set: { [use]: y ? { yards: +y } : {} } } } : {})); } // &tees=White:6104, or &tees=White where the map has them, or &tees= for none
  if (q.get('clubs')) localStorage.setItem('gg.clubs', JSON.stringify({ Driver: 245, '3 wood': 225, '5 iron': 185, '6 iron': 175, '7 iron': 162, '8 iron': 150, '9 iron': 138, 'Pitching wedge': 125, 'Sand wedge': 95 }));
  const tag = document.createElement('p'); tag.id = 'faketag'; tag.hidden = q.get('tag') === '0'; tag.style.cssText = 'position:fixed;left:0;top:0;margin:0;z-index:9;background:#000;color:#ff0;font:600 9px/1 sans-serif;opacity:.7;text-align:center;pointer-events:none'; document.body.append(tag);
  { const w = console.warn; let seen = ''; console.warn = console.error = (...a) => { w(...a); if (String(a[0]).includes('deprecated')) return; seen = (seen + ' | ' + a.map((e) => e?.stack || e).join(' ')).slice(-900); tag.title = seen; const d = document.getElementById('fakelog') || document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'fakelog' })); d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9;margin:0;background:#000;color:#f88;font-size:10px;white-space:pre-wrap;pointer-events:none'; d.textContent = seen; }; }
  if (q.get('soft')) { // no graphics chip here: draw the 3D slowly in JavaScript, and don't let the slowness trip the fallback
    (await import('./soft3d.ts')).install();
    const { Scene3D } = await import('../ui/scene3d.ts'); if (q.get('soft') !== '2') Scene3D.prototype.pace = () => {};
  }
  if (q.get('view')) { const o = JSON.parse(localStorage.getItem('gg.opt') || '{}'); o.view = q.get('view'); localStorage.setItem('gg.opt', JSON.stringify(o)); }
  if (q.get('accounts')) (await import('./accounts.ts')).install(q.get('accounts'));
  (await import('../ui/app.ts')).start();
  if (q.get('scores') || q.has('show')) document.head.append(Object.assign(document.createElement('style'), { textContent: '*{scrollbar-width:none}:focus{outline:0!important}' })); // for pictures
  if (q.has('show')) (async () => { const $ = (id) => document.getElementById(id), wait = () => new Promise((r) => { setTimeout(r, 200); }); while (!$('hit')?.onclick || $('home').hidden) await wait(); if (q.get('show') === 'home') return; if (q.get('show') === 'record') { while ($('nowShot').hidden) await wait(); $('nowShot').click(); return; } document.querySelector('[data-tab=roundsBox]').click(); await wait(); if (q.get('show') === 'hit') { $('hit').click(); await wait(); const row = () => [...document.querySelectorAll('.ladder button')].find((b) => b.querySelector('b').textContent === q.get('club')); row()?.click(); row()?.scrollIntoView({ block: 'center' }); } if (q.get('show') === 'spread') { $('spreadCard').click(); for (let i = 0; i < 40 && $('spreadTitle').textContent !== `Hole ${n}`; i++) { await wait(); if (!$('spreadNext').hidden) $('spreadNext').click(); } } if (q.get('show') === 'round') $('roundsList').querySelector('button').click(); })();
  if (q.has('practice')) (async () => {
    const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), $ = (id) => document.getElementById(id); let b; while (!(b = document.querySelector('#notice:not([hidden]) button'))) await wait(100); b.click(); await wait(1800);
    const { HoleMap } = await import('../ui/holemap.ts'), draw = HoleMap.prototype.draw; let map = null, me = null; HoleMap.prototype.draw = function (o) { if (!o.solo) { map = this; me = o.me; } return draw.call(this, o); }; let at = n;
    const drag = async (to) => { window.dispatchEvent(new Event('resize')); $('tabGreen').click(); $('tabGreen').click(); await wait(300); const cv = $('map'), box = cv.getBoundingClientRect(), send = (t, p) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: box.left + p[0], clientY: box.top + p[1], bubbles: true, buttons: 1 })), from = [...me], a = map.v.to(me); send('pointerdown', a); for (let i = 1; i <= 12; i++) { send('pointermove', map.v.to([from[0] + ((to[0] - from[0]) * i) / 12, from[1] + ((to[1] - from[1]) * i) / 12])); await wait(40); } send('pointermove', map.v.to(to)); await wait(60); send('pointermove', map.v.to(to)); send('pointerup', map.v.to(to)); };
    for (const step of (q.get('steps') || '').split(',').filter(Boolean)) { const [k, v] = step.split(':'), h = pack.holes[at - 1]; if (k === 'record') $('ballBtn').click(); if (k === 'undo') $('undoBtn').click(); if (k === 'club') $('hitPick').querySelectorAll('button')[+v].click(); if (k === 'next') { $('next').click(); at++; } if (k === 'hit') { document.querySelector('#act button').click(); await wait(3500); } if (k === 'walk') { $('walk').click(); await wait(+v * 1000); } if (k === 'drag') await drag(+v >= h.length ? h.green.center : pointAlong(h.line, +v)); await wait(400); }
  })();
  if (q.has('setup')) (async () => { let b; while (!(b = document.querySelector('html.front #nowGo') || document.querySelector('#top1 .hero .bb-btn-primary')) || document.getElementById('home').hidden || !/^(Play|Start round)$/.test(b.textContent)) await new Promise((r) => { setTimeout(r, 100); }); b.click(); })();
  if (q.get('with')) (async () => { // &with=Ann,Bo puts friends on the round, the way a person does
    const $ = (id): any => document.getElementById(id), box = $('friendsBox'); while (!$('scoreBtn').offsetParent) await new Promise((r) => { setTimeout(r, 100); }); $('menuFriends').click();
    for (const name of q.get('with').split(',')) { const i = box.querySelector('[aria-label="Friend’s name"]'); if (!i) break; i.value = name; i.form.requestSubmit(); } if (!q.has('stay')) box.close();
    const holes = (q.get('scores') || '').split(',').filter(Boolean); for (const [h, row] of holes.entries()) for (const [who, v] of [...row].entries()) { // &scores=4543,5434 fills in the card, a number for each player on each hole
      if (!$('scoreBox').open) document.querySelector('#chip:not([hidden]),#scoreBtn').click(); [...document.querySelectorAll('#card tbody tr:not(.sum)')][h].querySelectorAll('button')[who].click(); [...document.querySelectorAll('#strokes button')].find((b) => parseInt(b.textContent, 10) === +v).click(); await new Promise((r) => { setTimeout(r, 20); });
    } if (holes.length && !$('scoreBox').open) $('chip').click();
  })();
  if (q.get('pinch')) setTimeout(() => {
    const cv = document.getElementById('map'), r = cv.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 3;
    const ev = (t, id, dx) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x + dx, clientY: y, bubbles: true }));
    ev('pointerdown', 101, -40); ev('pointerdown', 102, 40); for (let i = 1; i <= 20; i++) { ev('pointermove', 101, -40 - 6 * i); ev('pointermove', 102, 40 + 6 * i); } ev('pointerup', 101, -160); ev('pointerup', 102, 160);
  }, 3000);
}
