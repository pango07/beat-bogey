// Takes scores from the iPhone's browser into the app on its home screen. The two keep separate storage. From iOS 17.2 the home
// screen app starts with a copy of the browser's cookies, and that copy is the only way in.
// The scores never reach the server. Their cookies belong to carry.html alone, and that page is only opened once the service worker
// has it stored, so asking for it never leaves the phone. The server can see one small cookie, FLAG: what they picked for cookies,
// and how many pieces there are.
import { zip, unzip } from './move.js';
const FLAG = 'bb_go', PIECE = 'bb_bring', PAGE = '/carry.html', SIZE = 3600, MOST = 8, WEEK = 7 * 86400;
const put = (name, value, path, age) => { document.cookie = `${name}=${value}; path=${path}; max-age=${age}; samesite=strict${location.protocol === 'https:' ? '; secure' : ''}`; };
const read = (jar, name) => jar.split('; ').find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

/** Cuts one long text into cookies. */
export const cut = (s) => Array.from({ length: Math.ceil(s.length / SIZE) }, (_, i) => s.slice(i * SIZE, (i + 1) * SIZE));
/** All of it if it fits, or else without the oldest shots, then without any, then only the newest rounds. */
export async function fit(d) {
  const shots = d.shots || [], rounds = d.rounds || [], tries = [d, { ...d, shots: shots.slice(-20) }, { ...d, shots: [] }, ...[300, 100, 30].map((n) => ({ ...d, shots: [], rounds: rounds.slice(-n) }))];
  for (const t of tries) { const c = cut(await zip(t)); if (c.length <= MOST) return c; } return [];
}
/** In the browser: leaves a copy where the home screen app will find it. Good for a week. */
export async function pack(d, choice) {
  const pieces = d ? await fit(d) : []; for (let i = 0; i < MOST; i++) put(PIECE + i, pieces[i] || '', PAGE, pieces[i] ? WEEK : 0);
  put(FLAG, `${pieces.length}.${choice || ''}`, '/', WEEK);
}
export function clear() { for (let i = 0; i < MOST; i++) put(PIECE + i, '', PAGE, 0); put(FLAG, '', '/', 0); }
/** In the home screen app: { pieces, choice } if the browser left something. */
export function left(jar = document.cookie) { const m = /^(\d)\.(0|1|ads|analytics)?$/.exec(read(jar, FLAG) || ''); return m && { pieces: +m[1], choice: m[2] || null }; }
/** Reads the copy, once the page that holds it can be opened without asking the server. Null if it isn't all there. */
export async function unpack(n) {
  const sw = navigator.serviceWorker; await sw.ready; if (!sw.controller) await new Promise((ok) => { sw.addEventListener('controllerchange', ok, { once: true }); setTimeout(ok, 5000); }); if (!sw.controller) return null;
  const f = document.createElement('iframe'); f.hidden = true; f.src = PAGE; await new Promise((ok, no) => { f.onload = ok; f.onerror = no; document.body.append(f); });
  const jar = f.contentDocument?.cookie || ''; f.remove(); const pieces = Array.from({ length: n }, (_, i) => read(jar, PIECE + i)); if (!n || pieces.some((p) => !p)) return null;
  try { return await unzip(pieces.join('')); } catch { return null; }
}
