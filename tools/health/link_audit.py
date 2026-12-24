"""Link and source audit of the published atlas (the records in beta/atlas-data.js; tools/atlas/public_rows.py).

For every film: does the image load, does its source page load and name the film, does the image
appear on that page (or belong to the same YouTube/Vimeo video), do the Watch links work and point
to this film, does the credit source load and name the film and the filmmaker. For every filmmaker:
do the identity sources load.

Usage: python3 tools/health/link_audit.py beta out/   (beta = the published records; or the research atlas/ folder)
Writes out/films.csv (one row per film credit with flags), out/urls.csv (every URL tested) and out/report.md.
"""
import csv, json, re, sys, time, threading, unicodedata, os
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse, unquote, quote, parse_qs
import requests

SRC, OUT = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.makedirs(OUT, exist_ok=True)
UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) '
      'Chrome/131.0.0.0 Safari/537.36')
HDR = {'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9,es;q=0.8,pt;q=0.7,fr;q=0.6',
       'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8'}
# The site loads every image with no referrer (since 2 Dec 2026), so images are tested the same way.

sys.path.insert(0, os.path.join(ROOT, 'tools', 'atlas'))
import public_rows  # the records as published (atlas-data.js), or the private master when given its folder
rows = public_rows.rows(SRC)

def norm(s):
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def title_variants(t):
    parts = re.split(r'\s+/\s+|\s+=\s+|\s*\|\s*|\s*\(|\)|:\s+|\s+[-–—]\s+', t or '')
    out = {norm(p) for p in parts + [t or ''] if p}
    return [v for v in out if len(v) >= 3]

def surnames(name):
    toks = [t for t in norm(name).split() if len(t) >= 3]
    return [norm(name)] + toks[-2:] if toks else [norm(name)]

STOP = {'the', 'and', 'del', 'los', 'las', 'les', 'des', 'film', 'films'}

def yt_id(u):
    p = urlparse(u)
    h = p.netloc.lower()
    if 'youtu.be' in h: return p.path.strip('/').split('/')[0] or None
    if 'youtube' in h or 'youtube-nocookie' in h:
        q = parse_qs(p.query)
        if 'v' in q: return q['v'][0]
        m = re.match(r'/(?:embed|shorts|live|v)/([\w-]{6,})', p.path)
        return m.group(1) if m else None
    if h in ('i.ytimg.com', 'img.youtube.com', 'i1.ytimg.com', 'i2.ytimg.com', 'i3.ytimg.com', 'i4.ytimg.com'):
        m = re.match(r'/(?:vi|vi_webp)/([\w-]{6,})/', p.path)
        return m.group(1) if m else None
    return None

def is_vimeo(u):
    h = urlparse(u).netloc.lower()
    return h.endswith('vimeo.com') and 'vimeocdn' not in h

def vimeo_thumb_id(u):
    m = re.search(r'vimeocdn\.com/video/(\d+)', u or '')
    return m.group(1) if m else None

# ---------- what each URL must show ----------
films = []            # one per (film_id, filmmaker_id)
makers = {}
need = defaultdict(lambda: {'titles': set(), 'names': set(), 'images': set()})
kinds = defaultdict(set)
for r in rows:
    if r['filmmaker_id'] not in makers:
        srcs = [r.get(f'source_{i}_url', '') for i in (1, 2, 3)]
        srcs += [l.split(' | ')[0].strip() for l in (r.get('more_sources') or '').splitlines()]
        makers[r['filmmaker_id']] = {'name': r['name'], 'sources': [s for s in srcs if s.startswith('http')]}
        for s in makers[r['filmmaker_id']]['sources']:
            kinds[s].add('maker source'); need[s]['names'].update(surnames(r['name']))
    if not r['film_id']:
        continue
    f = {k: r.get(k, '') for k in ('filmmaker_id', 'name', 'film_id', 'title', 'year', 'image_url', 'image_original',
                                    'image_page', 'image_credit', 'image_kind', 'image_rights', 'watch_1_label', 'watch_1_url',
                                    'watch_2_label', 'watch_2_url', 'film_source', 'theme_source', 'language_source')}
    films.append(f)
    tv, nm = title_variants(r['title']), surnames(r['name'])
    img = r['image_url']
    if img.startswith('http'): kinds[img].add('image')
    if img and not img.startswith('http') and r.get('image_original', '').startswith('http'):
        kinds[r['image_original']].add('image original')
    for k, kind in (('image_page', 'image page'), ('watch_1_url', 'watch'), ('watch_2_url', 'watch'),
                    ('film_source', 'credit source'), ('theme_source', 'theme source'), ('language_source', 'language source')):
        for u in re.split(r'\s*;\s*', r[k] or ''):
            if not u.startswith('http'): continue
            kinds[u].add(kind)
            need[u]['titles'].update(tv); need[u]['names'].update(nm)
            if k == 'image_page':
                for i in (img, r.get('image_original', '')):
                    if i.startswith('http'): need[u]['images'].add(i)

# ---------- fetching, politely per host ----------
S = requests.Session(); S.headers.update(HDR)
adapter = requests.adapters.HTTPAdapter(pool_connections=64, pool_maxsize=64, max_retries=0)
S.mount('https://', adapter); S.mount('http://', adapter)
host_locks = defaultdict(lambda: threading.Semaphore(2))
SLOW = {'youtube.com': 1.2, 'vimeo.com': 0.8, 'imdb.com': 1.5, 'letterboxd.com': 1.5, 'themoviedb.org': 1.0,
        'wikipedia.org': 0.3, 'nfb.ca': 0.5}
last = defaultdict(float); last_lock = threading.Lock()

def host_key(u):
    h = urlparse(u).netloc.lower()
    for k in SLOW:
        if h == k or h.endswith('.' + k): return k
    return h

def pace(u):
    k = host_key(u); gap = SLOW.get(k, 0.15)
    with last_lock:
        wait = last[k] + gap - time.time(); last[k] = max(time.time(), last[k] + gap)
    if wait > 0: time.sleep(wait)

def get(u, image=False, tries=3):
    k = host_key(u)
    with host_locks[k]:
        for a in range(tries):
            pace(u)
            try:
                h = dict(HDR)
                if image: h['Accept'] = 'image/avif,image/webp,image/*,*/*;q=0.8'
                r = S.get(u, headers=h, timeout=(10, 25), allow_redirects=True, stream=True)
                body = b''
                if not image or r.status_code >= 400:
                    for chunk in r.iter_content(65536):
                        body += chunk
                        if len(body) > 2_500_000: break
                else:
                    for chunk in r.iter_content(65536):
                        body += chunk
                        if len(body) > 200_000: break
                r.close()
                if r.status_code in (429, 503) and a < 1:
                    time.sleep(8); continue
                return r.status_code, r.url, r.headers.get('content-type', ''), body
            except requests.exceptions.SSLError as e:
                last_err = 'ssl'
            except requests.exceptions.Timeout:
                last_err = 'timeout'
            except Exception as e:
                last_err = 'error'
            if a < tries - 1: time.sleep(3)
        return last_err, u, '', b''

def oembed(u):
    yid = yt_id(u)
    if yid:
        api = 'https://www.youtube.com/oembed?format=json&url=' + quote(f'https://www.youtube.com/watch?v={yid}', safe='')
    else:
        api = 'https://vimeo.com/api/oembed.json?url=' + quote(u.split('#')[0], safe='')
    st, fu, ct, body = get(api)
    info = {}
    if st == 200:
        try: info = json.loads(body.decode('utf-8', 'ignore'))
        except Exception: pass
    return st, info

TAG = re.compile(rb'<(script|style|noscript)\b.*?</\1>', re.S | re.I)
def page_text(body):
    raw = body.decode('utf-8', 'ignore')
    txt = re.sub(r'<[^>]+>', ' ', TAG.sub(b' ', body).decode('utf-8', 'ignore'))
    import html as H
    meta = ' '.join(re.findall(r'<meta[^>]+content="([^"]*)"', raw, re.I)) + ' ' + ' '.join(re.findall(r'<title[^>]*>(.*?)</title>', raw, re.I | re.S))
    return norm(H.unescape(txt + ' ' + meta)), H.unescape(raw).lower()

def img_key(i):
    p = urlparse(i)
    seg = unquote(p.path.rstrip('/').split('/')[-1]).lower()
    seg = re.sub(r'\.(jpe?g|png|webp|gif|avif)$', '', seg)
    keys = {seg} if len(seg) >= 8 else set()
    m = re.search(r'(MV5B[\w@]+?)(?:\.|_|%40|@)', i)
    if m: keys.add(m.group(1).lower())
    vt = vimeo_thumb_id(i)
    if vt: keys.add(vt)
    if 'squarespace-cdn.com' in p.netloc:
        parts = [x for x in p.path.split('/') if len(x) > 20]
        keys.update(x.lower() for x in parts)
    if 'nfbcdn.ca' in p.netloc or 'tmdb' in p.netloc or 'themoviedb' in p.netloc:
        keys.add(seg)
    return {k for k in keys if k}

results = {}
BUDGET = float(os.environ.get('BUDGET', '4800'))
def check(u):
    ks = kinds[u]; res = {'url': u, 'kinds': '; '.join(sorted(ks))}
    if time.time() - t0 > BUDGET:
        res.update(ok=None, status='skipped', note='not checked (time budget)'); results[u] = res; return res
    yid = yt_id(u)
    if 'image' in ks or 'image original' in ks:
        st, fu, ct, body = get(u, image=True)
        res.update(status=st, final=fu, ctype=ct.split(';')[0])
        res['ok'] = st == 200 and (ct.startswith('image') or body[:4] in (b'\xff\xd8\xff\xe0', b'\x89PNG') or body[:3] == b'\xff\xd8\xff' or body[8:12] == b'WEBP')
        if st == 200 and not res['ok']: res['note'] = 'not an image (' + (ct or '?') + ')'
        if yid and res['ok'] and len(body) < 2000: res['ok'] = False; res['note'] = 'YouTube placeholder (video gone)'
        if not (ks - {'image', 'image original'}):
            results[u] = res; return res
    if yid or (is_vimeo(u) and re.search(r'vimeo\.com/(?:video/|channels/[^/]+/|showcase/\d+/video/)?\d+', u)):
        st, info = oembed(u)
        res.update(status=st, final=u, ctype='oembed')
        if st == 200:
            res['ok'] = True; res['otitle'] = info.get('title', ''); res['oauthor'] = info.get('author_name', '')
            res['othumb'] = info.get('thumbnail_url', '')
            t = norm(info.get('title', '') + ' ' + info.get('author_name', '') + ' ' + info.get('description', ''))
            res['title_hit'] = any(v in t for v in need[u]['titles'])
            res['name_hit'] = any(v in t for v in need[u]['names'])
        elif st in (401, 403):
            res['ok'] = True; res['note'] = 'exists; embedding restricted by owner'
            # a direct page read gives the title for restricted videos
            s2, fu, ct, body = get(u)
            if s2 == 200:
                txt, raw = page_text(body)
                res['title_hit'] = any(v in txt for v in need[u]['titles']); res['name_hit'] = any(v in txt for v in need[u]['names'])
                if yid and ('video unavailable' in raw and '"playabilitystatus":{"status":"error"' in raw.replace(' ', '')):
                    res['ok'] = False; res['note'] = 'video unavailable'
        elif st in (400, 404):
            res['ok'] = False; res['note'] = 'video removed or private'
        else:
            res['ok'] = None; res['note'] = f'not checked ({st})'
        results[u] = res; return res
    st, fu, ct, body = get(u)
    res.update(status=st, final=fu, ctype=ct.split(';')[0])
    if st == 200:
        res['ok'] = True
        if ct.startswith('text/html') or ct.startswith('application/xhtml') or body[:200].lower().find(b'<html') >= 0 or b'<!doctype' in body[:200].lower():
            txt, raw = page_text(body)
            n = need[u]
            if n['titles']: res['title_hit'] = any(re.search(r'\b' + re.escape(v) + r'\b', txt) for v in n['titles'])
            if n['names']: res['name_hit'] = any(re.search(r'\b' + re.escape(v) + r'\b', txt) for v in n['names'] if v not in STOP)
            if n['images']:
                ik = set().union(*(img_key(i) for i in n['images']))
                res['img_hit'] = any(i.lower() in raw for i in n['images']) or any(k in raw for k in ik)
            # soft 404s
            if re.search(r'\b(page not found|404 not found|no longer available|pagina no encontrada|página no encontrada|page introuvable|nothing found)\b', txt[:3000]) and not res.get('title_hit'):
                res['ok'] = False; res['note'] = 'page says not found'
        elif ct.startswith('application/pdf'):
            res['note'] = 'PDF'
    elif st in (401, 403, 406, 429, 999, 451):
        res['ok'] = None; res['note'] = 'site refused automated check'
    elif isinstance(st, int) and st >= 400:
        res['ok'] = False
    else:
        res['ok'] = False if st in ('error', 'ssl') else None
        res['note'] = {'timeout': 'timed out', 'ssl': 'certificate error', 'error': 'unreachable'}.get(st, str(st))
    results[u] = res; return res

urls = sorted(kinds)
import random; random.Random(7).shuffle(urls)  # spread hosts across the run
if os.environ.get('LIMIT'): urls = urls[:int(os.environ['LIMIT'])]
print(len(urls), 'URLs', flush=True)
t0 = time.time()
with ThreadPoolExecutor(48) as ex:
    for i, _ in enumerate(ex.map(check, urls)):
        if i % 250 == 0: print(i, int(time.time() - t0), 's', flush=True)

urls.sort()
with open(os.path.join(OUT, 'urls.csv'), 'w', newline='', encoding='utf-8') as fh:
    cols = ['url', 'kinds', 'ok', 'status', 'note', 'final', 'ctype', 'title_hit', 'name_hit', 'img_hit', 'otitle', 'oauthor', 'othumb']
    w = csv.DictWriter(fh, cols, extrasaction='ignore'); w.writeheader()
    for u in urls: w.writerow(results.get(u, {'url': u}))

# ---------- per film ----------
def R(u): return results.get(u, {}) if u else {}
issues = Counter(); out = []
for f in films:
    flags = []
    img, page = f['image_url'], f['image_page']
    if img:
        if img.startswith('http'):
            ri = R(img)
            if ri.get('ok') is False: flags.append(f"image broken ({ri.get('status')}{', ' + ri['note'] if ri.get('note') else ''})")
            elif ri.get('status') == 'skipped': flags.append('image not reached (time budget)')
            elif ri.get('ok') is None: flags.append('image not testable (' + str(ri.get('status')) + ')')
        else:
            if not os.path.exists(os.path.join(ROOT, 'beta', img)): flags.append('local image file missing')
        if not page: flags.append('image has no source page')
        if not f['image_credit']: flags.append('image has no credit line')
        if page:
            rp = R(page)
            if rp.get('ok') is False: flags.append(f"image source page broken ({rp.get('status')}{', ' + rp['note'] if rp.get('note') else ''})")
            elif rp.get('status') == 'skipped': flags.append('image source page not reached (time budget)')
            elif rp.get('ok') is None: flags.append('image source page not testable (' + str(rp.get('status')) + ')')
            else:
                if rp.get('title_hit') is False and rp.get('name_hit') is False: flags.append('image source page names neither film nor filmmaker')
                elif rp.get('title_hit') is False: flags.append('image source page does not name the film')
                iy, py = yt_id(img), yt_id(page)
                ows = img if img.startswith('http') else f.get('image_original', '')
                if iy or py:
                    if iy and py and iy != py: flags.append('YouTube frame is from a different video than its source page')
                    elif iy and not py: flags.append('YouTube frame credited to a non-YouTube page' if iy not in (yt_id(f['watch_1_url']) or '', yt_id(f['watch_2_url']) or '') else '')
                elif vimeo_thumb_id(ows) and rp.get('othumb'):
                    if vimeo_thumb_id(ows) != vimeo_thumb_id(rp['othumb']): flags.append('Vimeo still differs from the source video\'s own thumbnail (may be a chosen frame)')
                elif rp.get('img_hit') is False: flags.append('image not found on its source page (may load by script)')
    for k in ('watch_1_url', 'watch_2_url'):
        u = f[k]
        if not u: continue
        rw = R(u)
        if rw.get('ok') is False: flags.append(f"watch link broken ({rw.get('status')}{', ' + rw['note'] if rw.get('note') else ''})")
        elif rw.get('status') == 'skipped': flags.append('watch link not reached (time budget)')
        elif rw.get('ok') is None: flags.append('watch link not testable (' + str(rw.get('status')) + ')')
        elif rw.get('title_hit') is False and rw.get('name_hit') is False: flags.append('watch page names neither film nor filmmaker')
        elif rw.get('title_hit') is False: flags.append('watch page does not name the film')
    for k, lab in (('film_source', 'credit source'), ('theme_source', 'theme source'), ('language_source', 'language source')):
        u = f[k]
        if not u:
            if k == 'film_source': flags.append('no credit source')
            continue
        for uu in re.split(r'\s*;\s*', u):
            rs = R(uu)
            if rs.get('ok') is False: flags.append(f"{lab} broken ({rs.get('status')}{', ' + rs['note'] if rs.get('note') else ''})")
            elif k == 'film_source' and rs.get('ok') and rs.get('title_hit') is False and rs.get('name_hit') is False:
                flags.append('credit source names neither film nor filmmaker')
    flags = [x for x in flags if x]
    for x in flags: issues[re.sub(r' \(.*', '', x)] += 1
    out.append({**f, 'flags': ' | '.join(flags)})
with open(os.path.join(OUT, 'films.csv'), 'w', newline='', encoding='utf-8') as fh:
    w = csv.DictWriter(fh, list(out[0].keys())); w.writeheader(); w.writerows(out)

# ---------- watch links that no longer work: tested again before they are listed ----------
dead = sorted({f[k] for f in films for k in ('watch_1_url', 'watch_2_url') if f[k] and R(f[k]).get('ok') is False})
if dead:
    time.sleep(20)
    for u in dead: check(u)
with open(os.path.join(OUT, 'watch-links.csv'), 'w', newline='', encoding='utf-8') as fh:
    w = csv.writer(fh); w.writerow(['film_id', 'title', 'year', 'filmmaker', 'label', 'status', 'note', 'url', 'other_link']); listed = set()
    for f in films:
        for k, l, o in (('watch_1_url', 'watch_1_label', 'watch_2_url'), ('watch_2_url', 'watch_2_label', 'watch_1_url')):
            if f[k] and R(f[k]).get('ok') is False and (f['film_id'], f[k]) not in listed:
                listed.add((f['film_id'], f[k]))
                w.writerow([f['film_id'], f['title'], f['year'], f['name'], f[l], R(f[k]).get('status'), R(f[k]).get('note', ''), f[k], f[o]])
watch_total = len({f[k] for f in films for k in ('watch_1_url', 'watch_2_url') if f[k]})
watch_refused = len({f[k] for f in films for k in ('watch_1_url', 'watch_2_url') if f[k] and R(f[k]).get('ok') is None})
json.dump({'date': time.strftime('%Y-%m-%d', time.gmtime()), 'links': watch_total, 'dead': len(listed), 'refused': watch_refused}, open(os.path.join(OUT, 'watch-links.json'), 'w'))

mk_issues = []
for mid, m in makers.items():
    for s in m['sources']:
        rs = R(s)
        if rs.get('ok') is False: mk_issues.append((mid, m['name'], s, rs.get('status'), rs.get('note', '')))
with open(os.path.join(OUT, 'maker-sources-broken.csv'), 'w', newline='', encoding='utf-8') as fh:
    w = csv.writer(fh); w.writerow(['filmmaker_id', 'name', 'url', 'status', 'note']); w.writerows(mk_issues)

st = Counter()
for u in urls:
    r = results.get(u, {}); st['ok' if r.get('ok') else ('skipped' if r.get('status') == 'skipped' else 'not testable' if r.get('ok') is None else 'broken')] += 1
rep = [f"# Link and source audit\n\nURLs tested: {len(urls)} ({st['ok']} working, {st['broken']} broken, {st['not testable']} refused or not testable" + (f", {st['skipped']} not reached in the time budget" if st['skipped'] else '') + "). "
       f"Film credits: {len(films)}; filmmakers: {len(makers)}.\n\n## Film issues (credits affected)\n"]
for k, v in issues.most_common(): rep.append(f"- {k}: {v}")
rep.append(f"\n## Filmmaker identity sources broken: {len(mk_issues)}\n")
rep.append(f"\nRun {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}, {int(time.time() - t0)} s.\n")
open(os.path.join(OUT, 'report.md'), 'w').write('\n'.join(rep)); print('\n'.join(rep))
