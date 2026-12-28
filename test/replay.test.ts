// What a recording of the first screens may hold, and when it ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { page as built } from './built.ts';
const here0 = () => ({ origin: 'https://www.beatbogey.com', pathname: '/' }), listeners = {};
globalThis.location = here0(); globalThis.document = { visibilityState: 'visible', addEventListener(t, f) { listeners[t] = f; }, removeEventListener(t) { delete listeners[t]; } };
const { SHOWN, BLOCK, words, attribute, piece, Tape } = await import('../lib/ui/replay.ts'), here = here0();

/** The ids of what sits right under the body. */
function under(page) {
  const out = [], open = [], empty = new Set(['img', 'input', 'br', 'hr', 'meta', 'link', 'wbr', 'source', 'col']);
  for (const [, end, tag, rest] of page.slice(page.indexOf('<body')).matchAll(/<(\/?)([a-z][a-z0-9-]*)([^>]*)>/g)) {
    if (end) { while (open.length && open.pop() !== tag); continue; } if (open.length === 1) out.push(/ id="([^"]+)"/.exec(rest)?.[1]); if (!empty.has(tag) && !rest.endsWith('/')) open.push(tag);
  } return out.filter(Boolean);
}

test('only the first screen, the guide and the cookie banner are in it', () => {
  assert.equal(BLOCK, 'body > :not(#start):not(#phone):not(#cookies):not(#cookieBox)'); const page = built('/'), top = under(page);
  for (const id of ['start', 'phone', 'cookies', 'cookieBox', 'home', 'library', 'play', 'accountBox', 'scoreBox', 'courseBox', 'roundBox', 'clubsBox', 'growthBox', 'newsBox']) assert.ok(top.includes(id), `${id} sits right under the body, where the rule sees it`);
  for (const id of SHOWN) { const from = page.indexOf(`<main id="${id}"`), part = page.slice(from, page.indexOf('</main>', from)); assert.ok(from > 0); assert.doesNotMatch(part, /<(input|select|textarea|canvas|iframe)/, `nothing to type in on ${id}`); }
});

test('it leaves out rounds, addresses and this browser’s number', () => {
  assert.equal(words('Your 3 rounds are still on this device.'), '**** * ****** *** ***** ** **** *******'); assert.equal(words('No account? Your scores stay in this browser.'), 'No account? Your scores stay in this browser.');
  assert.equal(attribute('href', 'x-safari-https://www.beatbogey.com/?phone=abc&v=0f8e', { tagName: 'A' }), '#'); assert.equal(attribute('src', 'shots/hole.webp?v=2', { tagName: 'IMG' }), 'shots/hole.webp'); assert.equal(attribute('href', 'https://www.beatbogey.com/_next/static/chunks/2g5yf629s0xy6.css', { tagName: 'LINK' }), 'https://www.beatbogey.com/app.css'); assert.equal(attribute('class', 'a?b', { tagName: 'P' }), 'a?b');
  assert.equal(piece({ type: 4, data: { href: 'https://www.beatbogey.com/?fbclid=abc', width: 390 } }, here).data.href, 'https://www.beatbogey.com/');
  for (const [type, source] of [[3, 5], [3, 9], [3, 10], [3, 11], [3, 14], [5], [6], [0], [1]]) assert.equal(piece({ type, data: { source } }, here), null, `${type}, ${source}`); assert.ok(piece({ type: 2, data: {} }, here) && piece({ type: 3, data: { source: 2 } }, here));
});

/** A recorder that does what it's told. */
const rig = () => { const sent = []; let emit, off = 0; const t = new Tape((o) => { emit = o.emit; assert.equal(o.blockSelector, BLOCK); assert.ok(o.maskAllInputs && !o.recordCanvas); return () => { off++; }; }, (p, n, going) => sent.push([p.length, going])); return { t, sent, emit: (e = { type: 3, data: { source: 2 } }) => emit(e), get off() { return off; } }; };
test('it goes when the page does, and ends for good', () => {
  const r = rig(); r.emit({ type: 2, data: {} }); r.emit(); document.visibilityState = 'hidden'; listeners.visibilitychange(); assert.deepEqual(r.sent, [[2, true]]);
  r.emit(); r.t.stop(); assert.deepEqual(r.sent[1], [1, false]); assert.equal(r.off, 1); r.emit(); r.t.flush(); r.t.stop(); assert.equal(r.sent.length, 2); assert.equal(r.off, 1); assert.ok(!listeners.visibilitychange); document.visibilityState = 'visible';
});
test('switching it off throws away what hadn’t gone, and there’s a most', () => {
  const r = rig(); r.emit(); r.t.stop(true); assert.equal(r.sent.length, 0); const big = rig(); big.emit({ type: 2, data: { x: 'a'.repeat(1.9e6) } }); big.emit({ type: 2, data: { x: 'a'.repeat(2e5) } }); assert.deepEqual(big.sent, [[1, false]]); assert.equal(big.off, 1);
});
