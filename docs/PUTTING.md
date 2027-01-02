# The page for a putting ad

`/putting` has one job: get an iPhone golfer from an ad about putting at home to the app's beta on TestFlight. The first screen is about yardages, so an ad that promises putting needs a page that talks about putting. It stands alone, with no menu and none of the app's own styles or scripts, because most people open it inside Instagram or Facebook on a slow connection.

- **The words** are in `components/putting.tsx`, the look in `styles/putting.css`, and `lib/ui/putting.ts` runs it. Everything can be read with JavaScript off.
- **How to set up the phone comes from the app.** Since build 8 it lies flat over the ball, 2 feet up. Before that it stood 4 feet away. When the app changes that screen, change the page too.
- **Every button uses `TESTFLIGHT_LINK`** ([BETA.md](BETA.md)). A build without it has no buttons and says the beta isn't open there. Vercel's private copies show the buttons, and a note that they have no link.
- **Who sees what:**

  | On | They get |
  | --- | --- |
  | An iPhone | The button, and the same one along the bottom once the first is out of sight |
  | An Android phone | That putting is iPhone only for now, and the website instead |
  | A computer or an iPad | The button, and a code that opens this page on a phone |

- **The tags in the link** (`utm_source` and so on) go along to the website. The code to scan has its own, `utm_source=qr`.
- **The picture** is a real screen of the app. The carpet in its small camera picture was swapped for a plain one. Nothing else was changed.
- **Price:** it just says free. No "in the beta", nothing about later, and no promise that it stays free.

What it counts is in [TRACKING.md](TRACKING.md). `/test-putting?as=instagram&utm_source=meta` shows each thing PostHog and Meta would get, without sending it. The cookie banner and its choices are the same ones as everywhere else.
