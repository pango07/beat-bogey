// What you pick before a round: which nine, and where you start. No browser APIs: the server uses this file too, and it moves to Kotlin with core/.
//
// A round, and a card friends share, keeps { nine?: 1 front or 2 back, from?: the hole you start on }. Both are left out when they're the usual,
// so a round from before this existed is all 18 from hole 1. Only a course with 18 holes has nines. docs/SETUP.md has the rest.

/** Checked and trimmed: what's left is worth keeping. */
export function neat(p, n) {
  const nine = n === 18 && (p?.nine === 1 || p?.nine === 2) ? p.nine : 0, a = nine === 2 ? 10 : 1, b = nine === 1 ? 9 : n;
  return { ...(nine && { nine }), ...(Number.isInteger(p?.from) && p.from > a && p.from <= b && { from: p.from }) };
}
/** The first and last hole being played. A score outside the nine means they played on, so then it's the whole course. */
export function span(p, n, ...scores) {
  const { nine } = neat(p, n); if (!nine) return [1, n]; const [a, b] = nine === 1 ? [1, 9] : [10, 18];
  return scores.some((s) => Object.keys(s || {}).some((h) => +h < a || +h > b)) ? [1, n] : [a, b];
}
/** The holes in the order they get played: from where you start to the last one, then round to the ones before it. */
export function order(p, n, ...scores) {
  const [a, b] = span(p, n, ...scores), first = neat(p, n).from || (p?.nine === 2 && n === 18 ? 10 : a), at = first >= a && first <= b ? first : a;
  return Array.from({ length: b - a + 1 }, (_, i) => a + ((at - a + i) % (b - a + 1)));
}
/** 1 or 2 for a round that's only a nine, or 0. */
export const half = (p, n, ...scores) => { const [a, b] = span(p, n, ...scores); return b - a + 1 === n ? 0 : a === 1 ? 1 : 2; };
export const NINES = ['', 'front 9', 'back 9'];
/** The same round with the other nine added. It still starts where it started. */
export const extend = (p, n) => { const { from } = neat(p, n), a = from || (p?.nine === 2 ? 10 : 1); return a > 1 ? { from: a } : {}; };
/** How much of it a round covers, in a few words, or '' for all of the course. */
export function part(r, n) {
  const [a, b] = span(r, n, r.scores), k = Object.keys(r.scores).length, name = NINES[half(r, n, r.scores)];
  return k === b - a + 1 ? name : name ? `${k} of the ${name}` : k === 1 ? '1 hole' : `${k} holes`;
}
