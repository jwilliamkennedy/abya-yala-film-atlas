// The entry area. No framework, no build step. Talks to the entry area's Worker with the Google ID token; reads the
// beta's own public files to find records and to fill a correction with what the atlas shows now.
import { validateEntry, holdReasons, splitList } from './validate.js';

const cfg = window.ATLAS_ENTRY || {};
const $ = (s, el = document) => el.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : String(c));
  return n;
};
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const today = () => new Date().toISOString().slice(0, 10);
const day = (iso) => String(iso || '').slice(0, 10);
// "Today", "Yesterday", then "17 Dec" (with the year when it is not this year), in the reader's own time zone
function when(iso, who) {
  const d = new Date(iso);
  if (isNaN(d)) return el('span', {text: ''});
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(d)) / 864e5);
  const words = days === 0 ? 'Today' : days === 1 ? 'Yesterday'
    : d.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? {year: 'numeric'} : {})});
  const full = d.toLocaleString('en-GB', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit'});
  const t = el('time', {datetime: iso, title: `${full}${who ? `, by ${who}` : ''}`}, words);
  return el('span', {}, t, el('span', {class: 'sr', text: ` (${full}${who ? `, by ${who}` : ''})`}));
}

let schema, token = null, me = null;
const S = {view: 'tasks', tasks: [], taskFilter: 'all', sort: {key: 'updated', dir: 'descending'}, worklists: null,
  admins: [], kind: null, target: '', present: {}, controls: {}, fromTask: null, entriesAll: false};

// ------------------------------------------------------------------ start
async function start() {
  if (!cfg.clientId || !cfg.api) { $('#not-connected').hidden = false; return; }
  schema = await (await fetch('schema.json', {cache: 'no-cache'})).json();
  $('#signin').hidden = false;
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.async = true;
  s.onload = initGoogle;
  s.onerror = () => { $('#signin-msg').textContent = 'Google sign-in could not be loaded. Check the connection and reload the page.'; };
  document.head.append(s);
}

let refreshing = null;     // a pending quiet re-sign-in: resolves with the new token, or null
function initGoogle() {
  google.accounts.id.initialize({client_id: cfg.clientId, callback: onCredential, auto_select: true, cancel_on_tap_outside: true});
  google.accounts.id.renderButton($('#gsi-button'), {type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width: 280});
}

async function onCredential(resp) {
  if (refreshing) { const r = refreshing; refreshing = null; token = resp.credential; r.resolve(token); return; }
  if (S.expired && me) {                     // signed in again after the session ran out: nothing on the page is rebuilt
    token = resp.credential;
    try { const who = await api('GET', '/me'); if (who.email !== me.email) { location.reload(); return; } } catch (e) { $('#signin-msg').textContent = e.message; return; }
    S.expired = false; $('#signin').hidden = true; $('#app').hidden = false; $('#who').hidden = false;
    flash('Signed in again. Nothing you typed was lost; send it again if it did not go.');
    return;
  }
  token = resp.credential;
  $('#signin-msg').textContent = 'Signing in…';
  try {
    me = await api('GET', '/me');
  } catch (e) {
    token = null;
    $('#signin-msg').textContent = e.status === 403 ? 'This Google account is not on the list of administrators. Ask an owner of the atlas to add it.' : e.message;
    return;
  }
  $('#signin').hidden = true;
  $('#app').hidden = false;
  const who = $('#who');
  who.hidden = false;
  who.replaceChildren(el('span', {text: `${me.name} · ${me.role === 'owner' ? 'Owner' : 'Editor'}`}), el('button', {type: 'button', onclick: signOut, text: 'Sign out'}));
  $('.phone-where').replaceChildren(`${me.name} · `, el('button', {type: 'button', class: 'linkish', onclick: signOut, text: 'Sign out'}));
  buildMenu();
  loadIndex();
  show('tasks');
}

// Google's sign-in lasts about an hour. Ask Google again quietly (no click when the browser still has the session); give
// up after 15 seconds.
function quietRefresh() {
  if (!window.google?.accounts?.id) return Promise.resolve(null);
  return new Promise((resolve) => {
    refreshing = {resolve};
    setTimeout(() => { if (refreshing) { refreshing = null; resolve(null); } }, 15000);
    try { google.accounts.id.prompt((n) => { if (refreshing && (n.isNotDisplayed?.() || n.isSkippedMoment?.() || n.isDismissedMoment?.())) { refreshing = null; resolve(null); } }); }
    catch { refreshing = null; resolve(null); }
  });
}
function sessionRanOut() {
  S.expired = true;
  $('#app').hidden = true; $('#who').hidden = true;
  $('#signin').hidden = false;
  $('#signin-msg').textContent = 'Your sign-in ran out. Sign in again to carry on; what you typed is kept.';
}

function signOut(message) {
  token = null; me = null;
  try { google.accounts.id.disableAutoSelect(); } catch { /* not loaded */ }
  $('#app').hidden = true; $('#who').hidden = true;
  $('.phone-where').textContent = 'Entry area';
  $('#signin').hidden = false;
  $('#signin-msg').textContent = typeof message === 'string' ? message : '';
}

async function api(method, path, body, retried) {
  const res = await fetch(cfg.api.replace(/\/$/, '') + path, {method, headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body)});
  let data = {};
  try { data = await res.json(); } catch { /* empty */ }
  if (res.status === 401 && me && !S.expired) {
    if (!retried && await quietRefresh()) return api(method, path, body, true);   // once
    sessionRanOut();
  }
  if (!res.ok) { const e = new Error(data.error || 'Something went wrong. Try again.'); e.status = res.status; throw e; }
  return data;
}

function flash(text) { const f = $('#flash'); f.textContent = ''; requestAnimationFrame(() => { f.textContent = text; }); }

// ------------------------------------------------------------------ the beta's public data
const D = {ready: null, full: null, makers: new Map(), films: new Map(), lands: []};
function loadScript(src) {
  return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.append(s); });
}
function loadIndex() {
  D.ready = D.ready || loadScript('../data/index-data.js').then(() => {
    const I = window.ATLAS_INDEX;
    D.lands = I.lands;
    I.makers.forEach(([id, name, people, lands]) => D.makers.set(id, {id, name, people, lands: lands.map((i) => I.lands[i]), films: []}));
    const ids = I.makers.map((m) => m[0]);
    for (const [title, who, year, minutes, form, langs, themes, img, fid] of I.films) {
      const f = {id: fid, title, year, minutes, form: form >= 0 ? I.forms[form] : '', langs: langs.map((i) => I.langs[i][0]),
        themes: themes.map((i) => I.themes[i]), img, makers: who.map((i) => ids[i])};
      D.films.set(fid, f);
      for (const m of f.makers) D.makers.get(m)?.films.push(fid);
    }
  });
  return D.ready;
}
function loadFull() {
  D.full = D.full || Promise.all([loadScript('../atlas-data.js'), loadScript('../watch-data.js').catch(() => null)]).then(() => {
    const recs = new Map(), films = new Map();
    for (const r of window.ATLAS_FLAT?.records || []) {
      recs.set(r.id, r);
      for (const f of r.films || []) { if (!films.has(f.id)) films.set(f.id, f); films.set(`${r.id}|${f.id}`, f); }
    }
    const watch = new Map((window.ATLAS_WATCH?.films || []).map((w) => [w.fid, w.links || []]));
    return {recs, films, watch, media: window.ATLAS_PROFILE_MEDIA || {}};
  });
  return D.full;
}
const makerLine = (m) => m ? `${m.name}${m.people ? ` · ${m.people}` : ''}` : '';
const filmLine = (f) => f ? `${f.title}${f.year ? ` (${f.year})` : ''}` : '';
const filmMakers = (f) => (f?.makers || []).map((i) => D.makers.get(i)?.name).filter(Boolean).join(', ');
function recordName(id) {
  if (/^DIR-/.test(id)) return D.makers.get(id)?.name || id;
  if (/^FILM-/.test(id)) return D.films.get(id)?.title || id;
  return (D.lands.find((l) => l[0] === id) || [id, id])[1];
}

// ------------------------------------------------------------------ menu and views
function buildMenu() {
  const nav = $('#menu');
  nav.replaceChildren();
  for (const item of schema.menu) {
    if (item.owners_only && me.role !== 'owner') continue;
    nav.append(el('button', {type: 'button', 'data-key': item.key, class: item.key === 'push' ? 'push-item' : '', onclick: () => show(item.key), text: item.label}));
  }
}
function show(key) {
  S.view = key;
  for (const b of $('#menu').children) {
    if (b.dataset.key === key) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  const group = schema.menu.find((m) => m.key === key);
  for (const v of document.querySelectorAll('.view')) v.hidden = true;
  if (group?.items) { openGroup(group); $('#view-form').hidden = false; }
  else { $(`#view-${key}`).hidden = false; ({tasks: loadTasks, entries: loadEntries, admins: loadAdmins, push: loadPush})[key]?.(); }
}

// ------------------------------------------------------------------ Tasks
const STATUS = () => schema.task_statuses;
async function loadTasks() {
  try {
    const [t, w] = await Promise.all([api('GET', '/tasks'), S.worklists ? null : api('GET', '/worklists'), loadIndex()]);
    S.tasks = t.tasks; S.counts = t.counts; S.moreDone = t.more_done ? t.next_before : ''; S.moreLive = t.more_live;
    if (w) S.worklists = w;
    if (me.role === 'owner' && !S.admins.length) { try { S.admins = (await api('GET', '/admins')).admins; } catch { /* optional */ } }
    renderTasks(); renderWork(); renderAssign();
  } catch (e) { flash(e.message); }
}
function renderAssign() {
  const wrap = $('#task-assign-wrap');
  wrap.hidden = me.role !== 'owner';
  const sel = $('#task-assign');
  sel.replaceChildren(el('option', {value: '', text: 'Nobody yet'}), ...S.admins.map((a) => el('option', {value: a.email, text: a.name})));
}
function taskCounts() {
  const c = S.counts || {};
  $('#task-counts').replaceChildren(el('b', {text: c.open || 0}), ' open · ', el('b', {text: c.in_hand || 0}), ' in hand · ',
    el('b', {text: c.done_this_week || 0}), ' done this week');
  const more = $('#task-more');
  more.replaceChildren();
  if (S.moreLive) more.append(el('p', {class: 'small', text: 'Showing the 500 most recently changed open tasks.'}));
  if (S.moreDone && (S.taskFilter === 'done' || S.taskFilter === 'all')) more.append(el('button', {type: 'button', class: 'textbtn', onclick: olderDone, text: 'Show older done tasks'}));
}
async function olderDone() {
  try {
    const r = await api('GET', `/tasks?before=${encodeURIComponent(S.moreDone)}`);
    const have = new Set(S.tasks.map((t) => t.id));
    S.tasks.push(...r.tasks.filter((t) => t.status === 'done' && !have.has(t.id)));
    S.moreDone = r.more_done ? r.next_before : '';
    renderTasks();
  } catch (e) { flash(e.message); }
}
function recordLabel(r) {
  if (r.kind !== 'film') return r.name;
  const who = filmMakers(D.films.get(r.id));
  return who ? `${r.name} · ${who}` : r.name;
}
function sortValue(t, key) {
  if (key === 'record') return t.record ? fold(recordLabel(t.record)) : '\uffff';
  if (key === 'who') return fold(t.assigned_to?.name || '~');
  if (key === 'status') return Object.keys(STATUS()).indexOf(t.status);
  if (key === 'updated') return t.updated;
  return fold(t.title);
}
function renderTasks() {
  taskCounts();
  const f = S.taskFilter;
  let list = S.tasks.filter((t) => f === 'all' || (f === 'mine' ? t.mine : f === 'open' ? t.status !== 'done' : t.status === 'done'));
  const {key, dir} = S.sort;
  list = list.slice().sort((a, b) => { const x = sortValue(a, key), y = sortValue(b, key); return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'ascending' ? 1 : -1); });
  for (const th of document.querySelectorAll('#task-table th')) th.setAttribute('aria-sort', th.querySelector('button').dataset.sort === key ? dir : 'none');
  const ps = $('#task-sort'); if ([...ps.options].some((o) => o.value === `${key} ${dir}`)) ps.value = `${key} ${dir}`;
  const body = $('#task-table tbody');
  body.replaceChildren(...list.map(taskRow));
  $('#task-empty').hidden = list.length > 0;
}
function taskRow(t) {
  const owner = me.role === 'owner';
  const acts = el('div', {class: 'row-actions'});
  const main = (label, fn) => acts.append(el('button', {type: 'button', class: 'outline', onclick: fn, text: label}));
  const quiet = (label, fn) => acts.append(el('button', {type: 'button', class: 'textbtn', onclick: fn, text: label}));
  const canOpen = t.record && t.status !== 'done' && (t.mine || !t.assigned_to);
  if (!t.assigned_to && t.status !== 'done') main('Take it', () => patchTask(t, {action: 'take'}, 'The task is now in your name.'));
  else if (canOpen) main('Open the form', () => openFromTask(t));
  if (!t.assigned_to && canOpen) quiet('Open the form', () => openFromTask(t));
  if ((t.mine || (owner && t.assigned_to)) && ['in_hand', 'open'].includes(t.status)) quiet('Give it back', () => patchTask(t, {action: 'release'}, 'The task is open again.'));
  if (!t.record && t.status !== 'done' && (t.mine || owner)) quiet('Mark it done', () => patchTask(t, {action: 'done'}, 'Marked done.'));
  quiet('Add a note', () => noteForm(t, acts));
  if (owner && t.status !== 'done' && S.admins.length) {
    const sel = el('select', {class: 'give', 'aria-label': `Give "${t.title}" to`}, el('option', {value: '', text: 'Give to…'}), ...S.admins.map((a) => el('option', {value: a.email, text: a.name})));
    sel.addEventListener('change', () => sel.value && patchTask(t, {action: 'assign', to: sel.value}, 'Task given.'));
    acts.append(sel);
  }
  const label = t.record ? recordLabel(t.record) : '';
  const rec = t.record ? [/^DIR-/.test(t.record.id) ? el('a', {href: `../maker/${t.record.id}.html`, text: label}) : el('span', {text: label}),
    el('span', {class: 'kindword', text: t.record.kind === 'film' ? 'Film' : 'Filmmaker'})] : [el('span', {class: 'kindword', text: 'No record'})];
  const cell = (cls, label, ...kids) => el('td', {class: cls, 'data-label': label}, el('div', {class: 'cell'}, ...kids));
  return el('tr', {},
    cell('c-task', 'Task', el('span', {class: 'task-title', text: t.title}), t.note ? el('p', {class: 'note-line', text: `Note: ${t.note}`}) : null,
      t.reason ? el('p', {class: 'reason', text: t.reason}) : null, acts),
    cell('c-record', 'Record', ...rec),
    cell('c-who', 'Who', t.assigned_to ? t.assigned_to.name : 'Nobody yet'),
    cell('c-status', 'Status', el('span', {class: `status ${t.status}`, text: STATUS()[t.status] || t.status})),
    cell('c-updated', 'Updated', when(t.updated, t.updated_by?.name)));
}
async function patchTask(t, body, done) {
  try { await api('PATCH', `/tasks/${t.id}`, body); flash(done); await loadTasks(); } catch (e) { flash(e.message); }
}
function noteForm(t, where) {
  if (where.querySelector('form')) return;
  const ta = el('textarea', {rows: 2, maxlength: 1000, id: `note-${t.id}`});
  const f = el('form', {class: 'inline-form', style: 'border:0;margin:6px 0 0;padding:0'},
    el('div', {class: 'field'}, el('label', {for: ta.id, text: 'Note'}), ta), el('button', {type: 'submit', class: 'primary', text: 'Save the note'}));
  f.addEventListener('submit', (e) => { e.preventDefault(); patchTask(t, {action: 'note', note: ta.value}, 'Note saved.'); });
  where.append(f); ta.focus();
}
function renderWork() {
  const W = S.worklists || {counts: {}};
  const ul = $('#work-lists');
  ul.replaceChildren(...(schema.worklists || []).map((w) => {
    const n = (W.counts || {})[w.key] || 0;
    return el('li', {}, el('span', {text: w.label}), el('span', {class: 'n', text: `${n.toLocaleString('en')} of ${(W.totals?.[w.of] || 0).toLocaleString('en')} ${w.of === 'film' ? 'films' : 'filmmakers'}`}),
      el('button', {type: 'button', disabled: n ? null : true, 'aria-label': `Take 10: ${w.label}`, onclick: () => takeTen(w), text: 'Take 10'}));
  }));
  $('#work-built').textContent = W.built ? `Lists made from the atlas on ${W.built}.` : 'The lists appear after the first hourly run.';
}
async function takeTen(w) {
  try {
    const r = await api('POST', '/tasks/take', {list: w.key, count: 10});
    flash(r.tasks.length ? `${r.tasks.length} tasks are now in your name.` : 'Every record on this list is already in someone\'s hands.');
    S.taskFilter = 'mine'; syncFilter(); await loadTasks();
  } catch (e) { flash(e.message); }
}
function syncFilter() { for (const b of $('#task-filter').children) b.setAttribute('aria-pressed', String(b.dataset.view === S.taskFilter)); }
$('#task-filter').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.taskFilter = b.dataset.view; syncFilter(); renderTasks(); });
$('#task-sort').addEventListener('change', (e) => {
  const [key, dir] = e.target.value.split(' ');
  S.sort = {key, dir}; renderTasks();
});
$('#task-table thead').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const k = b.dataset.sort;
  S.sort = {key: k, dir: S.sort.key === k && S.sort.dir === 'ascending' ? 'descending' : 'ascending'};
  renderTasks(); b.focus();
});
$('#task-add').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('#task-title').value.trim();
  if (!title) { flash('Write what needs doing first.'); $('#task-title').focus(); return; }
  try {
    await api('POST', '/tasks', {title, assign_to: $('#task-assign').value || undefined});
    $('#task-title').value = ''; flash('Task added.'); await loadTasks();
  } catch (x) { flash(x.message); }
});
async function openFromTask(t) {
  const w = (schema.worklists || []).find((x) => x.key === t.gap);
  const kind = w ? w.kind : (t.record.kind === 'film' ? 'correct_film' : 'correct_filmmaker');
  const group = schema.menu.find((m) => (m.items || []).includes(kind));
  S.fromTask = t;
  show(group.key);
  chooseKind(kind);
  await selectTarget(t.record.id);
  const c = S.controls[w?.field];
  (c?.focusEl || $('#form-fields input, #form-fields select, #form-fields textarea'))?.focus();
}

// ------------------------------------------------------------------ Add, Correct, Lands, Take off
function openGroup(group) {
  $('#form-h').textContent = group.label;
  const wrap = $('#kind-choice');
  wrap.replaceChildren(...group.items.map((k) => el('button', {type: 'button', 'aria-pressed': 'false', 'data-kind': k, onclick: () => chooseKind(k), text: schema.kinds[k].label})));
  wrap.hidden = group.items.length < 2;
  chooseKind(group.items[0]);
}
function chooseKind(k) {
  S.kind = k; S.target = ''; S.present = {};
  for (const b of $('#kind-choice').children) b.setAttribute('aria-pressed', String(b.dataset.kind === k));
  const kind = schema.kinds[k];
  $('#kind-lede').textContent = kind.lede;
  $('#form-errors').hidden = true;
  const t = kind.target;
  $('#finder').hidden = !t;
  $('#entry-form').hidden = !!t;
  if (t) {
    $('#find-label').textContent = {filmmaker: 'Find the filmmaker', film: 'Find the film', any: 'Find the filmmaker or film', land: 'Find the land'}[t];
    $('#find-input').value = ''; $('#find-results').replaceChildren();
  } else buildForm();
}
$('#find-input').addEventListener('input', async () => {
  await loadIndex();
  const q = fold($('#find-input').value);
  const ul = $('#find-results');
  if (q.length < 2) { ul.replaceChildren(); return; }
  const t = schema.kinds[S.kind].target, out = [];
  if (t === 'filmmaker' || t === 'any') for (const m of D.makers.values()) if (fold(m.name).includes(q)) out.push([m.id, m.name, `Filmmaker${m.people ? ' · ' + m.people : ''} · ${m.films.length} film${m.films.length === 1 ? '' : 's'}`]);
  if (t === 'film' || t === 'any') for (const f of D.films.values()) if (fold(f.title).includes(q)) out.push([f.id, filmLine(f), `Film · ${filmMakers(f)}`]);
  if (t === 'land') for (const [id, name] of D.lands) if (fold(name).includes(q)) out.push([id, name, 'Land on the atlas']);
  ul.replaceChildren(...out.slice(0, 12).map(([id, a, b]) => el('li', {}, el('button', {type: 'button', onclick: () => selectTarget(id)}, a, el('span', {class: 'sub', text: b})))));
  if (!out.length) ul.replaceChildren(el('li', {class: 'small', text: 'Nothing on the atlas matches.'}));
});

async function selectTarget(id) {
  await loadIndex();
  S.target = id;
  const kind = schema.kinds[S.kind];
  $('#finder').hidden = true;
  let present = {};
  if (kind.correction && kind.target !== 'land') {
    $('#form-target').textContent = 'Reading what the atlas shows now…';
    $('#entry-form').hidden = false;
    try { present = await presentValues(S.kind, id); } catch { flash('The present values could not be read; blank boxes are left as they are.'); }
  } else if (kind.target === 'land') present = {name: recordName(id)};
  S.present = present;
  buildForm();
}

async function presentValues(k, id) {
  const F = await loadFull();
  if (/^DIR-/.test(id)) {
    const r = F.recs.get(id) || {}, m = D.makers.get(id);
    const src = (r.sources || []).filter((s) => s.url);
    const det = (s) => s && /^[ABCD]$/.test(s.authority || '') && s.type ? `${s.type} | ${s.authority} | ${s.checkedOn || today()}` : '';
    return {name: r.name || m?.name || '', aliases: (r.aliases || []).map((a) => typeof a === 'string' ? a : a.name).filter(Boolean).join('; '),
      nation: r.nation || '', community: r.community || '', affiliation_basis: r.affiliation || '',
      lands: (m?.lands || []).map(([lid, name]) => `${name.replace(/[[\]]/g, '')} [${lid}]`).join('; '),
      source_1_url: src[0]?.url || '', source_1_quote: src[0]?.evidence || '', source_1_detail: det(src[0]),
      source_2_url: src[1]?.url || '', source_2_quote: src[1]?.evidence || '', source_2_detail: det(src[1])};
  }
  const f = F.films.get(id) || {}, idx = D.films.get(id) || {}, media = F.media[id] || {}, w = (F.watch.get(id) || [])[0] || {};
  return {title: f.title || idx.title || '', year: String(f.year || idx.year || ''), form: f.weaveForm || idx.form || '',
    length: ({S: 'Short', F: 'Feature'})[f.weaveLength] || f.weaveLength || '', runtime_min: String(f.runtimeMinutes || idx.minutes || '') .replace(/^0$/, ''),
    themes: (f.themes || []).map((t) => t.term).join('; '), primary_theme: f.primaryTheme || '', theme_source: f.themeSource || '',
    languages: (f.languageLabels || idx.langs || []).join('; '), language_source: f.languageSource || '',
    watch_1_label: w.label || '', watch_1_url: w.url || '', watch_1_note: w.note || '',
    image_url: media.image || idx.img || '', image_page: media.sourceURL || '', image_credit: media.publisher || '', image_kind: media.kind || ''};
}
async function creditPresent(fid, mid) {
  const F = await loadFull();
  const f = F.films.get(`${mid}|${fid}`) || {};
  return {credit: f.credit || '', credit_note: f.creditNote || '', film_source: f.sourceURL || '', co_directed_with: ''};
}

function buildForm() {
  const k = S.kind, kind = schema.kinds[k];
  $('#entry-form').hidden = false;
  $('#form-errors').hidden = true;
  const t = S.target;
  $('#form-target').hidden = !t && !S.fromTask;
  if (t) {
    const m = D.makers.get(t), f = D.films.get(t);
    $('#form-target').textContent = m ? `Filmmaker: ${makerLine(m)}` : f ? `Film: ${filmLine(f)} · ${filmMakers(f)}` : `Land: ${recordName(t)}`;
  }
  S.controls = {};
  const box = $('#form-fields');
  box.replaceChildren();
  const groups = new Map();
  for (const fd of kind.fields) {
    if (!groups.has(fd.group)) {
      const fs = el('fieldset', {class: 'group'}, el('legend', {text: fd.group}));
      groups.set(fd.group, fs); box.append(fs);
    }
    groups.get(fd.group).append(control(fd, S.present[fd.name] ?? ''));
  }
  if (kind.target === null && (k === 'add_filmmaker' || k === 'lead')) watchDuplicates();
  if (k === 'add_film') showFilmsOf(t);
  $('#f-note').value = '';
  updateHold();
  box.addEventListener('input', updateHold);
  box.addEventListener('change', updateHold);
}

function control(fd, value) {
  const id = `f-${fd.name}`, helpId = `${id}-help`;
  const help = fd.help ? el('p', {class: 'help', id: helpId, text: fd.help}) : null;
  const req = fd.required ? el('span', {class: 'small', text: ' (needed)'}) : null;
  const wrap = el('div', {class: 'field', 'data-field': fd.name});
  const set = (get, focusEl) => { S.controls[fd.name] = {get, focusEl, field: fd, wrap}; };
  const list = fd.list ? schema.lists[fd.list] : null;
  const label = () => el('label', {for: id}, fd.label, req);
  const desc = help ? helpId : null;
  switch (fd.type) {
    case 'textarea': {
      const ta = el('textarea', {id, rows: 3, 'aria-describedby': desc}); ta.value = value;
      wrap.append(label(), ta, help); set(() => ta.value.trim(), ta); break;
    }
    case 'select': {
      const s = el('select', {id, 'aria-describedby': desc}, el('option', {value: '', text: 'Choose…'}), ...list.map((v) => el('option', {value: v, text: v})));
      if (value && !list.includes(value)) s.append(el('option', {value, text: `${value} (as it is now)`}));
      s.value = value; wrap.append(label(), s, help); set(() => s.value, s); break;
    }
    case 'yes': {
      const c = el('input', {id, type: 'checkbox', 'aria-describedby': desc}); c.checked = value === 'yes';
      wrap.append(el('label', {for: id}, c, ' ', fd.label), help); set(() => (c.checked ? 'yes' : ''), c); break;
    }
    case 'multi': {
      const picked = splitList(value);
      const names = fd.list === 'country_code' ? schema.lists.country_name : {};
      const checks = el('div', {class: 'checks'});
      for (const v of list) {
        const c = el('input', {type: 'checkbox', value: v, id: `${id}-${list.indexOf(v)}`}); c.checked = picked.includes(v);
        c.addEventListener('change', () => { const i = picked.indexOf(v); if (c.checked && i < 0) picked.push(v); if (!c.checked && i >= 0) picked.splice(i, 1); });
        checks.append(el('label', {for: c.id}, c, names[v] ? `${names[v]} (${v})` : v));
      }
      for (const v of picked) if (!list.includes(v)) picked.splice(picked.indexOf(v), 1);
      const fs = el('fieldset', {'aria-describedby': desc}, el('legend', {}, fd.label, req));
      if (list.length > 12) {
        const filt = el('input', {type: 'search', class: 'check-filter', 'aria-label': `Filter: ${fd.label}`, placeholder: 'Type to narrow the list'});
        filt.addEventListener('input', () => { const q = fold(filt.value); for (const l of checks.children) l.hidden = q && !fold(l.textContent).includes(q); });
        fs.append(filt);
      }
      fs.append(checks); wrap.append(fs, help);
      set(() => picked.join('; '), checks.querySelector('input')); break;
    }
    case 'lands': case 'filmmaker_ids': {
      const items = splitList(value);
      const chips = el('ul', {class: 'chips', 'aria-label': `${fd.label}: chosen`});
      const inp = el('input', {id, type: 'text', list: `${id}-list`, autocomplete: 'off', 'aria-describedby': desc});
      const dl = el('datalist', {id: `${id}-list`});
      if (fd.type === 'lands') loadIndex().then(() => dl.replaceChildren(...D.lands.map(([lid, n]) => el('option', {value: `${n.replace(/[[\]]/g, '')} [${lid}]`}))));
      else loadIndex().then(() => dl.replaceChildren(...[...D.makers.values()].map((m) => el('option', {value: `${m.name} [${m.id}]`}))));
      const draw = () => chips.replaceChildren(...items.map((x, i) => el('li', {}, fd.type === 'filmmaker_ids' ? `${recordName(x)} (${x})` : x,
        el('button', {type: 'button', 'aria-label': `Remove ${x}`, onclick: () => { items.splice(i, 1); draw(); updateHold(); }, text: '×'}))));
      const add = () => {
        let v = inp.value.trim(); if (!v) return;
        if (fd.type === 'filmmaker_ids') { const m = /\[(DIR-\d{4,})\]\s*$/.exec(v) || /^(DIR-\d{4,})$/.exec(v); if (!m) { flash('Choose a filmmaker from the list.'); return; } v = m[1]; }
        if (!items.includes(v)) items.push(v); inp.value = ''; draw(); updateHold();
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      wrap.append(label(), chips, el('div', {class: 'chip-add'}, inp, el('button', {type: 'button', onclick: add, text: 'Add'})), dl, help);
      draw(); set(() => items.join('; '), inp); break;
    }
    case 'detail': {
      const [kindWord, auth, date] = String(value || '').split('|').map((x) => x.trim());
      const a = el('input', {id, type: 'text', 'aria-describedby': desc}); a.value = kindWord || '';
      const b = el('select', {id: `${id}-a`, 'aria-label': `${fd.label}: how close the page is to them`}, el('option', {value: '', text: 'A–D'}),
        ...[['A', 'A · their own words'], ['B', 'B · festival or institution'], ['C', 'C · press'], ['D', 'D · database']].map(([v, t]) => el('option', {value: v, text: t})));
      b.value = auth || '';
      const c = el('input', {id: `${id}-d`, type: 'date', 'aria-label': `${fd.label}: date checked`}); c.value = date || today();
      wrap.append(label(), el('div', {class: 'detail-row'}, a, b, c), help);
      set(() => (a.value.trim() || b.value ? `${a.value.trim()} | ${b.value} | ${c.value}` : ''), a); break;
    }
    case 'filmmaker_id': {
      const f = D.films.get(S.target);
      const s = el('select', {id, 'aria-describedby': desc});
      if (S.kind === 'remove') s.append(el('option', {value: '', text: 'Every credit on this film'}));
      else s.append(el('option', {value: '', text: 'Choose…'}));
      for (const mid of f?.makers || []) s.append(el('option', {value: mid, text: D.makers.get(mid)?.name || mid}));
      if (S.kind === 'correct_credit') s.addEventListener('change', async () => {
        if (!s.value) return;
        const p = await creditPresent(S.target, s.value);
        Object.assign(S.present, p, {credit_of: ''});
        for (const [n, v] of Object.entries(p)) { const c = S.controls[n]; if (c?.focusEl && 'value' in c.focusEl) { if (c.focusEl.tagName === 'SELECT' && v && ![...c.focusEl.options].some((o) => o.value === v)) c.focusEl.append(el('option', {value: v, text: `${v} (as it is now)`})); c.focusEl.value = v; } }
      });
      if (f?.makers?.length === 1 && S.kind !== 'remove') { s.value = f.makers[0]; setTimeout(() => s.dispatchEvent(new Event('change')), 0); }
      wrap.append(label(), s, help); set(() => s.value, s); break;
    }
    default: {
      const type = fd.type === 'url' ? 'url' : 'text';
      const i = el('input', {id, type, 'aria-describedby': desc, autocomplete: 'off', inputmode: ({year: 'numeric', minutes: 'numeric', coordinate: 'decimal'})[fd.type] || null,
        list: fd.suggest ? `${id}-list` : null});
      i.value = value;
      wrap.append(label(), i, help);
      if (fd.suggest) wrap.append(el('datalist', {id: `${id}-list`}, ...(schema.lists[fd.suggest] || []).map((v) => el('option', {value: v}))));
      set(() => i.value.trim(), i);
    }
  }
  return wrap;
}

function collect() {
  const kind = schema.kinds[S.kind], fields = {};
  for (const [name, c] of Object.entries(S.controls)) {
    const v = c.get();
    if (kind.correction) {
      const was = splitList(S.present[name] ?? '').join('; '), now = splitList(v).join('; ');
      const same = c.field.type === 'textarea' || c.field.type === 'text' || c.field.type === 'url' ? String(S.present[name] ?? '').trim() === v : was === now;
      if (same) continue;
      if (v === '') { if (String(S.present[name] ?? '').trim()) fields[name] = schema.clear; continue; }
    }
    if (v !== '') fields[name] = v;
  }
  return {kind: S.kind, target: S.target, fields, note: $('#f-note').value.trim()};
}
function updateHold() {
  const reasons = holdReasons(schema, collect());
  const n = $('#hold-notice');
  n.hidden = !reasons.length;
  n.textContent = reasons.length ? `This entry will be held for John, because ${reasons.join(' and ')}. It is kept in the Queue, off the beta, until he decides.` : '';
}
function watchDuplicates() {
  const c = S.controls.name; if (!c) return;
  const note = el('p', {class: 'dup', 'aria-live': 'polite', hidden: true});
  c.wrap.append(note);
  c.focusEl.addEventListener('input', async () => {
    await loadIndex();
    const q = fold(c.focusEl.value);
    const hit = q.length > 3 ? [...D.makers.values()].filter((m) => fold(m.name) === q || (q.length > 5 && fold(m.name).includes(q))).slice(0, 3) : [];
    note.hidden = !hit.length;
    note.textContent = hit.length ? `Already on the atlas: ${hit.map(makerLine).join('; ')}. Add the film to them instead, under Add a film to a filmmaker.` : '';
  });
}
function showFilmsOf(mid) {
  const m = D.makers.get(mid); if (!m) return;
  const films = m.films.map((f) => D.films.get(f)).filter(Boolean);
  const c = S.controls.title;
  const note = el('p', {class: 'small', text: films.length ? `On the atlas now: ${films.map(filmLine).join('; ')}.` : 'No films on the atlas yet.'});
  const dup = el('p', {class: 'dup', hidden: true, 'aria-live': 'polite'});
  c.wrap.append(note, dup);
  c.focusEl.addEventListener('input', () => {
    const hit = films.find((f) => fold(f.title) === fold(c.focusEl.value));
    dup.hidden = !hit; dup.textContent = hit ? `${m.name} already has ${filmLine(hit)} on the atlas.` : '';
  });
}

$('#entry-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = collect();
  const v = validateEntry(schema, body, me.role);
  const box = $('#form-errors');
  for (const c of Object.values(S.controls)) c.wrap.classList.remove('has-error');
  if (!v.ok) {
    box.hidden = false;
    box.replaceChildren(el('p', {text: 'Please fix these before sending:'}), el('ul', {}, ...v.errors.map((x) => el('li', {text: x}))));
    for (const c of Object.values(S.controls)) if (v.errors.some((x) => x.startsWith(c.field.label))) c.wrap.classList.add('has-error');
    box.focus?.(); box.setAttribute('tabindex', '-1'); box.focus();
    return;
  }
  $('#send').disabled = true;
  try {
    await api('POST', '/submissions', body);
    flash(`Sent: ${schema.kinds[S.kind].label.toLowerCase()}${S.target ? `, ${recordName(S.target)}` : ''}. It is written to the Queue within the hour; follow it under Entries.`);
    const wasTask = S.fromTask; S.fromTask = null;
    if (wasTask) show('tasks'); else chooseKind(S.kind);
    window.scrollTo(0, 0);
  } catch (x) {
    box.hidden = false; box.replaceChildren(el('p', {text: x.message}));
  } finally { $('#send').disabled = false; }
});
$('#cancel').addEventListener('click', () => { S.fromTask = null; chooseKind(S.kind); });

// ------------------------------------------------------------------ Entries
const ENTRY_STATUS = {pending: 'Waiting', applied: 'Written to the Queue', held: 'Held for John', refused: 'Not written'};
async function loadEntries() {
  $('#entries-filter').hidden = me.role !== 'owner';
  try {
    await loadIndex();
    const r = await api('GET', `/submissions${S.entriesAll ? '?all=1' : ''}`);
    $('#entries-table tbody').replaceChildren(...r.submissions.map((s) => el('tr', {},
      el('td', {'data-label': 'Entry'}, schema.kinds[s.kind]?.label || s.kind, s.note ? el('p', {class: 'note-line', text: s.note}) : null),
      el('td', {'data-label': 'Record'}, s.target ? recordName(s.target) : (s.fields?.name || s.fields?.title || '')),
      el('td', {'data-label': 'Who'}, s.entered_by?.name || ''),
      el('td', {'data-label': 'Status'}, el('span', {class: `status ${s.status === 'applied' ? 'done' : s.status}`, text: ENTRY_STATUS[s.status] || s.status}),
        s.message ? el('p', {class: s.status === 'refused' ? 'reason' : 'note-line', text: s.message}) : null),
      el('td', {'data-label': 'Sent'}, when(s.entered_at)))));
    if (!r.submissions.length) $('#entries-table tbody').replaceChildren(el('tr', {}, el('td', {colspan: 5, text: 'Nothing sent yet.'})));
  } catch (e) { flash(e.message); }
}
$('#entries-filter').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  S.entriesAll = b.dataset.all === '1';
  for (const x of $('#entries-filter').children) x.setAttribute('aria-pressed', String(x === b));
  loadEntries();
});

// ------------------------------------------------------------------ Administrators
async function loadAdmins() {
  try {
    const r = await api('GET', '/admins');
    S.admins = r.admins;
    $('#admins-table tbody').replaceChildren(...r.admins.map(adminRow));
    $('#admins-always').textContent = 'The atlas owner set in the Worker is always an owner, whether listed or not.';
  } catch (e) { flash(e.message); }
}
function adminRow(a = {name: '', email: '', role: 'editor'}) {
  const n = Math.random().toString(36).slice(2, 8);
  const name = el('input', {type: 'text', 'aria-label': 'Name', value: a.name, 'data-k': 'name', id: `an-${n}`});
  const email = el('input', {type: 'text', inputmode: 'email', 'aria-label': 'Google address', value: a.email, 'data-k': 'email'});
  const role = el('select', {'aria-label': 'Role', 'data-k': 'role'}, el('option', {value: 'editor', text: 'Editor'}), el('option', {value: 'owner', text: 'Owner'}));
  role.value = a.role;
  const tr = el('tr', {}, el('td', {'data-label': 'Name'}, name), el('td', {'data-label': 'Address'}, email), el('td', {'data-label': 'Role'}, role),
    el('td', {'data-label': ''}, el('button', {type: 'button', class: 'row-actions', onclick: () => tr.remove(), text: 'Remove'})));
  return tr;
}
$('#admin-add').addEventListener('click', () => { const r = adminRow(); $('#admins-table tbody').append(r); r.querySelector('input').focus(); });
$('#admins-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const admins = [...$('#admins-table tbody').children].map((tr) => Object.fromEntries([...tr.querySelectorAll('[data-k]')].map((x) => [x.dataset.k, x.value.trim()]))).filter((a) => a.email || a.name);
  try { await api('PUT', '/admins', {admins}); flash('The list is saved.'); loadAdmins(); } catch (x) { flash(x.message); }
});

// ------------------------------------------------------------------ Push the beta to the main site
async function loadPush() {
  $('#push-sentence').textContent = schema.push.sentence;
  $('#push-confirm').hidden = true;
  try {
    const {last} = await api('GET', '/push');
    const word = {pending: 'waiting to be sent', applied: 'sent', refused: 'not sent'};
    $('#push-last').textContent = last ? `Last asked for on ${new Date(last.requested_at).toLocaleString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit'})} by ${last.requested_by.name}: ${word[last.status] || last.status}.${last.message ? ' ' + last.message : ''}` : 'Not asked for yet.';
    $('#push-ask').disabled = last?.status === 'pending';
  } catch (e) { flash(e.message); }
}
$('#push-ask').addEventListener('click', () => { $('#push-confirm').hidden = false; $('#push-yes').focus(); });
$('#push-no').addEventListener('click', () => { $('#push-confirm').hidden = true; $('#push-ask').focus(); });
$('#push-yes').addEventListener('click', async () => {
  try { await api('POST', '/push'); flash('Asked for. It is sent after the next hourly run, once the beta has every entry.'); } catch (e) { flash(e.message); }
  loadPush();
});

start();
