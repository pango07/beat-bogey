# Playing with friends

One scorecard for everyone in the group. `lib/core/group.ts` holds the card and the words, `lib/ui/friends.ts` the screens, and `server/party.ts` the place where phones meet.

## Two ways to play, one card

- **One phone.** Add your friends' names and tap in everyone's score. When you walk off a green the app asks for yours, then for each of theirs. No signal, no account, and nothing leaves the phone.
- **Everyone's phone.** Tap Share the round. Friends point their camera at the square, open the link, or type the six-letter code. Then each phone asks only for its own player, and everybody sees every score. Someone without a phone stays on yours.

The two mix. Anyone can also tap any square on the card to fix it, like a paper one.

## Who's winning

- The lowest score leads, counted against par so far, so someone two holes behind still compares.
- A hole is won by the one lowest score, once everybody has one. A tie is a tie.
- Up to 8 players. No strokes given: everyone plays level.
- The match against Bogey is still there on the first screen of your own round.

## Joining

- The link is `/?join=K7RM2P`. The code comes out of the address before anything is counted, and never goes to PostHog or Meta.
- A new player goes straight to the hole: no account, and the [home screen guide](HOME_SCREEN.md) waits until the next time they open the app.
- On an iPhone a link always opens the browser, which keeps separate storage from the home screen app. So the join screen shows the code, to type into the app instead. A card also comes along when somebody adds the app to their home screen later, like their rounds do.
- "Who are you?" lists the names your friend already typed. Pick yours, and the scores they kept for you become your own round.
- It works after the round too, for a week. That's how a friend whose score you kept gets it onto their own phone.

## Putting copies together

Every phone has the whole card. Each player and each score carries the time it changed, and the newer one wins, one at a time. So phones can change things with no signal, in any order, and end up with the same card. The server runs the same code. If it lost everything, the next phone would bring it all back.

A phone with a slow clock can still correct a score: a change always counts as later than the one it saw.

## What it costs to run

The database only sleeps when nobody has asked it anything for five minutes, and time awake is what a free plan runs out of. So phones don't keep asking:

| When | What |
| --- | --- |
| A score changes | One call. It sends the card and brings back everybody else's scores |
| 40 seconds later, and again after 2½ minutes | One look, if somebody's score for that hole still isn't in |
| Someone opens the scorecard, or a round with friends | One look, unless the last was under 15 seconds ago, then one a minute while it stays open |
| The phone wakes up on the hole screen | One look, if the last was over ten minutes ago |
| The code is on screen | A look every 15 seconds, for five minutes |

Looks come from Vercel's copy for ten seconds, so four phones asking together reach the database once.

An estimate, not a measurement: four phones over 18 holes make about 250 to 300 calls. A group scores within a few minutes of each other at every green, which keeps the database awake for 2 to 3 of a 4½ hour round. That's 0.5 to 0.75 of the 100 compute hours a month on Neon's free plan, so roughly 130 to 200 rounds if no two happened at once. Rounds at the same time share the same awake time. Playing on one phone makes no calls at all.

## What's kept

The server keeps the names, the scores, the course, the day and a random number for each phone, for seven days, and isn't told about accounts. Whoever has the code can see and change the card. Taking somebody off the card takes their name and scores off the server too. More than 40 wrong codes an hour from one connection and it stops looking.

On the phone: `gg.groups`, `gg.friends` and `gg.myname`, in [STORAGE.md](STORAGE.md).

## Putting games

The iPhone app plays putting games on this same card, with putts where the strokes go. The server and its tables don't know the difference. The card's id starts with `putt-` and holds what the game is, so every phone gets the same greens. `isPutts` in `lib/core/group.ts` tells them apart. The website can't play one: the link `/?putt=K7RM2P`, or the code typed under Join a friend's round, says what it is and offers the app.

## Friends with accounts

Separate from the shared card above. Two signed-in players become friends when one opens the other's link, types their code, or picks a picture of it. After that each sees the rounds the other chose to show, and nothing else. `lib/core/friends.ts` holds the codes and notes, `server/friends.ts` the rest, and `lib/ui/crew.ts` the screens. The website can't show friends a round yet. Only the iPhone app asks.

- **The link** is `/?friend=BGYK72KM`. On a phone with the iPhone app it opens the app, which adds them. Everywhere else it opens the website, which asks first: any page can send a browser to an address, so a link alone never makes a friend there. Without an account it waits until they have one (`gg.add`). The code comes out of the address before anything is counted.
- **Which links open the app** is in `/.well-known/apple-app-site-association`, from the `APPLE_TEAM_ID` and `APPLE_APP_ID` settings. Only this one does, and a putting game's.
- **On an iPhone without the app** a link opens the browser, never the copy on the Home Screen. That's fine here: the friend is on the account, so they show up in both once you're logged in.
- **A picture** is read on the device by `lib/core/qrread.ts`, and never sent. iPhone browsers have nothing of their own for it.

| Route | What it does |
| --- | --- |
| `GET /api/friends` | My code, my friends and the rounds they show, from the last year, 300 at most |
| `POST /api/friends/add` `{ code }` | Makes us friends, both ways |
| `POST /api/friends/gone` `{ id }` | Ends it, both ways, and gives me a new code |
| `POST /api/friends/code` | A new code. The old one stops working |
| `POST /api/friends/marker` `{ marker }` | The ball marker friends see by my name: a color and a mark, like `sky-star` |

- A code is eight letters and numbers. More than 20 wrong ones an hour from one connection and it stops looking. A player can have 100 friends.
- A round is shown when it has `share: true`. It can carry a `note` of up to 140 characters. Both travel with the round in `/api/sync`, and a round without `share` never leaves its owner's account.
- The tables are `friend`, `friend_code` and `marker`. All three go when the account does.
- An iPhone app can hear when a friend finishes a round or adds them. [How](DEPLOY.md#notifications-to-an-iphone-app).
- Friends are asked for when somebody opens that screen, not in the background, so the database can still sleep.
