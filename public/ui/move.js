// Scores live with a web address. This carries them from the app's first address to beatbogey.com, inside the link itself:
// what's after the # never leaves the browser, so no server sees it.
import { clean } from '../core/rounds.js';
import { CLUBS } from '../core/clubs.js';
import { teeOk } from '../core/handicap.js';
export const HOME = 'https://www.beatbogey.com', OLD = /^golf-gps-seven\.vercel\.app$/;
const pipe = async (bytes, T) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());

export async function link(what, home = HOME) {
  const z = await pipe(new TextEncoder().encode(JSON.stringify({ v: 1, ...what })), CompressionStream); let s = ''; for (const b of z) s += String.fromCharCode(b);
  return `${home}/#bring=${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}
/** What a link carries, checked piece by piece, or null. Anyone could write such a link, so the app asks before taking it. */
export async function read(hash, courses, now = Date.now()) {
  const m = /^#bring=([\w-]{8,900000})$/.exec(hash); if (!m) return null;
  try {
    const raw = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), d = JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(raw, (c) => c.charCodeAt(0)), DecompressionStream))); if (d.v !== 1) return null;
    const rounds = (Array.isArray(d.rounds) ? d.rounds : []).slice(0, 1000).map((r) => clean(r, courses, now)).filter(Boolean), clubs = Object.fromEntries(CLUBS.filter((c) => d.clubs?.[c] >= 10 && d.clubs[c] <= 400).map((c) => [c, Math.round(d.clubs[c])]));
    const has = new Set(courses.map((c) => c.id)), tees = Object.fromEntries(Object.entries(d.tees || {}).filter(([k, t]) => has.has(k) && teeOk(t)).map(([k, t]) => [k, { rating: t.rating, ...(t.slope && { slope: t.slope }) }]));
    return { rounds, clubs, tees, courses: (Array.isArray(d.courses) ? d.courses : []).filter((c) => has.has(c)).slice(0, 60), lost: (d.rounds?.length || 0) - rounds.length };
  } catch { return null; }
}
