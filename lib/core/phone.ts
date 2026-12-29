// Which phone and browser this is, and the taps that put the app on its home screen. Plain logic, no browser.
// Where the taps come from: Apple's iPhone User Guide for iOS 26 and 27, and Google's and Samsung's help. docs/HOME_SCREEN.md.

/** Browsers inside other apps. They can't add anything to the home screen. */
export const INSIDE = /FBAN|FBAV|FB_IAB|IABMV|Instagram|Barcelona|Snapchat|Pinterest|LinkedInApp|TikTok|musical_ly|BytedanceWebview|Line\/|GSA\/|Twitter/i;

/** { os, way, version, pad, safari, carries } for a phone or tablet, or null for a computer. `touch` tells an iPad from a Mac, because it says it is one.
    `safari`: it's Safari on an iPhone, the one place we point at a button. `carries`: from iOS 17.2, a home screen app starts with a copy of the browser's cookies, and of nothing else. ui/carry.ts uses that. */
export function phone(ua, touch = 0) {
  const pad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  if (pad || /iPhone|iPod/.test(ua)) {
    // From iOS 26 on, "iPhone OS 18_6" is frozen, so Safari's own version is the one to go by. Chrome gives only the frozen one.
    const [, a, b] = /Version\/(\d+)(?:\.(\d+))?/.exec(ua) || /OS (\d+)_(\d+)/.exec(ua) || [], version = +(a || 0), is = (way) => ({ os: 'ios', way, version, pad, safari: /^(menu|dots|share)$/.test(way), carries: version > 17 || (version === 17 && +b >= 2) });
    if (/Instagram/.test(ua)) return is('instagram');
    if (INSIDE.test(ua)) return is('inside');
    if (/CriOS/.test(ua)) return is('crios');
    if (!/Version\//.test(ua) || /FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Ddg\/|YaBrowser/.test(ua)) return is('inside');
    return is(pad ? (version >= 26 ? 'pad' : 'oldpad') : version >= 27 ? 'menu' : version === 26 ? 'dots' : 'share');
  }
  if (!/Android/.test(ua)) return null; const is = (way) => ({ os: 'android', way, version: 0 });
  return is(INSIDE.test(ua) || /; wv\)/.test(ua) ? 'chrome' : /SamsungBrowser/.test(ua) ? 'samsung' : 'android');
}

/** Which way an iPhone's Safari has its bars, going by the room they take: 'compact', 'top' or 'bottom' for where the address is, or null when it
    isn't clear, and then the guide asks. m: { screen: [w, h], width, inner, tall, text } where `inner` is the page's height, `tall` is 100lvh and `text`
    the phone's own text size. Measured: compact takes 160, top 214 and bottom 220 on an iPhone 17 Pro (simulator, iOS 26.5). Julio's own, top, takes 211.
    docs/HOME_SCREEN.md has the sources. */
export function bars({ screen: [w, h], width, inner, tall, text = 17 }, version = 26) {
  if (h < w * 2 || Math.abs(width - w) > 1 || text > 23) return null; // a home button, a fold, a zoomed page or very large text: no numbers for those
  const taken = h - inner, low = h - tall > 90; // the address folds away at the bottom, so the tallest the page gets is well short of the screen
  if (low && taken >= 138 && taken <= 172) return 'compact';
  return version === 26 && taken >= 190 && taken <= 235 ? (low ? 'bottom' : 'top') : null; // nobody has shown us these two on iOS 27 yet
}

// A step: the button's picture, what to say, a small note, and the drawing that shows it (ui/phone.ts draws them).
const SHARE = (note, pic?) => ({ icon: 'share', say: ['Tap', 'Share'], note, pic }), MORE = { icon: 'down', say: ['Tap', 'View More'], note: 'Skip it if you see the next one', pic: 'sheet' }, HOME = { icon: 'plus', say: ['Tap', 'Add to Home Screen'], pic: 'list' }, ADD = { icon: 'add', say: ['Tap', 'Add'], note: 'Top right corner', pic: 'add' };
const DOTS = { icon: 'dots3', say: ['Tap the', '3 dots'], note: 'By the web address' }, LOW = 'At the bottom, in the middle';
/** Every way there is. `at` is how far across the bottom the first button sits, in percent, for the arrow. Only Safari on an iPhone has one, because
    there we know, or they told us. Everywhere else the note says where to look. `else` is what to try when the first button isn't there. `fix` titles a
    way that only gets you to the right place. `ask` has no steps: it shows what the bottom of the screen can look like, and they pick. */
export const WAYS = {
  menu: { at: 25, steps: [{ icon: 'lines', say: ['Tap the', '3 lines'], note: 'Next to the web address', pic: 'lines' }, SHARE('Near the top of the list', 'menu'), MORE, HOME, ADD], else: 'ask' }, // iOS 27
  dots: { at: 90, steps: [{ icon: 'dots', say: ['Tap the', '3 dots'], note: 'Next to the web address', pic: 'dots' }, SHARE('In the list', 'menu'), MORE, HOME, ADD], else: 'ask' }, // iOS 26
  top: { at: 50, steps: [SHARE(LOW, 'top'), MORE, HOME, ADD], else: 'ask' }, // 26 and 27 with the address at the top, and a row of buttons
  bottom: { at: 50, steps: [SHARE(LOW, 'bottom'), MORE, HOME, ADD], else: 'ask' }, // and with the address just above that row
  ask: { else: 'hidden' },
  hidden: { at: 50, steps: [{ icon: 'web', say: ['Tap the', 'web address'], note: 'It’s tiny, at the very bottom. The buttons come back.' }], fix: 'Bring the buttons back', else: 'inside' },
  share: { at: 50, steps: [SHARE(LOW, 'row'), { ...HOME, note: 'Slide the list up to find it' }, ADD], else: 'hidden' }, // iOS 18 and older, wherever the address is
  pad: { steps: [SHARE('Top of the screen, on the right'), MORE, HOME, ADD], else: 'padmenu' },
  padmenu: { steps: [{ icon: 'lines', say: ['Tap the', 'lines or dots'], note: 'Next to the web address' }, SHARE('In the list'), MORE, HOME, ADD], else: 'first' },
  oldpad: { steps: [SHARE('Top of the screen, on the right'), HOME, ADD], else: 'padmenu' },
  crios: { steps: [SHARE('Right end of the web address'), MORE, HOME, ADD], else: 'inside' },
  android: { steps: [DOTS, { icon: 'phone', say: ['Tap', 'Add to Home screen'], note: 'It may say “Install” instead' }, { icon: 'add', say: ['Tap', 'Install'], note: 'Or “Add”' }], else: 'chrome' },
  samsung: { steps: [{ icon: 'lines', say: ['Tap the', '3 lines'], note: 'Bottom right corner' }, { icon: 'plus', say: ['Tap', 'Add page to'], note: 'It may say “Add to”' }, { icon: 'phone', say: ['Tap', 'Home screen'] }, { icon: 'add', say: ['Tap', 'Add'] }], else: 'first' },
  instagram: { steps: [{ ...DOTS, icon: 'dots', note: 'Top right corner' }, { icon: 'out', say: ['Tap', 'Open in external browser'] }], fix: 'First, leave Instagram', else: 'inside' },
  inside: { steps: [{ icon: 'compass', say: ['Go to your Home Screen and open', 'Safari'] }, { icon: 'web', say: ['Type', 'beatbogey.com'], note: 'In the bar at the bottom or the top' }], fix: 'First, open it in Safari', else: 'first' },
  chrome: { steps: [{ icon: 'compass', say: ['Go to your Home Screen and open', 'Chrome'] }, { icon: 'web', say: ['Type', 'beatbogey.com'], note: 'In the bar at the top' }], fix: 'First, open it in Chrome', else: 'first' },
};
/** The next way to try, back to the one we started with when there are no more. */
export const another = (way, first) => (WAYS[way].else === 'first' ? first : WAYS[way].else);
