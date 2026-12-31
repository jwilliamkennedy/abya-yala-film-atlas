"""A copy of the atlas folder without the regions held back (tools/atlas/main-hold.json).
The main site is built from this copy, and so is the beta while "beta" is true in that file (tools/rebuild_pages.sh does it);
the atlas itself is not changed.

usage: python3 tools/atlas/hold_regions.py <atlas folder> <new folder>
  A filmmaker is held when every country of the record is on the list, or every land of the record is in those countries. A film goes when no other filmmaker holds a credit
  for it. A land goes when every country it names is on the list. The ids held are written to <new folder>/held.json.
  The copy's lists lose the held countries, and the languages no film is left in: those only held films used, and
  those of a region whose every listed country is held.
       python3 tools/atlas/hold_regions.py --clean <new folder>/held.json <built beta folder>
  Removes files of that build that are named for a held film or filmmaker (pages, stored stills).
       python3 tools/atlas/hold_regions.py --lands <new folder>/held.json <built beta folder>
  Takes the held lands out of that build's shapes file (territories-data.js), after tools/atlas/build.py and before the
  land points are made from it. The atlas's own points come back from the lands table when their lands do; the shapes
  taken from Native Land cannot, so they are kept in tools/pages/held/territories.json.
       python3 tools/atlas/hold_regions.py --restore <beta folder>
  Puts those shapes back where they were, before a build that holds nothing (tools/rebuild_pages.sh runs all of this)."""
import csv, glob, json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
STASH = os.path.normpath(os.path.join(HERE, '..', 'pages', 'held', 'territories.json'))
SHAPES = 'window.ATLAS_TERRITORIES='

HOLD = set(json.load(open(os.path.join(HERE, 'main-hold.json')))['countries'])

def read(f):
    with open(f, encoding='utf-8-sig', newline='') as h:
        r = csv.DictReader(h)
        return r.fieldnames, list(r)

def write(f, cols, rows):
    with open(f, encoding='utf-8-sig', newline='') as h:
        raw = h.read(4096)
    with open(f, 'w', encoding='utf-8', newline='') as h:
        w = csv.DictWriter(h, cols, lineterminator='\r\n' if '\r\n' in raw else '\n')
        w.writeheader()
        w.writerows(rows)

def held(codes):
    codes = {c.strip() for c in (codes or '').split(';') if c.strip()}
    return bool(codes) and codes <= HOLD

def make(src, dst):
    shutil.copytree(src, dst)
    m = os.path.join(dst, 'master')
    makers, films, kept = set(), set(), set()
    def sift(pattern, keep):
        n = 0
        for f in sorted(glob.glob(os.path.join(m, pattern))):
            cols, rows = read(f)
            left = [r for r in rows if keep(r)]
            n += len(rows) - len(left)
            write(f, cols, left)
        return n
    away = {r['land_id'] for r in read(os.path.join(m, 'lands.csv'))[1] if held(r['country_codes'])}
    def maker(r):
        lands = set(re.findall(r'\[([^\[\]]+)\]\s*(?:;|$)', r['lands'] or ''))
        if held(r['country_codes']) or (lands and lands <= away):
            makers.add(r['filmmaker_id'])
        return r['filmmaker_id'] not in makers
    def credit(r):
        (films if r['filmmaker_id'] in makers else kept).add(r['film_id'])
        return r['filmmaker_id'] not in makers
    a = sift('filmmakers*.csv', maker)
    b = sift('credits*.csv', credit)
    sift('credit-facts*.csv', lambda r: r['filmmaker_id'] not in makers)
    gone = films - kept
    spoken, left = set(), set()
    def film(r):
        (spoken if r['film_id'] in gone else left).update(x.strip() for x in (r.get('languages') or '').split(';') if x.strip())
        return r['film_id'] not in gone
    c = sift('films*.csv', film)
    d = sift('lands.csv', lambda r: not held(r['country_codes']))
    sift('ids.csv', lambda r: not ({r['former_id'], r['current_id']} & (makers | gone)))
    # the lists: the held countries, and the languages no film is left in
    regions = {True: set(), False: set()}
    def country(r):
        regions[r['code'] in HOLD].add(r.get('region') or '')
        return r['code'] not in HOLD
    e = sift('lists/countries.csv', country)
    wholly = regions[True] - regions[False] - {''}
    tongues = set()
    def language(r):
        if r['label'] not in left and (r['label'] in spoken or (r.get('region') or '') in wholly):
            tongues.add(r['label'])
        return r['label'] not in tongues
    g = sift('lists/languages.csv', language)
    json.dump({'filmmakers': sorted(makers), 'films': sorted(gone), 'lands': sorted(away), 'languages': sorted(tongues)}, open(os.path.join(dst, 'held.json'), 'w'))
    print(f'held back: {a} filmmakers, {b} credits, {c} films, {d} lands, {e} countries, {g} languages')

def clean(ids, folder):
    h = json.load(open(ids))
    off = set(h['filmmakers']) | set(h['films'])
    n = 0
    for at, _, names in os.walk(folder):
        for name in names:
            if off & set(re.findall(r'(?:DIR|FILM)-\d+', name)):
                os.remove(os.path.join(at, name))
                n += 1
    # the list of when each film first appeared keeps its history between builds, so it is cut here
    p = os.path.join(folder, 'data', 'first-seen.json')
    raw = open(p, encoding='utf-8').read()
    d = json.loads(raw)
    d['dates'] = {day: left for day, films in d['dates'].items() if (left := [f for f in films if f not in off])}
    with open(p, 'w', encoding='utf-8') as h:
        json.dump(d, h, ensure_ascii=False, separators=(',', ':') if '": ' not in raw[:200] else None)
    print(f'{n} files of held records removed from the build')

def shapes(folder):
    p = os.path.join(folder, 'territories-data.js')
    text = open(p, encoding='utf-8').read()
    body, end = json.JSONDecoder().raw_decode(text[len(SHAPES):])
    return p, body, text[len(SHAPES) + end:]

def put(p, body, tail):
    # written as tools/atlas/lands.py writes it
    open(p, 'w', encoding='utf-8').write(SHAPES + json.dumps(body, ensure_ascii=False, separators=(',', ':')) + tail)

def lands(ids, folder):
    off = {i[5:] for i in json.load(open(ids))['lands'] if i.startswith('LAND-')}
    p, body, tail = shapes(folder)
    gone = [(at, f) for at, f in enumerate(body['features']) if str(f['id']) in off]
    if gone:
        new = [{'at': at, 'feature': f} for at, f in gone if not f['properties'].get('atlasOwn')]
        again = {str(s['feature']['id']) for s in new}
        old = [s for s in (json.load(open(STASH, encoding='utf-8')) if os.path.exists(STASH) else []) if str(s['feature']['id']) not in again]
        if new:
            os.makedirs(os.path.dirname(STASH), exist_ok=True)
            with open(STASH, 'w', encoding='utf-8') as h:
                json.dump(sorted(old + new, key=lambda s: s['at']), h, ensure_ascii=False, separators=(',', ':'))
        body['features'] = [f for f in body['features'] if str(f['id']) not in off]
        put(p, body, tail)
    print(f'{len(gone)} held lands taken out of the shapes file ({len(body["features"])} left)')

def restore(folder):
    if not os.path.exists(STASH):
        return
    p, body, tail = shapes(folder)
    have, n = {str(f['id']) for f in body['features']}, 0
    for s in sorted(json.load(open(STASH, encoding='utf-8')), key=lambda s: s['at']):
        if str(s['feature']['id']) not in have:
            body['features'].insert(min(s['at'], len(body['features'])), s['feature'])
            n += 1
    if n:
        put(p, body, tail)
    os.remove(STASH)
    print(f'{n} shapes of lands no longer held put back in the shapes file')

if __name__ == '__main__':
    {'--clean': clean, '--lands': lands, '--restore': restore}.get(sys.argv[1], make)(*(sys.argv[2:] if sys.argv[1].startswith('--') else sys.argv[1:3]))
