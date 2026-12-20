-- The entry area's D1 database (bound to the Worker as DB). Run once in the D1 console, or:
--   wrangler d1 execute atlas-entry --remote --file=schema.sql
-- Every statement is safe to run again.

-- People who may sign in. OWNER_EMAIL (a Worker variable) is an owner whether listed or not.
CREATE TABLE IF NOT EXISTS admins (
  email TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  role  TEXT NOT NULL CHECK (role IN ('owner', 'editor'))
);

-- One row per entry sent from the page. body: {fields, note} as JSON.
CREATE TABLE IF NOT EXISTS entries (
  id            TEXT PRIMARY KEY,
  kind          TEXT NOT NULL,
  target        TEXT NOT NULL DEFAULT '',
  body          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'held', 'refused')),
  message       TEXT NOT NULL DEFAULT '',
  commit_sha    TEXT NOT NULL DEFAULT '',
  entered_name  TEXT NOT NULL,
  entered_email TEXT NOT NULL,
  role          TEXT NOT NULL,
  entered_at    TEXT NOT NULL,
  result_at     TEXT
);
CREATE INDEX IF NOT EXISTS entries_by_status ON entries (status, entered_at);
CREATE INDEX IF NOT EXISTS entries_by_person ON entries (entered_email, entered_at);

-- Requests to push the beta to the main site (owners only). At most one waits at a time.
CREATE TABLE IF NOT EXISTS pushes (
  id              TEXT PRIMARY KEY,
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'refused')),
  message         TEXT NOT NULL DEFAULT '',
  commit_sha      TEXT NOT NULL DEFAULT '',
  requested_name  TEXT NOT NULL,
  requested_email TEXT NOT NULL,
  role            TEXT NOT NULL,
  requested_at    TEXT NOT NULL,
  result_at       TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS pushes_one_waiting ON pushes (status) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS pushes_by_time ON pushes (requested_at);

-- The shared Tasks table.
CREATE TABLE IF NOT EXISTS tasks (
  id             TEXT PRIMARY KEY,
  title          TEXT NOT NULL,
  record_kind    TEXT,
  record_id      TEXT,
  record_name    TEXT,
  gap            TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL CHECK (status IN ('open', 'in_hand', 'sent', 'done', 'held')),
  assigned_email TEXT,
  assigned_name  TEXT,
  created_email  TEXT NOT NULL,
  created_name   TEXT NOT NULL,
  created        TEXT NOT NULL,
  updated        TEXT NOT NULL,
  updated_name   TEXT NOT NULL,
  note           TEXT NOT NULL DEFAULT '',
  reason         TEXT NOT NULL DEFAULT '',
  entry_id       TEXT
);
-- one record never has two live tasks
CREATE UNIQUE INDEX IF NOT EXISTS tasks_one_live_per_record ON tasks (record_id)
  WHERE record_id IS NOT NULL AND status IN ('open', 'in_hand', 'sent', 'held');
CREATE INDEX IF NOT EXISTS tasks_by_status ON tasks (status, updated);
CREATE INDEX IF NOT EXISTS tasks_by_holder ON tasks (assigned_email, status, record_id);
CREATE INDEX IF NOT EXISTS tasks_by_entry  ON tasks (entry_id);

CREATE TABLE IF NOT EXISTS task_notes (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL REFERENCES tasks (id),
  by_name TEXT NOT NULL,
  at      TEXT NOT NULL,
  text    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS task_notes_by_task ON task_notes (task_id, at);

-- Stored documents: the work lists, one row per list ("worklist:<key>", a JSON list of [record id, title or name]),
-- and "worklists:meta" (built, totals, counts). hash lets the apply step send only what changed.
CREATE TABLE IF NOT EXISTS documents (
  name    TEXT PRIMARY KEY,
  body    TEXT NOT NULL,
  hash    TEXT NOT NULL,
  updated TEXT NOT NULL
);
