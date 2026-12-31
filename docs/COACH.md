# Playing for bogey: the plan, the tips and the recap

Three things that help somebody beat bogey. All of them are worked out on the phone, with no signal, and nothing in them is sent anywhere.

| What | Sums | Screen |
| --- | --- | --- |
| [Game plan](#game-plan) | `core/plan.ts` | `ui/plan.ts` |
| [Real distances](#real-distances) | `core/bag.ts` | `ui/app.ts` |
| [Where the strokes went](#where-the-strokes-went) | `core/recap.ts` | `ui/recap.ts` |

`test/coach.test.ts` checks all three, the plan on every hole of every course in the repo.

## Game plan

A line over the yardages, on the tee: **Driver, 7 iron, chip**. Tap it for the whole hole with each shot drawn in, what to keep away from, like "Water right, 190 to 240. Favor the left.", and the other holes. It's there from home too, to look a course over the night before.

Most golf apps point at par. Bogey leaves you one shot more, so the question here is another one: **which clubs make bogey or better come out most often?**

- It works back from the green. From every 7 metres of the hole it tries every club in the bag, with the misses that go with it, looks at what's under each one, and keeps what turns out best. A finish counts 1 for bogey, 1.15 for par or better, 0.5 for a double and 0.2 for a triple.
- **The misses are ordinary ones** for people who shoot 90 to 110, not measured from yours. They're our own estimates: 9.5% of the distance long or short, 10 to 12% to the side, and 14 to 34 in 100 caught badly. A wood off the grass is the worst of them, which is why the plan often takes a middle iron. A made-up player with a 215 yard driver shoots about 92 with these on Oak Creek from the back tees, and one with a 170 yard driver about 100.
- So the app **never shows a chance or a percentage**. It would look more certain than it is.
- Water costs a stroke and a drop where it went in. Sand costs 0.4 of one, rough 0.12, and far off the line 0.5.
- Off the tee, plans within 0.02 of each other go to the longer club. Off the grass they go to the shorter one, because it's easier to hit. No driver off the grass.
- Hill and wind are in it when they're switched on.
- It stays put while you move about within 12 metres, so it doesn't change its mind while you tee up. After **Record shot** it plans again from your ball, if there are two or more to go.
- Behind the ball aims at the plan's first spot, and so do the other views.

**When it knows little, it says so.** With under 4 clubs there's no plan, only the hole split into even shots, on the sheet about the shot: "3 shots of 130 get you on". A guessed par, a course with no water or sand on its map, and yards that were typed are each named on the sheet. It never knows about trees or out of bounds, and the sheet says that too.

## Real distances

Yards under My clubs are how far a club **flies**. Measured yards ([HITTING.md](HITTING.md)) are where the ball **stopped**, roll included. A tip has to keep the two apart:

- **A club goes by its real number from 5 full shots on.** The tip picks the club that stops closest to what the shot plays. On a hole where nobody tapped on the green, only the tee shot counts: the iron that got there was never measured and the ones that fell short were ([HITTING.md](HITTING.md)).
- **Anything to fly over is held against the flight.** For a measured club that's its number less the roll, 10% for the driver down to 2% for the lob wedge, or what was typed if that's less. If the closest club wouldn't clear water, a creek or a bunker across the way with 4 yards to spare, the tip is the shortest club that does and still stays on the green. This shot says why. If none does, it says that.
- **A club without 5 shots yet, next to ones that have them,** is what you typed plus its roll, moved by as much as its measured neighbors came out different. It has a ~ in front. Irons, hybrids and wedges go together, and so do the driver and woods: how you hit a driver says nothing about your 7 iron. With nothing measured in its group, a club stays exactly as typed.
- What you typed is never changed. My clubs shows the real number under the name.
- The numbers are looked at again on every hole, not after every shot, so a tip doesn't move while you stand over the ball.
- **Go by what I really hit** in Settings turns it off.

## Where the strokes went

At the end of a round, and on any finished one: how many holes were bogey or better, the three holes that cost most with what happened there, and one thing to work on.

**It's only counting.** A bogey is par less two shots to get within 50 yards, one from there, and two putts. A hole with every shot marked splits the same way, and what each part took over that adds up to exactly what the hole cost. The thing to work on is the part with the most strokes over, when it's 2 or more.

- Putts are never measured, so "once you were on" is the score less the marked shots. Penalty strokes are in there, and it says so.
- **A hole only counts when every shot was marked**, the one on the green too, and the score fits. If the app filled in the last one, a chip could be hiding in it. The recap says how many holes it went by.
- The one thing needs half the holes, and at least 4. With less it only names the par that cost most, from the scores.
- The worst shot on a hole is picked with a plain curve of what a bogey golfer takes from each distance (`takes()`). That's the only guess in it, and the number is never shown.
- Under three scores there's no recap.

## Tournament mode

Rule 4.3a of the Rules of Golf doesn't let a device recommend a club or a line of play, or make something of the round's own information while it's still going. So tournament mode takes away the plan, the row and every club tip. The recap only comes once a round is finished, in any mode.

## Settings and storage

`gg.opt` holds `plan` and `real`, both on to begin with. Nothing else is stored: the plan, the bag and the recap are worked out each time.
