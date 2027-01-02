#!/usr/bin/env python3
"""One head for Films (the section that was Index) and the pages its menu opens (1 Jan 2027): the word "Films", the menu All films ·
Filmmakers · Languages · Topics · Timeline and the rule under them stand in the same place, at the same size and colour, on
indexes.html (All films and Filmmakers), languages.html, themes.html, timeline.html, a theme's page, a decade's page and the
filmmakers' A–Z; the page in hand is marked by a line, not by heavier type; the menu does not scroll on a phone; Watch's title stands
where the word Films does; About's menu and Saved's tabs are the menu's size; indexes.html#languages opens languages.html.
usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/index-head.py [table]   ("table" prints every width's numbers)"""
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
PAGES = ['indexes.html', 'indexes.html#filmmakers', 'languages.html', 'themes.html', 'timeline.html', 'themes/water.html', 'timeline/1990s.html', 'maker/index.html']
HERE = {'indexes.html': 'All films', 'indexes.html#filmmakers': 'Filmmakers', 'languages.html': 'Languages', 'themes.html': 'Topics', 'timeline.html': 'Timeline',
        'themes/water.html': 'Topics', 'timeline/1990s.html': 'Timeline', 'maker/index.html': 'Filmmakers'}
WIDTHS = [1460, 1280, 1024, 768, 390, 360] if 'table' in sys.argv else [1460, 390]
HEAD = '''()=>{const head=document.querySelector('.ix-top,main>.index-band'),name=head.querySelector('h1,.index-name'),menu=document.querySelector('.ix-tabs')||head,
 words=[...menu.querySelectorAll('a:not(.index-name)')],n=v=>Math.round(v*10)/10,
 ink=e=>{const r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect(),s=getComputedStyle(e);return {x:n(b.x),y:n(b.y),w:n(b.width),px:s.fontSize,weight:s.fontWeight,face:s.fontFamily.split(',')[0],style:s.fontStyle,colour:s.color,mark:s.textDecorationLine==='underline'}},
 rule=[head,menu].filter(e=>e.getClientRects().length&&parseFloat(getComputedStyle(e).borderBottomWidth)).map(e=>{const b=e.getBoundingClientRect();return [n(b.bottom),n(b.x),n(b.width),getComputedStyle(e).borderBottomColor]})[0],
 here=words.filter(a=>a.hasAttribute('aria-current')).map(a=>a.textContent);
 return {name:ink(name),words:words.map(a=>[a.textContent,ink(a)]),rule,here,scrolls:menu.scrollWidth>menu.clientWidth+1,wide:document.documentElement.scrollWidth>innerWidth}}'''

def near(a, b): return abs(a - b) <= 1
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    def context(w, night=False):
        c = browser.new_context(viewport={'width': w, 'height': 844 if w < 700 else 900}, reduced_motion='reduce')
        c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
        if night: c.add_init_script("try{localStorage.setItem('atlas-reading-theme','night')}catch(e){}")
        return c
    def read(pg, path):
        pg.goto('about:blank'); pg.goto(BASE + path, wait_until='domcontentloaded')
        if path.startswith('indexes'): pg.wait_for_selector('.ix-row')
        pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(400)
        return pg.evaluate(HEAD)
    for w in WIDTHS:
        for night in ((False, True) if w in (1460, 390) else (False,)):
            c = context(w, night); pg = c.new_page(); pg.set_default_timeout(60000); seen = {}
            for path in PAGES:
                seen[path] = h = read(pg, path)
                assert h['here'] == [HERE[path]], (w, path, h['here'])
                assert not h['scrolls'] and not h['wide'], (w, path, 'the menu scrolls or the page is wider than the window')
            # Watch's title at the head word's size (its size is set with the other titles') stands where the word Films does;
            # About's menu and Saved's tabs are the size of the menu's words
            pg.goto(BASE + 'watch.html', wait_until='domcontentloaded'); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(400)
            watch = pg.evaluate('px=>{const h=document.querySelector("main.w h1");h.style.setProperty("font-size",px,"important");const r=document.createRange();r.selectNodeContents(h);const b=r.getBoundingClientRect();return [b.x,b.y]}', seen[PAGES[0]]['name']['px'])
            assert near(watch[0], seen[PAGES[0]]['name']['x']) and near(watch[1], seen[PAGES[0]]['name']['y']), (w, 'Watch', watch, seen[PAGES[0]]['name'])
            for path, sel in (('about.html', 'main .about-tabs a'), ('screening.html', 'main .tabs button')):
                pg.goto(BASE + path, wait_until='domcontentloaded'); pg.wait_for_timeout(300)
                assert pg.evaluate('s=>getComputedStyle(document.querySelector(s)).fontSize', sel) == seen[PAGES[0]]['words'][0][1]['px'], (w, path)
            c.close()
            first = seen[PAGES[0]]; size = '40px' if w >= 901 else '30px'
            assert first['name']['px'] == size and first['name']['style'] == 'normal' and first['name']['weight'] == '400', (w, first['name'])
            if w >= 901: assert first['words'][0][1]['px'] == '20px', (w, first['words'][0])
            worst = 0
            for path, h in seen.items():
                for (label, a), (_, b) in [(('Films', first['name']), ('Films', h['name']))] + list(zip(first['words'], h['words'])):
                    assert near(a['x'], b['x']) and near(a['y'], b['y']) and near(a['w'], b['w']), (w, night, path, label, a, b)
                    assert (a['px'], a['weight'], a['face'], a['style']) == (b['px'], b['weight'], b['face'], b['style']), (w, path, label, a, b)
                    worst = max(worst, abs(a['x'] - b['x']), abs(a['y'] - b['y']))
                assert all(near(x, y) for x, y in zip(first['rule'][:3], h['rule'][:3])) and first['rule'][3] == h['rule'][3], (w, night, path, first['rule'], h['rule'])
                assert first['name']['colour'] == h['name']['colour'] == h['rule'][3], (w, night, path, 'the name and the rule are not one ink')
                # the page in hand: the title's colour and a line; the others one quieter colour; no heavier type
                on = [a for t, a in h['words'] if t == HERE[path]][0]; off = {a['colour'] for t, a in h['words'] if t != HERE[path]}
                assert on['mark'] and on['colour'] == h['name']['colour'] and len(off) == 1 and on['colour'] not in off, (w, night, path, on, off)
                assert not any(a['mark'] for t, a in h['words'] if t != HERE[path]), (w, night, path, 'a second word is marked')
                assert {a['colour'] for _, a in first['words'][1:]} == {a['colour'] for t, a in h['words'] if t != HERE[path]}, (w, night, path)
            if 'table' in sys.argv and not night:
                n, r = first['name'], first['rule']
                print(f'{w}: Films x {n["x"]} y {n["y"]} {n["px"]} | ' + ' '.join(f'{t} {a["x"]},{a["y"]}' for t, a in first['words']) + f' | {first["words"][0][1]["px"]} | rule y {r[0]} | widest difference {worst:.1f}px')
            print(f'{w}{" night" if night else ""}: one head on {len(PAGES)} pages')
    # Old links hold: the Index's own Languages list is gone, and its address opens the Languages page, in the reader's language.
    c = context(1280); pg = c.new_page()
    for tail, want in (('indexes.html#languages', 'languages.html'), ('indexes.html?lang=es#languages', 'languages.html?lang=es')):
        pg.goto('about:blank'); pg.goto(BASE + tail); pg.wait_for_url('**/' + want); pg.wait_for_selector('.facet-index')
    pg.goto(BASE + 'indexes.html'); pg.wait_for_selector('.ix-row')
    assert pg.evaluate('document.querySelector(".ix-tabs [aria-current]").getAttribute("href")') == '#films'
    assert pg.evaluate('[...document.querySelectorAll(".ix-tabs a")].map(a=>a.getAttribute("href")).join(" ")') == '#films #filmmakers languages.html themes.html timeline.html'
    c.close(); print('indexes.html#languages opens languages.html; Films is the first load')
    browser.close()
