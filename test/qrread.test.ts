// A friend's code in a picture: straight, turned, small, blurred, leaning, in the shade, and with a piece missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { qr } from '../lib/core/qr.ts';
import { find, words } from '../lib/core/qrread.ts';
const LINK = 'https://www.beatbogey.com/?friend=BGYK72KM';

/** A photo of a code: `one` dots to a square, turned, leaning back, with a soft edge, noise and a shadow. */
function photo(text: string, { one = 8, turn = 0, lean = 0, noise = 0, shade = 0, soft = 1, w = 480, h = 640 } = {}) {
  const M = qr(text)!, N = M.length, a = (turn * Math.PI) / 180, g = new Float32Array(w * h); let seed = 7; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const light = (x: number, y: number) => { let X = (x - w / 2) / one, Y = (y - h / 2) / one; const k = 1 / (1 - (lean * Y) / N); X *= k; Y *= k; const u = X * Math.cos(a) + Y * Math.sin(a) + N / 2, v = -X * Math.sin(a) + Y * Math.cos(a) + N / 2; if (u < -4 || v < -4 || u > N + 4 || v > N + 4) return 90 + 40 * Math.sin(x / 9) * Math.cos(y / 13); return u >= 0 && v >= 0 && u < N && v < N && M[Math.floor(v)][Math.floor(u)] ? 25 : 235; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += light(x + ((i + 0.5) / 3 - 0.5) * soft + 0.5, y + ((j + 0.5) / 3 - 0.5) * soft + 0.5); g[y * w + x] = Math.min(255, Math.max(0, (s / 9) * (1 - shade * (x / w)) + (chance() - 0.5) * noise)); }
  return [g, w, h] as const;
}

test('a code in a picture is read back', () => {
  for (const text of ['BGYK 72KM', LINK, `${LINK}&x=${'y'.repeat(50)}`]) assert.equal(find(...photo(text)), text);
  for (const [what, how] of Object.entries({ small: { one: 3 }, big: { one: 12 }, 'turned a little': { turn: 9 }, 'turned more': { turn: 33 }, 'on its side': { turn: 90 }, 'upside down': { turn: 184 }, corner: { turn: 45, one: 7 }, leaning: { lean: 0.25 }, 'leaning and turned': { lean: 0.2, turn: 15 }, noisy: { noise: 90 }, blurred: { soft: 7, one: 8 }, 'in the shade': { shade: 0.7 }, everything: { turn: -12, lean: 0.15, noise: 50, shade: 0.4, soft: 4 } })) assert.equal(find(...photo(LINK, how)), LINK, what);
});

test('broken squares are mended, and a hopeless one is nothing instead of nonsense', () => {
  const M = qr(LINK)!, N = M.length, hurt = (n: number) => { const C = M.map((r) => [...r]); for (let i = 0; i < n; i++) { const c = N - 1 - (i % 4), r = 12 + Math.floor(i / 4); C[r][c] = !C[r][c]; } return C; };
  assert.equal(words(M), LINK); assert.equal(words(hurt(24)), LINK, 'a smudge'); assert.equal(words(M.map((r, y) => r.map((v, x) => (x > 12 && y > 12 ? !v : v)))), null);
});

test('a picture with no code in it', () => {
  const w = 300, h = 300; assert.equal(find(new Uint8Array(w * h).fill(200), w, h), null); assert.equal(find(Array.from({ length: w * h }, (_, i) => (i * 7919) % 251), w, h), null); assert.equal(find(new Uint8Array(0), 0, 0), null);
});

/** The same link as an iPhone draws it: more correction, another pattern, and the capitals and digits packed tighter than the rest. */
const APPLE = `
#######.....###.#.###.#######
#.....#..######.###...#.....#
#.###.#.########...##.#.###.#
#.###.#.#####.##.#.#..#.###.#
#.###.#.#..#...#####..#.###.#
#.....#.###.#..#.#..#.#.....#
#######.#.#.#.#.#.#.#.#######
........#...####.............
#.#####...##..##.#.##.#####..
.#..#..###..#....########...#
#...###.#..#..###...##.......
##..##..##.###.##...####.#.#.
#..##.#..###.##.###......##..
###.##..##..#.#..######.#...#
##.#..####.##.##.#..#..#.##..
.....#.#####.####..##..##..#.
.#######.####.##.##....#.##..
#.####...#.#.#..##.######.#.#
#.#####...###.##.#..##.#..#..
#.#.#..###.##.#.#..##..##..#.
#..#..#..####....#.######.###
........####....#.#.#...#####
#######....#...###.##.#.###..
#.....#.#####..##.###...#..##
#.###.#.#..##..#.#..#####.##.
#.###.#.#...##..#...#..#.####
#.###.#.###..#.####...######.
#.....#...#.##.#..#.#..#.#.#.
#######.#.###.#..#.#.#.####..`;
test('a code an iPhone made', () => { const M = APPLE.trim().split('\n').map((r) => [...r].map((c) => c === '#')); assert.equal(words(M), LINK); });
