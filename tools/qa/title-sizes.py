#!/usr/bin/env python3
"""A page's title (1 Jan 2027): one size on every page, 40 px at 901 px and wider and 30 px below, upright, in the title face, weight 400,
line-height 1.15; a long title wraps and does not shrink; the space under a title is half its size.
usage, from the repository, with the built beta served: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/title-sizes.py"""
import os
from playwright.sync_api import sync_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
LONG = 'film/FILM-3392.html'
PAGES = ['watch.html', 'screening.html', 'about.html', 'data.html', 'resources.html', 'corrections.html', 'map-sources.html',
         'film/FILM-0227.html', LONG, 'maker/DIR-0292.html', 'maker/index.html', 'themes/water.html', 'timeline/1990s.html']
OWN_SPACE = ('watch.html',)   # Watch's title line sets its own space
TITLE = '''()=>{const h=[...document.querySelectorAll('main h1')].find(e=>e.getBoundingClientRect().height>4),s=getComputedStyle(h),r=document.createRange();
r.selectNodeContents(h.querySelector('small')?h.firstChild:h);
return {px:parseFloat(s.fontSize),line:parseFloat(s.lineHeight),weight:s.fontWeight,style:s.fontStyle,face:s.fontFamily.split(',')[0].replace(/"/g,''),
 under:parseFloat(s.marginBottom),lines:new Set([...r.getClientRects()].map(b=>Math.round(b.top))).size,wide:document.documentElement.scrollWidth>innerWidth}}'''
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    c = browser.new_context(viewport={'width': 1460, 'height': 900}, reduced_motion='reduce')
    c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
    pg = c.new_page()
    for path in PAGES:
        pg.goto(BASE + path, wait_until='domcontentloaded'); pg.wait_for_function('document.documentElement.dataset.masthead')
        for width, height, size in ((1460, 900, 40), (1280, 720, 40), (901, 800, 40), (900, 800, 30), (390, 844, 30)):
            pg.set_viewport_size({'width': width, 'height': height}); pg.wait_for_timeout(200)
            t = pg.evaluate(TITLE)
            assert t['px'] == size and t['weight'] == '400' and t['style'] == 'normal' and t['face'] == 'AtlasTitle', (width, path, t)
            if path not in OWN_SPACE:
                assert abs(t['line'] - size * 1.15) < .6 and abs(t['under'] - size / 2) < .6 and not t['wide'], (width, path, t)
            if path == LONG: assert t['lines'] > 1, (width, path, t)
    c.close(); print(f'{len(PAGES)} pages: every title 40 px at 1460, 1280 and 901, 30 px at 900 and 390')
    browser.close()
