// Local server for the page test: the site's beta from a scratch clone, the entry page from entry/, and the real Worker
// at /api with an in-memory KV. A generated RSA key stands in for Google's, so the faked sign-in yields a token the
// Worker really checks. Nothing here talks to the network.
// usage: node tests/page_server.mjs <site clone> <worklists.json> <port> [unconnected|norecords|oldworker] [records.json]
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { makeWorker } from '../worker/worker.js';
import { D1 } from './d1.mjs';

const [site, worklists, portArg, mode, recordsFile] = process.argv.slice(2);
const port = Number(portArg || 8787);
const ORIGIN = `http://127.0.0.1:${port}`;
const ENTRY = new URL('../../../beta/entry/', import.meta.url).pathname;
const schema = JSON.parse(readFileSync(path.join(ENTRY, 'schema.json')));

const env = {DB: new D1(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8')), GOOGLE_CLIENT_ID: 'test-client',
  OWNER_EMAIL: 'owner@example.org', ALLOWED_ORIGINS: ORIGIN, GITHUB_REPOSITORY_ALLOWED: 'owner/research'};
await env.DB.exec(`INSERT INTO admins (email, name, role) VALUES ('owner@example.org', 'Atlas Owner', 'owner'),
  ('student.one@example.org', 'Ana Student', 'editor'), ('student.two@example.org', 'Ben Student', 'editor')`);
// the work lists as the apply step stores them (one document per list, and the counts)
const WL = JSON.parse(readFileSync(worklists, 'utf8'));
await env.DB.batch([...Object.entries(WL.lists).map(([k, v]) => env.DB.prepare('INSERT INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)').bind(`worklist:${k}`, JSON.stringify(v), WL.hashes[k], 'x')),
  env.DB.prepare('INSERT INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)').bind('worklists:meta', JSON.stringify(WL.meta), WL.hashes.meta, 'x')]);

// the records as the apply step stores them (one document per part, and the time the CSV files were read)
if (recordsFile && mode !== 'norecords' && mode !== 'oldworker') {
  const REC = JSON.parse(readFileSync(recordsFile, 'utf8'));
  const names = Object.keys(REC.shards);
  for (let i = 0; i < names.length; i += 20) await env.DB.batch(names.slice(i, i + 20).map((k) => env.DB.prepare('INSERT INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)').bind(`rec:${k}`, JSON.stringify(REC.shards[k]), REC.hashes[k], 'x')));
  await env.DB.prepare('INSERT INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)').bind('rec:meta', JSON.stringify(REC.meta), '', 'x').run();
}

const kp = await crypto.subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  if (u === 'https://www.googleapis.com/oauth2/v3/certs') return new Response(JSON.stringify({keys: [{kty: 'RSA', n: jwk.n, e: jwk.e, kid: 'k1', alg: 'RS256'}]}));
  throw new Error('no network in the page test: ' + u);
};
void realFetch;
const b64 = (x) => Buffer.from(x).toString('base64url');
async function token(email, name, ttl = 3600) {
  const h = b64(JSON.stringify({alg: 'RS256', kid: 'k1'}));
  const p = b64(JSON.stringify({iss: 'https://accounts.google.com', aud: 'test-client', email, email_verified: true, name, exp: Math.floor(Date.now() / 1000) + ttl}));
  return `${h}.${p}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(`${h}.${p}`)))}`;
}
// a few tasks from others, so the table has something to show
const worker = makeWorker(schema);
async function as(email, method, p, body) {
  const r = await worker.fetch(new Request(ORIGIN + p, {method, headers: {authorization: `Bearer ${await token(email, '')}`, 'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined}), env);
  return r.json();
}
await as('student.two@example.org', 'POST', '/tasks', {title: 'Check the Morelia 2026 line-up'});
const t2 = await as('student.two@example.org', 'POST', '/tasks/take', {list: 'maker_no_community', count: 2});
await as('student.two@example.org', 'PATCH', `/tasks/${t2.tasks[0].id}`, {action: 'note', note: 'The community page is in Spanish only.'});
await as('owner@example.org', 'POST', '/tasks', {title: 'Read the imagineNATIVE 2026 programme for new names', assign_to: 'student.one@example.org'});
const done = await as('owner@example.org', 'POST', '/tasks', {title: 'Sort out the duplicate Wapikoni credits'});
await as('owner@example.org', 'PATCH', `/tasks/${done.task.id}`, {action: 'take'});
await as('owner@example.org', 'PATCH', `/tasks/${done.task.id}`, {action: 'done'});

const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.csv': 'text/csv'};
http.createServer(async (req, res) => {
  const u = new URL(req.url, ORIGIN);
  if (u.pathname === '/test/token') {
    res.writeHead(200, {'content-type': 'text/plain'});
    return res.end(await token(u.searchParams.get('email') || 'student.one@example.org', 'Test', Number(u.searchParams.get('ttl')) || 3600));
  }
  // "oldworker": the Worker as it was before 21 Dec 2026 (no /start, no records)
  if (mode === 'oldworker' && /^\/api\/(start|record|records)(\/|$)/.test(u.pathname)) {
    res.writeHead(404, {'content-type': 'application/json'});
    return res.end(JSON.stringify({error: 'Not found.'}));
  }
  if (u.pathname.startsWith('/api/')) {
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await new Promise((ok) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => ok(b)); });
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) headers.set(k, v);
    const r = await worker.fetch(new Request(ORIGIN + u.pathname.slice(4) + u.search, {method: req.method, headers, body}), env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  if (u.pathname === '/beta/entry/config.js') {
    res.writeHead(200, {'content-type': TYPES['.js']});
    return res.end(mode === 'unconnected' ? 'window.ATLAS_ENTRY = {clientId: "", api: ""};' : `window.ATLAS_ENTRY = {clientId: "test-client", api: "${ORIGIN}/api"};`);
  }
  let file = u.pathname.startsWith('/beta/entry/') ? path.join(ENTRY, u.pathname.slice('/beta/entry/'.length) || 'index.html') : path.join(site, decodeURIComponent(u.pathname));
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, {'content-type': TYPES[path.extname(file)] || 'application/octet-stream'});
  res.end(readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log('listening', port));
