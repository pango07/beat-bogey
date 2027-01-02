# Putting up your own copy

The [README](../README.md#put-up-your-own) gets the app online. This page adds the rest.

## Settings

Set these in your Vercel project under Settings, Environment Variables, then deploy again. All of them are optional.

| Name | What it does |
| --- | --- |
| `COURSES` | States and provinces to include, like `CA,NV,ON`, `NZ` for New Zealand, or `all`. All of them is about 1.1 GB to download at each build. Without it you get the 28 courses in the repo. |
| `DATABASE_URL` | A Postgres database. Turns accounts on, together with the next one. |
| `BETTER_AUTH_SECRET` | Long random text that signs people's sign-ins. Make one with `openssl rand -base64 32`, and keep it secret. |
| `OPEN_SIGNUP` | `1` lets anyone make an account. Without it, new people need an invite. |
| `RESEND_API_KEY`, `MAIL_FROM` | Lets people reset their own password by email, and hear by email when a course they requested is in, through [Resend](https://resend.com). |
| `POSTHOG_TOKEN`, `POSTHOG_HOST` | Counts how the app gets used, in your own [PostHog](https://posthog.com) project. The token starts with `phc_`, and the address is like `https://us.i.posthog.com`. |
| `META_PIXEL_ID` | Counts visits from your own Facebook and Instagram ads. [What both of them get](TRACKING.md). |
| `REPLAYS_PER_DAY` | How many visits to the website PostHog may [record](TRACKING.md#recordings) in a day. 90 without it, and `0` for none. |
| `REPLAYS_IPHONE_PER_DAY` | The same for the iPhone app, which has free recordings of its own. 60 without it. |
| `COUNT_PLAYERS` | `1` counts players for the owner's [growth page](#growth-and-alerts) without PostHog. With PostHog it's already on. |
| `TESTFLIGHT_LINK`, `TESTFLIGHT_HAS` | The public link to an iPhone app's beta, and what its testers' build has. Without the link there's no word of an app. [What to put in them](BETA.md). |
| `APPLE_PUSH_KEY`, `APPLE_PUSH_KEY_ID`, `APPLE_TEAM_ID`, `APPLE_APP_ID` | Notifications to an iPhone app: the text of the `.p8` key from the Apple developer account, the key’s ID, the team’s ID and the app’s bundle ID. Keep the key secret. All four or nothing is sent. The last two also let a friend’s link open the app ([how](FRIENDS.md#friends-with-accounts)). [How it works](#notifications-to-an-iphone-app). |
| `TRUSTED_HOSTS` | Other addresses of the same site, with commas, like `example.com,www.example.com`. Needed when people sign in at more than one. |
| `BETTER_AUTH_URL` | The site's full address. Only needed when you host it somewhere other than Vercel. |

## Accounts and leaderboards

1. In your Vercel project, open **Storage** and add a Postgres database. Neon has a free plan. Vercel fills in `DATABASE_URL`.
2. Add `BETTER_AUTH_SECRET`.
3. Deploy. The build makes the tables.
4. **Make your own account first, before you tell anyone.** The first account runs the group: it makes invites, removes people, and hands out password links.

There's no way back into the owner's account without email set up, so keep that password safe.

Preview copies use their own tables, which start empty at every build. Testing never touches real accounts.

Sharing a round with friends uses the same database, and needs no account. [How often phones ask](FRIENDS.md#what-it-costs-to-run).

## Growth and alerts

The owner has a **Growth** row under You: how many people play, how many are new, whether they come back, and the latest ones. The server only answers the owner's account. [What's counted](TRACKING.md#our-own-count).

From there the owner can turn on alerts for a phone, which arrive even with the app closed. There's nothing to set up: the server makes its own pair of keys the first time and keeps them in the database. On an iPhone the app has to be on the home screen first (iOS 16.4 or newer), because Apple only allows it there. After five new players in an hour, only round numbers send an alert.

## Course requests

Players can request a course, and the same **Growth** page shows the owner which ones people want most. It uses the database and needs no setup. With `RESEND_API_KEY` and `MAIL_FROM` set, players can leave an email, and **Growth** has a button to tell them once their course is in. [How it counts, and what it costs](REQUESTS.md).

## What players think of it

At the end of a round the app asks for one to five stars, then whether they'd rather have it as an iPhone app or keep it as it is. Android phones only get the stars. **Growth** shows the owner the totals.

- **When:** on the results screen, after the last score or Finish round. Not in practice, and never during a round.
- **Skipping:** Done, or just not answering. It comes up after three rounds at most (`TIMES` in `lib/core/ratings.ts`), and never again once they've answered.
- **No signal:** the answer waits on the phone and goes out later. No account needed.
- **Counting:** one browser counts once, and its last answer is the one that counts. One internet address can add ten new ones an hour.
- **What's kept:** the stars, the pick, the time and a random number made for this. Never the course, the scores or the account.

It's one short call for each player who answers, and about 100 bytes. Without a database it doesn't ask. `lib/ui/rate.ts` has the screens, and `server/ratings.ts` the storage.

## Messages to players

**Message players**, also under You for the owner, writes to everyone who plays, with or without an account. It shows on the Play screen the next time they open the app, and as a notification on the phones that turned those on under You, News. The owner can try it on their own phone first. Nothing is ever sent by itself, a message can't go out twice, and it can be taken down from the app, but not off a phone that already got it. It can open a screen of the iPhone app, and it can be for the iPhone app only, which keeps it off the web app and its notifications. The app asks with `GET /api/news?app=1`. `server/news.ts`.

Notifications go through the push service of whoever made the browser (Apple, Google, Mozilla or Microsoft), scrambled so only that phone can read them. `server/webpush.ts` does it, and only ever sends to those four.

## Notifications to an iPhone app

An app can’t use the browser’s kind, so these go straight to Apple. `server/apple.ts` sends them, and `POST /api/push/phone` `{ token, kinds, test }` is where a phone says which ones it wants. The list is the whole list, and an empty one forgets the phone.

| Kind | Who can have it | When |
| --- | --- | --- |
| `friends` | Anyone with an account | A friend finishes a round they show, or adds them |
| `news` | Anyone | The owner sends a message to players |
| `player`, `account` | The owner | Someone new plays, or makes an account |

- **A round is told once,** within three days of being played, with three holes or more. Several at once buzz once, and one player’s rounds buzz at most six times a day. The table is `told`.
- **`test`** is for a copy put on a phone from Xcode. Apple has a separate service for those.
- **A phone is forgotten** when Apple says the app is gone, when it turns everything off, and with its account.
- **Without the four settings** the choice is kept and nothing is sent. The answer says `ready: false`.

## Before other people use it

- Give it your own name and logo. The MIT license doesn't cover ours.
- Rewrite the page about putting at home (`components/putting.tsx`), or take it out. It's for our iPhone app.
- Rewrite the help page, the privacy page and the terms, in `app/(docs)/`. They describe beatbogey.com, not your site, and send people to our mailbox. So does `CONTACT` in `server/courseMail.ts`. If you turn on PostHog or the Meta Pixel, yours has to say so, with a way to turn it off.
- Keep the map credits on the start screen and in About. The [course data's license](../DATA-LICENSE.md) needs them.
- The handicap estimate is our own math, not the official formula. `METHOD` in `lib/core/handicap.ts` can switch to the common one, `usual`. The USGA holds rights over its handicap system and has gone to court over it, so read up before you do.
- Search engines are told to stay away from every address but `www.beatbogey.com`. To have yours found, put your address in place of ours in `SITE` in `app/site.ts`, `next.config.ts`, `public/robots.txt` and `public/sitemap.xml`.

## What shows up in a search

The first screen, [the page about putting at home](PUTTING.md), the help page, the privacy page and the terms. `next.config.ts` sends `X-Robots-Tag: noindex` with everything else, so a new page stays out until you add it there and to `public/sitemap.xml`. It also goes with links that carry something private: `?join=`, `?friend=`, `?invite=`, `?reset=` and `?phone=`. If you add a link like that, add it to the list. Don't block any of these in `robots.txt`, because then a search engine can't read that it should leave them out.

Pages used to end in `.html`. `next.config.ts` forwards those addresses, and `lib/sw.ts` does it when there's no signal. Keep both: they're in people's links and in the App Store.

## Somewhere other than Vercel

It's an ordinary [Next.js](https://nextjs.org/docs/app/getting-started/deploying) app. Run `npm run build`, then `npm start`, on anything with Node. GPS and offline only work over https.

Everything under `/api` is one function in `server/app.ts` that takes a standard web `Request` and answers with a `Response`. Without a database it says accounts are off.

The course list opens near a new player because Vercel says which city a connection seems to be in (`/api/around` in `server/app.ts`). Other hosts don't send those headers, so there the list is by name until someone taps Near me.
