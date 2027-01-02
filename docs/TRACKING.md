# What gets counted

Two services, both off unless a build has IDs for them: [PostHog](https://posthog.com) for how the app gets used, and the Meta Pixel for whether ads work. `lib/ui/count.ts` does both. Next to them is [our own count of players](#our-own-count), which stays in the app's database.

| Event | When | Details | Meta gets |
| --- | --- | --- | --- |
| `$pageview`, `$pageleave` | The app opens, or is left | How long it was open | |
| `landing_viewed` | The first screen shows, in a browser | | `PageView` |
| `start_chosen` | A button there | `choice`: `app`, `play`, `create_account` or `log_in` | `StartPlaying`, for `play` |
| `account_created` | An account is made | | `CompleteRegistration` |
| `$screen` | A screen or a box opens | `$screen_name`, like `find_course`, `round_setup`, `hole`, `green`, `scorecard` or `sign_up`. Never which course, or whose round | |
| `guide_shown` | The home screen guide comes up | `first`: by itself, before they play. `kind`: `steps` (by hand, like on an iPhone), `button` (Android's own install) `move` (inside Facebook, Instagram and the like, which can't do it) or `beta` (the invite to the iPhone app) | |
| `guide_steps` | They tap Show me how | `kind` | |
| `guide_moved` | They tap Open in Safari or Open in Chrome | | |
| `guide_answered` | They answer Android's own install question | `yes` | |
| `guide_skipped` | Not now, just play | `step`: `offer`, `steps`, `beta` or `beta_steps` | |
| `beta_chosen` | A button on the invite to the iPhone app's beta ([BETA.md](BETA.md)) | `choice`: `join` or `web` | |
| `beta_step` | They go off to get TestFlight, or on to the app there | `step`: `testflight` or `app` | |
| `beta_opened` | They tap Open Beat Bogey, once the iPhone app is installed | | |
| `guide_left` | The page goes out of sight with the guide still up. On an iPhone that's leaving, or going to look for the new icon | `step` | |
| `course_picked` | Someone taps Get on a course | `holes`, and `kind`: `library` or `built_in` | |
| `course_saved` | It finished downloading | The same | |
| `play_opened` | A course opens to play | `practice` | |
| `round_started` | The first score of a round | `holes` | `RoundStarted` |
| `holes_scored` | A round has 9 scores, and again at 18. Plenty of people never press Finish | `holes`, `played` | |
| `round_finished` | A round is finished | `holes`, `played` | |
| `friends_added` | Someone adds the first friend to a round, to keep their score on this phone. Never who, or how many | | |
| `friends_shared` | A round gets its code, so friends can join it. Never the code | | |
| `friends_joined` | Someone joins a friend's round | | |
| `feature_used` | Someone uses a feature on purpose. [Which ones](#features) | `feature`: its name, and nothing else | |
| `putting_landing_viewed` | [The page for a putting ad](PUTTING.md) opens | `device`: `iphone`, `android` or `desktop`, with an iPad as `desktop`. `fbclid`: whether the link came from an ad or a post on Facebook or Instagram. Never the click number itself | `PageView`, and `ViewContent` with `content_name` `putting_landing` |
| `testflight_clicked` | A tap on any button there that opens TestFlight | `placement`: `hero`, `sticky` or `directions`, and `device` | `TestFlightClick` |
| `directions_viewed` | Its steps come into view, once | | |
| `faq_opened` | A question there is opened | `question` | |
| `web_app_clicked` | A tap there on a link to the website | `placement`: `hero`, `directions` or `footer` | |
| `qr_shown` | It opens on a computer or an iPad, with the code to scan | | |
| `app_installed` | It's put on a home screen. On an iPhone, the first time it opens from there | | |

PostHog's events also carry the browser, device type, screen size, the site you came from and any `utm_` tags. We add:

| On every event | What |
| --- | --- |
| `place` | `browser`, `home_screen`, `facebook_app`, `instagram_app` or `other_app` |
| `first_source`, `first_medium`, `first_campaign`, `first_ad` | What first brought this person, from the link's `utm_source`, `utm_medium`, `utm_campaign` and `utm_content`. Without tags `first_source` is `friend` (a link to join a round, or to be friends), `facebook`, `instagram`, `search`, `other_site` or `direct`. `earlier_visit` was here before we kept this, and `unknown` is a home screen app that couldn't tell |
| `matched` | On the home screen only: whether it knows the browser visit it came from |

Meta's carry whatever its own code adds: browser, screen size, its cookies, and the ad that was tapped.

## Features

`feature_used` says that somebody used a feature, by name. It's for what people do on purpose, not for what shows or runs by itself, and it never says how it came out.

**Using the same one again within ten minutes is the same use**, until the app is opened anew. A hole takes longer than that, so a feature counts about once a hole. Without it, the number of `record_shot` in a round would come close to being the score, and that stays on the device.

| `feature` | Counts when they |
| --- | --- |
| `record_shot` | Record a shot at their ball, on a hole or from Home |
| `score_entry` | Put in or change a score, theirs or a friend's |
| `club_pick` | Pick a club, for the shot ahead or to say which one they hit |
| `shot_details` | Tap the yardages, to see what the hill, the wind and the hazards do |
| `view_change` | Switch between Tabletop, Behind the ball and Yardage book, or look from above |
| `flyover` | Fly the hole |
| `aim_dot` | Tap or drag a spot on the hole, for the yards to it |
| `call_shot` | Call a shot before they hit it |
| `green_slope` | Open a green that has slopes, or move the ball on it |
| `pins` | Drag the pin to where it is today |
| `wind` | Open the wind |
| `tees` | Pick their tees, or put a tee's yards right |
| `game_plan` | Open the game plan |
| `tournament_mode` | Turn it on |
| `round_setup` | Change something on the setup screen: the holes, where they start, what to keep |
| `practice` | Start a practice round |
| `number_holes` | Tap a green to say which hole it is, on a course the map doesn't number |
| `my_shots` | Open the shots on a hole |
| `my_clubs` | Type in how far they hit a club |
| `round_recap` | Open a finished round. At the end of a round it comes up by itself, and that doesn't count |
| `hitting_stats` | Open How far you hit it |
| `shot_spread` | Open Where your tee shots go |
| `handicap` | Open the handicap estimate |
| `leaderboard` | Pick a course or a list on the leaderboard, logged in |
| `friend_round` | Add a friend to a round, share one or join one |
| `friend_add` | Become friends with someone, with accounts |
| `offline_course` | Get a course, to play with no signal |
| `course_request` | Request a course |
| `rate_round` | Answer how the app was |
| `notifications_on` | Turn on news notifications |

Going by what you really hit isn't here, because it's on from the start and works by itself.

To add one, put its name in `FEATURES` in `count.ts`, call `used('name')` where it happens, and add it above. Box and button lists in `app.ts` (`OPENS`, `TAPS`) cover the ones that are only a tap. `npm test` checks that all three agree.

## One person, from the ad to the round

PostHog tells people apart by a random number it keeps in the browser. Two moves would lose it, and then one person looks like two, the first of whom left right at the guide:

- **From the browser to the home screen, on an iPhone.** The two keep separate storage. The number and what brought them go along with the scores, in cookies the server never gets ([how](HOME_SCREEN.md#bringing-scores-along)). The app has to be stored first, so PostHog waits up to 45 seconds for them, and events wait with it. Needs iOS 17.2, and the guide has to have been open: someone who adds the app from the first screen on their own comes through as new. `app_installed` with `matched` false counts the ones that didn't join up.
- **From Facebook's or Instagram's browser to Safari or Chrome.** The number goes in the link our button opens, as `v`, good for an hour. Instagram opens the page's own address instead, so while the guide is up the address has it.

- **From the website to the iPhone app.** An install through Apple forgets the ad. So the last step of the beta invite has a button, Open Beat Bogey, and its link carries the number and the tags the same way: `beatbogey://hi?v=…&utm_source=…`, good for an hour. Someone who opens the app from their Home Screen instead comes through as new, with `first_source` `unknown` and `matched` false. The button is only there when `TESTFLIGHT_HAS` names `open` ([BETA.md](BETA.md)), because older builds of the app don't know the link.

On Android the home screen app and Chrome share storage, so nothing has to move. Two browsers, or a phone and a computer, still count as two people, and so does one phone after its storage is cleared.

Nothing is handed over with Analytics off or outside the US.

## The iPhone app

It sends to the same PostHog project: it reads the token from this site's `/count.json`. Every event has `place` `iphone_app`, `$app_version`, and the same `first_` details, so one funnel can go from `landing_viewed` to `round_finished`. For someone's first time in the app, use `app_opened` with `place` `iphone_app`.

- **It asks first.** Nothing is counted until someone says yes, and the switch is under You, Settings. The website starts on, the app starts off.
- **Events:** `app_installed` (the first yes), `app_opened`, `$screen`, `account_created`, `course_picked`, `course_saved`, `play_opened` (`kind`: `round`, `practice`, `simulator` or `range`), `round_started`, `holes_scored`, `round_finished`, `friend_added`, `friends_shared`, `friends_joined`. Newer versions also send `feature_used`, with the same names and the same ten minutes.
- **Never:** Meta, recordings, or our own count of players. It tells PostHog not to keep the internet address or look up a place.
- **Not Apple's "tracking":** it uses no advertising ID and shares nothing with an ad company. Sending any of it to Meta would change that: it needs Apple's own permission prompt and new privacy answers first.

## What never goes

Your position, course names, scores, shots (where from, how far, how many), clubs, names, emails, invite links, password links, and the codes and names of a round with friends. `ui/friends.ts` and `ui/crew.ts` take the code out of the address before anything is counted.

- `clean()` is the last stop before PostHog. An event or detail that isn't on its lists is dropped.
- PostHog's click tracking and its own session recording are off, because buttons and screens here show nearby courses and people's names. So are its remote settings, so nobody can turn them on from PostHog's side. We [record visits](#recordings) ourselves instead.
- Meta's code runs in `/meta`, an empty page kept out of sight. It has no forms or text to read. Its automatic events are off.
- A visit that starts from an invite, a password link or a link carrying rounds isn't counted at all.

**Keep "Automatic advanced matching" off in Meta's Events Manager.** There's nothing in `/meta` for it to find, but it has no business here.

## Recordings

`lib/ui/replay.ts` records a visit on every screen, in the browser and on the home screen, and on the putting, help, privacy and terms pages. PostHog plays them back under Session replay, and next to the person in a funnel.

- **What's in it:** which screens open, our own words and buttons, taps, and scrolling.
- **What's hidden:** everything that isn't our own. `tools/words.ts` lists every text in the app's code before a build, in `/vendor/words.json`. A text or a label that isn't on that list comes out as five stars, so courses, names, yardages, scores and emails are hidden without anyone having to think of them, and so is whatever gets added later. Clubs, tee colors and the names of scores are in the code too, so the list leaves them out by hand. A few boxes have words of ours that say how a round went, like "You beat Bogey". `QUIET` in `replay.ts` names them, and only their buttons keep their words.
- **What's an empty box:** the course list, the pickers for tees, scores, clubs, pars and stars, the map where you number the holes, the map and the 3D hole, charts, square codes, and the owner's pages. `BLOCK` names them. A tap in one of the pickers isn't in the recording either, because where you tap says what you picked.
- **Never in it:** anything typed, where links go, and everything after a `?` in an address.
- **Adding something:** you only have to think about recordings when your own words, or the place somebody taps, give away how they played. Then it goes in `QUIET` or `BLOCK`. `node --test test/replay.test.ts` checks that no club, state or course got on the list.
- **Where it never runs:** with Analytics off (switching it off partway throws away what hadn't gone yet), after Global Privacy Control or Do Not Track, from an invite or password link, in the owner's own account, for someone who's saving data, or outside the US. `/email` isn't recorded either, because its address belongs to one person.
- **People who picked before this:** the banner they said OK to was about the first screens. It asks them once more, and until they answer, only the first screens are recorded. Raise `WORDING` in `count.ts` whenever the banner starts to cover more.
- **When it ends:** when the app closes, or at 6 MB before packing. After half an hour away PostHog calls it a new visit, and so it's a new recording.
- **No signal:** it waits in memory, up to 1.5 MB, and never in the phone's storage. Past that, or when the app closes, it's gone. An app that opens with no signal gets recorded from when it has one.
- **How many:** `POST /api/replay` lets 90 visits a day through, so it stays inside PostHog's 5,000 free a month with room for other projects: 50 that start on a page you see before you play, and 40 that start past it, so a good day for an ad doesn't use up the ones of people playing. `REPLAYS_PER_DAY` changes that, and `0` turns it off. Without a database there are none, because nothing keeps the count. The iPhone app asks the same way, with `{ "share": "iphone" }`, and has 60 a day of its own (`REPLAYS_IPHONE_PER_DAY`), because PostHog's 2,500 free ones for phone apps are counted apart.
- **What it weighs:** the recorder and the list are about 70 KB, fetched once the page has loaded, and only for a visit that gets recorded. They aren't part of the app that's stored on the phone. The first look at the page is about 12 KB, and walking a hole adds a few KB a minute, because stars that stay stars aren't sent again. On a computer pretending to be a phone, the 3D hole kept its 60 frames a second, with one pause of about a tenth of a second when it starts. Not measured on a real phone.

The styles, fonts and pictures aren't in the recording. PostHog's player gets them from the site, so `next.config.ts` lets other sites load those files, and `tools/stamp.ts` keeps a copy of the styles at `/app.css` and `/putting.css`, addresses that never change. After a redesign, old recordings show the new styles.

It uses the recorder that comes with `posthog-js` directly, because PostHog's own way of starting it needs the remote settings. The recordings go through `posthog.capture('$snapshot')` like PostHog's do. That isn't in their docs, so try `/test-count?replay=1` before moving to a newer version: it shows each piece and plays the recording back. "Record user sessions" has to be on in the PostHog project, or PostHog drops them.

## When it's off

- In a browser that sends Global Privacy Control or Do Not Track.
- For each one, when its switch is off: Analytics is PostHog and our own count, Advertising is the Meta Pixel. Turning one off also drops what it had waiting and clears what it kept on the device. The other carries on.
- In `npm run dev`, tests and Vercel's preview copies, even when the IDs are set there.
- With an ad blocker. The app never waits for any of this.

Meta and our own count are also off outside the US, going by the device's time zone, and there PostHog keeps nothing on the device.

## Our own count

The owner's growth page needs to know about players who never make an account, so the app counts them itself. `lib/ui/players.ts` sends this to `/api/hello`, at most once a day unless a round starts or finishes:

| What | Example |
| --- | --- |
| A random number, made for this browser when they press Use it in your browser or log in | `0f8e...` |
| The day they started, where they are. Left out if they played before this existed | `2026-12-26` |
| Each day the app was open, with rounds started and finished | `{ "2026-12-26": [1, 1] }` |
| Whether it's on the home screen | `true` |
| Which of the owner's messages it showed, once each | `["5b1c..."]` |

No course, score, position, name or email, and the server doesn't note which account it came with. Switching Analytics off throws the number away. On an iPhone it comes along to the home screen, so one phone isn't two players.

`server/players.ts` files each new number as one of these:

- **guest:** new, and playing without an account. The owner gets an alert.
- **account:** new, and made an account within two days. The alert comes from the account instead.
- **early:** already playing before we counted. A player, but never a new one.
- **again:** logged in to an older account, so it's someone's second browser. Not counted as a player.

The owner's own browsers come off the list as soon as they're logged in. One internet address can add 30 new players an hour. For that the server keeps a scrambled form of the address, for about an hour.

It's on when a build has a database and PostHog's IDs, or `COUNT_PLAYERS=1`. A preview copy counts into its own test tables.

## The cookie banner

Counting starts on. The banner at the bottom shows until someone picks OK or changes a switch, and never over the yardages or the home screen guide. It comes back once when it covers more than what they picked under ([recordings](#recordings)). On an iPhone, what they picked comes along to the home screen. Change settings opens a switch for each kind: Necessary (always on), Analytics and Advertising. A switch works the moment it's tapped. Outside the US there's no Advertising switch, because there's no advertising there. The privacy page has the same switches, and that's where the companies are named. The banner only shows when a build has an ID and the browser hasn't already said no.

`posthog-js` is pinned to one version, because `stopAnalytics()` in `count.ts` empties two of its own queues, and [recordings](#recordings) lean on parts that aren't in its docs. Check that still works before moving to a newer one.

## Adding an event

Add it to `EVENTS` in `count.ts` with the details it may carry, call `count('name', { ... })`, then update this page and the privacy page, `app/(docs)/privacy/page.tsx`. Details can be numbers, yes or no, or one lowercase word. For a feature there's no new event: see [Features](#features). `npm test` checks the lists, and `/test-count` shows the real requests without sending them. `/test-putting` does the same for the page for a putting ad.

If there's no signal, events wait in `gg.later` and go with the time they really happened, marked `late`: the last 50, and next to them the last 150 features used. Late ones skip Meta.
