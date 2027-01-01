// A notification to an iPhone app. Apple wants one connection for many of them (HTTP/2, which fetch doesn't do) and a pass signed with
// the key from the developer account. No library: it's Node's own http2 and crypto. Without a key in the settings nothing is sent.
import { createPrivateKey, sign } from 'node:crypto';
import { connect } from 'node:http2';

const E = process.env, b64 = (b) => Buffer.from(b).toString('base64url');
/** The key file's text. A settings page may have flattened its lines. */
const pem = (s = '') => { const body = s.replace(/\\n/g, '\n').replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, ''); return body && `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`; };
export const settings = () => (E.APPLE_PUSH_KEY && E.APPLE_PUSH_KEY_ID && E.APPLE_TEAM_ID && E.APPLE_APP_ID ? { key: pem(E.APPLE_PUSH_KEY), id: E.APPLE_PUSH_KEY_ID.trim(), team: E.APPLE_TEAM_ID.trim(), app: E.APPLE_APP_ID.trim() } : null);
/** Apple's name for one app on one phone. */
export const token = (t) => (typeof t === 'string' && /^([0-9a-f]{2}){32,100}$/i.test(t) ? t.toLowerCase() : null);

let had: { text: string; until: number; id: string } | null = null;
/** Good for an hour, and Apple turns away anyone who makes new ones more often than every 20 minutes. */
export function pass({ key, id, team }, now = Date.now()) {
  if (had && had.until > now && had.id === id + team) return had.text;
  const part = (o) => b64(JSON.stringify(o)), body = `${part({ alg: 'ES256', kid: id })}.${part({ iss: team, iat: Math.floor(now / 1000) })}`;
  had = { text: `${body}.${b64(sign('sha256', Buffer.from(body), { key: createPrivateKey(key), dsaEncoding: 'ieee-p1363' }))}`, until: now + 40 * 60e3, id: id + team }; return had.text;
}

/** What the phone gets. `open` and `id` say what a tap opens, and `screen` which screen of the app, for a message that has one. */
export const letter = ({ title, body, tag, open, id, screen }: any) => JSON.stringify({ aps: { alert: { title, body }, sound: 'default', ...(tag && { 'thread-id': tag }) }, open, ...(id && { id }), ...(screen && { screen }) });

/** The phone won't take any more: the app is gone, or that was never its name. */
const GONE = ['Unregistered', 'BadDeviceToken', 'DeviceTokenNotForTopic', 'ExpiredToken'];
/** Where they go. Only the tests change it. */
export const HOSTS = { real: 'https://api.push.apple.com', test: 'https://api.sandbox.push.apple.com' };

function one(line, to, message, s, ttl): Promise<true | false | 'gone'> {
  return new Promise((ok) => {
    let status = 0, text = ''; const wrong = (e) => { console.error(`apple push: ${e.message}`); ok(false); };
    try {
      const r = line.request({ ':method': 'POST', ':path': `/3/device/${to.token}`, authorization: `bearer ${pass(s)}`, 'apns-topic': s.app, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(Date.now() / 1000) + ttl) });
      r.setTimeout(8000, () => { r.close(); ok(false); }); r.on('response', (h) => { status = h[':status']; }); r.on('data', (d) => { text += d; }); r.on('error', wrong);
      r.on('end', () => { if (status === 200) return ok(true); let why = ''; try { why = JSON.parse(text).reason; } catch { /* it said nothing */ } if (status === 410 || GONE.includes(why)) return ok('gone'); console.error(`apple push: ${status} ${why}`); ok(false); });
      r.end(letter(message));
    } catch (e) { wrong(e); }
  });
}
/** Sends to a lot of phones, 40 at a time. Says how many took it, and which ones to forget. */
export async function mail(phones, message, { ttl = 86400 } = {}) {
  const s = settings(), gone: string[] = []; let took = 0; if (!s) return { took, gone };
  for (const test of [false, true]) {
    const rest = phones.filter((p) => !!p.test === test); if (!rest.length) continue;
    const line = connect(HOSTS[test ? 'test' : 'real']); line.on('error', (e) => console.error(`apple push: ${e.message}`));
    await Promise.all(Array.from({ length: Math.min(40, rest.length) }, async () => { for (let p; (p = rest.shift());) { const r = await one(line, p, message, s, ttl); if (r === true) took++; else if (r === 'gone') gone.push(p.token); } }));
    line.close();
  }
  return { took, gone };
}
