// Who's playing, and telling the owner about it. A player here is one browser that pressed Just get playing or logged in: a random
// number, the days it opened the app, and how many rounds it started and finished. Nothing in it says who that is.
import { createHmac } from 'node:crypto';
import { baseURL } from './auth.ts';
import { q } from './db.ts';
import { newKeys, send, subscription } from './webpush.ts';
import { mail, settings, token } from './apple.ts';

const DAY = 86400e3, ID = /^[\w-]{20,40}$/, iso = (d) => d.split('-').map((x) => x.padStart(2, '0')).join('-'), whole = (n, most) => (Number.isInteger(n) && n > 0 ? Math.min(n, most) : 0);

export const isDay = (d) => { if (!/^20\d\d-\d{1,2}-\d{1,2}$/.test(d)) return false; const t = Date.parse(iso(d)); return !Number.isNaN(t) && new Date(t).toISOString().startsWith(iso(d)); };

/** Lets the answer go out first. Vercel keeps the function awake for it; anywhere else we just wait. */
export const later = (job) => { const p = job.catch((e) => console.error(e)), v = globalThis[Symbol.for('@vercel/request-context')]?.get?.(); return v?.waitUntil ? void v.waitUntil(p) : p; };

/** Slows down anyone making things up from one connection. The address itself isn't kept, only a scrambled form of it, for an hour or so. */
export const tried = (request, what) => createHmac('sha256', process.env.BETTER_AUTH_SECRET).update(`${what} ${request.headers.get('x-real-ip') || 'none'}`).digest('base64url');
export async function allow(request, what, most, seconds = 3600) {
  await q('delete from tries where until < now()'); return (await q(`insert into tries values ($1, 1, now() + make_interval(secs => $2)) on conflict (who) do update set n = tries.n + 1 returning n`, [tried(request, what), seconds]))[0].n <= most;
}

/** How many visits get recorded in a day, so PostHog's free ones last the month: 5,000 from browsers and 2,500 from phone apps. REPLAYS_PER_DAY and REPLAYS_IPHONE_PER_DAY change it, and 0 is none.
    Four in nine of the website's are kept for people past the first screens, because an ad brings more visitors than there are recordings. */
export const replays = () => { const most = (v, n) => { const k = parseInt(v || String(n), 10); return k > 0 ? k : 0; }, web = most(process.env.REPLAYS_PER_DAY, 90), app = Math.floor(web * 4 / 9); return { first: web - app, app, iphone: most(process.env.REPLAYS_IPHONE_PER_DAY, 60) }; };
export async function replay(u, body, request) {
  const share = ['app', 'iphone'].includes(body.share) ? body.share : 'first', most = replays()[share]; if (!most || u?.role === 'owner' || !(await allow(request, 'replay', 20))) return { on: false }; // the owner's screens have other people in them
  return { on: (await q(`insert into tries values ($1, 1, now() + interval '1 day') on conflict (who) do update set n = tries.n + 1 returning n`, [`replays ${share}`]))[0].n <= most };
}

/* ---------- counting ---------- */
/** What a browser says about itself, checked, or null. */
export function clean(b, now = Date.now()) {
  if (!ID.test(b.id)) return null; const near = (d) => isDay(d) && Date.parse(iso(d)) < now + 1.6 * DAY && Date.parse(iso(d)) > now - 90 * DAY;
  const days = Object.entries(b.days && typeof b.days === 'object' ? b.days : {}).filter(([d, n]) => near(d) && Array.isArray(n)).slice(-90).map(([d, [s, f]]) => [iso(d), whole(s, 20), whole(f, 20)]).filter(([d], i, all) => all.findIndex((x) => x[0] === d) === i); if (!days.length) return null;
  return { id: b.id, days, from: near(b.from) ? iso(b.from) : null, app: b.app === true };
}
/** Someone opened the app. Says whether they're new. */
export async function hello(u, body, request) {
  const p = clean(body); if (!p) return null; if (u?.role === 'owner') { await q('delete from player where id = $1', [p.id]); return { own: true }; } // the owner isn't one of the players
  let fresh = false;
  if (!(await q('update player set last = now(), app = app or $2 where id = $1 returning id', [p.id, p.app])).length) {
    if (!(await allow(request, 'hello', 30))) return null; const first = p.from || p.days[0][0], near = u && p.from && Math.abs(+new Date(u.createdAt) - Date.parse(p.from)) < 2 * DAY;
    const kind = !p.from ? 'early' : !u ? 'guest' : near ? 'account' : 'again'; // early: playing before we counted. again: an account they already had, in another browser
    fresh = !!(await q('insert into player (id, kind, day, app) values ($1,$2,$3,$4) on conflict (id) do nothing returning id', [p.id, kind, first, p.app])).length && kind === 'guest';
  }
  await q('insert into player_day select $1, * from unnest($2::date[], $3::int[], $4::int[]) on conflict (player, day) do update set started = greatest(player_day.started, excluded.started), finished = greatest(player_day.finished, excluded.finished)', [p.id, ...[0, 1, 2].map((i) => p.days.map((d) => d[i]))]);
  if (fresh) await later(newPlayer()); return { ok: true };
}

/** Everything on the owner's growth page. `day` is today where the owner is. */
export async function growth(u, day) {
  const d = iso(day), one = async (text, args = []) => (await q(text, args))[0], NEW = `kind in ('guest','account')`;
  const [n, days, active, back, rounds, accounts, latest, since] = await Promise.all([
    one(`select count(*) filter (where kind <> 'again')::int as all, count(*) filter (where kind = 'early')::int as early, count(*) filter (where app)::int as app, count(*) filter (where ${NEW} and day = $1::date)::int as today,
      count(*) filter (where ${NEW} and day > $1::date - 7)::int as week, count(*) filter (where ${NEW} and day > $1::date - 14 and day <= $1::date - 7)::int as before from player`, [d]),
    q(`select to_char(g, 'YYYY-MM-DD') as day, count(p.id)::int as n from generate_series($1::date - 29, $1::date, '1 day') g left join player p on p.day = g::date and ${NEW} group by g order by g`, [d]),
    one('select count(distinct player) filter (where day > $1::date - 7)::int as week, count(distinct player) filter (where day <= $1::date - 7)::int as before from player_day where day > $1::date - 14', [d]),
    one(`select count(*)::int as of, count(*) filter (where exists (select 1 from player_day x where x.player = p.id and x.day > p.day))::int as n from player p where ${NEW} and p.day <= $1::date - 7`, [d]),
    one('select coalesce(sum(started), 0)::int as started, coalesce(sum(finished), 0)::int as finished from player_day where day > $1::date - 7', [d]),
    one(`select count(*)::int as n from "user" where role <> 'owner'`),
    q(`select * from (select first as at, null as name from player where kind = 'guest' union all select "createdAt", name from "user" where role <> 'owner') x order by at desc limit 12`),
    one(`select to_char(min(first), 'YYYY-MM-DD') as day from player`),
  ]);
  return { at: Date.now(), players: n, days, active, back, rounds, accounts: accounts.n, latest: latest.map((x) => ({ at: +x.at, name: x.name })), since: since.day };
}

/* ---------- the owner's alerts ---------- */
/** How many joined since the owner last had the growth page open. */
export async function unseen(u) {
  return (await q(`with l as (select coalesce((select at from looked where user_id = $1), 'epoch') as at) select (select count(*) from player, l where kind = 'guest' and first > l.at)::int as players, (select count(*) from "user", l where role <> 'owner' and "createdAt" > l.at)::int as accounts`, [u.id]))[0];
}
export const looked = (u, at) => q('insert into looked values ($1, to_timestamp($2 / 1000.0)) on conflict (user_id) do update set at = greatest(looked.at, excluded.at)', [u.id, Math.min(+at || 0, Date.now())]);

/** One alert each while it's quiet. After five in an hour only the round numbers, so a good day, or someone making players up, can't bury the phone. */
export const worth = (n) => n <= 5 || [10, 25, 50, 100].includes(n) || (n > 100 && n % 250 === 0);
async function newPlayer() {
  const n = (await q(`select count(*) filter (where kind = 'guest' and first > now() - interval '1 hour')::int as hour, count(*) filter (where kind in ('guest','account') and first > now() - interval '1 day')::int as day, count(*) filter (where kind <> 'again')::int as all from player`))[0]; if (!worth(n.hour)) return;
  await tell('player', { title: n.hour > 5 ? `${n.hour} new players in the last hour` : 'New player', body: `${n.day === 1 ? 'The first' : `Number ${n.day}`} in the last 24 hours. ${n.all.toLocaleString('en-US')} in all.` });
}
export async function newAccount(name) {
  const n = (await q(`select count(*) filter (where "createdAt" > now() - interval '1 hour')::int as hour, count(*)::int as all from "user" where role <> 'owner'`))[0]; if (!worth(n.hour)) return;
  const who = String(name).replace(/\s+/g, ' ').trim().slice(0, 30) || 'Someone'; // whatever they typed, but not a page of it
  await tell('account', { title: n.hour > 5 ? `${n.hour} new accounts in the last hour` : `${who} made an account`, body: n.all === 1 ? 'That’s the first one besides yours.' : `${n.all.toLocaleString('en-US')} accounts now, besides yours.` });
}
/** To every phone where the owner switched this kind on. */
async function tell(kind, message) {
  const mine = (table) => q(`select p.*, u.id as owner from ${table} p join "user" u on u.id = p.user_id and u.role = 'owner' where $1 = any(p.kinds)`, [kind]), [to, phones] = await Promise.all([mine('push'), mine('phone')]), m = { ...message, tag: kind, open: 'growth' };
  if (to.length) { const n = await unseen({ id: to[0].owner }); await deliver(to, { ...m, badge: n.players + n.accounts }); } await ring(phones, m);
}

/* ---------- phones ---------- */
/** What can be switched on for a phone, and who may. */
const KINDS = { player: 'owner', account: 'owner', news: 'anyone' };
/** The same for the iPhone app, which has friends too. Those need an account. */
const RINGS = { ...KINDS, friends: 'member' };
/** This copy's own pair of keys, made the first time they're needed. */
let mine; const keys = () => (mine ||= (async () => { const k = newKeys(); await q(`insert into secret values ('push', $1) on conflict do nothing`, [JSON.stringify(k)]); return JSON.parse((await q(`select value from secret where name = 'push'`))[0].value); })().catch((e) => { mine = null; throw e; }));
export const pushKey = async () => (await keys()).pub;
const from = baseURL.startsWith('https:') ? baseURL : 'https://localhost';
/** Sends to a lot of phones, 40 at a time, and forgets the ones that turned it off. Says how many took it. */
export async function deliver(to, message, more?) {
  const k = await keys(), line = [...to], gone = []; let took = 0;
  await Promise.all(Array.from({ length: Math.min(40, line.length) }, async () => { for (let p; (p = line.shift());) { const r = await send(p, message, k, from, more); if (r === true) took++; else if (r === 'gone') gone.push(p.endpoint); } }));
  if (gone.length) await q('delete from push where endpoint = any($1)', [gone]); return took;
}
/** Switches kinds on or off for one phone. The list it sends is the whole list, so an empty one forgets the phone. */
export async function setPush(u, body, request) {
  const s = subscription(body.sub), kinds = (Array.isArray(body.kinds) ? body.kinds : []).filter((k, i, all) => Object.hasOwn(KINDS, k) && all.indexOf(k) === i && (KINDS[k] !== 'owner' || u?.role === 'owner')); if (!s) return null;
  if (!kinds.length) { await q('delete from push where endpoint = $1', [s.endpoint]); return { kinds }; } if (!(await allow(request, 'push', 40))) return null;
  const who = kinds.some((k) => KINDS[k] === 'owner') ? u.id : null, home = `https://${new URL(request.url).host}`, had = (await q('select kinds from push where endpoint = $1', [s.endpoint]))[0]; // only the owner's own alerts are tied to an account
  await q('insert into push (endpoint, p256dh, auth, kinds, user_id, home) values ($1,$2,$3,$4,$5,$6) on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, kinds = excluded.kinds, user_id = excluded.user_id, home = excluded.home', [s.endpoint, s.p256dh, s.auth, kinds, who, home]);
  if (who && !had?.kinds.some((k) => KINDS[k] === 'owner')) return { kinds, sent: await deliver([{ ...s, home }], { title: 'Alerts are on', body: 'This is where new players show up.', tag: 'player', open: 'growth' }) === 1 };
  return { kinds };
}

/* ---------- the iPhone app ---------- */
/** Sends to iPhones with the app, and forgets the ones that turned it off or took the app away. Says how many took it. */
export async function ring(phones, message, more?) {
  if (!phones.length) return 0; const { took, gone } = await mail(phones, message, more);
  if (gone.length) await q('delete from phone where token = any($1)', [gone]); return took;
}
/** Switches kinds on or off for one iPhone. The list it sends is the whole list, so an empty one forgets the phone. Someone who isn't signed in only gets the news. */
export async function setPhone(u, body, request) {
  const t = token(body.token), may = { anyone: true, member: !!u, owner: u?.role === 'owner' }, kinds = (Array.isArray(body.kinds) ? body.kinds : []).filter((k, i, all) => Object.hasOwn(RINGS, k) && all.indexOf(k) === i && may[RINGS[k]]); if (!t) return null;
  if (!kinds.length) { await q('delete from phone where token = $1', [t]); return { kinds, ready: !!settings() }; } if (!(await allow(request, 'phone', 40))) return null;
  await q('insert into phone (token, kinds, user_id, test) values ($1,$2,$3,$4) on conflict (token) do update set kinds = excluded.kinds, user_id = excluded.user_id, test = excluded.test', [t, kinds, kinds.some((k) => RINGS[k] !== 'anyone') ? u.id : null, body.test === true]);
  return { kinds, ready: !!settings() };
}
