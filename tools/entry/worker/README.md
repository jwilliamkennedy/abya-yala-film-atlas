# Entry area API (Cloudflare Worker + D1)

One Worker, no dependencies at run time, no secrets. `worker.js` holds the logic; `main.js` is the entry point and
bundles `../entry/schema.json` and `../entry/validate.js` (the page's own files). Storage is one D1 database bound as
`DB`; its tables are in `schema.sql`.

## Set up, with the Cloudflare dashboard (no tools to install)

1. On a computer with Node: `npm install` then `npm run bundle` in the folder above. This writes `worker/dist/worker.js`,
   one file with the schema and the checks inside.
2. Storage & Databases › D1 › Create: name it `atlas-entry`. Open its Console, paste the whole of `schema.sql`, run it.
3. Workers & Pages › Create › Worker: name it `atlas-entry`, deploy the starter, then Edit code: replace everything
   with `worker/dist/worker.js` and deploy.
4. The Worker's Settings › Bindings › Add › D1 database: variable name `DB`, database `atlas-entry`.
5. Settings › Variables and secrets › Add, each as Text: `GOOGLE_CLIENT_ID`, `OWNER_EMAIL`, `ALLOWED_ORIGINS`,
   `GITHUB_REPOSITORY_ALLOWED`, and if wanted `GITHUB_REPOSITORY_ID`.
6. Copy the Worker's address (…workers.dev): it is `api` in `entry/config.js` and the research repository's variable
   `ENTRY_API`.

## Or with wrangler

`wrangler d1 create atlas-entry` (put the id in `wrangler.toml`, a copy of `wrangler.example.toml`),
`wrangler d1 execute atlas-entry --remote --file=schema.sql`, fill the variables, `wrangler deploy`.

## Then

Sign in on the entry page as the owner and add the administrators under Administrators.

## Endpoints (JSON)

With a Google ID token, listed administrators only: `GET /me`, `POST /submissions`, `GET /submissions` (`?all=1`
owners), `GET /worklists` (counts), `GET /tasks` (counts; live tasks, up to 500; done tasks newest 100, `?before=` for
older), `POST /tasks`, `PATCH /tasks/<id>` (`take`, `release`, `note`, `done`, `assign`), `POST /tasks/take`
(`{list, count}`), and for owners `GET|PUT /admins`, `GET|POST /push`. With a GitHub Actions OIDC token from the
research repository's `entry-apply.yml` on `main` only: `GET /pending`, `POST /result`, `GET /worklists/hash`,
`PUT /worklists`. Names are shown, never addresses, except to owners (`/admins`, `?all=1`, `/push`).

Each request makes at most a handful of queries (D1's free plan allows 50 per request). Taking a task is one
conditional UPDATE, and a unique index allows one live task per record, so two people can never hold the same task or
record. The work lists are stored as one row per list, sent again only when they change.

Tests: `npm test` (real SQL through `node:sqlite`, in `tests/d1.mjs`).

## Where the files go

The page (`entry/`, with `schema.json` and `validate.js`) in the site repository at `beta/entry/`; this folder and
`entry_apply.py` under the site repository's `tools/entry/` (then the imports in `main.js` and `worker.js` read
`../../../beta/entry/...`, and `npm run bundle` is run from there); `entry-apply.yml` in the research repository's
`.github/workflows/`, after `tools/atlas/structure.py` lists it.
