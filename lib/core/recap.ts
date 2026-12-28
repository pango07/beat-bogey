// Where a round's strokes went, against making bogey on every hole. No browser APIs: this moves to Kotlin with core/. docs/COACH.md has the why.
//
// A bogey is made of par less two shots to get close, one from close in, and two putts. A hole where every shot was marked splits the same way,
// and what each part took over that adds up to exactly what the hole cost. So there's nothing in it but counting.
export const CLOSE = 50; // yards from the middle of the green: from here it's a chip or a pitch
const BIG = 0.6;         // strokes a single shot has to cost before it's named
/** Strokes somebody who makes bogeys takes from so many yards out. A plain curve of our own, only used to say which shot hurt most. */
const CURVE = [[0, 2.2], [10, 2.75], [30, 3], [50, 3.2], [100, 3.55], [150, 3.95], [200, 4.35], [250, 4.7], [300, 5], [400, 5.6], [500, 6.2], [600, 6.9]];
export function takes(y) { const i = CURVE.findIndex(([d]) => d >= y); if (i < 0) return CURVE.at(-1)[1]; if (!i) return CURVE[0][1]; const [a, u] = CURVE[i - 1], [b, v] = CURVE[i]; return u + ((v - u) * (y - a)) / (b - a); }

/**
 * scores: { hole: strokes }, pars: [par, ...], list: that round's shots from hits(), drive: your usual drive in yards, or 0.
 * Returns null under three scores, or {
 *   played, kept: holes at bogey or better, cost: strokes past bogey on the others, holes: the ones that cost any, worst first: { n, par, score, cost, parts?, shot? },
 *   known: holes with every shot marked, parts: { long, close, green } strokes past a bogey's share on them, one: { kind, strokes, ... } or null, pars: when there's no telling, the par that cost most
 * }.
 */
type Hole = { n: number; par: number; score: number; cost: number; marked?: number; parts?: Record<'long' | 'close' | 'green', number>; took?: Record<'long' | 'close' | 'green', number>; shot?: { i: number; club: string | null; yards: number; to: number; left: number; cost: number; tee: boolean } };

export function recap({ scores, pars, list = [], drive = 0 }) {
  const by: Record<number, any[]> = {}; for (const h of list) (by[h.hole] ||= []).push(h); const H = Object.keys(scores).map(Number).filter((n) => pars[n - 1]).sort((a, b) => a - b).map((n): Hole => ({ n, par: pars[n - 1], score: scores[n], cost: scores[n] - pars[n - 1] - 1 })); if (H.length < 3) return null;
  const sum = { long: 0, close: 0, green: 0 }, count = { close: 0, closeHoles: 0, green: 0, long: 0 }, tees = { short: 0, all: 0 }; let known = 0;
  for (const h of H) {
    const l = by[h.n]; if (!l) continue; const end = l.every((s) => s.to !== null), after = h.score - l.length; h.marked = l.length;
    l.forEach((s, i) => { if (s.about || s.skip || !end) return; const left = l[i + 1] ? l[i + 1].to : 0, cost = 1 + takes(left) - takes(s.to); if (cost >= BIG && (!h.shot || cost > h.shot.cost)) h.shot = { i: s.i, club: s.club, yards: s.yards, to: s.to, left, cost, tee: s.tee }; });
    // Every shot marked, from the tee to the green, and a score that fits. Otherwise a chip nobody marked would count as a putt.
    if (!end || after < 0 || after > 7 || l.some((s) => s.about || s.skip)) continue; known++;
    const long = l.filter((s) => s.to > CLOSE).length, close = l.length - long, parts = (h.parts = { long: long - (h.par - 2), close: close - 1, green: after - 2 }); h.took = { long, close, green: after };
    for (const k of Object.keys(sum)) if (parts[k] > 0) sum[k] += parts[k]; count.close += close; if (close) count.closeHoles++; count.green += after; count.long += long; if (l[0].tee) { tees.all++; if (drive && l[0].yards < drive * 0.7) tees.short++; }
  }
  const holes = H.filter((h) => h.cost > 0).sort((a, b) => b.cost - a.cost || (b.shot?.cost || 0) - (a.shot?.cost || 0) || a.n - b.n), out = { played: H.length, kept: H.length - holes.length, cost: holes.reduce((t, h) => t + h.cost, 0), holes, known, parts: sum, one: null as any, pars: undefined as { par: number; holes: number; cost: number } | undefined };
  if (known >= Math.max(4, Math.ceil(H.length / 2))) {
    const [kind, strokes] = Object.entries(sum).sort((a, b) => b[1] - a[1])[0]; // most strokes first, and long before close before green when they're level
    if (strokes >= 2) out.one = kind === 'long' && tees.short >= 3 && tees.short >= strokes / 2 ? { kind: 'tee', strokes, short: tees.short, of: tees.all } : { kind, strokes, count: count[kind], holes: kind === 'close' ? count.closeHoles : known };
  } else { const p = [3, 4, 5].map((par) => { const l = H.filter((h) => h.par === par); return { par, holes: l.length, cost: l.reduce((t, h) => t + Math.max(0, h.cost), 0) }; }).filter((q) => q.holes > 1 && q.cost > 1).sort((a, b) => b.cost / b.holes - a.cost / a.holes)[0]; if (p) out.pars = p; }
  return out;
}
