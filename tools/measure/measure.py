"""Read the titles of the videos the watch links open (27 Dec 2026). Reads the beta's own files; writes one JSON file; changes no record.
videos.json : watch address -> {"t": the title its host gives, "a": the channel}   (YouTube and Vimeo say this openly, through oEmbed)
usage: python3 tools/measure/measure.py beta out/"""
import concurrent.futures as cf, json, pathlib, sys, urllib.parse
import requests
BETA, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (IndigenousCinemaAtlas link check; https://indigenouscinemaatlas.org)'}
def block(path, name):
    s = (BETA / path).read_text(encoding='utf-8'); i = s.index(name + '=') + len(name) + 1
    return json.JSONDecoder().raw_decode(s[i:])[0]
def old(name):
    p = OUT / name
    return json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}
def video(url):
    host = urllib.parse.urlsplit(url).hostname or ''
    api = ('https://www.youtube.com/oembed?format=json&url=' if 'youtu' in host else 'https://vimeo.com/api/oembed.json?url=' if 'vimeo' in host else None)
    if not api: return url, None
    try:
        r = requests.get(api + urllib.parse.quote(url, safe=''), headers=UA, timeout=25)
        if r.status_code != 200: return url, {'s': r.status_code}
        d = r.json(); return url, {'t': d.get('title', ''), 'a': d.get('author_name', ''), 'd': d.get('duration')}
    except Exception: return url, {'s': 0}
urls = sorted({l['url'] for f in block('watch-data.js', 'window.ATLAS_WATCH')['films'] for l in f['links']})
V = old('videos.json'); V = {k: v for k, v in V.items() if k in set(urls)}
with cf.ThreadPoolExecutor(6) as ex:
    for u, v in ex.map(video, [u for u in urls if not V.get(u, {}).get('t')]):
        if v: V[u] = v
(OUT / 'videos.json').write_text(json.dumps(V, ensure_ascii=False, separators=(',', ':'), sort_keys=True), encoding='utf-8')
print(f'{sum("t" in v for v in V.values())} of {len(urls)} watch links titled')
