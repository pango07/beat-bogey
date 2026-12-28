// A QR code for a short link, so a friend can point their camera at your phone. Plain text up to 106 characters, the size where
// a code is still one piece (versions 1 to 5, error correction L). No browser APIs. The standard is ISO/IEC 18004.
const FITS = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]]; // bytes for the text, and bytes for repairs
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

/** The repair bytes (Reed-Solomon). */
function repairs(data, n) {
  let g = [1]; for (let i = 0; i < n; i++) g = [...g, 0].map((v, k) => v ^ times(g[k - 1] || 0, EXP[i]));
  const r = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((v, k) => { r[i + k] ^= times(v, f); }); } return r.slice(data.length);
}
/** Rows of true (dark) and false, without the white edge a code needs around it. Null when the text is too long. */
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)], v = FITS.findIndex(([d]) => bytes.length + 2 <= d) + 1; if (!v) return null; const [room, fix] = FITS[v - 1], size = 17 + 4 * v;
  const bits = []; const add = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); }; add(4, 4); add(bytes.length, 8); for (const b of bytes) add(b, 8); add(0, Math.min(4, room * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236);
  const stream = [...data, ...repairs(data, fix)].flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1));

  const M = Array.from({ length: size }, () => Array(size).fill(null)), set = (r, c, on) => { if (r >= 0 && c >= 0 && r < size && c < size) M[r][c] = !!on; };
  for (const [r, c] of [[0, 0], [0, size - 7], [size - 7, 0]]) for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const e = Math.max(Math.abs(i - 3), Math.abs(j - 3)); set(r + i, c + j, e === 3 || e < 2); } // the three corners
  if (v > 1) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(size - 7 + i, size - 7 + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  // Which correction and pattern it uses: L is 01 and we always take pattern 0. Written twice.
  let f = 0b01000 << 10; for (let i = 14; i >= 10; i--) if ((f >> i) & 1) f ^= 0x537 << (i - 10); f = ((0b01000 << 10) | f) ^ 0x5412; const bit = (i) => (f >> i) & 1;
  for (let i = 0; i < 15; i++) { set(i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, 8, bit(i)); set(8, i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i, bit(i)); } set(size - 8, 8, true);
  let n = 0; for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) { if (right === 6) right--; for (let k = 0; k < size; k++) for (const c of [right, right - 1]) { const r = up ? size - 1 - k : k; if (M[r][c] === null) M[r][c] = !!((stream[n++] || 0) ^ ((r + c) % 2 === 0 ? 1 : 0)); } }
  return M;
}
/** The dark squares as one SVG path, with the four squares of white the standard asks for left around it. */
export const path = (M) => ({ size: M.length + 8, d: M.flatMap((row, r) => row.map((on, c) => (on ? `M${c + 4} ${r + 4}h1v1h-1z` : ''))).join('') });
