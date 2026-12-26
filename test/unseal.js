// Reads a notification the way a phone does, for the tests.
import assert from 'node:assert/strict';
import { createDecipheriv, hkdfSync } from 'node:crypto';
export function unseal(body, phone, auth) {
  const salt = body.subarray(0, 16), them = body.subarray(21, 21 + body[20]), text = body.subarray(21 + body[20]), mix = (s, by, i, n) => Buffer.from(hkdfSync('sha256', s, by, Buffer.concat(i.map((x) => Buffer.from(x))), n));
  const root = mix(phone.computeSecret(them), auth, ['WebPush: info\0', phone.getPublicKey(), them], 32), d = createDecipheriv('aes-128-gcm', mix(root, salt, ['Content-Encoding: aes128gcm\0'], 16), mix(root, salt, ['Content-Encoding: nonce\0'], 12));
  d.setAuthTag(text.subarray(-16)); const out = Buffer.concat([d.update(text.subarray(0, -16)), d.final()]); assert.equal(out.at(-1), 2); return out.subarray(0, -1).toString();
}
