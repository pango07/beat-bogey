// Everything under /api. Each answer is JSON. Without a database it answers { on: false } and the app carries on as a device-only app.
import { randomInt } from 'node:crypto';
import { auth, baseURL, resetLink, openSignup } from './auth.ts';
import { canMail } from './mail.ts';
import { q } from './db.ts';
import { clean, boards } from '../lib/core/rounds.ts';
import { CLUBS } from '../lib/core/clubs.ts';
import ownFile from '../public/courses/index.json' with { type: 'json' };
import retiredFile from '../public/retired.json' with { type: 'json' };
import libraryFile from '../public/library/catalog.json' with { type: 'json' };
import laterFile from '../public/library/waiting.json' with { type: 'json' };
import { expand, rows } from '../lib/core/library.ts';
import { growth, hello, isDay, later as after, looked, pushKey, replay, setPhone, setPush, unseen } from './players.ts';
import { look, save } from './party.ts';
import * as friends from './friends.ts';
import * as requests from './requests.ts';
import { canTell, due, stop, tell, trial as tryMail } from './courseMail.ts';
import { rate, ratings } from './ratings.ts';
import { check, news, publish, seen, sent, takeDown, trial } from './news.ts';

// The lists change with every build, so what's in them mustn't decide whether the types fit.
const own: any[] = ownFile, retired: any[] = retiredFile, library: any = libraryFile, later: any = laterFile;
const courses = [...own, ...library.courses.map((r) => expand(r))], byId = new Map(courses.map((c) => [c.id, c])), ever: any[] = [...rows(library).map((r) => expand(r)).filter((c) => c.open), ...courses, ...retired]; // rounds on a course that came off, or whose holes the player numbered, still get saved. Those two have no leaderboard: nobody can check that two players meant the same hole 7
let known; const lists = () => (known ||= requests.lists([...courses, ...ever.filter((c) => c.open)], later.courses));
/** By id, with the ones that came off, for the name on an old round. */
let names; const everyCourse = () => (names ||= new Map([...ever, ...courses].map((c) => [c.id, c])));
/** What a round has besides its scores, or null. rounds.ts clean() has checked it. */
const extra = ({ tee, pars, nine, from, skip, hide, share, note }) => { const x = Object.fromEntries(Object.entries({ tee, pars, nine, from, skip, hide, share, note }).filter(([, v]) => v)); return Object.keys(x).length ? x : null; };
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status, message) => json({ message }, status);
const me = (u) => u && { id: u.id, name: u.name, email: u.email, role: u.role, listed: u.listed !== false };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const routes = {
  'GET /me': async (u) => json({ on: true, user: me(u), first: !u && !+(await q('select count(*) from "user"'))[0].count, open: openSignup(), mail: canMail, tell: canTell(), ...(u?.role === 'owner' && { joined: await unseen(u) }) }),

  // Takes what changed on the device and answers with everything saved for this person.
  'POST /sync': async (u, { body }) => {
    const now = Date.now(), sent = Array.isArray(body.rounds) ? body.rounds.slice(0, 500) : [], good = sent.map((r) => clean(r, ever, now)).filter(Boolean);
    for (const r of good) await q(`insert into round (id, user_id, course, day, at, scores, done, edited, extra) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      on conflict (id) do update set scores = excluded.scores, done = excluded.done, edited = excluded.edited, extra = excluded.extra where round.user_id = excluded.user_id and excluded.edited > round.edited and not round.gone`, [r.id, u.id, r.course, r.day, r.at, r.scores, r.done, r.edited, extra(r)]);
    const gone = (Array.isArray(body.gone) ? body.gone : []).filter((x) => typeof x === 'string').slice(0, 500);
    if (gone.length) await q('update round set gone = true where user_id = $1 and id = any($2)', [u.id, gone]);
    if (good.some((r) => r.share && r.done)) await after(friends.finished(u, good, everyCourse()));
    if (body.bag?.edited > 0 && body.bag.clubs && typeof body.bag.clubs === 'object') {
      const clubs = Object.fromEntries(CLUBS.filter((c) => body.bag.clubs[c] >= 10 && body.bag.clubs[c] <= 400).map((c) => [c, Math.round(body.bag.clubs[c])]));
      await q('insert into bag values ($1,$2,$3) on conflict (user_id) do update set clubs = excluded.clubs, edited = excluded.edited where excluded.edited > bag.edited', [u.id, clubs, Math.min(Math.round(body.bag.edited), now + 60e3)]);
    }
    const rounds = (await q('select id, course, day, at::float8 as at, scores, done, edited::float8 as edited, extra from round where user_id = $1 and not gone', [u.id])).map(({ extra, ...r }) => ({ ...r, ...extra }));
    return json({ user: me(u), rounds, bag: (await q('select clubs, edited::float8 as edited from bag where user_id = $1', [u.id]))[0] || null, refused: sent.length - good.length });
  },

  'GET /board': async (u, { url }) => {
    const c = byId.get(url.searchParams.get('course')), day = url.searchParams.get('day') || ''; if (!c || !/^20\d\d-\d{1,2}-\d{1,2}$/.test(day)) return fail(400, 'Pick a course.');
    const rounds = await q(`select r.user_id as "user", u.name, r.day, r.at::float8 as at, r.scores, r.extra->'nine' as nine, r.extra->'hide' as hide from round r join "user" u on u.id = r.user_id where r.course = $1 and not r.gone and (u.listed is not false or u.id = $2)`, [c.id, u.id]);
    return json({ at: Date.now(), ...boards(rounds, c.pars, day, day.split('-')[0]) });
  },

  // Friends and the rounds they chose to show: friends.ts
  'GET /friends': async (u) => json(await friends.page(u, everyCourse())),
  'POST /friends/add': async (u, { body, request }) => { const r: any = await friends.add(u, body.code, request); return r.status ? fail(r.status, r.message) : json(r); },
  'POST /friends/gone': async (u, { body }) => json(await friends.drop(u, body.id)),
  'POST /friends/code': async (u) => json(await friends.renew(u)),
  'POST /friends/marker': async (u, { body }) => { const r: any = await friends.setMarker(u, body.marker); return r.status ? fail(r.status, r.message) : json(r); },

  // Counting players and sending notifications: players.ts
  'POST /hello': async (u, { body, request }) => { const r = await hello(u, body, request); if (r?.ok && Array.isArray(body.seen)) await seen(body.id, body.seen.filter((x) => typeof x === 'string').slice(0, 10)); return r ? json(r) : fail(400, 'Not counted.'); },
  'POST /replay': async (u, { request }) => json(u ? { on: false } : await replay(request)),
  'GET /push': async () => json({ key: await pushKey() }),
  'POST /push': async (u, { body, request }) => { const r = await setPush(u, body, request); return r ? json(r) : fail(400, 'This browser’s notifications don’t work here.'); },
  'POST /push/phone': async (u, { body, request }) => { const r = await setPhone(u, body, request); return r ? json(r) : fail(400, 'That didn’t work. Try again.'); }, // the iPhone app
  'GET /growth': owner(async (u, { url }) => { const day = url.searchParams.get('day') || ''; return isDay(day) ? json(await Promise.all([growth(u, day), requests.wanted(lists()), ratings(), due(lists())]).then(([g, wanted, ratings, tell]) => ({ ...g, wanted, ratings, tell }))) : fail(400, 'Which day?'); }),
  'POST /growth/seen': owner(async (u, { body }) => { await looked(u, body.at); return json({ ok: true }); }),

  // Messages to everyone: news.ts. Anyone may read them, so they can come from the nearest copy for a minute. ?app=1 is the iPhone app.
  'GET /news': async (u, { url }) => Response.json({ news: await news(url.searchParams.get('app') === '1') }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=60' } }),
  'GET /news/sent': owner(async () => json(await sent())),
  'POST /news/test': owner(async (u, { body }) => { const m = check(body); return m.wrong ? fail(400, m.wrong) : json(await trial(u, m)); }),
  'POST /news': owner(async (u, { body }) => { const m = check(body), r = !m.wrong && await publish(String(body.id), m); return r ? json(r) : fail(400, m.wrong || 'That didn’t work. Try again.'); }),
  'POST /news/gone': owner(async (u, { body }) => (await takeDown(body.id) ? json({ ok: true }) : fail(404, 'No such message.'))),

  // Courses people ask for: requests.ts. The open list comes from Vercel's copy for a day, and only at its one address, so reading it hardly ever wakes the database.
  'POST /request': async (u, { body, request }) => { const r = await requests.ask(body, request); return r.ok ? json(r) : fail(r.status, r.message); },
  'GET /wanted': async (u, { url }) => (url.search ? fail(400, 'Leave off everything after the question mark.') : Response.json({ at: Date.now(), courses: requests.open(await requests.wanted(lists())) }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=86400' } })),
  'POST /wanted/off': owner(async (u, { body }) => { await requests.hide(body.keys, body.off !== false); return json({ ok: true }); }),
  // An email to the people who asked for a course that's in now: courseMail.ts
  'POST /wanted/tell': owner(async (u, { body }) => { const r: any = body.test ? await tryMail(u.email, String(body.id), lists()) : await tell(String(body.id), lists()); return r.wrong ? fail(400, r.wrong) : json(r); }),

  // What players think of the app, asked after a round: ratings.ts
  'POST /rate': async (u, { body, request }) => { const r = await rate(body, request); return r.ok ? json(r) : fail(r.status, r.message); },

  // A round with friends: party.ts. Looking comes from Vercel's copy for ten seconds, so four phones asking at once wake the database once.
  'GET /party': async (u, { url, request }) => { const r = await look(url.searchParams.get('code'), request); return r.status ? fail(r.status, r.message) : Response.json({ group: r.group }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=10' } }); },
  'POST /party': async (u, { body, request }) => { const r = await save(body, ever, request); return r.status ? fail(r.status, r.message) : json({ group: r.group }); },

  'POST /invite': owner(async (u) => {
    const code = Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    await q(`insert into invite values ($1, $2, now() + interval '14 days')`, [code, u.id]); return json({ code, link: `${baseURL}/?invite=${code}` });
  }),
  'GET /members': owner(async () => json({ members: await q('select u.id, u.name, u.email, u.role, count(r.id)::int as rounds from "user" u left join round r on r.user_id = u.id and not r.gone group by u.id order by u.role = \'owner\' desc, u."createdAt" desc limit 300') })),
  'POST /members/reset': owner(async (u, { body }) => {
    const m = (await q('select email from "user" where id = $1', [String(body.id)]))[0], link = m && await resetLink(m.email); return link ? json({ link }) : fail(404, 'No such player.');
  }),
  'POST /members/remove': owner(async (u, { body }) => ((await q(`delete from "user" where id = $1 and role <> 'owner' returning id`, [String(body.id)])).length ? json({ ok: true }) : fail(404, 'No such player.'))),
};
/** What works without logging in. */
const ANYONE = ['GET /me', 'POST /hello', 'POST /replay', 'GET /push', 'POST /push', 'POST /push/phone', 'GET /news', 'GET /party', 'POST /party', 'POST /request', 'GET /wanted', 'POST /rate'];
/** And what never needs to know who's asking, so it doesn't look. */
const NOBODY = ['GET /party', 'POST /party', 'POST /request', 'GET /wanted', 'POST /rate'];
function owner(fn) { return async (u, x) => (u.role === 'owner' ? fn(u, x) : fail(403, 'Only the owner can do that.')); }

/** Roughly where a connection is, usually a city, as Vercel tells us in the request. For the first look at the course list, and never kept. Needs no database. */
export function around(headers) {
  const [lat, lon] = ['latitude', 'longitude'].map((k) => parseFloat(headers.get(`x-vercel-ip-${k}`))); if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return {};
  let city = ''; try { city = decodeURIComponent(headers.get('x-vercel-ip-city') || '').slice(0, 60); } catch { /* the list does without the name */ }
  return { lat: +lat.toFixed(1), lon: +lon.toFixed(1), city };
}
export default async function handle(request) {
  const url = new URL(request.url), path = url.pathname.replace(/^\/api/, '');
  if (request.method === 'GET' && path === '/around') return json(around(request.headers));
  if (!auth) return path === '/me' ? json({ on: false }) : fail(503, 'Accounts aren’t switched on yet.');
  if (path.startsWith('/auth/')) return auth.handler(request);
  // The link in an email about a course. A mail app may press it for them (RFC 8058), and then it doesn't come from the app. Opening it only shows the page with the button.
  if (path === '/request/stop') { const t = url.searchParams.get('t') || ''; if (request.method !== 'POST') return new Response(null, { status: 303, headers: { location: `${baseURL}/email#${/^[\w-]*$/.test(t) ? t : ''}`, 'cache-control': 'no-store' } }); try { return json(await stop(t)); } catch (e) { console.error(e); return fail(500, 'Something went wrong. Try again.'); } }
  const route = routes[`${request.method} ${path}`]; if (!route) return fail(404, 'Nothing here.');
  try {
    const session = NOBODY.includes(`${request.method} ${path}`) ? null : await auth.api.getSession({ headers: request.headers }), u = session?.user || null; if (!u && !ANYONE.includes(`${request.method} ${path}`)) return fail(401, 'Sign in first.');
    let body = {};
    if (request.method === 'POST') {
      if (!(request.headers.get('content-type') || '').startsWith('application/json') || new URL(request.headers.get('origin') || 'x:').host !== url.host) return fail(403, 'That didn’t come from the app.');
      const text = await request.text(); if (text.length > 400e3) return fail(413, 'Too much at once.'); try { body = JSON.parse(text) || {}; } catch { return fail(400, 'Couldn’t read that.'); }
    }
    return await route(u, { url, body, request });
  } catch (e) { console.error(e); return fail(500, 'Something went wrong. Try again.'); }
}
