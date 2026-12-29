// Mail through Resend's web API: new passwords, and "your course is in". Off until the Vercel project has RESEND_API_KEY and MAIL_FROM, like "Beat Bogey <hello@beatbogey.com>".
const E = process.env;
export const canMail = !!(E.RESEND_API_KEY && E.MAIL_FROM);
/** more: { html, reply, headers, key }. With a key, Resend sends it once, however often we ask within a day. */
export async function sendMail(to, subject, text, more: { html?: string; reply?: string; headers?: Record<string, string>; key?: string } = {}) {
  const { html, reply, headers, key } = more, r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${E.RESEND_API_KEY}`, 'content-type': 'application/json', ...(key && { 'idempotency-key': key }) }, body: JSON.stringify({ from: E.MAIL_FROM, to: [to], subject, text, ...(html && { html }), ...(reply && { reply_to: reply }), ...(headers && { headers }) }), signal: AbortSignal.timeout(6e3) });
  if (!r.ok) throw Object.assign(new Error(`mail: ${r.status}`), { status: r.status });
}
