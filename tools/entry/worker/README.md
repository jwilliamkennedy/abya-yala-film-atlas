# Entry area API (Cloudflare Worker + D1)

One Worker in one file, `worker.js`: no dependencies, nothing to build, no secrets. It stores and hands on, and holds no
description of the atlas's data: the lists, the records and the work lists' definitions arrive from the apply step
(`../entry_apply.py`), read from the CSV files. Storage is one D1 database bound as `DB`; its tables are in `schema.sql`.

## Set up, with the Cloudflare dashboard (no tools to install)

1. Storage & Databases › D1 › Create: name it `atlas-entry`. Open its Console, paste the whole of `schema.sql`, run it.
2. Workers & Pages › Create › Worker: name it `atlas-entry`, deploy the starter, then Edit code: replace everything
   with `worker.js` as it is and deploy. To change the Worker later, do the same again.
3. The Worker's Settings › Bindings › Add › D1 database: variable name `DB`, database `atlas-entry`.
4. Settings › Variables and secrets › Add, each as Text: `GOOGLE_CLIENT_ID`, `OWNER_EMAIL`, `ALLOWED_ORIGINS`,
   `GITHUB_REPOSITORY_ALLOWED`, and if wanted `GITHUB_REPOSITORY_ID`.
5. The Worker's address is `api` in `beta/entry/config.js` and the research repository's variable `ENTRY_API`.

## Or with wrangler

`wrangler d1 create atlas-entry` (put the id in `wrangler.toml`, a copy of `wrangler.example.toml`),
`wrangler d1 execute atlas-entry --remote --file=schema.sql`, fill the variables, `wrangler deploy`.

## Optional: write entries within minutes instead of at the hourly run

GitHub starts the hourly "Entry area" run late, often by hours. With two more settings the Worker starts it itself:

1. Settings › Variables and secrets › Add, as **Secret**: `GITHUB_DISPATCH_TOKEN`, a fine-grained GitHub token limited to
   the research repository with one permission, Actions: Read and write.
2. Settings › Trigger Events › Add › Cron Trigger: `*/10 * * * *`.

A saved entry then starts the run at once (at most one start in eight minutes); the timer starts another for whatever
was saved while a run was under way. Without the secret nothing changes: entries wait for the hourly run.

## Then

Sign in on the entry page as the owner and add the administrators under Administrators.

## Endpoints (JSON)

With a Google ID token, listed administrators only: `GET /start` (who you are, the tasks, the counts, the work
lists and the CSV files' lists in one call: the opening view), `GET /record/<id>` (a filmmaker, film or land as the master CSV files hold it,
with the entries saved about it since; working notes and lands to owners only), `GET /me`, `POST /submissions`, `GET /submissions` (`?all=1`
owners), `GET /worklists` (counts), `GET /tasks` (counts; live tasks, up to 500; done tasks newest 100, `?before=` for
older), `POST /tasks`, `PATCH /tasks/<id>` (`take`, `release`, `note`, `done`, `assign`), `POST /tasks/take`
(`{list, count}`), and for owners `GET|PUT /admins`, `GET|POST /push`. With a GitHub Actions OIDC token from the
research repository's `entry-apply.yml` on `main` only: `GET /pending`, `POST /result`, `GET /worklists/hash`,
`PUT /worklists`, `GET /records/hash`, `PUT /records` (the master's rows in small parts, see `build_records` in
`entry_apply.py`). Names are shown, never addresses, except to owners (`/admins`, `?all=1`, `/push`).

Each request makes at most a handful of queries (D1's free plan allows 50 per request). Taking a task is one
conditional UPDATE, and a unique index allows one live task per record, so two people can never hold the same task or
record. The work lists are stored as one row per list, sent again only when they change.

Tests: `npm test` (real SQL through `node:sqlite`, in `tests/d1.mjs`).

## Where things are

| What | Where | Kept by |
|---|---|---|
| The data: rows and lists | research repository, `atlas/master/` (CSV) | the publish run's merge, from the Queue |
| How the forms are drawn | site repository, `beta/entry/schema.json` | by hand; it names columns and lists, and holds none |
| The page | site repository, `beta/entry/` (beta only; never promoted) | by hand |
| This Worker | `tools/entry/worker/worker.js`, deployed as it is | by hand |
| The judge and courier | `tools/entry/entry_apply.py`, run by the research repository's `.github/workflows/entry-apply.yml` | by hand |

Nothing here is generated from something else and then committed, and no file is kept in two places.
