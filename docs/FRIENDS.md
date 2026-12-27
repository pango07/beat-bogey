# Playing with friends

One scorecard for everyone in the group. `public/core/group.js` holds the card and the words, `public/ui/friends.js` the screens, and `server/party.js` the place where phones meet.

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
