// Password mail through Resend's web API. Off until the Vercel project has RESEND_API_KEY and MAIL_FROM, like "Beat Bogey <hello@beatbogey.com>".
const E = process.env;
export const canMail = !!(E.RESEND_API_KEY && E.MAIL_FROM);
export async function sendMail(to, subject, text) {
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${E.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: E.MAIL_FROM, to: [to], subject, text }), signal: AbortSignal.timeout(10e3) });
  if (!r.ok) throw new Error(`mail: ${r.status}`);
}
