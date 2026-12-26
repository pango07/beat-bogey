# What gets counted

Two services, both off unless a build has IDs for them: [PostHog](https://posthog.com) for how the app gets used, and the Meta Pixel for whether ads work. `public/ui/count.js` does both. Next to them is [our own count of players](#our-own-count), which stays in the app's database.

| Event | When | Details | Meta gets |
| --- | --- | --- | --- |
| `$pageview`, `$pageleave` | The app opens, or is left | How long it was open | |
| `landing_viewed` | The first screen shows, in a browser | | `PageView` |
| `start_chosen` | A button there | `choice`: `play`, `create_account` or `log_in` | `StartPlaying`, for `play` |
| `account_created` | An account is made | | `CompleteRegistration` |
| `course_picked` | Someone taps Get on a course | `holes`, and `kind`: `library` or `built_in` | |
| `play_opened` | A course opens to play | `practice` | |
| `round_started` | The first score of a round | `holes` | `RoundStarted` |
| `round_finished` | A round is finished | `holes`, `played` | |
| `app_installed` | It's put on a home screen. On an iPhone, the first time it opens from there | | |

PostHog's events also carry the browser, device type, screen size, the site you came from and any `utm_` tags. Meta's carry whatever its own code adds: browser, screen size, its cookies, and the ad that was tapped.

## What never goes

Your position, course names, scores, shots, clubs, names, emails, invite links and password links.

- `clean()` is the last stop before PostHog. An event or detail that isn't on its lists is dropped.
- PostHog's click tracking and session recording are off, because buttons and screens here show nearby courses and people's names. So are its remote settings, so nobody can turn them on from PostHog's side.
- Meta's code runs in `meta.html`, an empty page kept out of sight. It has no forms or text to read. Its automatic events are off.
- A visit that starts from an invite, a password link or a link carrying rounds isn't counted at all.

**Keep "Automatic advanced matching" off in Meta's Events Manager.** There's nothing in `meta.html` for it to find, but it has no business here.

## When it's off

- In a browser that sends Global Privacy Control or Do Not Track.
- For each one, when its switch is off: Analytics is PostHog and our own count, Advertising is the Meta Pixel. Turning one off also drops what it had waiting and clears what it kept on the device. The other carries on.
- In `npm run dev`, tests and Vercel's preview copies, even when the IDs are set there.
- With an ad blocker. The app never waits for any of this.

Meta and our own count are also off outside the US, going by the device's time zone, and there PostHog keeps nothing on the device.

## Our own count

The owner's growth page needs to know about players who never make an account, so the app counts them itself. `public/ui/players.js` sends this to `/api/hello`, at most once a day unless a round starts or finishes:

| What | Example |
| --- | --- |
| A random number, made for this browser when they press Just get playing or log in | `0f8e...` |
| The day they started, where they are. Left out if they played before this existed | `2026-12-26` |
| Each day the app was open, with rounds started and finished | `{ "2026-12-26": [1, 1] }` |
| Whether it's on the home screen | `true` |
| Which of the owner's messages it showed, once each | `["5b1c..."]` |

No course, score, position, name or email, and the server doesn't note which account it came with. Switching Analytics off throws the number away. On an iPhone it comes along to the home screen, so one phone isn't two players.

`server/players.js` files each new number as one of these:

- **guest:** new, and playing without an account. The owner gets an alert.
- **account:** new, and made an account within two days. The alert comes from the account instead.
- **early:** already playing before we counted. A player, but never a new one.
- **again:** logged in to an older account, so it's someone's second browser. Not counted as a player.

The owner's own browsers come off the list as soon as they're logged in. One internet address can add 30 new players an hour. For that the server keeps a scrambled form of the address, for about an hour.

It's on when a build has a database and PostHog's IDs, or `COUNT_PLAYERS=1`. A preview copy counts into its own test tables.

## The cookie banner

Counting starts on. The banner at the bottom shows until someone picks OK or changes a switch, and never over the yardages or the home screen guide. On an iPhone, what they picked comes along to the home screen. Change settings opens a switch for each kind: Necessary (always on), Analytics and Advertising. A switch works the moment it's tapped. Outside the US there's no Advertising switch, because there's no advertising there. The privacy page has the same switches, and that's where the companies are named. The banner only shows when a build has an ID and the browser hasn't already said no.

`posthog-js` is pinned to one version, because `stopAnalytics()` in `count.js` empties two of its own queues. Check that still works before moving to a newer one.

## Adding an event

Add it to `EVENTS` in `count.js` with the details it may carry, call `count('name', { ... })`, then update this page and `public/privacy.html`. Details can be numbers, yes or no, or one lowercase word. `npm test` checks the lists, and `/test-count.html` shows the real requests without sending them.

If there's no signal, events wait in `gg.later` and go with the time they really happened, marked `late`. Late ones skip Meta.
