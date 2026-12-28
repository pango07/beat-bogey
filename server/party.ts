// Rounds that friends share: lib/core/group.ts. Every phone keeps the whole card and this is only where they meet, so losing it loses
// nothing. No accounts: whoever has the code can read the card and change it, like a paper one. It's gone after a week.
//
// The database is the part that costs something, because it only sleeps when nobody asks for five minutes. So a phone says what changed
// and gets the rest back in the same call, and a look without a change comes from Vercel's own copy for a few seconds.
import { q } from './db.ts';
import { allow, tried } from './players.ts';
import { clean, codeOf, flat, merge, type Group } from '../lib/core/group.ts';
const DAYS = 7, GUESSES = 40, no = (status: number, message: string): Answer => ({ status, message }), GONE = no(404, 'No round with that code. Check it with your friend. A shared round is gone after a week.');

/** A card and its version, or why not. */
type Answer = { group?: Group; v?: number; status?: number; message?: string };

/** The card behind a code. Too many wrong codes from one place and it stops looking. */
async function find(code: string, request: Request): Promise<Answer> {
  const r = (await q('select (select n from tries where who = $2 and until > now()) as n, p.body, p.v from (select 1) x left join party p on p.code = $1 and p.until > now()', [code, tried(request, 'party-guess')]))[0];
  if (r.n > GUESSES) return no(429, 'Too many tries. Wait an hour.'); if (r.body) return { group: r.body, v: r.v }; await allow(request, 'party-guess', GUESSES); return GONE;
}
export async function look(text: string, request: Request): Promise<Answer> { const code = codeOf(text); return code ? find(code, request) : GONE; }

/** Puts a phone's copy together with ours and answers with the result. `make` starts a new one. */
export async function save(body, courses, request: Request, now = Date.now()): Promise<Answer> {
  const code = codeOf(body.code), g = clean(body.group, courses, now); if (!code || !g) return no(400, 'That round doesn’t look right.');
  for (let i = 0; i < 8; i++) {
    const had = body.make && !(await q('select 1 from party where code = $1 and until > now()', [code])).length ? null : await find(code, request);
    if (!had) {
      if (!(await allow(request, 'party', 40))) return no(429, 'Too many new rounds from here. Try again in an hour.'); await q('delete from party where until < now()');
      if ((await q(`insert into party (code, body, until) values ($1, $2, now() + make_interval(days => $3)) on conflict do nothing returning code`, [code, g, DAYS])).length) return { group: g }; continue;
    }
    if (had.status) return had; if (had.group.id !== g.id) return no(409, 'That code is taken.'); const all = merge(had.group, g); if (flat(all) === flat(had.group)) return { group: all };
    if ((await q('update party set body = $2, v = v + 1 where code = $1 and v = $3 returning v', [code, all, had.v])).length) return { group: all }; // or another phone got in between: read it again
  }
  return no(503, 'Busy. Try again.');
}
