// The invite to the iPhone app, and how often a free account is offered.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page } from './built.ts';
import { phone } from '../lib/core/phone.ts';
import { BETA, has, invited, opens, soon, step } from '../lib/core/beta.ts';
import { due, shown, TIMES } from '../lib/core/nudge.ts';
const IOS = (os, rest) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`, on = { link: '', test: true };

test('only iPhones that can run the app are invited', () => {
  for (const [yes, ua, touch] of [
    [true, IOS('18_7', 'Version/27.2 Mobile/15E148 Safari/604.1')], [true, IOS('18_5', 'Version/18.5 Mobile/15E148 Safari/604.1')], [true, IOS('18_7', 'Mobile/15E148 [FBAN/FBIOS]')], [true, IOS('18_7', 'Mobile/15E148 Instagram 455.0.0.0')], [true, IOS('18_7', 'Mobile/15E148')],
    [false, IOS('17_6', 'Version/17.6 Mobile/15E148 Safari/604.1')], [false, IOS('16_6', 'Mobile/15E148 [FBAN/FBIOS]')], [false, 'Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS]'],
    [false, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15', 5], [false, 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Mobile Safari/537.36'], [false, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/157.0.0.0', 0],
  ] as [boolean, string, number?][]) assert.equal(invited(phone(ua, touch), on), yes, ua);
});

test('nobody is invited until a build has the link', () => {
  const p = phone(IOS('18_7', 'Version/27.2 Mobile/15E148 Safari/604.1')); assert.equal(invited(p, { link: '', test: false }), false); assert.equal(invited(p, { link: 'https://testflight.apple.com/join/abcd1234', test: false }), true);
  assert.equal(BETA.link, ''); assert.equal(BETA.test, false, 'a build with nothing set'); assert.equal(step(undefined), 'offer'); assert.equal(step('no'), 'offer'); assert.equal(step('flight'), 'flight');
});

test('the website and just playing are always one tap away', () => {
  const all = page('/'), part = all.slice(all.indexOf('<main id="phone"'), all.indexOf('<main id="home"')); for (const id of ['betaOffer', 'betaSteps', 'betaDone', 'phoneWeb', 'phoneSkip']) assert.ok(part.includes(`id="${id}"`), id);
  assert.match(readFileSync(new URL('../lib/ui/phone.ts', import.meta.url), 'utf8'), /'Join the private beta', 'Not now, just play'/); assert.match(readFileSync(new URL('../lib/ui/count.ts', import.meta.url), 'utf8'), /beta_chosen: \['choice'\], beta_step: \['step'\]/);
});

test('a free account is offered three times at most, and no thanks ends it', () => {
  let kept; const seen = []; for (let n = 1; n <= 40; n++) if (due(kept, n)) { seen.push(n); kept = shown(kept, n); } assert.deepEqual(seen, [1, 4, 7]); assert.equal(seen.length, TIMES);
  assert.equal(due({ ...shown(undefined, 1), no: true }, 30), false);
});

test('the first screen says what it is, and only offers an app people can get', () => {
  const all = page('/'), start = all.slice(all.indexOf('<main id="start"'), all.indexOf('<main id="phone"')); assert.match(start, /<b>Beat Bogey is a free golf GPS for your phone/);
  assert.ok(!start.includes('id="indoors"') && !start.includes('id="ways"'), 'no iPhone app without the link');
for (const p of ['same', 'lock', 'home', 'shots', 'friends', 'r10'] as const) assert.ok(soon(p) && !has(p), `${p} reads "Coming next" until TESTFLIGHT_HAS names it`); assert.ok(!soon());
});

test('the button that opens the app takes along what brought them', () => {
  assert.equal(opens(''), 'beatbogey://hi'); assert.equal(opens('&v=01a2b340-ce07-7354-9541-dea45cfd0277.abcde&utm_source=meta&utm_content=no_paywall'), 'beatbogey://hi?v=01a2b340-ce07-7354-9541-dea45cfd0277.abcde&utm_source=meta&utm_content=no_paywall');
  assert.ok(!has('open') && !page('/').includes('beatbogey://'), 'not until the testers have a build that knows it');
});

test('every id is on the page once', () => {
  // The app finds its parts by id. A section of the first screen that takes the scorecard's leaves the scorecard empty.
  const ids = [...page('/').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]); assert.ok(ids.length > 200); assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});
