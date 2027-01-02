#!/usr/bin/env python3
"""The Saved page, the correction links, and what a promotion publishes (1 Jan 2027).
A producer is never listed as a director; a programme saved in Connect is listed on Saved and opens in Connect; the menu and the foot of
a film's page name the film on the correction form; the beta stays out of search engines and the main site does not.
usage, from the repository, with the built beta served: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/saved-and-published.py"""
import html, json, os, pathlib, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
ROOT = pathlib.Path(__file__).resolve().parents[2]
BETA = ROOT / 'beta'
CREDITS = json.loads((BETA / 'data' / 'index-mla.json').read_text(encoding='utf-8'))

# 1. The films with no director on record, read from their own pages, not from the file under test.
led, undirected = re.compile(r'direct|filmmaker', re.I), {}
for page in (BETA / 'film').glob('FILM-*.html'):
    text = page.read_text(encoding='utf-8')
    people = re.search(r'<ul class="people">(.*?)</ul>', text, re.S)
    if not people: continue
    roles = [html.unescape(re.sub(r'<[^>]+>', '', r)) for r in re.findall(r'<span class="role">(.*?)</span>(?=<span class="nation"|</li>)', people[1])]
    if not any(led.search(re.sub(r'assistant director', '', r, flags=re.I)) for r in roles):
        undirected[page.stem] = re.search(r'<h1[^>]*>(.*?)</h1>', text, re.S)[1]
assert len(undirected) > 50, len(undirected)
entry = lambda fid, maker, rid='DIR-0001', title='A film', year=2001, note='': {
    'fid': fid, 'rid': rid, 'title': title, 'year': year, 'maker': maker, 'page': BASE + f'film/{fid}.html', 'watch': '', 'added': 1, 'note': note}
CASES = [  # id, the name an older entry kept, what the syllabus says
    ('FILM-0247', 'Alanis Obomsawin', 'dir. Alanis Obomsawin.'),
    ('FILM-3536', 'Brooke Pepion Swaney', 'prod. Brooke Pepion Swaney.'),
    ('FILM-4305', 'Bird Runningwater', 'dir. Jesse Short Bull and David France; prod. Jhane Myers and Bird Runningwater.'),
    ('FILM-0320', 'Merlane Tiriyó', 'writ. Merlane Tiriyó.'),
    ('FILM-3867', '1491s', 'dir. 1491s.'),
    ('FILM-1484', 'Janelle Wookey', '(2001), Janelle Wookey.'),
    ('FILM-2333', 'Jaime Tisoy', 'dir. Jaime Tisoy and Colectivo de Comunicaciones del Territorio Tamabioy.'),
    ('FILM-0779', 'Candy Renae Fox', 'dir. Candy Renae Fox and Saxon de Cocq.'),
    ('FILM-9999', 'Nobody Known', '(2001), Nobody Known.')]
films = [('DIR-0059', 'FILM-0247', 'Kanehsatake: 270 Years of Resistance'), ('DIR-0059', 'FILM-0227', 'Second')]
item = lambda r, f, t: {'id': f'film:{r}:{f}', 'type': 'film', 'record': r, 'film': f, 'title': t}
def programme(i, name, which):
    items = [item(*f) for f in which]
    return {'id': i, 'name': name, 'note': 'PRIVATE', 'items': items, 'threads': [{'id': 't', 'name': 'First thread', 'items': [x['id'] for x in items]}], 'activeThread': 't'}

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    def visit(path, **stored):
        c = browser.new_context(viewport={'width': 1280, 'height': 720}, permissions=['clipboard-read', 'clipboard-write'], reduced_motion='reduce')
        c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
        pg = c.new_page(); pg.goto(BASE + 'corrections.html')
        pg.evaluate('all=>{for(const k in all)localStorage.setItem(k,JSON.stringify(all[k]))}', {k.replace('_', '-'): v for k, v in stored.items()})
        pg.goto(BASE + path, wait_until='domcontentloaded'); return pg
    def copied(pg):
        pg.click('#copy'); pg.wait_for_function("document.querySelector('#msg').textContent.startsWith('Copied')")
        return pg.evaluate('navigator.clipboard.readText()')

    pg = visit('screening.html', atlas_screening_v1=[entry(f, m, note='Week 2' if f == 'FILM-3536' else '') for f, m, _ in CASES])
    blocks = copied(pg).split('\n\n')[1:]
    assert len(blocks) == len(CASES)
    for n, ((fid, _, want), got) in enumerate(zip(CASES, blocks), 1):
        assert got.startswith(f'{n}. ') and got.split('\n')[0].endswith(want), (fid, got)
    assert blocks[1].endswith('Week 2')
    shown = pg.locator('#list small').all_inner_texts()
    assert shown[1].startswith('Produced by Brooke Pepion Swaney') and shown[5].startswith('Janelle Wookey'), shown
    with pg.expect_download() as d: pg.click('#csv')
    rows = pathlib.Path(d.value.path()).read_text(encoding='utf-8-sig').split('\n')
    assert rows[0] == '"order","title","year","filmmaker","watch","atlas_page","notes","credit"' and rows[2].endswith('"Week 2","Produced by Brooke Pepion Swaney"') and rows[6].endswith('""'), rows
    assert pg.locator('#sets-empty').evaluate('e=>!e.hidden') and pg.locator('#old-views').evaluate('e=>e.hidden')
    pg.context.close()

    pg = visit('screening.html', atlas_screening_v1=[entry(f, 'Someone') for f in undirected])
    text = copied(pg); assert 'dir. ' not in text, re.findall(r'.*dir\. .*', text)[:5]
    assert all(f in CREDITS for f in undirected), 'a film page with no credit for the Saved page'
    print(f'credits: {len(CASES)} cases; {len(undirected)} films without a director, none says dir.')
    pg.context.close()

    # 2. Connect's programmes: an unfinished one stays when a saved one is opened.
    lib = {'version': 2, 'active': 'b', 'collections': [programme('a', 'Untitled connections', films[:1]), programme('b', 'Water', films)]}
    draft = {'version': 1, 'active': 'mine', 'collections': [programme('mine', 'Mine', films[1:])]}
    pg = visit('screening.html#views', atlas_collections_v1=lib, atlas_connect_draft_v1=draft, atlas_exploration_v23={'trail': [], 'saved': [{'label': 'Old view', 'view': 'films'}]})
    assert pg.locator('#sets a').all_inner_texts() == ['Water', films[0][2]] and pg.locator('#old-views').is_visible()
    assert 'Kanehsatake' in pg.locator('#sets li').first.inner_text() and 'PRIVATE' not in pg.locator('main').inner_text()
    pg.click('#sets a >> nth=0')
    pg.wait_for_function("window.AtlasCollections&&document.documentElement.dataset.atlasHome==='ready'", timeout=90000)
    assert pg.url.endswith('?menu=collection')
    now = pg.evaluate("({id:AtlasCollections.current().id,films:AtlasCollections.activeThread().items.length,saved:AtlasCollections.saved('b'),all:AtlasCollections.programmes().map(c=>c.id),notes:document.querySelector('#atlas-home').shadowRoot.querySelector('.drawer textarea,textarea')?.value})")
    assert now['id'] == 'b' and now['films'] == 2 and now['saved'] and now['notes'] == 'PRIVATE' and set(now['all']) == {'a', 'b', 'mine'}, now
    pg.context.close(); print('Connect: the saved programme opens, the unfinished one is kept')

    # 3. The correction form is told which record, from the menu and the foot as from the page; nothing else goes with it.
    for page, field, rid in (('film/FILM-3536.html', 'film', 'FILM-3536'), ('maker/DIR-0059.html', 'record', 'DIR-0059')):
        pg = visit(page, atlas_connect_draft_v1=draft)
        links = pg.locator('a[href*="corrections.html"]:is(nav#atlas-rail a,.page-foot a)').evaluate_all('l=>l.map(a=>a.href)')
        assert len(links) == 2 and len(set(links)) == 1 and set(re.findall(r'[?&](\w+)=', links[0])) <= {'about', 'film', 'maker', 'record', 'page'}, links
        pg.click('.page-foot a[href*="corrections.html"]'); pg.wait_for_url(re.compile(r'/corrections\.html\?'), wait_until='domcontentloaded')
        assert pg.input_value('#' + field) == rid and pg.input_value('#about') and pg.locator('#about').is_editable()
        pg.context.close()
    # A film saved under its other id is saved on its own page, and comes off there.
    pg = visit('film/FILM-2124.html', atlas_screening_v1=[entry('FILM-2333', 'x')])
    save = pg.locator('[data-screen]'); assert save.get_attribute('aria-pressed') == 'true'
    save.click(); assert save.get_attribute('aria-pressed') == 'false' and pg.evaluate('AtlasScreening.load().length') == 0
    browser.close(); print('corrections: the record goes with the link; other ids are one film')

# 4. What is published.
home = (BETA / 'index.html').read_text(encoding='utf-8')
assert re.search(r"\['atlas-detail\.js\?v=[0-9a-f]{8}','watch-data\.js\?v=[0-9a-f]{8}'\]", home)
for name in ('index.html', 'about.html', 'film/FILM-3536.html', 'themes/water.html'):
    assert (BETA / name).read_text(encoding='utf-8').count('noindex') == 1, name
os.chdir(ROOT); sys.path.insert(0, str(ROOT / 'tools'))
import promote_beta
with tempfile.TemporaryDirectory() as new:
    subprocess.run([sys.executable, 'tools/promote_beta.py', new, '--to', new + '/site'], check=True, stdout=subprocess.DEVNULL)
    site = pathlib.Path(new, 'site'); film = (site / 'film/FILM-3536.html').read_text(encoding='utf-8')
    assert 'noindex' not in film + (site / 'index.html').read_text(encoding='utf-8')
    assert '<link rel="canonical" href="https://indigenouscinemaatlas.org/film/FILM-3536.html">' in film and 'page=https%3A%2F%2Findigenouscinemaatlas.org%2Ffilm%2F' in film
    for f in site.rglob('*'):
        if f.suffix in ('.html', '.xml'):
            assert not re.search(r'jwilliamkennedy\.github\.io|indigenouscinemaatlas\.org(/|%2F)beta\b', f.read_text(encoding='utf-8')), f
real = promote_beta.promoted
promote_beta.promoted = lambda f: '<meta content="noindex" name="robots">' + real(f)
try: promote_beta.refuse_hidden(['beta/about.html'])
except SystemExit as e: assert 'about.html' in str(e)
else: raise AssertionError('a hidden page was not refused')
print('publishing: public addresses, no hidden page, and a hidden page is refused')
