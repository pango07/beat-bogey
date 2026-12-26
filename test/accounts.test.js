// The API against a real Postgres. Needs an empty one: TEST_DATABASE_URL=postgres://... npm test. Skipped without it.
import test from 'node:test';
import assert from 'node:assert/strict';
const DB = process.env.TEST_DATABASE_URL, B = 'http://localhost:4173';
test('accounts', { skip: !DB && 'no TEST_DATABASE_URL' }, async (t) => {
  Object.assign(process.env, { DATABASE_URL: DB, BETTER_AUTH_SECRET: 'x'.repeat(40) });
  const { pool, TABLES } = await import('../server/db.js'), { auth } = await import('../server/auth.js'), { getMigrations } = await import('better-auth/db/migration'), handle = (await import('../server/app.js')).default;
  for (let i = 0; i < 2; i++) { await (await getMigrations(auth.options)).runMigrations(); await pool.query(TABLES); } // twice: every build runs it
  await pool.query('truncate "user", invite cascade'); t.after(() => pool.end());
  const client = () => { let cookie = ''; return async (method, path, body, headers = {}) => { const r = await handle(new Request(`${B}/api${path}`, { method, headers: { origin: B, cookie, 'x-real-ip': '1.2.3.4', ...(body && { 'content-type': 'application/json' }), ...headers }, body: body && JSON.stringify(body) })); const c = r.headers.getSetCookie().map((x) => x.split(';')[0]); if (c.length) cookie = c.join('; '); return { ...(await r.json().catch(() => ({}))), status: r.status }; }; };
  const [jo, al, no] = [client(), client(), client()], signUp = (c, name, code) => c('POST', '/auth/sign-up/email', { name, email: `${name}@example.com`, password: 'long-enough-1' }, code && { 'x-invite': code });
  const now = Date.now(), round = (id, scores, x) => ({ id, course: 'oak-creek', day: '2026-12-25', at: now, scores, edited: now, ...x });

  await t.test('the first account is the owner, and the rest need an invite', async () => {
    assert.equal((await no('GET', '/me')).first, true); assert.equal((await signUp(jo, 'jo')).status, 200); assert.equal((await jo('GET', '/me')).user.role, 'owner'); assert.equal((await no('GET', '/me')).first, false);
    assert.equal((await signUp(no, 'no')).status, 403); assert.equal((await signUp(no, 'jo')).status, 403, 'and doesn’t say whether an email is taken'); assert.equal((await signUp(no, 'no', 'WRONGCODE1')).status, 403);
    const { code } = await jo('POST', '/invite', {}); assert.equal((await signUp(al, 'al', code.toLowerCase())).status, 200); assert.equal((await al('GET', '/me')).user.role, 'player'); assert.equal((await signUp(no, 'no', code)).status, 403, 'an invite works once');
  });
  await t.test('nothing without signing in, and owner tools are the owner’s', async () => {
    for (const p of ['/board?course=oak-creek&day=2026-12-25', '/members']) assert.equal((await no('GET', p)).status, 401); assert.equal((await no('POST', '/sync', { rounds: [] })).status, 401);
    assert.equal((await al('GET', '/members')).status, 403); assert.equal((await al('POST', '/invite', {})).status, 403); assert.equal((await al('POST', '/members/remove', { id: 'x' })).status, 403);
    await al('POST', '/auth/update-user', { role: 'owner' }); assert.equal((await al('GET', '/me')).user.role, 'player', 'nobody can promote themselves');
    assert.equal((await jo('POST', '/sync', { rounds: [] }, { origin: 'https://evil.example' })).status, 403);
  });
  await t.test('rounds save, newest wins, and stay their owner’s', async () => {
    assert.equal((await jo('POST', '/sync', { rounds: [round('jo-round-1', { 1: 4 }), round('bad', { 1: 4 })] })).refused, 1);
    let r = await jo('POST', '/sync', { rounds: [round('jo-round-1', { 1: 3 }, { edited: now - 5000 })] }); assert.equal(r.rounds.length, 1); assert.equal(r.rounds[0].scores[1], 4);
    r = await jo('POST', '/sync', { rounds: [round('jo-round-1', { 1: 5, 2: 3 }, { edited: now + 5000 })], bag: { clubs: { Driver: 240, Broom: 10 }, edited: now } }); assert.deepEqual(r.rounds[0].scores, { 1: 5, 2: 3 }); assert.deepEqual(r.bag.clubs, { Driver: 240 });
    await al('POST', '/sync', { rounds: [round('jo-round-1', { 1: 1 }, { edited: now + 9000 }), round('al-round-1', { 1: 6 })], gone: ['jo-round-1'] }); r = await jo('POST', '/sync', {}); assert.equal(r.rounds.length, 1); assert.equal(r.rounds[0].scores[1], 5, 'someone else can’t change it');
  });
  await t.test('a round on a course that came off the app still saves, and comes back', async () => {
    const r = await al('POST', '/sync', { rounds: [round('al-round-old', { 1: 5, 18: 4 }, { course: 'coto-north', tee: { rating: 71.2 } })] }); assert.equal(r.refused, 0); assert.deepEqual(r.rounds.find((x) => x.id === 'al-round-old').tee, { rating: 71.2 });
    assert.equal((await al('GET', '/board?course=coto-north&day=2026-12-25')).status, 400); await al('POST', '/sync', { gone: ['al-round-old'] });
  });
  await t.test('leaderboard, hiding, deleting', async () => {
    let b = await al('GET', '/board?course=oak-creek&day=2026-12-25'); assert.deepEqual(b.today.map((x) => x.name), ['jo', 'al']); assert.ok(!JSON.stringify(b).includes('@'), 'no emails on the board');
    assert.equal((await jo('POST', '/auth/update-user', { listed: false })).status, 200); b = await al('GET', '/board?course=oak-creek&day=2026-12-25'); assert.deepEqual(b.today.map((x) => x.name), ['al']); assert.equal((await jo('GET', '/board?course=oak-creek&day=2026-12-25')).today.length, 2);
    await jo('POST', '/sync', { gone: ['jo-round-1'] }); assert.equal((await jo('POST', '/sync', { rounds: [round('jo-round-1', { 1: 4 }, { edited: now + 20000 })] })).rounds.length, 0, 'deleted stays deleted');
  });
  await t.test('a lost password: the owner hands over a link', async () => {
    assert.notEqual((await no('POST', '/auth/request-password-reset', { email: 'al@example.com' })).status, 200);
    const m = (await jo('GET', '/members')).members, id = m.find((x) => x.name === 'al').id, { link } = await jo('POST', '/members/reset', { id }), token = new URL(link).searchParams.get('reset');
    assert.equal((await no('POST', '/auth/reset-password', { newPassword: 'brand-new-pass', token })).status, 200); assert.equal((await al('POST', '/sync', {})).status, 401, 'old sign-ins end');
    assert.notEqual((await no('POST', '/auth/reset-password', { newPassword: 'again-again-1', token })).status, 200, 'the link works once');
    assert.notEqual((await al('POST', '/auth/sign-in/email', { email: 'al@example.com', password: 'long-enough-1' })).status, 200); assert.equal((await al('POST', '/auth/sign-in/email', { email: 'al@example.com', password: 'brand-new-pass' })).status, 200); assert.equal((await al('POST', '/sync', {})).rounds.length, 1);
  });
  await t.test('removing people', async () => {
    const owner = (await jo('GET', '/members')).members.find((x) => x.role === 'owner').id; assert.equal((await jo('POST', '/members/remove', { id: owner })).status, 404); assert.notEqual((await jo('POST', '/auth/delete-user', { password: 'long-enough-1' })).status, 200);
    assert.equal((await al('POST', '/auth/delete-user', { password: 'brand-new-pass' })).status, 200); assert.equal((await jo('GET', '/members')).members.length, 1); assert.equal((await pool.query('select count(*)::int as n from round')).rows[0].n, 1, 'their rounds go too');
  });
  await t.test('the tee and a corrected par travel with a round', async () => {
    const holes = (await import('../public/courses/index.json', { with: { type: 'json' } })).default.find((c) => c.id === 'oak-creek').pars, pars = [...holes]; pars[0] = pars[0] === 4 ? 5 : 4;
    const r = (await jo('POST', '/sync', { rounds: [round('jo-round-2', { 1: 4 }, { tee: { rating: 70.1, slope: 121 }, pars })] })).rounds.find((x) => x.id === 'jo-round-2'); assert.deepEqual(r.tee, { rating: 70.1, slope: 121 }); assert.deepEqual(r.pars, pars);
  });
  await t.test('sign-up open to anyone', async () => {
    assert.equal((await no('GET', '/me')).open, false); process.env.OPEN_SIGNUP = '1'; const kim = client();
    assert.equal((await no('GET', '/me')).open, true); assert.equal((await kim('POST', '/auth/sign-up/email', { name: 'kim', email: 'kim@example.com', password: 'long-enough-1', listed: false })).status, 200);
    const me = (await kim('GET', '/me')).user; assert.equal(me.role, 'player'); assert.equal(me.listed, false); assert.equal((await kim('GET', '/members')).status, 403); process.env.OPEN_SIGNUP = '0';
  });
});
