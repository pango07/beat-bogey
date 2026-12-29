// Courses players ask for. A phone sends its whole list each time, under a random number made for this and nothing else, so asking twice,
// a lost answer and taking one back all come out right. No account, no position, and it isn't tied to the count of players. Someone can add
// an email address, to hear when a course is in: courseMail.ts.
// docs/REQUESTS.md has the why, and what it costs to run.
import { q } from './db.ts';
import { allow } from './players.ts';
import { setMail } from './courseMail.ts';
import { check, keyOf, Known, MOST, rank } from '../lib/core/requests.ts';

const ID = /^[\w-]{20,40}$/;
/** Puts one phone's list in place of the one it sent before. An address can bring ten new phones an hour, so nobody can make up a crowd. */
export async function ask(body, request) {
  if (!ID.test(body.id) || !Array.isArray(body.want)) return { status: 400, message: 'That didn’t work. Try again.' };
  const want = new Map(); for (const r of body.want.slice(0, MOST)) { const c = check(r); if (!c.wrong) want.set(keyOf(c), c); }
  if (want.size && !(await q('select 1 from wish where who = $1 limit 1', [body.id])).length && !(await allow(request, 'wish', 10))) return { status: 429, message: 'Too many requests from here. Try again in an hour.' };
  const list = [...want]; await q(`with gone as (delete from wish where (who = $1 and course <> all($2)) or (who <> $1 and at < now() - interval '1 year'))
    insert into wish (who, course, name, city) select $1, * from unnest($2::text[], $3::text[], $4::text[]) on conflict (who, course) do update set at = now()`, [body.id, list.map(([k]) => k), list.map(([, c]) => c.name), list.map(([, c]) => c.city)]);
  return { ok: true, mail: await setMail(body.id, body.mail, want.size > 0) };
}

/** Everything asked for, most wanted first. `known` is built from the lists this version of the app came with. */
export async function wanted(known) {
  const [rows, off] = await Promise.all([q('select course as key, min(name) as name, min(city) as city, array_agg(who) as who, extract(epoch from max(at))::float8 * 1000 as last from wish group by course order by count(*) desc limit 5000'), q('select course from wish_off')]);
  return rank(rows, known, new Set(off.map((r) => r.course)));
}
export const lists = (ready, waiting) => new Known(ready, waiting.map(([name, city, lat, lon, code]) => ({ name, city, lat, lon, code })));
/** For anyone, and for choosing what to add next: only courses on our own list, under our own names. What people typed stays with the owner. */
export const open = (list) => list.filter((g) => g.listed).slice(0, 500).map(({ name, city, lat, lon, code, players }) => ({ name, city, lat, lon, why: code, players }));

/** Takes something typed off the list, or puts it back. */
export async function hide(keys, off) {
  const k = (Array.isArray(keys) ? keys : []).filter((x) => typeof x === 'string' && x.length < 200).slice(0, 200);
  await q(off ? 'insert into wish_off select unnest($1::text[]) on conflict do nothing' : 'delete from wish_off where course = any($1)', [k]);
}
