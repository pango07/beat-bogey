# Picking your tees

Without a pick, a hole is measured from its back tee until GPS has you on the course. With one, it's measured from the tees you play. On the course nothing changes: yardages come from where you're standing.

`public/core/tees.js` has the sums and `public/ui/tees.js` the sheet.

## How a color finds its tee boxes

OpenStreetMap has most tee boxes, and a color on about 6% of them. So the app asks for one number from the scorecard, the total for the color you play. Then:

1. Every hole's boxes are measured to the green, along the line of play.
2. The total says how far the color sits between all the longest boxes and all the shortest ones. A third of the way, say.
3. On each hole, the box nearest to a third of the way is yours.

Two cases get an estimate instead, a spot on the line of play:

- **A hole with one box, or none.** It takes its share of the total by length. If its one box is within 12 yards of that, the box is used.
- **No box within 25 yards** of where the color should be. The map is probably missing it.

`~` in front of a yardage means it could be off: an estimate, or two boxes that fit about equally well.

Tap any hole's yardage to type what the card says. That hole then uses it, and the others share what's left of the total.

## Colors from the map

`public/tees.json` has 381 courses where volunteers tagged a color on at least two thirds of the holes. There the player has nothing to type. `tools/library/tees.py` makes it. A course whose number of boxes has changed since then isn't matched, so rebuild it with the library. A total the player types wins over the map.

To fix or add colors for everyone, tag the tee in OpenStreetMap with `tee=white`, or `tee=blue;white` for a shared one.

## How often it's right

Tried on the 264 courses where the map has two or more colors, 10,710 holes. The app got only each color's total, give or take what a card is off by, and the answer was compared with the tagged box.

| | Holes | Average miss | Within 10 yards |
| --- | --- | --- | --- |
| All holes | 10,710 | 6 yards | 83% |
| Without a `~` | 7,739 | 3 yards | 92% |
| With a `~` | 2,971 | 13 yards | 57% |
| The back tee, for comparison | | about 35 yards | 38% |

Those are courses somebody mapped with care. With only the back box left on every hole, the estimate was 12 yards off on average, against 33 for using that box. Typing all 18 yardages got 93% within 10 yards, so the other 17 numbers aren't worth asking for.

## What's kept

`gg.teebox` on the device ([STORAGE.md](STORAGE.md)): the color in use and the numbers typed, never the boxes, so a rebuilt course is matched again by itself. Nothing is sent anywhere, and it takes no calls to the server. The course rating belongs to the tees too, so switching color puts that color's rating in its place.

You can also pick them on the [setup screen](SETUP.md) before a round.

With friends, each phone has its own tees. They aren't on the shared card.
