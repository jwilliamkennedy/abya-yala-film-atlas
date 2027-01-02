"""The home's type (1 Jan 2027): on a laptop nothing a reader reads is under 14 px as drawn (names on the globe 13, with the second
name in brackets smaller; small capitals 13), a phone's small text is 15, the film panel still ends on the page, the globe keeps its
names, and nothing scrolls sideways. The title of what the panel shows is one size as drawn, 40 px on a laptop and 30 on a phone,
for each of the seven opening films, the drawers, a land and a topic; a long title wraps and the Programme stays on the page.
Usage: ATLAS_QA_BASE=http://127.0.0.1:8832/beta/ python3 tools/qa/home-type.py"""
import asyncio, os
from playwright.async_api import async_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8832/beta/')
# Signs and initials are not read as text: + − ? × ✓, the letter that stands for a missing still, the number beside Connect.
JS = """()=>{
 const R=document.querySelector('#atlas-home').shadowRoot,F=R.querySelector('.frame'),z=+F.style.zoom||1,$=s=>R.querySelector(s);
 const sign='.bar,.plus,.minus,.help,.close,.remove,.land-badge,.initial,.prev,.next',o={text:99,names:99,caps:99,what:''};
 for(const e of R.querySelectorAll('*')){
  if(e.closest(sign)||!e.getClientRects().length||![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()))continue;
  const c=getComputedStyle(e);if(c.visibility==='hidden'||+c.opacity===0)continue;
  const px=parseFloat(c.fontSize)*(F.contains(e)?z:1),k=e.closest('.labels')?(e.tagName==='EM'?'':'names'):c.textTransform==='uppercase'?'caps':'text';
  if(k&&px<o[k]){o[k]=px;if(k==='text')o.what=e.className||e.tagName}
 }
 const seen=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden',second=e=>e.matches('h1')&&!!R.querySelector('article .films:not([hidden])');
 o.titles=[...R.querySelectorAll('article h1,.drawer h2,.view-name,.wall-top h2')].filter(e=>seen(e)&&!second(e)).map(e=>Math.round(parseFloat(getComputedStyle(e).fontSize)*(F.contains(e)?z:1)*10)/10);
 const a=$('article'),strip=$('.pstrip');
 o.strip=strip&&strip.getClientRects().length?strip.getBoundingClientRect().bottom:0;o.over=a&&!a.hidden?a.scrollHeight-a.clientHeight:0;
 o.sideways=Math.max(document.documentElement.scrollWidth-innerWidth,R.host.scrollWidth-R.host.clientWidth);
 o.shown=[...R.querySelectorAll('.labels [data-land]')].filter(l=>(l.querySelector('span')||l).getBoundingClientRect().width>0).length;
 return o}"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])

        async def opened(w, h, query='', touch=False):
            c = await browser.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, reduced_motion='reduce')
            await c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
            g = await c.new_page(); g.set_default_timeout(90000)
            await g.goto(BASE + 'index.html' + query)
            await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
            await g.wait_for_timeout(600)
            return c, g

        # 1. The film beside the globe, at three laptop windows: 14 px, the Programme on the page, and the names still there.
        c, g = await opened(1440, 900)
        for w, h in ((1440, 900), (1460, 900), (1280, 720)):
            await g.set_viewport_size({'width': w, 'height': h}); await g.wait_for_timeout(600)
            o = await g.evaluate(JS)
            assert o['text'] >= 13.95 and o['names'] >= 10.5 and o['sideways'] <= 0, (w, o)
            assert 0 < o['strip'] <= h - 8 and (h < 900 or o['over'] <= 1), (w, o)
            for i in range(7):   # each of the seven films: the title 40 px whatever its length, the Programme on the page
                await g.evaluate("i=>document.querySelector('#atlas-home').shadowRoot.querySelectorAll('.ticks button')[i].click()", i)
                await g.wait_for_timeout(350)
                o = await g.evaluate(JS)
                assert o['titles'] == [40] and 0 < o['strip'] <= h - 8 and o['sideways'] <= 0, (w, i, o)
            await g.evaluate("document.querySelector('#atlas-home').shadowRoot.querySelector('.ticks button').click()")
            await g.wait_for_timeout(350)
            if w == 1440:
                assert o['names'] >= 12.95 and 24 <= o['shown'] <= 32, o   # 1 Jan 2027: a fifth fewer names than there were (about 30, from 37)
        await c.close()
        print('PANEL', flush=True)

        # 2. Search with results, Connect with two films and the page of two, on the lowest laptop window.
        for query in ('?menu=find&q=maya', '?menu=collection&add=FILM-0227,FILM-1605', '?menu=collection&add=FILM-0227,FILM-1605&open=connection'):
            c, g = await opened(1280, 720, query)
            o = await g.evaluate(JS)
            assert o['text'] >= 13.95 and o['caps'] >= 12.95 and o['sideways'] <= 0, (query, o)
            assert all(t == 40 for t in o['titles']), (query, o)
            await c.close()
        # Every other title the panel shows, at two laptop windows and on a phone: one size.
        for w, h, touch, px in ((1460, 900, False, 40), (1280, 720, False, 40), (390, 844, True, 30)):
            c, g = await opened(w, h, touch=touch)
            for query in ('?menu=collection', '?menu=find', '?menu=more', '?land=LAND-36573', '?themes=%5B%22Water%22%5D', '?film=FILM-0247', '?land=LAND-36573&wall=1'):
                await g.goto(BASE + 'index.html' + query)
                await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
                await g.wait_for_timeout(500)
                o = await g.evaluate(JS)
                assert o['titles'] and all(t == px for t in o['titles']) and o['sideways'] <= 0, (w, query, o)
            await c.close()
        print('DRAWERS', flush=True)

        # 3. A phone: small text is 15 px, names 13, and the page is no wider than the screen.
        c, g = await opened(390, 844, touch=True)
        o = await g.evaluate(JS)
        assert o['text'] >= 14.95 and o['names'] >= 12.95 and o['sideways'] <= 0 and o['titles'] == [30], o
        await c.close()
        await browser.close()
    print('HOME TYPE OK')

asyncio.run(main())
