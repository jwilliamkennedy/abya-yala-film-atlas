# Indigenous Cinema Atlas: Abya Yala and Turtle Island

A map of Indigenous filmmakers and their lands across the Americas, by John Kennedy Godoy.

Public site: https://indigenouscinemaatlas.org/

Beta globe (default entry at beta/index.html, sharing the catalogue and collection services with flat.html): https://jwilliamkennedy.github.io/abya-yala-film-atlas/beta/

Previous flat beta (unlisted, noindex): https://jwilliamkennedy.github.io/abya-yala-film-atlas/beta/flat.html (independent entry; the same live catalogue)

Unlisted flat Constellate: https://jwilliamkennedy.github.io/abya-yala-film-atlas/beta/flat.html?constellate=1

## What's here

- The repository root is the published site: the November 2026 edition, promoted from `beta/` on 1 November 2026. The earlier edition (site version 66) is preserved in this repository's history.
- The private research repository owns the CSV master, review Queue and publisher. Its workflow calls the public build scripts in `tools/atlas/` and `tools/rebuild_pages.sh`. The workbook is a generated reading copy.
- GitHub Pages serves both editions. Cloudflare excludes the review build from the production domain. Preserve .assetsignore and _redirects during promotion. The publisher rebuilds `beta/` for review. Moving beta into the production root requires separate approval.
