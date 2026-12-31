# How far you hit it

Rounds has a card that opens **How far you hit it**: your usual drive, and a number for every wood, iron and wedge. It comes from the shots measured on the course ([STORAGE.md](STORAGE.md), `gg.shots`), works with no signal, and nothing in it is sent anywhere.

`lib/core/hitting.ts` has the sums and `lib/ui/hitting.ts` the screens. `test/hitting.test.ts` plays a made-up player for 20 rounds, mishits, chips and GPS wobble included, and gets every club back to within 6 yards.

## The Record shot button

One button, in the same place under the yardages from the tee until your ball is on the green, with how far the shot has gone under its name. `ui/shots.ts` draws it and `core/shots.ts` decides.

| Where you are | The row says | A tap |
| --- | --- | --- |
| On the tee, or within 14 metres (15 yards) of your last ball | "at your ball", or the shot you just recorded with **Undo** | Records nothing. It takes the spot as where you hit from, unless it knows that already, and says so |
| Farther away | The yards from there, live. The button is orange now, and the score button isn't | Records the shot, then asks for the club |
| You tapped a spot near you on the map | The same, with **Record it there** | Records the shot to that spot |
| GPS isn't steady | **Hold on…** | Waits up to 20 seconds and records as soon as it is |
| Your ball is on the green | The shot, with **Undo** | No button. Putts aren't measured |

- A chip onto the green counts from 6 metres. Anywhere else a shot under 15 yards can't be told from GPS wobble, so it goes in with **Add a missed shot**.
- Tapped on the way to the tee, the spot is only a first guess: standing in the tee box replaces it.
- In practice, recording a shot pauses **Walk the hole**, so there's time to say which club it was. Going to a hole, or walking it again, starts it with no shots.
- **Measure my shots** in Settings turns the whole row off. Tournament mode keeps it, because it only measures what's already been hit.

## Saying which club

GPS knows where you hit from and where your ball was. It can't see the club, so the app asks, right after **Record shot**: the phone is already in your hand and the shot is fresh. **227 yards. Which club?** has three guesses and **Other**, in the buttons' place. Skip it, or leave it and it goes away with your next shot.

- **The guesses** come from two distances: how far the ball went, and how far you had left. A 7 iron that came up 40 short was still a 7 iron. On the tee of a par 4 or 5 the driver is always one of the three. Your measured numbers count first, then what you typed under My clubs, then a plain set scaled to your drives. A guess is never saved by itself.
- **Later is fine too.** The end of a round, and any round on the Rounds tab, lists every shot as a button. So does **Shots on this hole** during play.
- **Practice asks too**, for a shot recorded with the button and for the made-up swing of **Hit it**. Those shots and clubs are thrown away with the practice round, so they never reach these numbers, the club tips or the recap.
- **Not asked:** for a shot you took out, or when the app filled in one end. **Ask which club I hit** in Settings turns it off.

## Which shots count

The app knows what happened, not what you meant. A club's number is the **middle** of its full shots, not the average.

| Left out | Rule |
| --- | --- |
| The app filled in an end, or you tapped Don't count it | Always |
| Part swings | Less than 50 yards to the green when you hit, or a target closer than 75% of what the club goes. Needs the hole to be finished, because that's how the app knows where the green was. Never a tee shot on a par 4 or 5 |
| Mishits, punches and layups | Shorter than 70% of your good ones, the middle of the better half. With under 5 shots to go by, like in one round, your usual number over all your rounds decides |
| Two shots measured as one | Longer than 130% of the middle one, once there are four, and never farther than anyone hits that club |
| The hole has no tap on the green | Every shot but the tee shot on a par 4 or 5. The one that reached the green was never measured there and the ones that fell short were, so the rest would make a club look up to 50 yards shorter than it is |
| Putts | Never measured: a hole's shots end on the green |

The page says how many it left out and why. Roll, hills and wind stay in, because it's measured from where you hit to where the ball was. The yards under My clubs are carry, so the two aren't the same thing, and the page never changes what you typed. Club tips do go by the measured number once there's one, and [COACH.md](COACH.md) says how they keep the two apart.

**Few shots look like few.** Under 5 full shots a club shows each one as a dot, with its number in gray. From 5 on it gets a bar, which holds the middle 60 in 100.

**Drives** are the driver, plus tee shots on par 4s and 5s with no club. That's how rounds from before the app asked still count. A tee shot with another club goes to that club. If your bag has no driver, the wood or hybrid you tee off with counts here too.

## Where your tee shots go

One hole at a time: every tee shot you've recorded there, drawn on the hole, with which way you usually miss. It opens from My game, from the course's page and from Today's shots. The sums are in `lib/core/spread.ts`, the page in `lib/ui/spread.ts`.

- **Which balls count:** the first ball after the tee that you recorded or stood at. Shots the app filled in, and shots you took out, don't count.
- **Hit or miss:** the fairway on par 4s and 5s, the green on par 3s. A miss is left, right, short or long.
- **How far back:** the last 5 or 10 shots, or the past year.
- **Few shots:** it always says how many there are, and that a few can't show a pattern yet. The ring needs 5. The ring holds about two in three of them.
- **Where it stays:** on the phone, like every shot. Nothing is sent.
