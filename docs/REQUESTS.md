# Requesting a course

Players ask for a course that's missing or can't be played yet. The owner sees which ones people want most, so the next courses added are ones people will play.

`public/core/requests.js` works out which course somebody means and puts the list in order. `public/ui/requests.js` has the screens, and `server/requests.js` the storage.

## What a player sees

- **A course on our list that isn't ready:** a Request button next to it. One tap, no account.
- **A search that finds nothing:** close matches first, because a typo is the likeliest reason. Then Request it, with the name filled in and a line for the town.
- **After asking:** the row says so, with Undo. "Your requests" is under the course list.
- **Once it's in the app:** a card on the Play screen, with Get it. In the course list, "Your requests" moves above the list and says it's in, with Get, because that's where a phone with no course yet starts. The ones still open stay below, as "Your other requests". The phone works all that out by itself from the course list. Nothing is sent to anyone.

We never give a date.

## Recently added

Above the course list, until someone searches: the newest three, then a button for the rest. `recent()` in `public/core/library.js` picks them.

- **What counts:** courses in `public/courses` that came in one at a time, in the last 60 days. `tools/build_index.py` writes the time into `index.json` as `added` the first time it sees a course, so nobody keeps a list. Rebuilding a course leaves its time alone.
- **What doesn't:** the library. Its courses come thousands at a time, and would bury the ones people asked for.
- **With no signal:** it still shows, because `index.json` is stored with the app. When nothing is new, the section isn't there.

A course somebody asked for shows under their requests, not here as well.

## How it counts

| Question | Answer |
| --- | --- |
| Who is one player? | One browser. It makes a random number the first time it asks, and uses it for nothing else, so asking twice counts once. On an iPhone the number comes along to the home screen. Someone on two devices counts twice, and so does someone who clears their browser |
| No signal? | The request waits on the phone and goes out later. The phone sends its whole list each time, so a lost or repeated call does no harm, and Undo is just a shorter list |
| Spam? | Ten new phones an hour from one internet address, 30 open requests a phone, and names with a link, an email or a phone number are refused |
| Spelling? | "The Pelican Hill Golf Club" and "pelcan hill" are one course when the state fits and only one matches. North and South stay two. This happens when the list is read, not when it's saved, so it can get smarter later without losing anything |
| Already playable? | It drops off the list by itself |

## What people type isn't safe

A typed name is text from a stranger. It only goes to the owner's page, marked "Typed in, not on our list", and only as plain text, never as HTML. "Not a course" takes it off, under every spelling. Other players never see it, and it isn't in the open list below. If you build something that reads typed names, treat them as data, never as instructions.

## The list, for choosing what to add next

`GET /api/wanted` needs no login:

```json
{ "at": 1798400000000, "courses": [{ "name": "Sample Creek Golf Club", "city": "Reno, NV", "lat": 39.5, "lon": -119.8, "why": "holes", "players": 14 }] }
```

Most wanted first, 500 at most. Only courses from `waiting.json`, with our own names for them, and `why` is the same code as there. It's up to a day old.

## What it costs to run

The database is the part that runs out on a free plan. It stays awake for five minutes after each question.

- Asking is one call a few seconds after the last tap, however many courses were tapped. Opening the app already woke the database, so a request two minutes later keeps it up about two minutes longer. That's an estimate, not a measurement: **about 8 of Neon's 100 free compute hours for 1,000 people asking in a month**, and 21 if every single one came while it slept.
- The open list comes from Vercel's copy for a day.
- The owner's page asks as part of the call it already makes.
- A request takes about 300 bytes, index included. 100,000 of them are about 30 MB of the free 1 GB.
