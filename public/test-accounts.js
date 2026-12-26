// Test only: a pretend server in this page, so the account screens can be looked at with no database. &accounts=out, player or owner.
// The owner's growth page has made-up numbers. &push=off, on, no or home pretends notifications are off, on, refused, or waiting for the home screen. Nothing is sent.
import { boards, clean } from './core/rounds.js';
const courses = await (await fetch('courses/index.json')).json(), json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
const d = new Date(), today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
/** A made-up month, growing. */
function month(quiet) {
  const day = (i) => { const x = new Date(d - i * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }, N = quiet ? [] : [3, 1, 4, 6, 5, 2, 1, 2, 0, 3, 4, 2, 1, 0, 1, 2, 3, 1, 0, 0, 1, 2, 0, 1], days = Array.from({ length: 30 }, (_, i) => ({ day: day(29 - i), n: N[29 - i] || 0 })), sum = (a, b) => days.slice(30 - b, 30 - a).reduce((t, x) => t + x.n, 0), all = sum(0, 30);
  return { at: +d, players: { all: all + 6, early: 6, app: Math.round(all * .4), today: N[0] || 0, week: sum(0, 7), before: sum(7, 14) }, days, active: { week: quiet ? 2 : 31, before: quiet ? 1 : 19 }, back: quiet ? { of: 0, n: 0 } : { of: 24, n: 11 }, rounds: { started: quiet ? 1 : 22, finished: quiet ? 0 : 14 }, accounts: quiet ? 0 : 3, since: day(quiet ? 1 : 24),
    latest: quiet ? [] : [[4, null], [52, 'Sample Ann'], [130, null], [200, null], [1500, null], [1800, 'Sample Bo'], [4000, null], [7000, null]].map(([m, name]) => ({ at: d - m * 6e4, name })) };
}
function fakePush(mode) {
  if (mode === 'home') { delete window.PushManager; Object.defineProperty(window, 'PushManager', { configurable: true, get: () => undefined }); delete window.PushManager; return; }
  const key = Uint8Array.from({ length: 65 }, (_, i) => i ? i : 4); let sub = mode === 'on' ? {} : null; const made = () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/made-up', options: { applicationServerKey: key.buffer }, toJSON() { return { endpoint: this.endpoint, keys: {} }; }, unsubscribe: async () => { sub = null; } });
  window.PushManager ||= class {}; window.Notification = class { static permission = mode === 'no' ? 'denied' : mode === 'on' ? 'granted' : 'default'; static async requestPermission() { return (this.permission = 'granted'); } };
  Object.defineProperty(navigator.serviceWorker, 'ready', { configurable: true, value: Promise.resolve({ pushManager: { getSubscription: async () => sub && made(), subscribe: async () => { sub = {}; return made(); } } }) });
  if (mode === 'on') localStorage.setItem('gg.push', JSON.stringify({ kinds: ['player', 'account'], endpoint: made().endpoint, at: Date.now() })); else localStorage.removeItem('gg.push');
}
const madeKey = btoa(String.fromCharCode(...Uint8Array.from({ length: 65 }, (_, i) => i ? i : 4))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function install(kind) {
  const ask = new URLSearchParams(location.search), quiet = ask.has('quiet'); let seen = false; if (ask.get('push')) fakePush(ask.get('push'));
  let user = kind === 'out' || kind === 'open' ? null : { id: 'me', name: 'Test Player', email: 'player@example.com', role: kind, listed: true }; const saved = new Map(), real = window.fetch;
  const others = (c) => ['Sample Ann', 'Sample Bo', 'Sample Cy with a rather long name', 'Sample Di'].flatMap((name, i) => [0, 1].map((k) => ({ user: `u${i}`, name, day: k ? today : `2026-${11 + (i % 2)}-${i + 3}`, at: d - (k ? 0 : 9e8), scores: Object.fromEntries(c.pars.slice(0, k ? 4 + i * 3 : 18).map((p, h) => [h + 1, p + ((h * 7 + i * 5 + k) % 5 === 0 ? -1 : (h + i) % 3 === 0 ? 1 : 0)])) })));
  window.fetch = async (u, o = {}) => {
    const url = new URL(u, location.href), p = url.pathname, b = o.body ? JSON.parse(o.body) : {}; if (!p.startsWith('/api/')) return real(u, o); await new Promise((r) => setTimeout(r, 250));
    if (p === '/api/me') return json({ on: true, user, open: kind === 'open', ...(user?.role === 'owner' && { joined: seen || quiet ? { players: 0, accounts: 0 } : { players: 3, accounts: 1 } }) }); if (p === '/api/push') return json(o.method === 'POST' ? { kinds: b.kinds } : { key: madeKey }); if (p === '/api/growth') return json(month(quiet)); if (p === '/api/growth/seen') { seen = true; return json({}); } if (p.startsWith('/api/auth/sign-in') || p.startsWith('/api/auth/sign-up')) { if (b.password !== 'test-password') return json({ message: 'Invalid email or password' }, 401); user = { id: 'me', name: b.name || 'Test Player', email: b.email, role: 'player', listed: true }; return json({}); }
    if (p === '/api/auth/sign-out') { user = null; return json({}); } if (p === '/api/auth/update-user') { user = { ...user, ...b }; return json({}); } if (!user) return json({ message: 'Sign in first.' }, 401);
    if (p === '/api/none') return json({}); if (p === '/api/sync') { for (const r of b.rounds || []) { const c = clean(r, courses, Date.now()); if (c) saved.set(c.id, c); } for (const g of b.gone || []) saved.delete(g); return json({ user, rounds: [...saved.values()], bag: b.bag || null }); }
    if (p === '/api/board') { const c = courses.find((x) => x.id === url.searchParams.get('course')); return json({ at: Date.now(), ...boards([...others(c), ...[...saved.values()].filter((r) => r.course === c.id).map((r) => ({ ...r, user: 'me', name: user.name }))], c.pars, today, String(d.getFullYear())) }); }
    if (p === '/api/invite') return json({ code: 'TESTCODE22', link: `${location.origin}/?invite=TESTCODE22` }); if (p === '/api/members/reset') return json({ link: `${location.origin}/?reset=test` });
    if (p === '/api/members') return json({ members: [user, { id: 'u0', name: 'Sample Ann', email: 'sample.ann@example.com', role: 'player', rounds: 12 }, { id: 'u1', name: 'Sample Bo', email: 'sample.bo@example.com', role: 'player', rounds: 1 }].map((m) => ({ rounds: saved.size, ...m })) }); return json({}, 404);
  };
}
