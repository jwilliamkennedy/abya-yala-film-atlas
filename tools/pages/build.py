"""Generate permanent pages: <out>/maker/<record id>.html for every filmmaker on the public map, <out>/maker/index.html (A–Z),
and <out>/sitemap.xml. usage: build.py public.json <beta dir> <site base url>"""
import json, sys, html, re, os, unicodedata, datetime
from urllib.parse import urlparse, quote
data = json.load(open(sys.argv[1])); out = sys.argv[2]; BASE = sys.argv[3].rstrip('/')
os.makedirs(os.path.join(out, 'maker'), exist_ok=True)
esc = lambda s: html.escape(str(s or ''), quote=True)
TODAY = datetime.date.today()
SITE = 'Indigenous Cinema Atlas: Abya Yala and Turtle Island'

def sortkey(s):
    return re.sub(r'^[^a-z0-9]+', '', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower())

CSS = '''
:root{--ink:#1c2730;--muted:#56636d;--accent:#3f5466;--line:rgba(28,39,48,.15);--bg:#eceef0;--card:#e4e5e6;--serif:var(--ui-serif,Georgia,serif);--sans:var(--ui-sans,system-ui,sans-serif)}
@media (prefers-color-scheme:dark){:root{--ink:#efe6d2;--muted:#a9b3c8;--accent:#e9d9ad;--line:rgba(233,217,173,.22);--bg:#0e1729;--card:#15213a}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink)}body{font:400 16px/1.6 var(--sans)}
a{color:var(--accent);text-decoration:none;border-bottom:1px solid var(--line)}a:hover,a:focus-visible{border-color:var(--accent)}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 24px;padding:20px clamp(16px,4vw,48px);border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px;font:400 24px/1.1 var(--serif);color:var(--ink);border:0}.brand img{width:28px;height:28px}
.brand small{display:block;font:500 11px/1.4 var(--sans);letter-spacing:.16em;text-transform:uppercase;color:var(--muted);margin-top:4px}
nav.primary{display:flex;flex-wrap:wrap;gap:4px 20px}nav.primary a{color:var(--ink);border:0;font-size:15px;padding:6px 0}
main{max-width:860px;margin:0 auto;padding:30px clamp(16px,4vw,32px) 64px}
.crumb{font-size:13px;color:var(--muted);margin:0}h1{font:400 clamp(30px,4vw,42px)/1.12 var(--serif);margin:6px 0 6px}
.who{font-size:17px;margin:0}.lands{color:var(--muted);font-size:14px;margin:4px 0 0}.aka{color:var(--muted);font-size:14px;margin:2px 0 0}.unverified{font-size:15px;margin:8px 0 0;padding:6px 10px;border-left:3px solid var(--muted);color:var(--muted)}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 6px}.actions a,.actions button{font:inherit;font-size:14px;min-height:34px;padding:5px 14px;border:1px solid var(--line);border-radius:999px;background:transparent;color:var(--ink);cursor:pointer;display:inline-flex;align-items:center}
.actions .primary{background:var(--ui-accent,#3d6178);color:var(--ui-accent-ink,#fff);border-color:var(--ui-accent,#3d6178)}
h2{font:400 24px/1.2 var(--serif);margin:32px 0 8px}h2 small{font:13px var(--sans);color:var(--muted)}
ol.films{list-style:none;margin:0;padding:0}ol.films li{display:grid;grid-template-columns:120px 1fr;gap:4px 16px;padding:14px 0;border-bottom:1px solid var(--line);scroll-margin-top:16px}
ol.films li:target{background:var(--card)}.thumb{width:120px;aspect-ratio:16/10;object-fit:cover;background:var(--card);border-radius:3px;display:block}
.noimg{width:120px;aspect-ratio:16/10;background:var(--card);border-radius:3px;display:flex;align-items:center;justify-content:center;font:28px var(--serif);color:var(--muted)}
.ft{font:400 19px/1.3 var(--serif);margin:0;overflow-wrap:anywhere}.ft small{font:13px var(--sans);color:var(--muted);margin-left:8px}.tags{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 0}.tags span{font-size:12px;border:1px solid var(--line);border-radius:999px;padding:1px 8px;color:var(--muted)}.thumbln{border:0;display:block}.fm{font-size:14px;color:var(--muted);margin:2px 0 0}.fl{font-size:13px;margin:4px 0 0;display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center}.scr{font:inherit;font-size:12px;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:1px 10px;cursor:pointer}.scr[aria-pressed=true]{background:var(--ui-accent,#3d6178);color:var(--ui-accent-ink,#fff)}
ul.src{padding-left:18px;font-size:14px}ul.src li{margin:4px 0}
.cite{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:12px 16px;font-size:14px}.cite p{margin:6px 0}.cite b{font-weight:600}
.cite button{font:inherit;font-size:12px;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:2px 10px;cursor:pointer;margin-left:6px}
.note{color:var(--muted);font-size:14px;margin-top:28px}
.az{display:flex;flex-wrap:wrap;gap:4px;margin:12px 0 4px}.az a{min-width:30px;text-align:center;padding:4px 6px;border:1px solid var(--line);border-radius:4px;font-size:14px}
ul.dir{list-style:none;padding:0;margin:0;columns:2 280px;column-gap:28px}ul.dir li{break-inside:avoid;padding:5px 0;border-bottom:1px solid var(--line)}ul.dir small{display:block;color:var(--muted);font-size:13px}
#q{width:100%;font:inherit;padding:9px 12px;border:1px solid var(--line);border-radius:4px;background:transparent;color:var(--ink);margin:10px 0}
.collab{display:inline-block;margin:0 0 4px;padding:1px 7px;border-radius:2px;background:#d9a25a;color:#1b1a14;font:600 11px/1.6 var(--sans);letter-spacing:.08em;text-transform:uppercase}
main.is-collaborator .who{border-left:4px solid #d9a25a;padding-left:10px}ul.dir li.is-collaborator{border-left:4px solid #d9a25a;padding-left:8px}ul.dir small .collab{font-size:10px;margin:0 6px 0 0;padding:0 5px}
@media (max-width:560px){ol.films li{grid-template-columns:88px 1fr}.thumb,.noimg{width:88px}}
'''
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'atlas'))
from schema import INTERNAL_WORDS_PAGE as INTERNAL, search_key  # noqa: E402
import works  # noqa: E402
ON_WATCH = works.on_watch(out)
from works import public_credit  # noqa: E402
FILM_PAGE = works.film_pages(data)   # each film has its own page, film/<id>.html (films.py)

# 27 Dec 2026: what a filmmaker's page names can be pressed. A land opens on the Atlas, a theme or a language on its own page, a co-director on theirs.
slug = lambda t: search_key(t).replace(' ', '-')
def land_href(i): return f'../?land={quote(i)}'
def as_is(v): return f'<span translate="no">{esc(v)}</span>' if v else ''   # a name as recorded: not for translating
def lands_line(r):
    out = []
    for l in r.get('landRefs') or [{'name': n, 'id': ''} for n in r['lands']]:
        name, kind = re.fullmatch(r'(.*?)( \((?:Land|People|Language)\))?', l['name'], re.S).groups()
        out.append((f'<a href="{esc(land_href(l["id"]))}" translate="no">{esc(name)}</a>' if l['id'] else as_is(name)) + esc(kind or ''))
    return ', '.join(out)
def words(s): return {w for w in search_key(s).split() if len(w) > 3 and w not in ('nation', 'nations', 'first', 'people', 'peoples', 'land', 'language', 'tribe', 'indigenous', 'community', 'from', 'filmmaker', 'pueblo', 'pueblos', 'reserve', 'north', 'south', 'east', 'west', 'upper', 'river')}
def people_html(r):
    """The affiliation as recorded. With one land on the atlas the whole of it opens that land; with several, each people named opens the land that
    carries its name, and a people none of them names stays plain (nothing is guessed)."""
    refs = [l for l in r.get('landRefs') or [] if l['id']]
    if not r['nation'] or not refs: return esc(r['nation'])
    a = lambda i, t: f'<a href="{esc(land_href(i))}">{esc(t)}</a>'
    if len({l['id'] for l in refs}) == 1: return a(refs[0]['id'], r['nation'])
    out = []
    for part in re.split(r'(\s*[;/,&]\s*|\s+and\s+|\s*[()]\s*)', r['nation']):
        w = words(part)
        hit = [l for l in refs if w & words(l['name'])]
        hit.sort(key=lambda l: (-len(w & words(l['name'])), len(words(l['name']))))
        out.append(a(hit[0]['id'], part) if hit else esc(part))
    return ''.join(out)
# Who else directed each film: the credits the Atlas itself counts as one film (tools/pages/works.py)
WITH = {}
for g in works.group_credits([(f, r) for r in data for f in r['films']]):
    people = list({r['id']: r for _, r in g['credits']}.values())
    for f, r in g['credits']: WITH[(r['id'], f['id'])] = [x for x in people if x['id'] != r['id']]
def role_html(r, f):
    """The credit, with each co-director's name leading to their page: the names the credit already carries where they stand, any others after it.
    The role, "with" and "and" each stand alone so the interface can say them in the reader's language; names and a source's own words are left as they are."""
    base, sep, rest = re.match(r'(.*?)( with | · |$)(.*)', public_credit(f['credit']), re.S).groups()
    if base in ('Other role', 'Crew') and sep == ' · ' and rest.strip():   # the role itself, as the film's page says it: "Producer", not "Other role · Producer"
        d = re.sub(r'\s*\(.*', '', rest, flags=re.S).strip(); base, sep, rest = (d[:1].upper() + d[1:], '', '') if d else (base, sep, rest)
    others, more = WITH.get((r['id'], f['id']), []), []
    link = lambda x: f'<a href="{esc(x["id"])}.html" translate="no">{esc(x["name"])}</a>' + (f' <span class="ctag">{COLLAB}</span>' if is_collab(x) else '')
    named = lambda x: r'(?<![\w>])' + re.escape(esc(x['name'])) + r'(?![\w<])'
    # "with A, B and C": a plain list of names, when the credit writes it just so and no name there is only part of a longer one
    names = sep == ' with ' and not re.search(r'[;·(]', rest) and [n for n in re.split(r',\s+and\s+|,\s+|\s+and\s+', rest) if n.strip()]
    if names and (rest != ' and '.join([', '.join(names[:-1]), names[-1]] if len(names) > 1 else names) or any(re.search(named(x), esc(rest)) and x['name'] not in names for x in others)): names = []
    if names:
        more = [link(x) for x in others if x['name'] not in names]
        role = works.names_html(names, lambda n: next((link(x) for x in others if x['name'] == n), None))
    else:
        role = esc(rest)
        for x in others:
            if re.search(named(x), role): role = re.sub(named(x), lambda m: link(x), role, count=1)
            else: more.append(link(x))
        if sep == ' · ': role = f'<span>{role}</span>'
    role = (f'<span>{esc(base)}</span>' if base else '') + (sep.replace('with', '<span>with</span>') + role if sep else '')
    return ' · '.join(x for x in [role, f'<span>with</span> {", ".join(more)}' if more else ''] if x)

def header(depth):
    up = '../' * depth
    return (f'<header><a class="brand" href="{up}./"><img src="{up}assets/icon-1107.svg" alt=""><span>Indigenous Cinema Atlas<small>Abya Yala and Turtle Island</small></span></a>'
            f'<nav class="primary" aria-label="Explore the atlas"><a href="{up}about.html">About</a><a href="{up}./">Map</a>'
            f'<a href="{up}watch.html">Watch</a><a href="{up}screening.html" data-screen-count>Saved</a></nav></header>')

def page(title, desc, body, depth, extra_head=''):
    up = '../' * depth
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">'
            f'<title>{esc(title)}</title><meta name="description" content="{esc(desc)}"><link rel="icon" href="{up}assets/icon-title-card.svg" type="image/svg+xml">'
            f'<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">{extra_head}<style>{CSS}</style></head><body>{header(depth)}<main>{body}</main></body></html>')

CITE_JS = '''<script>(()=>{const u=location.href.split('#')[0],d=new Date(),M=['Jan.','Feb.','Mar.','Apr.','May','June','July','Aug.','Sept.','Oct.','Nov.','Dec.'];
for(const e of document.querySelectorAll('[data-url]'))e.textContent=u.replace(/^https?:\\/\\//,'');for(const e of document.querySelectorAll('[data-urlfull]'))e.textContent=u;
for(const e of document.querySelectorAll('[data-acc]'))e.textContent=d.getDate()+' '+M[d.getMonth()]+' '+d.getFullYear();
for(const b of document.querySelectorAll('[data-copy]'))b.onclick=async()=>{const t=document.getElementById(b.dataset.copy).innerText.trim();try{await navigator.clipboard.writeText(t);b.textContent='Copied';}catch{b.textContent='Select to copy';}};
const ris=document.getElementById('ris');if(ris){ris.onclick=()=>{const t=ris.dataset.ris.replace('{URL}',u).replace('{Y}',d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate());const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'application/x-research-info-systems'}));a.download=ris.dataset.name+'.ris';a.click();};}})();</script>'''

# A non-Indigenous director credited with a named Indigenous community (John, 1 Dec 2026): listed with a label, never counted as an Indigenous filmmaker.
COLLAB = 'Collaborator (Non-Indigenous)'
def is_collab(r): return str(r.get('entity') or '').lower().startswith('collaborator')
def part_of(credit):
    """What the page tells search engines this person did on a film: a producer is not named as its director."""
    c = credit if re.match(r'(other role|crew)\b', credit, re.I) else credit.split(' — ')[0]
    c = '' if re.search('assistant director', c, re.I) else re.sub(r'^.*? — |[;(].*', '', c)
    return 'director' if re.search('direct|filmmaker', c, re.I) else 'producer' if re.search('produc', c, re.I) else 'author' if re.search('writ', c, re.I) else 'contributor'
def works_with(r): return ' · '.join(dict.fromkeys(x.strip() for x in [r.get('nation') or '', r.get('community') or ''] if x.strip()))

pages = []
for r in data:
    films = sorted(r['films'], key=lambda f: (f['year'] or 9999, sortkey(f['title'])))
    nm = r['name']
    collab = is_collab(r)
    who = ' · '.join(x for x in ['Works with ' + as_is(works_with(r)) if collab and works_with(r) else '' if collab else f'<span translate="no">{people_html(r)}</span>' if r['nation'] else '', esc(r['country'])] if x)
    items = []
    for f in films:
        thumb = f['image'].replace('assets/film-images/', 'assets/film-thumbs/') if f['image'] else ''
        if thumb and not re.match(r'https?:|/', thumb):
            thumb = '../' + thumb  # these pages sit in maker/
        img = (f'<img class="thumb" src="{esc(thumb)}" alt="{esc(f["title"])}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement(\'div\'),{{className:\'noimg\',textContent:\'{esc((sortkey(f["title"])[:1] or "#").upper())}\'}}))">'
               if f['image'] else f'<div class="noimg" aria-hidden="true">{esc((sortkey(f["title"])[:1] or "#").upper())}</div>')
        # 27 Dec 2026: the still opens the film. The page it comes from (its credit) is on the film's page.
        img = f'<a class="thumbln" href="../film/{esc(FILM_PAGE[f["id"]])}.html" aria-label="{esc(f["title"])}">{img}</a>'
        links, used = [], set()
        host = lambda u: urlparse(u).netloc.replace('www.', '')
        here = f['id'] in ON_WATCH   # on the Watch page: watched there first, its outside page after, by its site's name
        if here: links.append(f'<a href="../watch.html#{esc(f["id"])}">Watch</a>')
        for w in f['watch'][:1 if here else 2]:
            if w not in used: used.add(w); links.append(f'<a href="{esc(w)}" target="_blank" rel="noopener">{"" if here else "Watch · "}{esc(host(w))} ↗</a>')
        # Only where to watch stands in the list (28 Dec 2026). The film's own page has its sources, the map, Save and the correction form.
        # one order for a film everywhere (map card, this page, Watch): title and year · role · form, length, language · themes · links
        langs = ', '.join(f'<a href="../languages.html#{esc(slug(l))}">{esc(l)}</a>' for l in f['languageLabels']) if isinstance(f.get('languageLabels'), list) else esc(f['languages'] or '')
        word = lambda v: f'<span>{esc(v)}</span>' if v else ''   # a form or a length: a word of the interface
        facts = ' · '.join(dict.fromkeys(x for x in [*(word(v) for v in (f.get('form') or (f['medium'] if f['medium'] and f['medium'] != 'Film' else '')).split('; ')), word(f.get('length') or ''), langs] if x))   # "Short" once, where it is both the form and the length
        role = role_html(r, f)
        themes = ''.join(f'<a href="../themes/{esc(slug(t))}.html">{esc(t)}</a>' for t in f.get('themes') or [])
        items.append(f'<li id="{esc(f["id"])}">{img}<div><p class="ft"><a href="../film/{esc(FILM_PAGE[f["id"]])}.html" translate="no">{esc(f["title"])}</a>{f" <small>{esc(str(f["year"]))}</small>" if f["year"] else ""}</p>'
                     f'<p class="fm">{" · ".join(x for x in [role, facts] if x)}</p>{f"<p class=themes>{themes}</p>" if themes else ""}</div>{f'<p class="fl">{"".join(links)}</p>' if links else ""}</li>')
    shown_quote = lambda e: e if e and len(e.split()) >= 4 and not re.search(r'[+]|\w/\w', e) and not INTERNAL.search(e) else ''
    srcs = ''.join(f'<li><a href="{esc(s["url"])}" target="_blank" rel="noopener">{esc(urlparse(s["url"]).netloc.replace("www.",""))}</a>'
                   f'{" · " + esc(s["type"]) if s["type"] and not INTERNAL.search(s["type"]) and not re.search("credit", s["type"], re.I) else ""}'
                   f'{" — “" + esc(shown_quote(s["evidence"])[:200]) + "”" if shown_quote(s["evidence"]) else ""}</li>'
                   for s in r['sources'] if not re.search('discovery', s['type'] or '', re.I))
    mla = f'“{esc(nm)}.” <i>{SITE}</i>, created by John Kennedy Godoy, University of Colorado Boulder, 2026, <span data-url>{esc(BASE)}/maker/{esc(r["id"])}.html</span>. Accessed <span data-acc></span>.'
    chi = f'Godoy, John Kennedy. “{esc(nm)}.” <i>{SITE}</i>. University of Colorado Boulder, 2026. <span data-urlfull>{esc(BASE)}/maker/{esc(r["id"])}.html</span>.'
    ris = f'TY  - ELEC\nTI  - {nm}\nT2  - {SITE}\nAU  - Godoy, John Kennedy\nPB  - University of Colorado Boulder\nPY  - 2026\nUR  - {{URL}}\nY2  - {{Y}}\nER  - \n'
    correct = f'../corrections.html?about={quote(nm)}&record={quote(r["id"])}&page={quote(BASE + "/maker/" + r["id"] + ".html")}'
    ld = {'@context': 'https://schema.org', '@type': 'Person', 'name': nm, 'alternateName': r['aliases'] or None, 'url': f'{BASE}/maker/{r["id"]}.html',
          'subjectOf': {'@type': 'WebSite', 'name': SITE},
          'sameAs': [s['url'] for s in r['sources'] if 'wikipedia.org/wiki/Category' not in s['url']][:6] or None}
    ld = {k: v for k, v in ld.items() if v}
    movies = [{'@context': 'https://schema.org', '@type': 'Movie', 'name': f['title'], 'dateCreated': str(f['year']) if f['year'] else None, part_of(f['credit']): {'@type': 'Person', 'name': nm}} for f in films]
    movies = [{k: v for k, v in m.items() if v} for m in movies]
    body = (f'<p class="crumb"><a href="./">Filmmakers A–Z</a></p>' + (f'<p class="collab">{COLLAB}</p>' if collab else '') + f'<h1>{esc(nm)}</h1>'
            + (f'<p class="who">{who}</p>' if who else '')
            + ('<p class="unverified">Ancestral affiliation unverified: the only sources describe ancestry in third-party words. Not shown on the map by default.</p>' if r.get('unverified') else '')
            + (f'<p class="lands"><span>Names on the atlas:</span> {lands_line(r)}</p>' if r['lands'] else '')
            + (f'<p class="aka">Also credited as {esc(", ".join(r["aliases"]))}</p>' if r['aliases'] else '')
            + f'<div class="actions"><a class="primary" href="../?maker={esc(r["id"])}">On the globe</a><a href="{esc(correct)}">Suggest a correction</a></div>'
            + f'<h2>Films <small>{len(films)}</small></h2><ol class="films">{"".join(items)}</ol>'
            + (f'<h2>Sources</h2><ul class="src">{srcs}</ul>' if srcs else '')
            + f'<h2 id="cite">Cite this page</h2><div class="cite"><p><b>MLA</b><button type="button" data-copy="mla-{esc(r["id"])}">Copy</button></p><p id="mla-{esc(r["id"])}">{mla}</p>'
            + f'<p><b>Chicago</b><button type="button" data-copy="chi-{esc(r["id"])}">Copy</button></p><p id="chi-{esc(r["id"])}">{chi}</p>'
            + f'<p><button type="button" id="ris" data-name="{esc(r["id"])}" data-ris="{esc(ris)}">Download for Zotero (RIS)</button></p></div>'
            + ('<p class="note">A non-Indigenous filmmaker credited with the community named above. Listed as a collaborator; not counted among the atlas’s Indigenous filmmakers. Images remain with their rights holders.</p>' if collab else
               '<p class="note">Identity is recorded only from the filmmaker’s own words or an explicit biographical source; it is never inferred from a film’s subject, language or setting. Images remain with their rights holders.</p>')
            + CITE_JS + '<script src="../assets/screening.js"></script>')
    head = '<script type="application/ld+json">' + json.dumps([ld] + movies, ensure_ascii=False).replace('</', '<\\/') + '</script>'
    desc = f'{nm}{(", " + COLLAB + (", works with " + works_with(r) if works_with(r) else "")) if collab else (" (" + r["nation"] + ")" if r["nation"] else "")}: {len(films)} film{"s" if len(films) != 1 else ""} on the Indigenous Cinema Atlas.'
    open(os.path.join(out, 'maker', r['id'] + '.html'), 'w', encoding='utf-8').write(page(f'{nm} · Indigenous Cinema Atlas', desc, body, 1, head).replace('<main>', '<main class="is-collaborator">' if collab else '<main>', 1))
    pages.append(r)

# A–Z directory
pages.sort(key=lambda r: sortkey(r['name']))
letters = {}
for r in pages:
    L = (sortkey(r['name'])[:1] or '#').upper()
    letters.setdefault(L if L.isalpha() else '#', []).append(r)
order = sorted(k for k in letters if k != '#') + (['#'] if '#' in letters else [])
az = ''.join(f'<a href="#L-{k}">{k}</a>' for k in order)
blocks = ''.join(f'<h2 id="L-{k}">{k}</h2><ul class="dir">' + ''.join(
    f'<li{" class=is-collaborator" if is_collab(r) else ""} data-q="{esc((r["name"] + " " + r["nation"] + " " + " ".join(r["aliases"]) + (" collaborator" if is_collab(r) else "")).lower())}"><a href="{esc(r["id"])}.html" translate="no">{esc(r["name"])}</a><small>{f"<span class=collab>{COLLAB}</span>Works with {as_is(works_with(r) or r['country'])}" if is_collab(r) else as_is(r["nation"] or r["country"])} · <span>{len(r["films"])} film{"s" if len(r["films"]) != 1 else ""}</span></small></li>'
    for r in letters[k]) + '</ul>' for k in order)
makers_n = sum(1 for r in pages if not is_collab(r)); collab_n = len(pages) - makers_n
body = (f'<h1>Filmmakers A–Z</h1><p class="who">{makers_n:,} filmmakers on the public map, each with a permanent page you can cite.'
        + (f' {collab_n} {COLLAB if collab_n == 1 else "Collaborators (Non-Indigenous)"} {"is" if collab_n == 1 else "are"} also listed, labeled, and not counted.' if collab_n else '') + '</p>'
        f'<input id="q" type="search" placeholder="Find a filmmaker or people" aria-label="Find a filmmaker or people"><nav class="az" aria-label="Jump to letter">{az}</nav>{blocks}'
        '<script>(()=>{const q=document.getElementById("q");q.oninput=()=>{const t=q.value.trim().toLowerCase();for(const li of document.querySelectorAll("ul.dir li"))li.hidden=!!t&&!li.dataset.q.includes(t);'
        'for(const h of document.querySelectorAll("main h2")){const ul=h.nextElementSibling;const any=[...ul.children].some(li=>!li.hidden);h.hidden=ul.hidden=!any;}};})();</script>')
open(os.path.join(out, 'maker', 'index.html'), 'w', encoding='utf-8').write(page('Filmmakers A–Z · Indigenous Cinema Atlas', f'{makers_n} Indigenous filmmakers on the atlas, A to Z.', body, 1))
urls = [f'{BASE}/', f'{BASE}/about.html', f'{BASE}/resources.html', f'{BASE}/watch.html', f'{BASE}/indexes.html', f'{BASE}/maker/'] + [f'{BASE}/maker/{r["id"]}.html' for r in pages]
open(os.path.join(out, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{esc(u)}</loc><lastmod>{TODAY}</lastmod></url>' for u in urls) + '</urlset>\n')
# Old addresses (13 Dec 2026): a filmmaker page that was published under a former id (<out>/ids-data.js, written by
# tools/atlas/build.py from the research repository's atlas/master/ids.csv) becomes a small page that sends readers on
# to the permanent one, film anchors (#film id) included. Not indexed, not in the sitemap.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'atlas'))
import ids as IDS
former = IDS.read_js(os.path.join(out, 'ids-data.js'))
live = {r['id']: r for r in pages}
back = {}
for a in former:
    back.setdefault(former[a], []).append(a)
moved = 0
for old, new in sorted(former.items()):
    p = os.path.join(out, 'maker', old + '.html')
    if IDS.kind_of(new) != 'filmmaker' or not os.path.exists(p):
        continue
    target = f'{new}.html' if new in live else 'index.html'
    films = {f2: f['id'] for f in (live.get(new) or {}).get('films', []) for f2 in back.get(f['id'], [])}
    url = f'{BASE}/maker/{target}'
    open(p, 'w', encoding='utf-8').write(
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
        f'<title>Moved · Indigenous Cinema Atlas</title><link rel="canonical" href="{esc(url)}">'
        f'<meta http-equiv="refresh" content="0; url={esc(target)}">'
        f'<script>(()=>{{const f={json.dumps(films, separators=(",", ":"))},h=decodeURIComponent(location.hash.slice(1));'
        f'location.replace({json.dumps(target)}+(h?"#"+encodeURIComponent(f[h]||h):""));}})();</script></head>'
        f'<body><p>This page has moved: <a href="{esc(target)}">{esc((live.get(new) or {}).get("name") or "Filmmakers A–Z")}</a>.</p></body></html>\n')
    moved += 1
# A filmmaker no longer on the public map (13 Dec 2026: removed records, e.g. returned to the Queue for verification) keeps
# no public page: the page at its address says only that the filmmaker is not on the atlas at present and leads to the
# A–Z list. Nothing about the record stays on it, and the file is kept (not deleted) so the address does not break.
gone = 0
for fn in sorted(os.listdir(os.path.join(out, 'maker'))):
    rid = fn[:-5] if fn.endswith('.html') else ''
    if not re.fullmatch(r'DIR-\d+', rid) or rid in live or rid in former:
        continue
    open(os.path.join(out, 'maker', fn), 'w', encoding='utf-8').write(
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
        '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Not on the atlas · Indigenous Cinema Atlas</title>'
        '<link rel="canonical" href="' + esc(BASE) + '/maker/index.html"></head>'
        '<body style="font:16px/1.5 Georgia,serif;max-width:36rem;margin:12vh auto;padding:0 1.2rem;color:#1d2a30">'
        '<p>This filmmaker is not on the atlas at present.</p>'
        '<p><a href="index.html">Filmmakers A–Z</a> · <a href="../">Open the atlas</a></p></body></html>\n')
    gone += 1
print('pages', len(pages), '+ index + sitemap', f'+ {moved} pages at former addresses' if moved else '', f'+ {gone} addresses of filmmakers not on the atlas' if gone else '')
