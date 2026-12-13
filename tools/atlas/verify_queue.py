"""Check Queue proposals against their own sources (runs on a GitHub runner, which can reach the web).

usage: python3 tools/atlas/verify_queue.py <atlas folder> <out dir> [--leads]
--leads: check "lead" rows instead (identity quote and credit page), to find leads ready for review; nothing changes
For every Queue row with queue_status "new" and an action other than "lead":
  identity  (add filmmaker): the source_1_url page contains the source_1_quote and the filmmaker's name
  credit    (add filmmaker / add film): the film_source page names the film and the filmmaker
  evidence  (correct): the evidence_url page contains what the row adds (language, year, title words)
Pages are read as text (HTML or PDF). Nothing is changed in the workbook: the report (verify.md, verify.json)
is what the reviewer reads before accepting a row."""
import sys, os, re, io, json, unicodedata, collections
import requests
from openpyxl import load_workbook
sys.path.insert(0, os.path.dirname(__file__))
from schema import *
import build

UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36 IndigenousCinemaAtlas/1.0 (research check)'}
CACHE = {}

_FOLD = str.maketrans({'ł': 'l', 'Ł': 'l', 'ŋ': 'n', 'Ŋ': 'n', 'ø': 'o', 'Ø': 'o', 'đ': 'd', 'Đ': 'd', 'ß': 'ss',
                       'æ': 'ae', 'Æ': 'ae', 'œ': 'oe', 'Œ': 'oe', 'ı': 'i', 'ʼ': '', '’': '', 'ʻ': '', "'": '', 'ꞌ': ''})

def norm(t):
    """Case- and accent-insensitive text for matching. Letters outside ASCII are folded (Ł to l, ŋ to n) or kept
    (syllabics, other scripts), never dropped: dropping them turned "Łingít" into "ingit"."""
    t = unicodedata.normalize('NFKD', str(t or '').translate(_FOLD))
    t = ''.join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r'[\W_]+', ' ', t).strip()

def text_of(url):
    if url in CACHE:
        return CACHE[url]
    out = ''
    try:
        r = requests.get(url, headers=UA, timeout=25, allow_redirects=True)
        ct = r.headers.get('content-type', '')
        if r.status_code < 400:
            if 'pdf' in ct or url.lower().split('?')[0].endswith('.pdf'):
                from pypdf import PdfReader
                pdf = PdfReader(io.BytesIO(r.content))
                out = ' '.join((p.extract_text() or '') for p in pdf.pages[:400])
            else:
                html = r.text
                html = re.sub(r'(?is)<(script|style|noscript)[^>]*>.*?</\1>', ' ', html)
                meta = ' '.join(re.findall(r'<meta[^>]+content="([^"]+)"', html))
                out = meta + ' ' + re.sub(r'<[^>]+>', ' ', html)
        else:
            out = f'__HTTP_{r.status_code}__'
    except Exception as e:
        out = f'__ERROR_{type(e).__name__}__'
    import html as H
    out = H.unescape(out)
    CACHE[url] = out
    return out

def has(text, phrase, min_words=None):
    """phrase found in text: exact (normalised), or most of its longer words in one window."""
    t, p = norm(text), norm(phrase)
    if not p:
        return False, ''
    i = t.find(p)
    if i >= 0:
        return True, t[max(0, i - 80): i + len(p) + 80]
    words = [w for w in p.split() if len(w) > 3]
    if not words:
        return False, ''
    need = max(1, round(len(words) * 0.8)) if min_words is None else min_words
    for m in re.finditer(re.escape(words[0]), t):
        win = t[max(0, m.start() - 200): m.start() + 400]
        if sum(1 for w in words if w in win) >= need:
            return True, win[:300]
    return False, ''

def exact_context(text, phrase):
    """Exact normalized phrase, on token boundaries; no fuzzy quote matching."""
    t, p = norm(text), norm(phrase)
    if not p:
        return False, ''
    m = re.search(r'(?<!\w)' + re.escape(p) + r'(?!\w)', t)
    if not m:
        return False, ''
    return True, t[max(0, m.start()-200):m.end()+200]


def local_credit(text, title, name):
    """A nearby role cue is a screening signal, never proof of authorship."""
    t, p, n = norm(text), norm(title), norm(name)
    if not p or not n:
        return False
    role = r'\b(director(?:s|a|as|es)?|directed|direction|directing|direccion|dirigido|dirigida|direcao|realisation|realisateur|realisatrice|realizador|realizadora|realizacao|realizacion|regie|regisseur|regisseurin|codirector|corealisation)\b'
    for match in re.finditer(r'(?<!\w)' + re.escape(n) + r'(?!\w)', t):
        local = t[max(0, match.start()-130):match.end()+130]
        context = t[max(0, match.start()-300):match.end()+300]
        # "filmmaker" is generic (a page may call several people filmmakers): it counts only right before the name
        cue = re.search(role, local) or re.search(r'\bfilmmakers?\b\W{0,3}$', t[max(0, match.start()-15):match.start()])
        if cue and re.search(r'(?<!\w)' + re.escape(p) + r'(?!\w)', context):
            return True
    return False


def explicit_directing_credit(text, title, name):
    """Conservative auto-accept signal: a directing label directly introduces this name.
    Generic filmmaker labels and nearby roles belonging to someone else do not qualify."""
    t, p, n = norm(text), norm(title), norm(name)
    if not p or not n:
        return False
    role = r'\b(?:director(?:s|a|as|es)?|directed|direction|direccion|dirigido|dirigida|direcao|realisation|realisateur|realisatrice|realizador|realizadora|realizacao|realizacion|regie|regisseur|regisseurin|codirector|corealisation)(?:\s+(?:and writer|writer|and producer|producer|by|por|par|de|von))*\s+'
    for m in re.finditer(role + re.escape(n) + r'(?!\w)', t):
        context = t[max(0, m.start()-300):m.end()+300]
        if re.search(r'(?<!\w)' + re.escape(p) + r'(?!\w)', context):
            return True
    return False


def surname_hit(text, name):
    parts = [w for w in norm(name).split() if len(w) > 2]
    t = norm(text)
    return bool(parts) and (parts[-1] in t.split() or all(p in t for p in parts[:2]))

def main(path, out, leads=False):
    os.makedirs(out, exist_ok=True)
    import atlasio
    wb = atlasio.load(path)
    rows = build.read_sheet(wb['Queue'], QUEUE_COLS)
    v = build.cellnorm
    if leads:
        todo = [dict(r, queue_action='add filmmaker') for r in rows if v(r.get('queue_status')) == 'new' and v(r.get('queue_action')) == 'lead'
                and v(r.get('source_1_url')).startswith('http') and v(r.get('source_1_quote'))]
    else:
        todo = [r for r in rows if v(r.get('queue_status')) == 'new' and v(r.get('queue_action')) not in ('lead', '')]
    # open every page the rows cite, 12 at a time, before checking (the checks below read from this cache)
    urls = set()
    for r in todo:
        urls.add(v(r.get('source_1_url')))
        urls.update(u.strip() for u in re.split(r'\s\|\s|;\s', (v(r.get('film_source')) or '') + ' | ' + (v(r.get('evidence_url')) or '')))
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(12) as ex:
        list(ex.map(text_of, sorted(u for u in urls if u.startswith('http'))))
    report = []
    for r in todo:
        a, name, title = v(r.get('queue_action')), v(r.get('name')), v(r.get('title'))
        res = {'row': r['_row'], 'qid': v(r.get('qid')), 'action': a, 'filmmaker_id': v(r.get('filmmaker_id')), 'name': name, 'film_id': v(r.get('film_id')), 'title': title, 'checks': {}}
        if a == 'add filmmaker':
            src, quote = v(r.get('source_1_url')), v(r.get('source_1_quote'))
            t = text_of(src) if src else ''
            ok, ctx = exact_context(t, quote) if quote else (False, '')
            res['checks']['identity'] = {'url': src, 'quote_found': ok, 'name_found': exact_context(t, name)[0], 'name_near_quote': exact_context(ctx, name)[0], 'context': ctx, 'fetch': t[:20] if t.startswith('__') else 'ok'}
        if a in ('add filmmaker', 'add film') and title:
            main_title = re.split(r'\s[/=(]|\s[–-]\s|:\s', title)[0]
            urls = [u.strip() for u in re.split(r'\s\|\s|;\s', (v(r.get('film_source')) or '') + ' | ' + (v(r.get('evidence_url')) or '')) if u.strip().startswith('http')]
            best = {'url': '', 'title_found': False, 'name_found': False, 'context': '', 'fetch': 'no url'}
            for src in dict.fromkeys(urls):   # every page the row gives, until one names both the film and the filmmaker
                t = text_of(src)
                ok, ctx = exact_context(t, main_title)
                c = {'url': src, 'title_found': ok, 'name_found': exact_context(t, name)[0], 'local_credit': local_credit(t, main_title, name), 'explicit_directing_credit': explicit_directing_credit(t, main_title, name), 'context': ctx, 'fetch': t[:20] if t.startswith('__') else 'ok'}
                if (c['explicit_directing_credit'], c['local_credit'], c['title_found'], c['name_found']) > (best.get('explicit_directing_credit', False), best.get('local_credit', False), best['title_found'], best['name_found']) or not best['url']:
                    best = c
                if ok and c['name_found'] and c['explicit_directing_credit']:
                    break
            res['checks']['credit'] = best
        if a == 'correct':
            src = v(r.get('evidence_url'))
            t = text_of(src) if src else ''
            checks = {}
            for c in ('languages', 'year', 'title'):
                val = v(r.get(c))
                if val and val != '[clear]':     # "[clear]" empties the cell: nothing to look for on the page
                    found = all(has(t, x)[0] for x in split_list(val)) if c == 'languages' else has(t, val)[0]
                    checks[c] = found
            res['checks']['evidence'] = {'url': src, **checks, 'fetch': t[:20] if t.startswith('__') else 'ok'}
        report.append(res)
        print(res['qid'] or res['row'], a, name, '|', title, '|', {k: {kk: vv for kk, vv in c.items() if kk not in ('context', 'url')} for k, c in res['checks'].items()}, flush=True)
    json.dump(report, open(f'{out}/verify.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open(f'{out}/verify.md', 'w', encoding='utf-8') as fh:
        fh.write(f'# Queue check · {len(report)} rows\n\n')
        for res in report:
            fh.write(f"## {res['qid'] or 'Row ' + str(res['row'])} · {res['action']} · {res['name']} · {res['title']}\n")
            for k, c in res['checks'].items():
                fh.write(f"- **{k}** {c.get('url','')}\n  - " + ', '.join(f'{kk}: {vv}' for kk, vv in c.items() if kk not in ('url', 'context')) + '\n')
                if c.get('context'):
                    fh.write(f"  - context: …{c['context']}…\n")
            fh.write('\n')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], '--leads' in sys.argv)
