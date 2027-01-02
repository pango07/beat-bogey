// The page a putting ad opens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page } from './built.ts';
import { phone } from '../lib/core/phone.ts';
const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), all = () => page('/putting'), words = () => all().replace(/<(style|title)[^]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

/** lib/ui/putting.ts reads the address as it loads, by way of count.ts. */
async function ui() { for (const [k, value] of Object.entries({ location: new URL('https://www.beatbogey.com/putting'), document: { referrer: '', cookie: '' }, matchMedia: () => ({ matches: false }) })) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }); return import('../lib/ui/putting.ts'); }

test('each phone gets the page that fits it', async () => {
  const { deviceOf } = await ui(), IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
  for (const [want, ua, touch] of [['iphone', `${IOS} Instagram 455.0.0.0`], ['iphone', `${IOS} [FBAN/FBIOS;FBAV/500.0]`], ['android', 'Mozilla/5.0 (Linux; Android 10; K) Chrome/157.0.0.0 Mobile'], ['desktop', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/27.0 Safari/605.1.15', 5], ['desktop', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)']] as [string, string, number?][]) assert.equal(deviceOf(phone(ua, touch)), want, ua);
});

test('the ad’s tags go along to the website, and its click number doesn’t', async () => {
  const { tags } = await ui(); assert.equal(tags('?utm_source=meta&utm_medium=paid_social&fbclid=abc&friend=BGYK72KM&utm_campaign=beatbogey_socal_rain'), '?utm_source=meta&utm_medium=paid_social&utm_campaign=beatbogey_socal_rain'); assert.equal(tags('?fbclid=abc'), ''); assert.equal(tags(''), '');
});

test('what goes to Meta says which page it is, and a tap on TestFlight is never a lead', () => {
  const count = read('lib/ui/count.ts'); assert.match(count, /putting_landing_viewed: \[\['track', 'PageView'\], \['track', 'ViewContent', \{ content_name: 'putting_landing' \}\]\], testflight_clicked: \[\['trackCustom', 'TestFlightClick'\]\]/); assert.doesNotMatch(count, /'Lead'/);
  assert.match(count, /GOING = \[.*'testflight_clicked'.*\]/, 'it’s sent before they’re gone');
  for (const [, slug] of read('components/putting.tsx').matchAll(/^  \['([a-z_]+)', '[^']+\?'/gm)) assert.match(slug, /^[a-z_]{1,20}$/, 'or clean() drops it');
});

test('without the link there’s no dead button', () => {
  assert.doesNotMatch(all(), /data-get=/); assert.doesNotMatch(all(), /id="stick"/); assert.match(words(), /The iPhone beta isn’t open on this copy/);
});

test('the words keep to what’s true', () => {
  const w = words(); for (const yes of [/Rained out\? Putt a real ball at home\./, /Putting is free\. The golf GPS is free too/, /None of them are saved, and none of them leave your phone/, /iOS 18 or newer/, /on cellular or Wi-Fi/, /Putting is iPhone only for now/]) assert.match(w, yes);
  for (const no of [/—/, /free forever/i, /free (in|during|for everybody)/i, /cost extra/i, /download on the app store/i, /waist high/i]) assert.doesNotMatch(w, no);
});

test('it brings its own small styles, and the cookie banner doesn’t say this page is recorded', () => {
  assert.doesNotMatch(read('app/(putting)/layout.tsx'), /app\.css/); assert.match(all(), /id="cookies"/); assert.doesNotMatch(all(), /cookieTape/);
  const ids = [...all().matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]); assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});
