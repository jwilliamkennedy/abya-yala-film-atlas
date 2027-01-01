"""The very last step of the rebuild: divide the public data in two (John, 24 Dec 2026: "split").

beta/atlas-data.js     what the map needs to open: names, lands, films, tags, still addresses, watch links.
beta/atlas-detail.js   what is read once a film is open: the pages each record, film, theme and still is cited from, the
                       credit under a still, and the title index the flat map searches. The home page asks for it after its
                       first view; flat.html loads it straight after atlas-data.js.
Nothing is lost between them: atlas-detail.js puts every value back where it was, and this step refuses to write unless the
two files together give exactly the data it was handed. Each names the build it belongs to (ATLAS_BUILD): a tab opened before a
publish is handed the new atlas-detail.js whatever it asks for, and would put a new still's credit under the old still. It leaves
that file aside, and shows no sources until the page is loaded again. ATLAS_UNCITED names any filmmaker with no page cited: the home page's
programme passes over their films before the addresses themselves have come.

usage: python3 tools/atlas/split_file.py beta            split
       python3 tools/atlas/split_file.py beta --reset    an empty atlas-detail.js (start of a rebuild: atlas-data.js is whole)
       python3 tools/atlas/split_file.py beta --check    exits 1 if atlas-data.js still carries what belongs in the other
Python reads the two together through tools/atlas/public_rows.py."""
import copy, hashlib, json, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from public_file import LINE  # noqa: E402  (one table per line)

MEDIA = ('title', 'sourceURL', 'publisher', 'kind')
TAGS = (('primaryTheme', 1), ('weaveForm', 2), ('weaveLength', 3))
dumps = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))

# The film tags are in ATLAS_THEMES_1103 already; atlas-data.js ends by copying them onto the films that need them.
FILL = ('(()=>{const T=window.ATLAS_THEMES_1103,F={};for(const [k,v] of Object.entries(T.families))for(const t of v)F[t]=k;'
        'for(const r of window.ATLAS_FLAT.records)for(const f of r.films||[]){const d=T.films[f.id];if(!d||f.themes)continue;'
        'f.themes=d[0].map(term=>({term,family:F[term]}));if(d[1])f.primaryTheme=d[1];if(d[2])f.weaveForm=d[2];if(d[3])f.weaveLength=d[3];}})();')
# The browser's half of join(), below. A source that a page's script added in the meantime stays.
JOIN = ('(()=>{const D=window.ATLAS_DETAIL,M=window.ATLAS_PROFILE_MEDIA,T=window.ATLAS_THEMES_1103,F=window.ATLAS_FACETS;if(F&&D.titleIndex)F.titleIndex=D.titleIndex;'
        'if(!D.records||D.of!==window.ATLAS_BUILD)return;'
        'for(const [id,d] of Object.entries(D.themes))if(T.films[id])T.films[id][4]=d;'
        'for(const r of window.ATLAS_FLAT.records){const d=D.records[r.id];if(!d)continue;'
        'if(d.s){const have=new Set(d.s.map(s=>s.url));r.sources=[...d.s,...(r.sources||[]).filter(s=>!have.has(s.url))];}'
        'for(const f of r.films||[]){const x=d.f?.[f.id];if(x?.[0])f.sourceURL=x[0];const th=x?.[1]||D.themes[f.id];if(th)f.themeSource=th;}}'
        'for(const [id,d] of Object.entries(D.media))if(M[id])Object.assign(M[id],d);'
        'window.dispatchEvent?.(new Event("atlas-detail"));})();')
HEAD = '/* The second half of the atlas data, asked for after the first view: made by tools/atlas/split_file.py, which says what is in it. */\n'


def read(path):
    """[(prefix, name, value or None, suffix, line)] for every line of atlas-data.js, and the tables joined up."""
    lines, g = [], {}
    for line in path.read_text(encoding='utf-8').split('\n'):
        m = LINE.match(line)
        name = m and (m[2] or m[3])
        if not m or not m[4].startswith(('{', '[')):
            lines.append((None, None, None, None, line))
            continue
        v = json.loads(m[4])
        lines.append((m[1], name, v, m[5], line))
        if m[2]:
            g[name] = v
        else:
            t = g
            for p in name.split('.'):
                t = t.setdefault(p, {})
            t.update(v)
    return lines, g


def part(g):
    """Takes the detail out of the tables, in place, and returns it."""
    th = g['ATLAS_THEMES_1103']
    family = {t: k for k, v in th['families'].items() for t in v}
    D = {'records': {}, 'themes': {}, 'media': {}, 'titleIndex': g.get('ATLAS_FACETS', {}).pop('titleIndex', {})}
    for id_, d in th['films'].items():
        if len(d) > 4:
            if d[4]:
                D['themes'][id_] = d[4]
            del d[4:]
    for r in g['ATLAS_FLAT']['records']:
        out = {}
        if r.get('sources'):
            out['s'] = r['sources']
            r['sources'] = [dict(s) for s in r['sources'] if s.get('type')]   # territory-fixes.js reads these at the start
            if not r['sources']:
                del r['sources']
        for f in r.get('films') or []:
            url, theme = f.pop('sourceURL', None), f.pop('themeSource', None)
            shared = D['themes'].get(f['id'])
            row = [url or 0] + ([theme] if theme and theme != shared else [])
            if any(row):
                out.setdefault('f', {})[f['id']] = row
            d = th['films'].get(f['id'])
            if d and f.get('themes') == [{'term': t, 'family': family.get(t)} for t in d[0]] and all((f.get(k) or '') == (d[i] or '') for k, i in TAGS):
                for k in ('themes', 'primaryTheme', 'weaveForm', 'weaveLength'):
                    f.pop(k, None)
        if out:
            D['records'][r['id']] = out
    for id_, m in g['ATLAS_PROFILE_MEDIA'].items():
        moved = {k: m.pop(k) for k in MEDIA if k in m}
        if moved:
            D['media'][id_] = moved
    return D


def join(g, D):
    """The whole data again, in place. The same as FILL and JOIN do in a browser."""
    th = g.get('ATLAS_THEMES_1103', {})
    family = {t: k for k, v in th.get('families', {}).items() for t in v}
    films = th.get('films', {})
    records = g.get('ATLAS_FLAT', {}).get('records', [])
    for r in records:
        for f in r.get('films') or []:
            d = films.get(f['id'])
            if d and 'themes' not in f:
                f['themes'] = [{'term': t, 'family': family.get(t)} for t in d[0]]
                f.update({k: d[i] for k, i in TAGS if d[i]})
    if not D.get('records'):
        return g
    for id_, d in films.items():
        if id_ in D['themes']:
            d[4:] = [D['themes'][id_]]
    for r in records:
        d = D['records'].get(r['id'], {})
        if d.get('s'):
            r['sources'] = d['s']
        for f in r.get('films') or []:
            x = d.get('f', {}).get(f['id'], [])
            theme = x[1] if len(x) > 1 else D['themes'].get(f['id'])
            if x and x[0]:
                f['sourceURL'] = x[0]
            if theme:
                f['themeSource'] = theme
    for id_, m in D['media'].items():
        g['ATLAS_PROFILE_MEDIA'].setdefault(id_, {}).update(m)
    if D.get('titleIndex'):
        g['ATLAS_FACETS']['titleIndex'] = D['titleIndex']
    return g


def detail(site):
    """The object in <site>/atlas-detail.js, or {} where there is none."""
    path = pathlib.Path(site) / 'atlas-detail.js'
    m = path.exists() and re.search(r'^window\.ATLAS_DETAIL=(.*);$', path.read_text(encoding='utf-8'), re.M)
    return json.loads(m[1]) if m else {}


def even(o):
    """For comparing: an empty value and a missing one read the same to every page."""
    if isinstance(o, dict):
        return {k: even(v) for k, v in o.items() if v not in (None, '')}
    if isinstance(o, list):
        o = [even(x) for x in o]
        while o and o[-1] in (None, ''):
            o.pop()
        return o
    return o


def run(site, mode=''):
    site = pathlib.Path(site)
    data, out = site / 'atlas-data.js', site / 'atlas-detail.js'
    write = lambda D: out.write_text(HEAD + 'window.ATLAS_DETAIL=' + dumps(D) + ';\n' + JOIN + '\n', encoding='utf-8')
    if mode == '--reset':
        write({})
        return 0
    lines, g = read(data)
    if FILL in data.read_text(encoding='utf-8') and detail(site):
        print('split: already in two files')
        return 0
    if mode == '--check':
        print('split: atlas-data.js is whole')
        return 1
    whole, before = copy.deepcopy(g), data.stat().st_size
    D = part(g)
    if even(join(copy.deepcopy(g), json.loads(dumps(D)))) != even(whole):
        sys.exit('split: the two halves do not make the whole; nothing written')
    uncited = [r['id'] for r in whole['ATLAS_FLAT']['records'] if not any(re.match('https:', s.get('url') or '') for s in (r.get('sources') or [])[:2])]
    text = []
    for prefix, name, v, suffix, line in lines:
        if prefix is None:
            text.append(line)
        elif prefix.startswith('window.') and 'Object.assign' not in prefix:   # the additions below are in the table now
            text.append(prefix + dumps(v) + suffix)
    while text and not text[-1].strip():
        text.pop()
    first = '\n'.join(text) + '\nwindow.ATLAS_UNCITED=' + dumps(uncited) + ';\n'
    D['of'] = hashlib.sha256(first.encode('utf-8')).hexdigest()[:8]
    data.write_text(first + 'window.ATLAS_BUILD=' + dumps(D['of']) + ';\n' + FILL + '\n', encoding='utf-8')
    write(D)
    print(f'split: {before / 1e6:.1f} MB -> {data.stat().st_size / 1e6:.1f} MB to open, {out.stat().st_size / 1e6:.1f} MB after')
    return 0


if __name__ == '__main__':
    sys.exit(run(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ''))
