# Getting it onto a phone's home screen

Beat Bogey is a website that can live on the home screen, where it opens full screen like any app. On Android one button does it. On an iPhone the person has to do it by hand, from Safari's own menus, and no page can press those for them. `public/ui/phone.js` shows the guide and `public/core/phone.js` holds the steps.

## When it shows

- The first time someone on a phone taps **Just get playing**, logs in or makes an account. People who already play in the browser see it once, the next time they open the app, but never in the middle of a round.
- After that, a card on the first tab until they hide it, and a row under You.
- "Not now, just play" goes straight on to where they were headed.
- Never on a computer, and never once it's on the home screen.

It comes before the first course is saved, because on an iPhone the browser and the home screen app keep separate storage.

## Why it looks like this

Safari's menu and the Share panel cover the bottom of the page. A page can't tell which tap someone is on, so "next, next, next" would leave them working from memory. All the steps sit at the top instead, big, with the same symbols the phone uses, and stay in view while the Share panel is open. An orange arrow points at the first button. The same steps are there as pictures, one at a time, for anyone who wants to see it first.

The guide scrolls inside itself, because scrolling the page makes Safari shrink the buttons we point at. On iPhones its text follows the phone's own text size setting.

## The steps

| Phone | First tap | Then |
| --- | --- | --- |
| iPhone, iOS 27 | The 3 lines, left of the address | Share, View More, Add to Home Screen, Add |
| iPhone, iOS 26 | The 3 dots, right of the address | Share, View More, Add to Home Screen, Add |
| iPhone, iOS 26 or 27 with Safari's Bottom or Top tabs | Share, in the bottom bar | View More, Add to Home Screen, Add |
| iPhone, iOS 18 and older | Share, in the bottom bar | Add to Home Screen, Add |
| iPad | Share, at the top right | View More on newer ones, Add to Home Screen, Add |
| Chrome on iPhone | Share, at the end of the address | View More, Add to Home Screen, Add |
| Android | Our own button, when the browser offers an install | Install |
| Android without the offer | The browser's menu | Add to Home screen or Install |

- Safari's version comes from `Version/27` in the user agent. The "iPhone OS" number there stopped at 18.
- A page can't see which tab layout Safari has. "I don't see that button" moves on to the next likely place, and ends with typing the address into Safari.
- Some phones show Add to Home Screen before View More, so that step says when to skip it.
- `navigator.share()` can't help: the panel a page opens has no Add to Home Screen.
- Browsers inside other apps can't do it. Instagram needs its own menu. Most others open Safari or Chrome from our button.

Sources, checked December 26, 2026: Apple's iPhone User Guide ([Turn a website into an app](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)), and [addtohome.com](https://addtohome.com/blog/add-website-to-iphone-home-screen), which tested on an iPhone with iOS 27. Apple moves these buttons, so look again each fall.

## Bringing scores along

On Android the two share storage, so there's nothing to do.

On an iPhone, from iOS 17.2, a new home screen app gets [a copy of the browser's cookies](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/) and nothing else. So a login carries over by itself, and `public/ui/carry.js` puts the rest in cookies too: rounds, clubs, shots, settings, corrections and the list of saved courses.

- Those cookies belong to `carry.html` alone. The app opens that page out of sight once the service worker has it stored, so the request never leaves the phone and the server never gets the scores.
- One small cookie, `bb_go`, goes with every request. It holds the cookie settings and how many pieces there are.
- They last a week and are cleared once they've been read, or on sign-out. The browser keeps its own copy of everything.
- There's room for about 30 KB. Old shots are left behind first, then the oldest rounds past the last 300.
- Saved courses are downloaded again.

Before iOS 17.2 nothing comes along, and the guide says so.

## Trying it

`/test-phone.html?as=menu&open=1` runs the app as if on an iPhone with iOS 27. The top of that file lists the other phones, larger text, made-up rounds and opening from the home screen. It can't show Safari's own menus. Those need a real phone.
