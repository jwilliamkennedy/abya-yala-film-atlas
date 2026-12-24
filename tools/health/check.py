"""Nightly: export the public beta, test every image, watch and source link, and list films still without an image.
Outputs (in out/): report.md, broken.csv, missing-images.csv, stills.csv.

stills.csv counts the nights in a row each still has failed (it reads last night's copy from prev/stills.csv). The private
repository's Upkeep job takes a still off the record once it has failed long enough; the film then shows a title card and joins
the entry area's list of films with no image."""
import json, csv, os, sys, requests, re, time
from urllib.parse import urljoin
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8772/beta/"
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse
d = json.load(open(sys.argv[1]))
S = requests.Session(); S.headers['User-Agent'] = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/124 Safari/537.36 IndigenousCinemaAtlas-linkcheck/1.0'
def test(u):
    u = urljoin(BASE, u)
    try:
        r = S.head(u, timeout=15, allow_redirects=True)
        if r.status_code in (403, 405) or r.status_code >= 400: r = S.get(u, timeout=20, allow_redirects=True, stream=True)
        return r.status_code
    except Exception as e:
        return 'error'
jobs = []
for r in d:
    for f in r['films']:
        if f['image']: jobs.append(('image', r, f, f['image']))
        for w in f['watch']: jobs.append(('watch', r, f, w))
    for s in r['sources'][:3]: jobs.append(('source', r, None, s['url']))
urls = sorted({j[3] for j in jobs})
with ThreadPoolExecutor(16) as ex: status = dict(zip(urls, ex.map(test, urls)))
BOT = {401, 403, 405, 406, 429, 999}
bad = [j for j in jobs if status[j[3]] == 'error' or (isinstance(status[j[3]], int) and status[j[3]] >= 400 and status[j[3]] not in BOT)]
walled = [j for j in jobs if status[j[3]] in BOT]
with open('out/broken.csv', 'w', newline='', encoding='utf-8') as fh:
    w = csv.writer(fh); w.writerow(['kind', 'status', 'record_id', 'filmmaker', 'film_id', 'film', 'url'])
    for k, r, f, u in bad: w.writerow([k, status[u], r['id'], r['name'], f and f['id'], f and f['title'], u])
# Stills: nights in a row, by address. A still kept on the site itself is checked too. If a tenth of them fail at once, the
# fault is the night's connection and not the stills: nothing is counted that night.
before = {}
if os.path.exists('prev/stills.csv'):
    before = {r['image_url']: r for r in csv.DictReader(open('prev/stills.csv', encoding='utf-8'))}
today = time.strftime('%Y-%m-%d', time.gmtime())
stills, failing = sorted({j[3] for j in jobs if j[0] == 'image'}), {j[3] for j in bad if j[0] == 'image'}
steady = len(failing) < max(20, len(stills) / 10)
rows = {}
for k, r, f, u in jobs:
    if k != 'image' or u not in failing or (f['id'], u) in rows: continue
    was = before.get(u)
    nights = int(was['nights']) if was else 0
    if steady and not (was and was['last'] == today): nights += 1
    rows[(f['id'], u)] = [f['id'], f['title'], r['name'], status[u], nights, was['since'] if was else today, today, u, f['imagePage']]
with open('out/stills.csv', 'w', newline='', encoding='utf-8') as fh:
    w = csv.writer(fh); w.writerow(['film_id', 'title', 'filmmaker', 'status', 'nights', 'since', 'last', 'image_url', 'image_page']); w.writerows(rows.values())
missing = [(r, f) for r in d for f in r['films'] if not f['image']]
with open('out/missing-images.csv', 'w', newline='', encoding='utf-8') as fh:
    w = csv.writer(fh); w.writerow(['film_id', 'title', 'year', 'filmmaker', 'record_id', 'credit_source', 'image_url', 'image_page', 'notes'])
    for r, f in sorted(missing, key=lambda x: x[1]['title'].lower()): w.writerow([f['id'], f['title'], f['year'] or '', r['name'], r['id'], f['source'], '', '', ''])
by = lambda k: sum(1 for j in bad if j[0] == k)
tot = lambda k: sum(1 for j in jobs if j[0] == k)
rep = (f"# Atlas health\n\nBroken means not found, gone, server error or unreachable. Sites that refuse automated checks ({len(walled)} links) are not counted as broken.\n\n- Images: {by('image')} broken of {tot('image')}{'' if steady else ' (too many at once: not counted tonight)'}\n- Watch links: {by('watch')} broken of {tot('watch')}\n"
       f"- Source links: {by('source')} broken of {tot('source')}\n- Films without an image: {len(missing)} of {sum(len(r['films']) for r in d)}\n\n"
       "Details: broken.csv. Films to find images for: missing-images.csv (add each image as a \"correct\" row in the Queue (atlas/queue/proposals.csv): image_url, image_page, image_credit).\n")
# Data invariants: catches a layer that duplicates or drops records
import unicodedata
nm = lambda s: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()).strip()
seen, dupe_names, dupe_films = {}, [], []
for r in d:
    for a in [r['name']] + r['aliases']:
        k = nm(a)
        if k and k in seen and seen[k] != r['id']: dupe_names.append(f"{a}: {seen[k]} and {r['id']}")
        seen.setdefault(k, r['id'])
    titles = [nm(f['title']) for f in r['films']]
    dupe_films += [f"{r['name']}: {t}" for t in set(titles) if titles.count(t) > 1]
ids = [r['id'] for r in d]
rep += (f"\n## Data checks\n\n- Filmmakers on the public map: {len(d)}; films: {sum(len(r['films']) for r in d)}\n"
        f"- Duplicate record IDs: {len(ids) - len(set(ids))}\n- Names or aliases shared by two records: {len(dupe_names)}\n- Same title twice under one filmmaker: {len(dupe_films)}\n")
for x in (dupe_names + dupe_films)[:40]: rep += f"  - {x}\n"
# Addresses: a record on the main site whose id is missing from the beta loses its page at the next promotion.
# Removals are expected; a record that is still on the beta under another id has been renumbered, and its old links break.
try:
    def _load(p):
        mk, fl = {}, {}
        sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'atlas'))
        import public_rows  # data/atlas-published.csv where it still exists (main site), else the site's atlas-data.js
        for r in public_rows.rows(p):
            mk[r['filmmaker_id']] = nm(r['name'])
            if r['film_id']: fl[(r['film_id'], r['filmmaker_id'])] = nm(r['title'])
        return mk, fl
    mmk, mfl = _load('data/atlas-published.csv'); bmk, bfl = _load('beta/data/atlas-published.csv')
    gone_mk = [i for i in mmk if i not in bmk]; bnames = {}
    for i, n in bmk.items(): bnames.setdefault(n, i)
    ren_mk = [f"{i} is now {bnames[mmk[i]]}" for i in gone_mk if mmk[i] in bnames]
    bfilm_ids = {i for i, _ in bfl}; btitles = {}
    for (i, m), t in bfl.items(): btitles.setdefault((m, t), i)
    gone_fl = sorted({i for i, _ in mfl} - bfilm_ids)
    ren_fl = sorted({f"{i} is now {btitles[(m, t)]}" for (i, m), t in mfl.items() if i not in bfilm_ids and (m, t) in btitles})
    rep += (f"\n## Addresses\n\n- Filmmaker pages on the main site with no page on the beta: {len(gone_mk)} ({len(ren_mk)} look renumbered)\n"
            f"- Film ids on the main site missing from the beta: {len(gone_fl)} ({len(ren_fl)} look renumbered)\n")
    for x in (ren_mk + ren_fl)[:40]: rep += f"  - {x}\n"
except Exception as e:
    rep += f"\n## Addresses\n\n- not checked ({type(e).__name__})\n"
open('out/report.md', 'w').write(rep); print(rep)
