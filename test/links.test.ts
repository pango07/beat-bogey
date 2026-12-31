// A friend's link: what's in it, and which links an iPhone may open in the app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { friendCode } from '../lib/core/friends.ts';

test('only a friend’s link or putting game opens the app, and only with the settings', async () => {
  const ask = async (team: string, app: string) => { Object.assign(process.env, { APPLE_TEAM_ID: team, APPLE_APP_ID: app }); const r = (await import(`../app/.well-known/apple-app-site-association/route.ts?${team}${app}`)).GET(); assert.match(r.headers.get('content-type')!, /^application\/json/); return (await r.json()).applinks.details; };
  assert.deepEqual(await ask('', ''), []); assert.deepEqual(await ask('MADEUPTEAM', ''), []);
  const [d, ...more] = await ask(' MADEUPTEAM ', 'com.example.golf'); assert.deepEqual(more, []); assert.deepEqual(d.appIDs, ['MADEUPTEAM.com.example.golf']); assert.equal(d.components.length, 2); assert.equal(d.components[0]['/'], '/'); assert.deepEqual(d.components[0]['?'], { friend: '?*' }); assert.equal(d.components[1]['/'], '/'); assert.deepEqual(d.components[1]['?'], { putt: '?*' });
});

test('a code is found in whatever got pasted', async () => {
  Object.assign(globalThis, { location: { origin: 'https://www.beatbogey.com' }, matchMedia: () => ({ matches: false }) }); const { codeIn, linkFor } = await import('../lib/ui/crew.ts');
  for (const s of ['bgyk 72km', 'BGYK72KM', linkFor('BGYK72KM'), `Be my friend on Beat Bogey ${linkFor('BGYK72KM')}`, 'beatbogey://friend?friend=bgyk72km']) assert.equal(codeIn(s), 'BGYK72KM', s);
  for (const s of ['', null, 'K7RM2P', 'https://www.beatbogey.com/?join=K7RM2P', 'https://www.beatbogey.com/?friend=BGYK72KMXX', 'hello there']) assert.equal(codeIn(s), null, String(s)); assert.equal(friendCode('BGYO72KM'), null);
});
