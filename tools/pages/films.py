"""A permanent page for every film: <out>/film/<film id>.html (27 Dec 2026). A film is what every page counts as one (works.py), so credits
kept under two ids share one page, and the other id's address sends readers on to it.
Run after build.py (it borrows the shell of <out>/maker/index.html and adds to <out>/sitemap.xml). Styles: <out>/assets/film.css.
usage: python3 tools/pages/films.py public.json <beta dir> <site base url>"""
import sys, os, re, json, html, hashlib, datetime, collections
from urllib.parse import urlparse, quote
import works
from titles import split_title
from schema import search_key as key   # works.py puts tools/atlas on the path

data = json.load(open(sys.argv[1], encoding='utf-8')); out = sys.argv[2]; BASE = sys.argv[3].rstrip('/')
ON_WATCH = works.on_watch(out)
esc = lambda s: html.escape(str(s or ''), quote=True)
SITE = 'Indigenous Cinema Atlas: Abya Yala and Turtle Island'
COLLAB = 'Collaborator (Non-Indigenous)'
DIR = os.path.join(out, 'film'); os.makedirs(DIR, exist_ok=True)
host = lambda u: re.sub(r'^www\.', '', urlparse(u).netloc)
slug = lambda t: key(t).replace(' ', '-')

# the shell: the filmmakers' A–Z page's, with its own <style> replaced by one shared file
CSS_V = hashlib.sha1(open(os.path.join(out, 'assets', 'film.css'), 'rb').read()).hexdigest()[:8]
shell = open(os.path.join(out, 'maker', 'index.html'), encoding='utf-8').read().split('<main>', 1)[0]
shell = re.sub(r'<style>.*?</style>', f'<link rel="stylesheet" href="../assets/film.css?v={CSS_V}">', shell, count=1, flags=re.S)
if 'assets/counter.js' not in shell:
    shell = shell.replace('</head>', '<script defer src="../assets/counter.js"></script>\n</head>', 1)
START, REST = re.split(r'<title>.*?</title>', shell, maxsplit=1, flags=re.S)
REST = re.sub(r'<meta (?:name="description"|property="og:[a-z_:]+"|name="twitter:card")[^>]*>', '', REST)
ICON, REST = re.match(r'(.*?</head>)(.*)', REST, re.S).groups()

themes_made = {f[:-5] for f in os.listdir(os.path.join(out, 'themes'))}
languages_made = set(re.findall(r'<li id="([^"]+)"><h2>', open(os.path.join(out, 'languages.html'), encoding='utf-8').read()))

groups = works.group_credits([(f, r) for r in data for f in r['films']])
first = lambda g, k: next((f[k] for f, _ in g['credits'] if f.get(k)), None)
class Film: pass
FILMS, by_person = [], collections.defaultdict(list)
for g in groups:
    x = Film(); x.g = g; x.id = g['ids'][0]; x.year = g['year'] if isinstance(g['year'], int) else None
    x.title = g['credits'][0][0]['title']; x.main, x.second = split_title(x.title)
    x.people = {r['id']: r for _, r in g['credits']}
    FILMS.append(x)
    for rid in x.people: by_person[rid].append(x)
by_year = lambda x: (x.year or 9999, key(x.title), x.id)

def title_html(x): return f'{esc(x.main)}<small>{esc(x.second)}</small>' if x.second else esc(x.main)
def names(rs, most=99):
    n = [r['name'] for r in rs]
    if len(n) > most: return ', '.join(n[:most]) + f' and {len(n) - most} others'
    return ' and '.join([', '.join(n[:-1]), n[-1]]) if len(n) > 1 else n[0]
def names_html(rs, most=99):
    """The same list for the page: the names are not for translating, "and" and "and 5 others" are."""
    n = [r['name'] for r in rs]
    if len(n) > most: return ', '.join(f'<span translate="no">{esc(v)}</span>' for v in n[:most]) + f' <span>and {len(n) - most} others</span>'
    return works.names_html(n)
def row(x, of=None):
    with_ = [r for i, r in x.people.items() if i != of]
    by = ('' if of is None else '<span>with</span> ') + names_html(with_, 3) if with_ else ''
    return f'<li><span>{x.year or ""}</span><span><a href="{x.id}.html" translate="no">{esc(x.main)}</a>{f"<small>{by}</small>" if by else ""}</span></li>'

SHOWN = 10    # a page lists this many of the same people's films, the nearest in years; the filmmaker's own page has them all
def near(x, others):
    if len(others) <= SHOWN: return sorted(others, key=by_year)
    return sorted(sorted(others, key=lambda o: (abs((o.year or 0) - (x.year or 9999)), by_year(o)))[:SHOWN], key=by_year)

def role_of(credit, here):
    """The credit in the fewest words this page needs. Everyone who made the film already stands in the list, so "with …"
    names only those who have no line of their own; how a source worded the credit stays on the filmmaker's page.
    Gives the role, what a source adds to it, and the names that follow "with"."""
    c = works.public_credit(credit)
    base, dot, d = c.partition(' · ')
    if base in ('Other role', 'Crew') and d:
        d = re.sub(r'\s*\(.*', '', d); return d[:1].upper() + d[1:], '', ()
    if dot: return base, d if re.match(r'(made by|created with)\b', d) else '', ()
    base, with_, d = c.partition(' with ')
    if not with_: return c, '', ()
    seen = {key(n) for n in here}
    rest = [n for n in re.split(r',\s+and\s+|,\s+|\s+and\s+', re.sub(r'\s*\([^)]*\)|;.*', '', d)) if n.strip() and n != 'others' and key(n) not in seen]
    return base, '', tuple(rest)
def role_html(role, more, with_):
    """Each part in its own place, so the role and "with" are read in the reader's language and the names are left alone."""
    return f'<span>{esc(role)}</span>' + (f' · {esc(more)}' if more else '') + (f' <span>with</span> {works.names_html(with_)}' if with_ else '')

def person(x, r):
    credits = [f['credit'] for f, q in x.g['credits'] if q['id'] == r['id']]
    here = [q['name'] for q in x.people.values()]
    role = ', '.join(role_html(*c) for c in dict.fromkeys(c for c in (role_of(c, here) for c in credits) if c[0]))
    as_is = lambda v: f'<span translate="no">{esc(v)}</span>' if v else ''   # a people's name, as recorded
    if works.is_collab(r):
        w = ' · '.join(dict.fromkeys(v.strip() for v in (r.get('nation') or '', r.get('community') or '') if v.strip()))
        of = COLLAB + (', works with ' + as_is(w) if w else '')
    else:
        of = as_is(r['nation']) + (' (ancestral affiliation unverified)' if r.get('unverified') else '')
    return (f'<li><a href="../maker/{esc(r["id"])}.html" translate="no">{esc(r["name"])}</a>' + (f' <span class="role">{role}</span>' if role else '')
            + (f'<span class="nation">{of}</span>' if of else '') + '</li>')

def write(name, text):
    p = os.path.join(DIR, name)
    open(p, 'w', encoding='utf-8').write(text)

def make(x):
    g = x.g; people = list(x.people.values()); url = f'{BASE}/film/{x.id}.html'
    image, page_of_image = next(((f['image'], f['imagePage']) for f, _ in g['credits'] if f['image']), ('', ''))
    minutes = first(g, 'minutes')
    length = f'{max(1, round(minutes)):,} min' if minutes else first(g, 'length')
    form = first(g, 'form') or next((f['medium'] for f, _ in g['credits'] if f['medium'] and f['medium'] != 'Film'), '')
    langs = list(dict.fromkeys(l for f, _ in g['credits'] for l in f.get('languageLabels') or []))
    themes = list(dict.fromkeys(t for f, _ in g['credits'] for t in f['themes']))
    themes_from = next((f['themeSource'] for f, _ in g['credits'] if f['themes'] and f.get('themeSource')), '')
    watch = list(dict.fromkeys(w for f, _ in g['credits'] for w in f['watch']))
    globe = next((f['id'] for f, r in g['credits'] if r['lands']), '')
    lang = lambda l: f'<a href="../languages.html#{esc(slug(l))}">{esc(l)}</a>' if slug(l) in languages_made else esc(l)
    none = '<span class="none">Not recorded</span>'
    facts = [('Year', f'{x.year}' if x.year else none), ('Length', esc(length) if length else none)] + ([('Genre', ', '.join(f'<span>{esc(v)}</span>' for v in form.split('; ')))] if form else []) \
        + [('Language' if len(langs) == 1 else 'Languages', ', '.join(map(lang, langs)) or none)]
    corrections = lambda about, kind='': (f'../corrections.html?about={quote(about)}&film={x.id}&maker={quote(people[0]["id"])}' + (f'&kind={quote(kind)}' if kind else '') + f'&page={quote(url, safe="")}')
    if image:
        src = image if re.match(r'https?:|/', image) else '../' + image
        pic = f'<img src="{esc(src)}" alt="{esc(x.title)}" referrerpolicy="no-referrer" onerror="this.closest(\'.film\').classList.add(\'bare\')">'
        still = (f'<figure>{pic}' + (f'<figcaption><a href="{esc(page_of_image)}" target="_blank" rel="noopener">Image · {esc(host(page_of_image))} ↗</a></figcaption>' if page_of_image else '') + '</figure>')
    else: still = ''
    size = len(x.main); cls = ' class="xl"' if size > 110 else ' class="l"' if size > 48 else ' class="m"' if size > 24 else ''
    # A film that is on the Watch page is watched there first; its outside pages follow, named by their site alone (1 Jan 2027).
    here = next((i for i in g['ids'] if i in ON_WATCH), '')
    acts = ([f'<a class="primary" href="../watch.html#{here}">Watch</a>'] + [f'<a href="{esc(w)}" target="_blank" rel="noopener">{esc(host(w))} ↗</a>' for w in watch] if here
            else [f'<a class="primary" href="{esc(w)}" target="_blank" rel="noopener">Watch · {esc(host(w))} ↗</a>' for w in watch])
    if globe: acts.append(f'<a href="../?film={globe}&amp;open=film">On the globe</a>')
    acts.append(f'<a href="../?menu=collection&amp;add={globe or x.id}">Add to Playlist</a>')
    also = f' data-also="{" ".join(g["ids"][1:])}"' if g['ids'][1:] else ''   # saved elsewhere under its other id, it is saved here
    acts.append(f'<button type="button" class="scr" data-screen data-fid="{x.id}"{also} data-rid="{esc(people[0]["id"])}" data-title="{esc(x.title)}" data-year="{x.year or ""}" data-maker="{esc(", ".join(r["name"] for r in people))}" data-page="{x.id}.html" data-watch="{esc(watch[0] if watch else "")}">Save</button>')
    body = [f'<p class="crumb"><a href="../indexes.html#films">Films A–Z</a></p><article class="film{"" if image else " bare"}">{still}<h1{cls} translate="no">{title_html(x)}</h1><div class="told">'
            f'<ul class="people">{"".join(person(x, r) for r in people)}</ul>'
            f'<dl>{"".join(f"<div><dt>{k}</dt><dd>{v}</dd></div>" for k, v in facts)}</dl>']
    if themes:
        body.append('<p class="themes">' + ' '.join(f'<a href="../themes/{slug(t)}.html">{esc(t)}</a>' if slug(t) in themes_made else f'<span>{esc(t)}</span>' for t in themes) + '</p>')
    body.append(f'<div class="actions">{"".join(acts)}</div></div></article>')
    # films two or more of these people made together, then the rest of what each has made, by year
    together = []
    if len(people) > 1:
        seen = collections.Counter(o.id for rid in x.people for o in by_person[rid])
        together = [o for o in {o.id: o for rid in x.people for o in by_person[rid]}.values() if o is not x and seen[o.id] > 1]
        if together:
            lead = 'Also made together' if len(people) == 2 else 'Also made together, by two or more of them'
            body.append(f'<section class="also"><h2>{lead}</h2><ol>{"".join(row(o) for o in near(x, together))}</ol>'
                        + (f'<p class="all">{SHOWN} of {len(together)} films, the nearest in years</p>' if len(together) > SHOWN else '') + '</section>')
    shared = {o.id for o in together}
    rest = {o.id: o for rid in x.people for o in by_person[rid] if o is not x and o.id not in shared}
    if rest:
        near_rest = near(x, list(rest.values()))
        one = people[0]['id'] if len(people) == 1 else None
        body.append(f'<section class="also"><h2>{"Other films by " + esc(people[0]["name"]) if one else "Other films by the same people"}</h2><ol>{"".join(row(o, one) for o in near_rest)}</ol>')
        if len(rest) > SHOWN:
            many = sorted((r for r in people if len(by_person[r['id']]) > 1), key=lambda r: -len(by_person[r['id']]))[:4]
            body.append('<p class="all">' + ' '.join(f'<a href="../maker/{esc(r["id"])}.html">All {len(by_person[r["id"]]):,} films by {esc(r["name"])}</a>' for r in many) + '</p>')
        body.append('</section>')
    used = {}
    for what, u in [('credit', f['source']) for f, _ in g['credits']] + [('topics', themes_from)] + [('languages', f.get('languageSource') if langs else '') for f, _ in g['credits']] + [('image', page_of_image)]:
        if u and re.match(r'https?://', u): used.setdefault(u, dict())[what] = 1
    if used:
        body.append('<h2>Sources</h2><ul class="src">' + ''.join(f'<li><a href="{esc(u)}" target="_blank" rel="noopener">{esc(host(u))} ↗</a> · {esc(", ".join(w))}</li>' for u, w in used.items()) + '</ul>')
    body.append(f'<h2 id="cite">Cite this page</h2><div class="cite"><p id="mla-{x.id}" translate="no">“<i>{esc(x.title)}</i>{"" if re.search(r"[?!.…]$", x.title) else "."}” <i>{SITE}</i>, created by John Kennedy Godoy, University of Colorado Boulder, 2026, '
                f'<span data-url>{esc(re.sub("^https?://", "", url))}</span>.<span data-accessed></span></p><button type="button" data-cite-page>Copy</button></div>'
                f'<p class="note" style="display:flex;flex-wrap:wrap;gap:0 20px"><a href="{esc(corrections(x.title + " — " + names(people, 3)))}">Request a correction or withdrawal</a>'
                + (f'<a href="{esc(corrections(x.title + ": topics", "film’s details"))}">Question a topic</a>' if themes else '') + f'</p><script defer src="../assets/screening.js"></script>')
    # what a shared link shows
    head = f'{x.title}{f" ({x.year})" if x.year else ""} · Indigenous Cinema Atlas'
    lead = 'With' if all(re.match(r'(other role|crew)\b', f['credit'] or '', re.I) for f, _ in g['credits']) else 'By'   # a producer alone did not make the film "by" themself
    desc = (f'{lead} {names(people, 3)}' + (f' ({people[0]["nation"]})' if len(people) == 1 and people[0]['nation'] and not works.is_collab(people[0]) else '') + '. '
            + ''.join(v + '. ' for v in (', '.join(v for v in (form, length) if v), ', '.join(langs)) if v) + 'A film on the Indigenous Cinema Atlas.')
    own = image.startswith('assets/film-images/')
    ld = {'@context': 'https://schema.org', '@type': 'Movie', 'name': x.title, 'url': url, 'dateCreated': str(x.year) if x.year else None,
          'director': [{'@type': 'Person', 'name': r['name']} for r, c in ((r, next(f['credit'] for f, q in g['credits'] if q['id'] == r['id'])) for r in people) if re.match(r'(co-)?director|filmmaker|collective', c, re.I)][:20] or None}
    ld = json.dumps({k: v for k, v in ld.items() if v}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    meta = (f'<title>{esc(head)}</title><meta name="description" content="{esc(desc)}"><link rel="canonical" href="{esc(url)}">'
            f'<meta property="og:type" content="video.movie"><meta property="og:url" content="{esc(url)}"><meta property="og:title" content="{esc(head)}"><meta property="og:description" content="{esc(desc)}">'
            f'<meta property="og:image" content="{esc(BASE + "/" + (image if own else "assets/og-title-card.jpg"))}"><meta name="twitter:card" content="{"summary" if own else "summary_large_image"}">'
            f'<script type="application/ld+json">{ld}</script>')
    main = f'<main>{"".join(body)}</main>'
    write(x.id + '.html', START + meta + ICON + REST + main + '</body></html>')
    return len((meta + main).encode())

def forward(old, new, name):
    write(old + '.html', '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Moved · Indigenous Cinema Atlas</title>'
          f'<link rel="canonical" href="{BASE}/film/{new}.html"><meta http-equiv="refresh" content="0; url={new}.html"></head>'
          f'<body><p>This page has moved: <a href="{new}.html">{esc(name)}</a>.</p></body></html>\n')

sizes = sorted((make(x), x.id) for x in FILMS)
live = {x.id: x for x in FILMS}
pages = {i: x for x in FILMS for i in x.g['ids']}
for i, x in pages.items():
    if i != x.id: forward(i, x.id, x.title)
# An address once given is kept: a film filed under a new id forwards to it; one no longer on the atlas says only that.
import ids as IDS
former = IDS.read_js(os.path.join(out, 'ids-data.js')) if os.path.exists(os.path.join(out, 'ids-data.js')) else {}
gone = 0
for fn in sorted(os.listdir(DIR)):
    i = fn[:-5] if fn.endswith('.html') else ''
    if not i or i in pages: continue
    if former.get(i) in pages: forward(i, pages[former[i]].id, pages[former[i]].title); continue
    write(fn, '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not on the atlas · Indigenous Cinema Atlas</title></head>'
          '<body style="font:16px/1.5 Georgia,serif;max-width:36rem;margin:12vh auto;padding:0 1.2rem;color:#1d2a30"><p>This film is not on the atlas at present.</p>'
          '<p><a href="../indexes.html#films">Films A–Z</a> · <a href="../">Open the atlas</a></p></body></html>\n')
    gone += 1
sm = os.path.join(out, 'sitemap.xml'); t = open(sm, encoding='utf-8').read()
t = re.sub(r'<url><loc>[^<]*/film/[^<]*</loc><lastmod>[^<]*</lastmod></url>', '', t)
open(sm, 'w', encoding='utf-8').write(t.replace('</urlset>', ''.join(f'<url><loc>{BASE}/film/{i}.html</loc><lastmod>{datetime.date.today()}</lastmod></url>' for i in sorted(live)) + '</urlset>'))
print(f'film pages {len(live):,} (+ {len(pages) - len(live)} other ids forwarded{f", {gone} no longer on the atlas" if gone else ""}); a page\'s own words: median {sizes[len(sizes) // 2][0]:,} bytes, largest {sizes[-1][0]:,} ({sizes[-1][1]})')
