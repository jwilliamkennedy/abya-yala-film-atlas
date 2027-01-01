#!/usr/bin/env python3
"""A tab opened before a publish, and what was saved in it (1 Jan 2027).
GitHub Pages hands out the new atlas-detail.js whatever ?v= asks for. An open tab never puts a new still's credit or a new source under
what it already shows; films saved under a former id open, also when an older tab wrote them after a newer one had been here.
usage, from the repository, with the beta served: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/two-builds.py"""
import base64, json, os, pathlib, re, sys, tempfile
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; BETA = ROOT / 'beta'
sys.path.insert(0, str(ROOT / 'tools' / 'atlas'))
import ids, split_file
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
FILM, MAKER, LATER = 'FILM-0247', 'DIR-0059', 'The next still’s own credit'

def build(change):
    """{file: text} of a build made from the beta's own data, after change(tables)."""
    lines, g = split_file.read(BETA / 'atlas-data.js'); split_file.join(g, split_file.detail(BETA)); change(g)
    with tempfile.TemporaryDirectory() as d:
        site = pathlib.Path(d)
        (site / 'atlas-data.js').write_text('\n'.join(a + split_file.dumps(v) + z if a else line for a, name, v, z, line in lines
            if name != 'ATLAS_UNCITED' and not line.startswith(('window.ATLAS_BUILD', '(()=>'))), encoding='utf-8')
        split_file.run(d, '--reset'); split_file.run(d)
        return {n: (site / n).read_text(encoding='utf-8') for n in ('atlas-data.js', 'atlas-detail.js')}
def publish(g):
    m = g['ATLAS_PROFILE_MEDIA'][FILM]; m['image'] = 'assets/film-images/still-0227.jpg'; m['publisher'] = LATER
    for r in g['ATLAS_FLAT']['records']:
        if r['id'] == MAKER: r['sources'][0]['url'] = 'https://later.example.org/'
now, later = build(lambda g: None), build(publish)

former = ids.read_js(str(BETA / 'ids-data.js')); _, g = split_file.read(BETA / 'atlas-data.js')
by = {f['id']: (r['id'], f['title']) for r in g['ATLAS_FLAT']['records'] for f in r['films']}
old, new = next((a, b) for a, b in former.items() if re.fullmatch(r'FILM-\d{4}', a) and b in by)
items = [{'id': f'film:{r}:{f}', 'type': 'film', 'record': r, 'film': f, 'title': t} for r, f, t in ((MAKER, FILM, by[FILM][1]), (by[new][0], old, by[new][1]))]
saved = {'id': 'a', 'name': 'Mine', 'items': items, 'threads': [{'id': 't', 'name': 'First thread', 'items': [x['id'] for x in items]}], 'activeThread': 't'}
runtime = re.search(r'(window\.ATLAS_FORMER_IDS=.*?;\n)', (BETA / 'ids-data.js').read_text(encoding='utf-8'))[1] + ids.JS_RUNTIME

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    def home(data, detail, path, **stored):
        c = browser.new_context(viewport={'width': 1280, 'height': 720}, reduced_motion='reduce'); errors = []
        c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
        files = {'atlas-data.js': data['atlas-data.js'], 'atlas-detail.js': detail['atlas-detail.js'], 'ids-data.js': runtime}
        c.route(re.compile(r'/beta/(atlas-data|atlas-detail|ids-data)\.js'), lambda r: r.fulfill(body=files[r.request.url.split('/beta/')[1].split('?')[0]], content_type='text/javascript; charset=utf-8'))
        pg = c.new_page(); pg.set_default_timeout(90000); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(BASE + 'corrections.html'); pg.evaluate('all=>{for(const k in all)localStorage.setItem(k,JSON.stringify(all[k]))}', stored)
        pg.goto(BASE + path, wait_until='commit')
        pg.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!!window.ATLAS_DETAIL"); pg.wait_for_timeout(500)
        assert not errors, errors; return pg
    def shown(data, detail):
        pg = home(data, detail, f'index.html?film=film:{MAKER}:{FILM}')
        pg.evaluate("document.querySelector('#atlas-home').shadowRoot.querySelector('.about-film').click()"); pg.wait_for_timeout(300)
        out = pg.evaluate("(()=>{const r=document.querySelector('#atlas-home').shadowRoot;return {title:r.querySelector('h1').innerText,text:r.querySelector('article').innerText,source:r.querySelector('.source').hidden?'':r.querySelector('.source a').href}})()")
        pg.context.close(); return out
    a, mixed, b = shown(now, now), shown(now, later), shown(later, later)
    print('one build:', a['source'], '| an open tab, the next build:', mixed['source'] or 'no source', '| the next build:', b['source'])
    assert a['source'] and 'later.example' not in a['source'] and LATER not in a['text']
    assert mixed['title'] == a['title'] and not mixed['source'] and LATER not in mixed['text'], mixed
    assert b['source'] == 'https://later.example.org/' and LATER in b['text'], b

    draft = {'version': 1, 'active': 'a', 'collections': [saved]}
    link = base64.urlsafe_b64encode(json.dumps({'version': 2, 'weave': saved}).encode()).decode().rstrip('=')
    for path, stored in (('index.html?menu=collection', {'atlas-ids-version': str(len(former)), 'atlas-connect-draft-v1': draft}), ('index.html#weave=' + link, {})):
        pg = home(now, now, path, **stored)
        films = pg.evaluate("[...new Set([...document.querySelector('#atlas-home').shadowRoot.querySelectorAll('.drawer a[href*=FILM]')].flatMap(a=>decodeURIComponent(a.href).match(/FILM-\\d{4}/g)))]")
        print('a former id in', path.split('=')[0], films); assert FILM in films and new in films and old not in films, films
        pg.context.close()
    browser.close(); print('two builds: pass')
