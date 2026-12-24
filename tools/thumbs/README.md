# Film images for films that have none

**24 Dec 2026:** the workflows that ran these scripts are retired (copies, with their last results, in the private research repository: `archive/site-image-jobs-2026-12-24/`). The scripts still run by hand. Where the notes below say that pushing a list runs a workflow, run the script instead.

**13 Dec 2026:** the image-search lists (`lists/`, `filled/`, `missing_*.csv`, `search_*.csv`, `reservoir_batch_*.csv`, `detail_missing_*.csv`, `video_missing_*.csv`, `vtape_missing_*.csv`) moved to the private research repository (`archive/public-site-files-2026-12-13/tools-thumbs/`): they name people who are not on the map. A new round puts its list here only for the run, then moves it to the research repository.

- `lists/` — the films on the public map that still have no image (14 Nov 2026: A–G 373 films, H–Z 690).
- `missing_*.csv` — a round of pages to try; pushing one runs **Film image candidates** (`candidates.py`), which keeps a page's share image only when the page names the film and the filmmaker, the image loads, is at least 320 px wide, is not a logo and is not shared with another film. Results and contact sheets go to the `ci-thumbs` branch.
- `filled/` — images checked by eye (portraits, banners and stills from other films left out). To enter them, add `correct` rows to the Queue (`atlas/queue/proposals.csv` in the research repository) with only the image cells (`image_url`, `image_page`, `image_credit`, `image_kind`) filled.
