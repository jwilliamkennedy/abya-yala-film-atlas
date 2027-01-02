#!/usr/bin/env python3
"""The top bar and the Index after their type went up a step (1 January 2027): the bar's words are one size on the home and on
   the pages, in four languages, on one line with air between them; the Index's type is no smaller than 14 px (13.5 for its small
   capitals, 13 on a phone), its first title stays high on the first screen and its head keeps its line.
   usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/bar-and-index-type.py"""
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
BAR = """()=>{const h=document.querySelector('#atlas-home'),R=h?h.shadowRoot:document,bar=R.querySelector(h?'.bar':'#atlas-rail'),
  px=e=>+(parseFloat(getComputedStyle(e).fontSize)*(e.currentCSSZoom||1)).toFixed(2),
  box=e=>{const r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect();return {x:b.x,right:b.right,lines:Math.round(b.height/(px(e)*1.3))}},
  words=[...bar.querySelectorAll(h?'nav>a':':scope>.rail-item')].filter(a=>a.getClientRects().length),lang=bar.querySelector('.lang span,.mast-language span'),
  all=[bar.querySelector('.wordmark span,.mast-title span'),...words,lang].map(e=>({t:e.textContent.trim(),px:px(e),...box(e)}));
 return {all,height:bar.getBoundingClientRect().height,search:bar.querySelector('.search,.mast-search').getBoundingClientRect().x,wide:document.documentElement.scrollWidth>innerWidth}}"""
INDEX = """()=>{const px=s=>{const e=[...document.querySelectorAll(s)].find(e=>e.getClientRects().length);return e?parseFloat(getComputedStyle(e).fontSize):null},r=s=>document.querySelector(s).getBoundingClientRect(),
  S=['.ix-views button','.ix-head','.ix-q input','.ix-select select','.ix-count','.ix-az button','.ix-row .ix-m','.ix-row .ix-n','.ix-blank','.ix-row .ix-t small','.ix-card .ix-by','.ix-m small'],o={};
 for(const s of S){const v=px(s);if(v)o[s]=v}
 const rows=[...document.querySelectorAll('.ix-row,.ix-card')],hd=document.querySelector('.ix-head'),top=hd&&hd.getClientRects().length?r('.ix-head').bottom:r('#atlas-rail').bottom;
 return {sizes:o,title:r('.ix-row .ix-t,.ix-card .ix-t').y,whole:rows.filter(e=>{const b=e.getBoundingClientRect();return b.y>=top-1&&b.bottom<=innerHeight+.5}).length,
  headLine:Math.abs(r('.ix-views').bottom-r('.ix-tabs').bottom)<24,countLine:Math.abs(r('.ix-views').y+r('.ix-views').height/2-r('.ix-said').y-r('.ix-said').height/2)<8,
  wide:document.documentElement.scrollWidth>innerWidth}}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        async def page(w, h, lang):
            c = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce')
            await c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
            await c.add_init_script("try{localStorage.setItem('atlas-ui-lang','%s')}catch(e){}" % lang)
            g = await c.new_page(); g.set_default_timeout(90000); return g
        async def home(g):
            await g.goto(BASE + 'index.html')
            await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
        async def index(g, tail='', sel='.ix-row'):
            await g.goto('about:blank'); await g.goto(BASE + 'indexes.html' + tail); await g.wait_for_selector(sel); await g.evaluate('document.fonts.ready'); await g.wait_for_timeout(300)

        # 1. The bar: one size on the home and on the pages, every word on one line, 12 px or more between neighbours.
        for lang in ('en', 'es', 'pt', 'fr'):
            g = await page(1280, 720, lang); seen = {}
            for name, go in (('home', home), ('index', index)):
                await go(g)
                for w in (1024, 1280, 1440, 1460, 390):
                    await g.set_viewport_size({'width': w, 'height': 844 if w == 390 else 800}); await g.wait_for_timeout(350)
                    v = seen[name, w] = await g.evaluate(BAR); a = v['all']
                    assert not v['wide'], (lang, name, w, 'sideways scroll')
                    if w == 390:
                        assert v['height'] == 64 and a[-1]['px'] >= 15, (lang, name, w, v['height'], a[-1])
                        continue
                    assert len(a) == 7 and a[0]['lines'] in (2, 3) and all(x['lines'] == 1 for x in a[1:]), (lang, name, w, 'a word wraps', a)
                    assert all(x['px'] >= 14 for x in a), (lang, name, w, a)
                    gaps = [round(y['x'] - x['right'], 1) for x, y in zip(a, a[1:])]
                    assert min(gaps) >= 12 and a[5]['right'] <= v['search'] - 8, (lang, name, w, 'crowded', gaps)
            for w in (1024, 1280, 1440, 1460, 390):
                h, i = seen['home', w]['all'], seen['index', w]['all']
                assert [x['px'] for x in h] == [x['px'] for x in i], (lang, w, 'home and page differ', h, i)
            h, i = seen['home', 1280]['all'], seen['index', 1280]['all']
            print(lang, 'bar at 1280:', ' '.join(f"{x['t']} {x['px']}" for x in i[1:]), '| name', i[0]['px'])
            if lang == 'en': assert [round(x['x']) for x in h] == [round(x['x']) for x in i], ('the words stand elsewhere on the home', h, i)
            await g.context.close()

        # 2. The Index on a laptop: nothing to read under 14 px (13.5 for small capitals), the first title and four whole rows on the first screen.
        g = await page(1280, 720, 'en'); await index(g); v = await g.evaluate(INDEX); print('index 1280x720', v)
        assert all(s >= (13.5 if k in ('.ix-views button', '.ix-head') else 14) for k, s in v['sizes'].items()), v['sizes']
        assert v['title'] <= 338 and v['whole'] >= 4 and v['headLine'] and not v['wide'], v
        await index(g, '?view=images', '.ix-card'); v = await g.evaluate(INDEX); assert v['sizes']['.ix-card .ix-by'] >= 15 and not v['wide'], v
        await index(g, '#filmmakers', '.ix-row.maker'); v = await g.evaluate(INDEX); assert v['sizes']['.ix-m small'] >= 15 and v['whole'] >= 4 and not v['wide'], v
        await g.context.close()
        # Spanish in John's window: the tabs and List / Images keep one line.
        g = await page(1460, 900, 'es'); await index(g); v = await g.evaluate(INDEX); print('index 1460x900 es', v['headLine'], v['title'])
        assert v['headLine'] and not v['wide'], v
        await g.context.close()
        # 3. A phone: the first title no lower than 325, the count beside List / Images, small type 14 px or more.
        g = await page(390, 844, 'en'); await index(g); v = await g.evaluate(INDEX); print('index 390x844', v)
        assert all(s >= (13 if k == '.ix-views button' else 14) for k, s in v['sizes'].items()), v['sizes']
        assert v['title'] <= 325 and v['countLine'] and not v['wide'], v
        await g.set_viewport_size({'width': 375, 'height': 800}); await g.wait_for_timeout(300); v = await g.evaluate(INDEX)
        assert v['countLine'] and not v['wide'], ('375 px', v)
        await b.close()
    print('bar-and-index-type: ok')

asyncio.run(main())
