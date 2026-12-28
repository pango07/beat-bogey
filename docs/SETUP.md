# Setting up a round

Play on a course opens **Set up your round** before the first hole: how many holes, where you start, your tees, who's playing and what to keep. Everything already says what it was last time, so a regular player taps the one orange button.

`public/core/setup.js` has the sums and `public/ui/setup.js` the screen.

## When it's skipped

- There's an unfinished round here today. It goes straight to the next hole.
- You joined a friend's round. They picked the holes.
- It's a practice round, or the app reopens in the middle of a round.

The menu has **Round setup** for changing it later.

## Where each choice lives

Nothing is kept twice. The screen shows these and changes them where they already are:

| Choice | Kept in |
| --- | --- |
| Tees | `gg.teebox`, by the tee picker ([TEES.md](TEES.md)) |
| Who's playing | the card in `gg.groups` ([FRIENDS.md](FRIENDS.md)) |
| Scores, or scores and shots | `shots` in `gg.opt`, the same as Measure my shots in Settings |
| Tournament mode | `tour` in `gg.opt`, the same as in Settings |

These are its own, and go on the round:

| Field | Means |
| --- | --- |
| `nine` | `1` front 9, `2` back 9, on a course with 18 holes. Left out for the whole course |
| `from` | The hole you started on, when it isn't the first one |
| `skip` | `true` when it's left out of the handicap estimate |
| `hide` | `true` when it's off the leaderboard |

Until the first score makes it a round, today's picks wait in `gg.setup`. That also remembers which nine you play at each course. `skip` and `hide` start off every time, so nobody leaves a month of rounds out by accident.

They go to the account with the round, in the `extra` column. An app that saves a round without them wipes them, so keep what you don't know.

## What a nine changes

- **Order.** Next goes round the holes being played: the back 9 from 14 is 14 to 18, then 10 to 13. The same goes for GPS and for the question after each green.
- **GPS still decides.** Stand on any other tee and that hole comes up. If you said you start anywhere but hole 1, the app takes your word for the first hole.
- **A score outside the nine** makes it an 18-hole round. `span()` works that out from the scores every time, so taking the score back undoes it.
- **The end.** The round finishes by itself when every hole in it has a score. After a nine, the results have a button to play the other nine too: the same round, opened again.
- **Handicap.** Already right: a full nine counts, and pairs up with the next one.
- **Leaderboard.** Today says "front 9" next to the score. Best rounds takes full rounds only. A hidden round is on none of the boards, for anyone.
- **Friends.** The holes belong to the card, `plan` in `core/group.js`, so they're the same for everyone on it. The newest change wins.

Courses with 9 holes only ask where you start. Courses whose holes you number yourself have no tees to pick and no leaderboard.
