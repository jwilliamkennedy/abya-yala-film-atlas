// The Index page's data (17 Dec 2026): beta/data/index-data.js, built from what the beta already serves.
// Runs the Atlas's own catalogue (assets/catalogue.js) and film grouping (patches-catalog.js, AtlasArtwork.groupCredits)
// outside the browser, so the Index lists the same films (4,549 on 17 Dec), the same filmmakers and the same land links as the Atlas.
// Also beta/data/index-mla.json (27 Dec 2026): what an MLA list needs of each film, asked for only when a reader chooses films.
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
const records = C.allRecords().filter(r => !/^collaborator/i.test(r.entity || ''));
const groups = ctx.AtlasArtwork.groupCredits(records.flatMap(r => (r.films || []).map(f => ({r, f}))), null, null);

const table = () => { const list = [], at = new Map(); return {list, id: v => { if (!at.has(v)) { at.set(v, list.length); list.push(v); } return at.get(v); }}; };
const forms = table(), langs = table(), themes = table(), lands = table();
const landName = {};
const makerAt = new Map(), makers = [];
for (const r of records) {
  const ids = [...new Set((C.edgesByRecord.get(r.id) || []).map(e => C.canonicalLandId ? C.canonicalLandId(e.land) : e.land).filter(Boolean))];
  for (const id of ids) landName[id] = landName[id] || C.landById(id)?.name || '';
  makerAt.set(r.id, makers.length);
  makers.push([r.id, r.name, r.nation || r.community || '', ids.filter(id => landName[id]).map(lands.id), 0]);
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
  const tag = {f: '', l: [], t: []};
  for (const c of credits) { const x = TAGS[c.f.id]; if (!x) continue; tag.f = tag.f || x.f || ''; tag.l.push(...(x.l || [])); tag.t.push(...(x.t || [])); }
  const f = g.f, img = credits.map(c => MEDIA[c.f.id]?.image).find(Boolean) || '';
  const minutes = credits.map(c => c.f.runtimeMinutes).find(Boolean) || 0;
  const year = credits.map(c => c.f.year).find(Boolean) || 0;
  films.push([f.title, who, year, minutes, tag.f ? forms.id(tag.f) : -1, [...new Set(tag.l)].map(langs.id), [...new Set(tag.t)].map(themes.id), img, f.id, g.r.id, credits.some(c => watchable(c)) ? 1 : 0]);
  mla[f.id] = [MLA.credits([...new Map(credits.map(c => [c.r.id, {name: c.r.name, credit: c.f.credit || ''}])).values()]), credits.map(viewing).find(Boolean) || ''];
  if (filmPages && !fs.existsSync(path.join(BETA, 'film', f.id + '.html'))) noPage.push(f.id);
}
const out = {built: new Date().toISOString().slice(0, 10), lands: lands.list.map(id => [id, landName[id]]), makers, films,
  forms: forms.list, langs: langs.list.map(l => [l, ctx.ATLAS_FACETS.languages[l]?.x !== false]), themes: themes.list, families: ctx.ATLAS_FACETS.families, filmPages, noPage};
fs.mkdirSync(path.join(BETA, 'data'), {recursive: true});
fs.writeFileSync(path.join(BETA, 'data', 'index-data.js'), '/* The Index page\'s data: built by tools/pages/index-data.cjs from the beta\'s own files. Do not edit. */\nwindow.ATLAS_INDEX=' + JSON.stringify(out) + ';\n');
fs.writeFileSync(path.join(BETA, 'data', 'index-mla.json'), JSON.stringify(mla) + '\n');
console.log(`index-data.js: ${films.length} films, ${makers.length} filmmakers, ${lands.list.length} lands, ${langs.list.length} languages`);
