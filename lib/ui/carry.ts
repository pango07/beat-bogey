// Takes scores from the iPhone's browser into the app on its home screen. The two keep separate storage. From iOS 17.2 the home
// screen app starts with a copy of the browser's cookies, and that copy is the only way in.
// The scores never reach the server. Their cookies belong to /carry alone, a page that only exists on the phone:
// the service worker makes it (lib/sw.ts), and it's only opened once that has happened, so asking for it never leaves the phone. The server can see one small cookie, FLAG: what they picked for cookies and which
// wording of the banner they picked under, and how many pieces there are. A browser that still has the site from before Next leaves them for /carry.html, so that's the second place to look.
import { zip, unzip } from './move.ts';
const FLAG = 'bb_go', PIECE = 'bb_bring', PAGE = '/carry', BEFORE = '/carry.html', SIZE = 3600, MOST = 8, WEEK = 7 * 86400;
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
export async function pack(d, choice, told = null) {
  const pieces = d ? await fit(d) : []; for (let i = 0; i < MOST; i++) put(PIECE + i, pieces[i] || '', PAGE, pieces[i] ? WEEK : 0);
  wipe(BEFORE); put(FLAG, `${pieces.length}.${choice || ''}${choice && told ? `.${told}` : ''}`, '/', WEEK);
}
const wipe = (path) => { for (let i = 0; i < MOST; i++) put(PIECE + i, '', path, 0); };
export function clear() { wipe(PAGE); wipe(BEFORE); put(FLAG, '', '/', 0); }
/** In the home screen app: { pieces, choice, told } if the browser left something. */
export function left(jar = document.cookie) { const m = /^(\d)\.(0|1|ads|analytics)?(?:\.(\d+))?$/.exec(read(jar, FLAG) || ''); return m && { pieces: +m[1], choice: m[2] || null, ...(m[3] && { told: m[3] }) }; }
/** Reads the copy, once the page that holds it can be opened without asking the server. Null if it isn't all there. */
export async function unpack(n) {
  const sw = navigator.serviceWorker; await sw.ready; if (!sw.controller) await new Promise((ok) => { sw.addEventListener('controllerchange', ok, { once: true }); setTimeout(ok, 5000); }); if (!sw.controller) return null;
  for (const page of [PAGE, BEFORE]) {
    const f = document.createElement('iframe'); f.hidden = true; f.src = page; await new Promise((ok, no) => { f.onload = ok; f.onerror = no; document.body.append(f); });
    let jar = ''; try { jar = f.contentDocument?.cookie || ''; } catch { /* it didn't open */ } f.remove(); const pieces = Array.from({ length: n }, (_, i) => read(jar, PIECE + i)); if (!n || pieces.some((p) => !p)) continue;
    try { return await unzip(pieces.join('')); } catch { /* the other one, then */ }
  }
  return null;
}
