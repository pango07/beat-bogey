// Runs the real app with made-up IDs, and shows every request PostHog and Meta would get. They're caught here, so nothing is sent.
// Tap the black box to fold it away, and again to bring it back.
// It looks through each one for the made-up position, course names and whatever you type, and says so in capitals if it finds any.
// &players=1 also runs our own count for real, into the test tables. Only on a private test copy.
// &old=1 pretends a round was finished yesterday with no signal. &tz=Europe/Paris pretends to be somewhere else. &accounts=open tries the sign-up form. &hide=1 hides the box, for pictures. &debug=1 adds what PostHog's own code says. &short=1 leaves out what PostHog's own code adds.
// &as=iphone, facebook, instagram or android pretends to be that phone, or an iPhone inside that app. &app=1 opens it from the home screen: this browser's cookies are still there and the rest is gone, like on an iPhone.
// &replay=1 records it too, without this box (rr-block), and Play it back shows what we'd see. &send=phc_... also sends the recording, and only that, to a real PostHog project.
// The whole way: &as=facebook, tap play, put what's after the ? in Open in Safari's address onto &as=iphone, tap play, then &as=iphone&app=1. PostHog's number stays the same.

export async function run() {
  const q = new URLSearchParams(location.search), out = Object.assign(document.createElement('div'), { id: 'caught', className: 'rr-block' }), all = [], HERE = { latitude: 33.65432, longitude: -117.76543 }, typed = new Set();
  if (!q.has('keep')) localStorage.clear();
  const courses = await (await fetch('courses/index.json')).json(), never = () => [...courses.map((c) => c.name), '33.65', '117.76', ...typed].filter((t) => t.length > 3);
  const show = (who, what, raw) => { const text = decodeURIComponent(String(raw).replace(/%(?![0-9a-f]{2})/gi, '%25')), bad = never().filter((t) => text.toLowerCase().includes(t.toLowerCase())); all.push(raw); out.append(Object.assign(document.createElement('b'), { textContent: `${who}  ` }), `${what}\n`, bad.length ? `LEAKED: ${bad}\n` : ''); out.scrollTop = 1e6; };
  async function hog(body) {
    let b = body instanceof Blob ? await body.arrayBuffer() : body; if (typeof b !== 'string') { const u = new Uint8Array(b.buffer || b); b = await new Response(u[0] === 31 ? new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip')) : u).text(); }
    const d = JSON.parse(b); for (const e of [].concat(d.batch || d.data || d)) if (e.event === '$snapshot') tapes(e); else show('PostHog', `${e.event} ${JSON.stringify(q.has('short') ? Object.fromEntries(Object.entries(e.properties).filter(([k]) => k === 'distinct_id' || k === '$screen_name' || !/^(\$|utm|token)/.test(k))) : e.properties)}`, JSON.stringify(e));
  }
  /** A recording's pieces, for playing back. */
  const film = []; let kb = 0;
  function tapes(e) {
    const p = e.properties, inside = JSON.stringify(p.$snapshot_data), numbers = ['fbclid', 'phone=', p.distinct_id, ...q.getAll('fbclid')].filter((t) => inside.includes(t)); if (numbers.length) show('Recording', `LEAKED: ${numbers}`, '');
    film.push(...p.$snapshot_data); kb += p.$snapshot_bytes / 1024; show('Recording', `${Object.keys(p).join(' ')}, ${p.$snapshot_data.length} pieces, ${Math.round(kb)} KB so far`, JSON.stringify(e)); again.hidden = false;
    if (/^phc_\w+$/.test(q.get('send') || '')) real('https://us.i.posthog.com/s/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...e, api_key: q.get('send'), properties: { ...p, token: q.get('send') } }) }).then(async (r) => show('Sent', `${r.status} ${await r.text()}`, ''), (x) => show('Sent', `no: ${x}`, ''));
  }
  const again = Object.assign(document.createElement('button'), { id: 'again', className: 'rr-block', textContent: 'Play it back', hidden: true }); again.onclick = async () => {
    const PLAYER = '/vendor/player.js', { Replayer } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ PLAYER), box = document.createElement('dialog'); box.id = 'film'; box.className = 'rr-block'; document.body.append(box); box.showModal(); out.hidden = true; const r = new Replayer(film, { root: box, mouseTail: false, skipInactive: true }); globalThis.film = r;
    const f = box.querySelector<HTMLIFrameElement>('iframe'), fit = () => { const k = Math.min(1, innerHeight / +f.height, innerWidth / +f.width); r.wrapper.style.cssText = `position:relative;transform-origin:0 0;transform:scale(${k})`; }; r.on('resize', fit); r.play(); setTimeout(fit, 200);
  };
  for (const t of ['error', 'unhandledrejection']) addEventListener(t, (e: any) => show('Error', String(e.message || e.reason?.stack || e.reason), ''));
  if (q.has('debug')) { localStorage.setItem('ph_debug', 'true'); for (const k of ['log', 'warn', 'error']) { const was = console[k]; console[k] = (...a) => { was(...a); if (/PostHog/.test(a[0])) show('Log', a.map((x) => { try { return typeof x === 'string' ? x : JSON.stringify(x); } catch { return String(x); } }).join(' ').slice(0, 400), ''); }; } show('Browser', `${navigator.userAgent} ${navigator.webdriver} ${JSON.stringify(navigator.userAgentData)} ${document.visibilityState}`, ''); }
  if (q.get('accounts')) (await import('./accounts.ts')).install(q.get('accounts'));
  const isHog = (u) => String(u).startsWith('https://posthog.invalid'), real = fetch; window.fetch = (u: any, o: RequestInit = {}) => { const a = (u as Request)?.url || u; if (!isHog(a)) return real(u, o); hog(o.body); return Promise.resolve(new Response('{"status":1}')); };
  const beacon = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = (u, b) => (isHog(u) ? (hog(b), true) : beacon(u, b));
  /** Meta's page: whatever its code asks facebook.com for, by any road, ends here. */
  document.addEventListener('load', (e: any) => {
    const w = e.target.tagName === 'IFRAME' && e.target.contentWindow; if (!w) return; const hit = (u, body?) => { const url = new URL(u, w.location.href), p = Object.fromEntries(body instanceof w.FormData || body instanceof FormData ? body : url.searchParams); show('Meta', `${p.ev} ${JSON.stringify(p)}`, url.href + JSON.stringify(p)); }, fb = (u) => /facebook\.com/.test(u);
    const src = Object.getOwnPropertyDescriptor(w.HTMLImageElement.prototype, 'src'); Object.defineProperty(w.HTMLImageElement.prototype, 'src', { ...src, set(v) { fb(v) ? hit(v) : src.set.call(this, v); } });
    const f = w.fetch; w.fetch = (u: any, o: RequestInit = {}) => (fb(u?.url || u) ? (hit(u?.url || u, o.body), Promise.resolve(new w.Response(''))) : f.call(w, u, o)); w.navigator.sendBeacon = (u, b) => { hit(u, b); return true; }; w.HTMLFormElement.prototype.submit = function () { hit(this.action, new w.FormData(this)); };
    show('Meta’s page', `${w.location.href}, its code ${w.fbq?.callMethod ? 'loaded' : 'did NOT load'}`, w.location.href);
  }, true);
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { watchPosition(ok) { const go = () => ok({ coords: { ...HERE, accuracy: 4 }, timestamp: Date.now() }); go(); return setInterval(go, 1000); }, clearWatch(i) { clearInterval(i); }, getCurrentPosition(ok) { ok({ coords: { ...HERE, accuracy: 4 }, timestamp: Date.now() }); } } });
  const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ', AS = { iphone: `${IOS}Version/27.2 Mobile/15E148 Safari/604.1`, facebook: `${IOS}Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`, instagram: `${IOS}Mobile/15E148 Instagram 455.0.0.0`, android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Mobile Safari/537.36' };
  for (const [k, v] of [['webdriver', false], ['userAgent', AS[q.get('as')] || navigator.userAgent.replace(/; compatible;[^)]*|Headless/g, '')], ['userAgentData', undefined], ...(q.has('as') ? [['maxTouchPoints', 5], ['standalone', q.has('app')]] : [])]) Object.defineProperty(navigator, k, { configurable: true, value: v }); // PostHog skips test browsers
  { const r = Intl.DateTimeFormat.prototype.resolvedOptions, timeZone = q.get('tz') || 'America/Los_Angeles'; Intl.DateTimeFormat.prototype.resolvedOptions = function () { return { ...r.call(this), timeZone }; }; }
  addEventListener('input', (e: any) => { if (e.target.value) typed.add(e.target.value); }, true); 
  if (q.has('old')) localStorage.setItem('gg.later', JSON.stringify([{ name: 'round_finished', details: { holes: 18, played: 18 }, at: Date.now() - 864e5 }]));
  out.onclick = () => { if (getSelection().isCollapsed) out.classList.toggle('small'); out.scrollTop = 1e6; };
  if (q.has('hide')) out.hidden = true;
  document.body.append(out, again);
  new MutationObserver(() => { const d = [...document.querySelectorAll('dialog[open]:not(#cookieBox)')].at(-1) || document.body; if (out.parentNode !== d) d.append(out); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  (await import('../ui/count.ts')).start({ posthog: { token: 'phc_madeup', host: 'https://posthog.invalid' }, meta: q.get('pixel') || '1234567890123456', replay: q.has('replay'), players: q.has('players') && location.hostname.includes('-git-') });
  (await (document.getElementById('putting') ? import('../ui/putting.ts') : import('../ui/app.ts'))).start(); // on /test-putting it's the page for a putting ad
}
