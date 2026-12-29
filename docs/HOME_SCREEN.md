# Getting it onto a phone's home screen

Beat Bogey is a website that can live on the home screen, where it opens full screen like any app. On Android one button does it. On an iPhone the person has to do it by hand, from Safari's own menus, and no page can press those for them. `lib/ui/phone.ts` shows the guide and `lib/core/phone.ts` holds the steps.

## When it shows

- The first time someone on a phone taps **Use it in your browser**, logs in or makes an account. People who already play in the browser see it once, the next time they open the app, but never in the middle of a round.
- After that, a card on the first tab until they hide it, and a row under You.
- "Not now, just play" goes straight on to where they were headed.
- Not when they come in on a friend's link to join a round. They're on the first tee, so they go straight to the hole, and see it the next time they open the app.
- Never on a computer, and never once it's on the home screen.

It comes before the first course is saved, because on an iPhone the browser and the home screen app keep separate storage.

## Why it looks like this

Safari's menu and the Share panel cover the bottom of the page. A page can't tell which tap someone is on, so "next, next, next" would leave them working from memory. All the steps sit at the top instead, big, with the same symbols the phone uses, and stay in view while the Share panel is open. An orange arrow points at the first button. Under the steps, a clip that loops by itself shows each tap for that phone, ending with the icon landing on the home screen. It's drawn in the page, not a video or a GIF, so it's tiny, sharp and always matches the steps. A tap pauses it, and phones with motion turned off get the same pictures standing still. The pictures are also there one at a time, bigger.

The guide scrolls inside itself, because scrolling the page makes Safari shrink the buttons we point at. On iPhones its text follows the phone's own text size setting.

## The steps

| Phone | First tap | Then | Checked on |
| --- | --- | --- | --- |
| iPhone, iOS 27, Compact | The 3 lines, left of the address | Share, View More, Add to Home Screen, Add | Someone else's iPhone 15 (addtohome.com) |
| iPhone, iOS 26, Compact | The 3 dots, right of the address | Share, View More, Add to Home Screen, Add | Simulator (addtohome.com) |
| iPhone, iOS 26, Top | Share, in the middle of the row at the bottom | View More, Add to Home Screen, Add | First tap: a real iPhone (393 x 852). The rest: simulator |
| iPhone, iOS 26, Bottom | The same | The same | Simulator (addtohome.com) |
| iPhone, iOS 27, Top or Bottom | The same | The same | Nothing yet. We assume it kept iOS 26's row |
| iPhone, iOS 18 and older | Share, in the middle of the row at the bottom | Add to Home Screen, Add | Long-standing layout, not tried |
| iPad | Share, at the top right | View More on newer ones, Add to Home Screen, Add | Not tried |
| Chrome on iPhone | Share, at the end of the address | View More, Add to Home Screen, Add | Not tried |
| Android | Our own button, when the browser offers an install | Install | Pretended in a browser |
| Android without the offer | The browser's menu | Add to Home screen or Install | Not tried |

### Which layout it is

People pick where Safari's address sits (Settings, Apps, Safari: Compact, Bottom or Top), and a page isn't told. It can tell from the room the bars take. On an iPhone 17 Pro, 402 x 874:

| | Page height | 100lvh | Room taken |
| --- | --- | --- | --- |
| Compact | 714 | 754 | 160 |
| Bottom | 654 | 754 | 220 |
| Top | 660 | 812, later 874 | 214 |

Two projects measured the same numbers in the simulator ([one](https://github.com/vinenastudio/knobs/pull/42), [two](https://github.com/teenxgrailed/needt/pull/403)). A screenshot from a real 393 x 852 iPhone with the address at the top has 119 above the page and 92 below, so 211. The simulator's 214 is the same with a status bar 3 taller.

`bars()` in `lib/core/phone.ts` only answers when both numbers fit with room to spare. Otherwise the guide shows three pictures and asks "What's at the bottom of your screen?" That's what happens on phones with a home button, folding phones, zoomed pages, very large text, bars that have folded away, and Top or Bottom on iOS 27. The arrow only shows in Safari on an iPhone. Held sideways, where Safari moves everything, the guide asks to turn the phone upright.

- Safari's version comes from `Version/27` in the user agent. The "iPhone OS" number there stopped at 18.
- "I don't see Share" goes to those three pictures, then to bringing back bars that have folded away.
- Some phones show Add to Home Screen before View More, so that step says when to skip it.
- `navigator.share()` can't help: the panel a page opens has no Add to Home Screen.
- Browsers inside other apps can't do it. Instagram needs its own menu. Most others open Safari or Chrome from our button.

Sources, checked December 26, 2026: Apple's iPhone User Guide ([Turn a website into an app](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)), and [addtohome.com](https://addtohome.com/blog/add-website-to-iphone-home-screen), which tested on an iPhone with iOS 27. Apple moves these buttons, so look again each fall.

## Bringing scores along

On Android the two share storage, so there's nothing to do.

On an iPhone, from iOS 17.2, a new home screen app gets [a copy of the browser's cookies](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/) and nothing else. So a login carries over by itself, and `lib/ui/carry.ts` puts the rest in cookies too: rounds, clubs, shots, settings, corrections, the list of saved courses, the last five cards with friends, and the numbers from [our own count](TRACKING.md#our-own-count) and [PostHog](TRACKING.md#one-person-from-the-ad-to-the-round).

- Those cookies belong to `/carry` alone. That page only exists on the phone. The service worker makes it, and the app opens it out of sight after that, so nothing asks the server for it and the server never gets the scores. A browser that still has the site from before Next.js leaves them for `/carry.html`, so the app looks there second.
- One small cookie, `bb_go`, goes with every request. It holds the cookie settings and how many pieces there are.
- They last a week and are cleared once they've been read, or on sign-out. The browser keeps its own copy of everything.
- There's room for about 30 KB. Old shots are left behind first, then the oldest rounds past the last 300.
- Saved courses are downloaded again.

Before iOS 17.2 nothing comes along, and the guide says so.

## Trying it

`/test-phone?as=menu&open=1` runs the app as if on an iPhone with iOS 27. Add `&layout=top`, `bottom`, `compact` or `none` to draw Safari's bars and take the room they take. The top of `lib/testing/phone.ts` lists the other phones, larger text, made-up rounds and opening from the home screen. It can't show Safari's own menus. Those need a real phone.
