// Which phone and browser this is, and the taps that put the app on its home screen. Plain logic, no browser.
// Where the taps come from: Apple's iPhone User Guide for iOS 26 and 27, and Google's and Samsung's help. docs/HOME_SCREEN.md.

/** Browsers inside other apps. They can't add anything to the home screen. */
const INSIDE = /FBAN|FBAV|FB_IAB|IABMV|Instagram|Barcelona|Snapchat|Pinterest|LinkedInApp|TikTok|musical_ly|BytedanceWebview|Line\/|GSA\/|Twitter/i;

/** { os, way, version, carries } for a phone or tablet, or null for a computer. `touch` tells an iPad from a Mac, because it says it is one.
    `carries`: from iOS 17.2, a home screen app starts with a copy of the browser's cookies, and of nothing else. ui/carry.js uses that. */
export function phone(ua, touch = 0) {
  const pad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  if (pad || /iPhone|iPod/.test(ua)) {
    // From iOS 26 on, "iPhone OS 18_6" is frozen, so Safari's own version is the one to go by. Chrome gives only the frozen one.
    const [, a, b] = /Version\/(\d+)(?:\.(\d+))?/.exec(ua) || /OS (\d+)_(\d+)/.exec(ua) || [], version = +(a || 0), is = (way) => ({ os: 'ios', way, version, carries: version > 17 || (version === 17 && +b >= 2) });
    if (/Instagram/.test(ua)) return is('instagram');
    if (INSIDE.test(ua)) return is('inside');
    if (/CriOS/.test(ua)) return is('crios');
    if (!/Version\//.test(ua) || /FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Ddg\/|YaBrowser/.test(ua)) return is('inside');
    return is(pad ? (version >= 26 ? 'pad' : 'oldpad') : version >= 27 ? 'menu' : version === 26 ? 'dots' : 'share');
  }
  if (!/Android/.test(ua)) return null; const is = (way) => ({ os: 'android', way, version: 0 });
  return is(INSIDE.test(ua) || /; wv\)/.test(ua) ? 'chrome' : /SamsungBrowser/.test(ua) ? 'samsung' : 'android');
}

// A step: the button's picture, what to say, a small note, and the drawing that shows it (ui/phone.js draws them).
const SHARE = (note, pic) => ({ icon: 'share', say: ['Tap', 'Share'], note, pic }), MORE = { icon: 'down', say: ['Tap', 'View More'], note: 'Skip this if you see the next one', pic: 'sheet' }, HOME = { icon: 'plus', say: ['Tap', 'Add to Home Screen'], pic: 'list' }, ADD = { icon: 'add', say: ['Tap', 'Add'], note: 'Top right corner', pic: 'add' };
const DOTS = { icon: 'dots3', say: ['Tap the', '3 dots'], note: 'Top right corner' };
/** Every way there is. `at` is where the first button sits: which edge, and how far across in percent. `else` is what to try next when the first button
    isn't there: people can move Safari's buttons, and a page can't see where they are. `fix` titles a way that only gets you to the right place. */
export const WAYS = {
  menu: { at: ['bottom', 25], steps: [{ icon: 'lines', say: ['Tap the', '3 lines'], note: 'At the very bottom, left of the web address', pic: 'lines' }, SHARE('Near the top of the list', 'menu'), MORE, HOME, ADD], else: 'middle' }, // iOS 27
  dots: { at: ['bottom', 90], steps: [{ icon: 'dots', say: ['Tap the', '3 dots'], note: 'At the very bottom, right of the web address', pic: 'dots' }, SHARE('In the list', 'menu'), MORE, HOME, ADD], else: 'middle' }, // iOS 26
  middle: { at: ['bottom', 50], steps: [SHARE('At the bottom, in the middle', 'middle'), MORE, HOME, ADD], else: 'hidden' }, // 26 and 27 with the other toolbar
  hidden: { at: ['bottom', 50], steps: [{ icon: 'web', say: ['Tap the', 'web address'], note: 'It’s tiny, at the very bottom. The buttons come back.' }], fix: 'Bring the buttons back', else: 'inside' },
  share: { at: ['bottom', 50], steps: [SHARE('At the bottom, in the middle', 'middle'), { ...HOME, note: 'Slide the list up to find it' }, ADD], else: 'hidden' }, // iOS 18 and older
  pad: { at: ['top', 86], steps: [SHARE('Top of the screen, on the right'), MORE, HOME, ADD], else: 'padmenu' },
  padmenu: { at: ['top', 50], steps: [{ icon: 'lines', say: ['Tap the', 'lines or dots'], note: 'Next to the web address' }, SHARE('In the list'), MORE, HOME, ADD], else: 'first' },
  oldpad: { at: ['top', 86], steps: [SHARE('Top of the screen, on the right'), HOME, ADD], else: 'padmenu' },
  crios: { at: ['top', 90], steps: [SHARE('Right end of the web address'), MORE, HOME, ADD], else: 'criosdown' },
  criosdown: { at: ['bottom', 90], steps: [SHARE('Right end of the web address, at the bottom'), MORE, HOME, ADD], else: 'first' },
  android: { at: ['top', 94], steps: [DOTS, { icon: 'phone', say: ['Tap', 'Add to Home screen'], note: 'It may say “Install” instead' }, { icon: 'add', say: ['Tap', 'Install'], note: 'Or “Add”' }], else: 'androiddown' },
  androiddown: { at: ['bottom', 94], steps: [{ ...DOTS, note: 'Bottom right corner' }, { icon: 'phone', say: ['Tap', 'Add to Home screen'], note: 'It may say “Install” instead' }, { icon: 'add', say: ['Tap', 'Install'], note: 'Or “Add”' }], else: 'first' },
  samsung: { at: ['bottom', 92], steps: [{ icon: 'lines', say: ['Tap the', '3 lines'], note: 'Bottom right corner' }, { icon: 'plus', say: ['Tap', 'Add page to'], note: 'It may say “Add to”' }, { icon: 'phone', say: ['Tap', 'Home screen'] }, { icon: 'add', say: ['Tap', 'Add'] }], else: 'first' },
  instagram: { at: ['top', 92], steps: [{ ...DOTS, icon: 'dots' }, { icon: 'out', say: ['Tap', 'Open in external browser'] }], fix: 'First, leave Instagram', else: 'inside' },
  inside: { steps: [{ icon: 'compass', say: ['Go to your Home Screen and open', 'Safari'] }, { icon: 'web', say: ['Type', 'beatbogey.com'], note: 'In the bar at the bottom or the top' }], fix: 'First, open it in Safari', else: 'first' },
  chrome: { steps: [{ icon: 'compass', say: ['Go to your Home Screen and open', 'Chrome'] }, { icon: 'web', say: ['Type', 'beatbogey.com'], note: 'In the bar at the top' }], fix: 'First, open it in Chrome', else: 'first' },
};
/** The next way to try, back to the one we started with when there are no more. */
export const another = (way, first) => (WAYS[way].else === 'first' ? first : WAYS[way].else);
