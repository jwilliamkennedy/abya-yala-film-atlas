"""Build the beta's data from the atlas (the Published CSV files in atlas/master), after checking it.
The master's films may be one row per credit or separate films and credits tables: atlasio.load gives the same
Published sheet from either (schema.master_layout), so the build is the same.

usage: python3 tools/atlas/build.py <atlas folder> <reference state.json> [--check-only]
  1. Checks the workbook (tools/atlas/check.py rules): stops on any error, writes nothing.
  2. Rebuilds every record and film from the master's columns, in the master's order (the old site's per-record JSON was
     retired on 13 Dec 2026).
  3. Builds the film tags (languages, themes, form, length) with tools/facets/build.py, which also rewrites the Languages and
     Themes pages and the tag downloads in beta/data.
  4. Writes beta/atlas-data.js (everything of ours in one file) and makes beta/index.html load it (tools/atlas/bake.py),
     (The detailed export beta/data/atlas-published.csv is no longer written: the master stays private.)
  5. Writes beta/ids-data.js: the former ids and the ids that replaced them (atlas/master/ids.csv), so old links and
     saved selections keep working (tools/atlas/ids.py)."""
import csv, json, re, sys, copy, pathlib
from openpyxl import load_workbook
sys.path.insert(0, __import__('os').path.dirname(__file__))
from schema import *
from schema import _set_sources, lists_dir, languages_path, countries as lists_countries, theme_families as lists_theme_families
COUNTRIES, LANGUAGES = [], None
BASE_LANDS = {}
import bake, check
import ids as IDS
import lands as LANDS

def cellnorm(v):
    if v is None:
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v)

def _same_number(a, b):
    """Excel keeps 15 significant digits; treat a number as unchanged when it matches the original to that precision."""
    try:
        return a not in (None, '') and b is not None and abs(float(a) - float(b)) <= 1e-9 * max(1.0, abs(float(b)))
    except (TypeError, ValueError):
        return False

def read_sheet(ws, cols_expected):
    rows = ws.iter_rows(min_row=2, values_only=True)
    header = [h for h in next(rows)]
    idx = {h: i for i, h in enumerate(header) if h}
    missing = [c for c in cols_expected if c not in idx]
    if missing:
        raise SystemExit(f'{ws.title}: missing columns {missing}')
    out = []
    for n, row in enumerate(rows, 3):
        d = {c: row[idx[c]] if idx[c] < len(row) else None for c in idx}
        if any(v not in (None, '') for v in d.values()):
            d['_row'] = n
            out.append(d)
    return out

def land_ids(cell):
    """The land ids of a lands cell: one per "; " entry, the bracket at the end of the entry ("Name [ID]"). A bracket
    inside a label ("Otoe-Missouria [Oklahoma]") is part of the label, not an id."""
    out = []
    for entry in split_list(cellnorm(cell)):
        m = re.search(r'\[([^\[\]]+)\]\s*$', entry)
        if m and m.group(1).strip() not in out:
            out.append(m.group(1).strip())
    return out

def film_tags(records, themes, families, published):
    """Film tags for the filters (languages, themes, form, length), plus the Languages / Themes pages and the CSV downloads:
    tools/facets/build.py run on these records, so there is one definition of how tags are made."""
    import subprocess, tempfile, os
    ON = set(ON_MAP)
    pub = [{'id': r['id'], 'name': r['name'], 'entity': r.get('entity') or '', 'countries': r.get('countryCodes') or [], 'films': [{'id': f['id'], 'title': f['title'], 'year': f.get('year') or None, 'medium': f.get('medium') or '',
            'languages': f.get('languages') or '', 'languageLabels': f.get('languageLabels'), 'languageSource': f.get('languageSource', ''),
            'languageNote': f.get('languageNote', ''), 'source': f.get('sourceURL') or f.get('source') or ''} for f in r.get('films') or []]}
           for r in records if r.get('status') in ON]
    with tempfile.TemporaryDirectory() as d:
        json.dump(pub, open(f'{d}/pub.json', 'w', encoding='utf-8'), ensure_ascii=False)
        json.dump({'families': families, 'films': themes}, open(f'{d}/themes.json', 'w', encoding='utf-8'), ensure_ascii=False)
        fields = ('film_id', 'languages', 'language_source', 'themes', 'primary_theme', 'form', 'length', 'theme_source', 'film_source')
        json.dump([{k: cellnorm(row.get(k)) for k in fields} for row in published if row.get('film_id')], open(f'{d}/published.json', 'w', encoding='utf-8'), ensure_ascii=False)
        here = os.path.dirname(os.path.abspath(__file__))
        out = subprocess.run([sys.executable, os.path.join(here, '..', 'facets', 'build.py'), f'{d}/pub.json', 'beta', '--themes', f'{d}/themes.json',
                              '--js-out', f'{d}/facets.js', '--published', f'{d}/published.json'] + (['--languages', LANGUAGES] if LANGUAGES else []),
                             capture_output=True, text=True)
        if out.returncode:
            raise SystemExit('film tags failed:\n' + out.stderr[-2000:])
        print(' ', out.stdout.strip().splitlines()[-1])
        t = open(f'{d}/facets.js', encoding='utf-8').read()
        return json.loads(t[t.index('window.ATLAS_FACETS=') + len('window.ATLAS_FACETS='):].rstrip().rstrip(';'))

_CLOSED = None
def closed(url):
    """True where the video's host refuses to play it on another site: private, behind a password, or gone. The host says so
    when asked for the title (tools/measure/measure.py, each month). The link stays; only the player is not offered."""
    global _CLOSED
    if _CLOSED is None:
        p = pathlib.Path(__file__).resolve().parent.parent / 'measure' / 'data' / 'videos.json'
        read = json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}
        _CLOSED = {u for u, v in read.items() if v.get('t') == '' or v.get('s') in (401, 403, 404)}
    return url in _CLOSED

def embed_of(url):
    """A player address the Watch page can show inline, when the host allows it."""
    m = re.search(r'vimeo\.com/(?:video/)?(\d+)', url or '')
    if m: return f'https://player.vimeo.com/video/{m.group(1)}'
    # Normalize video links for the embedded player; keep each original source URL.
    from urllib.parse import urlsplit, parse_qs
    try:
        parsed = urlsplit(url or '')
        host = parsed.hostname.lower().removeprefix('www.') if parsed.hostname else ''
        video = ''
        if host in ('youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'):
            parts = [p for p in parsed.path.split('/') if p]
            if parts and parts[0] == 'watch':
                video = parse_qs(parsed.query).get('v', [''])[0]
            elif len(parts) >= 2 and parts[0] in ('embed', 'shorts', 'live', 'v'):
                video = parts[1]
        elif host == 'youtu.be':
            video = parsed.path.strip('/').split('/')[0]
        if re.fullmatch(r'[A-Za-z0-9_-]{11}', video):
            return f'https://www.youtube-nocookie.com/embed/{video}'
    except ValueError:
        pass
    m = re.search(r'nfb\.ca/film/([\w-]+)', url or '')
    if m: return f'https://www.nfb.ca/film/{m.group(1)}/embed/player/'
    return ''

def link_of(l):
    """One watch link: where to open it (the official page when there is one) and what can play inline."""
    note = l.get('context') or ''
    m = re.match(r'Official Wapikoni film page: (\S+)', note)
    url = m.group(1) if m else l['url']
    return {'label': l.get('title') or 'Watch', 'url': url, 'note': '' if m else note, 'embed': None if closed(url) else embed_of(l['url'])}

def watch_index(records, explore, facets=None, media=None, countries=None, families=None):
    """beta/watch-data.js: every published film with a link to watch the whole film (not a trailer).
    Each film also carries what the Watch page's shelves and A–Z need: the filmmakers' countries (c), the theme families of
    its themes (fam), Short or Feature (len) and the atlas's own image of the film (img), when there is one."""
    items, seen = [], {}
    fam_of = {t: fam for fam, ts in (families or {}).items() for t in ts}
    names = {c['code']: c['name'] for c in (countries or []) if c.get('code') and c.get('name')}
    for r in records:
        if r.get('status') not in ON_MAP:
            continue
        for f in r.get('films') or []:
            links = list((explore.get(f['id']) or {}).get('links') or [])
            if f.get('watchURL'):
                links.append({'title': 'Watch', 'url': f['watchURL'], 'context': ''})
            # Watch editorial policy (8 Nov 2026): omit the Canadian Wapikoni youth
            # programme from Watch. Its makers and films remain in the Atlas and its
            # Published sheet; the exclusion applies to this viewing collection only.
            if any('wapikoni' in (' '.join(str(l.get(k) or '') for k in ('title', 'url', 'context'))).lower() for l in links):
                continue
            links = [l for l in links if l.get('url') and whole_film(l.get('title'), l.get('context'))]
            if not links:
                continue
            # people is affiliation only. A collaborator who is not Indigenous is named as one in role, never with the people
            # they worked with as if their own.
            collaborator = str(r.get('entity') or '').lower().startswith('collaborator')
            maker = {'id': r['id'], 'name': r['name'], 'people': '' if collaborator else re.sub(r'\s+(director|filmmaker|artist)$', '', r.get('nation') or r.get('community') or '', flags=re.I)}
            if collaborator:
                maker['role'] = 'Collaborator (Non-Indigenous)'
            codes = [c for c in (r.get('countryCodes') or []) if c in names]
            if f['id'] in seen:
                it = seen[f['id']]
                if r['id'] not in [m['id'] for m in it['makers']]:
                    it['makers'].append(maker)
                    it['c'] = list(dict.fromkeys((it.get('c') or []) + codes)) or it.get('c')
                continue
            it = {'fid': f['id'], 't': f['title'], 'y': f.get('year') or None, 'makers': [maker],
                  'links': [link_of(l) for l in links]}
            tags = ((facets or {}).get('films') or {}).get(f['id']) or {}
            if tags.get('t'):
                it['th'] = tags['t']
                fams = list(dict.fromkeys(fam_of[t] for t in tags['t'] if t in fam_of))
                if fams:
                    it['fam'] = fams
            if codes:
                it['c'] = codes
            if tags.get('n') in ('Short', 'Feature'):
                it['len'] = tags['n'][0]
            try:
                if float(f.get('runtimeMinutes') or 0) > 0:
                    it['min'] = max(1, round(float(f['runtimeMinutes'])))
                    if float(f['runtimeMinutes']) < 10:
                        it['brief'] = 1   # the Watch page's shelf of films under ten minutes: 9.6 is shown as 10 and still belongs
            except (TypeError, ValueError):
                pass
            img = ((media or {}).get(f['id']) or {}).get('image')
            if img:
                it['img'] = img
            facts = [(tags.get('f') or f.get('weaveForm') or '').replace('; ', ' · '), tags.get('n') or '',
                     ', '.join(f['languageLabels']) if isinstance(f.get('languageLabels'), list) else (f.get('languages') or '')]
            if any(facts):
                it['fx'] = ' · '.join(x for x in facts if x)
            seen[f['id']] = it
            items.append(it)
    head = '/* Built by tools/atlas/build.py from the Published sheet: films by filmmakers on the atlas that can be watched in full. */\n'
    pathlib.Path('beta/watch-data.js').write_text(head + 'window.ATLAS_WATCH=' + json.dumps({'films': items, 'families': families or {}, 'countries': {c: names[c] for c in sorted({c for i in items for c in i.get('c') or []})}}, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    # Remove obsolete Watch-page count sentence during automatic beta rebuilds,
    # including when a concurrent site checkout still contains the old template.
    watch_page=pathlib.Path('beta/watch.html')
    if watch_page.is_file():
        h=watch_page.read_text(encoding='utf-8')
        stale='<p class="lede"><span id="total">0</span> films by filmmakers on the atlas. <span id="playable">0</span> play here.</p>'
        if stale in h:
            watch_page.write_text(h.replace(stale,''), encoding='utf-8')
    return len(items), sum(1 for i in items if any(l['embed'] for l in i['links']))

def build(path, state_path, check_only=False):
    import atlasio
    wb = atlasio.load(path)
    state = json.load(open(state_path, encoding='utf-8'))
    pub = read_sheet(wb['Published'], PUBLISHED_COLS)
    errors, warnings = check.check_published(pub, wb, IDS.load(path) if IDS.active(path) else None)
    if errors:
        print('WORKBOOK CHECK FAILED — nothing written:')
        for e in errors[:60]:
            print('  -', e)
        raise SystemExit(1)
    for w in warnings[:20]:
        print('  note:', w)
    if check_only:
        print('workbook check passed:', len(pub), 'Published rows')
        return
    # countries and theme families: atlas/master/lists/ (13 Dec 2026), else the frozen snapshot as before
    global COUNTRIES
    COUNTRIES = lists_countries(path) if lists_dir(path) else state['countries']
    # the Atlas Lands table (atlas/master/lands.csv): names, kinds, people and the atlas's own points, written into the
    # land data the pages read (tools/atlas/lands.py); lands it holds back are not linked
    land_table, held = LANDS.read(path), set()
    if land_table is not None:
        print(f'  lands: {len(land_table)} in the table; {LANDS.apply_globals(state["globals"], land_table)} name changes, '
              f'{LANDS.apply_territories("beta", land_table, state["globals"])} shape-file changes')
        kin = LANDS.kin_of(LANDS.read_kin(path), land_table)
        print(f'  kin: {len(kin)} umbrella(s), {sum(map(len, kin.values()))} land(s); {LANDS.apply_kin(state["globals"], kin)} record change(s)')
        held = LANDS.held(land_table)
    fam = {}
    wl = wb['Lists']
    lists = {c[0].value: [x.value for x in c[1:] if x.value is not None] for c in wl.iter_cols()}
    fam = dict(zip(lists.get('theme', []), lists.get('theme family', [])))

    global BASE_LANDS
    BASE_LANDS = {}
    for e in state['globals']['ATLAS_LAND_CROSSINDEX']['edges']:
        BASE_LANDS.setdefault(e['record'], []).append(e['land'])
    by_maker = {}
    for row in pub:
        by_maker.setdefault(row['filmmaker_id'], []).append(row)
    records, owned = [], {'ATLAS_PROFILE_MEDIA': {}, 'ATLAS_FILM_EXPLORATION': {}, 'ATLAS_THEMES_1103': {}}
    land_edits = {}
    stats = {'filmmakers': 0, 'films': 0}
    names = {c['code']: c['name'] for c in COUNTRIES}
    scols = [c[0] for c in MAKER if c[0].startswith('source_') or c[0] == 'more_sources']
    # every record is read from the master's columns alone, in the master's order (row); the old site's per-record JSON
    # was retired on 13 Dec 2026 (data review step 6)
    for mid, rows in by_maker.items():
        first = rows[0]
        rec = {'id': mid, 'name': '', 'director': '', 'aliases': [], 'films': [], 'sources': [], 'issues': [], 'metadata': {},
               'status': 'Map Ready', 'entity': 'Person', 'country': None, 'countryCodes': [], 'countryName': '', 'filmCount': '0'}
        for col, _, render in MAKER:
            if col in MAKER_APPLY:
                MAKER_APPLY[col](rec, first.get(col))
        rec['director'] = rec['name']
        # every country the record names, joined as the published site showed them (e.g. "El Salvador / Canada");
        # a record with no country reads "Location not assigned"
        codes = rec.get('countryCodes') or ([rec['country']] if rec.get('country') else [])
        rec['countryName'] = ' / '.join(names.get(c, c) for c in codes) if codes else 'Location not assigned'
        _set_sources(rec, [first.get(c) for c in scols])
        lands = land_ids(first.get('lands'))
        # a filmmaker's land links: the frozen links (with their status and basis) while the lands cell still names
        # the same lands; otherwise the cell's lands, as provisional links
        if set(lands) != set(BASE_LANDS.get(mid, ())):
            land_edits[mid] = lands
        for row in rows:
            if not row.get('film_id'):
                continue
            f = {'id': cellnorm(row['film_id']), 'title': '', 'year': None, 'credit': 'Director', 'medium': None, 'languages': None,
                 'notes': None, 'review': False}
            for col, field in FILM_FIELD.items():
                c = row.get(col)
                if cellnorm(c):   # a blank cell keeps the default (a blank credit reads as Director)
                    f[field] = num(c) if col in NUMERIC else store(col, str(c).strip())
            terms = split_list(row.get('themes'))
            f['themes'] = [{'term': t, 'source': 'curator', 'family': fam.get(t, '')} for t in terms] if terms else None
            labels = split_list(row.get('languages'))
            if labels:
                f['languageLabels'] = labels
                f['languageCodes'] = split_list(row.get('language_codes'))
                f['languageSource'] = cellnorm(row.get('language_source'))
                f['languageNote'] = cellnorm(row.get('language_note'))
            img = {'title': f['title']}
            for c, _, k in IMAGE:
                if cellnorm(row.get(c)):
                    img[k] = cellnorm(row.get(c))
            if img.get('image'):
                owned['ATLAS_PROFILE_MEDIA'][f['id']] = img
            now = [cellnorm(row.get(f'watch_{n}_{k}')) for n in (1, 2) for k in ('label', 'url', 'note')]
            links = [{'title': now[i] or 'Watch', 'url': now[i + 1], 'context': now[i + 2]} for i in (0, 3) if now[i + 1]]
            if links:
                owned['ATLAS_FILM_EXPLORATION'][f['id']] = {'links': links}
            th = [split_list(row.get('themes')), cellnorm(row.get('primary_theme')), cellnorm(row.get('form')),
                  cellnorm(store('length', cellnorm(row.get('length')))), cellnorm(row.get('theme_source'))]
            if th[4] and th[0]:
                owned['ATLAS_THEMES_1103'][f['id']] = th
            rec['films'].append(f)
        rec['filmCount'] = str(len(rec['films']))
        records.append(rec)
        stats['filmmakers'] += 1
        stats['films'] += len(rec['films'])
    # land links: replace a filmmaker's edges only where the lands cell was edited
    edges = None
    if land_edits:
        base_edges = state['globals']['ATLAS_LAND_CROSSINDEX']['edges']
        edges = []
        for e in base_edges:
            if e['record'] in land_edits and e['land'] not in land_edits[e['record']]:
                continue
            edges.append(e)
        have = {(e['record'], e['land']) for e in edges}
        for rid, lands in land_edits.items():
            for l in lands:
                if (rid, l) not in have:
                    edges.append({'record': rid, 'land': l, 'basis': 'atlas.xlsx', 'method': 'Land link entered in the Published sheet of atlas.xlsx.', 'status': 'provisional'})
    if held:
        base = edges if edges is not None else state['globals']['ATLAS_LAND_CROSSINDEX']['edges']
        edges = [e for e in base if e['land'] not in held]
    all_ids = [r['id'] for r in state['records']] + [f['id'] for r in state['records'] for f in r['films']]
    if lists_dir(path):   # atlas/master/lists/themes.csv: the themes in the order the site shows them, with their family
        theme_families = lists_theme_families(path)
    else:                 # the snapshot's order, plus any theme lists.csv added later, placed in its family
        theme_families = {k: list(v) for k, v in state['globals'].get('ATLAS_THEMES_1103', {}).get('families', {}).items()}
        known = {t for ts in theme_families.values() for t in ts}
        for t, f in fam.items():
            if t and f and t not in known:
                ts = theme_families.setdefault(f, [])
                ts.insert(ts.index('Displacement and Migration') + 1 if 'Displacement and Migration' in ts else len(ts), t)
    global LANGUAGES
    LANGUAGES = languages_path(path) if lists_dir(path) else None
    facets = film_tags(records, owned['ATLAS_THEMES_1103'], theme_families, pub)
    sizes = bake.write(records, COUNTRIES, state['meta'], owned, state['globals'], edges=edges, all_ids=all_ids, facets=facets,
                       theme_families=theme_families)
    nw, ne = watch_index(records, owned['ATLAS_FILM_EXPLORATION'], facets,
                         owned['ATLAS_PROFILE_MEDIA'], COUNTRIES, theme_families)
    print(f'  watch: {nw} films, {ne} playable on the page')
    print(f'  former ids: {IDS.write_js(path, "beta/ids-data.js")} (beta/ids-data.js)')
    # The detailed export (every column, every source quote) is no longer written to the public site (13 Dec 2026): the
    # master in the private research repository is the full record; the map reads its records from atlas-data.js.
    old = pathlib.Path('beta/data/atlas-published.csv')
    if old.exists():
        old.unlink()
    print(' | '.join(f'{k} {v}' for k, v in stats.items()), '| land-link edits', len(land_edits), '|', sizes)

if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2], '--check-only' in sys.argv)
