// A small stand-in for Cloudflare D1, backed by real SQLite (node:sqlite), for the Worker's tests and the page test.
// prepare / bind / first / all / run / batch, meta.changes, a transaction per batch, and a count of queries (every
// statement run, a batch counting each of its statements) so the tests can hold each request under the limit.
import { DatabaseSync } from 'node:sqlite';
import { AsyncLocalStorage } from 'node:async_hooks';

export const perRequest = new AsyncLocalStorage();   // tests run each request in perRequest.run({n: 0}, ...)

const tick = () => new Promise((ok) => setImmediate(ok));   // lets two requests interleave, as they would on D1

class Statement {
  constructor(d1, sql, args = []) { this.d1 = d1; this.sql = sql; this.args = args; }
  bind(...args) {
    for (const a of args) if (a === undefined || typeof a === 'boolean' || (typeof a === 'object' && a !== null)) throw new Error(`D1 cannot bind ${typeof a}`);
    return new Statement(this.d1, this.sql, args);
  }
  _now() {
    this.d1.queries++;
    const c = perRequest.getStore(); if (c) c.n++;
    if (this.sql.length > 100 * 1024) throw new Error('SQL statement over 100 KB');
    const st = this.d1.db.prepare(this.sql);
    if (/^\s*(SELECT|WITH)\b/i.test(this.sql) || /\bRETURNING\b/i.test(this.sql)) {
      const results = st.all(...this.args).map((r) => ({...r}));
      return {results, success: true, meta: {changes: /^\s*(SELECT|WITH)\b/i.test(this.sql) ? 0 : results.length}};
    }
    const info = st.run(...this.args);
    return {results: [], success: true, meta: {changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid)}};
  }
  async first(col) { await tick(); const r = this._now().results[0]; return r ? (col ? r[col] : r) : null; }
  async all() { await tick(); return this._now(); }
  async run() { await tick(); return this._now(); }
}

export class D1 {
  constructor(schemaSql) {
    this.db = new DatabaseSync(':memory:');
    this.db.exec(schemaSql);
    this.queries = 0;
  }
  prepare(sql) { return new Statement(this, sql); }
  async batch(stmts) {
    await tick();
    this.db.exec('BEGIN');
    try {
      const out = stmts.map((s) => s._now());
      this.db.exec('COMMIT');
      return out;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  async exec(sql) { this.db.exec(sql); }
}
