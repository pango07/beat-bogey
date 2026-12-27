#!/usr/bin/env bash
# Read the whole world once. Needs 16 GB of memory, 15 GB of disk and a fast line: it streams about 150 GB and keeps about 5 GB.
# Safe to stop and run again: finished steps are skipped.     world.sh WORLD_DIR
set -euo pipefail
K="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$1"; cd "$1"
step(){ local f="$1"; shift; [ -e ".done-$f" ] && { echo "have $f"; return; }; local t=$SECONDS; echo "making $f"; "$@"; touch ".done-$f"; echo "  $((SECONDS-t)) s"; }
step golf.parquet    python3 "$K/shapes.py" golf.parquet          # every green, tee, fairway, bunker and course outline
step holes.pkl       python3 "$K/holes.py" holes.pkl              # every hole line: number, par, index, coordinates
step towns.parquet   python3 "$K/places.py"                       # countries, states, towns (also areas.parquet)
step water.parquet   python3 "$K/water.py" golf.parquet water.parquet
step catalog.csv     python3 "$K/catalog.py"                      # one row a course, with what is missing (also courses.pkl)
step tiles.json      python3 "$K/us_tiles.py"                     # USGS 1 m tiles
step wesm.csv        curl -fsS -o wesm.csv https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/metadata/WESM.csv
