"""Build the beta's data from the atlas (the Published CSV files in atlas/master), after checking it.

usage: python3 tools/atlas/build.py <atlas folder> <reference state.json> [--check-only]
  1. Checks the workbook (tools/atlas/check.py rules): stops on any error, writes nothing.
  2. Rebuilds every record and film from the Published rows. Cells that still show the original keep the original value
     exactly; edited cells and new rows are read from the cells.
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

NOT_RE = NOT_WATCH_RE  # schema.py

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
    return {'label': l.get('title') or 'Watch', 'url': m.group(1) if m else l['url'], 'note': '' if m else note, 'embed': embed_of(l['url'])}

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
            links = [l for l in links if l.get('url') and WATCH_RE.search(l.get('title') or '') and not NOT_RE.search(l.get('title') or '')]
            if not links:
                continue
            maker = {'id': r['id'], 'name': r['name'], 'people': re.sub(r'\s+(director|filmmaker|artist)$', '', r.get('nation') or r.get('community') or '', flags=re.I)}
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
            img = ((media or {}).get(f['id']) or {}).get('image')
            if img:
                it['img'] = img
            facts = [tags.get('f') or f.get('weaveForm') or '', tags.get('n') or '',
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
        held = LANDS.held(land_table)
    fam = {}
    wl = wb['Lists']
    lists = {c[0].value: [x.value for x in c[1:] if x.value is not None] for c in wl.iter_cols()}
    fam = dict(zip(lists.get('theme', []), lists.get('theme family', [])))

    by_maker = {}
    for row in pub:
        by_maker.setdefault(row['filmmaker_id'], []).append(row)
    records, owned = [], {'ATLAS_PROFILE_MEDIA': {}, 'ATLAS_FILM_EXPLORATION': {}, 'ATLAS_THEMES_1103': {}}
    land_edits = {}
    stats = {'filmmakers': 0, 'films': 0, 'edited cells': 0, 'new filmmakers': 0, 'new films': 0}
    for mid, rows in by_maker.items():
        first = rows[0]
        mj = next((r['maker_json'] for r in rows if r.get('maker_json')), None)
        orig = json.loads(mj) if mj else None
        if orig is None:
            stats['new filmmakers'] += 1
            rec = {'id': mid, 'name': '', 'director': '', 'aliases': [], 'films': [], 'sources': [], 'issues': [], 'metadata': {},
                   'status': 'Map Ready', 'entity': 'Person', 'country': None, 'countryCodes': [], 'countryName': '', 'filmCount': '0'}
            base = {}
        else:
            rec = {k: copy.deepcopy(v) for k, v in orig.items() if not k.startswith('_')}
            base = rec
        # filmmaker columns
        for col, _, render in MAKER:
            if col in MAKER_APPLY:
                shown = cellnorm(render(base)) if orig else None
                if cellnorm(first.get(col)) != shown:
                    MAKER_APPLY[col](rec, first.get(col))
                    stats['edited cells'] += bool(orig)
        if orig is None or rec.get('name') != orig.get('name'):
            rec['director'] = rec['name']
        if orig is None or rec.get('countryCodes') != orig.get('countryCodes'):
            names = {c['code']: c['name'] for c in COUNTRIES}
            rec['countryName'] = names.get(rec['country'], '') if rec.get('country') else 'Unassigned'
        scols = [c[0] for c in MAKER if c[0].startswith('source_') or c[0] == 'more_sources']
        cells = [first.get(c) for c in scols]
        if not orig or [cellnorm(x) for x in cells] != [cellnorm(x) for x in source_cells(base)]:
            _set_sources(rec, cells)
            stats['edited cells'] += bool(orig)
        lands = land_ids(first.get('lands'))
        if lands != (orig or {}).get('_lands', []):
            land_edits[mid] = lands
        # films
        films = []
        for row in rows:
            if not row.get('film_id'):
                continue
            fj = json.loads(row['film_json']) if row.get('film_json') else None
            if fj is None:
                stats['new films'] += 1
                f = {'id': row['film_id'], 'title': '', 'year': None, 'credit': 'Director', 'medium': None, 'languages': None,
                     'notes': None, 'review': False}
                fb, pos = {}, 10 ** 6 + len(films)
            else:
                f = {k: copy.deepcopy(v) for k, v in fj.items() if not k.startswith('_')}
                fb, pos = f, fj['_pos']
            # A Queue 'correct' action may unify co-directed film IDs without rewriting
            # the hidden film_json. The visible Published film_id is authoritative.
            # Preserve all other film metadata from the original machine record.
            if cellnorm(row.get('film_id')) != cellnorm(f.get('id')):
                f['id'] = cellnorm(row['film_id'])
                stats['edited cells'] += bool(fj)
            for col, field in FILM_FIELD.items():
                v = fb.get(field) if fj else None
                if col in NUMERIC and fj and _same_number(row.get(col), v):
                    continue
                if cellnorm(row.get(col)) != ('' if not fj or v is None else cellnorm(show(col, v))):
                    c = row.get(col)
                    f[field] = num(c) if col in NUMERIC else (None if c in (None, '') else store(col, str(c).strip()))
                    stats['edited cells'] += bool(fj)
            terms = SEP.join(x['term'] for x in fb.get('themes') or [] if isinstance(x, dict)) if fj else None
            if cellnorm(row.get('themes')) != (terms if fj else ''):
                f['themes'] = [{'term': t, 'source': 'curator', 'family': fam.get(t, '')} for t in split_list(row.get('themes'))]
                stats['edited cells'] += bool(fj)
            labels = split_list(row.get('languages'))
            if labels:
                f['languageLabels'] = labels
                f['languageCodes'] = split_list(row.get('language_codes'))
                f['languageSource'] = cellnorm(row.get('language_source'))
                f['languageNote'] = cellnorm(row.get('language_note'))
            # image
            img0 = (fj or {}).get('_image')
            shown = [cellnorm((img0 or {}).get(k)) for _, _, k in IMAGE]
            now = [cellnorm(row.get(c)) for c, _, _ in IMAGE]
            if now != shown:
                img = dict(img0 or {'title': f['title']})
                for (c, _, k), v in zip(IMAGE, now):
                    if v:
                        img[k] = v
                    else:
                        img.pop(k, None)
                img0 = img if img.get('image') else None
            if img0:
                owned['ATLAS_PROFILE_MEDIA'][f['id']] = img0
            # watch
            w0 = (fj or {}).get('_watch')
            links0 = (w0 or {}).get('links', [])
            shown = [cellnorm(x) for n in (1, 2) for x in ((links0[n - 1].get('title'), links0[n - 1].get('url'), links0[n - 1].get('context')) if len(links0) >= n else ('', '', ''))]
            now = [cellnorm(row.get(f'watch_{n}_{k}')) for n in (1, 2) for k in ('label', 'url', 'note')]
            if now != shown:
                links = [{'title': now[i] or 'Watch', 'url': now[i + 1], 'context': now[i + 2]} for i in (0, 3) if now[i + 1]]
                w0 = dict(w0 or {}, links=links) if links else None
            if w0:
                owned['ATLAS_FILM_EXPLORATION'][f['id']] = w0
            # theme tags used by Constellate
            th0 = (fj or {}).get('_th')
            th_now = [split_list(row.get('themes')), cellnorm(row.get('primary_theme')), cellnorm(row.get('form')),
                      cellnorm(store('length', cellnorm(row.get('length')))), cellnorm(row.get('theme_source'))]
            if th0 and th_now == [th0[0], cellnorm(th0[1]), cellnorm(th0[2]), cellnorm(th0[3]), cellnorm(th0[4])]:
                owned['ATLAS_THEMES_1103'][f['id']] = th0
            elif th_now[4] and th_now[0]:
                owned['ATLAS_THEMES_1103'][f['id']] = th_now
            films.append((pos, f))
        rec['films'] = [f for _, f in sorted(films, key=lambda x: x[0])]
        if orig is None or [f['id'] for f in rec['films']] != orig.get('_film_ids'):
            rec['filmCount'] = str(len(rec['films']))
        records.append(((orig or {}).get('_pos', 10 ** 6 + len(records)), rec))
        stats['filmmakers'] += 1
        stats['films'] += len(rec['films'])
    records = [r for _, r in sorted(records, key=lambda x: x[0])]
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
    nw, ne = watch_index(records, {**{k: v for k, v in state['globals'].get('ATLAS_FILM_EXPLORATION', {}).items()}, **owned['ATLAS_FILM_EXPLORATION']}, facets,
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
