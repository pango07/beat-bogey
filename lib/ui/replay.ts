// Records the first screen and the home screen guide, so we can watch where people get stuck there. PostHog plays it back.
// It only knows those two screens. Everything else is left out on the device, before there's anything to send, and it stops for good the moment
// someone goes on to pick a course. When it may run at all is up to ui/count.ts. docs/TRACKING.md has the rest.

/** The screens it may show. */
export const SHOWN = ['start', 'phone'];
/** Whatever else is on the page is an empty spot in the recording, and so is anything someone adds to the page later. */
export const BLOCK = `body > ${[...SHOWN, 'cookies', 'cookieBox'].map((id) => `:not(#${id})`).join('')}`;
/** Two lines on those screens can say how many rounds someone has. Then they're stars. */
const LINES = '#guestNote, #phoneNote', stars = (t) => t.replace(/\S/g, '*');
export const words = (t) => (/^\s*Your\b/.test(t) ? stars(t) : t);
/** Links lose where they go, because the one to Safari carries this browser's number. Pictures and styles lose anything after a ?. The styles get the address
    that never changes, because Next names its own copy after what's in it and that copy is gone after the next update. */
export const attribute = (name, value, e) => (/^(a|form)$/i.test(e?.tagName || 'a') && /^(href|action)$/.test(name) ? '#' : /^(xlink:)?href$|^src|^poster$/.test(name) && !value.startsWith('data:') ? value.replace(/[?].*$/, '').replace(/\/_next\/static\/.+\.css$/, '/app.css') : value);

const LONGEST = 10 * 60e3, MOST = 2e6; // ten minutes and 2 MB is plenty for two screens
const FULL = 2, STEP = 3, META = 4, STEPS = [0, 1, 2, 3, 4, 6]; // what changed, mouse, taps, scrolling, the window, finger. Never typing, and never a drawing's contents
/** The last look at each piece before it's kept. Null drops it. */
export function piece(e, here = location) {
  if (e.type === META) return { ...e, data: { ...e.data, href: here.origin + here.pathname } }; // the address can hold an ad's number
  return e.type === FULL || (e.type === STEP && STEPS.includes(e.data?.source)) ? e : null;
}

/** One recording. `send(pieces, size, going)` passes them on, and `going` means the page may be about to disappear. */
export class Tape {
  declare all: any; declare away: any; declare began: any; declare end: any; declare held: any; declare off: any; declare send: any; declare size: any; declare stopped: any; declare timer: any;
  constructor(record, send) {
    this.send = send; this.held = []; this.size = this.all = 0; this.began = Date.now(); this.end = setTimeout(() => this.stop(), LONGEST);
    this.away = () => { if (document.visibilityState === 'hidden') this.flush(true); }; document.addEventListener('visibilitychange', this.away);
    this.off = record({
      emit: (e) => this.take(e), blockSelector: BLOCK, maskAllInputs: true, maskTextSelector: LINES, maskTextFn: words, maskAttributeFn: attribute, recordCanvas: false, collectFonts: false, inlineStylesheet: false, // the styles come from the site when it's played. The recorder's own copy of them loses fonts and ticks, and doubles the size
      recordCrossOriginIframes: false,
      slimDOMOptions: { script: true, comment: true, headFavicon: true, headMetaDescKeywords: true, headMetaSocial: true, headMetaRobots: true, headMetaVerification: true }, sampling: { mousemove: 100, scroll: 150, input: 'last' },
    });
  }
  take(e) {
    const p = !this.stopped && piece(e); if (!p) return; const n = JSON.stringify(p).length; if (this.all + n > MOST) return this.stop();
    this.held.push(p); this.size += n; this.all += n; this.timer ||= setTimeout(() => this.flush(), this.all === this.size ? 300 : 4000); // the first look goes right away, because some leave in seconds
  }
  flush(going = false) { clearTimeout(this.timer); this.timer = 0; if (!this.held.length) return; const held = this.held, size = this.size; this.held = []; this.size = 0; this.send(held, size, going); }
  /** `drop` forgets what hasn't gone yet, for when they switch it off. */
  stop(drop = false) { if (this.stopped) return; if (drop) { this.held = []; this.size = 0; } this.stopped = true; this.off?.(); clearTimeout(this.end); document.removeEventListener('visibilitychange', this.away); this.flush(); }
}
