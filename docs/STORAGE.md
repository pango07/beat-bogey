# What the app keeps on the device

For anyone changing the screens: these names and shapes are on people's phones already. Keep them, or read the old one and carry it over. Nothing here is encrypted, and none of it leaves the device except what `ui/account.ts` sends for a signed-in player (rounds, clubs, a few settings), a round someone chose to share with friends ([FRIENDS.md](FRIENDS.md)), the courses they request, with an email if they leave one ([REQUESTS.md](REQUESTS.md)), [what they think of the app](DEPLOY.md#what-players-think-of-it), and the events and player count in [TRACKING.md](TRACKING.md).

Storage belongs to one web address. The app's first address, `golf-gps-seven.vercel.app`, and `www.beatbogey.com` each have their own. `ui/move.ts` offers to carry rounds, clubs and the list of saved courses over in a link, and asks on the new side before adding them.

## localStorage

Every key starts with `gg.` and holds JSON, except the `ph_` ones, which are PostHog's. `store` at the top of `ui/app.ts` reads and writes them.

| Key | What | Shape |
|---|---|---|
| `gg.opt` | Settings | `{ plays, wind, tour, dark, awake, clubs, shots, askClub, real, plan, home, view }`, `home` is `false` for the old Home, `view` is `tabletop`, `behind` or `book` |
| `gg.rounds` | Rounds and scores | `[{ id, course, day, at, scores: { "7": 4 }, done?, tee?, pars?, nine?, from?, skip?, hide?, edited, synced? }]`, see `core/rounds.ts` and [SETUP.md](SETUP.md). `edited` differing from `synced` means not sent yet |
| `gg.clubs`, `gg.bagAt` | Yards per club, and when they last changed | `{ "7 iron": 150 }`, ms. The names are `CLUBS` in `core/clubs.ts` |
| `gg.calls` | Called shots, the last 500 | `[{ course, hole, at, d, long, right, in }]`, yards long and right of the target |
| `gg.shots` | Spots you hit from, the last 150 rounds. Never sent anywhere. Dropped with their round, and all of them on sign-out | `[{ course, day, at, round?, holes: { "7": { s: [[lat, lon, flags?, club?]], done?, green? } } }]`. The first spot is the tee. Flags: 1 the app filled it in, 2 not counted. The club is what the shot that ended there was hit with, once they said: `"D"`, `"7i"`, `"PW"`, see `CODES` in `core/clubs.ts`. With a club, flags is always there, `0` for none. See `core/shots.ts` and [HITTING.md](HITTING.md) |
| `gg.groups` | Cards with friends on them, the last 150. [FRIENDS.md](FRIENDS.md). `me` is my player, `dev` this phone's number in that group, `round` my own round, `code` there once it's shared, `dirty` when something hasn't gone out. Dropped with their round, and all of them on sign-out | see the top of `core/group.ts`, plus `{ me, dev, round?, done?, code?, made?, seen?, dirty?, ended? }` |
| `gg.friends`, `gg.myname` | Names typed before, to add with one tap, and my own name on a shared card | `["Ann"]`, `"Jo"` |
| `gg.join` | A code from a link that hasn't been used yet | `"K7RM2P"` |
| `gg.add` | A friend's code from their link, until they say yes or close it | `"BGYK72KM"` |
| `gg.crew` | My friend code, my friends and the rounds they show, as the server last said. Gone on signing out | `{"code":"BGYK72KM","friends":[…],"rounds":[…]}` |
| `gg.asks` | Courses they requested, up to 30, and a random number used for nothing else. `dirty` while something hasn't gone out. A course leaves the list when it's in the app and they've seen that. Stays on sign-out, because it isn't tied to an account. `mail` is where to write when one is in, only if they left it, `post` while a change to it hasn't gone out, and `heard` when the server last answered. [REQUESTS.md](REQUESTS.md) | `{ id, list: [{ name, city, lat?, lon?, at }], dirty, mail?, post?, heard? }` |
| `gg.rate` | What they answered at the end of a round, how often it was asked, and a random number used for nothing else, made with the first answer. `dirty` while something hasn't gone out. Stays on sign-out, because it isn't tied to an account. [After a round](DEPLOY.md#what-players-think-of-it) | `{ id, stars?, want?, shown, dirty? }`, `want` is `app` or `same` |
| `gg.pins` | Today's pin positions | `{ day, "oak-creek\|7": ... }`, dropped the next day |
| `gg.hand` | Wind set by hand, good for 4 hours | `{ speed, from, at }` |
| `gg.wx`, `gg.wxgrid` | Saved forecasts | by place |
| `gg.here` | Last known position, to sort courses | `{ lat, lon }` |
| `gg.last` | The round to resume | `{ id, n, at }` |
| `gg.known` | The list entry of every saved or played library course, so it opens and scores without the list | `{ id: course }` |
| `gg.started` | The start screen has been passed. Without it, the app opens there | `1` |
| `gg.tees` | Course rating the player typed in, for the tees they play now, and a slope from versions that asked for one. New rounds take a copy | `{ id: { rating, slope? } }` |
| `gg.teebox` | The tees they play at each course, and the numbers typed from the card: the color's total, single holes, and the rating while another color is in use. [TEES.md](TEES.md) | `{ id: { use: "White", set: { "White": { yards: 6104, fix?: { "7": 155 }, rating? } } } }` |
| `gg.setup` | What they picked before a round. `now` is today's, until a score makes it a round, and `last` is which nine they play at each course. [SETUP.md](SETUP.md) | `{ now: { course, day, nine?, from?, skip?, hide? }, last: { id: 1 } }` |
| `gg.pars` | Pars the player corrected. New rounds take a copy, so an old round keeps its own | `{ id: [4, 3, ...] }` |
| `gg.nums` | Holes the player numbered, at courses the map has no numbers for: where the green is, and the tee if they showed one. `0` is a number they took back. Kept by place and not by position in the file, so a rebuilt course keeps them. Never sent anywhere | `{ id: { "5": [greenLat, greenLon, teeLat?, teeLon?] } }` |
| `gg.beta` | The invite to the iPhone app: `flight` once they've gone for TestFlight, `app` once they've gone on to the app, `no` once they've hidden its card. [BETA.md](BETA.md) | `"flight"` |
| `gg.nudge` | How often the end of a round has offered a free account, how many finished rounds there were the last time, and whether they said no thanks. [BETA.md](BETA.md#offering-an-account) | `{ shown, at, no? }` |
| `gg.phone` | The home screen guide: `asked` once they've seen it, `hide` once they've hidden its card. [HOME_SCREEN.md](HOME_SCREEN.md) | `"asked"` |
| `gg.installed` | It has been opened from the home screen, so that's only counted once | `1` |
| `gg.nocount` | What they picked in the cookie settings: `0` is everything on, `1` is only necessary, `analytics` or `ads` is just that one off. Never clear it | `1` |
| `gg.told` | Which wording of the banner they picked under (`WORDING` in `lib/ui/count.ts`). Without the newest one, people who have Analytics on get asked once more | `2` |
| `gg.player`, `gg.began` | [Our own count](TRACKING.md#our-own-count): this browser's random number and days not sent yet, and the day they started. Gone when Analytics is switched off | `{ id, from, days: { "2026-12-26": [1, 0] }, sent }`, `"2026-12-26"` |
| `gg.push` | Notifications switched on for this phone | `{ kinds: ["news"], endpoint, at }` |
| `gg.news` | Messages from the owner, when the newest one closed was sent, and `off` when they don't want them on the Play screen | `{ list, seen, off? }` |
| `gg.draft` | The owner's unsent message. Gone on sign-out | `{ title, body, link }` |
| `gg.growth` | The owner's growth page as last seen. Gone on sign-out | see `ui/growth.ts` |
| `gg.first` | What first brought this person: the link's tags, or the kind of site. On an iPhone's home screen, also the PostHog number that came from the browser. Gone when Analytics is switched off. [TRACKING.md](TRACKING.md) | `{ source, medium, campaign, ad, at, id? }` |
| `gg.later` | Things to count once there's a signal, the last 50. [TRACKING.md](TRACKING.md) | `[{ name, details, at }]` |
| `gg.me`, `gg.gone`, `gg.boards` | Who is signed in, rounds deleted but not told to the server yet, the last leaderboards | see `ui/account.ts` |

## Cookies

Besides the login, there are only these, and only on iPhones and iPads: `bb_go` and `bb_bring0` to `bb_bring7`, a copy of the above for the app on the home screen. [HOME_SCREEN.md](HOME_SCREEN.md) says how that works.

## Caches

| Cache | What | Cleared by |
|---|---|---|
| `golf-gps-<version>` | The app itself, listed in `sw.js` by `tools/offline.ts`, which makes that file from `lib/sw.ts` | the next version |
| `golf-courses` | Courses the player saved. `ui/saved.ts` | only the player |
| `golf-library` | The library's two lists. `core/library.ts` | replaced when a newer one is fetched |

`tools/offline.ts` runs in every build (`next.config.ts`). It takes the list from what Next made and from `public/`, so a new file gets there by itself. The same code always gives the same version, so nobody is asked to update for nothing. `public/library/` is left out on purpose, because players save courses one at a time.

## Playing without an account

Already how it works: rounds live in `gg.rounds` and stay until the player deletes them or clears the browser's data. iPhones can also clear a website's storage after about a week without a visit, unless it was added to the Home Screen, which is why [the guide](HOME_SCREEN.md) comes before the first round. Signing in later sends every round on the device up.

## What the handicap uses

- It's our own math, `METHOD = 'own'` in `core/handicap.ts`: strokes over the course rating, then the average of the better half of the last 20 rounds.
- Ratings aren't in the course files, and there is no free, open source for them. The player types one from the card (`gg.tees`), and the round keeps a copy.
- Without one, a round is measured against par, which is rougher.
- Pars can be corrected on the scorecard (`gg.pars`), because about one library course in eight has a wrong one. `si` (stroke index) is missing on some; the estimate then spreads strokes evenly.

## Courses that came off

`public/retired.json` names courses that shipped once and don't anymore. Rounds played there still open, sync and show their total. They count for the handicap when the pars are known: from the round itself, or from a copy of the course still saved on the phone. Taking a course out of `courses/index.json` means adding a line here: id, name, city and hole count. A line is only used when the library doesn't have that id: seven of these courses came back from the open map under the same ids, so the rounds played there are whole again.

## Where course files live

`public/courses/` and `public/scenes/` hold the 28 courses that come with the code. `public/library/` holds the ones `npm run courses` downloaded, one file each, about 130 KB to send to a phone. Git ignores that folder, because all of it is over 3 GB. The files are in [beat-bogey-courses](https://github.com/pango07/beat-bogey-courses). `VERSION` in `tools/courses.ts` names the exact version the app gets, so putting an older app back brings its courses back too. `base` in `catalog.json` lets them live at another address later without a new app.
