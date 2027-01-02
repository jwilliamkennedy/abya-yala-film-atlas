"""One definition of "a film" for every page: the map's own (beta/patches-catalog.js, AtlasArtwork.groupCredits).
Credits are grouped by film id, with the reviewed work groups listed in patches-catalog.js (two ids that are one film). Titles
join nothing (30 Dec 2026): different films share a title, and titles in Chinese had all read as the same empty one. The rail on the map counts these groups, leaving out the credits of
labeled non-Indigenous collaborators; the Timeline, Themes and Languages pages use this module so they give the same total.
check_pages.py compares the two, so a change to the JavaScript rule that is not carried here stops the build.

usage: from works import group_credits, film_total
  group_credits(items)  items = [(film, record), ...] in record order -> list of groups, each a list of (film, record)
  film_pages(records)   film id -> the id of its page
  film_total(records)   the rail's figure"""
import re, os, sys, unicodedata, html

def _aliases():
    js = open(os.path.join(os.path.dirname(__file__), '..', '..', 'beta', 'patches-catalog.js'), encoding='utf-8').read()
    m = re.search(r'const groups=\[(.*?)\n \];', js, re.S)
    if not m: raise SystemExit('works.py: reviewed work groups not found in beta/patches-catalog.js')
    al = {}
    for g in re.findall(r'\[([^\[\]]+)\]', m.group(1)):
        ids = re.findall(r"'([^']+)'", g)
        for i in ids: al[i] = ids[0]
    return al
ALIASES = _aliases()

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'atlas'))
from schema import INTERNAL_WORDS_PAGE as INTERNAL  # noqa: E402
def is_collab(r): return str(r.get('entity') or '').lower().startswith('collaborator')

def group_credits(items):
    base = {}
    for f, r in items: base.setdefault(ALIASES.get(f['id'], f['id']), []).append((f, r))
    return [{'year': next((f.get('year') for f, _ in credits if f.get('year')), None), 'credits': list(credits),
             'ids': list(dict.fromkeys(f['id'] for f, _ in credits))} for credits in base.values()]

def film_pages(records):
    """Every film id on the records -> the id its page is filed under (film/<id>.html): one page per film (27 Dec 2026)."""
    return {i: g['ids'][0] for g in group_credits([(f, r) for r in records for f in r['films']]) for i in g['ids']}

def public_credit(c):
    """what a visitor reads: the credit's role, plus a collaborator's name when the detail gives one; never the review wording"""
    c = str(c or '')
    if ' — ' not in c: return c
    role, d = c.split(' — ', 1)
    return role if INTERNAL.search(d) else role + (' ' + d if d.lower().startswith('with ') else ' · ' + d)

def names_html(names, link=None):
    """A list of names as the pages write it, "A, B and C": each name is kept out of translation, and the "and" stands on its own
    so that the interface can say it in the reader's language (beta/i18n-20261107.js). link(name) may give a name's own link."""
    out = [(link and link(n)) or f'<span translate="no">{html.escape(n, quote=True)}</span>' for n in names]
    return out[0] if len(out) == 1 else ', '.join(out[:-1]) + ' <span>and</span> ' + out[-1]

def film_total(records):
    return len(group_credits([(f, r) for r in records if not is_collab(r) for f in r['films']]))

def on_watch(beta):
    """The ids of the films the Watch page holds (beta/watch-data.js, written by tools/atlas/build.py before the pages are built).
    A film's own page and a filmmaker's list send the reader to Watch for these (John, 1 Jan 2027), and outside only after that."""
    import json, os
    try:
        w = open(os.path.join(beta, 'watch-data.js'), encoding='utf-8').read()
        return {f['fid'] for f in json.loads(w[w.index('window.ATLAS_WATCH=') + len('window.ATLAS_WATCH='):].rstrip().rstrip(';'))['films']}
    except (OSError, ValueError, KeyError):
        return set()
