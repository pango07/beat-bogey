// What players think of the app, asked at the end of a round. One line for each browser, under a random number made for this and nothing
// else: no account, no course, no score. Answering again changes the line, so nobody counts twice.
import { q } from './db.js';
import { allow } from './players.js';
import { check } from '../public/core/ratings.js';

/** An address can bring ten new phones an hour, so nobody can make up a crowd. */
export async function rate(body, request) {
  const r = check(body); if (!r) return { status: 400, message: 'That didn’t work. Try again.' };
  if (!(await q('select 1 from rating where who = $1', [r.id])).length && !(await allow(request, 'rate', 10))) return { status: 429, message: 'Too many answers from here. Try again in an hour.' };
  await q(`with gone as (delete from rating where who <> $1 and at < now() - interval '1 year') insert into rating (who, stars, want) values ($1, $2, $3) on conflict (who) do update set stars = excluded.stars, want = excluded.want, at = now()`, [r.id, r.stars, r.want]);
  return { ok: true };
}

/** For the owner's page: how many gave 1, 2, 3, 4 and 5 stars, and how many want which. */
export async function ratings() {
  const [r] = await q(`select ${[1, 2, 3, 4, 5].map((n) => `count(*) filter (where stars = ${n})::int as s${n}`).join(', ')}, count(*) filter (where want = 'app')::int as app, count(*) filter (where want = 'same')::int as same from rating`);
  return { stars: [r.s1, r.s2, r.s3, r.s4, r.s5], app: r.app, same: r.same };
}
