"""The published atlas as rows with the master's column names (one row per credit), for the health and QA tools.

Since 13 Dec 2026 the public site no longer carries the detailed export (beta/data/atlas-published.csv). The tools read:
  rows('beta')                  what the public site publishes: the records in beta/atlas-data.js (also '.', the main site)
  rows('<research>/atlas')      the master itself (private research repository), when the tool runs beside it
  rows('<file>.csv')            an older export, if the file exists; a path to a missing atlas-published.csv falls back
                                to the atlas-data.js of the site it belonged to (so old workflow arguments keep working)
facets('beta') gives the film tags (language, theme, form, length) as rows, from ATLAS_FACETS.
Standard library only. The globe makes the same rows in the browser (beta/assets/globe.js, bakedPublicRows)."""
import csv, json, os, re

csv.field_size_limit(10 ** 8)


def baked_globals(site_dir):
    """The window.X globals of <site_dir>/atlas-data.js, with the Object.assign additions applied."""
    g = {}
    path = os.path.join(site_dir, 'atlas-data.js')
    with open(path, encoding='utf-8') as fh:
        for line in fh:
            m = re.match(r'window\.(\w+)=(.*);\s*$', line)
            if m and not m.group(2).startswith('Object.assign'):
                g[m.group(1)] = json.loads(m.group(2))
                continue
            m = re.match(r'(?:window\.)?Object\.assign\(window\.([\w.]+),(.*)\);\s*$', line)
            if m:
                target = g
                parts = m.group(1).split('.')
                for p in parts[:-1]:
                    target = target.setdefault(p, {})
                target.setdefault(parts[-1], {}).update(json.loads(m.group(2)))
    import split_file  # the second half of the data, atlas-detail.js (24 Dec 2026)
    return split_file.join(g, split_file.detail(site_dir))


def _j(v):
    if isinstance(v, list):
        return '; '.join(str(x) for x in v if x not in (None, ''))
    return '' if v is None else str(v)


def _detail(s):
    return ' | '.join([s.get('type') or '', s.get('authority') or '', s.get('checkedOn') or '']).rstrip(' |')


def from_baked(site_dir):
    g = baked_globals(site_dir)
    records = g.get('ATLAS_FLAT', {}).get('records', [])
    media, watch = g.get('ATLAS_PROFILE_MEDIA', {}), g.get('ATLAS_FILM_EXPLORATION', {})
    names = {}
    for n in g.get('ATLAS_NAMES_DATA', {}).get('records', []):
        names[n['id']] = n.get('name', '')
    for k in ('ATLAS_RESEARCH_ADDITIONS', 'ATLAS_SOUTH_AMERICA_50', 'ATLAS_SOUTH_AMERICA_50_BATCH2'):
        for n in g.get(k, {}).get('lands', []):
            names[n['id']] = n.get('name', '')
    edges = {}
    for e in g.get('ATLAS_LAND_CROSSINDEX', {}).get('edges', []):
        edges.setdefault(e['record'], []).append(e['land'])
    credits = {}
    for r in records:
        for f in r.get('films') or []:
            credits.setdefault(f['id'], []).append(r['id'])
    out = []
    for r in records:
        s = r.get('sources') if isinstance(r.get('sources'), list) else []
        maker = {'filmmaker_id': r['id'], 'name': r.get('name', ''),
                 'aliases': _j([a if isinstance(a, str) else (a or {}).get('name', '') for a in r.get('aliases') or []]),
                 'entity': r.get('entity', ''), 'nation': r.get('nation', ''), 'community': r.get('community', ''),
                 'affiliation_basis': r.get('affiliation', ''), 'country_codes': _j(r.get('countryCodes')),
                 'country_basis': r.get('countryBasis', ''),
                 'lands': '; '.join(f'{names.get(l, "")} [{l}]'.strip() for l in dict.fromkeys(edges.get(r['id'], []))),
                 'status': r.get('status', ''), 'review_status': r.get('auditStatus', ''), 'maker_evidence': r.get('evidence', '')}
        for i in range(3):
            x = s[i] if i < len(s) else {}
            maker[f'source_{i + 1}_url'] = x.get('url', '')
            maker[f'source_{i + 1}_quote'] = x.get('evidence', '')
            maker[f'source_{i + 1}_detail'] = _detail(x) if x else ''
        maker['more_sources'] = '\n'.join(' | '.join([x.get('url', ''), x.get('evidence', ''), _detail(x)]) for x in s[3:])
        for f in (r.get('films') or [{}]):
            m, w = media.get(f.get('id'), {}), (watch.get(f.get('id')) or {}).get('links', [])
            row = dict(maker, film_id=f.get('id', ''), title=f.get('title', ''), year=_j(f.get('year')), credit=f.get('credit', ''),
                       medium=f.get('medium', ''), runtime_min=_j(f.get('runtimeMinutes')),
                       co_directed_with=_j([x for x in credits.get(f.get('id'), []) if x != r['id']]), film_source=f.get('sourceURL', ''),
                       languages=_j(f.get('languageLabels')), language_codes=_j(f.get('languageCodes')),
                       language_source=f.get('languageSource', ''), language_note=f.get('languageNote', ''),
                       themes=_j([t if isinstance(t, str) else (t or {}).get('term') for t in f.get('themes') or []]),
                       primary_theme=f.get('primaryTheme', ''), form=f.get('weaveForm', ''),
                       length={'S': 'Short', 'F': 'Feature'}.get(f.get('weaveLength'), f.get('weaveLength', '')),
                       theme_source=f.get('themeSource', ''), image_url=m.get('image', ''), image_original=m.get('originalImage', ''),
                       image_page=m.get('sourceURL', ''), image_credit=m.get('publisher', ''), image_kind=m.get('kind', ''),
                       image_rights=m.get('rightsStatus', ''))
            for n in (1, 2):
                l = w[n - 1] if len(w) >= n else {}
                row[f'watch_{n}_label'], row[f'watch_{n}_url'], row[f'watch_{n}_note'] = l.get('title', ''), l.get('url', ''), l.get('context', '')
            out.append({k: ('' if v is None else str(v)) for k, v in row.items()})
    return out


def from_master(atlas):
    d = os.path.join(atlas, 'master')
    makers, out = {}, []
    files = sorted(os.listdir(d))
    for f in files:
        if re.match(r'filmmakers(-[a-z]{1,2}-[a-z]{1,2})?\.csv$', f):
            for m in csv.DictReader(open(os.path.join(d, f), encoding='utf-8-sig', newline='')):
                makers[m['filmmaker_id']] = m
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from schema import master_film_rows   # either layout: one row per credit, or films and credits tables
    films = master_film_rows(atlas)
    films.sort(key=lambda r: int(r.get('row') or 0))
    for f in films:
        r = dict(makers.get(f['filmmaker_id'], {}))
        r.update({k: v for k, v in f.items() if k != 'row'})
        out.append(r)
    return out


def rows(source='beta'):
    if os.path.isdir(os.path.join(source, 'master')):
        return from_master(source)
    if source.endswith('.csv'):
        if os.path.exists(source):
            return list(csv.DictReader(open(source, encoding='utf-8-sig', newline='')))
        source = os.path.dirname(os.path.dirname(source)) or '.'     # <site>/data/atlas-published.csv -> <site>
    if source.endswith('.js'):
        source = os.path.dirname(source) or '.'
    return from_baked(source)


def facets(site_dir='beta'):
    out = []
    for fid, v in baked_globals(site_dir).get('ATLAS_FACETS', {}).get('films', {}).items():
        out += [{'film_id': fid, 'field': 'language', 'value': x} for x in v.get('l') or []]
        out += [{'film_id': fid, 'field': 'theme', 'value': x, 'basis': 'primary theme' if x == v.get('p') else ''} for x in v.get('t') or []]
        out += [{'film_id': fid, 'field': 'form', 'value': x} for x in (v.get('f') or '').split('; ') if x]
        out += [{'film_id': fid, 'field': 'length', 'value': v['n']}] if v.get('n') else []
    return out


if __name__ == '__main__':
    import sys
    rs = rows(sys.argv[1] if len(sys.argv) > 1 else 'beta')
    print(len(rs), 'rows', len({r['filmmaker_id'] for r in rs}), 'filmmakers', len({r['film_id'] for r in rs if r['film_id']}), 'films')
