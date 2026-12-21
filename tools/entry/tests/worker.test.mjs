// Worker tests: generated RSA keys stand in for Google's and GitHub's; fetch is replaced so nothing leaves this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../worker/worker.js';      // the file as it is deployed
import { D1, perRequest } from './d1.mjs';

const ORIGIN = 'https://entry-api.example.org';
const CLIENT = 'client-123.apps.googleusercontent.com';
const REPO = 'owner/research-repository';
const SQL = readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8');
const env0 = () => ({
  DB: new D1(SQL), GOOGLE_CLIENT_ID: CLIENT, OWNER_EMAIL: 'owner@example.org',
  ALLOWED_ORIGINS: 'https://site.example.org', GITHUB_REPOSITORY_ALLOWED: REPO,
});
let MAX_QUERIES = 0;

const b64url = (buf) => Buffer.from(buf).toString('base64url');
async function keypair(kid) {
  const k = await crypto.subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', k.publicKey);
  return {kid, privateKey: k.privateKey, jwk: {kty: 'RSA', n: jwk.n, e: jwk.e, kid, alg: 'RS256', use: 'sig'}};
}
async function sign(kp, payload) {
  const h = b64url(JSON.stringify({alg: 'RS256', kid: kp.kid, typ: 'JWT'}));
  const p = b64url(JSON.stringify(payload));
  const s = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(h + '.' + p));
  return `${h}.${p}.${b64url(s)}`;
}

const google = await keypair('g1'), github = await keypair('gh1'), stranger = await keypair('g1');
globalThis.fetch = async (url) => {
  if (url === 'https://www.googleapis.com/oauth2/v3/certs') return new Response(JSON.stringify({keys: [google.jwk]}), {headers: {'cache-control': 'max-age=3600'}});
  if (url === 'https://token.actions.githubusercontent.com/.well-known/jwks') return new Response(JSON.stringify({keys: [github.jwk]}));
  throw new Error('unexpected network call to ' + url);
};

const now = () => Math.floor(Date.now() / 1000);
const gtok = (email, extra = {}) => sign(google, {iss: 'https://accounts.google.com', aud: CLIENT, email, email_verified: true, name: 'Someone', exp: now() + 600, ...extra});
const ghtok = (extra = {}) => sign(github, {iss: 'https://token.actions.githubusercontent.com', aud: ORIGIN, repository: REPO, repository_id: '123456',
  workflow_ref: `${REPO}/.github/workflows/entry-apply.yml@refs/heads/main`, ref: 'refs/heads/main', exp: now() + 300, ...extra});

async function call(env, method, path, token, body, origin = 'https://site.example.org') {
  const headers = {authorization: `Bearer ${token}`, 'content-type': 'application/json'};
  if (origin) headers.origin = origin;
  const counter = {n: 0};
  const res = await perRequest.run(counter, () => worker.fetch(new Request(ORIGIN + path, {method, headers, body: body ? JSON.stringify(body) : undefined}), env));
  const used = counter.n;
  MAX_QUERIES = Math.max(MAX_QUERIES, used);
  assert.ok(used <= 15, `${method} ${path} made ${used} queries`);
  return {status: res.status, body: await res.json().catch(() => null), headers: res.headers, queries: used};
}
const schema = JSON.parse(readFileSync(new URL('../../../beta/entry/schema.json', import.meta.url), 'utf8'));
const editor_fields = Object.fromEntries(Object.entries(schema.kinds).filter(([, k]) => !k.owners_only)
  .map(([k, v]) => [k, v.fields.filter((f) => !f.owners_only).map((f) => f.name)]));
async function withAdmins(env, ready = true) {
  if (ready) await env.DB.prepare("INSERT INTO documents(name,body,hash,updated) VALUES ('rec:meta',?,'','')").bind(JSON.stringify({editor_fields})).run();
  await env.DB.exec("INSERT INTO admins (email, name, role) VALUES ('editor@example.org', 'Student Editor', 'editor'), ('owner2@example.org', 'Second Owner', 'owner')");
  return env;
}
const filmFix = {kind: 'correct_film', target: 'FILM-0061', fields: {year: '2013', evidence_url: 'https://example.org/film'}, note: ''};

test('a listed editor signs in and sends an entry', async () => {
  const env = await withAdmins(env0());
  const me = await call(env, 'GET', '/me', await gtok('Editor@Example.org'));
  assert.equal(me.status, 200);
  assert.deepEqual(me.body, {email: 'editor@example.org', name: 'Student Editor', role: 'editor'});
  assert.equal(me.headers.get('access-control-allow-origin'), 'https://site.example.org');
  const s = await call(env, 'POST', '/submissions', await gtok('editor@example.org'), filmFix);
  assert.equal(s.status, 201);
  assert.match(s.body.id, /^S\d{14}-[0-9a-f]{8}$/);
  const mine = await call(env, 'GET', '/submissions', await gtok('editor@example.org'));
  assert.equal(mine.body.submissions.length, 1);
  assert.equal(mine.body.submissions[0].status, 'pending');
  assert.equal(mine.body.submissions[0].entered_by.name, 'Student Editor');
});

test('OWNER_EMAIL is an owner even with an empty list', async () => {
  const env = env0();
  const me = await call(env, 'GET', '/me', await gtok('owner@example.org', {name: 'Owner Person'}));
  assert.equal(me.body.role, 'owner');
  const put = await call(env, 'PUT', '/admins', await gtok('owner@example.org'), {admins: [{email: 'editor@example.org', name: 'Student Editor', role: 'editor'}]});
  assert.equal(put.status, 200);
  assert.equal(put.body.admins.length, 1);
  const ed = await call(env, 'GET', '/admins', await gtok('editor@example.org'));
  assert.equal(ed.status, 403);
});

test('an unlisted address is refused', async () => {
  const env = await withAdmins(env0());
  const r = await call(env, 'GET', '/me', await gtok('someone.else@example.org'));
  assert.equal(r.status, 403);
  const s = await call(env, 'POST', '/submissions', await gtok('someone.else@example.org'), filmFix);
  assert.equal(s.status, 403);
});

test('an expired token is refused', async () => {
  const env = await withAdmins(env0());
  const r = await call(env, 'GET', '/me', await gtok('editor@example.org', {exp: now() - 5}));
  assert.equal(r.status, 401);
});

test('a token for another client (wrong audience) is refused', async () => {
  const env = await withAdmins(env0());
  const r = await call(env, 'GET', '/me', await gtok('editor@example.org', {aud: 'someone-elses-client'}));
  assert.equal(r.status, 401);
});

test('a token signed by another key, a wrong issuer or an unverified address is refused', async () => {
  const env = await withAdmins(env0());
  assert.equal((await call(env, 'GET', '/me', await sign(stranger, {iss: 'https://accounts.google.com', aud: CLIENT, email: 'editor@example.org', email_verified: true, exp: now() + 600}))).status, 401);
  assert.equal((await call(env, 'GET', '/me', await gtok('editor@example.org', {iss: 'https://evil.example.org'}))).status, 401);
  assert.equal((await call(env, 'GET', '/me', await gtok('editor@example.org', {email_verified: false}))).status, 403);
});

test('entries carry no "publish"; only the beta is reachable', async () => {
  const env = await withAdmins(env0());
  const r = await call(env, 'POST', '/submissions', await gtok('owner@example.org'), {...filmFix, publish: 'main'});
  assert.equal(r.status, 422);
  assert.match(r.body.error, /beta only/);
});

test('an editor cannot push the beta to the main site, nor see the push', async () => {
  const env = await withAdmins(env0());
  const r = await call(env, 'POST', '/push', await gtok('editor@example.org'));
  assert.equal(r.status, 403);
  assert.equal((await call(env, 'GET', '/push', await gtok('editor@example.org'))).status, 403);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM pushes').first()).n, 0);
});

test('an owner can push once; a second push waits until the first is done', async () => {
  const env = await withAdmins(env0());
  assert.equal((await call(env, 'POST', '/push', await gtok('owner2@example.org'))).status, 403);
  const a = await call(env, 'POST', '/push', await gtok('owner@example.org'));
  assert.equal(a.status, 201);
  const b = await call(env, 'POST', '/push', await gtok('owner@example.org'));
  assert.equal(b.status, 409);
  const done = await call(env, 'POST', '/result', await ghtok(), {id: a.body.id, status: 'applied', message: 'Sent.', commit: 'abc1234'}, null);
  assert.equal(done.status, 200);
  const last = await call(env, 'GET', '/push', await gtok('owner@example.org'));
  assert.equal(last.body.last.status, 'applied');
  assert.equal((await call(env, 'POST', '/push', await gtok('owner@example.org'))).status, 201);
});

test('the Worker enforces editor permissions before storage', async () => {
  const env = await withAdmins(env0());
  // Private actions and fields must never reach the pending queue from an editor.
  const r = await call(env, 'POST', '/submissions', await gtok('editor@example.org'), {kind: 'remove', target: 'DIR-0001', fields: {reason: 'Duplicate record.'}});
  assert.equal(r.status, 403);
  assert.equal((await call(env, 'POST', '/submissions', await gtok('editor@example.org'), {kind: 'correct_filmmaker', target: 'DIR-0058', fields: {maker_notes: 'private'}})).status, 403);
  const p = await call(env, 'GET', '/pending', await ghtok(), null, null);
  assert.equal(p.body.entries.length, 0);
  // a list of words arrives as one cell of text, as the CSV files keep it
  const m = await call(env, 'POST', '/submissions', await gtok('editor@example.org'), {kind: 'correct_film', target: 'FILM-0061', fields: {themes: ['Youth', ' Water '], evidence_url: 'https://example.org/a'}});
  assert.equal(m.status, 201);
  const p2 = await call(env, 'GET', '/pending', await ghtok(), null, null);
  assert.equal(p2.body.entries[0].fields.themes, 'Youth; Water');
});

test('what does not have the shape of an entry is refused at once', async () => {
  const env = await withAdmins(env0());
  const tok = await gtok('editor@example.org');
  const send = (b) => call(env, 'POST', '/submissions', tok, b);
  for (const [bad, why] of [
    [{kind: 'correct_film', target: 'FILM-0061', fields: {}}, /Nothing was changed/],
    [{kind: 'Correct Film!', target: 'FILM-0061', fields: {year: '2013'}}, /kind of entry/],
    [{kind: 'correct_film', target: 'not an id', fields: {year: '2013'}}, /record/],
    [{kind: 'correct_film', target: 'FILM-0061', fields: {'Year; DROP': '2013'}}, /Unknown box/],
    [{kind: 'correct_film', target: 'FILM-0061', fields: {year: 2013}}, /not text/],
    [{kind: 'correct_film', target: 'FILM-0061', fields: {year: '2013'}, note: 'x'.repeat(1001)}, /note is too long/],
    [{kind: 'correct_film', target: 'FILM-0061', fields: {year: '2013'}, extra: 1}, /Unknown part/],
    [{kind: 'correct_film', target: 'FILM-0061', fields: {note: 'x'.repeat(120000)}}, /too large/],
  ]) {
    const r = await send(bad);
    assert.ok([413, 422].includes(r.status), JSON.stringify(bad).slice(0, 60));
    assert.match(r.body.error, why);
  }
  assert.equal((await call(env, 'GET', '/pending', await ghtok(), null, null)).body.entries.length, 0);
});

test('/pending answers only the allowed repository on main, and carries no e-mail address', async () => {
  const env = await withAdmins(env0());
  await call(env, 'POST', '/submissions', await gtok('editor@example.org'), filmFix);
  await call(env, 'POST', '/push', await gtok('owner@example.org'));
  const p = await call(env, 'GET', '/pending', await ghtok(), null, null);
  assert.equal(p.status, 200);
  assert.equal(p.body.entries.length, 1);
  assert.equal(p.body.pushes.length, 1);
  assert.equal(p.body.entries[0].entered_by.name, 'Student Editor');
  assert.doesNotMatch(JSON.stringify(p.body), /@/);
  assert.equal((await call(env, 'GET', '/pending', await ghtok({repository: 'someone/else'}), null, null)).status, 403);
  assert.equal((await call(env, 'GET', '/pending', await ghtok({ref: 'refs/heads/other'}), null, null)).status, 403);
  assert.equal((await call(env, 'GET', '/pending', await ghtok({aud: 'https://other.example.org'}), null, null)).status, 401);
  // a Google token is not a GitHub token
  assert.equal((await call(env, 'GET', '/pending', await gtok('owner@example.org'), null, null)).status, 401);
});

test('/result records the apply step\'s message, and the entrant sees it', async () => {
  const env = await withAdmins(env0());
  const s = await call(env, 'POST', '/submissions', await gtok('editor@example.org'), filmFix);
  const r = await call(env, 'POST', '/result', await ghtok(), {id: s.body.id, status: 'refused', message: 'The Queue check refused it: ...'}, null);
  assert.equal(r.status, 200);
  const mine = await call(env, 'GET', '/submissions', await gtok('editor@example.org'));
  assert.equal(mine.body.submissions[0].status, 'refused');
  assert.match(mine.body.submissions[0].message, /refused/);
  assert.equal((await call(env, 'POST', '/result', await ghtok({repository: 'someone/else'}), {id: s.body.id, status: 'applied'}, null)).status, 403);
});

test('owners see every entry, editors only their own', async () => {
  const env = await withAdmins(env0());
  await call(env, 'POST', '/submissions', await gtok('editor@example.org'), filmFix);
  await call(env, 'POST', '/submissions', await gtok('owner@example.org'), filmFix);
  assert.equal((await call(env, 'GET', '/submissions?all=1', await gtok('owner@example.org'))).body.submissions.length, 2);
  assert.equal((await call(env, 'GET', '/submissions?all=1', await gtok('editor@example.org'))).status, 403);
  assert.equal((await call(env, 'GET', '/submissions', await gtok('editor@example.org'))).body.submissions.length, 1);
});

test('CORS: an origin not listed is refused', async () => {
  const env = await withAdmins(env0());
  const r = await call(env, 'GET', '/me', await gtok('editor@example.org'), null, 'https://elsewhere.example.org');
  assert.equal(r.status, 403);
  const pre = await worker.fetch(new Request(ORIGIN + '/me', {method: 'OPTIONS', headers: {origin: 'https://site.example.org'}}), env);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://site.example.org');
});

// ---------------- held entries, work lists and Tasks ----------------
const DEFS = [{key: 'film_no_language', field: 'languages', kind: 'correct_film', of: 'film', task: 'Add the languages'}, {key: 'maker_no_community', field: 'community', kind: 'correct_filmmaker', of: 'filmmaker', task: 'Add their community'}];
const WL = {meta: {built: '2026-12-20', totals: {film: 5, filmmaker: 1}, counts: {film_no_language: 5, maker_no_community: 1}, defs: DEFS},
  lists: {film_no_language: [['FILM-0001', 'One'], ['FILM-0002', 'Two'], ['FILM-0003', 'Three'], ['FILM-0004', 'Four'], ['FILM-0005', 'Five']],
    maker_no_community: [['DIR-0001', 'A Person']]}, hashes: {film_no_language: 'h1', maker_no_community: 'h2', meta: 'h0'}};

test('work lists: put by the apply step only, read by any administrator', async () => {
  const env = await withAdmins(env0());
  assert.equal((await call(env, 'PUT', '/worklists', await gtok('owner@example.org'), WL)).status, 401);
  assert.equal((await call(env, 'PUT', '/worklists', await ghtok({repository: 'someone/else'}), WL, null)).status, 403);
  assert.equal((await call(env, 'PUT', '/worklists', await ghtok(), WL, null)).status, 200);
  const r = await call(env, 'GET', '/worklists', await gtok('editor@example.org'));
  assert.equal(r.body.counts.film_no_language, 5);
  assert.equal(r.body.lists, undefined, 'the page gets counts, not the lists');
  const h = await call(env, 'GET', '/worklists/hash', await ghtok(), null, null);
  assert.deepEqual(h.body.hashes, {'worklist:film_no_language': 'h1', 'worklist:maker_no_community': 'h2', 'worklists:meta': 'h0'});
  assert.equal((await call(env, 'GET', '/worklists/hash', await gtok('owner@example.org'))).status, 401);
  assert.equal((await call(env, 'GET', '/worklists', await gtok('someone.else@example.org'))).status, 403);
});

test('a held result is recorded as held', async () => {
  const env = await withAdmins(env0());
  const s = await call(env, 'POST', '/submissions', await gtok('editor@example.org'), filmFix);
  assert.equal((await call(env, 'POST', '/result', await ghtok(), {id: s.body.id, status: 'held', message: 'Held for John.'}, null)).status, 200);
  assert.equal((await call(env, 'GET', '/submissions', await gtok('editor@example.org'))).body.submissions[0].status, 'held');
});

test('tasks: taking a task another person holds is refused; owners can reassign', async () => {
  const env = await withAdmins(env0());
  const t = await call(env, 'POST', '/tasks', await gtok('editor@example.org'), {title: 'Check the festival line-up'});
  assert.equal(t.status, 201);
  assert.equal(t.body.task.status, 'open');
  const id = t.body.task.id;
  assert.equal((await call(env, 'PATCH', `/tasks/${id}`, await gtok('editor@example.org'), {action: 'take'})).body.task.status, 'in_hand');
  const other = await call(env, 'PATCH', `/tasks/${id}`, await gtok('owner2@example.org'), {action: 'take'});
  assert.equal(other.status, 409);
  assert.match(other.body.error, /Student Editor has this task/);
  const re = await call(env, 'PATCH', `/tasks/${id}`, await gtok('owner@example.org'), {action: 'assign', to: 'owner2@example.org'});
  assert.equal(re.body.task.assigned_to.name, 'Second Owner');
  assert.equal((await call(env, 'PATCH', `/tasks/${id}`, await gtok('editor@example.org'), {action: 'assign', to: 'editor@example.org'})).status, 403);
  assert.equal((await call(env, 'PATCH', `/tasks/${id}`, await gtok('editor@example.org'), {action: 'release'})).status, 403);
  await call(env, 'PATCH', `/tasks/${id}`, await gtok('editor@example.org'), {action: 'note', note: 'The 2026 list is on the festival site.'});
  const done = await call(env, 'PATCH', `/tasks/${id}`, await gtok('owner2@example.org'), {action: 'done'});
  assert.equal(done.body.task.status, 'done');
  const all = await call(env, 'GET', '/tasks', await gtok('editor@example.org'));
  assert.equal(all.body.tasks[0].notes.length, 1);
  assert.doesNotMatch(JSON.stringify(all.body), /@/);
  const c = (await call(env, 'GET', '/tasks', await gtok('editor@example.org'))).body.counts;
  assert.equal(c.done, 1);
  assert.equal(c.live, 0);
  assert.equal((await call(env, 'GET', '/tasks', await gtok('someone.else@example.org'))).status, 403);
});

test('"Take 10" never hands out a record already in hand', async () => {
  const env = await withAdmins(env0());
  await call(env, 'PUT', '/worklists', await ghtok(), WL, null);
  const a = await call(env, 'POST', '/tasks/take', await gtok('editor@example.org'), {list: 'film_no_language', count: 3});
  assert.deepEqual(a.body.tasks.map((t) => t.record.id), ['FILM-0001', 'FILM-0002', 'FILM-0003']);
  assert.equal(a.body.tasks[0].record.name, 'One');
  const b = await call(env, 'POST', '/tasks/take', await gtok('owner2@example.org'), {list: 'film_no_language', count: 10});
  assert.deepEqual(b.body.tasks.map((t) => t.record.id), ['FILM-0004', 'FILM-0005']);
  const c = await call(env, 'POST', '/tasks/take', await gtok('owner@example.org'), {list: 'film_no_language', count: 10});
  assert.equal(c.body.tasks.length, 0);
  const mine = await call(env, 'GET', '/tasks', await gtok('editor@example.org'));
  assert.equal(mine.body.tasks.filter((t) => t.mine).length, 3);
  assert.equal(mine.body.counts.mine, 3);
  // given back, a record can be taken again
  await call(env, 'PATCH', `/tasks/${a.body.tasks[0].id}`, await gtok('editor@example.org'), {action: 'release'});
  const d = await call(env, 'POST', '/tasks/take', await gtok('owner@example.org'), {list: 'film_no_language', count: 10});
  assert.equal(d.body.tasks.length, 0, 'a given-back task is still open on the table, so its record is not handed out twice');
});

test('a task follows its entry: Sent, then Done; and back to In hand on a refusal', async () => {
  const env = await withAdmins(env0());
  await call(env, 'PUT', '/worklists', await ghtok(), WL, null);
  const [t1, t2] = (await call(env, 'POST', '/tasks/take', await gtok('editor@example.org'), {list: 'film_no_language', count: 2})).body.tasks;
  const send = (fid) => call(env, 'POST', '/submissions', await_gtok, {kind: 'correct_film', target: fid,
    fields: {languages: ['English'], language_source: 'https://example.org/l', evidence_url: 'https://example.org/l'}});
  const await_gtok = await gtok('editor@example.org');
  const s1 = await send('FILM-0001'), s2 = await send('FILM-0002');
  const by = async () => Object.fromEntries((await call(env, 'GET', '/tasks', await gtok('editor@example.org'))).body.tasks.map((t) => [t.record.id, t]));
  let now1 = await by();
  assert.equal(now1['FILM-0001'].status, 'sent');
  assert.equal(now1['FILM-0002'].status, 'sent');
  await call(env, 'POST', '/result', await ghtok(), {id: s1.body.id, status: 'applied', message: 'Written.', commit: 'abcdef1'}, null);
  await call(env, 'POST', '/result', await ghtok(), {id: s2.body.id, status: 'refused', message: 'Not written: the Queue check refused it.'}, null);
  now1 = await by();
  assert.equal(now1['FILM-0001'].status, 'sent');
  const refreshed = {...WL, lists: {film_no_language: WL.lists.film_no_language.slice(1)}};
  await call(env, 'PUT', '/worklists', await ghtok(), refreshed, null);
  const ack = await call(env, 'PUT', '/records', await ghtok(), {keep: [], meta: {editor_fields, decisions: {[s1.body.id]: 'merged'}}}, null);
  assert.equal(ack.status, 200);
  assert.equal((await by())['FILM-0001'].status, 'done');
  assert.equal(now1['FILM-0002'].status, 'in_hand');
  assert.match(now1['FILM-0002'].reason, /Entries/);
  assert.equal(now1['FILM-0002'].assigned_to.name, 'Student Editor');
  // an entry by someone else for the same record does not move another person's task
  const other = await call(env, 'POST', '/submissions', await gtok('owner2@example.org'), {kind: 'correct_film', target: 'FILM-0002',
    fields: {year: '2001', evidence_url: 'https://example.org/y'}});
  assert.equal(other.status, 201);
  assert.equal((await by())['FILM-0002'].status, 'in_hand');
  void t1; void t2;
});

test('GitHub token: the workflow file and the repository id are checked', async () => {
  const env = await withAdmins(env0());
  env.GITHUB_REPOSITORY_ID = '123456';
  assert.equal((await call(env, 'GET', '/pending', await ghtok(), null, null)).status, 200);
  assert.equal((await call(env, 'GET', '/pending', await ghtok({workflow_ref: `${REPO}/.github/workflows/other.yml@refs/heads/main`}), null, null)).status, 403);
  assert.equal((await call(env, 'GET', '/pending', await ghtok({workflow_ref: `${REPO}/.github/workflows/entry-apply.yml@refs/heads/feature`}), null, null)).status, 403);
  assert.equal((await call(env, 'GET', '/pending', await ghtok({repository_id: '999'}), null, null)).status, 403);
  delete env.GITHUB_REPOSITORY_ID;
  assert.equal((await call(env, 'GET', '/pending', await ghtok({repository_id: '999'}), null, null)).status, 200, 'the id is checked only when the variable is set');
});

test('two simultaneous takes of one task: exactly one winner', async () => {
  const env = await withAdmins(env0());
  const t = await call(env, 'POST', '/tasks', await gtok('owner@example.org'), {title: 'Read the 2026 catalogue'});
  const id = t.body.task.id;
  const [a, b] = await Promise.all([
    call(env, 'PATCH', `/tasks/${id}`, await gtok('editor@example.org'), {action: 'take'}),
    call(env, 'PATCH', `/tasks/${id}`, await gtok('owner2@example.org'), {action: 'take'}),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const loser = a.status === 409 ? a : b, winner = a.status === 200 ? a : b;
  assert.match(loser.body.error, new RegExp(`${winner.body.task.assigned_to.name} has this task`));
});

test('two simultaneous "Take 10" never share a record', async () => {
  const env = await withAdmins(env0());
  const many = {meta: {built: 'x', totals: {film: 30}, counts: {film_no_language: 30}, defs: DEFS},
    lists: {film_no_language: Array.from({length: 30}, (_, i) => [`FILM-${String(i + 1).padStart(4, '0')}`, `Film ${i + 1}`])}, hashes: {}};
  await call(env, 'PUT', '/worklists', await ghtok(), many, null);
  const [a, b, c] = await Promise.all(['editor@example.org', 'owner2@example.org', 'owner@example.org'].map(async (e) =>
    call(env, 'POST', '/tasks/take', await gtok(e), {list: 'film_no_language', count: 10})));
  const ids = [...a.body.tasks, ...b.body.tasks, ...c.body.tasks].map((t) => t.record.id);
  assert.equal(ids.length, 30);
  assert.equal(new Set(ids).size, 30);
  for (const r of [a, b, c]) assert.equal(r.body.tasks.length, 10);
  const live = await env.DB.prepare("SELECT COUNT(*) AS n, COUNT(DISTINCT record_id) AS d FROM tasks WHERE status IN ('open','in_hand','sent','held')").first();
  assert.equal(live.n, live.d);
});

test('Tasks: counts by SQL, done tasks in pages of 100', async () => {
  const env = await withAdmins(env0());
  const stmts = [];
  for (let i = 0; i < 130; i++) stmts.push(env.DB.prepare(`INSERT INTO tasks (id, title, status, created_email, created_name, created, updated, updated_name)
    VALUES (?, 'Old task', 'done', 'owner@example.org', 'Atlas Owner', '2026-01-01T00:00:00Z', ?, 'Atlas Owner')`).bind(`T20260101000000-${String(i).padStart(8, '0')}`, `2026-01-01T00:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}Z`));
  await env.DB.batch(stmts);
  const r = await call(env, 'GET', '/tasks', await gtok('editor@example.org'));
  assert.equal(r.body.counts.done, 130);
  assert.equal(r.body.tasks.length, 100);
  assert.equal(r.body.more_done, true);
  const older = await call(env, 'GET', `/tasks?before=${encodeURIComponent(r.body.next_before)}`, await gtok('editor@example.org'));
  assert.equal(older.body.tasks.length, 30);
});

// ---------------------------------------------------------------- 21 Dec 2026: start, records, prompt writing
const PARTS = {
  'm:00': {'DIR-0058': {row: {filmmaker_id: 'DIR-0058', name: 'Adam Garnet Jones', nation: 'Cree / Métis', maker_notes: 'private note', audit_note: 'audit'},
    films: [['FILM-0061', 'Fire Song', '2015', 'Director']]}},
  'f:00': {'FILM-0061': {row: {film_id: 'FILM-0061', title: 'Fire Song', year: '2015'},
    credits: [{filmmaker_id: 'DIR-0058', name: 'Adam Garnet Jones', credit: 'Director', film_notes: 'private credit note'}]}},
};
const landPart = (id) => `l:${[...id].reduce((x, c) => x + c.charCodeAt(0), 0) % 12}`;
async function withRecords(env, built = '2026-12-21T10:00:00Z') {
  const shards = {...PARTS, [landPart('LAND-35833')]: {'LAND-35833': {row: {land_id: 'LAND-35833', name: 'Cree', kind: 'People'}}}};
  const r1 = await call(env, 'PUT', '/records', await ghtok(), {shards, hashes: Object.fromEntries(Object.keys(shards).map((k) => [k, 'h-' + k]))}, null);
  assert.equal(r1.status, 200);
  const r2 = await call(env, 'PUT', '/records', await ghtok(), {meta: {built, editor_fields, counts: {filmmaker: 1, film: 1, land: 1}, lists: {theme: ['Youth']}, owner_columns: ['maker_notes', 'film_notes', 'audit_note']}, keep: Object.keys(shards)}, null);
  assert.equal(r2.status, 200);
  return env;
}

test('/start gives the opening view in one call: who, tasks, counts, work lists', async () => {
  const env = await withAdmins(env0(), false);
  await call(env, 'POST', '/tasks', await gtok('editor@example.org'), {title: 'Check a line-up'});
  const ed = await call(env, 'GET', '/start', await gtok('editor@example.org'));
  assert.equal(ed.status, 200);
  assert.deepEqual(ed.body.me, {email: 'editor@example.org', name: 'Student Editor', role: 'editor', can_push: false});
  assert.equal(ed.body.tasks.length, 1);
  assert.equal(ed.body.counts.open, 1);
  assert.equal(ed.body.admins, undefined, 'an editor is never sent the list of addresses');
  assert.equal(ed.body.writes, 'hourly');
  assert.equal(ed.body.records, null);
  const ow = await call(env, 'GET', '/start', await gtok('owner@example.org'));
  assert.equal(ow.body.admins.length, 2);
  assert.ok(ow.queries <= 8, `/start made ${ow.queries} queries`);
});

test('records: put by the apply step only; a record is read as the CSV has it', async () => {
  const env = await withRecords(await withAdmins(env0()));
  assert.equal((await call(env, 'PUT', '/records', await gtok('owner@example.org'), {shards: PARTS})).status, 401);
  assert.equal((await call(env, 'PUT', '/records', await ghtok(), {shards: {'x:1': {}}}, null)).status, 400);
  const h = await call(env, 'GET', '/records/hash', await ghtok(), undefined, null);
  assert.equal(h.body.hashes['rec:m:00'], 'h-m:00');
  const f = await call(env, 'GET', '/record/FILM-0061', await gtok('editor@example.org'));
  assert.equal(f.status, 200);
  assert.equal(f.body.kind, 'film');
  assert.equal(f.body.row.title, 'Fire Song');
  assert.equal(f.body.built, '2026-12-21T10:00:00Z');
  assert.equal(f.body.credits[0].name, 'Adam Garnet Jones');
  assert.equal(f.body.credits[0].film_notes, undefined, 'an editor is not sent the working notes');
  const mk = await call(env, 'GET', '/record/DIR-0058', await gtok('editor@example.org'));
  assert.equal(mk.body.row.maker_notes, undefined);
  assert.equal(mk.body.row.audit_note, undefined);
  assert.deepEqual(mk.body.films, [['FILM-0061', 'Fire Song', '2015', 'Director']]);
  const own = await call(env, 'GET', '/record/DIR-0058', await gtok('owner@example.org'));
  assert.equal(own.body.row.maker_notes, 'private note');
  assert.equal((await call(env, 'GET', '/record/FILM-0099', await gtok('editor@example.org'))).status, 404);
  assert.equal((await call(env, 'GET', '/record/LAND-35833', await gtok('editor@example.org'))).status, 403);
  assert.equal((await call(env, 'GET', '/record/LAND-35833', await gtok('owner@example.org'))).body.row.name, 'Cree');
  assert.equal((await call(env, 'GET', '/record/FILM-0061', 'not-a-token')).status, 401);
});

test('records: a part left off the keep list is dropped; before any record is stored the page is told so', async () => {
  const env = await withAdmins(env0(), false);
  assert.equal((await call(env, 'GET', '/record/FILM-0061', await gtok('editor@example.org'))).status, 503);
  await withRecords(env);
  await call(env, 'PUT', '/records', await ghtok(), {meta: {built: '2026-12-21T11:00:00Z', counts: {}}, keep: ['m:00']}, null);
  assert.equal((await call(env, 'GET', '/record/FILM-0061', await gtok('editor@example.org'))).status, 404);
  assert.equal((await call(env, 'GET', '/record/DIR-0058', await gtok('editor@example.org'))).status, 200);
});

test('a saved change shows on the record at once, and until the CSV files have it', async () => {
  const env = await withRecords(await withAdmins(env0()));
  const s = await call(env, 'POST', '/submissions', await gtok('editor@example.org'), filmFix);
  assert.equal(s.body.writes, 'hourly');
  let f = await call(env, 'GET', '/record/FILM-0061', await gtok('owner@example.org'));
  assert.equal(f.body.changes.length, 1);
  assert.deepEqual([f.body.changes[0].fields.year, f.body.changes[0].waiting, f.body.changes[0].by], ['2013', true, 'Student Editor']);
  assert.equal(f.body.row.year, '2015', 'the CSV row itself is given unchanged');
  // written to the Queue: the CSV files as last read are older than that, so it still waits
  await call(env, 'POST', '/result', await ghtok(), {id: s.body.id, status: 'applied', message: 'Written.'}, null);
  f = await call(env, 'GET', '/record/FILM-0061', await gtok('owner@example.org'));
  assert.equal(f.body.changes[0].waiting, true);
  // A newer timestamp alone is not a receipt.
  await call(env, 'PUT', '/records', await ghtok(), {meta: {editor_fields, built: new Date(Date.now() + 5000).toISOString()}, keep: Object.keys(PARTS)}, null);
  assert.equal((await call(env, 'GET', '/record/FILM-0061', await gtok('owner@example.org'))).body.changes[0].waiting, true);
  await call(env, 'PUT', '/records', await ghtok(), {meta: {editor_fields, decisions: {[s.body.id]: 'merged'}, built: new Date(Date.now() + 5000).toISOString(), counts: {}}, keep: Object.keys(PARTS)}, null);
  f = await call(env, 'GET', '/record/FILM-0061', await gtok('owner@example.org'));
  assert.equal(f.body.changes[0].waiting, false);
  // a refused entry is not among a record's changes
  const s2 = await call(env, 'POST', '/submissions', await gtok('editor@example.org'), filmFix);
  await call(env, 'POST', '/result', await ghtok(), {id: s2.body.id, status: 'refused', message: 'No.'}, null);
  f = await call(env, 'GET', '/record/FILM-0061', await gtok('owner@example.org'));
  assert.equal(f.body.changes.length, 1);
});

test('a token made for another app (azp) is refused', async () => {
  const env = await withAdmins(env0());
  assert.equal((await call(env, 'GET', '/me', await gtok('editor@example.org', {azp: 'other-client'}))).status, 401);
  assert.equal((await call(env, 'GET', '/me', await gtok('editor@example.org', {azp: CLIENT}))).status, 200);
});

test('with the dispatch secret, a saved entry starts the apply step once; the timer starts it for what waits', async () => {
  const env = {...await withAdmins(env0()), GITHUB_DISPATCH_TOKEN: 'secret-token'};
  const sent = [], real = globalThis.fetch, waits = [];
  globalThis.fetch = async (url, o) => { if (String(url).startsWith('https://api.github.com/')) { sent.push([url, o]); return new Response(null, {status: 204}); } return real(url, o); };
  const post = async (email) => {
    const res = await worker.fetch(new Request(ORIGIN + '/submissions', {method: 'POST', headers: {authorization: `Bearer ${await gtok(email)}`, 'content-type': 'application/json'}, body: JSON.stringify(filmFix)}),
      env, {waitUntil: (p) => waits.push(p)});
    await Promise.all(waits);
    return res.json();
  };
  try {
    const a = await post('editor@example.org');
    assert.equal(a.writes, 'prompt');
    assert.equal(sent.length, 1);
    assert.equal(sent[0][0], `https://api.github.com/repos/${REPO}/actions/workflows/entry-apply.yml/dispatches`);
    assert.equal(sent[0][1].headers.Authorization, 'Bearer secret-token');
    assert.deepEqual(JSON.parse(sent[0][1].body), {ref: 'main'});
    await post('editor@example.org');
    assert.equal(sent.length, 1, 'a second entry within the gap starts nothing more');
    assert.equal(await worker.runScheduled(env), 'recent');
    await env.DB.exec("UPDATE documents SET updated = '2026-01-01T00:00:00.000Z' WHERE name = 'nudge:last'");
    assert.equal(await worker.runScheduled(env), 'sent');
    assert.equal(sent.length, 2);
    await env.DB.exec("UPDATE entries SET status = 'applied'; UPDATE documents SET updated = '2026-01-01T00:00:00.000Z' WHERE name = 'nudge:last'");
    assert.equal(await worker.runScheduled(env), 'nothing waiting');
    assert.equal(await worker.runScheduled(await withAdmins(env0())), 'off');
  } finally { globalThis.fetch = real; }
});

test('work lists are whatever the apply step defines: an unknown list is refused, a new one works without new code', async () => {
  const env = await withAdmins(env0());
  assert.equal((await call(env, 'POST', '/tasks/take', await gtok('editor@example.org'), {list: 'film_no_language', count: 2})).status, 422, 'before any list is sent');
  const more = {meta: {built: 'x', totals: {film: 2}, counts: {film_no_poster: 2}, defs: [...DEFS, {key: 'film_no_poster', field: 'image_url', kind: 'correct_media', of: 'film', task: 'Find its poster'}]},
    lists: {film_no_poster: [['FILM-0007', 'Seven'], ['FILM-0008', 'Eight']]}, hashes: {}};
  assert.equal((await call(env, 'PUT', '/worklists', await ghtok(), more, null)).status, 200);
  const t = await call(env, 'POST', '/tasks/take', await gtok('editor@example.org'), {list: 'film_no_poster', count: 2});
  assert.deepEqual(t.body.tasks.map((x) => [x.title, x.record.kind, x.gap]), [['Find its poster', 'film', 'film_no_poster'], ['Find its poster', 'film', 'film_no_poster']]);
  // an entry of that list's kind of form moves the task to Sent; an entry of another kind does not
  await call(env, 'POST', '/submissions', await gtok('editor@example.org'), {kind: 'correct_film', target: 'FILM-0007', fields: {year: '2001', evidence_url: 'https://example.org/7'}});
  let mine = (await call(env, 'GET', '/tasks', await gtok('editor@example.org'))).body.tasks;
  assert.equal(mine.find((x) => x.record.id === 'FILM-0007').status, 'in_hand');
  await call(env, 'POST', '/submissions', await gtok('editor@example.org'), {kind: 'correct_media', target: 'FILM-0007', fields: {image_url: 'https://example.org/7.jpg'}});
  mine = (await call(env, 'GET', '/tasks', await gtok('editor@example.org'))).body.tasks;
  assert.equal(mine.find((x) => x.record.id === 'FILM-0007').status, 'sent');
});

test('the lists of the CSV files reach the page through /start, with the records', async () => {
  const env = await withAdmins(env0(), false);
  assert.equal((await call(env, 'GET', '/start', await gtok('editor@example.org'))).body.lists, null, 'before the first run there are none');
  await call(env, 'PUT', '/records', await ghtok(), {meta: {built: '2026-12-21T10:00:00Z', counts: {film: 1}, lists: {theme: ['Youth', 'Water'], country_name: {CAN: 'Canada'}}, owner_columns: ['maker_notes']}, keep: []}, null);
  const st = await call(env, 'GET', '/start', await gtok('editor@example.org'));
  assert.deepEqual(st.body.lists, {theme: ['Youth', 'Water'], country_name: {CAN: 'Canada'}});
  assert.deepEqual(st.body.records, {built: '2026-12-21T10:00:00Z', counts: {film: 1}});
});

test('no request in this suite makes more than 15 queries', () => {
  assert.ok(MAX_QUERIES > 0 && MAX_QUERIES <= 15, String(MAX_QUERIES));
  console.log(`# most queries in one request: ${MAX_QUERIES}`);
});

test('editor history omits private notes and held submissions', async () => {
  const env = await withRecords(await withAdmins(env0()));
  const editor = await gtok('editor@example.org'), owner = await gtok('owner@example.org');
  const note = {kind: 'correct_filmmaker', target: 'DIR-0058', fields: {maker_notes: 'PRIVATE', for_john: 'PRIVATE'}};
  const saved = await call(env, 'POST', '/submissions', owner, note);
  for (const status of ['pending', 'held']) {
    if (status === 'held') await call(env, 'POST', '/result', await ghtok(), {id: saved.body.id, status}, null);
    const r = await call(env, 'GET', '/record/DIR-0058', editor);
    assert.equal(r.status, 200);
    assert.equal(r.body.changes.length, 0);
    assert.doesNotMatch(JSON.stringify(r.body), /PRIVATE|private note/);
    assert.equal((await call(env, 'GET', '/record/DIR-0058', owner)).body.changes[0].fields.maker_notes, 'PRIVATE');
  }
});

test('only the assigned gap moves, and a rejected hold returns to its researcher', async () => {
  const env = await withAdmins(env0()), ed = await gtok('editor@example.org'), job = await ghtok();
  await call(env, 'PUT', '/worklists', job, WL, null);
  const take = () => call(env, 'POST', '/tasks/take', ed, {list: 'film_no_language', count: 1});
  const [t] = (await take()).body.tasks;
  const status = async () => (await call(env, 'GET', '/tasks', ed)).body.tasks.find((x) => x.id === t.id).status;
  const send = (fields) => call(env, 'POST', '/submissions', ed, {kind:'correct_film', target:t.record.id, fields});
  assert.equal((await send(filmFix.fields)).body.task_sent, false);
  assert.equal(await status(), 'in_hand');
  const id = (await send({languages:'English', language_source:'https://example.org/film'})).body.id;
  await call(env, 'POST', '/result', job, {id, status:'held'}, null);
  assert.equal(await status(), 'held');
  assert.notEqual((await take()).body.tasks[0].record.id, t.record.id);
  assert.ok((await call(env, 'GET', '/records/hash', job, null, null)).body.waiting.includes(id));
  await call(env,'PUT','/records',job,{keep:[],meta:{editor_fields,decisions:{[id]:'rejected'}}},null);
  assert.equal(await status(),'in_hand');
  const second = (await send({languages:'English', language_source:'https://example.org/film'})).body.id;
  await call(env, 'POST', '/result', job, {id:second, status:'applied'}, null);
  await call(env,'PUT','/records',job,{keep:[],meta:{editor_fields,decisions:{[second]:'merged'}}},null);
  assert.equal(await status(),'in_hand', 'a still-open gap cannot be closed by a receipt alone');
});

test('all personal assignments survive the 500-task team window', async () => {
  const env = await withAdmins(env0());
  await env.DB.exec(`WITH RECURSIVE seq(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM seq WHERE n<502)
    INSERT INTO tasks (id,title,status,assigned_email,created_email,created_name,created,updated,updated_name)
    SELECT printf('T%05d',n),'Test','in_hand',CASE WHEN n=1 THEN 'editor@example.org' ELSE 'owner@example.org' END,
    'owner@example.org','Owner','2026',printf('%05d',n),'Owner' FROM seq;`);
  const t = await call(env,'GET','/tasks',await gtok('editor@example.org'));
  assert.equal(t.body.tasks.find((x) => x.mine).id,'T00001');
});

test('a definition stored before field support is requested again on the next sync', async () => {
  const env = await withAdmins(env0()), job = await ghtok();
  const legacy = structuredClone(WL);
  delete legacy.meta.defs[0].field;
  await call(env, 'PUT', '/worklists', job, legacy, null);
  const hashes = async () => (await call(env, 'GET', '/worklists/hash', job, null, null)).body.hashes;
  assert.equal((await hashes())['worklists:meta'], undefined);
  await call(env, 'PUT', '/worklists', job, WL, null);
  assert.equal((await hashes())['worklists:meta'], WL.hashes.meta);
});
