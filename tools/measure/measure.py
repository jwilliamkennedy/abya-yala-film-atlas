"""Measure the stills and read the video titles (27 Dec 2026). Reads the beta's own files; writes two JSON files; changes no record.
stills.json : image address -> [width, height, lightness 0-100, hue 0-359, colourfulness 0-100, 1 if black and white]
videos.json : watch address -> {"t": the title its host gives, "a": the channel}   (YouTube and Vimeo say this openly, through oEmbed)
usage: python3 tools/measure/measure.py beta out/"""
import colorsys, concurrent.futures as cf, io, json, pathlib, sys, urllib.parse
import requests
from PIL import Image
BETA, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (IndigenousCinemaAtlas still check; https://indigenouscinemaatlas.org)'}
def block(path, name):
    s = (BETA / path).read_text(encoding='utf-8'); i = s.index(name + '=') + len(name) + 1
    return json.JSONDecoder().raw_decode(s[i:])[0]
def old(name):
    p = OUT / name
    return json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}
def still(src):
    try:
        if src.startswith('http'):
            r = requests.get(src, headers=UA, timeout=25); r.raise_for_status(); b = r.content
        else: b = (BETA / src).read_bytes()
        im = Image.open(io.BytesIO(b)); w, h = im.size
        im = im.convert('RGB'); im.thumbnail((48, 48)); px = list(im.getdata()); n = len(px)
        # letterbox bars are not the picture's colour
        lit = [p for p in px if max(p) > 14] or px
        r_, g_, b_ = (sum(p[i] for p in lit) / len(lit) / 255 for i in range(3))
        spread = sum(max(p) - min(p) for p in lit) / len(lit) / 255          # how far the pixels stand from grey
        light = sum(.2126 * p[0] + .7152 * p[1] + .0722 * p[2] for p in px) / n / 255
        # hue: each pixel votes with its own colourfulness
        x = y = 0
        import math
        for p in lit:
            hh, _, ss = colorsys.rgb_to_hls(*(v / 255 for v in p)); c = (max(p) - min(p)) / 255
            x += c * math.cos(hh * 2 * math.pi); y += c * math.sin(hh * 2 * math.pi)
        hue = round(math.degrees(math.atan2(y, x))) % 360
        # black and white: no more than a trace of colour, and an even one (a toned print keeps one hue and little of it)
        far = sorted(max(p) - min(p) for p in lit)[int(len(lit) * .95)]
        return src, [w, h, round(light * 100), hue, round(spread * 100), int(far <= 16)]
    except Exception as e:
        return src, None
def video(url):
    host = urllib.parse.urlsplit(url).hostname or ''
    api = ('https://www.youtube.com/oembed?format=json&url=' if 'youtu' in host else 'https://vimeo.com/api/oembed.json?url=' if 'vimeo' in host else None)
    if not api: return url, None
    try:
        r = requests.get(api + urllib.parse.quote(url, safe=''), headers=UA, timeout=25)
        if r.status_code != 200: return url, {'s': r.status_code}
        d = r.json(); return url, {'t': d.get('title', ''), 'a': d.get('author_name', ''), 'd': d.get('duration')}
    except Exception: return url, {'s': 0}
srcs = sorted({v['image'] for v in block('atlas-data.js', 'window.ATLAS_PROFILE_MEDIA').values() if v.get('image')})
urls = sorted({l['url'] for f in block('watch-data.js', 'window.ATLAS_WATCH')['films'] for l in f['links']})
S, V = old('stills.json'), old('videos.json')
S = {k: v for k, v in S.items() if k in set(srcs)}; V = {k: v for k, v in V.items() if k in set(urls)}
with cf.ThreadPoolExecutor(24) as ex:
    for src, v in ex.map(still, [s for s in srcs if s not in S]):
        if v: S[src] = v
with cf.ThreadPoolExecutor(6) as ex:
    for u, v in ex.map(video, [u for u in urls if 't' not in V.get(u, {})]):
        if v: V[u] = v
(OUT / 'stills.json').write_text(json.dumps(S, ensure_ascii=False, separators=(',', ':'), sort_keys=True), encoding='utf-8')
(OUT / 'videos.json').write_text(json.dumps(V, ensure_ascii=False, separators=(',', ':'), sort_keys=True), encoding='utf-8')
print(f'stills {len(S)} of {len(srcs)} measured, {sum(v[5] for v in S.values())} black and white | videos {sum("t" in v for v in V.values())} of {len(urls)} titled')
