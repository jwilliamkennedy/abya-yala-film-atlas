"""One definition of "a film" for every page: the map's own (beta/patches-catalog.js, AtlasArtwork.groupCredits).
Credits are grouped by film id (with the reviewed work groups listed in patches-catalog.js), then credits with the same
title and year are joined, as are same-title credits where one has no year (titles of 10+ characters) and credits whose
main title (before " / ", a translation) and year agree; a subtitle after ": " does not join two films (17 Dec 2026:
it had folded the episodes of a series into one). The rail on the map counts these groups, leaving out the credits of
labeled non-Indigenous collaborators; the Timeline, Themes and Languages pages use this module so they give the same total.
check_pages.py compares the two, so a change to the JavaScript rule that is not carried here stops the build.

usage: from works import group_credits, film_total
  group_credits(items)  items = [(film, record), ...] in record order -> list of groups, each a list of (film, record)
  film_pages(records)   film id -> the id of its page
  film_total(records)   the rail's figure"""
import re, os, sys, unicodedata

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
from schema import search_key as norm, INTERNAL_WORDS_PAGE as INTERNAL  # noqa: E402
def main_title(t): return norm(re.split(r'\s+/\s+', str(t or ''))[0])
def is_collab(r): return str(r.get('entity') or '').lower().startswith('collaborator')

def group_credits(items):
    base = {}
    for f, r in items: base.setdefault(ALIASES.get(f['id'], f['id']), []).append((f, r))
    out, by_title, by_main = [], {}, {}
    for credits in base.values():
        f = credits[0][0]; t = norm(f['title']); y = f.get('year') or None
        g = {'year': y, 'credits': list(credits), 'ids': list(dict.fromkeys(c[0]['id'] for c in credits))}
        match = next((o for o in by_title.get(t, []) if ((y == o['year']) if (y and o['year']) else len(t) >= 10)), None)
        mk = main_title(f['title']) + '|' + str(y or '')
        if not match and y and len(mk) > 8: match = by_main.get(mk)
        if match:
            match['ids'] += [i for i in g['ids'] if i not in match['ids']]
            for c in credits:
                if not any(x[1]['id'] == c[1]['id'] for x in match['credits']): match['credits'].append(c)
            if not match['year'] and y: match['year'] = y
            continue
        by_title.setdefault(t, []).append(g)
        if y: by_main[mk] = g
        out.append(g)
    return out

def film_pages(records):
    """Every film id on the records -> the id its page is filed under (film/<id>.html): one page per film (27 Dec 2026)."""
    return {i: g['ids'][0] for g in group_credits([(f, r) for r in records for f in r['films']]) for i in g['ids']}

def public_credit(c):
    """what a visitor reads: the credit's role, plus a collaborator's name when the detail gives one; never the review wording"""
    c = str(c or '')
    if ' — ' not in c: return c
    role, d = c.split(' — ', 1)
    return role if INTERNAL.search(d) else role + (' ' + d if d.lower().startswith('with ') else ' · ' + d)

def film_total(records):
    return len(group_credits([(f, r) for r in records if not is_collab(r) for f in r['films']]))
