// Friend codes, and the words somebody adds to a round. No browser APIs: the server uses this file too.
import { LETTERS } from './group.ts';
/** Longer than the code for a shared card, so the two can't be mixed up, and there are too many to guess. */
export const LONG = 8, NOTE = 140;
/** What somebody typed, as a friend code, or null. */
export const friendCode = (s) => { const c = String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === LONG && [...c].every((x) => LETTERS.includes(x)) ? c : null; };
/** One line, without anything that hides or turns the text around, or ''. */
export const noteOf = (s) => (typeof s === 'string' ? [...s.replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, NOTE).join('').trim() : '');

/** What stands by a player's name instead of a photo: a color and a mark, like "sky-star". Anything else is null. */
export const COLORS = ['peach', 'yellow', 'sky', 'pink', 'lime', 'white'], MARKS = ['letter', 'star', 'flag', 'bolt', 'heart', 'ring'];
export const marker = (t) => { const [c, m, ...more] = typeof t === 'string' ? t.split('-') : []; return COLORS.includes(c) && MARKS.includes(m) && !more.length ? `${c}-${m}` : null; };
