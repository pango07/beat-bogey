// Reads a golfpack/1 course file. Format: docs/COURSE_FORMAT.md
import { lineLength } from './geo.js';

function int16(b64) {
  const bin = atob(b64), out = new Int16Array(bin.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = (bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)) << 16 >> 16;
  return out;
}

/** Heights are stored as the difference from what three neighbours predict, one byte each, or 0x80 and two bytes. */
export function unpackHeights(g) {
  const s = atob(g.z), n = g.nx, v = new Int32Array(n * g.ny), z = new Float32Array(v.length); let i = 0;
  for (let j = 0, k = 0; j < g.ny; j++) for (let x = 0; x < n; x++, k++) {
    let d = s.charCodeAt(i++); if (d === 128) { d = ((s.charCodeAt(i) | (s.charCodeAt(i + 1) << 8)) << 16) >> 16; i += 2; } else if (d > 128) d -= 256;
    v[k] = d + (x ? v[k - 1] : 0) + (j ? v[k - n] : 0) - (x && j ? v[k - n - 1] : 0); z[k] = g.base + v[k] * g.unit;
  }
  if (i !== s.length) throw new Error('height grid is the wrong size');
  return z;
}

/** A height grid. Row 0 is the south edge. Heights are base + cell * unit, in metres. */
export class Grid {
  constructor(g) {
    Object.assign(this, { x0: g.x0, y0: g.y0, nx: g.nx, ny: g.ny, step: g.step });
    if (g.enc === 'd') { this.z = unpackHeights(g); return; } // the smaller packing
    const raw = int16(g.z);
    if (raw.length !== g.nx * g.ny) throw new Error('height grid is the wrong size');
    this.z = Float32Array.from(raw, (v) => g.base + v * g.unit);
  }
  /** Bilinear height in metres, held at the edge value outside the grid. */
  heightAt([x, y]) {
    const cx = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.step));
    const cy = Math.max(0, Math.min(this.ny - 1.001, (y - this.y0) / this.step));
    const i = Math.floor(cx), j = Math.floor(cy), fx = cx - i, fy = cy - j, k = j * this.nx + i;
    return (this.z[k] * (1 - fx) + this.z[k + 1] * fx) * (1 - fy) + (this.z[k + this.nx] * (1 - fx) + this.z[k + this.nx + 1] * fx) * fy;
  }
}

export function loadPack(json) {
  if (json.format !== 'golfpack/1') throw new Error('not a golfpack/1 file');
  if (![9, 18].includes(json.holes.length)) throw new Error('expected 9 or 18 holes');
  const holes = json.holes.map((h) => ({ ...h, length: lineLength(h.line), green: { ...h.green, grid: new Grid(h.green.grid) } }));
  return { ...json, holes, elevation: new Grid(json.elevation) };
}
