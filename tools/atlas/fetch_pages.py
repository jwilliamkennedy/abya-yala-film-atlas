"""Fetch pages as text for review (runs on a GitHub runner, which can reach the web).
usage: python3 tools/atlas/fetch_pages.py <url list file> <out dir>
Writes <out>/<n>.txt for each URL (HTML reduced to text, PDFs extracted) and <out>/index.tsv (n, status, chars, url)."""
import sys, os, re, io, json, html as H
import requests
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36 IndigenousCinemaAtlas/1.0 (research check)'}
def text(r, url):
    if 'pdf' in r.headers.get('content-type', '') or url.lower().split('?')[0].endswith('.pdf'):
        from pypdf import PdfReader
        return '\n'.join((p.extract_text() or '') for p in PdfReader(io.BytesIO(r.content)).pages[:400])
    # What the page says of itself comes first: its description, and on YouTube the uploader's whole one.
    said = re.findall(r'(?is)<meta\b[^>]*(?:property|name)=["\'](?:og:|twitter:)?(?:title|description)["\'][^>]*content="([^"]*)"', r.text) \
        + re.findall(r'(?is)<meta\b[^>]*content="([^"]*)"[^>]*(?:property|name)=["\'](?:og:|twitter:)?(?:title|description)["\']', r.text)
    long = re.search(r'"shortDescription":"((?:[^"\\]|\\.)*)"', r.text)
    if long: said.append(json.loads('"' + long[1] + '"'))
    secs = re.search(r'"lengthSeconds":"(\d+)"', r.text)
    if secs: said.append('Length: %d min %02d s' % divmod(int(secs[1]), 60))
    if '"playabilityStatus":{"status":"' in r.text: said.append('Player: ' + re.search(r'"playabilityStatus":\{"status":"(\w+)"', r.text)[1])
    said = '\n'.join(dict.fromkeys(H.unescape(x).strip() for x in said if x.strip()))
    t = re.sub(r'(?is)<(script|style|noscript)[^>]*>.*?</\1>', ' ', r.text)
    t = re.sub(r'(?i)<br\s*/?>|</(p|div|li|h\d|tr)>', '\n', t)
    t = H.unescape(re.sub(r'<[^>]+>', ' ', t))
    return (('[page description]\n' + said + '\n[page]\n') if said else '') + re.sub(r'[ \t]+', ' ', re.sub(r'\n\s*\n+', '\n', t)).strip()
def picture(r, path):
    """A small copy of a picture, to look at before proposing it; returns its size as text."""
    from PIL import Image
    im = Image.open(io.BytesIO(r.content)); size = f'picture {im.width}x{im.height}'
    im = im.convert('RGB'); im.thumbnail((360, 360)); im.save(path, quality=70)
    return size
def main(lst, out):
    os.makedirs(out, exist_ok=True)
    urls = [u.strip() for u in open(lst, encoding='utf-8') if u.strip().startswith('http')]
    with open(f'{out}/index.tsv', 'w', encoding='utf-8') as idx:
        for n, u in enumerate(urls, 1):
            try:
                r = requests.get(u, headers=UA, timeout=40)
                t = '' if r.status_code >= 400 else picture(r, f'{out}/{n}.jpg') if r.headers.get('content-type', '').startswith('image/') else text(r, u)
                st = r.status_code
            except Exception as e:
                t, st = '', type(e).__name__
            open(f'{out}/{n}.txt', 'w', encoding='utf-8').write(t)
            if st == 200 and 'html' in r.headers.get('content-type', ''):   # the page's links, as "text<TAB>href" lines
                from urllib.parse import urljoin
                links = re.findall(r'(?is)<a\b[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', r.text)
                # the pictures the page offers, as "og:image" or "img" lines after the links (for finding a film's still)
                pics = re.findall(r'(?is)<meta\b[^>]*(?:property|name)=["\'](?:og|twitter):image["\'][^>]*content=["\']([^"\']+)', r.text) \
                    + re.findall(r'(?is)<meta\b[^>]*content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\'](?:og|twitter):image["\']', r.text)
                imgs = re.findall(r'(?is)<img\b[^>]*?\b(?:data-src|src)=["\']([^"\']+)', r.text)
                open(f'{out}/{n}.images', 'w', encoding='utf-8').write('\n'.join(dict.fromkeys(['og:image\t' + urljoin(u, H.unescape(x)) for x in pics] + ['img\t' + urljoin(u, H.unescape(x)) for x in imgs if not x.startswith('data:')])))
                open(f'{out}/{n}.links', 'w', encoding='utf-8').write('\n'.join(re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', x))).strip() + '\t' + urljoin(u, h) for h, x in links))
            idx.write(f'{n}\t{st}\t{len(t)}\t{u}\n'); print(n, st, len(t), u, flush=True)
if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
