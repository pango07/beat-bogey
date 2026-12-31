// Notifications to the iPhone app, against a stand-in for Apple's service. Who gets one, and when, is in accounts.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { verify } from 'node:crypto';
import { apple } from './apple.ts';
import { letter, mail, pass, settings, token } from '../server/apple.ts';
const un = (s) => Buffer.from(s, 'base64url').toString(), T = (n) => n.repeat(64);

test('without a key nothing is sent', async () => { assert.equal(settings(), null); assert.deepEqual(await mail([{ token: T('a') }], { title: 'x', body: 'y' }), { took: 0, gone: [] }); });
test('signed, addressed and said the way Apple asks', async () => {
  const A = await apple(); try {
    process.env.APPLE_PUSH_KEY = process.env.APPLE_PUSH_KEY.trim().replace(/\n/g, '\\n'); // the way a settings page can keep it
    assert.deepEqual(await mail([{ token: T('a') }, { token: T('b'), test: true }], { title: 'Hi', body: 'There', tag: 'friends', open: 'friends', id: 'round-1' }), { took: 2, gone: [] });
    assert.deepEqual(A.got.map((x) => [x.token[0], x.test]), [['a', false], ['b', true]]); const h = A.got[0].headers, [, head, body, sig] = /^bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(h.authorization);
    assert.deepEqual([h['apns-topic'], h['apns-push-type'], h[':method']], ['com.example.golf', 'alert', 'POST']); assert.ok(+h['apns-expiration'] > Date.now() / 1000);
    assert.deepEqual(JSON.parse(un(head)), { alg: 'ES256', kid: 'MADEUPKEY1' }); assert.equal(JSON.parse(un(body)).iss, 'MADEUPTEAM'); assert.ok(verify('sha256', Buffer.from(`${head}.${body}`), { key: A.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));
    assert.deepEqual(A.got[0].body, { aps: { alert: { title: 'Hi', body: 'There' }, sound: 'default', 'thread-id': 'friends' }, open: 'friends', id: 'round-1' });
    const s = settings(), now = Date.now(), first = pass(s, now); assert.equal(pass(s, now + 30 * 60e3), first, 'the same one for a while'); assert.notEqual(pass(s, now + 50 * 60e3), first, 'and a new one before the hour is up');
  } finally { A.close(); }
});
test('forgets a phone only when Apple says it’s gone', async () => {
  const A = await apple(); try {
    A.dead = T('a'); assert.deepEqual(await mail([{ token: T('a') }, { token: T('b') }], { title: 'x', body: 'y' }), { took: 1, gone: [T('a')] }); A.say = 503; assert.deepEqual(await mail([{ token: T('b') }], { title: 'x', body: 'y' }), { took: 0, gone: [] });
    A.say = 403; A.why = 'InvalidProviderToken'; assert.deepEqual((await mail([{ token: T('b') }], { title: 'x', body: 'y' })).gone, [], 'our mistake, not theirs'); A.say = 400; A.why = 'BadDeviceToken'; assert.deepEqual((await mail([{ token: T('b') }], { title: 'x', body: 'y' })).gone, [T('b')]);
    A.say = 200; const many = Array.from({ length: 300 }, (_, i) => ({ token: i.toString(16).padStart(64, '0') })); assert.equal((await mail(many, { title: 'x', body: 'y' })).took, 300);
  } finally { A.close(); }
  Object.assign(process.env, { APPLE_PUSH_KEY: 'nonsense', APPLE_PUSH_KEY_ID: 'x', APPLE_TEAM_ID: 'y', APPLE_APP_ID: 'z' }); const { HOSTS } = await import('../server/apple.ts'), was = HOSTS.real; HOSTS.real = 'http://127.0.0.1:9'; try { assert.deepEqual(await mail([{ token: T('a') }], { title: 'x', body: 'y' }), { took: 0, gone: [] }, 'a wrong key or no way through doesn’t throw'); } finally { HOSTS.real = was; for (const k of ['APPLE_PUSH_KEY', 'APPLE_PUSH_KEY_ID', 'APPLE_TEAM_ID', 'APPLE_APP_ID']) delete process.env[k]; }
});
test('only a real phone’s name', () => { assert.equal(token(T('A')), T('a')); for (const x of ['', 'a', '../x', T('g'), `${T('a')}/`, null, {}]) assert.equal(token(x), null); assert.ok(!('id' in JSON.parse(letter({ title: 'a', body: 'b', open: 'news' })))); });
