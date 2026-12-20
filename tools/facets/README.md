# Film facets

One store for what the atlas records about each film: languages, themes, form and length, each value with its source and how it was recorded.

- The language list (names, every Glottolog code checked against Glottolog's open data, ISO 639-3 where Glottolog gives one, a match level, region) is `atlas/master/lists/languages.csv` in the private research repository since 13 Dec 2026. Add a language there before it can be coded.
- `build.py`: run by `tools/atlas/build.py` with the records built from the atlas master, the theme tags and the language authority; writes the map's compact tags (folded into `beta/atlas-data.js`), `beta/data/languages.csv`, `beta/languages.html` and `beta/themes.html`. Form, length and languages come only from the master's columns (13 Dec 2026: nothing is guessed from `medium`). The long-form `film-facets.csv` / `.json` are written only with `--exports <dir>` and are no longer published.

Run the whole sequence with `tools/rebuild_pages.sh`.
