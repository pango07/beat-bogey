// Messages from the owner to everyone who plays. They show in the app for all, with or without an account, and as a notification on
// the phones that asked for that. Only the owner's own Send starts one: nothing here runs by itself.
import { q } from './db.ts';
import { deliver, later, ring } from './players.ts';

const line = (v, most) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim() : '').slice(0, most + 1);
export const LONGEST = { title: 60, body: 400 };
/** What the owner wrote, checked: the message, or { wrong: a line to show }. */
export function check(b): { title?: string; body?: string; link?: string; wrong?: string } {
  const m = { title: line(b.title, LONGEST.title).replace(/\s+/g, ' '), body: line(b.body, LONGEST.body), link: line(b.link, 500) }; let u = null;
  if (!m.title || !m.body) return { wrong: 'It needs a title and a message.' }; for (const k of ['title', 'body']) if (m[k].length > LONGEST[k]) return { wrong: `The ${k === 'title' ? 'title' : 'message'} is too long. ${LONGEST[k]} letters at most.` };
  if (m.link) { try { u = new URL(m.link); } catch { /* not one */ } if (u?.protocol !== 'https:' || u.username || !u.hostname.includes('.')) return { wrong: 'The link has to start with https://' }; m.link = u.href; } return m;
}

/** What players see: the last ten, for four months. */
export const news = async () => (await q(`select id, title, body, link, at from news where not gone and at > now() - interval '120 days' order by at desc limit 10`)).map((m) => ({ ...m, at: +m.at }));
/** What the owner sees: every one, how far it got, and who the next one would reach. */
export async function sent() {
  const [list, reach] = await Promise.all([
    q('select n.id, n.title, n.body, n.link, n.at, n.gone, n.phones, n.took, (select count(*) from news_seen s where s.news = n.id)::int as seen from news n order by n.at desc limit 30'),
    q(`select ((select count(*) from push where 'news' = any(kinds)) + (select count(*) from phone where 'news' = any(kinds)))::int as phones, (select count(*) from player where last > now() - interval '30 days')::int as players`)]);
  return { list: list.map((m) => ({ ...m, at: +m.at })), reach: reach[0] };
}
const asNote = (m) => ({ title: m.title, body: m.body.length > 240 ? `${m.body.slice(0, 238).trimEnd()}…` : m.body, tag: 'news', open: 'news' });
/** To the owner's own phones only, to see how it looks. */
export async function trial(u, m) {
  const [to, phones] = await Promise.all(['push', 'phone'].map((t) => q(`select * from ${t} where user_id = $1`, [u.id]))), note = { ...asNote(m), title: `Test: ${m.title}` };
  return { phones: to.length + phones.length, took: (to.length ? await deliver(to, note) : 0) + await ring(phones, note) };
}
/** To everyone. The id comes from the screen it was written on, so a second tap, or a retry with a bad signal, can't send it twice. */
export async function publish(id, m) {
  if (!/^[\w-]{20,40}$/.test(id)) return null; const [to, phones] = await Promise.all(['push', 'phone'].map((t) => q(`select * from ${t} where 'news' = any(kinds)`))), all = to.length + phones.length;
  if ((await q('insert into news (id, title, body, link, phones) values ($1,$2,$3,$4,$5) on conflict do nothing returning id', [id, m.title, m.body, m.link || null, all])).length)
    await later((async () => { const more = { ttl: 3 * 86400 }, took = (await deliver(to, asNote(m), more)) + (await ring(phones, asNote(m), more)); await q('update news set took = $2 where id = $1', [id, took]); })());
  return { ok: true, phones: all };
}
/** Out of the app for everyone. A notification that's already on a phone stays there. */
export const takeDown = async (id) => (await q('update news set gone = true where id = $1 returning id', [String(id)])).length > 0;
/** The app showed it. One browser counts once. */
export async function seen(player, ids) { for (const id of ids) await q('insert into news_seen (news, player) select n.id, p.id from news n, player p where n.id = $1 and p.id = $2 on conflict do nothing', [id, player]); }
