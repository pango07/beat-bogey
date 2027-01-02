# The course library, built from open data

How the thousands of courses in [beat-bogey-courses](https://github.com/pango07/beat-bogey-courses) are made. No scorecard site is read or copied: hole numbers, pars and stroke indexes come from what OpenStreetMap's volunteers entered, and lengths are measured on the map. That is also what makes it repeatable.

## What it reads

| Source | What for | Terms |
| --- | --- | --- |
| [Overture Maps](https://overturemaps.org), release 2026-12-16 | Outlines of courses, greens, tees, fairways, bunkers, water, woods, paths, place names | ODbL (it is OpenStreetMap underneath) |
| OpenStreetMap planet file, 2026-12-21, on `osm-pds` | `golf=hole` lines with `ref`, `par`, `handicap`. Overture leaves these out | ODbL |
| USGS 3DEP 1 m tiles, on `prd-tnm` | Greens, ground, hills | Public domain |
| USGS 1/3 arc-second | The land around, for the horizon | Public domain |
| Meta and WRI canopy height map v2, on `dataforgood-fb-data` | Trees in 3D | CC BY 4.0, credit shown in the app |

ODbL has a consequence worth knowing: a database made from OpenStreetMap that is shared publicly has to be offered under ODbL too, with credit.

## Steps

Run from an empty working folder, calling the scripts by their path. First build the helper: `gcc -O3 -shared -fPIC -o w.so path/to/tools/library/w.c`. Needs `pip install numpy scipy shapely pyproj pyarrow rasterio requests`, gcc, about 10 GB of disk and 16 GB of memory. Times are from a 4-core cloud machine sitting near the buckets. A home connection will be much slower on steps 1 and 2, which read about 95 GB.

| # | Script | Does | Took |
| --- | --- | --- | --- |
| 1 | `scan.py` | Every `golf=hole` line in the world, out of the planet file's ways (31 GB) | 2 min |
| 2 | `nscan.py 12`, then `holes.py` | Their coordinates, out of the planet file's nodes (65 GB) | 15 min |
| 3 | `pull.py base land_use`, `pull.py divisions division_area`, `courses.py` | Golf outlines and place names | 4 min |
| 4 | `tiles.py`, with two files from the `prd-tnm` bucket beside it: `StagedProducts/Elevation/1m/FullExtentSpatialMetadata/FESM_1m.gpkg` saved as `fesm.gpkg`, and `StagedProducts/Elevation/metadata/WESM.csv` saved as `wesm.csv` | Which 1 m tiles exist and when each was flown | 1 min |
| 5 | `group.py` | Lines to courses. Keeps only courses the map settles | 1 min |
| 6 | `boxes.py`, `features.py base water`, `features.py base land`, `features.py transportation segment`, `ocean.py` | Water, woods and paths near those courses | 4 min |
| 7 | `jobs.py path/to/public/courses/index.json` | One job file a course. `ids.json` (here, in the repo) keeps every id for good, because scores hang on them | 3 min |
| 8 | `run.py jobs lib 9` | Builds and checks. Safe to stop and restart | about 2 a second |
| 9 | `check.ts lib 4` | Runs the app's own code over each build | 6 a second |
| 10 | `publish.py lib path/to/public` | One file a course, the catalog, and the list of what isn't ready | 3 min |
| 11 | `tees.py path/to/public/library path/to/public/courses path/to/public/tees.json` | Tee colors, where the map has them. Uses step 3's `land_use.parquet` | 1 min |

Then `npm test`, and look at a sample in the app: `test-gps?course=ID&lib=1&hole=1&view=tabletop`.

## Adding to the library, and other countries

The steps above made the first 5,778 US courses in one go. This is the way to add to them. It reads the whole world once, then works on one area at a time, and never touches a course that's already in.

```
bash world/world.sh WORLD                         # 45 minutes: every golf shape, hole line, town and water on the map
python3 area.py WORLD . country=CA                # in an empty folder: one area out of it, in the shape the rest reads
python3 fixes.py path/to/tools/library/fixes      # pars and numbers read off a club's own card
python3 fill.py && python3 group.py
python3 jobs.py path/to/public/courses/index.json path/to/public/library/catalog.json
GROUND=CA python3 run.py jobs lib 9               # US, CA or NZ: whose height survey
node check.ts lib 4
python3 combine.py path/to/public/library .       # adds what passed, and takes it off the waiting list
```

`ground_world.py` knows Canada's and New Zealand's surveys. Another country needs its own class there: prove it with `prove_ground.py` before a big run. In the US, copy `tiles.json` and `wesm.csv` from WORLD into the area's folder, and put `division_area.parquet` from `pull.py divisions division_area` in WORLD first, so a course gets its town's name and not a housing tract's.

`held.json` lists courses kept out by hand. `towns.json` gives a course the town people know it by, where the map only has its county, so a search finds it. The id stays the same, and so do saved copies and scores. `number.py` guesses hole numbers from a card's lengths. It's right too seldom to use alone.

## Playing with less

A course doesn't need everything. It goes in with a gap when the player can be told about it first ("With less" in [COURSE_FORMAT.md](../../docs/COURSE_FORMAT.md)):

- **A green nobody drew:** the hole's line still ends in the middle of it, so there's a distance to the middle and no front, back or slopes.
- **No 1 m survey, or heights that can't be right:** yardages only. The 3D picture stands on a coarse grid that no number comes from.
- **A par the map doesn't have, or that can't be right:** a guess from the lengths (`pars.py`), shown with a question mark. On courses with known pars the guess is right 96 times in 100.

Hole numbers are never guessed. If the map doesn't settle which hole is which, the course goes in without them or stays out.

## Letting the player number the holes

`unnumbered.py` goes through the waiting courses, after `jobs.py` and with the same files beside it, and keeps those with all their greens drawn: 9 to 11 greens for nine holes, 18 to 24 for eighteen. It leaves out a nine on more ground than nine holes take or with hole lines that end where no green is drawn (half an eighteen, usually), and a course that's already in.

```
python3 unnumbered.py path/to/public/library/ ojobs
GROUND=CA python3 run.py ojobs olib 9
node check.ts olib 4
python3 combine.py --open path/to/public/library .
node settled.ts path/to/public/library
```

`settled.ts` finds the ones whose every number was on the map after all, and makes them ordinary courses.

Why not pair each tee with a green for them? It was tried on courses with known holes. The nearest sensible tee is the right one 52 times in 100, and 76 at best with the order known. So the app asks.

## When a course counts as settled

- 9 or 18 lines numbered 1 to N, each once. Refs like `Green - 1`, `3 - North`, `1 - #2` and `B12` are split into a number and a course name.
- Each line ends within about 15 m of a drawn green. Lines drawn backwards are turned round.
- Each hole has a par. One or two missing pars are filled in only when the length leaves no doubt (under 215 yards, 300 to 430, or 500 to 650), and the course says so.
- Lengths fit the pars: 45 to 290 yards for a 3, 190 to 560 for a 4, 370 to 760 for a 5. Two holes may sit a little outside.
- The walk from each green to the next tee is sane: median under 220 m, at most two over 700 m.
- A doubled or missing number is settled by that same walk, and only when the best answer beats the next by 150 m or more. Two or three unnamed courses in one outline are pulled apart the same way and named by where they lie, like "western 18".

## When a build is thrown out

A green under 55 or over 4,000 square metres counts as not drawn. One with under 12 cm of relief was water or a hole in the survey, and loses its slopes.

- A third of the greens fall more than 4.8 m or tilt more than 11%: the shapes and the survey don't line up. When it's fewer, the survey is older than those greens, and only they lose their slopes.
- A hole under 40 yards.
- A walk with GPS wobble where the app shows the wrong hole on a quarter of any hole, or 3% of the round.

## How good is it

Ten rounds, 153 holes, were checked against scorecards. Every hole number and green was right. One par was wrong. Lengths are a median 5 yards off the back-tee card, nine in ten within 26, and four holes were over 45 out, mostly where the map has no back tee.

So expect about one wrong par in every eight courses or so, and tell the player to check the card. `card.from` is `map` on these courses, and the app says it.

## What went wrong on the way, so you can skip it

- A planet file block holds several groups. Reading only the first finds 1 node in 20 and looks like success.
- `golf=hole` is mostly missing from Overture. Don't build without the planet file.
- `courses.py` includes southern Canada and northern Mexico, because the box does. They have no US state and are dropped in step 7.
- A 1 m project covers 10 km tiles but is blank past its own edge. Read several projects, newest first, and fill.
- About a third of the tiles use an older file name with no zone in it. Open them and read the projection.
- Survey dates come from `WESM.csv` by project name. 31 folders have no match there, and use the year in their name.

## Sharing a new build

With OUT a copy of [beat-bogey-courses](https://github.com/pango07/beat-bogey-courses), `node tools/library/pack.ts OUT` puts new and changed courses in the next archive of their state, like `CA-2.tar.gz`, and leaves the ones that are there alone, so the repo grows only by what's new. Commit everything in OUT, then put that commit's number in `VERSION` in `tools/courses.ts`. The app takes its courses from there, so a commit to the courses repo changes nothing by itself. Don't rewrite its history: older versions of the app point at older commits. The files are ODbL, so [DATA-LICENSE.md](../../DATA-LICENSE.md) goes in every archive.

## Drawing a course by hand

For a course the map has only half of. `traced.py` builds one GeoJSON from `traced/` straight into `public/courses` and `public/scenes`, in seconds and without the big downloads above:

```
python3 tools/library/traced.py newport-beach-gc "Newport Beach Golf Course" "Newport Beach, CA" public
python3 tools/build_index.py && node tools/stamp.ts
```

`build_index.py` also dates a course the first time it sees it, which puts it under "Recently added" in the app.

The tags are OpenStreetMap's: `golf=green`, `tee`, `hole` with `ref`, `par` and `handicap`, `fairway`, `bunker`, `water_hazard`. Each shape says where it came from in `source`. A tee can carry its colors, like `tee=black;blue`. `traced.py` puts those in `public/tees.json`, so run it again after `tees.py`, which starts that file over.

**Newport Beach Golf Course** had its 18 greens, 3 bunkers and paths in OpenStreetMap, but no hole lines, numbers or tees. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photos (NAIP), taken June to October 2016 and April to May 2020, as printed in the USGS topo maps of Newport Beach, about 1.5 m a pixel | Greens, sand, paths from the tees, mown strips, water |
| USGS 1 m terrain, fall 2023 | Tee boxes and greens, which stand out as raised pads |
| USGS laser brightness, December 2011 | Tee mats and concrete |

Use only photos whose terms allow it. Google's and Apple's don't.

Published course maps and Google Maps were looked at to check which hole is which and where the tee mats are now. No shape or picture comes from them.

The hole numbers come from fitting the scorecard's 18 lengths to the tees and greens. Two sets of numbers are around for the white tees: 3,206 yards, used here, and another 3,180 that differs most on 13 (146 instead of 156). From the mats the drawing is 1.5 yards off that card on average, and 15 (5 yards) and 12 (4) are the furthest out. Some listings give 13 as 182, from a bare pad about 25 yards behind the mat. That pad is left out, so type 182 on the hole if you play from it.

GolfTraxx's map of the course has 11 and 12 as here but 10 and 13 swapped. The lengths settle it: 207 yards only fits the green by the pond, and 156 and 182 only fit the one across the channel.

**River Birch Golf Course** in Star, Idaho, had an outline, four ponds and one bunker in OpenStreetMap. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photos (NAIP) from July 2009, and June and July 2019, as printed in the USGS topo maps of Star, 1 to 1.5 m a pixel | Greens, sand, mown strips, cart paths. The 2009 and 2019 greens agree to about 2 m, except the 15th |
| USGS 1 m terrain, flown between September 2023 and August 2024 | Tee boxes, which stand out as raised pads, the creek, and the 15th green. Its overview pictures show which trees in front of that green are gone |
| Sentinel-2 satellite pictures, 2019 to 2026, 10 m a pixel (contains modified Copernicus Sentinel data) | When the 15th green was built, and where |

The yards, pars and stroke indexes to check against are on the scorecard on the club's own site: 6,756 from the black tees, par 72. From the drawn tees, the black yards are 1.8 off the card on average and 4 at most, and no black, blue, white or red tee is over 9 off.

- **15 has a new green.** Older cards have it as a par 5 of 503 yards. The club's card says par 4, 346. The satellite shows a new green from 2022, about 150 yards short of the old one, by the creek. All five of the card's yardages fit it from the old tees. The photos are older than it, so its outline is an ellipse on the flat part of the terrain: the middle is good to about 4 yards, and the edges are approximate. The old green is still mown and is drawn as a practice green.
- **1, 9, 11 and 16 bend**, and their lengths follow the fairway.
- **The red tees on 3, 6, 7, 11, 12, 14 and 17** are level with the grass and can't be seen. They're put on the line of play at the card's yards. Four orange tees (6, 7, 11 and 16) weren't found and are left out.
- A pad 45 yards behind the black tee on 18 and one 25 behind it on 11 aren't on the card, and are left out.

**The Hamptons Golf Club** in Auburndale, Florida, had an outline and some of its ponds in OpenStreetMap. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photos (NAIP), as printed in the 2018, 2021 and 2024 USGS topo maps of Auburndale, about 1.5 m a pixel. The 2018 map says September 2015 to February 2016, and the other two say November 2019 | Greens, sand, fairways, cart paths, small ponds |
| USGS 1 m terrain, flown between November 2018 and January 2020 | Tee boxes and greens, which stand out as raised pads, and the edges of the big ponds |

The yards, pars and stroke indexes to check against are on the scorecard on the club's own site: 3,488 from the blue tees, par 61. From the drawn tees all four colors are about a yard off the card on average, and 4 at most. The club's site has 228 for the blue tee on 2 in one place, but its own front nine total needs 140, and that's what fits the tee.

The hole numbers come from fitting the card's 72 lengths to the tee pads and greens, and from the cart paths between them. No published map of the course was found to check them against. Google Maps was only looked at, to see that the greens are still in the same places.

- **1 bends** round the trees and a ditch. How far it bends isn't on any source, so the line goes through the lower fairway, which is what the card's four yardages fit. 9, 10, 14 and 18 bend too, and their lengths follow the fairway.
- **The gold and red tees on 3 and the gold tee on 18** can't be seen. They're put on the line of play at the card's yards.
- **Greens are ellipses** fitted to the lighter grass. 1, 7 and 8 are the hardest to make out: their edges could be 3 to 4 yards off.
- The green by the road near the clubhouse, at the first tee, is the practice green. No hole on the card fits it.

**Oasis Country Club** in Palm Desert, California, had an outline, its ponds, some paths and nine bunkers in OpenStreetMap, but no greens, tees or hole lines. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photos (NAIP) from 2016 and April 2020, as printed in the 2018 and 2021 USGS topo maps of La Quinta, about 1.5 m a pixel | Greens, sand, mown strips, cart paths. The 2016 and 2020 greens agree to about a metre |
| USGS 1 m terrain, flown between November 2021 and August 2023 | Tee boxes, which stand out as raised pads, and four of the ponds |

The yards and pars to check against are on a published scorecard: 3,434 from the black tees, par 60. The club's own site gives only the par and that six holes are par 4s, and both fit. An older card adds 0 to 10 yards on most holes. From the drawn tees the black, white and red yards are about 1.5 off the card on average, and 7 at most, on 1.

The hole numbers come from fitting the card’s 54 lengths to the tee pads and greens, and from the walk from each green to the next tee. No numbered map was found to check them against.

- **5 and 9 share one long green.** It's cut in half across the middle, so each hole has its own end. Where the club really puts the two flags isn't on any source.
- **1, 4, 7 and 18 bend** a little, and their lengths follow the fairway.
- **The red tee on 3** can't be seen, and is put on the line of play at the card's yards.

**Falling River Country Club** in Appomattox, Virginia, had only an outline in OpenStreetMap. Everything was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photos (NAIP) from summer 2016 and August 2018, as printed in the 2019 and 2022 USGS topo maps of Appomattox and Concord, which meet in the middle of the course | Greens, sand, fairways, cart paths, small ponds, and the new black tee on 8 |
| USGS 1 m terrain, flown between November 2015 and March 2016 | Tee boxes and greens, which stand out as raised pads, and the edges of the big ponds |

The yards, pars and stroke indexes to check against are on a published scorecard whose totals are the ones the state golf association rates: 6,482 from the black tees, par 72. From the drawn tees the black, blue and green yards are 1.4 to 1.9 off the card on average, and 6 at most. The card's silver, bronze and yellow tees are left out, because the app has no such colors.

The hole numbers come from fitting the card to the tee pads and greens, and from the walk between them. No numbered map was found.

- **17's green** is the bright, flat one. The mown patch behind it is another kind of grass and 1.5 m higher.
- **7, 8, 10, 15, 17 and 18 bend**, and their lengths follow the fairway. 15 is the loosest: how far it bends isn't on any source.
- **The black tees on 2 and 14 and the blue tee on 6** can't be seen, and are put at the card's yards.

**Riverside Golf Course** in San Antonio, Texas, closed in December 2022 and reopened in January 2024 with every green rebuilt, new bunkers and ponds, and 16 and 17 on new routes. The big map had 5 of its ponds and most of the cart paths. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photo (NAIP), Bexar County, 2024 season, 0.6 m a pixel with infrared. The state's download is a MrSID file, read with LizardTech's own free decoder | Greens, sand, tee boxes, the pond on 7, and which trees are gone |

The yards, pars and stroke indexes are on the scorecard on the club's own site: 6,747 from the black tees, par 72. From the drawn tees, the yards are 2 to 4 off the card on average, leaving out 18's black tee, and 12 at most. The club's numbered map was looked at to check which hole is which. No shape comes from it.

- **No slopes or hills.** The 1 m terrain and laser surveys here are from before the rebuild, so `SURVEY` has `None` for it, no green gets a grid, and the course list says "No green slopes or hills". When a newer survey comes out, give it its tiles and build it again.
- **The fairway edges are approximate.** The rough and fairway were the same color that season, so each fairway is a band 28 m wide along the hole.
- **18's black tee is about 72 yards short of the card.** The farthest tee on the photo is about 358 yards out, and the card says 431. The app shows the tee that's there, and its notes say so.
- **These tees can't be seen** and are put on the line of play at the card's yards: black on 8, 15 and 17, and red on 1, 2, 4, 5, 6, 8, 9, 10, 12, 13 and 18. The card's yellow tees are left out.
- **62 trees** in the canopy map aren't on the photo any more, and are tagged `was=tree` so they're left out.

**Oak Wings Golf Club** in Alexandria, Louisiana, which spells its name OakWing, had an outline, three ponds, three bunkers and four tees in OpenStreetMap. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photo (NAIP), June 1 2023, 0.3 m a pixel, from the National Map's image service | Greens, sand, tee boxes, water, cart paths, and which trees are gone |
| USDA aerial photo (NAIP), September 2019, as printed in the 2020 USGS topo map of Rapides, about 1.5 m a pixel | Fairways, which are easier to see in it |
| USGS 1 m terrain, flown between January and December 2018 | Tee boxes, which stand out as raised pads, and the slopes |

The yards, pars and stroke indexes to check against are on the scorecard on the club's own site: 7,043 from the black tees, par 72. From the drawn tees, the yards are 3 to 5 off the card on average, and 16 at most. The club's numbered map was looked at to check which hole is which. No shape comes from it.

- **12 and 14** come out 7 to 16 yards shorter than the card from every tee. The tee pads and greens are plain to see, so the drawing keeps what the photo shows.
- **12's green** leaves out the mown hollow at its front right, which falls about a metre.
- **1, 2, 3, 5, 6, 7, 9, 11 to 16 and 18 bend**, and their lengths follow the fairway.
- **The bunkers were rebuilt** after a 2022 tender: many are smaller than on the 2019 photo, and some are grass now. The 2023 ones are drawn.
- **26 trees** in the canopy map aren't on the photo any more, and are tagged `was=tree`.

**Coeur d'Alene Golf Club** in Coeur d'Alene, Idaho, the public club on West Fairway Drive and not the resort course, had an outline and its cart paths in OpenStreetMap. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photo (NAIP), June 2 2021, 0.6 m a pixel with infrared, from the National Map's image service | Greens, sand, fairways, mown tees, and which trees are gone |
| USDA aerial photos (NAIP), August 2019 and August 2017, as printed in the 2024 and 2020 USGS topo maps of Coeur d'Alene, about 1.5 m a pixel | The parts of greens that trees shade in the 2021 photo |
| USGS 1 m terrain, flown between November 2019 and October 2020 | Tee boxes, which stand out as raised pads, bunkers under trees, and the slopes |

The yards, pars and stroke indexes to check against are on the scorecard on the club's own site, dated March 2023: 6,276 from the black tees, par 72. From the tees that can be seen, the black, grey and gold yards are 1.4 to 1.7 off the card on average, and 5 at most. The card also gives the yards to the bend on 7, 10, 16 and 17, and those are where the lines turn. The club's own site has 415 for 17 on its video page, but the card's 315 is what fits.

The hole numbers come from fitting the card to the tee pads and greens, and from the walk between them. No numbered map was found.

- **The greens on 4, 8, 9, 10 and 12** are partly in the shade in 2021. Their shaded edges come from the older photos and the terrain, so they're approximate. 9 is the loosest.
- **3, 5, 7, 10, 16, 17 and 18 bend** a little or a lot, and their lengths follow the fairway. 18 bows left round the trees it shares with 9.
- **The fairways on 3 and 12** are mostly in the shade, and are bands 28 m wide along the hole.
- **The card's grey and orange tees** are drawn with no color, because the app has no such colors. A player can type the card's total to use them.
- **These tees can't be seen** and are put on the line of play at the card's yards: gold on 7 and 10, and orange on every hole but 6 and 7.
- **The cart paths** on 1, 2, 3, 7, 8, 9 and 18 were laid again in concrete in fall 2026, after the map's.
- **11 trees** in the canopy map aren't on the photo any more, and are tagged `was=tree`.

**Hail Ridge Golf Course** in Boonville, Missouri, was all in OpenStreetMap but for its hole numbers: greens, tees, fairways, ponds and paths. Each shape was held against the USDA aerial photo of June 20 2022 (0.6 m a pixel, from the National Map's image service) and the 1 m terrain flown between April and December 2020. The lines of play are ours.

The yards, pars and stroke indexes to check against are on the scorecard golf booking sites show: 6,516 from the black tees, par 71. The drawing comes out shorter than that card from every tee, 10 yards a hole from the black, 9 from the white and 6 from the red, and 18 at most. The tees and greens are plain to see, so the drawing keeps what the photo shows, and the app's notes say so.

- **3, 16 and 18** are the furthest off the card.
- **The card's Middies and Charger tees** are white and red in the app.

**Chesley Oaks Golf Course** in Fairview, Alabama, had only three big ponds in OpenStreetMap. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photo (NAIP), June 7 2023, 0.6 m a pixel, from the National Map's image service | Greens, mown tees, sand, small ponds and cart paths |
| USGS 1 m terrain, flown in February and March 2024 | Tee boxes, which stand out as raised pads, green edges, and the slopes |

The yards, pars and stroke indexes to check against are on the scorecard two golf sites show: 6,738 from the gold tees, which the card calls yellow, par 71. From the tees that can be seen, the yards are 3 to 4 off the card on average, and 14 at most.

- **The fairway edges are approximate.** Fairway and rough were the same color that day, so each fairway is a band 26 to 36 m wide along the hole.
- **These tees can't be seen** and are put at the card's yards: red on 3, and white and red on 8.
- **10 and 11 turn sharply.** On 10 the card is about 10 yards longer than the way round drawn here. 11's second shot crosses a small pond, which is what the card's yards fit.

**Scotland Yards Golf Club** in Dade City, Florida, had its greens, fairways, sand and most of its tees in OpenStreetMap. Each was held against the USDA aerial photo of January 6 2023 (0.3 m a pixel, from the National Map's image service) and the 1 m terrain flown in January 2018. Ours are the lines of play, the ponds, the cart paths, and the tees on 3, 10, 14 and 16 that weren't there.

The yards, pars and stroke indexes to check against are on a published scorecard: 6,460 from the blue tees, par 72. From the drawn tees, the yards are 1 to 2 off the card on average, and 8 at most. Another card going round says 6,660, and doesn't fit the ground.

- **10's blue tee** is in a damaged corner of the photo, and comes from the terrain.
- **The pond edges** are where the reeds start.

No numbered map was found for any of the three. The hole numbers come from fitting the card to the tees and greens, and from the walk between them.

**Lake of the Pines Golf Course** in Auburn, California, a loop of 18 holes around a lake, had holes 1, 2 and 3, the lake and the creek on 8 in OpenStreetMap. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photo (NAIP), July 9 2022, 0.6 m a pixel, from the National Map's image service | Greens, mown tees, fairways, sand, small creeks, cart paths, and trees that have gone |
| USGS 1 m terrain, flown between November 2021 and September 2022 | Tee boxes, which stand out as raised pads, and the slopes |

The yards, pars and stroke indexes to check against are on the current scorecard: 6,085 from the blue tees, par 71. An older card says 6,140. From the tees that can be seen, the yards are 2 to 4 off the card on average.

- **17's white and red tees** come out 15 and 19 yards shorter than the card. Its blue, green and gold tees are within 2.
- **These tees can't be seen**, so their places are approximate: blue on 6, and green and gold on 8.
- **8's green** is partly under a tree in the photo. That edge is approximate.
- **The spare greens** are the one the club calls Alternate 9, north of 9's tees, and one beside 17.
- **Stroke indexes differ** between the cards going round. These are from the card with the current yards.

The hole numbers come from fitting the card to the tees and greens, which go round the lake in order.

**Jasper Hills Golf Club** in New Jasper, Ohio, once Sebastian Hills, had its tees, fairways, ponds, paths, creek and most of its sand in OpenStreetMap, but no hole numbers. Each shape was held against the photos and slid about a meter to fit. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photo (NAIP), July 22 2023, 0.3 m a pixel, from the National Map's image service | 12 of the 18 greens, which tee is whose, and the lines of play |
| USDA aerial photo (NAIP), June 2 2025, 0.6 m a pixel, from Microsoft's public copy | The sand on 7, 11 and 14, which had grown over in 2023, and trees that have gone |
| USGS 1 m terrain, flown between December 2020 and January 2023 | Tee boxes, streams and slopes |

The yards, pars and stroke indexes to check against are on a published scorecard: 6,599 from the black tees, par 72. From the drawn tees, the yards are 2 to 4 off the card on average. Another card going round says 6,646, and doesn't fit the ground.

- **3's black tee** is 554 yards out, and the card says 579. Trees cover the spot where one farther back would be.
- **9's white tee** is 11 yards shorter than the card.

**Links at Spruce Creek** in Marion County, Florida, had its ponds and most of its cart paths in OpenStreetMap. The rest was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photo (NAIP), July 19 2025, 0.3 m a pixel, from Microsoft's public copy | Tees, sand, ponds, fairways, paths, and trees that have gone |
| USDA aerial photo (NAIP), January 6 2023, 0.3 m a pixel | Greens, most fairway edges, and sand in the other photo's shade |
| USGS 1 m terrain, December 2018 to April 2019 | Tee pads and slopes |

The yards, pars and stroke indexes to check against are on the club's own scorecard, par 72. From the drawn tees, the yards are 2 to 3 off the card on average without 9, and 4 to 5 with it.

- **9** comes out about 35 yards longer than the card. The card's yards fit a line that cuts the corner over two bunkers. The one here stays in the fairway.
- **The two front tees on 5 and the front tee on 8** can't be seen, so their places are approximate.
- **5's fairway edges** are brown grass beside brown grass, and approximate.
- **The greens** may have changed. A player's review from December 2026 says the course has been renovated, and no free photo is that new.

**The 797 Elks Golf Club** in Wilmington, Ohio, was nearly all in OpenStreetMap, hole numbers too: greens, tees, fairways, sand, the ditch and cart paths. Each shape was held against the USDA aerial photos of May 22 2023 (0.3 m a pixel) and July 3 2025 (0.6 m), from Microsoft's public copy, and the 1 m terrain flown in 2018, and slid about a meter to fit. Ours are the lines of play, the two big ponds, which tee is whose, and the tees on 5 and 16 that weren't there.

The yards, pars and stroke indexes to check against are on a published scorecard: 6,021 from the blue tees, par 71. From the drawn tees, the yards are 3 to 5 off the card on average. The card's yellow tees are gold here.

- **13's blue tee** is 449 yards out, and the card says 468.
- **13 of the 18 red tees and 6's gold one** can't be seen, so they're placed from the card.

**Hilltop Golf Course** in Manchester, Ohio, also called Browns Hilltop, had its greens, fairways, ponds, paths and nearly all of its tees in OpenStreetMap, but no hole numbers. Each shape was held against the USDA aerial photos of May 21 2023 (0.3 m a pixel) and July 3 2025 (0.6 m), from Microsoft's public copy, and the 1 m terrain flown between December 2020 and January 2023, and slid about a meter to fit. Ours are the lines of play, which tee is whose, the three tees on 10 and the white one on 18.

The yards, pars and stroke indexes to check against are on a published scorecard: 6,109 from the blue tees, par 71. The white tees are 2 yards off the card on average, and blue and red 6 to 7, mostly from these:

- **18's blue tee** is 394 yards out, and the card says 440. Nothing that looks like a tee is farther back.
- **1** doesn't fit the card: 23 and 13 yards shorter from blue and white, and 21 longer from red.
- **8's red tee** is 30 yards shorter than the card.

**Buckeye Hills Country Club** in Greenfield, Ohio, had only an outline in OpenStreetMap. Everything was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photos (NAIP), May 26 2023 (0.3 m a pixel) and June 11 2025 (0.6 m), from Microsoft's public copy | Greens, tees, fairways, sand, ponds, paths, and trees that have gone |
| USGS 1 m terrain, flown between December 2020 and January 2023 | Tee boxes, streams and slopes |

The yards, pars and stroke indexes to check against are on a published scorecard: 6,393 from the white tees, par 71. From the drawn tees, the yards are 2 to 4 off the card on average. Other listings have other yards for the gold and red tees.

- **9's white tee** is 13 yards shorter than the card, and **12's gold** 11.
- **Eight tees** can't be seen, so they're placed from the card.

**Eagle Dunes Golf Club** in Sorrento, Florida, had only an outline in OpenStreetMap. Everything was drawn from:

| Source | What it shows |
| --- | --- |
| USDA aerial photo (NAIP), May 16 and 17 2025, 0.3 m a pixel, from Microsoft's public copy | Greens, tees, fairways, sand, ponds, paths, and trees that have gone |
| USDA aerial photo (NAIP), January 12 2023 | The shaded end of 6's green |
| USGS 1 m terrain, December 2018 to April 2019 | Tee pads and slopes |

The yards, pars and stroke indexes to check against are on the club's own scorecard: 7,024 from the black tees, par 72. From the drawn tees, the yards are 4 to 6 off the card on average.

- **10** comes out 12 to 20 yards longer than the card, because the line stays in the fairway beside the pond.
- **14** comes out 10 to 14 longer, because the line goes round the sand short of the green.
- **2's gold tee** can't be seen, so its place is approximate.
