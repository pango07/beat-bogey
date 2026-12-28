# golfpack/1

One JSON file per course. Everything the app needs for a round is in it.

**Coordinates.** `[x, y]` in metres, x east, y north, from `origin`. To place a GPS fix:

```
x = (lon - origin.lon) * origin.mPerDegLon
y = (lat - origin.lat) * origin.mPerDegLat
```

The two scales are WGS84 values at the course, stored so no projection library is needed. Checked against true geodesics from 1,339 spots (`test/vectors.json`): worst error 0.1 yards.

**Height grids.** `{x0, y0, nx, ny, step, base, unit, enc, z}`. With `enc: "d"` (every library course) `z` is packed like the 3D grids below. Without it `z` is base64 of little-endian int16, `nx * ny` values, row 0 at the south edge, west to east. Height in metres is `base + value * unit`.

| Field | What it holds |
| --- | --- |
| `format`, `id`, `name`, `city`, `built` | Identity |
| `origin` | `lat`, `lon`, `mPerDegLat`, `mPerDegLon` |
| `flight` | `start`, `end`, `source`, `density` of the elevation survey. Show it with every green. In Canada `start` and `end` are null, because the survey doesn't say when each spot was flown |
| `card` | `tees`, `sources`, `notes`. `from: "map"` means there was no scorecard: pars are OpenStreetMap's and the one tee, `Map`, is measured. Every course here but one is like that. `"traced"` means it was drawn by hand from aerial photos and terrain, with par and stroke index off the card. Tell the player |
| `holes` | 9 or 18, see below |
| `access` | Only when it isn't open to everyone: `Private` or `Military` |
| `treeSurvey` | Year of the survey the trees come from |
| `features` | `fairways`, `bunkers`, `greens` (practice), `range`, `scrub`: outlines. `water`: `{poly, name}`. `streams`, `paths`: open lines. `trees`: points |
| `elevation` | Height grid, 5 m cells (10 m in the library), 0.1 m units. Used for uphill and downhill yardage |
| `attribution` | Must stay visible in the app |

A hole: `n`, `par`, `si` (stroke index, missing when nobody mapped it), `yards` by tee, `line` (back tee to middle of green), `lineSource`, `tees` (`poly`, `c`, `colors`), and `green`: `poly`, `center`, `grid` (1 m cells, 1 cm units, 4 m of fringe).

`tees` can be empty where the map has none drawn. Use the start of `line` then. `colors` is always empty: the colors we have are in `tees.json`, below.

Outlines are not closed: the last point joins the first.

`scene` names the 3D files below.

# golfscene/1

`scenes/<name>.json`, in the same metres and origin as the courses that name it.

| Field | What it holds |
| --- | --- |
| `ground` | Height grid, 2.5 m cells, 2 cm units, to 88 m around every hole. Ponds are levelled |
| `around` | Height grid, 25 m cells, 10 cm units, 1.3 km further out |
| `slabs` | Per course id, one outline a hole: the piece cut out for Tabletop |

These grids are packed smaller than the course ones. Each cell is a whole number of `unit` above `base`, stored as its difference from `left + below - below left` (missing neighbours count as 0). One signed byte each, or `0x80` followed by a little-endian int16.

`scenes/<name>-trees.json` (`golftrees/1`): `trees` is `[x, y, height, crown radius]` in metres.

In the library the ground cells are 3 m with 5 cm units, the land around is 40 m, and past 125 m from any hole the ground is eased to a 40 m weave, because nobody stands there. `edge: 4` means the `slabs` outlines hold only their corners: add a point every 4 m before draping them on the ground.

# golftees/1

`tees.json`: `courses` is `{ id: { boxes, White, Blue, … } }`, for courses where OpenStreetMap has tee colors. Each value has one character a hole, in base 36: `boxes` counts the hole's `tees`, and a color gives the place of its box in that list, or `-`. If `boxes` doesn't match the course file, don't use the row. [TEES.md](TEES.md) says how the rest get matched.

# golflibrary/1

`library/catalog.json` lists every course that can be downloaded. `library/<id>.json` is one course: `{course, ground, trees}`, holding the three files above.

`courses` rows, to keep a long list small: `[id, name, city, lat, lon, pars, yards, flight, kb, version, access?, lacks?]`. `pars` is one digit a hole. `flight` is empty where the survey gives no date. `city` ends in a US state, a Canadian province or a country's name. `version` is the start of the file's SHA-256, so an app can tell its saved copy is old. `base` goes in front of `library/<id>.json`, so the files can move to other storage without a new app. An id never changes once it's published, because scores hang on it.

**With less.** Some courses are playable but the open map or the height survey has a gap. `lacks` says what the player goes without, in short codes with a space between, and the app shows it in words in the course list and again before they play (`missing()` in `core/pack.ts`). A number is how many holes.

| Code | What's missing | In the course file |
| --- | --- | --- |
| `h` | No fine height survey, so no green slopes and no uphill or downhill yardage | No `green.grid`, and `elevation.rough` is true: those heights are a coarse grid, for the picture only |
| `g4` | 4 greens have no outline, so only the middle is known | `green.about` is true, `poly` is an 18 m circle to have something to draw, and there's no `grid`. Show no front or back |
| `s2` | 2 greens have an outline but no slopes, because the heights there can't be right: older than the green, or water | No `green.grid` |
| `p18` | 18 pars aren't on the map, and are a guess from the length. Right on 96 of 100 holes where the par is known | `parGuess` is true. Show the par with a question mark until the player changes it |

**Not numbered.** `open` in the catalog holds the same kind of rows for courses whose greens are on the map but whose hole numbers aren't. `lacks` ends in `n`, which the app words as "You number the holes, by tapping each green once". They sit in a list of their own so that a version of the app that can't number holes never shows them. `pars` is all guesses there and only its length counts.

Their file says `golfopen/1`, which `loadPack` refuses. It has no `holes`. Instead:

| Field | What it holds |
| --- | --- |
| `size` | 9 or 18, the holes to number |
| `greens` | `poly`, `center`, `grid`, as in a hole. `line` and `tees` when the map has a line that ends there. `n`, `par`, `si` in the few cases it has those. There can be more greens than holes, like one out of use |
| `tees` | Tee boxes that belong to no line: `poly`, `c` |

`slabs` has one outline a green, `null` where there's no line. The app cuts those itself once the player shows the tee. `core/numbering.ts` turns the file and the player's numbers into an ordinary pack with holes, so nothing after it has to know. Pars are guessed from the length and shown as "Par 4?".

`library/waiting.json` lists courses that aren't ready: `[name, city, lat, lon, reason]`. Reasons are `holes`, `numbers`, `greens`, `par`, `survey` and `check`; `core/library.ts` has the words for each.

Read both with `core/library.ts`. It is plain logic with no browser parts except `Library`, so it moves to Kotlin with the rest of `core/`.
