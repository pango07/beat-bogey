// A notification to one phone: scrambles it so only that phone can read it (RFC 8291), signs who it's from (RFC 8292), and hands it
// to the phone maker's push service. No library: it's Node's own crypto, checked against the example in RFC 8291 in test/push.test.ts.
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';
const b64 = (b) => Buffer.from(b).toString('base64url'), un = (s) => Buffer.from(String(s), 'base64url');

/** The only places a notification is ever sent. An address comes from a stranger's browser, so anything else is refused. */
const SERVICES = /^(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)+push\.apple\.com|([\w-]+\.)+notify\.windows\.com)$/;
/** What a browser hands over when someone turns notifications on, checked, or null. */
export function subscription(s) {
  let u; try { u = new URL(s?.endpoint); } catch { return null; } const p256dh = un(s.keys?.p256dh), auth = un(s.keys?.auth);
  if (u.protocol !== 'https:' || u.port || u.username || !SERVICES.test(u.hostname) || u.href.length > 1200 || p256dh.length !== 65 || p256dh[0] !== 4 || auth.length !== 16) return null;
  return { endpoint: u.href, p256dh: b64(p256dh), auth: b64(auth) };
}
export function newKeys() { const e = createECDH('prime256v1'); e.generateKeys(); return { pub: b64(e.getPublicKey()), key: b64(e.getPrivateKey()) }; }

/** `fixed` is only for the test: the same salt and key give the same answer. */
export function seal(text, { p256dh, auth }, fixed: { key?: string; salt?: string } = {}) {
  const me = createECDH('prime256v1'); if (fixed.key) me.setPrivateKey(un(fixed.key)); else me.generateKeys(); const salt = fixed.salt ? un(fixed.salt) : randomBytes(16), them = un(p256dh), mine = me.getPublicKey();
  const mix = (secret, by, info, n) => Buffer.from(hkdfSync('sha256', secret, by, Buffer.concat(info.map((x) => Buffer.from(x))), n)), root = mix(me.computeSecret(them), un(auth), ['WebPush: info\0', them, mine], 32);
  const c = createCipheriv('aes-128-gcm', mix(root, salt, ['Content-Encoding: aes128gcm\0'], 16), mix(root, salt, ['Content-Encoding: nonce\0'], 12)), size = Buffer.alloc(4); size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([mine.length]), mine, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}

const passes = new Map(); // one signed pass per push service. Apple asks for no more than one new one an hour
export function pass(endpoint, { pub, key }, from, now = Date.now()) {
  const aud = new URL(endpoint).origin, id = `${aud} ${pub} ${from}`, had = passes.get(id); if (had && had.until > now) return had.text;
  const p = un(pub), part = (o) => b64(JSON.stringify(o)), body = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: from })}`;
  const secret = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: key, x: b64(p.subarray(1, 33)), y: b64(p.subarray(33)) } });
  const text = `vapid t=${body}.${b64(sign('sha256', Buffer.from(body), { key: secret, dsaEncoding: 'ieee-p1363' }))}, k=${pub}`; passes.set(id, { text, until: now + 6 * 3600e3 }); return text;
}

/** What the phone gets. The shape is Safari's "declarative" one, so an iPhone can show it even if the app's own code doesn't wake up. */
export const letter = ({ title, body, tag, open, badge }, home) => JSON.stringify({ web_push: 8030, notification: { title, body, navigate: `${home}/?open=${open}`, tag, ...(badge && { app_badge: String(badge) }) }, open });

/** true once it's handed over, 'gone' when that phone has turned them off for good, false when it didn't work this time. */
export async function send(to, message, keys, from, { ttl = 86400, urgency = 'normal' } = {}) {
  try {
    const r = await fetch(to.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000), body: seal(letter(message, to.home), to), headers: { authorization: pass(to.endpoint, keys, from), ttl: String(ttl), urgency, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ...(message.tag && { topic: message.tag }) } });
    if (!r.ok && r.status !== 404 && r.status !== 410) console.error(`push: ${new URL(to.endpoint).hostname} said ${r.status} ${(await r.text().catch(() => '')).slice(0, 200)}`);
    return r.ok ? true : r.status === 404 || r.status === 410 ? 'gone' : false;
  } catch (e) { console.error(`push: ${e.message}`); return false; }
}
