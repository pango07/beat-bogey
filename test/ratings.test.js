// The question at the end of a round. The server's side is in accounts.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, TIMES } from '../public/core/ratings.js';

const el = () => { const cls = new Set(), e = { kids: [], attr: {}, dataset: {}, style: { setProperty() {} }, append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, setAttribute(k, v) { this.attr[k] = String(v); }, classList: { toggle: (c, on) => { cls[on ? 'add' : 'delete'](c); }, contains: (c) => cls.has(c) } }; return e; };
for (const [k, value] of Object.entries({ matchMedia: () => ({ matches: false }), addEventListener() {}, document: { getElementById: el, createElement: el, addEventListener() {} } })) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
const { Ratings, rated } = await import('../public/ui/rate.js');
const all = (e, f) => (typeof e === 'object' && e ? [...(f(e) ? [e] : []), ...(e.kids || []).flatMap((k) => all(k, f))] : []), said = (e) => all(e, (x) => x.textContent).map((x) => x.textContent).join(' | ');
function phone({ kept, iphone = true, on = true } = {}) {
  const store = { rate: kept }, sent = [], io = { up: true }; let nth = 0;
  const r = new Ratings({ store: { get: (k, d) => (store[k] ? JSON.parse(store[k]) : d), set: (k, v) => { store[k] = JSON.stringify(v); } }, newId: () => `made-up-number-for-rate-${++nth}`, on: () => on, iphone: () => iphone, changed() {}, api: async (path, body) => { if (!io.up) throw new Error('no signal'); sent.push([path, body]); } });
  return { r, sent, store, io, off: () => clearTimeout(r.timer) };
}
const star = (card, n) => all(card, (e) => /^\d stars?$/.test(e.attr?.['aria-label']))[n - 1], pick = (card, k) => all(card, (e) => e.dataset?.k === k)[0], next = (card) => all(card, (e) => e.className === 'next')[0];

test('stars first, then the iPhone question, then it never asks again', async () => {
  const a = phone(), c = a.r.card(); assert.equal(next(c).hidden, true, 'one thing at a time'); star(c, 4).onclick(); assert.equal(next(c).hidden, false); assert.equal(star(c, 4).classList.contains('on'), true); assert.equal(star(c, 5).classList.contains('on'), false); star(c, 5).onclick(); pick(c, 'app').onclick(); assert.match(said(c), /Thanks/); a.off();
  await a.r.send(); assert.deepEqual(a.sent, [['/rate', { id: 'made-up-number-for-rate-1', stars: 5, want: 'app' }]], 'both answers in one call, and nothing about the round'); await a.r.send(); assert.equal(a.sent.length, 1); assert.equal(a.r.card(), null); assert.equal(phone({ kept: a.store.rate }).r.card(), null);
});
test('someone who never answers is left alone, and nothing about them goes out', async () => {
  const a = phone(); for (let i = 0; i < TIMES; i++) assert.ok(a.r.card()); assert.equal(a.r.card(), null); await a.r.send(); assert.equal(a.sent.length, 0); assert.equal(a.r.d.id, '');
});
test('someone who only gave stars gets just the other question next time', () => {
  const a = phone(); star(a.r.card(), 3).onclick(); a.off(); const c = a.r.card(); assert.equal(star(c, 1), undefined); assert.equal(next(c).hidden, false);
});
test('an Android phone is only asked for stars, and a copy without a database asks nothing', () => {
  const a = phone({ iphone: false }), c = a.r.card(); star(c, 5).onclick(); a.off(); assert.equal(next(c).hidden, true); assert.match(said(c), /Thanks/); assert.equal(a.r.card(), null); assert.equal(phone({ on: false }).r.card(), null);
});
test('with no signal the answer waits on the phone, even through a restart', async () => {
  const a = phone(); a.io.up = false; star(a.r.card(), 2).onclick(); a.off(); await a.r.send(); assert.equal(a.sent.length, 0); const b = phone({ kept: a.store.rate }); await b.r.send(); assert.deepEqual(b.sent[0][1], { id: 'made-up-number-for-rate-1', stars: 2, want: null });
});
test('the home screen app is still the same phone', () => {
  const a = phone(); assert.equal(a.r.bag(), undefined); star(a.r.card(), 4).onclick(); a.off(); const bag = JSON.parse(JSON.stringify(a.r.bag())), b = phone(); b.r.adopt(bag); assert.equal(b.r.d.id, a.r.d.id); assert.equal(b.r.d.stars, 4); assert.equal(b.r.d.shown, 1); b.r.adopt({ ...bag, id: 'some-other-number-000000' }); assert.equal(b.r.d.id, a.r.d.id);
  const c = phone(); for (const bad of [null, {}, { id: '<script>', stars: 5, shown: 1 }, { ...bag, stars: 9 }]) c.r.adopt(bad); assert.equal(c.r.d.id, ''); assert.equal(c.r.d.shown, 0); const d = phone(); d.r.adopt({ id: '', shown: 99 }); assert.equal(d.r.d.shown, TIMES, 'asked often enough in the browser');
});
test('what counts as an answer', () => {
  const id = 'made-up-number-for-rate-1'; assert.deepEqual(check({ id, stars: 5, want: 'same', course: 'x' }), { id, stars: 5, want: 'same' }); assert.equal(check({ id, stars: 1, want: 'maybe' }).want, null); for (const bad of [undefined, {}, { id }, { id, stars: 0 }, { id, stars: 6 }, { id, stars: '5' }, { id: 'x', stars: 5 }]) assert.equal(check(bad), null);
});
test('the owner’s page adds it up', () => {
  const t = said(rated({ stars: [1, 0, 0, 1, 2], app: 3, same: 1 })); assert.match(t, /3\.8 \| of 5 stars, from 4 players/); assert.match(t, /75% of the 4 who answered/); assert.match(said(rated({ stars: [0, 0, 0, 0, 0], app: 0, same: 0 })), /Nobody has answered yet/); assert.match(said(rated({ stars: [0, 0, 0, 0, 1], app: 0, same: 0 })), /Nobody has answered this one yet/); assert.equal(rated(undefined), '', 'a page saved before this existed');
});
test('the privacy page says it', () => { const t = readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8'); assert.match(t, /id="rating"/); assert.match(t, /one to five stars/); });
