// Records a visit, on every screen, so we can watch where people get stuck. PostHog plays it back.
// What's private is taken out here, on the device, before there's anything to send. The rule is that only our own words show: a text, a label or a
// drawing that isn't in the app's own code (tools/words.ts makes the list) comes out as stars or not at all. So a course, a name, a yardage or
// a score is hidden without anyone having to think of it, and so is whatever gets added later. When it may run is up to ui/count.ts. docs/TRACKING.md has the rest.

/** Pages and screens that say the same to everybody. Their words show as they are. */
export const SAME = '#start, #phone, #cookies, #cookieBox, #putting, #tabs, body.doc';
/** Empty boxes in the recording, and a tap in one isn't in it. In these the place you tap says it all: the third course on a list everybody gets, a color of tees, a score, a club, how you rate us, which green is where on a course. The rest is the owner's page and who just joined. */
export const BLOCK = '#found, #topList, #boardCourse, #spreadCourse, #teesBody, #strokes, #ask .pick, #parPick, #hitPick, #whichList, #clubPick, .rate, #pickMap, #tags, #holeGrid, #growthBox, #growthRow, #writeBox, #writeRow, #joined';
/** Here even our own words can say how a round went, like "You beat Bogey". Only the buttons keep theirs, and not the one at the top that says who's ahead. */
const QUIET = '#now, #cheer, #say, #chip, #card, #scoreSum, #scoreNote, #roundBody, #roundsList, #roundsNote, #hcp, #hcpBody, #hit, #hitBody, #spreadCard, #spreadBody, #boardList, #crewList, #teesBody, #putt, #shotBox, #planList, #trackList, #recSay, #recNote';
const LABEL = 'button:not(#chip), summary, label';
/** Two lines on the first screens can say how many rounds someone has. Then they're stars. */
const LINES = '#guestNote, #phoneNote', HIDDEN = '*****', stars = (t) => t.replace(/\S/g, '*');

/** Every text in the app's own code. Set once the list is here, and without it nothing gets recorded. */
let ours = new Set<string>();
export const know = (list: string[]) => { ours = new Set(list); };
const neat = (t) => t.replace(/\s+/g, ' ').trim(), is = (v) => ours.has(neat(v));

/** What a text looks like in the recording. All stars are the same length, because the length of a course's name can give it away. */
export function words(t, e) {
  if (!t.trim()) return t; if (e?.closest(SAME)) return e.closest(LINES) && /^\s*Your\b/.test(t) ? stars(t) : t; if (!e || e.closest('head')) return '';
  return e.id === 'tabGreen' || (is(t) && (!e.closest(QUIET) || e.closest(LABEL))) ? t : HIDDEN; // Green is a color of tees too, so it isn't on the list
}

/** Details that say how something looks or works, never what it says. */
const PLAIN = /^(id|type|role|for|open|hidden|disabled|checked|multiple|rel|media|lang|scope|colspan|data-(tab|stage|device)|xmlns.*|fill|stroke.*|aria-hidden|rr_.*)$/;
/** Where a drawing's parts are. Only our icons keep that, because in a chart it's your numbers and in a square code it's the code. */
const SHAPE = /^(x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|transform|viewbox)$/, ICON = /^0 0 (24 24|36 36)$/;
/** Classes that say how a hole went, or which one you're on. */
const TELLS = /^(gold|silver|bronze|played|off|won|now|mine|few|typed|bare|bunker|water|stream|ongreen)$/;
const OWN_FILE = /^\/(brand|icons|shots|fonts)\//, SAFE_STYLE = /^(display|margin.*|grid-column|line-height|font-size|--ask)$/;
const file = (v) => { try { const u = new URL(v, location.href); return u.origin === location.origin && OWN_FILE.test(u.pathname) ? u.origin + u.pathname : ''; } catch { return ''; } };
/** Pictures and styles lose anything after a ?. The styles get the address that never changes, because Next names its own copy after what's in it and that copy is gone after the next update. */
const address = (k, v) => (/^(xlink:)?href$|^src|^poster$/.test(k) && !v.startsWith('data:') ? v.replace(/[?].*$/, '').replace(/\/_next\/static\/.+\.css$/, document.getElementById('putting') ? '/putting.css' : '/app.css') : v);
/** What a detail of something on the page looks like in the recording. */
export function attribute(name, v, e) {
  const k = name.toLowerCase(); if (k === 'value') return ''; if (/^(a|form)$/i.test(e.tagName) && /^(href|action)$/.test(k)) return '#'; // the link to Safari carries this browser's number
  if (e.closest(`head, ${SAME}`)) return address(k, v);
  if (k === 'class') return v.split(/\s+/).filter((c) => !TELLS.test(c)).join(' '); if (PLAIN.test(k)) return v;
  if (k === 'src') return file(v); if (k === 'aria-current') return e.closest('#tabs') ? v : '';
  if (k === 'style') return v.split(';').filter((s) => SAFE_STYLE.test(s.split(':')[0].trim())).join(';');
  if (SHAPE.test(k)) { const s = e.closest('svg'); return s ? (ICON.test(s.getAttribute('viewBox') || '') ? v : '') : /^(canvas|img)$/i.test(e.tagName) && k !== 'transform' ? v : ''; }
  return is(v) ? v : '';
}

const MOST = 6e6, HOLD = 1.5e6; // a whole round, before it's packed to about a tenth of that, and what may wait for a signal
const FULL = 2, STEP = 3, META = 4, CHANGE = 0, MOVES = [1, 6], STEPS = [CHANGE, ...MOVES, 2, 3, 4]; // what changed, mouse and finger, taps, scrolling, the window. Never typing, and never a drawing's contents
/** The last look at each piece before it's kept. Null drops it. `seen` is what went before, so stars that stay stars aren't sent again each time a yardage moves. `inside` says whether a spot is in one of the empty boxes. */
export function piece(e, seen = new Map(), inside: (id: number) => boolean = () => false, here = location) {
  if (e.type === META) return { ...e, data: { ...e.data, href: here.origin + here.pathname } }; // the address can hold an ad's number
  if (e.type === FULL) return e; if (e.type !== STEP || !STEPS.includes(e.data?.source)) return null; const d = e.data;
  if (MOVES.includes(d.source)) { const positions = (d.positions || []).filter((p) => !inside(p.id)); return positions.length ? { ...e, data: { ...d, positions } } : null; }
  if (d.source === 2) return inside(d.id) ? null : e; if (d.source !== CHANGE) return e;
  const again = (k, v) => { if (seen.get(k) === v) return true; seen.set(k, v); return false; };
  const texts = (d.texts || []).filter((t) => !again(t.id, t.value)), attributes = (d.attributes || []).map((a) => ({ ...a, attributes: Object.fromEntries(Object.entries(a.attributes).filter(([k, v]) => !again(`${a.id} ${k}`, JSON.stringify(v)))) })).filter((a) => Object.keys(a.attributes).length);
  return texts.length || attributes.length || d.adds?.length || d.removes?.length ? { ...e, data: { ...d, texts, attributes } } : null;
}

/** One recording. `send(pieces, size, going)` passes them on, and `going` means the page may be about to disappear. `over(why)` says it ended by itself: 'full', or 'signal' when too much was waiting for one. */
export class Tape {
  declare all: number; declare away: () => void; declare began: number; declare held: any[]; declare off: any; declare out: string[]; declare over: any; declare record: any; declare seen: Map<any, any>; declare send: any; declare size: number; declare stopped: boolean; declare timer: any;
  constructor(record, send, over = (why: string) => {}) {
    this.record = record; this.send = send; this.over = over; this.held = []; this.size = this.all = 0; this.began = Date.now();
    this.away = () => { if (document.visibilityState === 'hidden') this.flush(true); }; document.addEventListener('visibilitychange', this.away); this.film();
  }
  /** Starts with a look at the whole page. The first screens are long, so they're left out while they're hidden. */
  film() {
    this.off?.(); this.seen = new Map(); this.out = ['start', 'phone'].filter((id) => document.getElementById(id)?.hidden);
    this.off = this.record({
      emit: (e) => this.take(e), blockSelector: [BLOCK, ...this.out.map((id) => `#${id}`)].join(', '), maskAllInputs: true, maskInputFn: () => '', maskTextSelector: 'html', maskTextFn: words, maskAttributeFn: attribute, recordCanvas: false, collectFonts: false, inlineStylesheet: false, // the styles come from the site when it's played. The recorder's own copy of them loses fonts and ticks, and doubles the size
      recordCrossOriginIframes: false,
      slimDOMOptions: { script: true, comment: true, headFavicon: true, headMetaDescKeywords: true, headMetaSocial: true, headMetaRobots: true, headMetaVerification: true }, sampling: { mousemove: 100, scroll: 150, input: 'last' },
    });
  }
  /** Another screen came up. */
  screen(id) { if (!this.stopped && this.out.includes(id)) this.film(); }
  inside = (id) => { const n = this.record.mirror?.getNode(id); return !n || !!(n.nodeType === 1 ? n : n.parentElement)?.closest(BLOCK); };
  take(e) {
    const p = !this.stopped && piece(e, this.seen, this.inside); if (!p) return; const n = JSON.stringify(p).length; if (this.all + n > MOST) { this.stop(); return this.over('full'); }
    const first = !this.all; this.held.push(p); this.size += n; this.all += n; this.timer ||= setTimeout(() => this.flush(), first ? 300 : Date.now() - this.began < 6e4 ? 4000 : 20000); // the first look goes right away, because some leave in seconds. On a long round it sends less often, for the battery
  }
  /** With no signal it waits here, never in the phone's storage, so closing the app loses it. */
  flush(going = false) {
    clearTimeout(this.timer); this.timer = 0; if (!this.held.length) return; if (navigator.onLine === false) { if (this.size > HOLD) { this.stop(true); this.over('signal'); } return; }
    const held = this.held, size = this.size; this.held = []; this.size = 0; this.send(held, size, going);
  }
  /** `drop` forgets what hasn't gone yet, for when they switch it off. */
  stop(drop = false) { if (this.stopped) return; if (drop) { this.held = []; this.size = 0; } this.stopped = true; this.off?.(); document.removeEventListener('visibilitychange', this.away); this.flush(); }
}
