// Friends: people with an account who gave each other a code, and the rounds they chose to show. docs/FRIENDS.md has the why.
//
// A code works both ways at once: giving it to somebody is saying yes to them. Taking a friend off makes a new code, so the old one can't
// bring them back. Nobody ever sees a round unless its player shared it, and nobody but a friend sees it then.
import { randomInt } from 'node:crypto';
import { q } from './db.ts';
import { allow, later, ring, tried } from './players.ts';
import { tally } from '../lib/core/rounds.ts';
import { LETTERS } from '../lib/core/group.ts';
import { friendCode, LONG, marker } from '../lib/core/friends.ts';
const MOST = 100, GUESSES = 20, no = (status, message) => ({ status, message });

async function codeFor(u, fresh = false) {
  if (!fresh) { const had = (await q('select code from friend_code where user_id = $1', [u.id]))[0]; if (had) return had.code; }
  for (let i = 0; i < 5; i++) {
    const code = Array.from({ length: LONG }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    // Two phones asking at once end up with the same one, unless a new one was asked for.
    const r = (await q(`insert into friend_code (user_id, code) select $1, $2 where not exists (select 1 from friend_code where code = $2) on conflict (user_id) do update set code = ${fresh ? 'excluded.code' : 'friend_code.code'} returning code`, [u.id, code]))[0]; if (r) return r.code;
  }
  throw new Error('No code came free');
}

/** Everything the friends page needs in one call, so a phone can keep it and work with no signal. byId: every course, for its name and pars. */
export async function page(u, byId) {
  const [code, friends, mine, rounds] = await Promise.all([codeFor(u),
    q('select u.id, u.name, m.look as marker from friend f join "user" u on u.id = f.friend_id left join marker m on m.user_id = u.id where f.user_id = $1 order by f.since', [u.id]),
    q('select look from marker where user_id = $1', [u.id]),
    q(`select r.id, r.user_id as "user", r.course, r.day, r.at::float8 as at, r.scores, r.done, r.edited::float8 as edited, r.extra from friend f join round r on r.user_id = f.friend_id
      where f.user_id = $1 and not r.gone and r.extra->'share' = 'true' and r.scores <> '{}' and r.at > $2 order by r.at desc limit 300`, [u.id, Date.now() - 366 * 86400e3])]);
  // Only what a friend needs. Course ratings and what counts for a handicap stay with the player.
  return { at: Date.now(), code, marker: mine[0]?.look ?? null, friends, rounds: rounds.flatMap(({ extra: x, ...r }) => { const c = byId.get(r.course), pars = x.pars || c?.pars; return pars ? [{ ...r, name: c.name, pars, ...(x.nine && { nine: x.nine }), ...(x.from && { from: x.from }), ...(x.note && { note: x.note }) }] : []; }) };
}

/** Friends both ways, from a code. Too many wrong ones from one place and it stops looking. */
export async function add(u, text, request) {
  const code = friendCode(text); if (!code) return no(400, `A friend code is ${LONG} letters and numbers.`);
  const r = (await q('select (select n from tries where who = $2 and until > now()) as n, c.user_id as id, p.name from (select 1) x left join friend_code c on c.code = $1 left join "user" p on p.id = c.user_id', [code, tried(request, 'friend-guess')]))[0];
  if (r.n > GUESSES) return no(429, 'Too many tries. Wait an hour.'); if (!r.id) { await allow(request, 'friend-guess', GUESSES); return no(404, 'Nobody has that code. Check it with your friend.'); }
  if (r.id === u.id) return no(400, 'That’s your own code. Give it to a friend.');
  const full = (await q('select user_id from friend where user_id = any($1) and not (user_id = $2 and friend_id = $3) and not (user_id = $3 and friend_id = $2) group by user_id having count(*) >= $4', [[u.id, r.id], u.id, r.id, MOST])).length; if (full) return no(400, `${MOST} friends is the most there’s room for.`);
  const fresh = await q('insert into friend (user_id, friend_id) values ($1,$2),($2,$1) on conflict do nothing returning 1', [u.id, r.id]);
  if (fresh.length) await later((async () => { await ring(await q(`select token, test from phone where user_id = $1 and 'friends' = any(kinds)`, [r.id]), { title: `${called(u.name)} is your friend now`, body: 'You’ll see the rounds they show you.', tag: 'friends', open: 'friends' }); })());
  return { friend: { id: r.id, name: r.name } };
}

/** A name on a notification: whatever they typed, but one short line of it. */
const called = (name) => String(name).replace(/[\s\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, 30) || 'A friend';
const FRESH = 3 * 86400e3, ENOUGH = 3, A_DAY = 6;
/**
 * Tells friends' iPhones about a round that's finished and shown to them, once for each round. `sent`: what a phone just saved. When several
 * come at once, like a phone that was off for a week, only the newest is worth a buzz. byId: every course, for its name and pars.
 */
export async function finished(u, sent, byId) {
  const done = sent.filter((r) => r.share && r.done && r.at > Date.now() - FRESH && Object.keys(r.scores).length >= ENOUGH && byId.get(r.course)?.name).sort((a, b) => b.at - a.at); if (!done.length) return;
  // Only rounds that are really theirs, as they were saved, and still there.
  const mine = await q(`insert into told (round, user_id) select id, user_id from round where id = any($1) and user_id = $2 and not gone and done and extra->'share' = 'true' on conflict do nothing returning round`, [done.map((r) => r.id), u.id]), r = done.find((x) => mine.some((m) => m.round === x.id)); if (!r) return;
  if ((await q(`select count(*)::int as n from told where user_id = $1 and at > now() - interval '1 day'`, [u.id]))[0].n > A_DAY) return;
  const to = await q(`select p.token, p.test from friend f join phone p on p.user_id = f.friend_id where f.user_id = $1 and 'friends' = any(p.kinds)`, [u.id]); if (!to.length) return;
  const c = byId.get(r.course), pars = r.pars || c.pars, t = pars && tally(r.scores, pars), holes = t && t.thru < pars.length ? ` for ${t.thru} holes` : '';
  await ring(to, { title: `${called(u.name)} finished a round`, body: t ? `${t.total} at ${c.name}${holes}, ${t.over === 0 ? 'even par' : `${Math.abs(t.over)} ${t.over > 0 ? 'over' : 'under'}`}.` : `At ${c.name}.`, tag: 'friends', open: 'friends', id: r.id });
}

/** Off both lists. */
export async function drop(u, id) {
  if ((await q('delete from friend where (user_id = $1 and friend_id = $2) or (user_id = $2 and friend_id = $1) returning 1', [u.id, String(id)])).length) await codeFor(u, true);
  return { ok: true };
}
/** The ball marker friends see by my name. */
export async function setMarker(u, text) {
  const look = marker(text); if (!look) return no(400, 'Pick another marker.');
  await q('insert into marker (user_id, look) values ($1, $2) on conflict (user_id) do update set look = excluded.look', [u.id, look]); return { marker: look };
}
export const renew = async (u) => ({ code: await codeFor(u, true) });
