// The invite to the iPhone app's private beta, on the screen that puts the website on a phone. Plain logic, no browser. docs/BETA.md.
// It only shows when a build has the TestFlight link (TESTFLIGHT_LINK), or is a private copy to try it in. Without either, nothing here ever shows.
const LINK = /^https:\/\/testflight\.apple\.com\/join\/\w{4,20}$/;

/** What this build was given, by next.config.ts. test: a private copy with no link, where the last button says so instead of opening TestFlight. */
export const BETA = { link: LINK.test(process.env.BETA_LINK || '') ? process.env.BETA_LINK : '', test: process.env.BETA_TEST === '1' };
/** What the testers' build has, as words in the TESTFLIGHT_HAS setting, like "lock home shots r10". Anything not in it reads "Coming next", so it can go up before the app catches up.
    same: everything the website has. lock: the wind and Record shot on the Lock Screen. home: the simulator and the driving range. shots: where tee shots
    finish. friends: adding them by code. r10: the Garmin R10. open: the app opens from our own button. quiet: say nothing about Garmin at all. docs/BETA.md. */
export type Part = 'same' | 'lock' | 'home' | 'shots' | 'friends' | 'r10' | 'open' | 'quiet';
const HAS = new Set((process.env.BETA_HAS || '').toLowerCase().split(/[\s,]+/));
export const has = (part: Part) => HAS.has(part);
/** Not in the testers' build yet. Nothing named is something it always had. */
export const soon = (part?: Part) => !!part && !has(part);
/** Apple's own app, in the App Store. */
export const TESTFLIGHT = 'https://apps.apple.com/app/testflight/id899247664';
/** The oldest iOS the app opens on. */
export const NEEDS = 18;
/** The button that opens the app once it's installed. What goes after `?` is what a link to another browser takes too (ui/count.ts), because an install through Apple forgets which ad it came from. */
export const opens = (ticket: string) => `beatbogey://hi${ticket ? `?${ticket.replace(/^&/, '')}` : ''}`;
/** Whether this phone can run it. p comes from phone(). An iPad could, stretched, but the app isn't made for one. */
export const invited = (p, beta = BETA) => !!(beta.link || beta.test) && p?.os === 'ios' && !p.pad && p.version >= NEEDS;
/** Where they are, from what's kept in gg.beta: 'offer', then 'flight' while they get TestFlight, then 'app' once they've been sent to it. 'no' is after they hid the card. */
export const step = (kept) => (['flight', 'app'].includes(kept) ? kept : 'offer');
