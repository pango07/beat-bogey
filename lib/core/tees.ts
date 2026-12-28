// Which tee box goes with your color on each hole. No browser APIs: this moves to Kotlin with core/.
//
// The map draws the tee boxes and seldom says their color, but every scorecard adds each color up. So one number, like 6,104 for the
// white tees, says how far forward they sit between the longest and the shortest box on each hole, and the box nearest to that is taken.
// Checked in test/tees.test.ts against courses where the map does have the colors. docs/TEES.md says how often it's right.
import { YARD, dist, nearestOnSegment, pointAlong } from './geo.ts';

export const TEES = ['Black', 'Blue', 'White', 'Red'], MORE = ['Gold', 'Green'], ALL = [...TEES, ...MORE];
const SPREAD = 15; // yards between a hole's longest and shortest box before it says anything about colors
const FAR = 25;    // yards: with no box this close to where the color should be, the map is missing it
const ONLY = 12;   // the same, on a hole with one box
const CLOSE = 12;  // yards: two boxes that fit about as well as each other, so the pick could be the wrong one

/** Where the hole starts for you: your tee once you've picked a color, or the start of the line of play, which is the back tee. */
export const teeSpot = (h) => h.from?.p || h.line[0];
/** How long a hole plays from a spot, in yards: to the line of play, then along it. Scorecards measure it that way. */
export function lengthFrom(p, h) {
  const L = h.line; let best = null; for (let i = 1; i < L.length; i++) { const n = nearestOnSegment(p, L[i - 1], L[i]); if (!best || n.dist < best.dist - 1e-9) best = { i, ...n }; }
  let { i } = best; if (best.t > 0.98 && i + 1 < L.length) i++;
  let d = dist(p, L[i]); for (; i + 1 < L.length; i++) d += dist(L[i], L[i + 1]); return d / YARD;
}
/** The spot on the line of play that many yards from the green, or straight behind its start. */
export function spotAt(h, yards) {
  const back = yards * YARD - h.length; if (back <= 0) return [...pointAlong(h.line, -back)];
  const [a, b] = h.line, d = dist(a, b) || 1; return [a[0] + ((a[0] - b[0]) / d) * back, a[1] + ((a[1] - b[1]) / d) * back];
}
/** The hole's tee boxes with their lengths, in the file's order. Without any, it's where the line of play starts. */
const boxes = (h) => (h.tees.length ? h.tees.map((t, i) => ({ i, p: t.c, d: lengthFrom(t.c, h) })) : [{ i: -1, p: h.line[0], d: h.length / YARD }]);
const ends = (B) => [Math.max(...B.map((b) => b.d)), Math.min(...B.map((b) => b.d))], sum = (l) => l.reduce((a, b) => a + b, 0);

/** Every hole's longest and shortest box added up, in yards. */
export function reach(holes) { const E = holes.map((h) => ends(boxes(h))); return { long: Math.round(sum(E.map((e) => e[0]))), short: Math.round(sum(E.map((e) => e[1]))) }; }
/** Whether a total from a card can be this course: '' when it can, or 'nine', 'double', 'long', 'short'. The map can lack the back tee or the front one, so there's room at both ends. */
export function doubt(holes, yards) {
  const { long, short } = reach(holes), ok = (y) => y <= long * 1.12 && y >= Math.min(short * 0.9, long * 0.6); if (ok(yards)) return '';
  return holes.length === 18 && ok(yards * 2) ? 'nine' : holes.length === 9 && ok(yards / 2) ? 'double' : yards > long ? 'long' : 'short';
}

/**
 * Where a color's tee is on each hole: [{ n, p, yards, about, box }]. about: it could be off. box: which of the hole's boxes, or -1 when none fits.
 * set: { yards: the color's total on the card, fix: { hole: yards typed for that hole } }. map: { hole: box } where the map has the color.
 * What you typed counts over the map. null when there's nothing to go by.
 */
export function place(holes, set: { yards?: number; fix?: Record<number, number> } = {}, map = null) {
  const fix = set.fix || {}, known = !set.yards && map ? map : {}; if (!set.yards && !Object.keys(known).length) return null;
  const H = holes.map((h) => { const B = boxes(h), [long, short] = ends(B), k = B.find((b) => b.i === known[h.n]), card = fix[h.n]; return { h, B, long, short, card, sure: card || k?.d, k }; });
  const rest = H.filter((q) => !q.sure), told = H.filter((q) => q.sure), base = set.yards ? rest : told;
  // How far the color sits below the longest tees: over holes with a choice of boxes as a share of their spread, and over the others by length.
  const total = set.yards ? set.yards - sum(told.map((q) => q.sure)) : sum(told.map((q) => q.sure)), ratio = total / (sum(base.map((q) => q.long)) || 1), wide = base.filter((q) => q.long - q.short > SPREAD), narrow = base.filter((q) => q.long - q.short <= SPREAD);
  const share = wide.length ? (sum(wide.map((q) => q.long)) - (total - sum(narrow.map((q) => q.long * ratio)))) / sum(wide.map((q) => q.long - q.short)) : null;
  return H.map(({ h, B, long, short, card, sure, k }) => {
    const n = h.n, near = (y) => B.map((b) => ({ ...b, off: Math.abs(b.d - y) })).sort((a, b) => a.off - b.off);
    if (card) { const b = near(card)[0]; return { n, p: b.off <= ONLY ? b.p : spotAt(h, card), yards: card, about: false, box: b.off <= ONLY ? b.i : -1 }; }
    if (sure) return { n, p: k.p, yards: Math.round(k.d), about: false, box: k.i };
    const many = long - short > SPREAD && share !== null, y = many ? long - share * (long - short) : long * ratio, [b, c] = near(y);
    if (b.off > (many ? FAR : ONLY)) return { n, p: spotAt(h, y), yards: Math.round(y), about: true, box: -1 };
    return { n, p: b.p, yards: Math.round(b.d), about: b.i < 0 || (many && c.off - b.off < CLOSE), box: b.i };
  });
}

/* The colors OpenStreetMap has, in tees.json: { id: { boxes: '4434…', White: '2212…' } }, a character a hole.
   boxes is how many boxes each hole had when the file was made. If a course doesn't match it anymore, the colors aren't used. */
export function mapped(row, holes) {
  if (!row || row.boxes !== holes.map((h) => Math.min(35, h.tees.length).toString(36)).join('')) return {};
  return Object.fromEntries(ALL.filter((c) => row[c]).map((c) => [c, Object.fromEntries([...row[c]].map((v, i) => [holes[i].n, parseInt(v, 36)]).filter(([, v]) => v >= 0))]));
}
/** What's kept for a course, checked: { use, set: { White: { yards?, fix?, rating? } } }. It can come from a link. */
export function teesOk(t) {
  const n = (v, a, b) => Number.isFinite(v) && v >= a && v <= b, set = {};
  for (const c of ALL) { const s = t?.set?.[c]; if (!s) continue; const fix = Object.fromEntries(Object.entries(s.fix || {}).filter(([h, y]) => n(+h, 1, 18) && n(y, 30, 900)).map(([h, y]) => [+h, Math.round(y)])); set[c] = { ...(n(s.yards, 500, 9900) && { yards: Math.round(s.yards) }), ...(Object.keys(fix).length && { fix }), ...(n(s.rating?.rating, 20, 85) && { rating: { rating: s.rating.rating, ...(n(s.rating.slope, 55, 155) && { slope: s.rating.slope }) } }) }; }
  return { ...(ALL.includes(t?.use) && set[t.use] && { use: t.use }), set };
}
