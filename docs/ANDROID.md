# Moving to Kotlin

The course files move as they are. The logic in `public/core/` is about 350 lines with no browser calls, so it is a straight translation. The drawing and GPS are rewritten.

| Now | On Android |
| --- | --- |
| `core/geo.js`, `yardage.js`, `slope.js`, `autohole.js` | A plain Kotlin module, `:core`, no Android imports |
| `core/pack.js` | kotlinx.serialization, plus `ByteBuffer.order(LITTLE_ENDIAN)` for the grids |
| `test/vectors.json` | Same file, read by a JUnit test in `:core`. 1,339 positions with expected front, center, back and slope |
| `ui/holemap.js`, `greenmap.js` | Compose `Canvas`. `View` is one matrix: rotate so play runs up, scale, translate |
| `ui/gps.js` | `LocationManager` with `GPS_PROVIDER` in a foreground service, one fix a second. No Google services needed |
| `sw.js` | Not needed. Course files ship in `assets/`, new ones download to `filesDir` |
| Screen wake lock | `FLAG_KEEP_SCREEN_ON` |
| `localStorage` | DataStore |

Order that keeps it working at every step:

1. `:core` with `vectors.json` passing.
2. Hole screen on a scripted GPS track.
3. Live GPS, then check yardages on a course beside this version.
4. Green screen.
5. Kiosk: lock task mode, with the app as home.

What Android adds that a browser can't do: raw GPS with a fast warm start, GPS that keeps running with the screen off, booting straight into the app, and reading satellite quality to say how good a fix is.

`core/wind.js` moves with the rest of `core/`. `ui/weather.js` becomes a WorkManager job that saves the same hourly forecast whenever there is a signal.

## The three views

`core/scene.js` and `core/clubs.js` move with `core/`. Yardage book is the Compose `Canvas` map. For Tabletop and Behind the ball, SceneView or Filament can show the same meshes: `ui/world.js` lists every vertex it builds, and light is painted into one ground picture, so no lighting has to be matched. Holes run 26,000 to 119,000 triangles in Tabletop and 47,000 to 156,000 from behind the ball. Keep the rule that numbers go on screen first and the 3D follows. Scores, clubs and called shots go in Room.

Constants to keep in step: ring 7% of the shot, 5 to 16 m. wind 1% of the shot per mph into it and 0.5% downwind, slope smoothing 1.5 m, hazard corridor 40 m, on-tee radius 10 m, dwell 25 s.

## Shots

`core/shots.js` moves with `core/`. Feed it a position a second, in metres on the course, and tell it when the player taps. `public/test-ride.js` makes up cart rides with GPS that drifts, and `test/shots.test.js` says what should come out, so both are worth porting. In a foreground service it keeps following with the phone locked, which a browser can't.

Constants: left a spot at 14 m, back at 8 m, a chip onto the green counts from 6 m, still when the average moves under 3 m in 10 s, on the tee after 10 s, a spot tapped within 60 m can be the ball, last shot closed at the flag up to 230 yards.

## Tees

`core/tees.js` moves with `core/`, and `tees.json` ships in `assets/`. `test/tees.json` holds 14 courses with the right answers. Constants: 15 yards between boxes before they count as a choice, 25 to the nearest box or it's an estimate, 12 on a hole with one box, 12 between two boxes that fit alike.

## Accounts

`core/rounds.js` moves with `core/`. The app talks to the same `/api`: sign in at `/api/auth/sign-in/email`, then `POST /api/sync` with the rounds that changed and `GET /api/board`. Keep the session cookie in encrypted storage, or add Better Auth's bearer plugin. Room holds the rounds, WorkManager sends them when there's a signal.
