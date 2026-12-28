// Scores live with a web address. This carries them from the app's first address to beatbogey.com, inside the link itself:
// what's after the # never leaves the browser, so no server sees it.
import { clean } from '../core/rounds.ts';
import { CLUBS } from '../core/clubs.ts';
import { teeOk } from '../core/handicap.ts';
import { teesOk } from '../core/tees.ts';
export const HOME = 'https://www.beatbogey.com', OLD = /^golf-gps-seven\.vercel\.app$/;
const pipe = async (bytes, T) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());

/** Anything as JSON, squeezed into letters that are safe in a link or a cookie, and back. */
export async function zip(what) { const z = await pipe(new TextEncoder().encode(JSON.stringify(what)), CompressionStream); let s = ''; for (const b of z) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export async function unzip(s) { return JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), DecompressionStream))); }
export async function link(what, home = HOME) { return `${home}/#bring=${await zip({ v: 1, ...what })}`; }
/** What a link carries, checked piece by piece, or null. Anyone could write such a link, so the app asks before taking it. */
export async function read(hash, courses, now = Date.now()) {
  const m = /^#bring=([\w-]{8,900000})$/.exec(hash); if (!m) return null;
  try {
    const d = await unzip(m[1]); if (d.v !== 1) return null;
    const rounds = (Array.isArray(d.rounds) ? d.rounds : []).slice(0, 1000).map((r) => clean(r, courses, now)).filter(Boolean), clubs = Object.fromEntries(CLUBS.filter((c) => d.clubs?.[c] >= 10 && d.clubs[c] <= 400).map((c) => [c, Math.round(d.clubs[c])]));
    const has = new Set(courses.map((c) => c.id)), tees = Object.fromEntries(Object.entries(d.tees || {}).filter(([k, t]) => has.has(k) && teeOk(t)).map(([k, t]) => [k, { rating: t.rating, ...(t.slope && { slope: t.slope }) }]));
    const teebox = Object.fromEntries(Object.entries(d.teebox || {}).filter(([k]) => has.has(k)).map(([k, t]) => [k, teesOk(t)]));
    return { rounds, clubs, tees, teebox, courses: (Array.isArray(d.courses) ? d.courses : []).filter((c) => has.has(c)).slice(0, 60), lost: (d.rounds?.length || 0) - rounds.length };
  } catch { return null; }
}
