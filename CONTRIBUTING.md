# Helping out

Thanks for having a look. You don't have to write code to make this better.

## Tell us about a round

[Open an issue](https://github.com/pango07/beat-bogey/issues) with the course, the hole, your phone, and what was off. "The middle of 7 said 152 and the plate said 145" is perfect.

## Fix or add a course

Not sure where to start? [Here's what players want most](https://www.beatbogey.com/api/wanted), and what each one is missing.

Courses are built from [OpenStreetMap](https://www.openstreetmap.org), so that's where to fix them. You need a free account there. A course can be built once the map has:

- **The course outline**, with its name.
- **Every green**, drawn as an area tagged `golf=green`.
- **A line for every hole** from tee to green, tagged `golf=hole`, with `ref` (the hole number) and `par`.

Tees, fairways, bunkers and water make it nicer. Add `handicap` for the stroke index, and `tee=white` on a tee box for its color. OpenStreetMap's [golf guide](https://wiki.openstreetmap.org/wiki/Tag:leisure%3Dgolf_course) explains the tags.

Use what you know from being there. Don't copy from other golf apps, scorecard sites or Google Maps. OpenStreetMap doesn't allow it, and neither do we.

Changes reach Beat Bogey the next time the library is rebuilt. [tools/library](tools/library/README.md) is how that works.

When the map lacks only the hole lines, a course can also be [drawn by hand](tools/library/README.md#drawing-a-course-by-hand) from public domain photos.

## Change the code

```
npm install
npm run dev      # http://localhost:4173
npm test         # builds it and checks it, in about a minute
```

It's a [Next.js](https://nextjs.org) app in TypeScript. Edit a file and the page refreshes.

Every page and pop-up is a React component that's made ahead of time, so what's on the screen costs a phone no JavaScript. The app itself, the map, the GPS and the scores, is plain TypeScript in `lib/`. It starts once the page is up (`app/(app)/boot.tsx`) and finds its places on the screen by their `id`, so keep those.

| Where | What |
| --- | --- |
| `app/` | The pages, one folder for each address, and `/api`. |
| `components/` | What's on the screens. |
| `styles/` | How it all looks. |
| `lib/core/` | The golf: distances, slope, wind, clubs, handicap, which hole you're on. Plain logic, no browser. |
| `lib/ui/` | What the screens do. `app.ts` runs them. |
| `lib/testing/` | The test pages below. |
| `public/courses/`, `public/scenes/` | The 28 courses that come with the code, and their 3D ground. |
| `public/library/` | Courses you downloaded. Git ignores it. |
| `server/` | Accounts and leaderboards. The app works without them. |
| `tools/` | Builds the course files and the offline file list. |
| `test/` | The tests. |

More detail: [the play screen](docs/PLAY.md), [course files](docs/COURSE_FORMAT.md), [what's kept on the phone](docs/STORAGE.md), [the home screen guide](docs/HOME_SCREEN.md), [setting up a round](docs/SETUP.md), [how far you hit it](docs/HITTING.md), [the game plan, club tips and recap](docs/COACH.md), [playing with friends](docs/FRIENDS.md), [requesting a course](docs/REQUESTS.md), [picking your tees](docs/TEES.md), [the page for a putting ad](docs/PUTTING.md), [putting up a copy](docs/DEPLOY.md), [the plan for Android](docs/ANDROID.md).

**See a round without leaving your desk:** `http://localhost:4173/test-gps?course=oak-creek&hole=1&speed=8&noise=3` runs the real app on a made-up GPS. Add `&view=behind` or `&view=book` to change the view, and `&soft=1` if your browser has no 3D. `&ride=1&until=175` plays a cart ride instead, with the taps in it, and stops at that second. `&tees=White:6104` picks tees first. `&practice=1` is a practice round, and `&steps=` plays it.

**See a round with friends:** on a copy with a database, `/test-friends` puts three phones side by side that share one. Adding `?run=1` plays a whole round on them and checks it, signal loss included.

**See what gets counted:** `http://localhost:4173/test-count` runs the app and shows each thing PostHog and Meta would get, without sending it. The rules are in [docs/TRACKING.md](docs/TRACKING.md).

**Working on accounts:** copy `.env.example` to `.env`, point it at an empty Postgres database, then run `npm run db` and `npm run dev`. To test them, run `TEST_DATABASE_URL=postgres://... npm test`. Give the tests a database of their own, because they clear it.

### Before you send a pull request

- Run `npm test` and `npm run types`.
- Keep a hole on screen simple: one big number, few buttons, readable in the sun.
- Phones already have rounds saved on them. Read [docs/STORAGE.md](docs/STORAGE.md) before you rename anything stored.
- Changing a yardage? Say how you checked it.

Your code goes in under the [MIT license](LICENSE), and course data under the [ODbL](DATA-LICENSE.md).
