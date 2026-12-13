"""Archive addresses for the pages the atlas rests on.

For every source page in the published atlas (identity sources, credit sources, theme and language sources,
image pages, Watch pages that are not a video player) this records a Wayback Machine copy: the latest one the
Internet Archive already holds, or, where it holds none, a copy requested now.

Usage: python3 tools/health/wayback.py beta STATE_DIR [link-audit urls.csv]
STATE_DIR holds wayback.csv from earlier runs (the ci-wayback branch); the run adds to it and never drops a row
that has a copy. Writes STATE_DIR/wayback.csv, STATE_DIR/report.md and STATE_DIR/repairable.csv (pages the last
link audit found broken that have a copy: each is a ready correction for the Queue).

Environment: BUDGET (seconds for the whole run, default 6000), SAVES (most new copies to request, default 600),
LIMIT (only the first N pages, for a trial run).
"""
import csv, os, re, sys, time, threading
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse, quote
import requests

SRC, STATE = sys.argv[1], sys.argv[2]
AUDIT = sys.argv[3] if len(sys.argv) > 3 else ''
BUDGET = float(os.environ.get('BUDGET') or 6000)
SAVES = int(os.environ.get('SAVES') or 600)
LIMIT = int(os.environ.get('LIMIT') or 0)
TODAY = time.strftime('%Y-%m-%d', time.gmtime())
RETRY_DAYS = 30          # look again for a copy of a page that had none
MAX_TRIES = 3            # requests for a new copy, per page
COLS = ['url', 'kinds', 'wayback_url', 'captured', 'how', 'checked', 'tries', 'note']
UA = 'IndigenousCinemaAtlas-archive/1.0 (+https://indigenouscinemaatlas.org; source preservation)'

# Players and storefronts: a copy keeps no film and often no page. Their links are tested by the link audit instead.
NO_COPY = ('youtube.com', 'youtu.be', 'youtube-nocookie.com', 'vimeo.com', 'tv.apple.com', 'primevideo.com',
           'amazon.com', 'tubitv.com', 'netflix.com', 'facebook.com', 'instagram.com', 'tiktok.com', 'x.com',
           'twitter.com', 'linkedin.com', 'archive.org')
ORDER = ['identity', 'credit', 'theme', 'language', 'image page', 'watch']


def host(u):
    return urlparse(u).netloc.lower().removeprefix('www.')


def skipped(u):
    h = host(u)
    return any(h == d or h.endswith('.' + d) for d in NO_COPY)


def collect(path):
    """Every source page in the published atlas, with what it is a source for."""
    kinds = defaultdict(set)
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'atlas'))
    import public_rows  # the records as published (atlas-data.js), or the private master when given its folder
    for r in public_rows.rows(path):
        for i in (1, 2, 3):
            u = (r.get(f'source_{i}_url') or '').strip()
            if u.startswith('http'): kinds[u].add('identity')
        for line in (r.get('more_sources') or '').splitlines():
            u = line.split(' | ')[0].strip()
            if u.startswith('http'): kinds[u].add('identity')
        for col, kind in (('film_source', 'credit'), ('theme_source', 'theme'), ('language_source', 'language'),
                          ('image_page', 'image page'), ('watch_1_url', 'watch'), ('watch_2_url', 'watch')):
            for u in re.split(r'\s*;\s*', r.get(col) or ''):
                if u.startswith('http'): kinds[u.strip()].add(kind)
    return kinds


def rank(ks):
    return min(ORDER.index(k) for k in ks)


def load_state(path):
    if not os.path.exists(path): return {}
    return {r['url']: r for r in csv.DictReader(open(path, newline='', encoding='utf-8'))}


def days_since(d):
    try: return (time.time() - time.mktime(time.strptime(d, '%Y-%m-%d'))) / 86400
    except Exception: return 1e9


S = requests.Session(); S.headers['User-Agent'] = UA
pace_lock = threading.Lock(); last = [0.0]; stop = threading.Event()


def pace(gap):
    with pace_lock:
        wait = last[0] + gap - time.time()
        last[0] = max(time.time(), last[0] + gap)
    if wait > 0: time.sleep(wait)


def latest_copy(u):
    """The Internet Archive's most recent good copy of u: (wayback_url, YYYY-MM-DD), (None, None), or 'error'."""
    api = 'https://archive.org/wayback/available?timestamp=' + time.strftime('%Y%m%d', time.gmtime()) + '&url=' + quote(u, safe='')
    for attempt in range(3):
        if stop.is_set(): return 'error'
        pace(0.4)
        try:
            r = S.get(api, timeout=30)
            if r.status_code == 200:
                c = (r.json().get('archived_snapshots') or {}).get('closest') or {}
                if c.get('available') and str(c.get('status', '')).startswith('2') and c.get('url'):
                    t = c.get('timestamp', '')
                    return c['url'].replace('http://web.archive.org', 'https://web.archive.org'), f'{t[:4]}-{t[4:6]}-{t[6:8]}'
                return None, None
            if r.status_code in (429, 503): time.sleep(20 * (attempt + 1)); continue
        except Exception:
            time.sleep(5)
    return 'error'


def save_copy(u):
    """Ask the Wayback Machine for a new copy. Returns (wayback_url, date) or a short reason it failed."""
    try:
        r = S.get('https://web.archive.org/save/' + u, timeout=150, allow_redirects=True)
    except requests.exceptions.Timeout:
        return 'timed out'
    except Exception:
        return 'unreachable'
    loc = r.headers.get('Content-Location', '') or r.url
    m = re.search(r'/web/(\d{14})[a-z_]*/(.+)$', loc)
    if r.status_code == 200 and m:
        t = m.group(1)
        return 'https://web.archive.org/web/' + t + '/' + m.group(2), f'{t[:4]}-{t[4:6]}-{t[6:8]}'
    return f'refused ({r.status_code})'


def main():
    t0 = time.time()
    kinds = collect(SRC)
    state = load_state(os.path.join(STATE, 'wayback.csv'))
    carried = len(state)
    urls = sorted(kinds, key=lambda u: (rank(kinds[u]), u))
    if LIMIT: urls = urls[:LIMIT]

    # 1. pages that need a look: never looked at, or had no copy a month ago
    todo = []
    for u in urls:
        row = state.setdefault(u, {'url': u, 'tries': '0'})
        row['kinds'] = '; '.join(sorted(kinds[u], key=ORDER.index))
        if row.get('wayback_url'): continue
        if skipped(u):
            row.update(how='not kept', note='player, storefront or social page: no copy requested', checked=TODAY); continue
        if not row.get('checked') or days_since(row['checked']) >= RETRY_DAYS or row.get('how') == 'lookup failed':
            todo.append(u)
    print(len(urls), 'pages;', len(todo), 'to look up', flush=True)

    def look(u):
        if time.time() - t0 > BUDGET * 0.6: return u, 'later'
        return u, latest_copy(u)

    fails = 0
    with ThreadPoolExecutor(3) as ex:
        for i, (u, res) in enumerate(ex.map(look, todo)):
            row = state[u]
            if res == 'later': continue
            if res == 'error':
                row.update(how='lookup failed', checked=TODAY, note='the Internet Archive did not answer'); fails += 1
                if fails >= 40 and fails > i * 0.5: stop.set()      # the service is refusing this runner: stop asking
                continue
            w, d = res
            if w: row.update(wayback_url=w, captured=d, how='found', checked=TODAY, note='')
            else: row.update(how='none', checked=TODAY)
            if i % 250 == 0: print(' looked up', i, int(time.time() - t0), 's', flush=True)

    # 2. request a copy for pages with none, sources for identity first
    want = [u for u in urls if state[u].get('how') == 'none' and int(state[u].get('tries') or 0) < MAX_TRIES]
    asked = saved = refused_run = 0
    halt = threading.Event()

    def ask(u):
        if halt.is_set() or time.time() - t0 > BUDGET: return u, None
        res = save_copy(u)
        time.sleep(60 if (isinstance(res, str) and '429' in res) else 4)
        return u, res

    with ThreadPoolExecutor(3) as ex:       # three at a time: each copy takes a minute or two to make
        for u, res in ex.map(ask, want[:SAVES]):
            if res is None: continue
            asked += 1; row = state[u]; row['tries'] = str(int(row.get('tries') or 0) + 1)
            if isinstance(res, tuple):
                row.update(wayback_url=res[0], captured=res[1], how='saved', checked=TODAY, note=''); saved += 1; refused_run = 0
            else:
                row.update(checked=TODAY, note='copy requested ' + TODAY + ': ' + res)
                refused_run = refused_run + 1 if ('429' in res or 'unreachable' in res) else 0
                if refused_run >= 8: halt.set()      # the service is refusing this runner: leave the rest for the next run
    print('requested', asked, 'saved', saved, flush=True)

    # 3. write: every row ever recorded stays (a page dropped from the atlas keeps its copy on file)
    rows = sorted(state.values(), key=lambda r: r['url'])
    with open(os.path.join(STATE, 'wayback.csv'), 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, COLS, extrasaction='ignore', lineterminator='\n'); w.writeheader()
        for r in rows: w.writerow({c: r.get(c, '') for c in COLS})

    live = [state[u] for u in kinds if u in state]
    have = [r for r in live if r.get('wayback_url')]
    by = Counter(); tot = Counter()
    for u in kinds:
        if skipped(u) or u not in state: continue
        for k in kinds[u]:
            tot[k] += 1
            if state[u].get('wayback_url'): by[k] += 1
    kept = sum(1 for u in kinds if not skipped(u))
    rep = [f'# Archive addresses\n\nSource pages in the published atlas: {len(kinds)}. '
           f'{len(kinds) - kept} are players, storefronts or social pages and get no copy. '
           f'Of the other {kept}, {len(have)} have a Wayback Machine copy on file '
           f'({sum(1 for r in have if r.get("how") == "saved")} requested by the atlas, the rest already held).\n',
           '| Source for | Pages | With a copy |', '|---|---|---|']
    for k in ORDER:
        if tot[k]: rep.append(f'| {k} | {tot[k]} | {by[k]} |')
    none = [r for r in live if r.get('how') == 'none']
    pend = [r for r in live if not r.get('wayback_url') and r.get('how') in (None, '', 'lookup failed')]
    rep.append(f'\nNo copy yet: {len(none)} ({sum(1 for r in none if "identity" in r.get("kinds", ""))} are identity sources). '
               f'Not looked up yet: {len(pend)}. This run: {len(todo)} looked up, {asked} copies requested, {saved} made.')
    if stop.is_set(): rep.append('\nThe Internet Archive stopped answering this runner partway; the next run carries on.')
    repair = []
    if AUDIT and os.path.exists(AUDIT):
        for r in csv.DictReader(open(AUDIT, newline='', encoding='utf-8')):
            s = state.get(r['url'])
            if r.get('ok') == 'False' and s and s.get('wayback_url'):
                repair.append({'url': r['url'], 'kinds': s.get('kinds', ''), 'status': r.get('status', ''), 'note': r.get('note', ''),
                               'wayback_url': s['wayback_url'], 'captured': s.get('captured', '')})
        with open(os.path.join(STATE, 'repairable.csv'), 'w', newline='', encoding='utf-8') as fh:
            w = csv.DictWriter(fh, ['url', 'kinds', 'status', 'note', 'wayback_url', 'captured'], lineterminator='\n'); w.writeheader(); w.writerows(repair)
        rep.append(f'\nPages the last link audit found broken that have a copy: {len(repair)} (repairable.csv). '
                   'Read the copy before citing it: a copy made after a page died shows the dead page.')
    rep.append(f'\nRows carried from earlier runs: {carried}. Run {time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime())}, {int(time.time() - t0)} s.\n')
    open(os.path.join(STATE, 'report.md'), 'w', encoding='utf-8').write('\n'.join(rep)); print('\n'.join(rep))
    if carried and len(rows) < carried: sys.exit('fewer rows than before: not publishing')


if __name__ == '__main__':
    main()
