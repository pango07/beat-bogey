// Notifications to phones: the scrambling, the signature, and where they may go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { seal, pass, newKeys, subscription, letter } from '../server/webpush.js';
import { unseal } from './unseal.js';
const un = (s) => Buffer.from(s, 'base64url');

test('scrambles exactly like the example in RFC 8291', () => {
  const phone = createECDH('prime256v1'); phone.setPrivateKey(un('q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94'));
  const got = seal('When I grow up, I want to be a watermelon', { p256dh: phone.getPublicKey('base64url'), auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { key: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', salt: 'DGv6ra1nlYgDCS1FRnbzlw' });
  assert.equal(got.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('a phone can read it, and two are never the same', () => {
  const phone = createECDH('prime256v1'), auth = randomBytes(16); phone.generateKeys(); const to = { p256dh: phone.getPublicKey('base64url'), auth: auth.toString('base64url') }, text = 'New player · ⛳ '.repeat(20);
  const [a, b] = [seal(text, to), seal(text, to)]; assert.equal(unseal(a, phone, auth), text); assert.equal(unseal(b, phone, auth), text); assert.notDeepEqual(a, b); assert.throws(() => unseal(a, phone, randomBytes(16)));
});

test('signed so the push service knows who sent it', () => {
  const k = newKeys(), now = 1.8e12, text = pass('https://web.push.apple.com/abc', k, 'https://example.com', now), [, h, b, s, pub] = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(text); assert.equal(pub, k.pub);
  const p = un(pub), key = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: p.subarray(1, 33).toString('base64url'), y: p.subarray(33).toString('base64url') } }); assert.ok(verify('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }, un(s)));
  assert.deepEqual(JSON.parse(un(b)), { aud: 'https://web.push.apple.com', exp: 1.8e9 + 12 * 3600, sub: 'https://example.com' }); assert.equal(pass('https://web.push.apple.com/xyz', k, 'https://example.com', now + 3600e3), text, 'the same one for hours'); assert.notEqual(pass('https://web.push.apple.com/xyz', k, 'https://example.com', now + 7 * 3600e3), text);
});

test('only goes to real push services', () => {
  const phone = createECDH('prime256v1'); phone.generateKeys(); const keys = { p256dh: phone.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') }, ok = (endpoint, k = keys) => !!subscription({ endpoint, keys: k });
  for (const u of ['https://web.push.apple.com/QGk', 'https://fcm.googleapis.com/fcm/send/abc:def', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(ok(u), u);
  for (const u of ['http://web.push.apple.com/x', 'https://push.apple.com.evil.example/x', 'https://evil.example/?web.push.apple.com', 'https://localhost/x', 'https://169.254.169.254/latest', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'https://xfcm.googleapis.com/x', 'nonsense', undefined]) assert.ok(!ok(u), String(u));
  assert.ok(!ok('https://fcm.googleapis.com/x', { ...keys, auth: 'short' })); assert.ok(!ok('https://fcm.googleapis.com/x', { ...keys, p256dh: 'short' })); assert.equal(subscription(null), null); assert.equal(subscription({ endpoint: 'https://fcm.googleapis.com/x' }), null);
});

test('the phone shows it, and a tap opens the right screen', async () => {
  const on = {}, shown = [], did = []; let open = [{ postMessage: (m) => did.push(m), focus: async () => did.push('focus') }], badge = 0;
  const self = { addEventListener: (t, f) => (on[t] = f), registration: { showNotification: async (t, o) => { shown.push([t, o]); } }, clients: { matchAll: async () => open, openWindow: async (u) => did.push(u) } };
  vm.runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, caches: {}, fetch() {}, location: new URL('https://golf.test/'), URL, navigator: { setAppBadge: async (n) => { badge = n; } }, Response, console });
  const run = (t, e) => { let p; on[t]({ ...e, waitUntil: (x) => (p = x) }); return p; }, text = letter({ title: 'New player', body: 'That’s 3 today.', tag: 'player', open: 'growth', badge: 3 }, 'https://golf.test');
  await run('push', { data: { json: () => JSON.parse(text) } }); assert.equal(shown[0][0], 'New player'); assert.equal(shown[0][1].body, 'That’s 3 today.'); assert.equal(badge, 3); assert.equal(JSON.parse(text).notification.navigate, 'https://golf.test/?open=growth');
  await run('push', { data: null }); assert.equal(shown[1][0], 'Beat Bogey', 'it always shows something, or an iPhone takes the permission away');
  const tap = (data) => run('notificationclick', { notification: { data, close() {} } }); await tap(shown[0][1].data); assert.equal(did[0].open, 'growth'); assert.equal(did[1], 'focus'); open = []; did.length = 0; await tap(shown[0][1].data); await tap({ open: 'https://evil.example' }); assert.deepEqual(did, ['/?open=growth', '/']);
});
