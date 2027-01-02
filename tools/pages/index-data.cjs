// The Index page's data (17 Dec 2026): beta/data/index-data.js, built from what the beta already serves.
// Runs the Atlas's own catalogue (assets/catalogue.js) and film grouping (patches-catalog.js, AtlasArtwork.groupCredits)
// outside the browser, so the Index lists the same films (4,549 on 17 Dec), the same filmmakers and the same land links as the Atlas.
// Also beta/data/index-mla.json (27 Dec 2026): what an MLA list needs of each film, asked for only when a reader chooses films.
// film id -> [credit, address to watch, everyone credited where that says more]; a second id of a film -> its first. The Saved page reads it too.
// Also beta/data/watch-lands.js (1 Jan 2027): the communities and land names of Watch's filmmakers that their affiliation does not already say, so
// that a name read on the globe finds the same people's films on Watch. For its search only.
// usage: node tools/pages/index-data.cjs beta   (after the filmmakers' and films' pages, which titles link to where they exist)
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const BETA = process.argv[2] || 'beta';
const ctx = {console, structuredClone, URL, setTimeout, clearTimeout};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; ctx.addEventListener = () => {};
ctx.document = {documentElement: {dataset: {}, lang: 'en'}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, readyState: 'complete'};
ctx.location = {search: '', href: 'https://example.org/beta/', hash: ''};
vm.createContext(ctx);
for (const f of ['assets/d3.min.js', 'atlas-data.js', 'land-points-data.js', 'territory-fixes.js', 'patches-catalog.js', 'assets/catalogue.js'])
  vm.runInContext(fs.readFileSync(path.join(BETA, f), 'utf8'), ctx, {filename: f});
const C = ctx.AtlasCatalogue, TAGS = ctx.ATLAS_FACETS.films, MEDIA = ctx.ATLAS_PROFILE_MEDIA || {};
const outside = r => /^collaborator/i.test(r.entity || ''), records = C.allRecords().filter(r => !outside(r));
// A labelled collaborator is not on the Index's list of filmmakers, but a film they share with one is found by their name.
const alsoBy = new Map();
for (const r of C.allRecords().filter(outside)) for (const f of r.films || []) alsoBy.set(f.id, [...(alsoBy.get(f.id) || []), r.name]);
const groups = ctx.AtlasArtwork.groupCredits(records.flatMap(r => (r.films || []).map(f => ({r, f}))), null, null);

const {key} = require(path.resolve(BETA, 'assets/search-key.js'));
const table = () => { const list = [], at = new Map(); return {list, id: v => { if (!at.has(v)) { at.set(v, list.length); list.push(v); } return at.get(v); }}; };
const forms = table(), langs = table(), themes = table(), lands = table();
const landName = {};
const makerAt = new Map(), makers = [];
for (const r of records) {
  const ids = [...new Set((C.edgesByRecord.get(r.id) || []).map(e => C.canonicalLandId ? C.canonicalLandId(e.land) : e.land).filter(Boolean))];
  for (const id of ids) landName[id] = landName[id] || C.landById(id)?.name || '';
  makerAt.set(r.id, makers.length);
  makers.push([r.id, r.name, r.nation || r.community || '', ids.filter(id => landName[id]).map(lands.id), 0]);
  if (r.nation && r.community && !key(r.nation).includes(key(r.community))) makers.at(-1).push(r.community);   // for the search only
}
const films = [], mla = {}, noPage = [];
const MLA = require(path.resolve(BETA, 'assets/mla.js')), filmPages = fs.existsSync(path.join(BETA, 'film'));
// Can the film be watched online? The home page's own rule (assets/home.js, notFilm): any link that is not a trailer or an excerpt.
const notFilm = l => /trailer|teaser|tr[aá]iler|preview|excerpt|\bclip\b|documentation|making.of|interactive vr|spira screener/i.test(l.title || '') || /^\W*trailer\b|trailer only|only (a|the) trailer|not (the |a )?full[- ](film|short)|private screener/i.test(l.context || '');
const watchable = c => C.viewingRoutes(c.f).some(l => /^https?:/.test(l.url || '') && !notFilm(l));
// The one link a citation gives: the home page's choice (assets/home.js, viewing): the whole film before a part, a free route before a paid one.
const words = l => l.title + ' ' + (l.context || ''), site = l => new URL(l.url).hostname;
const inPart = l => /\b(episode|part) (\d|[ivx]+\b)|\bE\d|series YouTube channel/i.test(l.title) || /not (the )?(entire|complete|whole) series/i.test(l.context || '');
const isFree = l => /\bfree\b|gratis/i.test(words(l).replace(/(not( \w+)?|trailer) free|free trial/gi, ''));
const isPaid = l => !isFree(l) && (/\b(rent|rental|buy|purchase|paid|tvod|subscription|licen[cs]ed?|institutional|library|registration|membership|access code|account (required|restrictions|may))\b/i.test(words(l))
  || /(primevideo|amazon|netflix|disneyplus|hulu|hbomax|peacocktv|paramountplus|amcplus|kanopy|hoopladigital|docuseek2?|vucavu|sundancenow|criterionchannel|mubi|tenk|on-tenk|crave|vhx|movingimages|mcintyre|dafilms)\.|\/\/tv\.apple\./i.test(l.url));
const viewing = c => {
  const full = C.viewingRoutes(c.f).filter(l => /^https?:/.test(l.url || '') && !notFilm(l)), whole = full.filter(l => !inPart(l)), first = whole[0] || full[0];
  return (first && isPaid(first) && (whole.find(isFree) || whole.find(l => !isPaid(l) && site(l) !== site(first))) || first)?.url || '';
};
for (const g of groups) {
  const credits = g.credits && g.credits.length ? g.credits : [{r: g.r, f: g.f}];
  const who = [...new Set(credits.map(c => makerAt.get(c.r.id)).filter(i => i !== undefined))];
  for (const i of who) makers[i][4]++;
  const tag = {f: '', l: [], t: [], n: ''};
  for (const c of credits) { const x = TAGS[c.f.id]; if (!x) continue; tag.f = tag.f || x.f || ''; tag.n = tag.n || x.n || ''; tag.l.push(...(x.l || [])); tag.t.push(...(x.t || [])); }
  const f = g.f, img = credits.map(c => MEDIA[c.f.id]?.image).find(Boolean) || '';
  const minutes = credits.map(c => c.f.runtimeMinutes).find(Boolean) || 0;
  const year = credits.map(c => c.f.year).find(Boolean) || 0;
  films.push([f.title, who, year, minutes, tag.f ? tag.f.split('; ').map(forms.id) : [], [...new Set(tag.l)].map(langs.id), [...new Set(tag.t)].map(themes.id), img, f.id, g.r.id, credits.some(c => watchable(c)) ? 1 : 0, tag.n]);
  const also = credits.flatMap(c => alsoBy.get(c.f.id) || []); if (also.length) films.at(-1).push([...new Set(also)].join(', '));
  mla[f.id] = [MLA.credits([...new Map(credits.map(c => [c.r.id, {name: c.r.name, credit: c.f.credit || ''}])).values()]), credits.map(viewing).find(Boolean) || ''];
  if (filmPages && !fs.existsSync(path.join(BETA, 'film', f.id + '.html'))) noPage.push(f.id);
}
// The Saved page holds every film a page can save: those of labelled collaborators alone, and a film under either of its ids.
// A citation names everyone credited with the part, with no label; the list on Saved keeps the label.
const label = r => outside(r) ? r.name + ' [Collaborator (Non-Indigenous)]' : r.name;
for (const g of ctx.AtlasArtwork.groupCredits(C.allRecords().flatMap(r => (r.films || []).map(f => ({r, f}))), null, null)) {
  const credits = g.credits && g.credits.length ? g.credits : [{r: g.r, f: g.f}], ids = [...new Set(credits.map(c => c.f.id))], id = ids.find(i => mla[i]) || g.f.id;
  const named = name => [...new Map(credits.map(c => [c.r.id, {name: name(c.r), credit: c.f.credit || ''}])).values()], all = MLA.credits(named(label), true);
  mla[id] = mla[id] || ['', credits.map(viewing).find(Boolean) || ''];
  if (!mla[id][0] || credits.some(c => outside(c.r))) mla[id][0] = MLA.credits(named(r => r.name));
  if (all !== mla[id][0]) mla[id][2] = all;
  for (const other of ids) if (other !== id) mla[other] = id;
}
const out = {built: new Date().toISOString().slice(0, 10), lands: lands.list.map(id => [id, landName[id]]), makers, films,
  forms: forms.list, langs: langs.list.map(l => [l, ctx.ATLAS_FACETS.languages[l]?.x !== false]), themes: themes.list, families: ctx.ATLAS_FACETS.families, filmPages, noPage};
fs.mkdirSync(path.join(BETA, 'data'), {recursive: true});
fs.writeFileSync(path.join(BETA, 'data', 'index-data.js'), '/* The Index page\'s data: built by tools/pages/index-data.cjs from the beta\'s own files. Do not edit. */\nwindow.ATLAS_INDEX=' + JSON.stringify(out) + ';\n');
fs.writeFileSync(path.join(BETA, 'data', 'index-mla.json'), JSON.stringify(mla) + '\n');
const watchLands = {};
vm.runInContext(fs.readFileSync(path.join(BETA, 'watch-data.js'), 'utf8'), ctx);
for (const m of ctx.ATLAS_WATCH.films.flatMap(f => f.makers)) {
  const at = makerAt.get(m.id); if (at === undefined || watchLands[m.id]) continue;
  const names = [...makers[at].slice(5), ...makers[at][3].map(i => landName[lands.list[i]])].filter(n => !key(makers[at][2]).includes(key(n)));
  if (names.length) watchLands[m.id] = names.join(' · ');
}
fs.writeFileSync(path.join(BETA, 'data', 'watch-lands.js'), '/* Land names for the search on Watch: built by tools/pages/index-data.cjs. Do not edit. */\nwindow.ATLAS_WATCH_LANDS=' + JSON.stringify(watchLands)
  // A film on Watch under one id may have been saved elsewhere under its other.
  + ';\nwindow.ATLAS_WATCH_ALSO=' + JSON.stringify(Object.fromEntries(Object.entries(mla).filter(([, v]) => typeof v === 'string').flatMap(([a, b]) => [[a, b], [b, a]]))) + ';\n');
console.log(`index-data.js: ${films.length} films, ${makers.length} filmmakers, ${lands.list.length} lands, ${langs.list.length} languages`);
