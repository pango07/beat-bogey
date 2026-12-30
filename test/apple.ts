// Stands in for Apple's push service, on this computer only: writes down what it's sent.
import { generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http2';
export async function apple() {
  const { HOSTS } = await import('../server/apple.ts'), real = { ...HOSTS }, { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' }), got: any[] = [], io: any = { got, dead: '', say: 200, publicKey };
  const serve = (test) => new Promise<any>((ok) => { const s = createServer(); s.on('stream', (r, h) => { let t = ''; r.on('data', (d) => { t += d; }).on('end', () => { const token = String(h[':path']).split('/').pop(); got.push({ token, test, headers: h, body: JSON.parse(t) }); const bad = token === io.dead ? 410 : io.say; r.respond({ ':status': bad }); r.end(bad === 200 ? '' : JSON.stringify({ reason: bad === 410 ? 'Unregistered' : io.why || 'InternalServerError' })); }); }); s.listen(0, '127.0.0.1', () => ok(s)); });
  const [a, b] = [await serve(false), await serve(true)]; HOSTS.real = `http://127.0.0.1:${a.address().port}`; HOSTS.test = `http://127.0.0.1:${b.address().port}`;
  const names = ['APPLE_PUSH_KEY', 'APPLE_PUSH_KEY_ID', 'APPLE_TEAM_ID', 'APPLE_APP_ID']; Object.assign(process.env, { APPLE_PUSH_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }), APPLE_PUSH_KEY_ID: 'MADEUPKEY1', APPLE_TEAM_ID: 'MADEUPTEAM', APPLE_APP_ID: 'com.example.golf' });
  io.off = () => { for (const n of names) delete process.env[n]; }; io.close = () => { io.off(); Object.assign(HOSTS, real); a.close(); b.close(); }; return io;
}
