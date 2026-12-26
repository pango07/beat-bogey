// Test only: a pretend server in this page, so the account screens can be looked at with no database. &accounts=out, player or owner.
import { boards, clean } from './core/rounds.js';
const courses = await (await fetch('courses/index.json')).json(), json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
const d = new Date(), today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function install(kind) {
  let user = kind === 'out' || kind === 'open' ? null : { id: 'me', name: 'Test Player', email: 'player@example.com', role: kind, listed: true }; const saved = new Map(), real = window.fetch;
  const others = (c) => ['Sample Ann', 'Sample Bo', 'Sample Cy with a rather long name', 'Sample Di'].flatMap((name, i) => [0, 1].map((k) => ({ user: `u${i}`, name, day: k ? today : `2026-${11 + (i % 2)}-${i + 3}`, at: d - (k ? 0 : 9e8), scores: Object.fromEntries(c.pars.slice(0, k ? 4 + i * 3 : 18).map((p, h) => [h + 1, p + ((h * 7 + i * 5 + k) % 5 === 0 ? -1 : (h + i) % 3 === 0 ? 1 : 0)])) })));
  window.fetch = async (u, o = {}) => {
    const url = new URL(u, location.href), p = url.pathname, b = o.body ? JSON.parse(o.body) : {}; if (!p.startsWith('/api/')) return real(u, o); await new Promise((r) => setTimeout(r, 250));
    if (p === '/api/me') return json({ on: true, user, open: kind === 'open' }); if (p.startsWith('/api/auth/sign-in') || p.startsWith('/api/auth/sign-up')) { if (b.password !== 'test-password') return json({ message: 'Invalid email or password' }, 401); user = { id: 'me', name: b.name || 'Test Player', email: b.email, role: 'player', listed: true }; return json({}); }
    if (p === '/api/auth/sign-out') { user = null; return json({}); } if (p === '/api/auth/update-user') { user = { ...user, ...b }; return json({}); } if (!user) return json({ message: 'Sign in first.' }, 401);
    if (p === '/api/none') return json({}); if (p === '/api/sync') { for (const r of b.rounds || []) { const c = clean(r, courses, Date.now()); if (c) saved.set(c.id, c); } for (const g of b.gone || []) saved.delete(g); return json({ user, rounds: [...saved.values()], bag: b.bag || null }); }
    if (p === '/api/board') { const c = courses.find((x) => x.id === url.searchParams.get('course')); return json({ at: Date.now(), ...boards([...others(c), ...[...saved.values()].filter((r) => r.course === c.id).map((r) => ({ ...r, user: 'me', name: user.name }))], c.pars, today, String(d.getFullYear())) }); }
    if (p === '/api/invite') return json({ code: 'TESTCODE22', link: `${location.origin}/?invite=TESTCODE22` }); if (p === '/api/members/reset') return json({ link: `${location.origin}/?reset=test` });
    if (p === '/api/members') return json({ members: [user, { id: 'u0', name: 'Sample Ann', email: 'sample.ann@example.com', role: 'player', rounds: 12 }, { id: 'u1', name: 'Sample Bo', email: 'sample.bo@example.com', role: 'player', rounds: 1 }].map((m) => ({ rounds: saved.size, ...m })) }); return json({}, 404);
  };
}
