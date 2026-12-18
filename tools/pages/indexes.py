"""The Index page (17 Dec 2026): beta/indexes.html, six indexes on one page, one shown at a time.
Films and Filmmakers A to Z; Languages and Themes as their own pages index them (copied from those pages, linking there);
Genres (form and length, linking to the Atlas with that filter on); Timeline by decade (linking to the Timeline page).
Reads only what the beta already serves: atlas-data.js, languages.html, themes.html, timeline.html, and the shell of maker/index.html.
Counts films as every page does (tools/pages/works.py), so its totals are the rail's.
usage: python3 tools/pages/indexes.py beta"""
import sys, os, re, json, html, collections, datetime, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import works  # noqa: E402

BETA = sys.argv[1] if len(sys.argv) > 1 else 'beta'
TODAY = datetime.date.today().isoformat()
esc = lambda s: html.escape(str(s or ''), quote=True)
fmt = lambda n: f'{n:,}'

def data(name):
    src = open(f'{BETA}/atlas-data.js', encoding='utf-8').read()
    m = re.search(r'window\.' + name + r'=(\{.*?\});?\n', src, re.S)
    if not m: raise SystemExit(f'indexes.py: {name} not found in atlas-data.js')
    return json.loads(m.group(1))
FLAT, FACETS = data('ATLAS_FLAT'), data('ATLAS_FACETS')
TAGS = FACETS['films']
records = [r for r in FLAT['records'] if not works.is_collab(r)]
groups = works.group_credits([(f, r) for r in records for f in r['films']])
WORKS, MAKERS = len(groups), len(records)

def key(s):
    s = unicodedata.normalize('NFD', str(s or '')).lower()
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'^[^0-9a-z\u0080-\uffff]+', '', s)
def letter(s):
    k = key(s)
    c = k[:1].upper()
    return c if 'A' <= c <= 'Z' else '#' if c.isdigit() else '…'
ORDER = [chr(c) for c in range(65, 91)] + ['#', '…']

def az(prefix, items):
    """A to Z: a search field, the letters, then one list per letter."""
    by = collections.defaultdict(list)
    for sort, li in items: by[letter(sort)].append((key(sort), li))
    present = [l for l in ORDER if by[l]]
    jump = ''.join(f'<a href="#{prefix}-{"num" if l == "#" else "other" if l == "…" else l}">{l}</a>' for l in present)
    lists = ''.join(f'<h3 id="{prefix}-{"num" if l == "#" else "other" if l == "…" else l}">{l}</h3><ul class="dir">'
                    + ''.join(li for _, li in sorted(by[l])) + '</ul>' for l in present)
    return f'<nav class="az" aria-label="Jump to letter">{jump}</nav>{lists}'

# ---- Films ----
film_items = []
for g in groups:
    f, r = g['credits'][0]
    makers = []
    for _, mr in g['credits']:
        if mr['id'] not in [m['id'] for m in makers]: makers.append(mr)
    by = ', '.join(esc(m['name']) for m in makers)
    yr = g['year'] or f.get('year')
    li = (f'<li><a href="maker/{esc(r["id"])}.html#{esc(f["id"])}"><cite>{esc(f["title"])}</cite></a>'
          f'<small>{by}{" · " + str(yr) if yr else ""}</small></li>')
    film_items.append((f['title'], li))

# ---- Filmmakers ----
maker_items = []
for r in records:
    n = len(r['films'])
    where = r.get('nation') or r.get('community') or ''
    if isinstance(where, list): where = ', '.join(where)
    small = ' · '.join(x for x in [esc(where), f'{n} film' + ('' if n == 1 else 's')] if x)
    maker_items.append((r['name'], f'<li><a href="maker/{esc(r["id"])}.html">{esc(r["name"])}</a><small>{small}</small></li>'))

# ---- Languages and Themes: the index of their own page, linking there ----
def borrowed(page):
    t = open(f'{BETA}/{page}', encoding='utf-8').read()
    m = re.search(r'<div class="facet-index"[^>]*>(.*?)</div>', t, re.S)
    if not m: raise SystemExit(f'indexes.py: no index on {page}')
    body = re.sub(r'href="#', f'href="{page}#', m.group(1))
    lead = re.search(r'<p class="who">(.*?)</p>', t, re.S)
    return body, (lead.group(1) if lead else '')
LANGS, LANG_LEAD = borrowed('languages.html')
THEMES, THEME_LEAD = borrowed('themes.html')

# ---- Genres: form and length, as the Atlas's own filters record them ----
lo = min((g['year'] // 10 * 10 for g in groups if g['year']), default=1920)
hi = int(TODAY[:3]) * 10
def strip(counts):
    mx = max(counts) or 1
    return '<span class="strip" aria-hidden="true">' + ''.join(f'<i style="--a:{0.2 + 0.8 * c / mx:.2f}"></i>' if c else '<i></i>' for c in counts) + '</span>'
strip_key = f'<p class="strip-key"><span class="strip" aria-hidden="true">{"".join("<i></i>" for _ in range(lo, hi + 1, 10))}</span>Films by decade, {lo}s–{hi}s</p>'
def genre(field, param, values):
    rows, none = '', 0
    by = collections.defaultdict(list)
    for g in groups:
        vals = {TAGS.get(f['id'], {}).get(field) for f, _ in g['credits']} - {None, ''}
        if not vals: none += 1
        for v in vals: by[v].append(g)
    for v in values:
        gs = by.get(v, [])
        if not gs: continue
        c = collections.Counter(g['year'] // 10 * 10 for g in gs if g['year'])
        rows += (f'<li><a href="./?{param}={esc(v)}"><span class="nm">{esc(v)}</span><span class="n">{fmt(len(gs))}</span>'
                 f'{strip([c.get(d, 0) for d in range(lo, hi + 1, 10)])}</a></li>')
    return rows, none
FORMS, NO_FORM = genre('f', 'form', ['Documentary', 'Fiction', 'Experimental', 'Animation', 'Hybrid', 'Music Video'])
LENGTHS, NO_LENGTH = genre('n', 'length', ['Short', 'Feature'])

# ---- Timeline: the decades of the Timeline page ----
tl = open(f'{BETA}/timeline.html', encoding='utf-8').read()
decs = re.findall(r'<details class="dec" id="(d\d{4})"><summary><h2>(\d{4}s) <small>([\d,]+) films?</small></h2>', tl)
if not decs: raise SystemExit('indexes.py: no decades on timeline.html')
undated = re.search(r'([\d,]+) have no year recorded yet', tl)
DECADES = ''.join(f'<li><a href="timeline.html#{a}"><span class="nm">{d}</span><span class="n">{n}</span></a></li>' for a, d, n in decs)

TABS = [('films', 'Films'), ('filmmakers', 'Filmmakers'), ('languages', 'Languages'), ('themes', 'Themes'), ('genres', 'Genres'), ('timeline', 'Timeline')]
find = lambda what: f'<input class="ix-q" type="search" placeholder="Find {what}" aria-label="Find {what}">'
body = (
    f'<h1>Index</h1><p class="who">{fmt(WORKS)} films by {fmt(MAKERS)} filmmakers on the public map. Updated {TODAY}.</p>'
    '<nav class="ix-tabs" aria-label="Indexes">' + ''.join(f'<a href="#{k}" data-text="{t}">{t}</a>' for k, t in TABS) + '</nav>'
    f'<section class="ix" id="films"><h2>Films</h2><p class="ix-lead">{fmt(WORKS)} films, A to Z by title, each with its filmmakers and year.</p>'
    + find('a film') + az('F', film_items) + '</section>'
    f'<section class="ix" id="filmmakers"><h2>Filmmakers</h2><p class="ix-lead">{fmt(MAKERS)} filmmakers, A to Z, each with a permanent page.</p>'
    + find('a filmmaker or people') + az('M', maker_items) + '</section>'
    f'<section class="ix" id="languages"><h2>Languages</h2><p class="ix-lead">{LANG_LEAD} <a href="languages.html">The Languages page</a></p>'
    f'<div class="facet-index">{LANGS}</div></section>'
    f'<section class="ix" id="themes"><h2>Themes</h2><p class="ix-lead">{THEME_LEAD} <a href="themes.html">The Themes page</a></p>'
    f'<div class="facet-index">{THEMES}</div></section>'
    f'<section class="ix" id="genres"><h2>Genres</h2><p class="ix-lead">Form and length, as recorded from each film’s credits. Each opens the Atlas with that filter on.</p>'
    f'<div class="facet-index">{strip_key}<section><h2>Form</h2><ul>{FORMS}</ul><p class="ix-none">{fmt(NO_FORM)} films have no form recorded yet.</p></section>'
    f'<section><h2>Length</h2><ul>{LENGTHS}</ul><p class="ix-none">{fmt(NO_LENGTH)} films have no length recorded yet.</p></section></div></section>'
    f'<section class="ix" id="timeline"><h2>Timeline</h2><p class="ix-lead">Films by decade. Each opens that decade on <a href="timeline.html">the Timeline page</a>.</p>'
    f'<div class="facet-index"><section><h2>Decades</h2><ul>{DECADES}</ul>'
    + (f'<p class="ix-none">{undated.group(1)} films have no year recorded yet.</p>' if undated else '') + '</section></div></section>'
)

CSS = '''<style id="ix-css">
.ix-tabs{display:flex;flex-wrap:wrap;gap:4px 28px;margin:22px 0 6px;border-bottom:1px solid var(--line)}
.ix-tabs a{border:0!important;padding:10px 0;font-size:16px;color:var(--muted)!important;box-shadow:none}
.ix-tabs a[aria-current]{color:var(--ink)!important;box-shadow:inset 0 -2px 0 var(--ink)}
.ix>h2{font:400 28px/1.15 var(--serif);margin:28px 0 6px}
.ix-lead{color:var(--muted);font-size:15px;margin:0 0 6px}
.ix-q{display:block;width:100%;font:inherit;font-size:17px;padding:10px 0;margin:8px 0 12px;border:0;border-bottom:1px solid var(--ink);border-radius:0;background:transparent;color:var(--ink);outline:0}.ix-q:focus{border-bottom-width:2px;padding-bottom:9px}.ix-none{color:var(--muted);font-size:13px;margin:8px 0 0}
.ix h3{font:400 22px/1.2 var(--serif);margin:26px 0 4px;scroll-margin-top:110px}
.ix ul.dir cite{font:400 17px/1.3 var(--serif);font-style:normal}
.ix .facet-index>section>h2{font:400 19px/1.2 var(--serif);margin:24px 0 4px}
html.ix-js .ix:not(.on){display:none}html.ix-js .ix>h2{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
</style>'''
JS = '''<script id="ix-js">(function(){
var d=document.documentElement;d.classList.add('ix-js');
var tabs=[].slice.call(document.querySelectorAll('.ix-tabs a')),secs=[].slice.call(document.querySelectorAll('.ix'));
function show(){var h=location.hash.slice(1),sec=document.getElementById(h),own=sec&&sec.classList.contains('ix')?sec:sec&&sec.closest('.ix');
 if(!own)own=secs[0];secs.forEach(function(s){s.classList.toggle('on',s===own)});
 tabs.forEach(function(a){if(a.getAttribute('href')==='#'+own.id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 if(sec&&sec!==own)sec.scrollIntoView();else if(sec===own)scrollTo(0,0);}
addEventListener('hashchange',show);show();
tabs.forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();history.replaceState(null,'',a.getAttribute('href'));show();scrollTo(0,0);});});
[].slice.call(document.querySelectorAll('.ix-q')).forEach(function(q){var s=q.closest('.ix'),items=[].slice.call(s.querySelectorAll('ul.dir li'));
 var fold=function(t){return t.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()};items.forEach(function(li){li.dataset.k=fold(li.textContent)});
 q.addEventListener('input',function(){var v=fold(q.value.trim());items.forEach(function(li){li.hidden=!!v&&li.dataset.k.indexOf(v)<0});
  [].slice.call(s.querySelectorAll('ul.dir')).forEach(function(u){var h=u.previousElementSibling,any=[].some.call(u.children,function(li){return !li.hidden});u.hidden=!any;if(h&&h.tagName==='H3')h.hidden=!any});
  var az=s.querySelector('.az');if(az)az.hidden=!!v;});});
})();</script>'''

shell = open(f'{BETA}/maker/index.html', encoding='utf-8').read()
head, rest = shell.split('<main>', 1)
foot = '</main>' + rest.split('</main>', 1)[1]
desc = f'Index of the Indigenous Cinema Atlas: {fmt(WORKS)} films and {fmt(MAKERS)} filmmakers A to Z, with languages, themes, genres and decades.'
h = re.sub(r'<title>.*?</title>', '<title>Index · Indigenous Cinema Atlas</title>', head, flags=re.S)
h = re.sub(r'<meta name="description" content="[^"]*"', f'<meta name="description" content="{esc(desc)}"', h)
h = re.sub(r'<link rel="canonical" href="[^"]*">', '<link rel="canonical" href="https://jwilliamkennedy.github.io/abya-yala-film-atlas/beta/indexes.html">', h)
h = h.replace('href="../', 'href="').replace('src="../', 'src="')
h = h.replace('</head>', '<link rel="stylesheet" href="assets/facets-20261123.css">' + CSS + '</head>', 1)
foot = foot.replace('href="../', 'href="').replace('src="../', 'src="').replace('</body>', JS + '</body>', 1)
open(f'{BETA}/indexes.html', 'w', encoding='utf-8').write(h + '<main>' + body + foot)
print(f'indexes.html: {WORKS} films, {MAKERS} filmmakers, {len(decs)} decades')
