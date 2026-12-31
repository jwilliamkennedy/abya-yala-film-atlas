#!/usr/bin/env bash
# Rebuild everything the beta serves from the atlas (CSV files), in order:
#   atlas/master (Published) -> beta/atlas-data.js + film tags + Languages / Themes pages   (tools/atlas/build.py)
#   -> land points for the globe (tools/atlas/bake-land-points.cjs)
#   -> public.json from the loaded beta (a working file outside the repository) -> filmmaker pages + sitemap
#   -> timeline + screening list -> data page and the names download
# usage: tools/rebuild_pages.sh <atlas folder> <snapshot.json> <beta url served locally, e.g. http://127.0.0.1:8765/beta/index.html> [chrome path]
# (the atlas folder and the snapshot live in the private research repository, under atlas/)
set -euo pipefail
cd "$(dirname "$0")/.."
BASE=https://jwilliamkennedy.github.io/abya-yala-film-atlas/beta
# public.json is a working file of the build, not published (13 Dec 2026): it holds every record with its sources.
PUB="${ATLAS_PUBLIC_JSON:-$(mktemp -d)/public.json}"
# The regions held back (tools/atlas/main-hold.json). While "beta" is true there, the beta is built without them as well
# (John, 30 Dec 2026): the build reads a copy of the atlas without those records. The atlas and its Queue keep every row.
# To put them back on the beta, set "beta" to false and build again.
ATLAS="$1"; HELD=""
if python3 -c "import json,sys; h=json.load(open('tools/atlas/main-hold.json')); sys.exit(0 if h.get('beta') and h['countries'] else 1)"; then
  HELD="$(mktemp -d)/atlas"
  python3 tools/atlas/hold_regions.py "$ATLAS" "$HELD"
  ATLAS="$HELD"
else
  python3 tools/atlas/hold_regions.py --restore beta   # shapes of lands that were held (nothing to do when none were)
fi
python3 tools/atlas/build.py "$ATLAS" "$2"
if [ -n "$HELD" ]; then python3 tools/atlas/hold_regions.py --lands "$HELD/held.json" beta; fi   # before the land points are made
python3 tools/atlas/split_file.py beta --reset   # atlas-data.js is whole until the last step divides it
node tools/atlas/bake-land-points.cjs     # the globe's land points, with each land's kind, from the files just built
python3 tools/atlas/first_seen.py beta   # when each film first appeared: the map's New marks
if [ -n "$HELD" ]; then python3 tools/atlas/hold_regions.py --clean "$HELD/held.json" beta; fi   # pages and stills left by an earlier build
python3 tools/pages/dump.py "$3" "$PUB" ${4:-}
python3 tools/pages/build.py "$PUB" beta "$BASE"
python3 tools/pages/films.py "$PUB" beta "$BASE"   # a page for every film
python3 tools/pages/extra.py "$PUB" beta
python3 tools/pages/data.py "$PUB" beta "$BASE"
cp tools/pages/templates/*.html beta/   # hand-written pages (Watch): edit them in tools/pages/templates
python3 tools/pages/watch_links.py beta
node tools/pages/index-data.cjs beta   # the Index page's data: the Atlas's own films, filmmakers and land links
python3 tools/pages/indexes.py beta    # the Index page's shell
python3 tools/pages/counter_tag.py beta
python3 tools/pages/nav.py beta
python3 tools/atlas/public_file.py beta   # source quotes, check dates and matching notes leave the public file; the pages above were built from the full one
python3 tools/atlas/split_file.py beta    # what a film shows once it is open goes to atlas-detail.js, asked for after the first view
python3 tools/pages/early.py "$3" beta ${4:-}   # the week's first film for this week and the next seven, shown while the Atlas loads
python3 tools/pages/stamp.py beta     # every page asks for each file by what is in it, so nobody keeps an old copy
python3 tools/pages/check_pages.py "$(dirname "$3")/" ${4:-}   # stops if a page errors or the header moves
