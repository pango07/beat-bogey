// "Your course is in", by email, to people who asked for it and left an address. Only the owner's own press sends one: nothing here runs by
// itself. An address is kept beside the phone's requests and nowhere else, no answer ever has one in it, and it goes once there's nothing
// left to tell. docs/REQUESTS.md
import { createHmac, randomBytes } from 'node:crypto';
import { baseURL } from './auth.ts';
import { q, testCopy } from './db.ts';
import { canMail, sendMail } from './mail.ts';
import { mail } from '../lib/core/requests.ts';

/** Where an answer to one goes. Put your own here if you run your own copy. */
const CONTACT = 'hello@beatbogey.com';
/** How many go out for one press. The app stops waiting after 15 seconds, and Resend takes ten a second. */
export const MANY = 25;
/** Private test copies show the whole thing and send nothing. */
const pretend = () => testCopy || process.env.PRETEND_MAIL === '1';
export const canTell = () => canMail || pretend();

const tag = (email, id) => createHmac('sha256', process.env.BETTER_AUTH_SECRET).update(`told ${email} ${id}`).digest('base64url');
const safe = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** What a phone says about its address: a new one, '' to take it back, or nothing at all, which leaves things as they are. Answers whether we have one. */
export async function setMail(who, said, asked) {
  const to = typeof said === 'string' ? (canTell() && asked ? mail(said).toLowerCase() : '') : null;
  if (to) await q(`insert into wish_mail (who, email, stop) values ($1, $2, $3) on conflict (who) do update set at = now(), stop = case when wish_mail.email = excluded.email then wish_mail.stop else excluded.stop end, email = excluded.email`, [who, to, randomBytes(24).toString('base64url')]);
  else if (to === '') await q('delete from wish_mail where who = $1', [who]);
  return (await q('with gone as (delete from wish_mail m where not exists (select 1 from wish w where w.who = m.who)) select exists (select 1 from wish_mail m join wish w on w.who = m.who where m.who = $1) as has', [who]))[0].has; // no requests left, no address
}
/** From the link in the email. It takes the address off every phone that gave it. The requests stay. */
export async function stop(token) { if (/^[\w-]{32}$/.test(token || '')) await q('delete from wish_mail where email = (select email from wish_mail where stop = $1)', [token]); return { ok: true }; }

/** Everything we have an address for, with which course it turned out to be, if that's in, and whether they know. */
async function waiting(known) {
  const rows = (await q('select w.who, w.name, w.city, m.email, m.stop from wish w join wish_mail m on m.who = w.who order by w.at limit 20000')).map((r) => { const m = known.match(r), c = m?.open ? m : null; return { ...r, c, tag: c && tag(r.email, c.id) }; });
  const tags = [...new Set(rows.map((r) => r.tag).filter(Boolean))], told = new Set(tags.length ? (await q('select tag from wish_told where tag = any($1)', [tags])).map((r) => r.tag) : []);
  return rows.map((r) => ({ ...r, done: told.has(r.tag) }));
}
/** One line for each course that's in: the first row of every address that hasn't heard. */
function group(rows) {
  const by = new Map(); for (const r of rows) if (r.c && !r.done) { const g = by.get(r.c.id) || { c: r.c, to: new Map() }; by.set(r.c.id, g); if (!g.to.has(r.email)) g.to.set(r.email, r); } return by;
}

/** The email. Only our own name for the course goes in, never what somebody typed. more: they're waiting for another one too. */
export function letter(c, { more = false, stop: token = '' } = {}) {
  const at = c.city ? ` in ${c.city}` : '', link = `${baseURL}/email#${token}`, home = baseURL, subject = `${c.name} is in Beat Bogey`;
  const say = [`You asked for ${c.name}${at}. It’s in, and ready to play.`, 'Open Beat Bogey the way you usually do. It’s waiting for you on the first screen. Save it before you go, on cellular or Wi-Fi, and it works at the course with no signal.', ...(/\bn$/.test(c.lacks || '') ? ['One thing: the map doesn’t say which hole is which there. Tap each green once and the app remembers.'] : [])];
  const end = 'Something look off at the course? Just reply and tell us.', keep = more ? ['You asked for another course too, so we’re keeping your email address until that one is in. Don’t want that?', 'Take my email address back'] : ['That’s everything you asked for, so we’re deleting your email address. You won’t hear from us again unless you ask.'];
  const p = (t, css = '') => `<p style="margin:0 0 18px;${css}">${t}</p>`, font = 'font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif';
  return { subject, text: [...say, home, end, more ? `${keep[0]} Open this:\n${link}` : keep[0], 'Beat Bogey'].join('\n\n'),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(subject)}</title></head><body style="margin:0;padding:0;background:#fff"><div style="max-width:520px;margin:0 auto;padding:28px 22px;${font};font-size:18px;line-height:1.5;color:#0b1f17">${p('Beat Bogey', 'font-weight:800;font-size:20px')}${say.map((t) => p(safe(t))).join('')}<p style="margin:26px 0"><a href="${safe(home)}" style="display:inline-block;background:#ff6618;color:#0b1f17;font-weight:700;font-size:20px;text-decoration:none;padding:14px 26px;border-radius:12px">Open Beat Bogey</a></p>${p(end)}<p style="margin:26px 0 0;padding-top:16px;border-top:1px solid #d5ddd8;font-size:15px;color:#4a5b53">${safe(keep[0])}${more ? ` <a href="${safe(link)}" style="color:#0b1f17">${keep[1]}</a>` : ''}</p></div></body></html>` };
}

/** For the owner's page: courses that are in, how many people want to hear it, and what they'd get. Never who. */
export async function due(known) {
  if (!canTell()) return []; return [...group(await waiting(known)).values()].map(({ c, to }) => { const { subject, text } = letter(c); return { id: c.id, name: c.name, city: c.city, people: to.size, subject, text }; }).sort((a, b) => b.people - a.people || (a.name < b.name ? -1 : 1));
}
/** Is it really there to play, on the site people will open? */
async function playable(c) { try { return (await fetch(`${c.base ? '' : `${baseURL}/`}${c.base || ''}${c.lib ? 'library' : 'courses'}/${c.id}.json`, { method: 'HEAD', signal: AbortSignal.timeout(5e3) })).ok; } catch { return false; } }

const post = () => (pretend() ? null : (sendMail as any));
const REFUSED = [400, 422]; // Resend's word for an address that can't be one
/**
 * Tells the people waiting for one course. An address is marked as told before its email leaves, so two presses at once, or two phones with
 * the same address, still make one. The mark comes off again only when we know nothing went out. Without `send`, as on a private copy, it
 * goes through all of it and nothing leaves.
 */
export async function tell(id, known, { send = post(), open = playable, gap = 200 } = {}) {
  const rows = await waiting(known), g = (send || canTell()) && group(rows).get(id); if (!g) return { sent: 0, bad: 0, unsure: 0, left: 0 };
  if (send && !(await open(g.c))) return { wrong: 'That course doesn’t open on the site yet, so nothing went out. Try again once it does.' };
  const out = { sent: 0, bad: 0, unsure: 0, left: 0, ...(!send && { pretend: true }) }, all = [...g.to.values()], now = all.slice(0, MANY), done = [], others = (email) => rows.some((r) => r.email === email && !r.done && r.c?.id !== id);
  const one = async (r, once = false) => {
    const { subject, text, html } = letter(g.c, { more: others(r.email), stop: r.stop }), url = `${baseURL}/api/request/stop?t=${r.stop}`;
    try { if (send) await send(r.email, subject, text, { html, reply: CONTACT, key: `course-${r.tag}`, headers: { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }); return 'sent'; }
    catch (e) { console.error(`course mail: ${e.status || e.name}`); if (e.status === 409) return 'sent'; if (REFUSED.includes(e.status)) return 'bad'; if (e.status) return 'left'; return once ? 'unsure' : one(r, true); } // 409: it already went. No answer at all: ask once more, under the same key, and then leave it be
  };
  for (const [i, r] of now.entries()) {
    if (!(await q('insert into wish_told (tag) values ($1) on conflict do nothing returning tag', [r.tag])).length) continue; // somebody else's press got there first
    const how = await one(r); out[how]++; if (how === 'left') { await q('delete from wish_told where tag = $1', [r.tag]); out.left += now.length - i - 1; break; } // Resend is full or down, so the rest wait too
    done.push(r.email); if (send && i < now.length - 1) await new Promise((ok) => setTimeout(ok, gap));
  }
  out.left += all.length - now.length; const over = done.filter((e) => !others(e)); if (over.length) await q('delete from wish_mail where email = any($1)', [over]);
  await q(`delete from wish_told where at < now() - interval '2 years'`); return out;
}
/** The same email, to the owner's own address. It doesn't count for anyone. */
export async function trial(to, id, known, send = post()) {
  const g = group(await waiting(known)).get(id); if (!g) return { wrong: 'Nobody is waiting for that one any more.' }; const { subject, text, html } = letter(g.c); if (send) await send(to, `Test: ${subject}`, text, { html, reply: CONTACT }); return { ok: true, ...(!send && { pretend: true }) };
}
