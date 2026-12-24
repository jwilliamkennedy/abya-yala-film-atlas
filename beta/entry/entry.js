// The entry area. No framework, no build step. Talks to the entry area's Worker with the Google ID token.
// Everything about the atlas's data comes from the CSV files, through the Worker: a record's row, the words of every
// list, the work lists. schema.json says only how the forms are drawn. A record's sheet is its CSV row with what has
// been saved in the entry area since laid on top, so a saved change shows at once and stays shown.
// The public index (../data/index-data.js) is used only to find a record by name and to label task rows.
import { validateEntry, holdReasons, splitList } from './validate.js?v=6';

const cfg = window.ATLAS_ENTRY || {};
const practice = new URLSearchParams(location.search).get('practice') === '1';
const $ = (s, root = document) => root.querySelector(s);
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
// children for append / replaceChildren, without the nulls (which the DOM would print as the word "null")
const kids = (...k) => k.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false);
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const today = () => new Date().toISOString().slice(0, 10);
// "Today", "Yesterday", then "17 Dec" (with the year when it is not this year), in the reader's own time zone
function whenWords(iso, clock) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(d)) / 864e5);
  const words = days === 0 ? 'Today' : days === 1 ? 'Yesterday'
    : d.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? {year: 'numeric'} : {})});
  return clock ? `${words}, ${d.toLocaleTimeString('en-GB', {hour: 'numeric', minute: '2-digit'})}` : words;
}
function when(iso, who) {
  const d = new Date(iso);
  if (isNaN(d)) return el('span', {text: ''});
  const full = d.toLocaleString('en-GB', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit'});
  const t = el('time', {datetime: iso, title: `${full}${who ? `, by ${who}` : ''}`}, whenWords(iso));
  return el('span', {}, t, el('span', {class: 'sr', text: ` (${full}${who ? `, by ${who}` : ''})`}));
}

let schema, FORM_LISTS = null, token = null, me = null;
const S = {view: 'tasks', tasks: [], counts: null, taskFilter: 'all', sort: {key: 'updated', dir: 'descending'}, worklists: null,
  admins: [], writes: 'hourly', open: new Set(), closed: new Set(), entriesAll: false,
  rec: null, section: '', gap: '', focusField: '', fromTask: null,  // the record sheet (gap: the task's work list, when opened from a task)
  kind: null, target: '', present: {}, saved: {}, controls: {}};    // the form on screen

// ------------------------------------------------------------------ what is kept between reloads (this tab only)
const KEEP = 'atlas-entry';
const kept = () => { try { return JSON.parse(sessionStorage.getItem(KEEP) || 'null') || {}; } catch { return {}; } };
const keep = (o) => { try { sessionStorage.setItem(KEEP, JSON.stringify({...kept(), ...o})); } catch { /* private mode */ } };
const forget = () => { try { sessionStorage.removeItem(KEEP); } catch { /* nothing kept */ } };
function tokenExpiry(t) {
  try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { return 0; }
}

// ------------------------------------------------------------------ start
const schemaReady = fetch('schema.json?v=6').then((r) => r.json()).then((s) => (schema = s));

async function start() {
  if (practice) {
    $('#practice').hidden = false;
    await schemaReady;
    const task = schema.worklists.find(w => w.key === 'film_no_length');
    S.gap = task.key;
    drawForm($('#practice-form'), task.kind, 'FILM-0000', task.show);
    return;
  }
  if (!cfg.clientId || !cfg.api) { $('#not-connected').hidden = false; return; }
  const k = kept();
  // Restore only the credential. Ask for the current role before drawing any records or tasks.
  forget();
  if (k.token && tokenExpiry(k.token) - Date.now() > 60 * 1000) onCredential({credential: k.token});
  else $('#signin').hidden = false;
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
  $('#gsi-button').replaceChildren();
  google.accounts.id.renderButton($('#gsi-button'), {type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width: 260});
}

async function onCredential(resp) {
  if (refreshing) {
    const r = refreshing; refreshing = null;
    try {
      const res = await fetch(cfg.api.replace(/\/$/, '') + '/me', {headers: {Authorization: `Bearer ${resp.credential}`}});
      const who = res.ok && await res.json();
      if (!me || who.email !== me.email || who.role !== me.role) { r.resolve(null); return; }
      token = resp.credential; keep({token}); r.resolve(token);
    } catch { r.resolve(null); }
    return;
  }
  if (S.expired && me) {                     // signed in again after the session ran out: nothing on the page is rebuilt
    token = resp.credential;
    try { const who = await api('GET', '/me'); if (who.email !== me.email || who.role !== me.role) { forget(); location.reload(); return; } } catch (e) { $('#signin-msg').textContent = e.message; return; }
    keep({token});
    S.expired = false; $('#signin').hidden = true; $('#app').hidden = false;
    flash('Signed in again. Nothing you typed was lost; save it again if it did not go.');
    return;
  }
  token = resp.credential;
  $('#signin-msg').textContent = 'Signing in…';
  let st;
  try {
    [st] = await Promise.all([api('GET', '/start'), schemaReady]);
  } catch (e) {
    token = null;
    $('#signin').hidden = false;
    $('#signin-msg').textContent = e.status === 403 ? 'This Google account is not on the list of administrators. Ask an owner of the Atlas to add it.' : e.message;
    return;
  }
  me = st.me;
  keep({token});
  enter(st);
}

async function enter(fresh) {
  await schemaReady;
  $('#signin').hidden = true;
  $('#app').hidden = false;
  $('#who').replaceChildren('Signed in as ', el('b', {text: me.name}), ` · ${me.role === 'owner' ? 'Owner' : 'Editor'} · `,
    el('button', {type: 'button', class: 'linkish', onclick: signOut, text: 'Sign out'}));
  $('.phone-where').replaceChildren(`${me.name} · `, el('button', {type: 'button', class: 'linkish', onclick: signOut, text: 'Sign out'}));
  buildMenu();
  if (me.role !== 'owner') { S.taskFilter = 'mine'; syncFilter(); }      // a student opens on their own work
  takeStart(fresh);
  route();
  whenIdle(loadIndex);
}
function takeStart(st) {
  if (st.me) { me = st.me; buildMenu(); }
  S.version = st.entry_version || 0;
  S.tasks = st.tasks; S.counts = st.counts; S.moreDone = st.more_done ? st.next_before : ''; S.moreLive = st.more_live;
  S.worklists = st.worklists || S.worklists; S.writes = st.writes || 'hourly'; S.csvBuilt = st.records?.built || '';
  // the words of every list come from the CSV files, with the records; schema.json keeps only the form's own three
  FORM_LISTS = FORM_LISTS || schema.lists;
  S.haveLists = !!st.lists;
  schema.lists = {...FORM_LISTS, ...(st.lists || {})};
  if (st.admins) S.admins = st.admins;
  S.tasksAt = Date.now();
}
const whenIdle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, {timeout: 1500}) : setTimeout(fn, 200));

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
  $('#app').hidden = true;
  $('#signin').hidden = false;
  $('#signin-msg').textContent = 'Your sign-in ran out. Sign in again to carry on; what you typed is kept.';
}
function signOut(message) {
  if (typeof message !== 'string' && !leaveForm()) return;
  S.dirty = false;
  token = null; me = null; forget();
  S.admins = []; S.entriesAll = false; S.rec = null; S.fromTask = null; S.controls = {}; S.tasks = []; S.expired = false;
  for (const sel of ['#record', '#entries-table tbody', '#admins-table tbody', '#add-form', '#task-table tbody', '#flash', '#task-assign']) $(sel).replaceChildren();
  $('#task-title').value = ''; $('#push-last').textContent = '';
  try { google.accounts.id.disableAutoSelect(); } catch { /* not loaded */ }
  $('#app').hidden = true;
  $('.phone-where').textContent = 'Entry area';
  $('#signin').hidden = false;
  if (typeof message !== 'string') { location.reload(); return; }
  $('#signin-msg').textContent = typeof message === 'string' ? message : '';
}

async function api(method, path, body, retried) {
  if (practice) throw new Error('Practice entries stay in this browser.');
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

function flash(text, more) {
  S.flashAt = Date.now();
  const f = $('#flash'); f.replaceChildren();
  requestAnimationFrame(() => { f.replaceChildren(text, ...(more ? [' ', more] : [])); });
}

// ------------------------------------------------------------------ the public index: names, for finding a record
const D = {ready: null, makers: new Map(), films: new Map(), lands: []};
function loadScript(src) {
  return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.append(s); });
}
function loadIndex() {
  D.ready = D.ready || loadScript('../data/index-data.js').then(() => {
    const I = window.ATLAS_INDEX;
    D.lands = I.lands;
    I.makers.forEach(([id, name, people, lands]) => D.makers.set(id, {id, name, people, lands: lands.map((i) => I.lands[i]), films: []}));
    const ids = I.makers.map((m) => m[0]);
    for (const [title, who, year, , , , , , fid] of I.films) {
      const f = {id: fid, title, year, makers: who.map((i) => ids[i])};
      D.films.set(fid, f);
      for (const m of f.makers) D.makers.get(m)?.films.push(fid);
    }
    if (S.view === 'tasks' && me) drawTasks();       // film rows gain their filmmaker's name
  });
  return D.ready;
}
const makerLine = (m) => m ? `${m.name}${m.people ? ` · ${m.people}` : ''}` : '';
const filmLine = (f) => f ? `${f.title}${f.year ? ` (${f.year})` : ''}` : '';
const filmMakers = (f) => (f?.makers || []).map((i) => D.makers.get(i)?.name).filter(Boolean).join(', ');
const kindOfId = (id) => (/^DIR-/.test(id) ? 'filmmaker' : /^FILM-/.test(id) ? 'film' : 'land');
function recordName(id) {
  if (S.rec?.id === id) return S.rec.title;
  if (/^DIR-/.test(id)) return D.makers.get(id)?.name || id;
  if (/^FILM-/.test(id)) return D.films.get(id)?.title || id;
  return (D.lands.find((l) => l[0] === id) || [id, id])[1];
}

// ------------------------------------------------------------------ menu, views and the address
function buildMenu() {
  const nav = $('#menu');
  nav.replaceChildren();
  for (const item of schema.menu) {
    if ((item.owners_only && me.role !== 'owner') || (item.key === 'push' && !me.can_push)) continue;
    nav.append(el('button', {type: 'button', 'data-key': item.key, class: item.key === 'push' ? 'push-item' : '', onclick: () => go(item.key), text: item.label}));
  }
}
// The address after # says where you are (#records/FILM-0256/correct_media), so a reload or the Back button keeps it.
function go(hash) { if (location.hash.slice(1) === hash) route(); else location.hash = hash; }
function leaveForm() {
  return !S.dirty || window.confirm('Leave this form and discard your unsaved changes?');
}
window.addEventListener('beforeunload', (event) => {
  if (S.dirty) { event.preventDefault(); event.returnValue = true; }
});
function route() {
  if (!me || !schema || S.expired) return;
  if (!leaveForm()) { history.replaceState(null, '', S.place || location.pathname + location.search); return; }
  S.dirty = false;
  const [view = 'tasks', a, b, c] = decodeURIComponent(location.hash.slice(1)).split('/');
  const item = schema.menu.find((m) => m.key === view && (!m.owners_only || me.role === 'owner') && (m.key !== 'push' || me.can_push));
  const key = item ? item.key : 'tasks';
  S.view = key;
  for (const btn of $('#menu').children) {
    if (btn.dataset.key === key) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
  }
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== `view-${key}`;
  // one form on the page at a time: a sheet left open in a hidden view would share its boxes' ids with the next form
  if (key !== 'records') { $('#record').replaceChildren(); S.rec = null; }
  if (key !== 'add') $('#add-form').replaceChildren();
  const place = location.hash;
  if (S.place !== undefined && S.place !== place) {
    window.scrollTo(0, 0);
    if (Date.now() - (S.flashAt || 0) > 1500) $('#flash').replaceChildren();      // a message belongs to the place it was given in
  }
  S.place = place;
  if (key === 'tasks') { drawTasks(); refreshTasks(); }
  else if (key === 'records') { if (a) openRecord(a, b, c); else showFinder(); }
  else if (key === 'add') openAdd(a);
  else ({entries: loadEntries, admins: loadAdmins, push: loadPush})[key]?.();
}
window.addEventListener('hashchange', route);

// ------------------------------------------------------------------ Tasks
const STATUS = () => schema.task_statuses;
async function refreshTasks() {
  if (S.tasksAt && Date.now() - S.tasksAt < 4000) return;
  S.tasksAt = Date.now();
  try { const t = await api('GET', '/tasks'); S.tasks = t.tasks; S.counts = t.counts; S.moreDone = t.more_done ? t.next_before : ''; S.moreLive = t.more_live; if (S.view === 'tasks') drawTasks(); }
  catch (e) { if (!S.expired) flash(e.message); }
}
async function reloadTasks() { S.tasksAt = 0; await refreshTasks(); }
function drawTasks() { if (!S.counts) return; renderTasks(); renderWork(); renderAssign(); }
function renderAssign() {
  $('#task-assign-wrap').hidden = me.role !== 'owner';
  $('#task-assign').replaceChildren(el('option', {value: '', text: 'Nobody yet'}), ...S.admins.map((a) => el('option', {value: a.email, text: a.name})));
}
function nextAssignment(tasks, current) {
  const i = current ? tasks.findIndex(t => t.id === current.id) : -1;
  const ordered = i < 0 ? tasks : [...tasks.slice(i + 1), ...tasks.slice(0, i)];
  const ready = ordered.filter(t => t.mine && t.record && t.status === 'in_hand');
  return (current && ready.find(t => t.gap === current.gap)) || ready[0];
}
function myNext() {
  const box = $('#my-next');
  box.replaceChildren();
  box.hidden = me.role === 'owner' || S.taskFilter !== 'mine';
  if (box.hidden) return;
  const next = nextAssignment(S.tasks);
  const starter = schema.worklists.find(w => w.key === 'film_no_length' && S.worklists?.counts?.[w.key]);
  const button = (label, fn) => el('button', {type:'button', class:'primary', text:label, onclick:fn});
  if (next) {
    box.append(el('h3', {text:recordLabel(next.record)}), el('p', {text:next.title}),
      button('Continue this task', () => openFromTask(next)));
  } else if (starter) {
    box.append(el('h3', {text:'Add a film’s running time'}),
      el('p', {text:'Take one real film. Look up its running time and cite the page that gives it.'}),
      button('Take one film', () => takeWork(starter, 1)));
  } else { box.hidden = true; return; }
  box.append(el('button', {type:'button', class:'textbtn', text:'Choose another list',
    onclick:() => $('#work-lists button:not(:disabled)')?.focus()}));
}
function taskCounts() {
  if (S.taskFilter === 'mine') {
    const mine = S.tasks.filter(t => t.mine);
    const count = status => mine.filter(t => t.status === status).length;
    $('#task-counts').textContent = [count('in_hand') + ' in hand', count('sent') + ' submitted', count('held') + ' in review'].join(' · ');
  } else {
    const c = S.counts || {};
    $('#task-counts').replaceChildren(el('b', {text: c.open || 0}), ' open', el('span', {class: 'dot', text: '·'}), el('b', {text: c.in_hand || 0}), ' in hand',
      el('span', {class: 'dot', text: '·'}), el('b', {text: c.done_this_week || 0}), ' done this week');
  }
  const more = $('#task-more');
  more.replaceChildren();
  if (S.moreLive) more.append(el('p', {class:'small', text:'The team list shows the 500 most recent active tasks.'}));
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
  if (key === 'record') return fold(t.record ? recordLabel(t.record) : t.title);
  if (key === 'who') return fold(t.assigned_to?.name || '~');
  if (key === 'status') return Object.keys(STATUS()).indexOf(t.status);
  if (key === 'updated') return t.updated;
  return fold(t.record ? t.title : '');
}
function renderTasks() {
  myNext();
  taskCounts();
  const f = S.taskFilter;
  let list = S.tasks.filter((t) => f === 'all' || (f === 'mine' ? t.mine && t.status !== 'done' : f === 'open' ? t.status === 'open' : t.status === 'done'));
  const {key, dir} = S.sort;
  list = list.slice().sort((a, b) => { const x = sortValue(a, key), y = sortValue(b, key); return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'ascending' ? 1 : -1); });
  for (const th of document.querySelectorAll('#task-table th')) { const b = th.querySelector('button'); if (b) th.setAttribute('aria-sort', b.dataset.sort === key ? dir : 'none'); }
  const ps = $('#task-sort'); if ([...ps.options].some((o) => o.value === `${key} ${dir}`)) ps.value = `${key} ${dir}`;
  $('#task-table tbody').replaceChildren(...list.flatMap(taskRows));
  $('#task-empty').hidden = list.length > 0 || !$('#my-next').hidden;
  $('#task-empty').textContent = f === 'mine' ? 'Nothing in your name yet. To start, press “Take 1” on one of the lists under Find work.' : 'No tasks here yet.';
}
// One line per task. The one thing most people do next sits in the row (open its form, or take it); the rest is in a
// slim line under the row, opened with the row's "More" button, and open already when the task carries a reason.
function taskRows(t) {
  const owner = me.role === 'owner';
  const live = t.status !== 'done';
  const canOpen = t.record && ['in_hand','open'].includes(t.status) && (t.mine || owner);
  const reason = owner || t.mine ? t.reason : '';
  const isOpen = S.open.has(t.id) || (!!reason && live && !S.closed.has(t.id));
  // what tells one row from the next comes first and is the way in: the record (for a task with none, its own words)
  const label = t.record ? recordLabel(t.record) : t.title;
  const title = canOpen ? el('button', {type: 'button', class: 'task-title linkish', title: 'Open this task', onclick: () => openFromTask(t), text: label}) : el('span', {class: 'task-title', text: label});
  const rec = el('span', {class: 'rec', text: t.record ? t.title : ''});
  const who = t.assigned_to ? el('span', {text: t.assigned_to.name})
    : live ? el('button', {type: 'button', class: 'linkish take', onclick: () => patchTask(t, {action: 'take'}, 'The task is now in your name.'), text: 'Take it'}) : el('span', {class: 'none', text: 'Nobody'});
  const more = el('button', {type: 'button', class: 'more-btn', 'aria-expanded': String(isOpen), 'aria-controls': isOpen ? `more-${t.id}` : null, 'data-more': t.id, 'aria-label': `More about “${t.title}”`,
    onclick: () => { if (isOpen) { S.open.delete(t.id); S.closed.add(t.id); } else { S.open.add(t.id); S.closed.delete(t.id); } renderTasks(); $(`[data-more="${t.id}"]`)?.focus(); }}, el('span', {'aria-hidden': 'true', text: '⋯'}));
  const cell = (cls, lab, ...kids) => el('td', {class: cls, 'data-label': lab}, ...kids);
  const row = el('tr', {class: `task${isOpen ? ' is-open' : ''}`},
    cell('c-task', 'Record', title),
    cell('c-record', 'To do', rec),
    cell('c-who', 'Who', who),
    cell('c-status', 'Status', el('span', {class: `status ${t.status}`, text: STATUS()[t.status] || t.status})),
    cell('c-updated', 'Updated', when(t.updated, t.updated_by?.name)),
    cell('c-more', '', more));
  if (!isOpen) return [row];
  const acts = el('div', {class: 'row-actions'});
  const act = (labelText, fn) => acts.append(el('button', {type: 'button', class: 'textbtn', onclick: fn, text: labelText}));
  if (canOpen) act('Open the record', () => openFromTask(t));
  if ((t.mine || (owner && t.assigned_to)) && ['in_hand', 'open'].includes(t.status)) act('Give it back', () => patchTask(t, {action: 'release'}, 'The task is open again.'));
  if (!t.record && live && (t.mine || owner)) act('Mark it done', () => patchTask(t, {action: 'done'}, 'Marked done.'));
  act('Add a note', () => noteForm(t, acts));
  if (owner && live && S.admins.length) {
    const sel = el('select', {class: 'give', 'aria-label': `Give “${t.title}” to`}, el('option', {value: '', text: 'Give to…'}), ...S.admins.map((a) => el('option', {value: a.email, text: a.name})));
    sel.addEventListener('change', () => sel.value && patchTask(t, {action: 'assign', to: sel.value}, 'Task given.'));
    acts.append(sel);
  }
  const detail = el('tr', {class: 'task-more', id: `more-${t.id}`}, el('td', {colspan: 6},
    reason ? el('p', {class: 'reason', text: reason}) : null,
    ...(t.notes?.length ? t.notes.map((n) => el('p', {class: 'note-line', text: `${n.by} · ${n.text}`}))
      : t.note ? [el('p', {class: 'note-line', text: t.note})] : []), acts));
  return [row, detail];
}
async function patchTask(t, body, done) {
  try { await api('PATCH', `/tasks/${t.id}`, body); flash(done); await reloadTasks(); } catch (e) { flash(e.message); }
}
function noteForm(t, where) {
  if (where.querySelector('form')) return;
  const ta = el('textarea', {rows: 2, maxlength: 1000, id: `note-${t.id}`});
  const f = el('form', {class: 'note-form'},
    el('div', {class: 'field'}, el('label', {for: ta.id, text: 'Task note · visible to the whole team'}), ta), el('button', {type: 'submit', class: 'quiet-btn', text: 'Save the note'}));
  f.addEventListener('submit', (e) => { e.preventDefault(); patchTask(t, {action: 'note', note: ta.value}, 'Note saved.'); });
  where.append(f); ta.focus();
}
function renderWork() {
  const W = S.worklists || {counts: {}};
  $('#work-lists').replaceChildren(...(schema.worklists || []).map((w) => {
    const n = (W.counts || {})[w.key] || 0;
    return el('li', {}, el('span', {class: 'w-name', text: w.label}), el('span', {class: 'n', title: `of ${(W.totals?.[w.of] || 0).toLocaleString('en')} ${w.of === 'film' ? 'films' : 'filmmakers'}`, text: n.toLocaleString('en')}),
      el('div', {}, ...[1, 10].map((count) => el('button', {type: 'button', class: 'quiet-btn', disabled: n ? null : true,
        'aria-label': `Take ${count}: ${w.label}`, onclick: () => takeWork(w, count), text: `Take ${count}`}))));
  }));
  $('#work-built').textContent = W.built ? `Counted from the CSV files ${W.built === today() ? 'today' : `on ${W.built}`}.` : 'The lists appear after the first run.';
}
async function takeWork(w, count) {
  if (S.taking) return;
  S.taking = true;
  try {
    const r = await api('POST', '/tasks/take', {list: w.key, count});
    if (S.view !== 'tasks') { S.tasksAt = 0; return; }
    if (count === 1 && r.tasks.length === 1) {
      const task = r.tasks[0];
      S.tasks = [task, ...S.tasks.filter(t => t.id !== task.id)];
      S.tasksAt = 0;
      S.taskFilter = 'mine'; syncFilter();
      openFromTask(task);
      return;
    }
    flash(r.tasks.length === 1 ? 'One task is now in your name.' : r.tasks.length ? `${r.tasks.length} tasks are now in your name.` : 'Every record on this list is already in someone\'s hands.');
    S.taskFilter = 'mine'; syncFilter(); await reloadTasks();
  } catch (e) { flash(e.message); } finally { S.taking = false; }
}
function syncFilter() { for (const b of $('#task-filter').children) b.setAttribute('aria-pressed', String(b.dataset.view === S.taskFilter)); }
$('#task-filter').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.taskFilter = b.dataset.view; syncFilter(); renderTasks(); });
$('#task-sort').addEventListener('change', (e) => { const [key, dir] = e.target.value.split(' '); S.sort = {key, dir}; renderTasks(); });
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
    $('#task-title').value = ''; flash('Task added.'); await reloadTasks();
  } catch (x) { flash(x.message); }
});
function openFromTask(t) {
  const w = (schema.worklists || []).find((x) => x.key === t.gap);
  S.fromTask = t; S.focusField = w?.field || '';
  go(`records/${t.record.id}${w ? `/${w.kind}/${w.key}` : ''}`);
}

// ------------------------------------------------------------------ Records: find one
function matches(q, lands) {
  const out = [], id = q.toUpperCase().replace(/\s+/g, '');
  for (const m of D.makers.values()) if (fold(m.name).includes(q) || m.id === id) out.push([m.id, m.name, `Filmmaker${m.people ? ' · ' + m.people : ''} · ${m.films.length} film${m.films.length === 1 ? '' : 's'}`]);
  for (const f of D.films.values()) if (fold(f.title).includes(q) || f.id === id) out.push([f.id, filmLine(f), `Film · ${filmMakers(f)}`]);
  if (lands) for (const [lid, name] of D.lands) if (fold(name).includes(q) || lid === id) out.push([lid, name, 'Land on the atlas']);
  // names that begin with what was typed come first
  return out.sort((a, b) => (fold(b[1]).startsWith(q) - fold(a[1]).startsWith(q)) || fold(a[1]).localeCompare(fold(b[1])));
}
function resultItem([id, a, b], pick) {
  return el('li', {}, el('button', {type: 'button', onclick: () => pick(id)}, a, el('span', {class: 'sub', text: b})));
}
function showFinder() {
  S.rec = null; S.fromTask = null;
  $('#record').hidden = true; $('#records-find').hidden = false;
  const owner = me.role === 'owner';
  $('#rec-label').textContent = owner ? 'Find a filmmaker, a film or a land' : 'Find a filmmaker or a film';
  const recent = (kept().recent || []).filter((r) => owner || kindOfId(r[0]) !== 'land');
  $('#rec-recent').hidden = !recent.length;
  $('#rec-recent-list').replaceChildren(...recent.map((r) => resultItem(r, (id) => go(`records/${id}`))));
  $('#rec-input').focus({preventScroll: true});
}
$('#rec-input').addEventListener('input', async () => {
  const q = fold($('#rec-input').value), ul = $('#rec-results');
  if (q.length < 2) { ul.replaceChildren(); return; }
  if (!D.makers.size) ul.replaceChildren(el('li', {class: 'small', text: 'Loading the names…'}));
  await loadIndex();
  if (fold($('#rec-input').value) !== q) return;
  const out = matches(q, me.role === 'owner');
  ul.replaceChildren(...out.slice(0, 14).map((r) => resultItem(r, (id) => { $('#rec-input').value = ''; ul.replaceChildren(); go(`records/${id}`); })));
  if (out.length > 14) ul.append(el('li', {class: 'small', text: `${out.length - 14} more: type more of the name.`}));
  if (!out.length) ul.replaceChildren(el('li', {class: 'small', text: 'Nothing on the atlas matches. To add someone new, use Add.'}));
});

// ------------------------------------------------------------------ Records: one record's sheet
// S.rec = {id, kind, title, sub, built, row, films, credits, changes, fallback}
async function openRecord(id, section, gap) {
  $('#records-find').hidden = true;
  const box = $('#record');
  box.hidden = false;
  if (S.rec?.id !== id) {
    S.rec = null;
    box.replaceChildren(el('p', {class: 'quiet', text: 'Opening the record…'}));
    try { const next = await readRecord(id); if (location.hash.split('/')[1] !== id) return; S.rec = next; }
    catch (e) {
      box.replaceChildren(el('p', {class: 'back'}, el('button', {type: 'button', class: 'linkish', onclick: () => go('records'), text: '← All records'})),
        el('p', {class: 'reason', text: e.message}));
      return;
    }
    if (decodeURIComponent(location.hash.slice(1)).split('/')[1] !== id) return;     // moved on meanwhile
    const recent = [[id, S.rec.title, S.rec.kindWord], ...(kept().recent || []).filter((r) => r[0] !== id)].slice(0, 8);
    keep({recent});
  }
  const sections = sectionsOf(S.rec);
  S.section = sections.some((s) => s.key === section) ? section : sections[0].key;
  // opened from a task: only that task's boxes
  S.gap = (schema.worklists || []).some((w) => w.key === gap && w.kind === S.section) ? gap : '';
  if (S.gap) S.fromTask = S.tasks.find((t) => t.mine && t.record?.id === id && t.gap === S.gap) || null;
  else if (S.fromTask?.record?.id !== id) S.fromTask = null;
  drawRecord();
}
async function readRecord(id) {
  const kind = kindOfId(id);
  let r;
  try { r = await api('GET', `/record/${encodeURIComponent(id)}`); }
  catch (e) {
    if (e.status === 503) e.message = 'The records have not been read from the CSV files yet. That happens at the next run; try again in a few minutes.';
    throw e;
  }
  const row = r.row || {};
  let changes = r.changes || [];
  if (S.version < 5 && changes.length) {
    if (me.role !== 'owner') {
      // The earlier service mixes contributors. Reconstruct the editor's view
      // from their authenticated submission list, never by matching names.
      changes = [];
      try {
        const own = await api('GET', '/submissions');
        changes = own.submissions.filter(s => s.target === id && ['pending', 'held'].includes(s.status))
          .map(s => ({id:s.id, kind:s.kind, fields:s.fields, status:s.status, by:s.entered_by.name,
            at:s.entered_at, waiting:s.status === 'pending'}));
      } catch { /* the master row still works with no draft overlay */ }
    } else {
      changes = changes.map(c => ({...c, merged:isMerged(c), waiting:c.waiting && !isMerged(c)}));
    }
  }
  const rec = {...r, kind, changes: changes.slice().reverse()};     // oldest first
  if (kind === 'filmmaker') { rec.title = row.name || id; rec.sub = [row.nation, row.community && row.community !== row.nation ? row.community : ''].filter(Boolean).join(' · '); rec.kindWord = 'Filmmaker'; }
  else if (kind === 'film') { rec.title = `${row.title || id}${row.year ? ` (${row.year})` : ''}`; rec.sub = (r.credits || []).map((c) => c.name).filter(Boolean).join(', '); rec.kindWord = `Film · ${rec.sub}`; }
  else { rec.title = row.name || id; rec.sub = [row.kind, row.people].filter(Boolean).join(' · '); rec.kindWord = 'Land on the atlas'; }
  return rec;
}
function sectionsOf(rec) {
  const out = [];
  for (const k of schema.records[rec.kind] || []) {
    const kind = schema.kinds[k];
    if (kind.owners_only && me.role !== 'owner') continue;
    out.push({key: k, label: kind.section || kind.label});
    if (k === 'correct_filmmaker') out.push({key: 'films', label: `Films (${(rec.films || []).length})`});
  }
  return out;
}
// What the boxes of a section start with: the CSV row, then every saved change that has not reached the CSV yet.
// Returns {present, saved: {field: {by, at, csv}}}.
function presentOf(rec, k, creditOf) {
  const kind = schema.kinds[k];
  const names = kind.fields.map((f) => f.name);
  const credit = k === 'correct_credit' ? (rec.credits || []).find((c) => c.filmmaker_id === creditOf) : null;
  const base = k === 'correct_credit' ? {...(credit || {}), credit_of: creditOf || ''} : (kind.correction ? rec.row : {});
  const present = {}, saved = {};
  for (const n of names) present[n] = base[n] ?? '';
  if (!kind.correction) return {present, saved};
  const sameRow = {correct_filmmaker: ['correct_filmmaker'], correct_film: ['correct_film', 'correct_media'], correct_media: ['correct_film', 'correct_media'],
    correct_credit: ['correct_credit'], correct_land: ['correct_land']}[k] || [];
  for (const c of rec.changes) {
    if (!c.waiting || !sameRow.includes(c.kind)) continue;
    if (k === 'correct_credit' && c.fields.credit_of !== creditOf) continue;
    for (const [n, v] of Object.entries(c.fields)) {
      if (!names.includes(n) || n === 'evidence_url' || schema.virtual.includes(n)) continue;
      saved[n] = {by: c.by, at: c.at, csv: saved[n] ? saved[n].csv : (base[n] ?? '')};
      present[n] = v === schema.clear ? '' : v;
    }
  }
  return {present, saved};
}
// The pages the CSV files already hold for this record: where the missing thing is most often found.
function knownPages(rec) {
  const out = [], seen = new Set();
  const add = (label, url) => { if (/^https?:\/\//.test(url || '') && !seen.has(url)) { seen.add(url); out.push([label, url]); } };
  if (rec.kind === 'film') {
    for (const c of rec.credits || []) add(`Credit page${rec.credits.length > 1 ? ` (${c.name})` : ''}`, c.film_source);
    add('Synopsis page', rec.row.theme_source); add('Languages page', rec.row.language_source); add('Image page', rec.row.image_page);
    add('Where to watch', rec.row.watch_1_url); add('Where to watch (second)', rec.row.watch_2_url);
  } else if (rec.kind === 'filmmaker') {
    add('Page that names their people', rec.row.source_1_url); add('Second page', rec.row.source_2_url); add('Third page', rec.row.source_3_url);
  } else { add('Page for the name', rec.row.name_source_url); add('Page for the point', rec.row.location_source); }
  if (!out.length) return null;
  return el('p', {class: 'known-pages'}, el('span', {class: 'kp-lead', text: 'Pages the Atlas already has: '}),
    ...out.flatMap(([label, url], n) => [n ? ' · ' : '', el('a', {href: url, target: '_blank', rel: 'noopener noreferrer', text: label})]));
}
// Short tasks open with only the relevant fields and a way back if evidence is missing.
function taskGuidance(task) {
  if (task.key === 'maker_open_question') return 'Read the question below. Put your findings in Note for John and cite the page you checked.';
  if (task.key === 'maker_no_community') return 'Use a self-description or a biography that names the community. John will review the change.';
  if (task.key === 'maker_one_source') return 'Find a different source that names the filmmaker’s people. Copy the exact words and cite the page.';
  if (task.key === 'film_no_language') return 'Use a page that names the languages spoken in this film. Leave uncertain languages out.';
  if (task.key === 'film_no_themes') return 'Choose themes supported by the published synopsis and cite that synopsis.';
  if (task.key === 'film_no_length') return 'Enter the running time in minutes and the page that states it. Check that the title and year match.';
  return 'Check the film details against a source and cite the page that supports your entry.';
}
function taskLinks(rec) {
  const group = el('p', {class:'task-follow'});
  const current = S.fromTask;
  if (current?.mine && current.status === 'in_hand') {
    const next = nextAssignment(S.tasks, current);
    if (next) group.append(el('button', {type:'button', class:'textbtn', text:'Skip for now', onclick:() => {
      if (!leaveForm()) return;
      S.dirty = false;
      openFromTask(next);
    }}));
  }
  group.append(el('button', {type:'button', class:'textbtn', text:'Open the whole record', onclick:() => go(`records/${rec.id}/${S.section}`)}));
  return group;
}
function drawRecord() {
  const rec = S.rec, box = $('#record');
  const sections = sectionsOf(rec);
  const waiting = rec.changes.filter((c) => c.waiting).length;
  const held = rec.changes.filter((c) => c.status === 'held').length;
  const task = S.gap ? schema.worklists.find((w) => w.key === S.gap) : null;
  const seg = el('div', {class: 'seg sections', role: 'group', 'aria-label': 'Part of the record'},
    ...sections.map((s) => el('button', {type: 'button', 'aria-pressed': String(s.key === S.section), onclick: () => go(`records/${rec.id}/${s.key}`), text: s.label})));
  const read = rec.built ? ` (read ${whenWords(rec.built, true).replace(/^Today, /, 'today at ').replace(/^Yesterday, /, 'yesterday at ')})` : '';
  const state = el('p', {class: 'csv-line'}, `From the CSV files${read}.`,
    rec.kind === 'filmmaker' ? [' ', el('a', {href: `../maker/${rec.id}.html`, target: '_blank', rel: 'noopener', text: 'See their page on the beta'})] : null);
  const body = el('div', {class: 'sheet-body'});
  box.replaceChildren(...kids(
    el('p', {class: 'back'}, el('button', {type: 'button', class: 'linkish', onclick: () => go(S.fromTask ? 'tasks' : 'records'), text: S.fromTask ? '← Back to the tasks' : '← All records'})),
    el('p', {class: 'eyebrow', text: task ? `Task · ${task.task}` : `${rec.kind === 'filmmaker' ? 'Filmmaker' : rec.kind === 'film' ? 'Film' : 'Land'} · ${rec.id}`}),
    el('h2', {class: 'rec-title', id: 'rec-title', tabindex: '-1', text: rec.title}),
    rec.sub ? el('p', {class: 'rec-sub', text: rec.sub}) : null,
    task ? el('p', {class:'task-hint', text:taskGuidance(task)}) : state,
    knownPages(rec),
    waiting ? el('p', {class: 'notice saved-note', text: `${waiting === 1 ? 'One change' : `${waiting} changes`} awaiting checks or merge. Check Entries for updates.`}) : null,
    held ? el('p', {class: 'notice', text: `${held === 1 ? 'One entry about this record is' : `${held} entries about this record are`} held for John; nothing of ${held === 1 ? 'it' : 'them'} is shown below.`}) : null,
    task ? null : seg, body,
    task ? taskLinks(rec) : changesList(rec)));
  if (S.section === 'films') drawFilms(body, rec);
  else drawForm(body, S.section, rec.id, task ? task.show : null);
}
function drawFilms(body, rec) {
  const films = rec.films || [];
  body.append(el('h3', {text: 'Their films in the CSV files'}),
    films.length ? el('ul', {class: 'find-results'}, ...films.map(([fid, title, year, credit]) => el('li', {}, el('button', {type: 'button', onclick: () => { S.fromTask = null; go(`records/${fid}`); }},
      `${title}${year ? ` (${year})` : ''}`, el('span', {class: 'sub', text: `${credit || 'Credit not stated'} · ${fid}`}))))) : el('p', {class: 'quiet', text: 'No films yet.'}),
    el('p', {class: 'actions'}, el('button', {type: 'button', onclick: () => go(`records/${rec.id}/add_film`), text: 'Add a film'})));
}
const FIELD_LABEL = (k, n) => schema.kinds[k]?.fields.find((f) => f.name === n)?.label || n;
// "Year: 2016 · Length in minutes: 96": what an entry changed, in the form's own words
function summary(kind, fields) {
  return Object.entries(fields || {}).filter(([n]) => n !== 'evidence_url' && !schema.virtual.includes(n) && !schema.owner_columns.includes(n))
    .map(([n, v]) => `${FIELD_LABEL(kind, n)}: ${v === schema.clear ? '(emptied)' : String(v).length > 80 ? String(v).slice(0, 80) + '…' : v}`).join(' · ');
}
function changesList(rec) {
  if (!rec.changes.length) return null;
  const word = (c) => c.status === 'held' ? 'In review' : c.merged ? 'Merged' : c.status === 'pending' ? 'Saved' : 'Queued';
  return el('section', {class: 'changes', 'aria-labelledby': 'changes-h'}, el('h3', {id: 'changes-h', text: 'Saved in the entry area'}),
    el('ul', {}, ...rec.changes.slice().reverse().map((c) => {
      return el('li', {}, el('span', {class: 'ch-what', text: (c.kind === 'remove' ? 'Taken off. ' : c.kind === 'add_film' ? 'Film added. ' : '') + (summary(c.kind, c.fields) || schema.kinds[c.kind]?.label || c.kind)}),
        el('span', {class: 'ch-meta'}, `${c.by} · `, when(c.at), ' · ', el('span', {class: `status ${c.status === 'held' ? 'held' : c.waiting ? 'sent' : 'done'}`, text: word(c)})));
    })));
}

// ------------------------------------------------------------------ Add
function openAdd(k) {
  const items = schema.menu.find((m) => m.key === 'add').items.filter((x) => !schema.kinds[x].owners_only || me.role === 'owner');
  const kindKey = items.includes(k) ? k : items[0];
  const wrap = $('#kind-choice');
  wrap.replaceChildren(...items.map((x) => el('button', {type: 'button', 'aria-pressed': String(x === kindKey), onclick: () => go(`add/${x}`), text: schema.kinds[x].label})));
  const kind = schema.kinds[kindKey];
  $('#kind-lede').textContent = kind.lede;
  const needsMaker = kind.target === 'filmmaker';
  $('#finder').hidden = !needsMaker;
  $('#add-form').replaceChildren();
  S.rec = null; S.fromTask = null;
  if (needsMaker) { $('#find-input').value = ''; $('#find-results').replaceChildren(); $('#find-input').focus({preventScroll: true}); }
  else drawForm($('#add-form'), kindKey, '');
}
$('#find-input').addEventListener('input', async () => {
  const q = fold($('#find-input').value), ul = $('#find-results');
  if (q.length < 2) { ul.replaceChildren(); return; }
  await loadIndex();
  const out = matches(q, false).filter((r) => /^DIR-/.test(r[0]));
  ul.replaceChildren(...out.slice(0, 12).map((r) => resultItem(r, (id) => go(`records/${id}/add_film`))));
  if (!out.length) ul.replaceChildren(el('li', {class: 'small', text: 'No filmmaker of that name is on the atlas. Add them under “A filmmaker”.'}));
});

// ------------------------------------------------------------------ the form of one kind of entry
// only: the boxes a task opens with (a work list's "show"); without it, every box of the kind
function drawForm(where, k, target, only) {
  const kind = schema.kinds[k];
  S.kind = k; S.target = target; S.controls = {}; S.only = only || null;
  const owner = me?.role === 'owner';
  if (practice) $('#practice-result').hidden = true;
  const {present, saved} = S.rec ? presentOf(S.rec, k, '') : {present: {}, saved: {}};
  S.present = present; S.saved = saved;
  const form = el('form', {class: `entry-form${only ? ' short' : ''}`, id: 'entry-form', novalidate: true});
  if (S.rec && kind.lede && k !== 'correct_filmmaker' && k !== 'correct_film') form.append(el('p', {class: 'lede-2', text: kind.lede}));
  const box = el('div', {id: 'form-fields'});
  if (!practice && S.version < 5) {
    box.append(el('p', {class:'service-note', text:'Use public sources. Other editors may see pending fields. Keep private questions in Note for John.'}));
  }
  if (!practice && !S.haveLists) box.append(el('p', {class: 'notice', text: 'The lists (themes, languages and the rest) have not been read from the CSV files yet. That happens at the next run; the menus are empty until then.'}));
  const groups = new Map();
  // a task's own page is enough as the source when one of its boxes is that page
  const ownSource = only && (kind.evidence_default || []).some((n) => only.includes(n));
  const folded = !kind.correction && k !== 'remove' && k !== 'lead';      // on a new record, the boxes that may stay empty are folded away
  for (const fd of kind.fields) {
    if (fd.owners_only && !owner) continue;
    if (practice && ['for_john', 'request_review'].includes(fd.name)) continue;
    if (k === 'remove' && fd.name === 'credit_of' && S.rec?.kind !== 'film') continue;      // a credit is taken off a film
    if (only && !only.includes(fd.name) && !(fd.name === 'evidence_url' && !ownSource) && !['for_john', 'request_review'].includes(fd.name)) continue;
    if (!groups.has(fd.group)) {
      const fs = el('fieldset', {class: 'group'}, el('legend', {text: fd.group}));
      groups.set(fd.group, fs); box.append(fs);
    }
    const g = groups.get(fd.group), c = control(fd, present[fd.name] ?? '');
    if (folded && !fd.required && fd.type !== 'yes' && fd.name !== 'for_john') {
      let more = g.querySelector(':scope > details.more');
      if (!more) { more = el('details', {class: 'more'}, el('summary', {text: 'More boxes (none needed)'})); g.append(more); }
      more.append(c);
    } else if (g.querySelector(':scope > details.more')) g.insertBefore(c, g.querySelector(':scope > details.more'));      // the fold stays last
    else g.append(c);
  }
  // what the record carries that is not typed here: shown, so a task about it can be read
  if (k === 'correct_filmmaker' && S.rec?.row.open_questions) groups.get('Note for John')?.prepend(el('p', {class: 'readonly'}, el('b', {text: 'Open question on this record: '}), S.rec.row.open_questions));
  const hold = el('p', {id: 'hold-notice', class: 'notice', hidden: true});
  const errors = el('div', {id: 'form-errors', class: 'errors', role: 'alert', hidden: true});
  const send = el('button', {type: 'submit', class: 'primary', id: 'send', text: practice ? 'Check my entry' : only ? 'Save and go on' : kind.correction ? 'Save the changes' : k === 'remove' ? 'Take it off' : 'Save'});
  form.append(box, hold, errors,
    el('div', {class: 'actions'}, send, ' ', el('button', {type: 'button', id: 'cancel', onclick: () => drawForm(where, k, target, only), text: kind.correction ? 'Undo what I typed' : 'Start again'})));
  S.dirty = false;
  where.replaceChildren(form);
  box.addEventListener('input', (event) => {
    if (practice) { $('#practice-result').hidden = true; return; }
    if (event.target.id !== 'f-credit_of' && event.target.type !== 'search') S.dirty = true;
  });
  if (!kind.target && (k === 'add_filmmaker' || k === 'lead')) watchDuplicates();
  if (k === 'add_film' && S.rec) showFilmsOf(S.rec);
  const updateHold = () => {
    const reasons = holdReasons(schema, collect(), me?.role || 'editor');
    hold.hidden = !reasons.length;
    hold.textContent = reasons.length ? `This entry will be held for John, because ${reasons.join(' and ')}. It is kept in the Queue, off the beta, until he decides.` : '';
  };
  S.updateHold = updateHold;
  box.addEventListener('input', updateHold);
  box.addEventListener('change', updateHold);
  updateHold();
  form.addEventListener('submit', (e) => { e.preventDefault(); save(where, only); });
  if (S.focusField) { const c = S.controls[S.focusField]; S.focusField = ''; setTimeout(() => (c?.focusEl || $('#form-fields input, #form-fields select, #form-fields textarea'))?.focus(), 0); }
}

function control(fd, value) {
  const id = `f-${fd.name}`, helpId = `${id}-help`;
  const help = fd.help && !(S.only && fd.name === 'evidence_url') ? el('p', {class: 'help', id: helpId, text: fd.help}) : '';
  const standIn = fd.name === 'evidence_url' && (schema.kinds[S.kind].evidence_default || []).length && !S.only;
  const req = fd.required && !standIn ? el('span', {class: 'needed', text: ' (needed)'}) : '';
  const wrap = el('div', {class: 'field', 'data-field': fd.name});
  const set = (get, focusEl) => { S.controls[fd.name] = {get, focusEl, field: fd, wrap}; };
  let list = fd.list ? (schema.lists[fd.list] || []) : null;
  const shown = (v) => (fd.list === 'country_code' ? schema.lists.country_name?.[v] : '') || v;
  // A to Z where the list is long and has no order of its own (languages, countries); themes keep theirs
  if (list && ['language', 'country_code'].includes(fd.list)) list = list.slice().sort((a, b) => fold(shown(a)).localeCompare(fold(shown(b))));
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
      wrap.append(el('label', {for: id, class: 'check'}, c, ' ', fd.label), help); set(() => (c.checked ? 'yes' : ''), c); break;
    }
    case 'multi': {
      const picked = splitList(value);
      const names = fd.list === 'country_code' ? (schema.lists.country_name || {}) : {};
      const checks = el('div', {class: 'checks'});
      const extra = picked.filter((v) => !list.includes(v));          // words in the CSV that the list does not have: kept unless unticked
      const chosen = el('p', {class: 'chosen'});
      const say = () => { chosen.textContent = picked.length ? `Chosen: ${picked.map((v) => names[v] || v).join('; ')}` : 'None chosen.'; };
      for (const v of [...extra, ...list.filter((x) => picked.includes(x)), ...list.filter((x) => !picked.includes(x))]) {
        const c = el('input', {type: 'checkbox', value: v, id: `${id}-${v.replace(/[^A-Za-z0-9]/g, '_')}`}); c.checked = picked.includes(v);
        c.addEventListener('change', () => { const i = picked.indexOf(v); if (c.checked && i < 0) picked.push(v); if (!c.checked && i >= 0) picked.splice(i, 1); say(); });
        checks.append(el('label', {for: c.id}, c, names[v] ? `${names[v]} (${v})` : extra.includes(v) ? `${v} (as it is now)` : v));
      }
      const fs = el('fieldset', {'aria-describedby': desc}, el('legend', {}, fd.label, req));
      if (list.length > 12) {
        const filt = el('input', {type: 'search', class: 'check-filter', 'aria-label': `Filter: ${fd.label}`, placeholder: 'Type to narrow the list'});
        filt.addEventListener('input', () => { const q = fold(filt.value); for (const l of checks.children) l.hidden = q && !fold(l.textContent).includes(q); });
        fs.append(filt);
      }
      say();
      fs.append(chosen, checks); wrap.append(fs, help);
      set(() => picked.join('; '), checks.querySelector('input')); break;
    }
    case 'lands': case 'filmmaker_ids': {
      const items = splitList(value);
      const chips = el('ul', {class: 'chips', 'aria-label': `${fd.label}: chosen`});
      const inp = el('input', {id, type: 'text', list: `${id}-list`, autocomplete: 'off', 'aria-describedby': desc});
      const dl = el('datalist', {id: `${id}-list`});
      if (fd.type === 'lands') loadIndex().then(() => dl.replaceChildren(...D.lands.map(([lid, n]) => el('option', {value: `${n.replace(/[[\]]/g, '')} [${lid}]`}))));
      else loadIndex().then(() => { dl.replaceChildren(...[...D.makers.values()].map((m) => el('option', {value: `${m.name} [${m.id}]`}))); draw(); });
      const draw = () => chips.replaceChildren(...items.map((x, i) => el('li', {}, fd.type === 'filmmaker_ids' ? `${recordName(x)} (${x})` : x,
        el('button', {type: 'button', 'aria-label': `Remove ${x}`, onclick: () => { items.splice(i, 1); draw(); S.updateHold?.(); }, text: '×'}))));
      const add = () => {
        let v = inp.value.trim(); if (!v) return;
        if (fd.type === 'filmmaker_ids') { const m = /\[(DIR-\d{4,})\]\s*$/.exec(v) || /^(DIR-\d{4,})$/.exec(v); if (!m) { flash('Choose a filmmaker from the list.'); return; } v = m[1]; }
        if (!items.includes(v)) items.push(v); inp.value = ''; draw(); S.updateHold?.();
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      wrap.append(label(), chips, el('div', {class: 'chip-add'}, inp, el('button', {type: 'button', onclick: add, text: 'Add'})), dl, help);
      draw(); set(() => items.join('; '), inp); break;
    }
    case 'detail': {
      const [kindWord, auth, date] = String(value || '').split('|').map((x) => x.trim());
      const a = el('input', {id, type: 'text', 'aria-describedby': desc}); a.value = kindWord || '';
      const b = el('select', {id: `${id}-a`, 'aria-label': `${fd.label}: how close the page is to them`}, el('option', {value: '', text: 'A–D'}),
        ...schema.lists.authority.map((v) => el('option', {value: v, text: `${v} · ${schema.authority_labels[v]}`})));
      b.value = auth || '';
      const c = el('input', {id: `${id}-d`, type: 'date', 'aria-label': `${fd.label}: date checked`}); c.value = date || today();
      wrap.append(label(), el('div', {class: 'detail-row'}, a, b, c), help);
      // unchanged while nothing in the three boxes is touched (an old row may hold a form the boxes cannot show)
      let touched = false; for (const x of [a, b, c]) x.addEventListener('input', () => { touched = true; });
      set(() => (!touched ? String(value || '') : (a.value.trim() || b.value ? `${a.value.trim()} | ${b.value} | ${c.value}` : '')), a); break;
    }
    case 'filmmaker_id': {
      const credits = S.rec?.credits || [];
      const s = el('select', {id, 'aria-describedby': desc});
      s.append(el('option', {value: '', text: S.kind === 'remove' ? 'Every credit on this film' : 'Choose…'}));
      for (const c of credits) s.append(el('option', {value: c.filmmaker_id, text: `${c.name || c.filmmaker_id}${c.credit ? ` · ${c.credit}` : ''}`}));
      if (S.kind === 'correct_credit') s.addEventListener('change', () => {
        if (!s.isConnected) return;
        if (!leaveForm()) { s.value = S.present.credit_of || ''; return; }
        S.dirty = false;
        const p = presentOf(S.rec, 'correct_credit', s.value);
        S.present = p.present; S.saved = p.saved;
        for (const [n, v] of Object.entries(p.present)) {
          if (n === 'credit_of') continue;
          const c = S.controls[n]; if (!c) continue;
          const fresh = control(c.field, v); c.wrap.replaceWith(fresh);
        }
      });
      if (credits.length === 1 && S.kind !== 'remove') { s.value = credits[0].filmmaker_id; setTimeout(() => s.dispatchEvent(new Event('change')), 0); }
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
  if (schema.kinds[S.kind].correction && value && schema.kinds[S.kind].evidence_default?.includes(fd.name)) {
    const confirm = el('input', {type:'checkbox'});
    wrap.append(el('label', {class:'check'}, confirm, ' I checked this page and it supports my changes.'));
    S.controls[fd.name].confirm = confirm;
  }
  const sv = S.saved[fd.name];
  if (sv) wrap.append(el('p', {class: 'saved-mark'}, `Saved by ${sv.by}, ${whenWords(sv.at).toLowerCase()}. Current Atlas value: `, el('span', {class: 'was', text: sv.csv === '' ? '(empty)' : sv.csv}), '.'));
  return wrap;
}

function collect() {
  const kind = schema.kinds[S.kind], fields = {}, checked = {};
  for (const [name, c] of Object.entries(S.controls)) {
    const v = c.get();
    if (kind.correction && name !== 'credit_of') {
      const was = splitList(S.present[name] ?? '').join('; '), now = splitList(v).join('; ');
      const plain = ['textarea', 'text', 'url', 'detail'].includes(c.field.type);
      const same = plain ? String(S.present[name] ?? '').trim() === v : was === now;
      if (same) { if (c.confirm?.checked) checked[name] = v; continue; }
      if (v === '') { if (String(S.present[name] ?? '').trim()) fields[name] = schema.clear; continue; }
    }
    if (v !== '') fields[name] = v;
  }
  if (Object.keys(fields).some(n => !['credit_of', 'request_review', 'evidence_url'].includes(n))) Object.assign(fields, checked);
  return {kind: S.kind, target: S.target, fields, note: ''};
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
    note.textContent = hit.length ? `Already on the atlas: ${hit.map(makerLine).join('; ')}. Open them under Records and add the film there.` : '';
  });
}
function showFilmsOf(rec) {
  const films = (rec.films || []).map(([, title, year]) => ({title, year}));
  const c = S.controls.title;
  const note = el('p', {class: 'small', text: films.length ? `In the CSV files now: ${films.map(filmLine).join('; ')}.` : 'No films yet.'});
  const dup = el('p', {class: 'dup', hidden: true, 'aria-live': 'polite'});
  c.wrap.append(note, dup);
  c.focusEl.addEventListener('input', () => {
    const hit = films.find((f) => fold(f.title) === fold(c.focusEl.value));
    dup.hidden = !hit; dup.textContent = hit ? `${rec.title} already has ${filmLine(hit)}.` : '';
  });
}
const nextRun = () => (S.writes === 'prompt' ? 'within about ten minutes' : 'at the next run');
// Earlier versions send record fields to every editor. The submission's separate
// note is only available to its author, owners and the authenticated Queue job.
function submissionFor(entry, version) {
  if (version >= 5) return entry;
  const {for_john, ...fields} = entry.fields;
  if (Object.keys(fields).some(n => schema.owner_columns.includes(n))) {
    throw new Error('Private record fields are unavailable until the entry service is updated. Your changes are still here.');
  }
  if ((for_john || '').length > schema.limits.note) throw new Error('Please shorten the note to 1,000 characters.');
  return {...entry, fields, note: for_john || ''};
}

async function save(where, only) {
  const body = collect();
  const v = validateEntry(schema, body, me?.role || 'editor');
  const gap = schema.worklists.find((w) => w.key === S.gap && w.kind === body.kind);
  if (gap?.key === 'maker_one_source' && body.fields.source_2_url) {
    const page = url => String(url || '').trim().split('#')[0].replace(/\/$/, '');
    if (['source_1_url', 'source_3_url'].some(n => page(S.rec?.row[n]) === page(body.fields.source_2_url))) {
      v.ok = false;
      v.errors.push('A second page must be different from the page already cited.');
    }
  }
  if (!practice && only && gap && (!body.fields[gap.field] || body.fields[gap.field] === schema.clear)) {
    v.ok = false;
    v.errors.unshift('Complete the assigned field, or return to Tasks and add a note about what you checked.');
  }
  if (practice) {
    if (body.fields.runtime_min !== '43') v.errors.push('Length in minutes must match the programme listing.');
    if (body.fields.evidence_url && body.fields.evidence_url !== 'https://example.org/film') {
      v.errors.push('Page that shows it must match the programme address.');
    }
    v.errors = v.errors.filter(message => message !== 'Nothing was changed.');
    v.ok = !v.errors.length;
  }
  const box = $('#form-errors');
  for (const c of Object.values(S.controls)) c.wrap.classList.remove('has-error');
  if (!v.ok) {
    box.hidden = false;
    box.replaceChildren(el('p', {text: practice ? 'Check the sample entry' : 'Before this can be saved:'}), el('ul', {}, ...v.errors.map((x) => el('li', {text: x}))));
    for (const c of Object.values(S.controls)) if (v.errors.some((x) => x.startsWith(c.field.label))) { c.wrap.classList.add('has-error'); const d = c.wrap.closest('details'); if (d) d.open = true; }
    box.setAttribute('tabindex', '-1'); box.focus();
    return;
  }
  if (practice) {
    box.hidden = true;
    const result = $('#practice-result');
    result.textContent = 'Correct. You matched the running time and cited the programme. Nothing was submitted.';
    result.hidden = false;
    result.focus();
    return;
  }
  const held = holdReasons(schema, body, me.role);
  const form = $('#entry-form');
  if ($('#send').disabled) return;
  form.inert = true;
  $('#send').disabled = true;
  try {
    const assigned = S.tasks.find(t => t.mine && t.record?.id === body.target && t.gap && t.status === 'in_hand');
    const assignedGap = assigned && schema.worklists.find(w => w.key === assigned.gap && w.kind === body.kind);
    if (S.version < 5 && assignedGap && (!v.entry.fields[assignedGap.field] || v.entry.fields[assignedGap.field] === schema.clear)) {
      throw new Error('Finish or return the assigned task first so a different change cannot close it.');
    }
    const r = await api('POST', '/submissions', submissionFor(v.entry, S.version));
    if (!form.isConnected) return;
    S.dirty = false;
    S.writes = r.writes || S.writes;
    const kind = schema.kinds[S.kind];
    const what = S.target ? (S.rec?.title || recordName(S.target)) : (body.fields.name || body.fields.title || kind.label);
    const entries = el('button', {type: 'button', class: 'linkish', onclick: () => go('entries'), text: 'Follow it under Entries.'});
    if (held.length) flash(`Saved for review · ${what}. John will need to review it before publication.`, entries);
    else if (kind.status === 'new') flash(`Saved: ${what} is suggested. It stays off the atlas until a page names their people.`, entries);
    else flash(`Saved: ${what}. Waiting for checks.`, entries);
    const wasTask = S.fromTask; S.fromTask = null; S.tasksAt = 0;
    if (S.rec && S.rec.id === S.target) {
      // lay the change on the record at once: it is shown from here on, whatever the CSV files hold
      S.rec.changes.push({id: r.id, kind: S.kind, fields: v.entry.fields, status: 'pending', message: '', by: me.name, at: r.at || new Date().toISOString(), waiting: !held.length});
      if (held.length) S.rec.changes[S.rec.changes.length - 1].status = 'held';
    }
    if (wasTask && r.task_sent === undefined && S.version < 5) {
      // A successful save must still produce a receipt even if this optional refresh fails.
      try {
        const update = await api('GET', '/tasks');
        r.task_sent = update.tasks.some(t => t.id === wasTask.id && t.entry_id === r.id);
      } catch { /* stay on this record */ }
      if (!form.isConnected) return;
    }
    if (wasTask && r.task_sent && wasTask.record?.id === body.target) {
      // on to the next record in this person's hands, if there is one; otherwise back to the list
      const next = nextAssignment(S.tasks, wasTask);
      wasTask.status = 'sent';
      if (next) openFromTask(next); else go('tasks');
    } else if (S.rec) drawRecord();
    else drawForm(where, S.kind, S.target);
    window.scrollTo(0, 0);
  } catch (x) {
    box.hidden = false; box.replaceChildren(el('p', {text: x.message}));
  } finally { form.inert = false; const b = form.querySelector('#send'); if (b) b.disabled = false; }
}

// ------------------------------------------------------------------ Entries
const ENTRY_WORD = {lead: 'Lead', add_filmmaker: 'New filmmaker', add_film: 'New film', correct_filmmaker: 'Filmmaker corrected', correct_film: 'Film corrected',
  correct_credit: 'Credit corrected', correct_media: 'Image or watch link', correct_land: 'Land corrected', add_land: 'New land', remove: 'Taken off'};
const ENTRY_STATUS = {pending: 'Saved', applied: 'Queued', held: 'In review', refused: 'Needs attention'};
// what each state means, in one line; the apply step's own words are shown only where they give a reason
function isMerged(s) {
  return s.merged || (s.status === 'applied' && s.message === 'Merged into the Atlas.');
}
function outcome(s) {
  if (isMerged(s)) return 'Merged into the Atlas.';
  if (s.status === 'refused' || s.status === 'held') return s.message;
  if (s.kind === 'lead') return 'Suggestion only. It stays off the Atlas until reviewed.';
  return s.status === 'pending' ? 'Waiting for checks.' : 'Accepted into the Queue. Waiting for the merge.';
}
async function loadEntries() {
  $('#entries-filter').hidden = me.role !== 'owner';
  const body = $('#entries-table tbody');
  if (!body.children.length) body.replaceChildren(el('tr', {}, el('td', {colspan: 5, class: 'quiet', text: 'Loading…'})));
  try {
    const [r] = await Promise.all([api('GET', `/submissions${S.entriesAll ? '?all=1' : ''}`), loadIndex()]);
    body.replaceChildren(...r.submissions.map((s) => el('tr', {},
      el('td', {'data-label': 'Entry'}, el('span', {class: 'task-title', text: ENTRY_WORD[s.kind] || schema.kinds[s.kind]?.label || s.kind}),
        el('p', {class: 'note-line', text: summary(s.kind, s.fields)}), s.note ? el('p', {class: 'note-line', text: `Note: ${s.note}`}) : null),
      el('td', {'data-label': 'Record'}, s.target ? el('button', {type: 'button', class: 'linkish', onclick: () => go(`records/${s.target}`), text: recordName(s.target)}) : (s.fields?.name || s.fields?.title || '')),
      el('td', {'data-label': 'Who'}, s.entered_by?.name || ''),
      el('td', {'data-label': 'Status'}, el('span', {class: `status ${isMerged(s) ? 'done' : s.status === 'pending' ? 'sent' : s.status}`, text: isMerged(s) ? 'Merged' : ENTRY_STATUS[s.status] || s.status}),
        el('p', {class: s.status === 'refused' ? 'reason' : 'note-line', text: outcome(s) || ''})),
      el('td', {'data-label': 'Saved'}, when(s.entered_at)))));
    if (!r.submissions.length) body.replaceChildren(el('tr', {}, el('td', {colspan: 5, class: 'quiet', text: 'Nothing saved yet.'})));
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
    el('td', {'data-label': ''}, el('button', {type: 'button', class: 'textbtn', onclick: () => tr.remove(), text: 'Remove'})));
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
  try { await api('POST', '/push'); flash(`Asked for. It is sent ${nextRun()}, once the beta has every entry.`); } catch (e) { flash(e.message); }
  loadPush();
});

start();
