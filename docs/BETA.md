# The invite to the iPhone app

On an iPhone with iOS 18 or newer, the screen that says how to put the website on your phone offers the iPhone app's private beta first, with the website one tap under it and "Not now, just play" under that.

- **When it shows:** once by itself, before they play, where the home screen guide used to. After that it's a card on the first tab until they close it, and a line under You.
- **Who sees it:** iPhones only. iPads, older iPhones and Android phones get the guide they always had.
- **It's off** until a build has `TESTFLIGHT_LINK`, the public link from App Store Connect (`https://testflight.apple.com/join/…`). Vercel's preview copies show it without one, and the last button says there's no link yet. `TRY_BETA=1` does the same on your own computer.
- **Two installs:** someone new to TestFlight has to come back and tap the link a second time, so step 1 says not to open TestFlight, and the page moves to step 2 by itself when they come back.
- **What's in it and what's coming:** the `TESTFLIGHT_HAS` setting names what the testers' build has. Anything it doesn't name reads "Coming next", so the page is never ahead of the app. The words, with spaces between:

  | Word | The build has |
  | --- | --- |
  | `same` | Everything the website has. Not true yet: the app can’t take an email with a course request. |
  | `lock` | Record shot and the wind on the Lock Screen. |
  | `home` | The simulator and the driving range. |
  | `shots` | Where your tee shots finish, over a photo of the hole. |
  | `friends` | Friends with accounts: adding them by code, and playing against one. |
  | `r10` | The Garmin R10 link. Without it, the page says it’s being worked on. |
  | `open` | The app opens from our own button, and asks if it may count. Adds the button to the last step. Turn it on when every tester can get that build: older ones don’t know the link, and Safari says the address is invalid. |
  | `quiet` | Not a feature: it takes out every line about Garmin. |

  Both settings need a new deployment before they show. [The page for a putting ad](PUTTING.md) uses the same link.

## The first screen

It says what this is before anything else: a free golf GPS you use on the course. Every size opens on a hole from above with the yards drawn on it. A phone gets the green end of a long hole, a tablet and a computer get a whole one. Both go on to the same walk: one hole from the tee to the green, with the screen you'd be looking at beside each stop.

- **An iPhone that can run the app** gets **Join the free iPhone beta** first, which opens the invite, and **Use it in your browser** under it. Whoever picks the browser isn't asked again right away: next is the website's own home screen guide.
- **Everyone else** gets **Use it in your browser** first. A computer or an iPad also shows a code to point an iPhone at.
- **To see it again** once you've played on a device, add `?front` to the address.
- **Without the link** the iPhone parts aren't in the page at all. The walk uses the website's own screens then, and skips the Lock Screen.

`components/landing.tsx` has the words and `lib/ui/landing.ts` decides who sees which button. The hole from above and the long hole beside the walk are made-up photos. Every phone screen is a real one, and the number at each stop is the one on that screen. The yards on the first photo are drawn in as an example.

## In the code

`lib/core/beta.ts` decides who sees it, `lib/ui/phone.ts` runs it, and `components/phone-guide.tsx` has the words. The pictures are `public/shots/beta-*.webp`, all from the app itself.

"More than 9,000 real courses" is every course with its holes numbered: 9,207 of 10,164 on December 28, 2026. Players number the other 957 themselves first.

## Offering an account

Nobody needs an account to play. It's offered where it does something for them:

- **At the end of a round,** as a card under the scorecard, never in the way of Done. Three times at most, with three finished rounds between. One No thanks ends it for good (`lib/core/nudge.ts`).
- **After joining the beta,** if they have rounds on the website, because an account is what brings those into the app.
- **Under You,** always.

The app isn't in the App Store, so nothing says "get the app". Buttons say join the beta, and the page names TestFlight next to them.
