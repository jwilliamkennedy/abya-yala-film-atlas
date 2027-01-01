#!/usr/bin/env python3
"""Type on the record pages (1 Jan 2027): nothing a reader reads is under 14 px on a laptop, small capitals and the credits on the
Timeline's stills apart; the Languages bar stays inside a phone's screen in four languages; the Index's tabs fit a phone.
usage, from the repository, with the built beta served: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/type-sizes.py"""
import os
from playwright.sync_api import sync_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
PAGES = ['film/FILM-0227.html', 'maker/DIR-0292.html', 'maker/index.html', 'screening.html', 'themes.html', 'themes/land-defense.html',
         'languages.html', 'timeline.html', 'timeline/1990s.html', 'about.html', 'data.html', 'resources.html', 'corrections.html']
SMALL = '''()=>{const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
while(n=w.nextNode()){const e=n.parentElement;if(!n.nodeValue.trim()||!e||!e.closest('main,.page-foot,#atlas-rail details>div'))continue;
 if(e.closest('script,style')||!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||!e.getBoundingClientRect().width)continue;
 const s=getComputedStyle(e),px=parseFloat(s.fontSize),least=s.textTransform==='uppercase'?13:e.closest('.tl-stills small')?13.5:14;
 if(px<least)out.push(px+' '+e.tagName+'.'+e.className+' '+n.nodeValue.trim().slice(0,30));}
return [...new Set(out)];}'''
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    def context(w, h):
        c = browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce')
        c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
        return c
    c = context(1460, 900); pg = c.new_page()
    for path in PAGES:
        pg.goto(BASE + path, wait_until='domcontentloaded'); pg.wait_for_timeout(900)
        if path.startswith('film/'): pg.click('#atlas-rail details>summary')
        small = pg.evaluate(SMALL)
        assert not small, (path, small)
        assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth'), path
    c.close(); print(f'laptop: {len(PAGES)} pages, nothing under 14 px')
    for lang in ('en', 'es', 'pt', 'fr'):
        c = context(390, 844); pg = c.new_page()
        pg.goto(BASE + 'corrections.html', wait_until='domcontentloaded'); pg.evaluate('l=>localStorage.setItem("atlas-ui-lang",l)', lang)
        pg.goto(BASE + 'languages.html#anishinaabemowin-ojibwe', wait_until='domcontentloaded')
        pg.wait_for_selector('.facet-bar .all', state='visible'); pg.wait_for_timeout(900)
        wide, right = pg.evaluate('[document.documentElement.scrollWidth,document.querySelector(".facet-bar .all").getBoundingClientRect().right]')
        assert wide <= 390 and right <= 390, (lang, wide, right)
        if lang == 'en':
            pg.goto(BASE + 'themes.html', wait_until='domcontentloaded'); pg.wait_for_timeout(900)
            assert pg.evaluate('(t=>t.scrollWidth<=t.clientWidth)(document.querySelector("main .section-tabs"))'), 'the Index tabs scroll at 390 px'
        c.close()
    print('phone: the Languages bar fits in four languages; the tabs fit')
    browser.close()
