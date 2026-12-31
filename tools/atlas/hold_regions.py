"""A copy of the atlas folder without the regions held back (tools/atlas/main-hold.json).
The main site is built from this copy, and so is the beta while "beta" is true in that file (tools/rebuild_pages.sh does it);
the atlas itself is not changed.

usage: python3 tools/atlas/hold_regions.py <atlas folder> <new folder>
  A filmmaker is held when every country of the record is on the list, or every land of the record is in those countries. A film goes when no other filmmaker holds a credit
  for it. A land goes when every country it names is on the list. The ids held are written to <new folder>/held.json.
       python3 tools/atlas/hold_regions.py --clean <new folder>/held.json <built beta folder>
  Removes files of that build that are named for a held film or filmmaker (pages, stored stills)."""
import csv, glob, json, os, re, shutil, sys

HOLD = set(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'main-hold.json')))['countries'])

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
    c = sift('films*.csv', lambda r: r['film_id'] not in gone)
    d = sift('lands.csv', lambda r: not held(r['country_codes']))
    sift('ids.csv', lambda r: not ({r['former_id'], r['current_id']} & (makers | gone)))
    json.dump({'filmmakers': sorted(makers), 'films': sorted(gone)}, open(os.path.join(dst, 'held.json'), 'w'))
    print(f'held for the beta: {a} filmmakers, {b} credits, {c} films, {d} lands')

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

if __name__ == '__main__':
    clean(*sys.argv[2:4]) if sys.argv[1] == '--clean' else make(*sys.argv[1:3])
