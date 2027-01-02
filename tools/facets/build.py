"""Build the atlas's film facets: one documented store for languages, themes, form and length, with a source per value.

Run by tools/atlas/build.py (the inputs come from the atlas master):
usage: python3 tools/facets/build.py <records json> <beta dir> --themes <themes json> --js-out <path>
Inputs  : the published records (languages from the workbook's language columns), the theme tags (workbook theme columns),
          the language list atlas/master/lists/languages.csv (research repository; checked against Glottolog).
Outputs : beta/data/languages.csv     the language authority with film counts
          (with --exports <dir>: film-facets.csv / .json, one row per film, field and value, with source and basis; not
          published since 13 Dec 2026)
          the compact copy the map loads (filters and search), written to --js-out and folded into beta/atlas-data.js
          beta/languages.html, beta/themes.html   browse pages
"""
import csv, json, re, sys, glob, html, datetime, os, unicodedata, collections
from identity import published_facets, unambiguous_titles
PUB, BETA = sys.argv[1], sys.argv[2].rstrip('/')
# optional: --themes <json {families, films}> (theme tags as built from the atlas master), --js-out <path> (where the map's copy goes)
OPT = {sys.argv[i]: sys.argv[i + 1] for i in range(3, len(sys.argv) - 1, 2)}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODAY = datetime.date.today().isoformat()
BASE = 'https://jwilliamkennedy.github.io/abya-yala-film-atlas/beta'
esc = lambda s: html.escape(str(s or ''), quote=True)
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'atlas'))
from schema import search_key as key  # noqa: E402  (the map's search key: accents dropped, other non-letters a space)

P = json.load(open(PUB, encoding='utf-8'))
if '--themes' in OPT:
    T = json.load(open(OPT['--themes'], encoding='utf-8'))
else:
    s = open(f'{BETA}/themes-1103-data.js', encoding='utf-8').read()
    i = s.index('window.ATLAS_THEMES_1103=') + len('window.ATLAS_THEMES_1103='); T, _ = json.JSONDecoder().raw_decode(s[i:])
FAMILY = {t: fam for fam, ts in T['families'].items() for t in ts}

# the language list: atlas/master/lists/languages.csv (private research repository), handed over by tools/atlas/build.py
if '--languages' not in OPT:
    sys.exit('facets/build.py needs --languages <atlas>/master/lists/languages.csv (tools/atlas/build.py passes it)')
AUTH = list(csv.DictReader(open(OPT['--languages'], encoding='utf-8')))
ALIAS = {}
for a in AUTH:
    for name in [a['label']] + [x for x in a['also_credited_as'].split(';') if x.strip()]:
        ALIAS[key(name)] = a
SKIP = re.compile(r'^(english subtitles|subtitled|no dialogue|none|n/a)$', re.I)
def split_langs(raw):
    raw = '; '.join(raw) if isinstance(raw, list) else str(raw or '')
    return [x.strip() for x in re.split(r'\s*[,;|]\s*|\s+and\s+', raw) if x.strip() and not SKIP.match(x.strip())]

rows, films, lang_count, theme_count = [], {}, collections.Counter(), collections.Counter()
exact = published_facets(json.load(open(OPT['--published'], encoding='utf-8'))) if '--published' in OPT else {}
facet_conflicts = {fid: c for fid, (_, _, c) in exact.items() if c}
for r in P:
    for f in r['films']:
        fid = f['id']
        if fid in films:  # same permanent ID, never a title/year resemblance
            if not any(m['id'] == r['id'] for m in films[fid]['makers']):
                films[fid]['makers'].append({'id': r['id'], 'name': r['name']})
            continue
        values, sources, conflicts = exact.get(fid, ({}, {}, []))
        e = {'title': f['title'], 'year': f.get('year'), 'makers': [{'id': r['id'], 'name': r['name']}], 'languages': [], 'themes': [],
             'primary_theme': None, 'families': [], 'form': None, 'length': None}
        def add(field, value, code='', source='', basis=''):
            rows.append({'film_id': fid, 'title': f['title'], 'year': f.get('year') or '', 'field': field, 'value': value, 'code': code, 'source_url': source, 'basis': basis})
        # languages
        if 'languages' in conflicts:
            raw, lsrc, basis = [], '', ''
        elif 'languages' in values:
            raw, lsrc, basis = values['languages'], sources['languages'], 'recorded in Published'
        elif f.get('languageLabels'):  # the atlas master: the language store since 8 Nov 2026
            raw, lsrc, basis = f['languageLabels'], f.get('languageSource', ''), (f.get('languageNote') if f.get('languageNote') and not re.search(r'\.csv|fill\b|atlas\.xlsx|in the atlas', f.get('languageNote')) else 'recorded with the film')
        else:  # no language in the master: none is shown (old-site language text is not a fact of the atlas)
            raw, lsrc, basis = [], '', ''
        for name in (raw if 'languages' in values else split_langs(raw)):
            a = (next((v for v in AUTH if v['label'] == name), None) if 'languages' in values else ALIAS.get(key(name)))
            label = a['label'] if a else name
            if label in [x['label'] for x in e['languages']]: continue
            e['languages'].append({'label': label, 'as_credited': name, 'glottocode': a['glottocode'] if a else '', 'iso639_3': a['iso639_3'] if a else '',
                                   'match': a['match'] if a else 'not in authority', 'indigenous': (a['indigenous'] == 'yes') if a else None, 'source': lsrc})
            add('language', label, a['glottocode'] if a else '', lsrc, basis + (f'; credited as "{name}"' if a and key(name) != key(label) else ''))
            lang_count[label] += 1
        # Published values take precedence independently of whether a film has
        # theme tags. Legacy fields only fill genuinely empty published fields.
        tags, primary, form, length, tsrc = T['films'].get(fid) or ([], '', '', '', '')
        tags = [] if 'themes' in conflicts else values.get('themes', tags)
        primary = '' if 'primary_theme' in conflicts else values.get('primary_theme', primary)
        e['themes'] = tags
        e['primary_theme'] = primary if primary in tags else None
        e['families'] = sorted({FAMILY[tag] for tag in tags if tag in FAMILY})
        for tag in tags:
            add('theme', tag, FAMILY.get(tag, ''), sources.get('themes', tsrc), 'tagged from a published synopsis' + ('; primary theme' if tag == e['primary_theme'] else ''))
            theme_count[tag] += 1
        for field, legacy in [('form', form), ('length', {'S':'Short','F':'Feature','M':'Mid-length'}.get(length,length))]:
            if field in conflicts:
                continue
            if field in values:
                e[field] = values[field]
                add(field, e[field], '', sources[field], 'recorded in Published')
            elif legacy:
                e[field] = legacy
                add(field, legacy, '', tsrc, 'from the published synopsis')
            # a blank form or length stays blank: it is not guessed from the free-text medium (13 Dec 2026)
        films[fid] = e

# Published film IDs are authoritative; suspected duplicate titles require
# reviewed catalogue corrections rather than automatic title-based merging.
# The total shown on the Languages and Themes pages is the map's own count of films (tools/pages/works.py: co-directed
# credits are one film), so every page gives one figure (John, 7 Dec 2026). Tags stay per film ID, as above.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'pages'))
import works
GROUPS = [g for g in works.group_credits([(f, r) for r in P for f in r['films']]) if any(not works.is_collab(r) for _, r in g['credits'])]
WORKS = len(GROUPS)
def works_with(field): return sum(1 for g in GROUPS if any(films[f['id']][field] for f, _ in g['credits']))
if facet_conflicts:
    print('Published facet conflicts (omitted from work-level indexes):', json.dumps(facet_conflicts, ensure_ascii=False), file=sys.stderr)


os.makedirs(f'{BETA}/data', exist_ok=True)
# The long-form tag exports (film-facets.csv / .json, with a source per value) are no longer published (13 Dec 2026):
# the map reads the compact copy in atlas-data.js, and the sources stay in the private master. --exports <dir> writes them
# for review elsewhere.
EXPORTS = OPT.get('--exports')
for old in ('film-facets.csv', 'film-facets.json'):
    if os.path.exists(f'{BETA}/data/{old}'):
        os.remove(f'{BETA}/data/{old}')
if EXPORTS:
    os.makedirs(EXPORTS, exist_ok=True)
    cols = ['film_id', 'title', 'year', 'field', 'value', 'code', 'source_url', 'basis']
    with open(f'{EXPORTS}/film-facets.csv', 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=cols); w.writeheader(); w.writerows(rows)
lang_rows = []
for a in AUTH:
    lang_rows.append({**a, 'films': lang_count.get(a['label'], 0)})
for label, n in lang_count.items():
    if label not in {a['label'] for a in AUTH}:
        lang_rows.append({'label': label, 'also_credited_as': '', 'glottocode': '', 'glottolog_name': '', 'glottolog_level': '', 'iso639_3': '', 'match': 'not in authority', 'indigenous': '', 'note': 'Add to atlas/master/lists/languages.csv (research repository)', 'films': n})
with open(f'{BETA}/data/languages.csv', 'w', newline='', encoding='utf-8') as fh:
    w = csv.DictWriter(fh, fieldnames=list(lang_rows[0].keys())); w.writeheader(); w.writerows(lang_rows)
doc = {'title': 'Indigenous Cinema Atlas · film facets', 'generated': TODAY, 'license': 'See data.html', 'films_on_public_map': WORKS, 'film_entries': len(films), 'published_field_conflicts': facet_conflicts,
       'fields': {'language': 'Languages spoken in the film; label is the atlas form, as_credited is the wording of the credit; codes from Glottolog (glottocode) and ISO 639-3',
                  'theme': 'Themes from the atlas vocabulary (' + str(sum(map(len, T['families'].values()))) + ' tags in ' + str(len(T['families'])) + ' families), tagged only from a published synopsis whose URL is kept',
                  'form': 'Documentary, Fiction, Animation, Experimental, Hybrid or Music Video', 'length': 'Short, Mid-length, Feature or Series'},
       'vocabularies': {'themes': T['families'], 'forms': ['Documentary', 'Fiction', 'Animation', 'Experimental', 'Hybrid', 'Music Video'],
                        'lengths': ['Short', 'Mid-length', 'Feature', 'Series']},
       'language_authority': {'source': 'Glottolog (glottolog-cldf, fetched ' + TODAY + ')', 'languages': lang_rows}, 'films': films}
if EXPORTS:
    json.dump(doc, open(f'{EXPORTS}/film-facets.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
compact = {fid: {k: v for k, v in {'l': [x['label'] for x in e['languages']], 't': e['themes'], 'p': e['primary_theme'], 'f': e['form'], 'n': e['length']}.items() if v}
           for fid, e in films.items()}
auth = {a['label']: {'g': a['glottocode'], 'i': a['iso639_3'], 'm': a['match'], 'x': a['indigenous'] == 'yes'} for a in AUTH}
open(OPT.get('--js-out', f'{BETA}/facets-data.js'), 'w', encoding='utf-8').write(
    f'/* Built by tools/facets/build.py on {TODAY} from the public records, the theme tagging and the language authority. Edit those, not this file. */\n'
    f'window.ATLAS_FACETS={json.dumps({"films": compact, "families": T["families"], "languages": auth, "titleIndex": unambiguous_titles(films, key)}, ensure_ascii=False, separators=(",", ":"))};\n')

# ---- browse pages, built on the filmmaker directory's own page shell ----
shell = open(f'{BETA}/maker/index.html', encoding='utf-8').read()
head, _rest = shell.split('<main>', 1)
foot = '</main>' + _rest.split('</main>', 1)[1] if '</main>' in _rest else '</main></body></html>'
def page(path, title, desc, body, head_extra=''):
    up = '../' * path.count('/')
    h = re.sub(r'<title>.*?</title>', f'<title>{esc(title)} · Indigenous Cinema Atlas</title>', head, flags=re.S)
    h = re.sub(r'<meta name="description" content="[^"]*"', f'<meta name="description" content="{esc(desc)}"', h)
    if not up: h = h.replace('href="../', 'href="').replace('src="../', 'src="')
    h = re.sub(r'<meta property="og:title" content="[^"]*"', f'<meta property="og:title" content="{esc(title)} · Indigenous Cinema Atlas"', h)
    h = re.sub(r'<meta property="og:description" content="[^"]*"', f'<meta property="og:description" content="{esc(desc)}"', h)
    h = h.replace('</head>', '<style>.facet-list{list-style:none;padding:0;margin:0}.facet-list>li{padding:14px 0;border-bottom:1px solid rgba(30,33,36,.14)}'
                  '.facet-list h2{font:400 22px/1.2 Georgia,serif;margin:0 0 4px}.facet-list .codes{font-size:13px;color:#5d6267}.facet-list ol{margin:8px 0 0;padding-left:18px;font-size:15px}'
                  '.facet-list ol li{margin:3px 0}.jump{display:flex;flex-wrap:wrap;gap:6px 14px;margin:14px 0 6px;font-size:14px}.fam{margin-top:30px}</style>' + head_extra + '</head>')
    open(f'{BETA}/{path}', 'w', encoding='utf-8').write(h + '<main>' + body + (foot if up else foot.replace('href="../', 'href="').replace('src="../', 'src="')))
# each film's title leads to its own page, film/<id>.html (tools/pages/films.py; 27 Dec 2026)
FILM_PAGE = works.film_pages(P)
def film_li(fid, e):
    makers = ', '.join(f'<a href="maker/{esc(m["id"])}.html#{esc(fid)}" translate="no">{esc(m["name"])}</a>' for m in e['makers'])
    return f'<li><cite translate="no">{esc(e["title"])}</cite>{" (" + str(e["year"]) + ")" if e["year"] else ""} · {makers}</li>'
def facet_film(fid, e):
    """A film on the Themes and Languages pages: year column, then the title and the filmmakers (names and titles are not for translating)."""
    makers = ', '.join(f'<a href="maker/{esc(m["id"])}.html#{esc(fid)}" translate="no">{esc(m["name"])}</a>' for m in e['makers'])
    return f'<li><span class="yr">{e["year"] or "—"}</span><span class="ti"><a class="film-link" href="film/{esc(FILM_PAGE.get(fid, fid))}.html"><cite translate="no">{esc(e["title"])}</cite></a><span class="by">{makers}</span></span></li>'
def film_list(fl, at=''):
    """The films in order of year; the first of each decade carries the address its column leads to."""
    out, seen = '', set()
    for fid, e in fl:
        li, d = facet_film(fid, e), e['year'] and e['year'] // 10 * 10
        if d and d not in seen: seen.add(d); li = li.replace('<li>', f'<li id="{at}{d}s" tabindex="-1">', 1)
        out += li
    return out
def decades(fl, lo):
    """Films per decade, from the page's first decade to this one, and how many have no year."""
    c = collections.Counter(e['year'] // 10 * 10 for _, e in fl if e['year'])
    return [c.get(d, 0) for d in range(lo, int(TODAY[:3]) * 10 + 1, 10)], sum(1 for _, e in fl if not e['year'])
def strip(counts):
    """A decade strip: one cell per decade, shaded against the entry's own busiest decade (the count is the number beside it)."""
    mx = max(counts) or 1
    return '<span class="strip" aria-hidden="true">' + ''.join(f'<i style="--a:{0.2 + 0.8 * c / mx:.2f}"></i>' if c else '<i></i>' for c in counts) + '</span>'
def strip_key(lo):
    return f'<p class="strip-key"><span class="strip" aria-hidden="true">{"".join("<i></i>" for _ in range(lo, int(TODAY[:3]) * 10 + 1, 10))}</span>Films by decade, {lo}s–{TODAY[:3]}0s</p>'
def histogram(counts, undated, lo, at=''):
    """One entry's films by decade: a column per decade (height against its busiest), its count and the decade.
    Shown from five dated films on; below that the list's year column says as much. A column leads to the first film of its decade."""
    if sum(counts) < 5:
        return ''
    mx = max(counts) or 1
    col = lambda i, c: f'<span class="v">{c or ""}</span><span class="b" style="--h:{round(100 * c / mx)}"></span><span class="d">{lo + 10 * i}s</span>'
    cols = ''.join(f'<a class="col" href="#{at}{lo + 10 * i}s" title="{c:,} film{"" if c == 1 else "s"} in the {lo + 10 * i}s">{col(i, c)}</a>' if c else f'<span class="col" aria-hidden="true">{col(i, c)}</span>' for i, c in enumerate(counts))
    return f'<nav class="decades" aria-label="Films by decade">{cols}</nav>' + (f'<p class="undated">{undated} undated</p>' if undated else '')
def facet_row(anchor, name, fl, lo):
    """An index entry: name, count and decade strip."""
    return f'<li><a href="#{anchor}"><span class="nm">{esc(name)}</span><span class="n">{len(fl)}</span>{strip(decades(fl, lo)[0])}</a></li>'
# 18 Dec 2026: the page takes its one-entry-at-a-time state before first paint (it used to show every list, then jump when the
# script arrived at the end of a long page), and the row of controls has its place in the page (FACET_BAR) so the index does not move.
# If the script never arrives, the lists are shown again once the page has loaded.
FACET_HEAD = ('<link rel="stylesheet" href="assets/facets-20261123.css?v=4">'
              "<script>(function(){var d=document.documentElement;d.classList.add('facets-js');"
              "addEventListener('load',function(){if(!document.querySelector('.facet-bar .all'))d.classList.remove('facets-js')})})()</script>")
FACET_JS = '<script defer src="assets/facets-20261123.js?v=2"></script>'
FACET_BAR = '<div class="facet-bar" data-early></div>'
by_lang = collections.defaultdict(list)
for fid, e in films.items():
    for x in e['languages']: by_lang[x['label']].append((fid, e))
A = {a['label']: a for a in AUTH}
order = sorted(by_lang, key=lambda l: (not (A.get(l, {}).get('indigenous') == 'yes'), l.lower()))
# Regions, north to south (Greenland in North America). Mexico is named in its own right, not placed in Central America (John, 30 Nov). A language's region is in the
# authority (from Glottolog's countries for it); a language not yet there is placed by its filmmakers' countries.
REGIONS = ['North America', 'Mexico, Central America and the Caribbean', 'South America', 'Asia', 'Australia']
R3 = {**{c: REGIONS[0] for c in 'CAN USA GRL BMU SPM'.split()},
      **{c: REGIONS[1] for c in 'MEX GTM BLZ SLV HND NIC CRI PAN CUB DOM HTI PRI JAM BHS TTO BRB LCA VCT GRD ATG DMA KNA ABW CUW GLP MTQ CYM TCA VGB VIR AIA'.split()},
      **{c: REGIONS[2] for c in 'ARG BOL BRA CHL COL ECU GUY PER PRY SUR URY VEN GUF FLK'.split()},
      **{c: REGIONS[3] for c in 'BGD KHM IND IDN JPN MYS NPL PHL RUS TWN THA'.split()}, 'AUS': REGIONS[4]}
MAKER_COUNTRIES = {r['id']: r.get('countries') or [] for r in P}
def lang_region(l):
    if A.get(l, {}).get('region'):
        return A[l]['region']
    votes = collections.Counter(R3[c] for _, e in by_lang[l] for m in e['makers'] for c in MAKER_COUNTRIES.get(m['id'], []) if c in R3)
    return votes.most_common(1)[0][0] if votes else 'Region not recorded'
LANG_LO = min((e['year'] // 10 * 10 for l in order for _, e in by_lang[l] if e['year']), default=int(TODAY[:3]) * 10)
items = []
for l in order:
    a = A.get(l, {}); codes = []
    if a.get('glottocode'): codes.append(f'<a href="https://glottolog.org/resource/languoid/id/{esc(a["glottocode"])}" rel="noopener">Glottolog {esc(a["glottocode"])}</a>' + (' (language group)' if a.get('glottolog_level') == 'family' else ''))
    if a.get('iso639_3'): codes.append(f'<a href="https://iso639-3.sil.org/code/{esc(a["iso639_3"])}" rel="noopener" title="International language code (ISO 639-3)">ISO code {esc(a["iso639_3"])}</a>')
    if a.get('match') == 'unresolved': codes.append(esc(a.get('note', 'variety not stated in the credit')))
    fl = sorted(by_lang[l], key=lambda x: (x[1]['year'] or 9999, x[1]['title'].lower()))
    items.append((l, f'<li id="{esc(key(l).replace(" ", "-"))}"><h2>{esc(l)}</h2><p class="codes">{len(fl):,} film{"s" if len(fl) != 1 else ""} · {" · ".join(codes)}</p>{histogram(*decades(fl, LANG_LO), LANG_LO, esc(key(l).replace(" ", "-")) + "-")}<ol class="films">{film_list(fl, esc(key(l).replace(" ", "-")) + "-")}</ol></li>'))
n_lang_films = works_with('languages')
ind = [l for l in order if A.get(l, {}).get('indigenous') == 'yes']
page('languages.html', 'Languages', f'Films on the Indigenous Cinema Atlas by the languages spoken in them, with Glottolog and ISO 639-3 codes.',
     f'<h1>Languages</h1>'
     f'<p class="who">{len(ind)} Indigenous languages across {n_lang_films:,} films with a recorded language, of {WORKS:,} films on the public map. Each language links to its Glottolog entry; where a credit names a language group rather than one variety, the group is linked. Languages are recorded only as a film’s credits or synopsis state them. Updated {TODAY}.</p>'
     # the index: Indigenous languages by region, then the other languages in the films; each with its count and decade strip
     + FACET_BAR + f'<div class="facet-index" data-choose="Choose a language" data-all="All languages" data-prev="Previous language" data-next="Next language">'
     + strip_key(LANG_LO)
     + ''.join(f'<section><h2>{esc(g)}</h2><ul>' + ''.join(facet_row(esc(key(l).replace(" ", "-")), l, by_lang[l], LANG_LO) for l in ind if lang_region(l) == g) + '</ul></section>'
               for g in REGIONS + ['Region not recorded'] if any(lang_region(l) == g for l in ind))
     + '<section class="other"><h2>Other languages</h2><ul>' + ''.join(facet_row(esc(key(l).replace(" ", "-")), l, by_lang[l], LANG_LO) for l in order if l not in ind) + '</ul></section></div>'
     # the lists, in the index's order: each region of Indigenous languages, then the other languages
     + ''.join(f'<section class="fam"><h2>{esc(g)}</h2><ul class="facet-list">{"".join(h for l, h in items if l in ind and lang_region(l) == g)}</ul></section>'
               for g in REGIONS + ['Region not recorded'] if any(lang_region(l) == g for l in ind))
     + f'<section class="fam"><h2>Other languages</h2><ul class="facet-list">{"".join(h for l, h in items if l not in ind)}</ul></section><p class="who"><a href="data/languages.csv">Language authority (CSV)</a> · <a href="data.html">About the data</a></p>' + FACET_JS,
     head_extra=FACET_HEAD)
by_theme = collections.defaultdict(list)
for fid, e in films.items():
    for t in e['themes']: by_theme[t].append((fid, e))
THEME_LO = min((e['year'] // 10 * 10 for v in by_theme.values() for _, e in v if e['year']), default=int(TODAY[:3]) * 10)
slug = lambda t: key(t).replace(" ", "-")
n_th = works_with('themes')
# 27 Dec 2026: each theme has its own page, themes/<theme>.html. Themes held all 31 lists at once (1.6 MB, 52,700 elements) to show one.
# themes.html is the index; an old address with a theme after the # is sent to that theme's page before anything is drawn.
ALL = [(fam, t) for fam, tags in T['families'].items() for t in tags if by_theme.get(t)]
def theme_menu(here):
    cols = ''.join(f'<div><h3>{esc(fam)}</h3>' + ''.join(f'<a href="{esc(slug(t))}.html"{" aria-current=true" if t == here else ""}><span>{esc(t)}</span><span class="n">{len(by_theme[t])}</span></a>'
                   for f, t in ALL if f == fam) + '</div>' for fam in T['families'])
    i = [t for _, t in ALL].index(here)
    step = lambda j, arrow, word: (f'<a class="step" href="{esc(slug(ALL[j][1]))}.html" title="{esc(ALL[j][1])}" aria-label="{word}: {esc(ALL[j][1])}">{arrow}</a>' if 0 <= j < len(ALL)
                                   else f'<span class="step" aria-hidden="true">{arrow}</span>')
    return (f'<div class="facet-bar own"><details class="facet-pick"><summary><span>{esc(here)}</span></summary><div>{cols}</div></details>'
            f'{step(i - 1, "←", "Previous theme")}{step(i + 1, "→", "Next theme")}<a class="all" href="../themes.html">All themes</a></div>')
OWN_CSS = '<link rel="stylesheet" href="../assets/facets-20261123.css?v=4">'
PICK_JS = ("<script>document.addEventListener('click',function(e){var d=document.querySelector('.facet-pick');if(d.open&&!d.contains(e.target))d.open=false});"
           "document.addEventListener('keydown',function(e){var d=document.querySelector('.facet-pick');if(e.key==='Escape'&&d.open){d.open=false;d.firstChild.focus()}})</script>")
os.makedirs(f'{BETA}/themes', exist_ok=True)
kept = set()
for fam, t in ALL:
    fl = sorted(by_theme[t], key=lambda x: (x[1]['year'] or 9999, x[1]['title'].lower()))
    kept.add(slug(t) + '.html')
    page(f'themes/{slug(t)}.html', t, f'{len(fl):,} films on the Indigenous Cinema Atlas under {t}, by year.',
         theme_menu(t) + f'<article class="theme"><h1>{esc(t)}</h1><p class="codes">{len(fl):,} film{"s" if len(fl) != 1 else ""}</p>{histogram(*decades(fl, THEME_LO), THEME_LO)}'
         f'<ol class="films">{film_list(fl).replace('href="maker/', 'href="../maker/').replace('href="film/', 'href="../film/')}</ol></article>' + PICK_JS, head_extra=OWN_CSS)
# A theme's earlier names (beta/assets/theme-names.js): each keeps an address that leads to the theme as it is called now.
NAMES = json.loads(re.search(r'ATLAS_THEME_NAMES=(\{.*?\});', open(f'{BETA}/assets/theme-names.js', encoding='utf-8').read(), re.S).group(1))
OLD = {}
for old, now in NAMES.items():
    if now not in FAMILY: sys.exit(f'theme-names.js: “{old}” leads to “{now}”, which is not a theme')
    if by_theme.get(now) and slug(old) + '.html' not in kept: OLD[slug(old)] = slug(now)
for old, now in OLD.items():
    kept.add(old + '.html')
    t = next(t for _, t in ALL if slug(t) == now)
    open(f'{BETA}/themes/{old}.html', 'w', encoding='utf-8').write(
        f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>{esc(t)} · Indigenous Cinema Atlas</title>'
        f'<link rel="canonical" href="{BASE}/themes/{now}.html"><meta http-equiv="refresh" content="0; url={now}.html">'
        f'<script>location.replace("{now}.html"+location.hash)</script></head><body><p>This theme is now called <a href="{now}.html">{esc(t)}</a>.</p></body></html>\n')
for old_page in os.listdir(f'{BETA}/themes'):
    if old_page not in kept: os.remove(f'{BETA}/themes/{old_page}')
page('themes.html', 'Themes', f'Films on the Indigenous Cinema Atlas by theme: {len(ALL)} themes in {len({f for f, _ in ALL})} families, each tagged from a published synopsis.',
     f'<h1>Themes</h1>'
     f'<p class="who">There are {n_th:,} of {WORKS:,} films tagged with a theme or themes so far, each from a published synopsis, with its source and link. While a film can carry several themes, its primary theme is listed first in the data. Updated {TODAY}.</p>'
     # the index: the five families, each theme with its count and decade strip
     + '<div class="facet-index">' + strip_key(THEME_LO) + ''.join(
         f'<section><h2>{esc(fam)}</h2><ul>' + ''.join(facet_row(esc(slug(t)), t, by_theme[t], THEME_LO).replace('href="#' + esc(slug(t)) + '"', f'href="themes/{esc(slug(t))}.html"') for t in tags if by_theme.get(t)) + '</ul></section>'
         for fam, tags in T['families'].items()) + '</div>'
     + '<p class="who"><a href="data.html">About the data</a></p>',
     head_extra='<link rel="stylesheet" href="assets/facets-20261123.css?v=4">'
     + "<script>(function(){var h=decodeURIComponent(location.hash.slice(1));if(" + json.dumps(sorted([slug(t) for _, t in ALL] + list(OLD))) + ".indexOf(h)>=0)location.replace('themes/'+h+'.html')})()</script>")
print(f'films {WORKS} (facet entries {len(films)}) | with language {n_lang_films} | Indigenous languages {len(ind)} | with themes {n_th} | facet rows {len(rows)} | languages not in authority: {[l for l in lang_count if l not in A]}')
