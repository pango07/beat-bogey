# The play screen

The hole is what people look at, so it gets the room. Everything else has one place, and each place holds one thing at a time.

| Where | What | When |
| --- | --- | --- |
| Top left | The hole, its par and its yards. Arrows on either side | The arrows only when GPS isn't moving you along by itself |
| Top right | Your score, and the menu | The score from your first one on |
| Bottom left | The wind. Over it, one small thing that needs saying: how far away you are, or that GPS is weak | Never across the hole |
| Bottom right | The view, and Clear or Reset over it | |
| The line on the card | The game plan if there is one, or **Plays 253** and the club. Aimed anywhere but the middle of the green it says where: **Aim 227, plays 243** | Tap it, or the yards, for everything about the shot |
| Front, middle, back | The three yardages, the middle one biggest | Always |
| One row of buttons | Green, Score, and a third that fits the moment | Below |

The third button is **Record shot** on the course, with how far the shot has gone under it. Looking at another hole, it's **Go back**. Off the course it's your tees.

**A question takes the buttons' place**, so nothing gets taller by a row: the club after Record shot, and the score as you walk off a green. Both can be skipped.

## Rules worth keeping

- **Nothing over the middle of the hole.** The flag, the green and the line to it stay clear. Messages that go away by themselves come up at the bottom.
- **Plays alone means the green.** It sits right over the middle yardage, so a shot to anywhere else names its target, even though those yards are on the hole too. Read the wrong way, it costs somebody a club.
- **One orange button at a time, and only when it's the thing to do next.** On the tee there is none.
- The middle yardage is the biggest thing on the screen, about 84 points on most phones and never under 66. People read it at arm's length, in the sun.
- The card is the same height all the way down a hole, so the picture doesn't jump. A question makes it one line taller.
- The hole on top, the yards and the score question are always about the same hole, or the one you've just walked off. `asksFor()` in `core/autohole.ts` decides, and looking at a hole never counts as playing it.

It follows the iPhone app: the shot on top, the three yardages with their names under them, and the arrows beside the hole's number. The card is lower than the iPhone's, because a browser's own bars take room as well.

`/test-frames` shows it at several sizes at once and lists anything that covers something else.
