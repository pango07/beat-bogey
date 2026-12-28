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
| `RESEND_API_KEY`, `MAIL_FROM` | Lets people reset their own password by email, through [Resend](https://resend.com). |
| `POSTHOG_TOKEN`, `POSTHOG_HOST` | Counts how the app gets used, in your own [PostHog](https://posthog.com) project. The token starts with `phc_`, and the address is like `https://us.i.posthog.com`. |
| `META_PIXEL_ID` | Counts visits from your own Facebook and Instagram ads. [What both of them get](TRACKING.md). |
| `REPLAYS_PER_DAY` | How many visits to the first screens PostHog may [record](TRACKING.md#recordings) in a day. 90 without it, and `0` for none. |
| `COUNT_PLAYERS` | `1` counts players for the owner's [growth page](#growth-and-alerts) without PostHog. With PostHog it's already on. |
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

Players can request a course, and the same **Growth** page shows the owner which ones people want most. It uses the database and needs no setup. [How it counts, and what it costs](REQUESTS.md).

## What players think of it

At the end of a round the app asks for one to five stars, then whether they'd rather have it as an iPhone app or keep it as it is. Android phones only get the stars. **Growth** shows the owner the totals.

- **When:** on the results screen, after the last score or Finish round. Not in practice, and never during a round.
- **Skipping:** Done, or just not answering. It comes up after three rounds at most (`TIMES` in `public/core/ratings.js`), and never again once they've answered.
- **No signal:** the answer waits on the phone and goes out later. No account needed.
- **Counting:** one browser counts once, and its last answer is the one that counts. One internet address can add ten new ones an hour.
- **What's kept:** the stars, the pick, the time and a random number made for this. Never the course, the scores or the account.

It's one short call for each player who answers, and about 100 bytes. Without a database it doesn't ask. `public/ui/rate.js` has the screens, and `server/ratings.js` the storage.

## Messages to players

**Message players**, also under You for the owner, writes to everyone who plays, with or without an account. It shows on the Play screen the next time they open the app, and as a notification on the phones that turned those on under You, News. The owner can try it on their own phone first. Nothing is ever sent by itself, a message can't go out twice, and it can be taken down from the app, but not off a phone that already got it. `server/news.js`.

Notifications go through the push service of whoever made the browser (Apple, Google, Mozilla or Microsoft), scrambled so only that phone can read them. `server/webpush.js` does it, and only ever sends to those four.

## Before other people use it

- Give it your own name and logo. The MIT license doesn't cover ours.
- Rewrite `public/help.html`, `public/privacy.html` and `public/terms.html`. They describe beatbogey.com, not your site, and send people to our mailbox. If you turn on PostHog or the Meta Pixel, yours has to say so, with a way to turn it off.
- Keep the map credits on the start screen and in About. The [course data's license](../DATA-LICENSE.md) needs them.
- The handicap estimate is our own math, not the official formula. `METHOD` in `public/core/handicap.js` can switch to the common one, `usual`. The USGA holds rights over its handicap system and has gone to court over it, so read up before you do.
- Search engines are told to stay away from every address but `www.beatbogey.com`. To have yours found, put your address in place of ours in `vercel.json`, `public/robots.txt`, `public/sitemap.xml`, and the `canonical` and `og:` lines at the top of `public/index.html`, `public/help.html`, `public/privacy.html` and `public/terms.html`.

## What shows up in a search

The first screen, the help page, the privacy page and the terms. `vercel.json` sends `X-Robots-Tag: noindex` with everything else, so a new page stays out until you add it there and to `public/sitemap.xml`. It also goes with links that carry something private: `?join=`, `?invite=`, `?reset=` and `?phone=`. If you add a link like that, add it to the list. Don't block any of these in `robots.txt`, because then a search engine can't read that it should leave them out.

## Somewhere other than Vercel

Without accounts, it's a folder of plain files. Run `npm run build` and put `public/` on any web host. GPS and offline only work over https.

With accounts, `api/index.js` is one function that takes a standard web `Request` and answers with a `Response`. `server/dev.js` shows it running on plain Node.

The course list opens near a new player because Vercel says which city a connection seems to be in (`/api/around` in `server/app.js`). Other hosts don't send those headers, so there the list is by name until someone taps Near me.
