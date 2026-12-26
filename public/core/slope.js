// Green slope from the 1 m height grid.

const SIGMA = 1.5;            // metres. Smooths lidar noise; nothing narrower than about 4 yards survives.
const R = Math.ceil(3 * SIGMA);

/**
 * Best-fit plane through the heights around a point, nearer cells counting more.
 * Returns rise per metre east and north, the slope in percent, and the downhill unit vector.
 */
export function slopeAt(grid, [x, y]) {
  const cx = Math.round((x - grid.x0) / grid.step), cy = Math.round((y - grid.y0) / grid.step);
  let w = 0, wx = 0, wy = 0, wz = 0, xx = 0, xy = 0, yy = 0, xz = 0, yz = 0;
  for (let j = Math.max(0, cy - R); j <= Math.min(grid.ny - 1, cy + R); j++) {
    for (let i = Math.max(0, cx - R); i <= Math.min(grid.nx - 1, cx + R); i++) {
      const dx = grid.x0 + i * grid.step - x, dy = grid.y0 + j * grid.step - y, d2 = dx * dx + dy * dy;
      if (d2 > 9 * SIGMA * SIGMA) continue;
      const g = Math.exp(-d2 / (2 * SIGMA * SIGMA)), z = grid.z[j * grid.nx + i] - grid.z[0];
      w += g; wx += g * dx; wy += g * dy; wz += g * z;
      xx += g * dx * dx; xy += g * dx * dy; yy += g * dy * dy; xz += g * dx * z; yz += g * dy * z;
    }
  }
  const a = xx - (wx * wx) / w, b = xy - (wx * wy) / w, c = yy - (wy * wy) / w;
  const p = xz - (wx * wz) / w, q = yz - (wy * wz) / w, det = a * c - b * b;
  if (!(Math.abs(det) > 1e-9)) return null;
  const gx = (p * c - q * b) / det, gy = (q * a - p * b) / det, m = Math.hypot(gx, gy);
  return { gx, gy, percent: m * 100, downhill: m > 1e-6 ? [-gx / m, -gy / m] : [0, 0] };
}

/** Upper edges of the colour bands, in percent. The last band is open ended. */
export const BANDS = [1, 2, 3, 4, 6];
export const bandOf = (percent) => { let i = 0; while (i < BANDS.length && percent >= BANDS[i]) i++; return i; };

/**
 * A ball-to-pin line: its length, how much it climbs, and the average tilt across it.
 * cross > 0 means the green falls to the right as you look at the pin.
 * It does not predict break: that also needs green speed.
 */
export function puttLine(grid, ball, pin) {
  const dx = pin[0] - ball[0], dy = pin[1] - ball[1], length = Math.hypot(dx, dy);
  if (length < 0.05) return { length, climb: 0, cross: 0, along: 0 };
  const ux = dx / length, uy = dy / length, n = Math.max(2, Math.ceil(length / 0.5));
  let cross = 0, along = 0;
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * length, s = slopeAt(grid, [ball[0] + ux * t, ball[1] + uy * t]);
    along += s.gx * ux + s.gy * uy;
    cross += -(s.gx * uy - s.gy * ux);
  }
  return { length, climb: (along / n) * length, along: (along / n) * 100, cross: (cross / n) * 100 };
}
