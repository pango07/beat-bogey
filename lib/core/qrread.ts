// Reads a QR code out of a picture, for a friend's code that came as a screenshot or a photo. iPhone browsers can't do it by themselves.
// It reads what qr.ts and phones make for a short link: versions 1 to 6, any error correction, plain text. The code has to be darker than what's
// around it. It can be turned, small, a bit blurred or seen from an angle. No browser APIs. The standard is ISO/IEC 18004.
type Point = { x: number; y: number }; type Corner = Point & { size: number; hits: number };
type Bits = { w: number; h: number; dark: Uint8Array };

/** Bytes in the whole code for versions 1 to 6, then repair bytes and blocks for each kind of correction. The kinds go by their two bits: M, L, H, Q. */
const TOTAL = [26, 44, 70, 100, 134, 172];
const FIX = [
  [[10, 1], [16, 1], [26, 1], [18, 2], [24, 2], [16, 4]], [[7, 1], [10, 1], [15, 1], [20, 1], [26, 1], [18, 2]],
  [[17, 1], [28, 1], [22, 2], [16, 4], [22, 4], [28, 4]], [[13, 1], [22, 1], [18, 2], [26, 2], [18, 4], [24, 4]],
];
const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0, (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

const CAPS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/* ---------- repairs (Reed-Solomon) ---------- */
const EXP: number[] = [], LOG: number[] = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const times = (a: number, b: number) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0), over = (a: number, b: number) => (a ? EXP[(LOG[a] - LOG[b] + 255) % 255] : 0);
/** The value of a polynomial, lowest power first. */
const at = (p: number[], x: number) => p.reduceRight((sum, v) => times(sum, x) ^ v, 0);

/** Mends a block in place. False when more is broken than its `n` repair bytes can fix. */
function mend(block: number[], n: number): boolean {
  const low = [...block].reverse(), wrong = Array.from({ length: n }, (_, i) => at(low, EXP[i])); if (wrong.every((v) => !v)) return true;
  // Berlekamp and Massey: the shortest polynomial whose roots say where the broken bytes are.
  let find = [1], before = [1], size = 0, gap = 1, last = 1;
  for (let i = 0; i < n; i++) {
    let d = wrong[i]; for (let j = 1; j <= size; j++) d ^= times(find[j] || 0, wrong[i - j]); if (!d) { gap++; continue; }
    const f = over(d, last), next = Array.from({ length: Math.max(find.length, before.length + gap) }, (_, j) => (find[j] || 0) ^ times(f, before[j - gap] || 0));
    if (2 * size <= i) { before = find; size = i + 1 - size; last = d; gap = 1; } else gap++; find = next;
  }
  if (2 * size > n) return false;
  const spots: number[] = []; for (let i = 0; i < block.length; i++) if (!at(find, EXP[(255 - i) % 255])) spots.push(i); if (spots.length !== size) return false;
  // Forney: how far off each one is.
  const off = Array.from({ length: n }, (_, i) => { let s = 0; for (let j = 0; j <= i; j++) s ^= times(wrong[i - j], find[j] || 0); return s; }), slope = find.map((_, i) => (i % 2 === 0 ? find[i + 1] || 0 : 0));
  for (const i of spots) { const x = EXP[(255 - i) % 255], d = at(slope, x); if (!d) return false; low[i] ^= times(over(at(off, x), d), EXP[i]); }
  if (Array.from({ length: n }, (_, i) => at(low, EXP[i])).some(Boolean)) return false;
  low.reverse().forEach((v, i) => { block[i] = v; }); return true;
}

/* ---------- from squares to words ---------- */
const kinds = Array.from({ length: 32 }, (_, d) => { let f = d << 10; for (let i = 14; i >= 10; i--) if ((f >> i) & 1) f ^= 0x537 << (i - 10); return ((d << 10) | f) ^ 0x5412; });
const apart = (a: number, b: number) => { let n = 0; for (let x = a ^ b; x; x &= x - 1) n++; return n; };

/** The text in a grid of squares, true for dark, or null. */
export function words(M: boolean[][]): string | null {
  const size = M.length, v = (size - 17) / 4; if (!Number.isInteger(v) || v < 1 || v > 6) return null;
  // Which correction and pattern, written twice. The closest of the 32 there are, if it's close.
  let kind = -1, best = 4;
  for (const read of [(i) => M[i < 6 ? i : i < 8 ? i + 1 : size - 15 + i][8], (i) => M[8][i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i]] as ((i: number) => boolean)[]) { let f = 0; for (let i = 0; i < 15; i++) if (read(i)) f |= 1 << i; kinds.forEach((k, d) => { const n = apart(k, f); if (n < best) { best = n; kind = d; } }); }
  if (kind < 0) return null;
  const mask = MASKS[kind & 7], [fix, blocks] = FIX[kind >> 3][v - 1], total = TOTAL[v - 1];
  const taken = (r: number, c: number) => (r < 9 && c < 9) || (r < 9 && c >= size - 8) || (r >= size - 8 && c < 9) || r === 6 || c === 6 || (v > 1 && Math.abs(r - size + 7) < 3 && Math.abs(c - size + 7) < 3);
  const all: number[] = []; let byte = 0, n = 0;
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) { if (right === 6) right--; for (let k = 0; k < size; k++) for (const c of [right, right - 1]) { const r = up ? size - 1 - k : k; if (taken(r, c)) continue; byte = (byte << 1) | +(M[r][c] !== mask(r, c)); if (++n % 8 === 0) { all.push(byte); byte = 0; } } }
  // The blocks are dealt out like cards, and the last ones can be a byte longer.
  const room = total - fix * blocks, short = Math.floor(room / blocks), long = room % blocks, B: number[][] = Array.from({ length: blocks }, () => []); let i = 0;
  for (let k = 0; k <= short; k++) B.forEach((b, j) => { if (k < short || j >= blocks - long) b.push(all[i++]); }); for (let k = 0; k < fix; k++) for (const b of B) b.push(all[i++]);
  if (!B.every((b) => mend(b, fix))) return null;
  const data = B.flatMap((b) => b.slice(0, -fix)), end = data.length * 8; let p = 0; const take = (k: number) => { let x = 0; for (; k; k--, p++) x = (x << 1) | ((data[p >> 3] >> (7 - (p & 7))) & 1); return x; };
  // Phones mix kinds to save room: plain bytes, capital letters and digits two at a time, and digits three at a time.
  const text: number[] = [], put = (t: string) => { for (const c of t) text.push(c.charCodeAt(0)); };
  while (p + 4 <= end) {
    const mode = take(4); if (!mode) break; if (mode === 7) { take(8); continue; } if (![1, 2, 4].includes(mode)) return null;
    let count = take(mode === 1 ? 10 : mode === 2 ? 9 : 8); if (p + (mode === 4 ? count * 8 : mode === 2 ? Math.ceil(count * 5.5) : Math.ceil((count * 10) / 3)) > end) return null;
    if (mode === 4) for (; count; count--) text.push(take(8));
    else if (mode === 2) for (; count > 0; count -= 2) { const x = take(count > 1 ? 11 : 6); if (x >= 2025) return null; put(count > 1 ? CAPS[Math.floor(x / 45)] + CAPS[x % 45] : CAPS[x] || ''); }
    else for (; count > 0; count -= 3) { const n = Math.min(3, count); put(String(take([4, 7, 10][n - 1])).padStart(n, '0')); }
  }
  return text.length ? new TextDecoder().decode(new Uint8Array(text)) : null;
}

/* ---------- from a picture to squares ---------- */
/** Dark or light, by what's around it, so a shadow over half the code doesn't matter. */
function sort(gray: ArrayLike<number>, w: number, h: number): Bits {
  const W = w + 1, sum = new Float64Array(W * (h + 1)); for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += gray[y * w + x]; sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row; }
  const R = Math.max(8, Math.round(Math.min(w, h) / 12)), dark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.max(0, x - R), b = Math.min(w, x + R + 1), c = Math.max(0, y - R), d = Math.min(h, y + R + 1), mean = (sum[d * W + b] - sum[c * W + b] - sum[d * W + a] + sum[c * W + a]) / ((b - a) * (d - c)); dark[y * w + x] = +(gray[y * w + x] < mean - 6); }
  return { w, h, dark };
}
const get = (b: Bits, x: number, y: number) => { x = Math.floor(x); y = Math.floor(y); return x >= 0 && y >= 0 && x < b.w && y < b.h && !!b.dark[y * b.w + x]; };
/** Dark, light, a wide dark, light, dark: the sign of a corner. The width of one square, or 0. */
const corner = (n: number[]) => { const one = (n[0] + n[1] + n[2] + n[3] + n[4]) / 7; return one >= 1 && [0, 1, 3, 4].every((i) => Math.abs(n[i] - one) <= one * 0.6 + 0.5) && Math.abs(n[2] - 3 * one) <= one * 1.5 + 0.5 ? one : 0; };
/** The same sign along another line through the middle. The middle's distance from where it began, and one square's width. */
function cross(b: Bits, x: number, y: number, dx: number, dy: number, most: number) {
  if (!get(b, x, y)) return null;
  const go = (s: number) => { const n = [0, 0, 0]; let i = 0, on = true; for (let k = 1; k < most; k++) { const v = get(b, x + s * dx * k, y + s * dy * k); if (v !== on) { on = v; if (++i > 2) return n; } n[i]++; } return null; };
  const p = go(1), m = go(-1); if (!p || !m) return null; const size = corner([m[2], m[1], m[0] + p[0] + 1, p[1], p[2]]); return size ? { off: (p[0] - m[0]) / 2, size } : null;
}
function corners(b: Bits): Corner[] {
  const found: Corner[] = [];
  for (let y = 0; y < b.h; y++) {
    let n = [0, 0, 0, 0, 0], on = false; const row = y * b.w;
    for (let x = 0; x <= b.w; x++) {
      const v = x < b.w && !!b.dark[row + x]; if (v === on && x < b.w) { n[4]++; continue; }
      const one = on ? corner(n) : 0; // five runs, the last one dark
      if (one) {
        const cx = x - n[4] - n[3] - n[2] / 2, most = Math.ceil(one * 9), up = cross(b, cx, y, 0, 1, most);
        if (up && up.size < one * 2 && up.size > one / 2) { const cy = y + up.off, side = cross(b, cx, cy, 1, 0, most); if (side && cross(b, cx + side.off, cy, 1, 1, most)) { const p = { x: Math.floor(cx) + side.off + 0.5, y: cy + 0.5, size: (up.size + side.size) / 2, hits: 1 }, same = found.find((f) => Math.hypot(f.x - p.x, f.y - p.y) < f.size * 3); if (same) { const k = same.hits++; for (const q of ['x', 'y', 'size'] as const) same[q] = (same[q] * k + p[q]) / (k + 1); } else found.push(p); } }
      }
      n = [n[1], n[2], n[3], n[4], 1]; on = v;
    }
  }
  return found.sort((p, q) => q.hits / q.size - p.hits / p.size).slice(0, 12);
}
/** The map from squares to the picture that puts four points where they belong. */
function lay(from: number[][], to: Point[]) {
  const A = from.flatMap(([u, v], i) => { const { x, y } = to[i]; return [[u, v, 1, 0, 0, 0, -u * x, -v * x, x], [0, 0, 0, u, v, 1, -u * y, -v * y, y]]; });
  for (let i = 0; i < 8; i++) { let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-9) return null; for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c]; } }
  const [a, b, c, d, e, f, g, h] = A.map((r, i) => r[8] / r[i]); return (u: number, v: number): Point => { const k = g * u + h * v + 1; return { x: (a * u + b * v + c) / k, y: (d * u + e * v + f) / k }; };
}
function sample(b: Bits, [tl, tr, bl]: Corner[], v: number): string | null {
  const N = 17 + 4 * v, far = N - 3.5, flat = { x: tr.x + bl.x - tl.x, y: tr.y + bl.y - tl.y }, three = [[3.5, 3.5], [far, 3.5], [3.5, far]], tries: (ReturnType<typeof lay>)[] = [];
  const plain = lay([...three, [far, far]], [tl, tr, bl, flat]); if (!plain) return null;
  if (v > 1) {
    // The small square near the fourth corner says how much the picture leans. It's looked for around where it would be if it didn't.
    const mid = N - 6.5, got: { u: number; v: number; fit: number }[] = [];
    for (let du = -5; du <= 5; du += 0.25) for (let dv = -5; dv <= 5; dv += 0.25) { let fit = 0; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) { const p = plain(mid + du + j, mid + dv + i); fit += +(get(b, p.x, p.y) === (Math.max(Math.abs(i), Math.abs(j)) !== 1)); } if (fit > 21) got.push({ u: mid + du, v: mid + dv, fit }); }
    // Neighbors that fit as well are one square, and its middle is the average of them.
    const spots: { u: number; v: number; fit: number; n: number }[] = []; for (const g of got.sort((p, q) => q.fit - p.fit)) { const s = spots.find((o) => Math.hypot(o.u - g.u, o.v - g.v) < 1); if (!s) spots.push({ ...g, n: 1 }); else if (g.fit === s.fit) { s.u = (s.u * s.n + g.u) / (s.n + 1); s.v = (s.v * s.n + g.v) / (s.n + 1); s.n++; } }
    for (const s of spots.sort((p, q) => q.fit - p.fit || Math.hypot(p.u - mid, p.v - mid) - Math.hypot(q.u - mid, q.v - mid)).slice(0, 6)) tries.push(lay([...three, [mid, mid]], [tl, tr, bl, plain(s.u, s.v)]));
  }
  for (const map of [...tries, plain]) { if (!map) continue; const text = words(Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => { const p = map(c + 0.5, r + 0.5); return get(b, p.x, p.y); }))); if (text) return text; }
  return null;
}
/** The text of a QR code somewhere in a picture, or null. gray: how light each dot is, 0 to 255, row by row. */
export function find(gray: ArrayLike<number>, w: number, h: number): string | null {
  const b = sort(gray, w, h), C = corners(b), sets: { bad: number; three: Corner[] }[] = [], gap = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  for (const tl of C) for (const p of C) for (const q of C) {
    if (p === tl || q === tl || p === q || (p.x - tl.x) * (q.y - tl.y) - (p.y - tl.y) * (q.x - tl.x) <= 0) continue; // p to the right of the first corner, q below it
    const a = gap(tl, p), c = gap(tl, q), sizes = [tl.size, p.size, q.size], bad = Math.abs(a - c) / (a + c) + Math.abs(gap(p, q) - Math.hypot(a, c)) / (a + c) + (Math.max(...sizes) - Math.min(...sizes)) / Math.max(...sizes); if (bad < 0.9) sets.push({ bad, three: [tl, p, q] });
  }
  for (const { three } of sets.sort((p, q) => p.bad - q.bad).slice(0, 12)) {
    // A turned code's lines are crossed at an angle, so its squares look wider than they are. How far that can be off decides which sizes to try.
    const [tl, p, q] = three, turn = Math.atan2(p.y - tl.y, p.x - tl.x), wide = Math.max(Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))), one = ((tl.size + p.size + q.size) / 3) * wide, guess = ((gap(tl, p) + gap(tl, q)) / 2 / one + 7 - 17) / 4;
    for (const v of [1, 2, 3, 4, 5, 6].sort((i, j) => Math.abs(i - guess) - Math.abs(j - guess)).slice(0, 3)) { const text = sample(b, three, v); if (text) return text; }
  }
  return null;
}
