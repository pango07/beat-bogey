// Wind for one shot. Directions are where the wind comes FROM, in degrees clockwise from true north,
// the way forecasts give them. Local metres have y pointing true north, so no rotation is needed.

/**
 * An estimate, not a measurement. Into the wind adds 1% of the shot per mph, downwind takes off half that.
 * - 1 yard per 100 yards per mph: Andrew Rice, "How to Deal with a Headwind", TrackMan, 140-yard shots, 2017.
 * - A tailwind helps half as much: Andrew Rice with PING's Chris Broadie, Golf Digest, May 2023.
 * It leans high on long shots: GOLF's TrackMan test had a 300-yard carry lose 14% to a 20 mph headwind, not 20%.
 */
export const INTO = 0.01, HELPING = 0.005;

/** head is mph in your face (negative is behind you). push is mph to the right (negative is left). adjust is metres. */
export function windOnShot(from, to, wind) {
  const dx = to[0] - from[0], dy = to[1] - from[1], d = Math.hypot(dx, dy);
  if (!d || !wind || !wind.speed) return { head: 0, push: 0, adjust: 0 };
  const a = (wind.from * Math.PI) / 180, wx = -wind.speed * Math.sin(a), wy = -wind.speed * Math.cos(a), ux = dx / d, uy = dy / d;
  const head = -(wx * ux + wy * uy), push = wx * uy - wy * ux;
  return { head, push, adjust: d * head * (head > 0 ? INTO : HELPING) };
}

/** Compass bearing from one point to another, degrees. */
export const bearing = (a, b) => ((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI + 360) % 360;
const NAMES = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const compassName = (deg) => NAMES[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

/** The National Weather Service's gridpoint forecast as plain hourly lists in mph: { t0, s:[], d:[], g:[] }, up to 72 hours. */
export function hourly(p, max = 72) {
  const spans = (layer) => (layer?.values || []).filter((v) => typeof v.value === 'number').map((v) => {
    const [from, len] = v.validTime.split('/'), m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/.exec(len), t = Date.parse(from) / 1000;
    return { t, end: t + (+(m[1] || 0) * 24 + +(m[2] || 0)) * 3600, v: v.value };
  });
  if (p.windSpeed?.uom !== 'wmoUnit:km_h-1' || p.windDirection?.uom !== 'wmoUnit:degree_(angle)') throw new Error('odd wind units');
  const S = spans(p.windSpeed), D = spans(p.windDirection), G = spans(p.windGust), at = (list, t) => list.find((x) => t >= x.t && t < x.end)?.v;
  if (!S.length || !D.length) throw new Error('no wind in the forecast');
  const out = { t0: Math.max(S[0].t, D[0].t), s: [], d: [], g: [] }, mph = (v) => Math.round(v / 0.1609344) / 10;
  for (let i = 0; i < max; i++) {
    const t = out.t0 + i * 3600, s = at(S, t), d = at(D, t); if (s === undefined || d === undefined) break;
    out.s.push(mph(s)); out.d.push(d); out.g.push(mph(at(G, t) ?? s));
  }
  return out;
}
/** Wind at a moment (seconds) from those lists, eased from one hour to the next. Null once the saved hours run out. */
export function windAt(f, t) {
  if (!f) return null;
  const x = (t - f.t0) / 3600, i = Math.floor(x), k = x - i;
  if (i < 0 || i >= f.s.length - 1) return null;
  const turn = ((f.d[i + 1] - f.d[i] + 540) % 360) - 180; // the short way round
  return { speed: f.s[i] + (f.s[i + 1] - f.s[i]) * k, from: (f.d[i] + turn * k + 360) % 360, gust: f.g[i] };
}
