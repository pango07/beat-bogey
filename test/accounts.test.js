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
    const r = await al('POST', '/sync', { rounds: [round('al-round-old', { 1: 5, 18: 4 }, { course: 'los-coyotes-lake-valley', tee: { rating: 71.2 } })] }); assert.equal(r.refused, 0); assert.deepEqual(r.rounds.find((x) => x.id === 'al-round-old').tee, { rating: 71.2 });
    assert.equal((await al('GET', '/board?course=los-coyotes-lake-valley&day=2026-12-25')).status, 400); await al('POST', '/sync', { gone: ['al-round-old'] });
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
  await t.test('a round friends share', async () => {
    await pool.query('truncate party, tries'); const names = [], g = { id: 'shared-round-1', course: 'oak-creek', day: '2026-12-25', at: now, players: { 'p-jo': { name: 'Jo', at: now, by: 'phone-jo', t: now } }, scores: { 'p-jo': { 1: [4, now] } } }, copy = (x) => JSON.parse(JSON.stringify(x)), send = (c, x, more) => c('POST', '/party', { code: 'K7RM2P', group: x, ...more });
    assert.equal((await send(no, g)).status, 404, 'a phone that thinks it’s there finds out it isn’t'); let r = await send(no, g, { make: true }); assert.equal(r.status, 200, 'nobody needs an account'); assert.deepEqual(r.group, g); assert.equal((await send(no, g, { make: true })).status, 200, 'the answer got lost, so it asks again');
    assert.equal((await send(no, { ...g, id: 'another-round-9' }, { make: true })).status, 409, 'a code belongs to one round'); const seen = await handle(new Request(`${B}/api/party?code=k7r%20m2p`)); assert.deepEqual((await seen.json()).group, g); assert.match(seen.headers.get('cache-control'), /s-maxage=10/); assert.equal(seen.headers.get('set-cookie'), null);
    const four = Array.from({ length: 4 }, (_, i) => { const x = copy(g); x.players[`pal-${i}`] = { name: `F${i}`, at: now + i + 1, by: `phone-${i}`, t: now + i + 1 }; x.scores[`pal-${i}`] = { [i + 1]: [5, now + i] }; return x; }); assert.deepEqual((await Promise.all(four.map((x) => send(client(), x)))).map((x) => x.status), [200, 200, 200, 200]);
    r = await no('GET', '/party?code=K7RM2P'); assert.equal(Object.keys(r.group.players).length, 5, 'four phones at the same moment, and nothing got lost'); assert.equal(Object.keys(r.group.scores).length, 5); const v = async () => (await pool.query('select v from party')).rows[0].v, was = await v(); await send(no, r.group); assert.equal(await v(), was, 'nothing new, nothing written');
    const off = copy(g); off.players['pal-0'] = { gone: true, t: now + 5000 }; r = await send(no, off); assert.ok(!JSON.stringify(r.group).includes('F0'), 'off the card is off the server'); assert.equal((await send(no, { ...g, course: 'nowhere' })).status, 400); assert.equal((await no('GET', '/party?code=OOO')).status, 404);
    await pool.query(`update party set until = now() - interval '1 minute'`); assert.equal((await no('GET', '/party?code=K7RM2P')).status, 404, 'gone after a week'); assert.equal((await send(no, g)).status, 404); assert.equal((await send(no, { ...g, id: 'another-round-9' }, { make: true })).status, 200, 'and its code is free again');
    for (let i = 0; i < 45; i++) names.push((await no('GET', '/party?code=AAAAAA', null, { 'x-real-ip': '9.9.9.9' })).status); assert.equal(names[0], 404); assert.equal(names.at(-1), 429, 'guessing codes gets stopped'); assert.equal((await no('GET', '/party?code=K7RM2P', null, { 'x-real-ip': '9.9.9.9' })).status, 429, 'also for a good guess'); assert.equal((await no('GET', '/party?code=K7RM2P')).status, 200);
    assert.equal((await no('POST', '/party', { code: 'K7RM2Q', group: g, make: true }, { origin: 'https://evil.example' })).status, 403);
  });
  await t.test('asking for a course', async () => {
    await pool.query('truncate wish, wish_off, tries'); const id = (x) => `made-up-asking-number-${x}`, ask = (x, want, ip = '1.2.3.4', c = no) => c('POST', '/request', { id: id(x), want }, { 'x-real-ip': ip }), n = async () => (await pool.query('select count(*)::int as n from wish')).rows[0].n, W = async () => (await jo('GET', `/growth?day=${new Date().toISOString().slice(0, 10)}`)).wanted, far = { name: 'Nowhere Ranch', city: 'Reno, NV' };
    assert.equal((await ask(1, [far])).status, 200, 'nobody needs an account'); await ask(1, [far]); await ask(1, [far, far]); assert.equal(await n(), 1, 'one phone counts once'); await ask(2, [{ name: 'nowhere rnach golf club', city: 'nevada' }, { name: 'https://example.com', city: '' }]); assert.equal(await n(), 2, 'and a link isn’t a course');
    let w = await W(); assert.deepEqual(w.map((g) => [g.name, g.players, g.listed]), [['Nowhere Ranch', 2, false]]); assert.ok(!JSON.stringify(w).includes('made-up-asking')); await ask(1, []); assert.equal(await n(), 1, 'taking it back'); await ask(1, [far, { name: 'Oak Creek', city: 'Irvine, CA' }]); assert.equal((await W()).length, 1, 'one we have isn’t wanted');
    const open = await handle(new Request(`${B}/api/wanted`)); assert.match(open.headers.get('cache-control'), /s-maxage=86400/); assert.equal((await no('GET', '/wanted?x=1')).status, 400, 'there’s one copy, not one for every address'); assert.deepEqual((await open.json()).courses, [], 'what people typed stays with the owner');
    for (const c of [no, al]) assert.ok([401, 403].includes((await c('POST', '/wanted/off', { keys: w[0].keys })).status)); await jo('POST', '/wanted/off', { keys: w[0].keys }); assert.deepEqual(await W(), []); await jo('POST', '/wanted/off', { keys: w[0].keys, off: false }); assert.equal((await W()).length, 1);
    for (const bad of [{ id: 'x', want: [] }, { id: id(3) }, { want: [far] }]) assert.equal((await no('POST', '/request', bad)).status, 400); assert.equal((await no('POST', '/request', { id: id(3), want: [far] }, { origin: 'https://evil.example' })).status, 403);
    const got = []; for (let i = 0; i < 12; i++) got.push((await ask(100 + i, [far], '9.9.9.9')).status); assert.deepEqual(got.slice(-3), [200, 429, 429], 'one connection can’t make up a crowd'); assert.equal((await ask(100, [far], '9.9.9.9')).status, 200); await ask(50, Array.from({ length: 60 }, (_, i) => ({ name: `Course number ${i}`, city: '' }))); assert.equal((await pool.query('select count(*)::int as n from wish where who = $1', [id(50)])).rows[0].n, 30);
    await pool.query(`update wish set at = now() - interval '2 years'`); await ask(1, [far]); assert.equal(await n(), 1, 'gone after a year');
  });
  await t.test('counting players', async () => {
    const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), today = day(0), id = (x) => `made-up-player-number-${x}`, hi = (c, x, from, days, more) => c('POST', '/hello', { id: id(x), days, ...(from && { from }), ...more }, more?.ip && { 'x-real-ip': more.ip });
    await pool.query('truncate player, tries cascade'); assert.equal((await hi(no, 1, today, { [today]: [1, 0] })).status, 200); await hi(no, 1, today, { [today]: [2, 1] }, { app: true }); await hi(no, 1, today, { [today]: [1, 0] }); // an older one that arrives late changes nothing
    await hi(no, 2, day(9), { [day(9)]: [1, 1], [day(3)]: [1, 0] }); await hi(no, 3, day(8), { [day(8)]: [0, 0] }); await hi(no, 4, null, { [today]: [0, 0] });
    const g = await jo('GET', `/growth?day=${today}`); assert.deepEqual(g.players, { all: 4, early: 1, app: 1, today: 1, week: 1, before: 2 }); assert.equal(g.days.length, 30); assert.deepEqual(g.days.at(-1), { day: today, n: 1 }); assert.equal(g.days.reduce((s, d) => s + d.n, 0), 3);
    assert.deepEqual(g.active, { week: 3, before: 2 }); assert.deepEqual(g.back, { of: 2, n: 1 }); assert.deepEqual(g.rounds, { started: 3, finished: 1 }); assert.equal(g.latest.length, 3); assert.equal(g.since, today); assert.ok(!JSON.stringify(g).includes('@') && !JSON.stringify(g).includes('made-up-player'), 'no emails or numbers on it');
    for (const bad of [{ id: 'x' }, { id: id(5) }, { id: id(5), days: { [today]: 'x' } }, { id: id(5), days: { '2026-13-45': [0, 0] } }, { id: id(5), days: { '2020-01-01': [0, 0] } }, { id: id(5), days: { "2026-1-1'": [0, 0] } }]) assert.equal((await no('POST', '/hello', bad)).status, 400, JSON.stringify(bad));
    const kinds = async () => Object.fromEntries((await pool.query('select id, kind from player')).rows.map((r) => [r.id.split('-').at(-1), r.kind]));
    await al('POST', '/auth/sign-up/email', { name: 'x', email: 'x@example.com', password: 'long-enough-1' }); const kit = client(), { code } = await jo('POST', '/invite', {}); await signUp(kit, 'kit', code); await hi(kit, 6, today, { [today]: [0, 0] }); await hi(kit, 7, day(20), { [day(20)]: [0, 0] }); assert.deepEqual(await kinds(), { 1: 'guest', 2: 'guest', 3: 'guest', 4: 'early', 6: 'account', 7: 'again' });
    assert.equal((await jo('GET', `/growth?day=${today}`)).players.all, 5, 'a second browser isn’t a second player'); assert.equal((await hi(jo, 1, today, { [today]: [0, 0] })).own, true); assert.ok(!(await kinds())[1], 'the owner’s own browser comes off');
    for (const c of [no, kit]) assert.ok([401, 403].includes((await c('GET', `/growth?day=${today}`)).status)); assert.equal((await kit('POST', '/growth/seen', { at: 1 })).status, 403); assert.equal((await kit('GET', '/me')).joined, undefined); assert.equal((await jo('GET', '/growth?day=2026-2-31')).status, 400);
    let j = (await jo('GET', '/me')).joined; assert.deepEqual(j, { players: 2, accounts: 1 }); await jo('POST', '/growth/seen', { at: Date.now() }); j = (await jo('GET', '/me')).joined; assert.deepEqual(j, { players: 0, accounts: 0 });
    let slowed = 0; for (let i = 0; i < 40; i++) if ((await hi(no, 100 + i, today, { [today]: [0, 0] }, { ip: '9.9.9.9' })).status === 400) slowed++; assert.equal(slowed, 10, 'one connection can’t make up a crowd'); assert.equal((await hi(no, 100, today, { [today]: [1, 0] }, { ip: '9.9.9.9' })).status, 200, 'and the ones already here still count'); assert.ok(!(await pool.query('select who from tries')).rows.some((r) => r.who.includes('9.9.9')), 'the address isn’t kept');
  });
  await t.test('alerts on the owner’s phone', async () => {
    const { createECDH, randomBytes } = await import('node:crypto'), { unseal } = await import('./unseal.js'), real = globalThis.fetch, got = []; let say = 201; const phone = createECDH('prime256v1'), auth = randomBytes(16); phone.generateKeys();
    globalThis.fetch = async (u, o) => { got.push({ to: u, ...JSON.parse(unseal(o.body, phone, auth)), headers: o.headers }); return new Response(null, { status: say }); };
    try {
      const sub = { endpoint: 'https://web.push.apple.com/made-up', keys: { p256dh: phone.getPublicKey('base64url'), auth: auth.toString('base64url') } }, day = new Date().toISOString().slice(0, 10), rows = async () => (await pool.query('select kinds, user_id from push')).rows, hi = (x) => no('POST', '/hello', { id: `alert-player-number-${x}`, from: day, days: { [day]: [0, 0] } }, { 'x-real-ip': `7.7.7.${x}` });
      await pool.query('truncate player, tries, push cascade'); assert.equal((await no('GET', '/push')).key.length, 87); assert.equal((await no('GET', '/push')).key, (await jo('GET', '/push')).key, 'one key for good');
      assert.deepEqual((await no('POST', '/push', { sub, kinds: ['player', 'account'] })).kinds, []); assert.deepEqual(await rows(), [], 'only the owner gets these'); assert.equal((await no('POST', '/push', { sub: { ...sub, endpoint: 'https://example.com/' }, kinds: ['player'] })).status, 400);
      const on = await jo('POST', '/push', { sub, kinds: ['player', 'account', 'toString'] }); assert.deepEqual(on, { kinds: ['player', 'account'], sent: true, status: 200 }); assert.equal(got[0].notification.title, 'Alerts are on'); assert.match(got[0].headers.authorization, /^vapid t=/); assert.equal((await jo('POST', '/push', { sub, kinds: ['player', 'account'] })).sent, undefined, 'and says so once');
      got.length = 0; await hi(1); assert.equal(got[0].notification.title, 'New player'); assert.equal(got[0].notification.body, 'The first in the last 24 hours. 1 in all.'); assert.equal(got[0].notification.app_badge, '1'); assert.equal(got[0].open, 'growth'); await hi(1); assert.equal(got.length, 1, 'once each');
      for (let i = 2; i <= 12; i++) await hi(i); assert.deepEqual(got.map((x) => x.notification.title), [...Array(5).fill('New player'), '10 new players in the last hour'], 'a crowd doesn’t bury the phone');
      got.length = 0; const lee = client(), { code } = await jo('POST', '/invite', {}); await signUp(lee, 'lee', code); assert.equal(got[0].notification.title, 'lee made an account'); assert.ok(!JSON.stringify(got).includes('@'));
      await jo('POST', '/push', { sub, kinds: ['account'] }); got.length = 0; await pool.query('truncate player cascade'); await hi(20); assert.equal(got.length, 0, 'switched off'); await jo('POST', '/push', { sub, kinds: ['player'] }); say = 503; got.length = 0; await hi(21); assert.equal((await rows()).length, 1, 'a bad day keeps the phone'); say = 410; await hi(22); assert.deepEqual(await rows(), [], 'a phone that’s gone is forgotten');
    } finally { globalThis.fetch = real; }
  });
  await t.test('messages to everyone who plays', async () => {
    const { createECDH, randomBytes } = await import('node:crypto'), { unseal } = await import('./unseal.js'), real = globalThis.fetch, got = [], phones = {}; let dead = '';
    const phone = (name) => { const e = createECDH('prime256v1'), auth = randomBytes(16); e.generateKeys(); const endpoint = `https://fcm.googleapis.com/fcm/send/${name}`; phones[endpoint] = { name, e, auth }; return { endpoint, keys: { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') } }; };
    globalThis.fetch = async (u, o) => { const p = phones[u]; got.push({ who: p.name, ...JSON.parse(unseal(o.body, p.e, p.auth)) }); return new Response(null, { status: p.name === dead ? 410 : 201 }); };
    try {
      await pool.query('truncate news, push, player, tries cascade'); const [mine, one, two, off] = ['mine', 'one', 'two', 'off'].map(phone), id = 'made-up-message-number-1', m = { id, title: '  New  courses ', body: 'Hawaii has its first nine.\n\n\n\nMore soon.', link: '' }, who = () => got.map((x) => x.who).sort();
      await jo('POST', '/push', { sub: mine, kinds: ['player'] }); assert.deepEqual((await no('POST', '/push', { sub: one, kinds: ['news', 'player'] })).kinds, ['news'], 'anyone may have the news, and nothing else'); await no('POST', '/push', { sub: two, kinds: ['news'] }); await no('POST', '/push', { sub: off, kinds: ['news'] }); await no('POST', '/push', { sub: off, kinds: [] });
      assert.equal((await pool.query('select count(*)::int as n from push where user_id is not null')).rows[0].n, 1, 'only the owner’s own phone is tied to an account'); got.length = 0;
      for (const c of [no, client()]) for (const p of ['/news', '/news/test', '/news/gone']) assert.equal((await c('POST', p, m)).status, 401); const pat = client(), { code } = await jo('POST', '/invite', {}); await signUp(pat, 'pat', code); got.length = 0; for (const p of ['/news', '/news/test', '/news/gone']) assert.equal((await pat('POST', p, m)).status, 403); assert.equal((await pat('GET', '/news/sent')).status, 403);
      for (const bad of [{ title: '' }, { body: ' ' }, { title: 'x'.repeat(61) }, { body: 'x'.repeat(401) }, { link: 'http://example.com' }, { link: 'javascript:alert(1)' }, { link: 'https://a@example.com' }, { id: 'x' }]) assert.equal((await jo('POST', '/news', { ...m, ...bad })).status, 400, JSON.stringify(bad)); assert.equal(got.length, 0, 'nothing has gone to anyone');
      assert.deepEqual(await jo('POST', '/news/test', m), { phones: 1, took: 1, status: 200 }); assert.deepEqual(who(), ['mine']); assert.equal(got[0].notification.title, 'Test: New courses'); assert.deepEqual((await no('GET', '/news')).news, [], 'a try isn’t a message'); got.length = 0;
      dead = 'two'; await jo('POST', '/news', m); await jo('POST', '/news', m); assert.deepEqual(who(), ['one', 'two'], 'once each, and not to the one that switched it off'); assert.equal(got[0].notification.title, 'New courses'); assert.equal(got[0].notification.body, 'Hawaii has its first nine.\n\nMore soon.'); assert.equal(got[0].open, 'news');
      let s = await jo('GET', '/news/sent'); assert.equal(s.list.length, 1); assert.equal(s.list[0].phones, 2); assert.equal(s.list[0].took, 1); assert.equal(s.reach.phones, 1, 'the phone that’s gone is forgotten'); const list = (await no('GET', '/news')).news; assert.deepEqual(Object.keys(list[0]).sort(), ['at', 'body', 'id', 'link', 'title'], 'players don’t see the numbers');
      const day = new Date().toISOString().slice(0, 10), hi = { id: 'news-player-number-1', from: day, days: { [day]: [0, 0] }, seen: [id, id, 'nothing', 5] }; await no('POST', '/hello', hi); await no('POST', '/hello', hi); assert.equal((await jo('GET', '/news/sent')).list[0].seen, 1);
      assert.equal((await jo('POST', '/news/gone', { id })).ok, true); assert.deepEqual((await no('GET', '/news')).news, []); assert.equal((await jo('GET', '/news/sent')).list[0].gone, true);
    } finally { globalThis.fetch = real; }
  });
  await t.test('sign-up open to anyone', async () => {
    assert.equal((await no('GET', '/me')).open, false); process.env.OPEN_SIGNUP = '1'; const kim = client();
    assert.equal((await no('GET', '/me')).open, true); assert.equal((await kim('POST', '/auth/sign-up/email', { name: 'kim', email: 'kim@example.com', password: 'long-enough-1', listed: false })).status, 200);
    const me = (await kim('GET', '/me')).user; assert.equal(me.role, 'player'); assert.equal(me.listed, false); assert.equal((await kim('GET', '/members')).status, 403); process.env.OPEN_SIGNUP = '0';
  });
});
