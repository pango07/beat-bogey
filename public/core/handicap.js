// An unofficial handicap estimate from the rounds on this device. No browser APIs.
// It is not a Handicap Index and says so wherever it is shown. Only an association licensed by the USGA and The R&A can issue one.
//
// METHOD picks the arithmetic:
//   'own'   is Beat Bogey's own sum: strokes over par, or over the course rating when you typed it in, then the average of the better half
//           of your last 20 rounds. No slope in it.
//   'usual' is the sum golfers know: 113 / slope x (score - rating), then the average of your best few of the last 20.
//           Left out: weather adjustments, caps on how fast it rises, and extra cuts for exceptional rounds.
// docs/DEPLOY.md says why there are two.
export const METHOD = 'own';

/** How many of your best rounds count, and what's added: [rounds you have, how many count, adjustment]. */
const TABLE = [[3, 1, -2], [4, 1, -1], [5, 1, 0], [6, 2, -1], [8, 2, 0], [11, 3, 0], [14, 4, 0], [16, 5, 0], [18, 6, 0], [19, 7, 0], [20, 8, 0]];
const r1 = (v) => Math.round((v + Number.EPSILON) * 10) / 10;
export const NEEDS = 3, MOST = 54;

/** A rating typed from the card, and a slope if there is one. */
export function teeOk(t) { return !!t && t.rating >= 20 && t.rating <= 85 && (t.slope == null || (Number.isInteger(t.slope) && t.slope >= 55 && t.slope <= 155)); }

/** Which holes of a round count: all of them, or a full nine. Null when there isn't a whole nine. */
export function counted(scores, n) {
  const all = (a, b) => { for (let h = a; h <= b; h++) if (!scores[h]) return false; return true; };
  if (all(1, n)) return [1, n]; if (n === 18) { if (all(1, 9)) return [1, 9]; if (all(10, 18)) return [10, 18]; } return null;
}
const average = (list, k) => list.slice(0, k).reduce((a, b) => a + b, 0) / k;

/** The estimate from a list of 18-hole results, oldest first. */
export function estimate(results, method = METHOD) {
  const last = results.slice(-20), low = [...last].sort((a, b) => a - b), n = last.length; if (n < NEEDS) return null;
  if (method === 'own') { const k = Math.ceil(n / 2); return { value: Math.min(MOST, r1(average(low, k))), best: k, of: n }; }
  const [, k, add] = TABLE.find(([m]) => n <= m); return { value: Math.min(MOST, r1(average(low, k) + add)), best: k, of: n };
}

/**
 * rounds: [{ id, course, at, scores, tee?: { rating, slope? }, skip? }]; one with skip is left out, as they asked. parsOf(round) gives [par, ...] or null.
 * Two nine-hole rounds make one result. Without a rating the round is measured against par, which is rougher.
 */
export function handicap(rounds, parsOf, method = METHOD) {
  const results = [], trend = [], seen = {}; let nine = null, now = null;
  for (const r of [...rounds].sort((a, b) => a.at - b.at)) {
    if (r.skip) continue; const pars = parsOf(r), span = pars && counted(r.scores, pars.length); if (!span) continue;
    const [a, b] = span, holes = b - a + 1, tee = teeOk(r.tee) ? r.tee : null, par = pars.slice(a - 1, b).reduce((x, y) => x + y, 0);
    let rating = tee ? tee.rating : par; if (tee && holes === 9 && rating > 50) rating /= 2; if (tee && holes === 18 && rating < 50) rating *= 2;
    const slope = (method !== 'own' && tee?.slope) || 113, shots = now ? Math.round((now.value * slope) / 113 / 18) : null; // strokes a hole you'd get here
    let adj = 0; for (let h = a; h <= b; h++) adj += Math.min(r.scores[h], pars[h - 1] + (now ? 2 + Math.max(0, shots) : 5)); // one blow-up hole can't sink you
    const diff = (113 / slope) * (adj - rating); let done = null;
    if (holes === 18) done = { diff: r1(diff), ids: [r.id], rough: !tee };
    else if (nine) { done = { diff: r1(nine.diff + diff), ids: [nine.id, r.id], rough: !tee || nine.rough }; nine = null; } else { nine = { id: r.id, diff, rough: !tee }; continue; }
    results.push({ ...done, at: r.at }); for (const id of done.ids) seen[id] = done;
    const e = estimate(results.map((q) => q.diff), method); if (e) { now = e; trend.push({ at: r.at, value: e.value }); }
  }
  const recent = results.slice(-20), low = now ? [...recent].sort((a, b) => a.diff - b.diff).slice(0, now.best) : [], used = new Set(low.flatMap((q) => q.ids));
  return { value: now?.value ?? null, best: now?.best || 0, of: recent.length, need: Math.max(0, NEEDS - results.length), rough: low.some((q) => q.rough), used, results: seen, trend, half: !!nine };
}
/** 12.4, or +1.2 for someone better than scratch. */
export const show = (v) => (v === null ? '–' : v < 0 ? `+${(-v).toFixed(1)}` : v.toFixed(1));
