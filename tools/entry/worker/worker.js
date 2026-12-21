// The entry area's API: one Cloudflare Worker in this one file. No dependencies, nothing to build: this file is what is
// deployed. It keeps who may sign in, what has been saved and is on its way, and who has which task; it stores and hands
// on, and holds no description of the atlas's data. What a box may contain is decided by the apply step
// (tools/entry/entry_apply.py) and the repository's own check; the lists, the records and the work lists' definitions
// arrive from that step, read from the CSV files.
// Administrators sign in with Google on the entry page; the page sends the Google ID token with every call and this
// Worker checks it itself against Google's published keys. The research repository's apply step calls /pending and
// /result with a GitHub Actions OIDC token, checked the same way against GitHub's keys.
//
// Storage: one D1 database bound as DB (tables in schema.sql: admins, entries, pushes, tasks, task_notes, documents).
// The documents table also holds the records as the master CSV files have them ("rec:m:NN", "rec:f:NN", "rec:l:N",
// sent by the apply step): a record's sheet in the entry area is read from there, with what was saved since on top.
// Every query is a prepared statement with bound values; each request makes a handful of queries (D1's free plan allows
// 50 per invocation). Taking a task is one conditional UPDATE, and a unique index keeps one live task per record.
// Variables: GOOGLE_CLIENT_ID, OWNER_EMAIL, ALLOWED_ORIGINS (comma-separated), GITHUB_REPOSITORY_ALLOWED, and
// optionally GITHUB_REPOSITORY_ID (the repository's number, which survives a rename).
// Optional secret GITHUB_DISPATCH_TOKEN (a fine-grained token: the research repository only, Actions read and write):
// with it, a saved entry starts the apply step at once instead of waiting for the hourly run (see nudge below); a Cron
// Trigger on this Worker (every ten minutes) then catches what was saved while a run was already under way.
// E-mail addresses never leave this Worker except to an owner (GET /admins, GET /submissions?all=1, GET /push) and to
// the person they belong to (GET /me, their own entries).
const GOOGLE_CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISS = ['accounts.google.com', 'https://accounts.google.com'];
const GITHUB_JWKS = 'https://token.actions.githubusercontent.com/.well-known/jwks';
const GITHUB_ISS = 'https://token.actions.githubusercontent.com';
const MAX_BODY = 100 * 1024;
const MAX_WORKLISTS = 8 * 1024 * 1024;
const NUDGE_GAP = 8 * 60 * 1000;      // at most one started run in this time
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function b64urlBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

function stamp(t) {
  return new Date(t).toISOString().replace(/[-:T]/g, '').slice(0, 14);
}
function randomHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((x) => x.toString(16).padStart(2, '0')).join('');
}

function makeWorker(opts = {}) {
  const now = opts.now || (() => Date.now());
  const keySets = new Map();   // url -> {keys: Map(kid -> CryptoKey), until, fetched}

  async function loadKeys(url, force) {
    const have = keySets.get(url);
    if (have && !force && have.until > now()) return have;
    const res = await fetch(url);
    if (!res.ok) throw new HttpError(503, 'Could not read the signing keys.');
    const body = await res.json();
    const keys = new Map();
    for (const jwk of body.keys || []) {
      if (jwk.kty !== 'RSA' || !jwk.kid) continue;
      const key = await crypto.subtle.importKey('jwk', {kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true},
        {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['verify']);
      keys.set(jwk.kid, key);
    }
    const age = /max-age=(\d+)/.exec(res.headers.get('cache-control') || '');
    const set = {keys, until: now() + 1000 * Math.min(age ? Number(age[1]) : 3600, 6 * 3600), fetched: now()};
    keySets.set(url, set);
    return set;
  }

  async function verifyJwt(token, url) {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) throw new HttpError(401, 'Sign in again.');
    let header, payload;
    try { header = b64urlJson(parts[0]); payload = b64urlJson(parts[1]); } catch { throw new HttpError(401, 'Sign in again.'); }
    if (header.alg !== 'RS256' || !header.kid) throw new HttpError(401, 'Sign in again.');
    let set = await loadKeys(url, false);
    if (!set.keys.has(header.kid) && now() - set.fetched > 60 * 1000) set = await loadKeys(url, true);
    const key = set.keys.get(header.kid);
    if (!key) throw new HttpError(401, 'Sign in again.');
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlBytes(parts[2]),
      new TextEncoder().encode(parts[0] + '.' + parts[1]));
    if (!ok) throw new HttpError(401, 'Sign in again.');
    const t = now() / 1000;
    if (typeof payload.exp !== 'number' || payload.exp <= t) throw new HttpError(401, 'Your sign-in has expired. Sign in again.');
    if (typeof payload.nbf === 'number' && payload.nbf > t + 60) throw new HttpError(401, 'Sign in again.');
    return payload;
  }

  const LIVE = ['open', 'in_hand', 'sent', 'held'];
  const LIVE_SQL = "('open','in_hand','sent','held')";
  const iso = () => new Date(now()).toISOString();
  const all = async (stmt) => (await stmt.all()).results || [];

  async function googleUser(request, env) {
    const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) throw new HttpError(401, 'Sign in first.');
    const p = await verifyJwt(token, GOOGLE_CERTS);
    if (!GOOGLE_ISS.includes(p.iss)) throw new HttpError(401, 'Sign in again.');
    if (!env.GOOGLE_CLIENT_ID || p.aud !== env.GOOGLE_CLIENT_ID) throw new HttpError(401, 'Sign in again.');
    if (p.azp !== undefined && p.azp !== env.GOOGLE_CLIENT_ID) throw new HttpError(401, 'Sign in again.');
    if (!(p.email_verified === true || p.email_verified === 'true') || !p.email) throw new HttpError(403, 'This Google account has no verified address.');
    const email = String(p.email).toLowerCase();
    const listed = await env.DB.prepare('SELECT name, role FROM admins WHERE email = ?').bind(email).first();
    const owner = String(env.OWNER_EMAIL || '').toLowerCase();
    if (email === owner) return {email, name: listed?.name || p.name || 'Atlas owner', role: 'owner'};
    if (!listed) throw new HttpError(403, 'This address is not on the list of administrators.');
    return {email, name: listed.name || p.name || email.split('@')[0], role: listed.role === 'owner' ? 'owner' : 'editor'};
  }

  async function githubCaller(request, env) {
    const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) throw new HttpError(401, 'No token.');
    const p = await verifyJwt(token, GITHUB_JWKS);
    const origin = new URL(request.url).origin;
    const repo = env.GITHUB_REPOSITORY_ALLOWED;
    if (p.iss !== GITHUB_ISS) throw new HttpError(401, 'Wrong issuer.');
    if (p.aud !== origin) throw new HttpError(401, 'Wrong audience.');
    if (!repo || p.repository !== repo) throw new HttpError(403, 'Wrong repository.');
    if (p.ref !== 'refs/heads/main') throw new HttpError(403, 'Wrong branch.');
    if (!String(p.workflow_ref || '').startsWith(`${repo}/.github/workflows/entry-apply.yml@refs/heads/main`)) throw new HttpError(403, 'Wrong workflow.');
    if (env.GITHUB_REPOSITORY_ID && String(p.repository_id) !== String(env.GITHUB_REPOSITORY_ID)) throw new HttpError(403, 'Wrong repository id.');
    return p;
  }

  async function readBody(request, limit = MAX_BODY) {
    const text = await request.text();
    if (text.length > limit) throw new HttpError(413, 'The entry is too large.');
    try { return JSON.parse(text || '{}'); } catch { throw new HttpError(400, 'The entry could not be read.'); }
  }

  const entryOut = (r, withEmail) => {
    const b = JSON.parse(r.body || '{}');
    return {id: r.id, kind: r.kind, merged: b.merged === true || b.merged === 1, target: r.target, fields: b.fields || {}, note: b.note || '', status: r.status, message: r.message,
      commit: r.commit_sha, entered_by: withEmail ? {name: r.entered_name, email: r.entered_email} : {name: r.entered_name},
      role: r.role, entered_at: r.entered_at, result_at: r.result_at || ''};
  };
  const pushOut = (r, withEmail) => ({id: r.id, kind: 'push', status: r.status, message: r.message, commit: r.commit_sha,
    requested_by: withEmail ? {name: r.requested_name, email: r.requested_email} : {name: r.requested_name}, role: r.role,
    requested_at: r.requested_at, result_at: r.result_at || ''});

  // Start the apply step now (GitHub: the research repository's "Entry area" workflow), so an entry does not wait for
  // the hourly run. Off unless the secret GITHUB_DISPATCH_TOKEN is set. At most one start in NUDGE_GAP; the run takes
  // everything that is waiting, and the Cron Trigger starts another for what arrived after it began.
  async function nudge(env, why) {
    const token = env.GITHUB_DISPATCH_TOKEN, repo = env.GITHUB_REPOSITORY_ALLOWED;
    if (!token || !repo) return 'off';
    const at = iso();
    const claim = await env.DB.prepare(`INSERT INTO documents (name, body, hash, updated) VALUES ('nudge:last', ?, '', ?)
        ON CONFLICT (name) DO UPDATE SET body = excluded.body, updated = excluded.updated WHERE documents.updated < ?`)
      .bind(why, at, new Date(now() - NUDGE_GAP).toISOString()).run();
    if (!claim.meta.changes) return 'recent';
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/entry-apply.yml/dispatches`, {method: 'POST',
      headers: {Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'atlas-entry-area', 'Content-Type': 'application/json'}, body: JSON.stringify({ref: 'main'})});
    if (!res.ok) {
      await env.DB.prepare("UPDATE documents SET body = ? WHERE name = 'nudge:last'").bind(`${why}: GitHub answered ${res.status}`).run();
      return 'failed';
    }
    return 'sent';
  }
  async function scheduled(env) {
    if (!env.GITHUB_DISPATCH_TOKEN) return 'off';
    const w = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM entries WHERE status = 'pending') + (SELECT COUNT(*) FROM pushes WHERE status = 'pending') AS n").first();
    return w?.n ? nudge(env, 'cron') : 'nothing waiting';
  }

  // An entry is stored as it was sent, once it has the shape of one: a kind, a record's id or none, boxes of text and a
  // note. Whether the kind exists, the boxes are its own and their contents are allowed is for the apply step to say.
  function entryShape(b) {
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw new HttpError(422, 'The entry is empty.');
    for (const k of Object.keys(b)) {
      if (k === 'publish') throw new HttpError(422, 'Entries go to the beta only; the main site is changed by the separate push.');
      if (!['kind', 'target', 'fields', 'note'].includes(k)) throw new HttpError(422, `Unknown part of the entry: ${k}.`);
    }
    const kind = String(b.kind ?? ''), target = String(b.target ?? '').trim(), note = String(b.note ?? '').trim();
    if (!/^[a-z][a-z_]{2,40}$/.test(kind)) throw new HttpError(422, 'Choose what kind of entry this is.');
    if (target && !/^[A-Z][A-Z0-9]*-[A-Za-z0-9-]{1,76}$/.test(target)) throw new HttpError(422, 'The record is not one on the atlas.');
    if (note.length > 1000) throw new HttpError(422, 'The note is too long.');
    const given = b.fields ?? {};
    if (typeof given !== 'object' || Array.isArray(given)) throw new HttpError(422, 'The entry has no boxes.');
    const names = Object.keys(given);
    if (!names.length) throw new HttpError(422, 'Nothing was changed.');
    if (names.length > 80) throw new HttpError(422, 'Too many boxes.');
    const fields = {};
    for (const n of names) {
      if (!/^[a-z][a-z0-9_]{0,40}$/.test(n)) throw new HttpError(422, `Unknown box: ${n}.`);
      const v = given[n];
      if (Array.isArray(v) && v.every((x) => typeof x === 'string')) fields[n] = v.map((x) => x.trim()).filter(Boolean).join('; ');
      else if (typeof v === 'string') fields[n] = v.trim();
      else throw new HttpError(422, `${n}: not text.`);
    }
    return {kind, target, fields, note};
  }
  const cleanDefs = (d) => (Array.isArray(d) ? d : []).filter((w) => w && /^[a-z][a-z0-9_]{2,40}$/.test(String(w.key)))
    .map((w) => ({key: String(w.key), field: String(w.field || ''), kind: String(w.kind || ''), of: w.of === 'filmmaker' ? 'filmmaker' : 'film', task: String(w.task || '').slice(0, 200)})).slice(0, 60);
  // what each work list is (its kind of form, films or filmmakers, the words of its tasks): sent by the apply step
  async function workDefs(DB) {
    const r = await DB.prepare("SELECT body FROM documents WHERE name = 'worklists:meta'").first();
    return Object.fromEntries(((r ? JSON.parse(r.body).defs : null) || []).map((w) => [w.key, w]));
  }

  async function route(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const m = request.method;
    const DB = env.DB;

    // ---------------- the apply step (GitHub Actions OIDC) ----------------
    if (path === '/pending' && m === 'GET') {
      await githubCaller(request, env);
      const [e, p] = await DB.batch([
        DB.prepare("SELECT * FROM entries WHERE status = 'pending' ORDER BY entered_at LIMIT 200"),
        DB.prepare("SELECT * FROM pushes WHERE status = 'pending' AND requested_email = ? ORDER BY requested_at").bind(String(env.OWNER_EMAIL || '').toLowerCase()),
      ]);
      const entries = e.results.map((r) => { const o = entryOut(r, false); delete o.status; delete o.message; delete o.commit; delete o.result_at; return o; });
      const pushes = p.results.map((r) => ({id: r.id, kind: 'push', requested_by: {name: r.requested_name}, role: r.role, requested_at: r.requested_at}));
      return {entries, pushes: entries.length >= 200 ? [] : pushes};
    }
    if (path === '/result' && m === 'POST') {
      await githubCaller(request, env);
      const b = await readBody(request);
      const id = String(b.id || '');
      const isEntry = /^S\d{14}-[0-9a-f]{6,}$/.test(id), isPush = /^P\d{14}-[0-9a-f]{6,}$/.test(id);
      if (!isEntry && !isPush) throw new HttpError(400, 'Unknown id.');
      if (!['applied', 'refused', 'held'].includes(b.status)) throw new HttpError(400, 'status must be applied, held or refused.');
      if (b.status === 'held' && isPush) throw new HttpError(400, 'A push is applied or refused.');
      const at = iso(), msg = String(b.message || '').slice(0, 4000);
      const commit = /^[0-9a-f]{7,40}$/.test(String(b.commit || '')) ? b.commit : '';
      const table = isEntry ? 'entries' : 'pushes';
      const statements = [DB.prepare(`UPDATE ${table} SET status = ?, message = ?, commit_sha = ?, result_at = ? WHERE id = ? AND (status = 'pending' OR status = ?)`)
        .bind(b.status, msg, commit, at, id, b.status)];
      if (isEntry) {
        // The Queue receipt is not proof of a merged record. Only a refreshed master can close a task.
        const st = b.status === 'applied' ? 'sent' : b.status === 'held' ? 'held' : 'in_hand';
        const reason = st === 'sent' ? '' : st === 'held' ? 'Waiting for review.' : 'Please check your entry under Entries.';
        statements.push(DB.prepare(`UPDATE tasks SET status = ?, reason = ?, entry_id = CASE WHEN ? = 'in_hand' THEN NULL ELSE entry_id END,
            updated = ?, updated_name = 'Entry area' WHERE entry_id = ? AND status IN ('sent','held')
            AND EXISTS (SELECT 1 FROM entries WHERE id = ? AND status = ? AND result_at = ?)`).bind(st, reason, st, at, id, id, b.status, at));
      }
      const [r] = await DB.batch(statements);
      if (!r.meta.changes) {
        const row = await DB.prepare(`SELECT status FROM ${table} WHERE id = ?`).bind(id).first();
        throw new HttpError(row ? 409 : 404, row ? 'Already decided.' : 'Unknown id.');
      }
      return {ok: true};
    }
    if (path === '/worklists/hash' && m === 'GET') {
      await githubCaller(request, env);
      // A previous deployment discarded field names but stored the sender's hash.
      // Request the definitions again once if a sync crossed the deployment.
      const rows = await all(DB.prepare(`SELECT name, hash FROM documents WHERE name LIKE 'worklist%'
        AND (name <> 'worklists:meta' OR NOT EXISTS (
          SELECT 1 FROM json_each(body, '$.defs') WHERE COALESCE(json_extract(value, '$.field'), '') = ''))`));
      return {hashes: Object.fromEntries(rows.map((r) => [r.name, r.hash]))};
    }
    if (path === '/worklists' && m === 'PUT') {
      await githubCaller(request, env);
      const b = await readBody(request, MAX_WORKLISTS);
      const key = /^[a-z][a-z0-9_]{2,40}$/;
      const ids = /^(DIR|FILM)-\d{4,}$/;
      if (!b.meta || typeof b.meta !== 'object' || typeof (b.lists || {}) !== 'object') throw new HttpError(400, 'Send {meta, lists, hashes}.');
      const at = iso(), stmts = [];
      for (const [k, v] of Object.entries(b.lists || {})) {
        if (!key.test(k) || !Array.isArray(v) || v.some((x) => !Array.isArray(x) || !ids.test(x[0]) || typeof x[1] !== 'string')) throw new HttpError(400, `Bad list ${k}.`);
        const body = JSON.stringify(v);
        if (body.length > 1.5e6) throw new HttpError(413, `List ${k} is too large for one row.`);
        stmts.push(DB.prepare('INSERT OR REPLACE INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)').bind(`worklist:${k}`, body, String(b.hashes?.[k] || ''), at));
      }
      stmts.push(DB.prepare('INSERT OR REPLACE INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)')
        .bind('worklists:meta', JSON.stringify({built: String(b.meta.built || ''), totals: b.meta.totals || {}, counts: b.meta.counts || {}, defs: cleanDefs(b.meta.defs)}), String(b.hashes?.meta || ''), at));
      await DB.batch(stmts);
      return {ok: true, stored: stmts.length};
    }

    if (path === '/records/hash' && m === 'GET') {
      await githubCaller(request, env);
      const rows = await all(DB.prepare("SELECT name, hash FROM documents WHERE name LIKE 'rec:%'"));
      const waiting = await all(DB.prepare("SELECT id FROM entries WHERE status IN ('applied','held') AND COALESCE(json_extract(body,'$.merged'),0)=0"));
      return {waiting: waiting.map((x) => x.id), hashes: Object.fromEntries(rows.map((r) => [r.name, r.hash]))};
    }
    if (path === '/records' && m === 'PUT') {
      await githubCaller(request, env);
      const b = await readBody(request, MAX_WORKLISTS);
      const at = iso(), stmts = [], part = /^(?:[mf]:\d{2,4}|l:\d{1,2})$/;
      for (const [k, v] of Object.entries(b.shards || {})) {
        if (!part.test(k) || !v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, `Bad part ${k}.`);
        const body = JSON.stringify(v);
        if (body.length > 1.8e6) throw new HttpError(413, `Part ${k} is too large for one row.`);
        stmts.push(DB.prepare('INSERT OR REPLACE INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)').bind(`rec:${k}`, body, String(b.hashes?.[k] || ''), at));
      }
      if (b.meta) {
        if (!Array.isArray(b.keep) || b.keep.some((k) => !part.test(k))) throw new HttpError(400, 'Send {meta, keep}.');
        stmts.push(DB.prepare("DELETE FROM documents WHERE name LIKE 'rec:_:%' AND name NOT IN (SELECT 'rec:' || value FROM json_each(?))").bind(JSON.stringify(b.keep)));
        stmts.push(DB.prepare('INSERT OR REPLACE INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)')
          .bind('rec:meta', JSON.stringify({built: String(b.meta.built || at), counts: b.meta.counts || {}, lists: b.meta.lists && typeof b.meta.lists === 'object' ? b.meta.lists : {},
            editor_fields: b.meta.editor_fields || null, owner_columns: Array.isArray(b.meta.owner_columns) ? b.meta.owner_columns.filter((c) => typeof c === 'string').slice(0, 50) : []}), '', at));
      }
      // The apply step sends only final decisions for outstanding submission IDs.
      // Reconcile in the same transaction as the record manifest, after work lists were refreshed.
      if (b.meta?.decisions && Object.keys(b.meta.decisions).length) {
        const decisions = JSON.stringify(b.meta.decisions);
        stmts.push(DB.prepare(`UPDATE entries SET status = 'applied', body = json_set(body,'$.merged',1),
          message = 'Merged into the Atlas.', result_at = ? WHERE status IN ('applied','held')
          AND id IN (SELECT key FROM json_each(?) WHERE value = 'merged')`).bind(at, decisions));
        stmts.push(DB.prepare(`UPDATE entries SET status = 'refused', message = 'Declined in review.', result_at = ?
          WHERE status IN ('applied','held') AND id IN (SELECT key FROM json_each(?) WHERE value = 'rejected')`).bind(at, decisions));
        stmts.push(DB.prepare(`UPDATE tasks SET status = 'done', reason = '', updated = ?, updated_name = 'Entry area'
          WHERE status IN ('sent','held') AND entry_id IN (SELECT key FROM json_each(?) WHERE value = 'merged')
          AND (gap = '' OR EXISTS (SELECT 1 FROM documents d WHERE d.name = 'worklist:' || tasks.gap
            AND NOT EXISTS (SELECT 1 FROM json_each(d.body) x WHERE json_extract(x.value,'$[0]') = tasks.record_id)))`).bind(at, decisions));
        stmts.push(DB.prepare(`UPDATE tasks SET status = CASE WHEN assigned_email IS NULL THEN 'open' ELSE 'in_hand' END,
          reason = 'This gap still needs attention. Check Entries for the outcome.', entry_id = NULL, updated = ?, updated_name = 'Entry area'
          WHERE status IN ('sent','held') AND entry_id IN (SELECT key FROM json_each(?) WHERE value IN ('rejected','merged'))`).bind(at, decisions));
      }
      if (!stmts.length) throw new HttpError(400, 'Nothing to store.');
      if (stmts.length > 40) throw new HttpError(413, 'Send fewer parts at a time.');
      await DB.batch(stmts);
      return {ok: true, stored: stmts.length};
    }

    // ---------------- administrators (Google ID token) ----------------
    const me = await googleUser(request, env);
    const owner = me.role === 'owner';
    const canPush = owner && me.email === String(env.OWNER_EMAIL || '').toLowerCase();
    if (path === '/me' && m === 'GET') return {email: me.email, name: me.name, role: me.role};
    // Opening view
    if (path === '/start' && m === 'GET') {
      const [t, w, r, a] = await Promise.all([
        taskList(env, me, null),
        DB.prepare("SELECT body FROM documents WHERE name = 'worklists:meta'").first(),
        DB.prepare("SELECT body FROM documents WHERE name = 'rec:meta'").first(),
        owner ? all(DB.prepare('SELECT email, name, role FROM admins ORDER BY name')) : null,
      ]);
      const rec = r ? JSON.parse(r.body) : null;
      return {...t, me: {email: me.email, name: me.name, role: me.role, can_push: canPush}, entry_version: 5, worklists: w ? JSON.parse(w.body) : {built: '', totals: {}, counts: {}},
        records: rec ? {built: rec.built, counts: rec.counts} : null, lists: rec ? rec.lists || {} : null, admins: a || undefined,
        writes: env.GITHUB_DISPATCH_TOKEN ? 'prompt' : 'hourly'};
    }
    // one record as the CSV files hold it, and what has been saved about it in the entry area since
    const rm = /^\/record\/([A-Za-z0-9-]{6,80})$/.exec(path);
    if (rm && m === 'GET') {
      const id = rm[1];
      const n = Number((/(\d+)$/.exec(id) || [])[1]);
      let kind, part;
      if (/^DIR-\d{4,}$/.test(id)) { kind = 'filmmaker'; part = `m:${String(Math.floor(n / 100)).padStart(2, '0')}`; }
      else if (/^FILM-\d{4,}$/.test(id)) { kind = 'film'; part = `f:${String(Math.floor(n / 100)).padStart(2, '0')}`; }
      else if (/^[A-Z][A-Z0-9]*-[A-Za-z0-9-]+$/.test(id)) {        // any other id is a land's
        if (!owner) throw new HttpError(403, 'Only an owner can open a land.');
        kind = 'land'; part = `l:${[...id].reduce((x, c) => x + c.charCodeAt(0), 0) % 12}`;
      } else throw new HttpError(404, 'No such record.');
      const [doc, meta, ent] = await DB.batch([
        DB.prepare('SELECT body FROM documents WHERE name = ?').bind(`rec:${part}`),
        DB.prepare("SELECT body FROM documents WHERE name = 'rec:meta'"),
        DB.prepare(`SELECT * FROM entries WHERE target = ? AND status IN ('pending', 'applied', 'held')
          AND (? OR entered_email = ?) ORDER BY entered_at DESC LIMIT 40`).bind(id, owner ? 1 : 0, me.email),
      ]);
      if (!meta.results[0]) throw new HttpError(503, 'The records have not been read from the CSV files yet.');
      const about = JSON.parse(meta.results[0].body);
      const built = about.built || '';
      const rec = doc.results[0] ? JSON.parse(doc.results[0].body)[id] : null;
      if (!rec) throw new HttpError(404, 'This record is not in the CSV files the beta is made from.');
      const hide = owner ? [] : [...(about.owner_columns || []), 'maker_notes', 'film_notes', 'audit_note', 'for_john', 'reason', 'request_review', 'may_be_minor'];
      const strip = (o) => { for (const c of hide) delete o[c]; return o; };
      // Unreviewed work is visible to its author and owners only. Do not pass private
      // review text or historical changes from a different researcher to an editor.
      const changes = ent.results.map((r) => {
        const o = entryOut(r, false);
        // A Queue receipt is provisional until a merge is confirmed.
        return {id: o.id, kind: o.kind, fields: strip(o.fields), status: o.status, merged: o.merged, by: o.entered_by.name, at: o.entered_at,
          waiting: o.status === 'pending' || (o.status === 'applied' && !o.merged)};
      });
      return {id, kind, built, row: strip(rec.row || {}), films: rec.films, credits: rec.credits ? rec.credits.map(strip) : undefined, changes};
    }
    if (path === '/worklists' && m === 'GET') {
      const r = await DB.prepare("SELECT body FROM documents WHERE name = 'worklists:meta'").first();
      return r ? JSON.parse(r.body) : {built: '', totals: {}, counts: {}};
    }

    if (path === '/submissions' && m === 'POST') {
      const entry = entryShape(await readBody(request));
      if (!owner) {
        const meta = await DB.prepare("SELECT body FROM documents WHERE name = 'rec:meta'").first();
        const allowed = meta && JSON.parse(meta.body).editor_fields;
        if (!allowed) throw new HttpError(503, 'Entry permissions are refreshing. Please try again after the next sync.');
        const fields = Object.hasOwn(allowed, entry.kind) && allowed[entry.kind];
        if (!Array.isArray(fields) || Object.keys(entry.fields).some((k) => !fields.includes(k))) {
          throw new HttpError(403, 'This action or field requires an owner.');
        }
      }
      const at = iso(), id = `S${stamp(now())}-${randomHex(4)}`;
      const [, task] = await DB.batch([
        DB.prepare('INSERT INTO entries (id, kind, target, body, entered_name, entered_email, role, entered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(id, entry.kind, entry.target, JSON.stringify({fields: entry.fields, note: entry.note}), me.name, me.email, me.role, at),
        // Match the assigned gap as well as the form. A year edit cannot satisfy a language task.
        DB.prepare(`UPDATE tasks SET status = 'sent', entry_id = ?, reason = '', updated = ?, updated_name = ?
            WHERE assigned_email = ? AND status IN ('open', 'in_hand') AND record_id = ? AND ? <> ''
              AND (gap = '' OR gap IN (SELECT json_extract(value, '$.key') FROM json_each(COALESCE((SELECT json_extract(body, '$.defs') FROM documents WHERE name = 'worklists:meta'), '[]'))
                                       WHERE json_extract(value, '$.kind') = ?
                                        AND json_extract(value, '$.field') IN (SELECT key FROM json_each(?) WHERE trim(value) NOT IN ('', '[clear]'))))`)
          .bind(id, at, me.name, me.email, entry.target, entry.target, entry.kind, JSON.stringify(entry.fields)),
      ]);
      ctx?.waitUntil?.(nudge(env, 'entry').catch(() => {}));
      return {id, at, task_sent: !!task.meta.changes, writes: env.GITHUB_DISPATCH_TOKEN ? 'prompt' : 'hourly', status: 201};
    }
    if (path === '/submissions' && m === 'GET') {
      const everyone = url.searchParams.get('all') === '1';
      if (everyone && !owner) throw new HttpError(403, 'Only an owner can see every entry.');
      const rows = everyone
        ? await all(DB.prepare('SELECT * FROM entries ORDER BY entered_at DESC LIMIT 300'))
        : await all(DB.prepare('SELECT * FROM entries WHERE entered_email = ? ORDER BY entered_at DESC LIMIT 300').bind(me.email));
      return {submissions: rows.map((r) => entryOut(r, everyone || r.entered_email === me.email))};
    }
    if (path === '/admins' && (m === 'GET' || m === 'PUT')) {
      if (!owner) throw new HttpError(403, 'Only an owner can see or change the list.');
      if (m === 'PUT') {
        const b = await readBody(request);
        if (!Array.isArray(b.admins)) throw new HttpError(400, 'Send {admins: [...]}.');
        const seen = new Set(), list = [];
        for (const a of b.admins) {
          const email = String(a?.email || '').trim().toLowerCase(), name = String(a?.name || '').trim();
          if (!EMAIL.test(email)) throw new HttpError(422, `Not an e-mail address: ${email || '(empty)'}.`);
          if (!name || name.length > 100) throw new HttpError(422, `Give a name for ${email}.`);
          if (!['owner', 'editor'].includes(a.role)) throw new HttpError(422, `Role for ${email}: owner or editor.`);
          if (seen.has(email)) continue;
          seen.add(email); list.push({email, name, role: a.role});
        }
        await DB.batch([DB.prepare('DELETE FROM admins'),
          DB.prepare("INSERT INTO admins (email, name, role) SELECT json_extract(value, '$.email'), json_extract(value, '$.name'), json_extract(value, '$.role') FROM json_each(?)")
            .bind(JSON.stringify(list))]);
      }
      return {admins: await all(DB.prepare('SELECT email, name, role FROM admins ORDER BY name')), always_owner: String(env.OWNER_EMAIL || '').toLowerCase()};
    }
    if (path === '/tasks' || path.startsWith('/tasks/')) return tasks(request, env, me, url, path, m);
    if (path === '/push' && (m === 'GET' || m === 'POST')) {
      if (!canPush) throw new HttpError(403, 'Only the designated Atlas owner can publish.');
      if (m === 'POST') {
        const id = `P${stamp(now())}-${randomHex(4)}`;
        try {
          await DB.prepare('INSERT INTO pushes (id, requested_name, requested_email, role, requested_at) VALUES (?, ?, ?, ?, ?)')
            .bind(id, me.name, me.email, me.role, iso()).run();
        } catch (e) {
          if (/UNIQUE|constraint/i.test(String(e?.message))) throw new HttpError(409, 'A push is already waiting to be sent.');
          throw e;
        }
        ctx?.waitUntil?.(nudge(env, 'push').catch(() => {}));
        return {id, status: 201};
      }
      const last = await DB.prepare('SELECT * FROM pushes ORDER BY requested_at DESC LIMIT 1').first();
      return {last: last ? pushOut(last, true) : null};
    }
    throw new HttpError(404, 'Not found.');
  }

  // ---------------- Tasks: shared by every administrator ----------------
  const TASK_COLS = 'id, title, record_kind, record_id, record_name, gap, status, assigned_email, assigned_name, created_name, created, updated, updated_name, note, reason, entry_id';
  const taskOut = (t, me, notes = []) => ({
    id: t.id, title: t.title, mine: !!me && t.assigned_email === me.email,
    record: t.record_id ? {kind: t.record_kind, id: t.record_id, name: t.record_name || t.record_id} : null,
    gap: t.gap || '', status: t.status, assigned_to: t.assigned_email ? {name: t.assigned_name} : null,
    created_by: {name: t.created_name}, created: t.created, updated: t.updated, updated_by: {name: t.updated_name},
    note: notes.at(-1)?.text || t.note || '', notes, reason: me.role === 'owner' || me.email === t.assigned_email ? t.reason || '' : '', entry_id: t.entry_id || '',
  });
  const RECORD = /^(DIR|FILM)-\d{4,}$/;

  async function withNotes(DB, rows, me) {
    if (!rows.length) return [];
    const notes = await all(DB.prepare('SELECT task_id, by_name, at, text FROM task_notes WHERE task_id IN (SELECT value FROM json_each(?)) ORDER BY at, id')
      .bind(JSON.stringify(rows.map((t) => t.id))));
    const by = new Map();
    for (const n of notes) { if (!by.has(n.task_id)) by.set(n.task_id, []); by.get(n.task_id).push({by: n.by_name, at: n.at, text: n.text}); }
    return rows.map((t) => taskOut(t, me, by.get(t.id) || []));
  }
  async function oneTask(DB, id, me) {
    const t = await DB.prepare(`SELECT ${TASK_COLS} FROM tasks WHERE id = ?`).bind(id).first();
    return t ? (await withNotes(DB, [t], me))[0] : null;
  }

  async function taskList(env, me, before) {
    const DB = env.DB;
    const week = new Date(now() - 7 * 864e5).toISOString();
    const [counts, live, done] = await DB.batch([
      DB.prepare(`SELECT SUM(status = 'open') AS open, SUM(status = 'in_hand') AS in_hand, SUM(status IN ${LIVE_SQL}) AS live,
          SUM(status = 'done' AND updated >= ?) AS done_week, SUM(status = 'done') AS done, SUM(assigned_email = ? AND status IN ${LIVE_SQL}) AS mine FROM tasks`).bind(week, me.email),
      DB.prepare(`SELECT ${TASK_COLS} FROM tasks WHERE status IN ${LIVE_SQL} ORDER BY updated DESC LIMIT 501`),
      DB.prepare(`SELECT ${TASK_COLS} FROM tasks WHERE status = 'done' AND (? IS NULL OR updated < ?) ORDER BY updated DESC LIMIT 101`).bind(before, before),
    ]);
    const c = counts.results[0] || {};
    const liveRows = live.results.slice(0, 500), doneRows = done.results.slice(0, 100);
    const mine = c.mine > liveRows.filter((t) => t.assigned_email === me.email).length
      ? await all(DB.prepare(`SELECT ${TASK_COLS} FROM tasks WHERE status IN ${LIVE_SQL} AND assigned_email = ? ORDER BY updated DESC`).bind(me.email)) : [];
    const ids = new Set(liveRows.map((t) => t.id));
    const list = await withNotes(DB, [...liveRows, ...mine.filter((t) => !ids.has(t.id)), ...doneRows], me);
    return {tasks: list, me: {name: me.name, role: me.role},
      counts: {open: c.open || 0, in_hand: c.in_hand || 0, live: c.live || 0, done_this_week: c.done_week || 0, done: c.done || 0, mine: c.mine || 0},
      more_live: live.results.length > 500, more_done: done.results.length > 100, next_before: done.results.length > 100 ? doneRows[doneRows.length - 1].updated : ''};
  }

  async function tasks(request, env, me, url, path, m) {
    const DB = env.DB, at = iso(), owner = me.role === 'owner';
    const newId = () => `T${stamp(now())}-${randomHex(4)}`;
    if (path === '/tasks' && m === 'GET') return taskList(env, me, url.searchParams.get('before') || null);
    if (path === '/tasks' && m === 'POST') {
      const b = await readBody(request);
      const title = String(b.title || '').trim();
      if (!title || title.length > 200 || /[\r\n]/.test(title)) throw new HttpError(422, 'Write the task in one line (up to 200 characters).');
      let rec = [null, null, null];
      if (b.record) {
        const id = String(b.record.id || '');
        if (!RECORD.test(id)) throw new HttpError(422, 'The record is not one on the atlas.');
        rec = [id.startsWith('DIR') ? 'filmmaker' : 'film', id, String(b.record.name || '').slice(0, 200)];
      }
      const gap = String(b.gap || '');
      if (gap && !(await workDefs(DB))[gap]) throw new HttpError(422, 'Unknown work list.');
      let assigned = [null, null];
      if (b.assign_to) {
        if (!owner) throw new HttpError(403, 'Only an owner can give a task to someone.');
        const a = await adminByEmail(env, b.assign_to);
        assigned = [a.email, a.name];
      }
      const id = newId();
      try {
        await DB.prepare(`INSERT INTO tasks (id, title, record_kind, record_id, record_name, gap, status, assigned_email, assigned_name,
            created_email, created_name, created, updated, updated_name, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .bind(id, title, ...rec, gap, assigned[0] ? 'in_hand' : 'open', ...assigned, me.email, me.name, at, at, me.name, String(b.note || '').slice(0, 1000)).run();
      } catch (e) {
        if (/UNIQUE|constraint/i.test(String(e?.message))) throw new HttpError(409, 'That record already has a task.');
        throw e;
      }
      return {task: await oneTask(DB, id, me), status: 201};
    }
    if (path === '/tasks/take' && m === 'POST') {
      const b = await readBody(request);
      const w = (await workDefs(DB))[String(b.list || '')];
      if (!w) throw new HttpError(422, 'Unknown work list.');
      const want = Math.max(1, Math.min(10, Number(b.count) || 10));
      const [doc, liveRows] = await DB.batch([
        DB.prepare('SELECT body FROM documents WHERE name = ?').bind(`worklist:${w.key}`),
        DB.prepare(`SELECT record_id FROM tasks WHERE record_id IS NOT NULL AND status IN ${LIVE_SQL}`),
      ]);
      const list = doc.results[0] ? JSON.parse(doc.results[0].body) : [];
      let live = new Set(liveRows.results.map((r) => r.record_id));
      const tried = new Set(), made = [];
      // top up until enough are made or the list is exhausted; the unique index on live tasks drops a record someone
      // else took in the meantime (OR IGNORE), and RETURNING says which rows went in
      for (let round = 0, fresh = true; round < 9 && made.length < want; round++) {
        const free = list.filter(([rid]) => !live.has(rid) && !tried.has(rid));
        if (!free.length) {
          if (fresh) break;
          live = new Set((await all(DB.prepare(`SELECT record_id FROM tasks WHERE record_id IS NOT NULL AND status IN ${LIVE_SQL}`))).map((r) => r.record_id));
          fresh = true;
          continue;
        }
        fresh = false;
        const need = want - made.length;
        const tryRows = free.slice(0, need).map(([rid, name], n) => [`${newId()}${n}`, rid, name]);
        tryRows.forEach((x) => tried.add(x[1]));
        const got = await all(DB.prepare(`INSERT OR IGNORE INTO tasks (id, title, record_kind, record_id, record_name, gap, status, assigned_email, assigned_name,
              created_email, created_name, created, updated, updated_name)
            SELECT json_extract(value, '$[0]'), ?, ?, json_extract(value, '$[1]'), json_extract(value, '$[2]'), ?, 'in_hand', ?, ?, ?, ?, ?, ?, ?
            FROM json_each(?) ORDER BY key LIMIT ? RETURNING ${TASK_COLS}`)
          .bind(w.task, w.of, w.key, me.email, me.name, me.email, me.name, at, at, me.name, JSON.stringify(tryRows), need));
        const order = new Map(tryRows.map((x, n) => [x[0], n]));
        made.push(...got.sort((x, y) => order.get(x.id) - order.get(y.id)));
      }
      return {tasks: made.slice(0, want).map((t) => taskOut(t, me))};
    }
    const mm = /^\/tasks\/(T\d{14}-[0-9a-f]{6,}[0-9]*)$/.exec(path);
    if (mm && m === 'PATCH') {
      const id = mm[1];
      const b = await readBody(request);
      const isOwner = owner ? 1 : 0;
      const set = 'updated = ?, updated_name = ?';
      let r;
      switch (b.action) {
        case 'take':
          r = await DB.prepare(`UPDATE tasks SET assigned_email = ?, assigned_name = ?, status = CASE WHEN status = 'open' THEN 'in_hand' ELSE status END, ${set}
              WHERE id = ? AND (assigned_email IS NULL OR assigned_email = ?) AND status <> 'done'`).bind(me.email, me.name, at, me.name, id, me.email).run();
          break;
        case 'release':
          r = await DB.prepare(`UPDATE tasks SET assigned_email = NULL, assigned_name = NULL, status = CASE WHEN status = 'in_hand' THEN 'open' ELSE status END, ${set}
              WHERE id = ? AND status IN ('open','in_hand') AND assigned_email IS NOT NULL AND (assigned_email = ? OR ? = 1)`).bind(at, me.name, id, me.email, isOwner).run();
          break;
        case 'note': {
          const text = String(b.note || '').trim();
          if (!text || text.length > 1000) throw new HttpError(422, 'Write the note (up to 1,000 characters).');
          const [u] = await DB.batch([
            DB.prepare(`UPDATE tasks SET ${set} WHERE id = ?`).bind(at, me.name, id),
            DB.prepare('INSERT INTO task_notes (task_id, by_name, at, text) SELECT id, ?, ?, ? FROM tasks WHERE id = ?').bind(me.name, at, text, id),
          ]);
          r = u;
          break;
        }
        case 'done':
          r = await DB.prepare(`UPDATE tasks SET status = 'done', ${set} WHERE id = ? AND record_id IS NULL AND status <> 'done' AND (assigned_email = ? OR ? = 1)`)
            .bind(at, me.name, id, me.email, isOwner).run();
          break;
        case 'assign': {
          if (!owner) throw new HttpError(403, 'Only an owner can give a task to someone.');
          const a = await adminByEmail(env, b.to);
          r = await DB.prepare(`UPDATE tasks SET assigned_email = ?, assigned_name = ?, status = CASE WHEN status = 'open' THEN 'in_hand' ELSE status END, ${set}
              WHERE id = ? AND status <> 'done'`).bind(a.email, a.name, at, me.name, id).run();
          break;
        }
        default:
          throw new HttpError(400, 'Unknown action.');
      }
      if (!r.meta.changes) {
        const t = await DB.prepare('SELECT status, assigned_email, assigned_name, record_id FROM tasks WHERE id = ?').bind(id).first();
        if (!t) throw new HttpError(404, 'No such task.');
        if (t.status === 'done') throw new HttpError(409, 'This task is done.');
        if (b.action === 'take') throw new HttpError(409, `${t.assigned_name} has this task.`);
        if (b.action === 'done' && t.record_id) throw new HttpError(409, 'A task on a record is done when its entry is on the beta.');
        if (b.action === 'release' && !t.assigned_email) throw new HttpError(409, 'Nobody has this task.');
        throw new HttpError(403, b.action === 'release' ? 'Only the person who has it, or an owner, can give it back.' : 'Take the task first.');
      }
      return {task: await oneTask(DB, id, me)};
    }
    throw new HttpError(404, 'Not found.');
  }

  async function adminByEmail(env, email) {
    const e = String(email || '').trim().toLowerCase();
    const a = await env.DB.prepare('SELECT email, name FROM admins WHERE email = ?').bind(e).first();
    if (a) return a;
    if (e && e === String(env.OWNER_EMAIL || '').toLowerCase()) return {name: 'Atlas owner', email: e};
    throw new HttpError(422, 'That person is not on the list of administrators.');
  }

  function cors(request, env) {
    const origin = request.headers.get('origin');
    if (!origin) return {ok: true, headers: {}};
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return {ok: false, headers: {Vary: 'Origin'}};
    return {ok: true, headers: {
      'Access-Control-Allow-Origin': origin, Vary: 'Origin',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS', 'Access-Control-Max-Age': '600',
    }};
  }

  return {
    async scheduled(event, env, ctx) { ctx?.waitUntil?.(scheduled(env).catch(() => {})); },
    runScheduled: scheduled,
    async fetch(request, env, ctx) {
      const c = cors(request, env);
      const json = (status, body) => new Response(JSON.stringify(body), {status,
        headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...c.headers}});
      if (!c.ok) return json(403, {error: 'This address may not use the entry area.'});
      if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: c.headers});
      try {
        const out = await route(request, env, ctx);
        const status = out.status || 200;
        delete out.status;
        return json(status, out);
      } catch (e) {
        if (e instanceof HttpError) return json(e.status, {error: e.message});
        return json(500, {error: 'Something went wrong. Try again.'});
      }
    },
  };
}

// Cloudflare runs this (wrangler.toml: main = "worker.js"; or paste this file into the Worker's editor).
export default makeWorker();
