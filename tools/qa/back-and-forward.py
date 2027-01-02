#!/usr/bin/env python3
"""Going and coming back: lists, filters, scroll, film and language through Back, Forward (twice) and a reload at each stop.
   usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/back-and-forward.py"""
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
HOME = '#atlas-home '
SEEN = """()=>{const h=document.querySelector('#atlas-home')?.shadowRoot,r=h||document,on=s=>{const e=r.querySelector(s);return e&&e.getClientRects().length?e:null},
 top=s=>Math.round(on(s)?.scrollTop||0);
 return {url:location.href,lang:document.documentElement.lang,q:on('.drawer input[type=search],.ix-q input,#q')?.value,theme:on('#theme')?.value,
  count:on('.drawer .total,article .view-facts,.ix-count,#count')?.textContent,film:on('#now-title a')?.textContent||h&&!r.querySelector('article').hidden&&on('article .about-film')&&on('h1 a')?.textContent,
  held:[...r.querySelectorAll('.drawer .face-art,.sent h3')].map(e=>e.textContent||e.getAttribute('aria-label')),
  place:[Math.round(scrollY),top('.drawer'),top('.wall'),top('.frame')]}}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'])
        errors = []
        async def page(w=1280, h=720, lang='en'):
            c = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce')
            # the players answer with an empty page: a player that never loads leaves no trace in the history, and hides the fault
            await c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.fulfill(content_type='text/html', body='player') if r.request.resource_type == 'document' else r.abort())
            await c.add_init_script(f"if(!localStorage.getItem('atlas-ui-lang'))localStorage.setItem('atlas-ui-lang','{lang}')")
            g = await c.new_page(); g.set_default_timeout(60000); g.on('pageerror', lambda e: errors.append(str(e))); return g
        async def ready(g):
            await g.wait_for_load_state('load')
            await g.wait_for_function("()=>!document.querySelector('#atlas-home')&&document.documentElement.dataset.atlasEntry!=='globe'||document.documentElement.dataset.atlasHome==='ready'")
            await g.wait_for_timeout(450)
        async def go(g, tail): await g.goto(BASE + tail); await ready(g)
        async def press(g, sel, n=0): await g.locator(sel).nth(n).evaluate('e=>e.click()'); await g.wait_for_timeout(300); await ready(g)   # without the scroll a test's click makes first
        async def scroll(g, sel, y):
            await g.evaluate("([s,y])=>s?document.querySelector('#atlas-home').shadowRoot.querySelector(s).scrollTop=y:scrollTo(0,y)", [sel, y]); await g.wait_for_timeout(350)
        async def same(g, want, where):
            got = await g.evaluate(SEEN); near = all(abs(x - y) < 60 for x, y in zip(want['place'], got['place']))
            assert near and {**want, 'place': 0} == {**got, 'place': 0}, (where, want, got)
        async def walk(g, name, steps):
            """Each step is (what is done at the stop, how it is left)."""
            stops = []
            for prepare, leave in steps:
                if prepare: await prepare()
                stops.append(await g.evaluate(SEEN))
                if leave: await leave()
            at = last = len(stops) - 1; way = [*range(last - 1, -1, -1), *range(1, last + 1)]
            for turn, n, to in [(t, n, to) for t in range(2) for n, to in enumerate(way)]:   # on the second way back each stop is reloaded too
                await g.evaluate('d=>void setTimeout(()=>history.go(d),20)', to - at); await g.wait_for_timeout(250); await ready(g); at = to
                await same(g, stops[to], (name, turn, to))
                if turn and n < last: await g.reload(); await ready(g); await same(g, stops[to], (name, 'reload', to))
            print(name, [s['place'] for s in stops], stops[0]['count']); return stops

        fix, film = 'main a[href*="corrections.html"]', HOME + 'article a[href*="film/FILM"]'
        for size in ((1280, 720), (390, 844)):
            g = await page(*size); box = '.frame' if size[0] < 901 else '.drawer'
            await go(g, 'index.html?menu=find&q=maya')
            async def read():
                await press(g, HOME + '.drawer .results .more'); await scroll(g, box, 4000)
            on = [(None, lambda: press(g, film)), (lambda: scroll(g, '', 200), lambda: press(g, fix))] if box == '.drawer' else []
            s = await walk(g, f'search {size[0]}', [(read, lambda: press(g, HOME + '.drawer .results>a', 50)), *on, (None, None)])
            assert max(s[0]['place']) > 2500, s[0]
            await g.context.close()

        g = await page(lang='es'); await go(g, 'indexes.html?form=Documentary&watch=yes&q=water#films')
        await walk(g, 'Index', [(lambda: scroll(g, '', 1500), lambda: press(g, '.ix-row .ix-t', 20)), (None, lambda: press(g, fix)), (None, None)]); await g.context.close()

        g = await page(); await go(g, 'index.html?menu=collection&add=FILM-3536,FILM-4307')
        s = await walk(g, 'Connect', [(None, lambda: press(g, HOME + '.drawer a[href*="maker"]')), (None, None)]); assert len(s[0]['held']) == 2, s[0]
        await go(g, 'index.html?menu=collection&p=r08406b00ed0au0')
        s = await walk(g, 'programme', [(None, lambda: press(g, HOME + '.sent h3 a')), (None, None)]); assert len(s[0]['held']) == 2, s[0]
        await go(g, 'themes.html')
        await walk(g, 'themes', [(lambda: scroll(g, '', 400), lambda: press(g, 'main a[href*="themes/water"]')), (lambda: scroll(g, '', 900), lambda: press(g, '.film-link', 9)), (None, lambda: press(g, '.actions a[href*="?film"]')), (None, None)])

        # a film opened from a list on the globe is one step, however many are opened after it
        await go(g, 'index.html?theme=Water'); first = await g.evaluate(SEEN); steps = await g.evaluate('history.length')
        for n in (5, 7): await press(g, HOME + 'article .reel button', n)
        await press(g, HOME + '.about-film')
        assert await g.evaluate('history.length') == steps + 1 and 'open=film' in g.url, g.url
        await g.evaluate('history.back()'); await g.wait_for_timeout(800); await same(g, first, 'list')
        await press(g, HOME + '.about-film'); assert 'open=film' in g.url
        await g.evaluate('history.back()'); await g.wait_for_timeout(800); await same(g, first, 'details')
        await press(g, HOME + '.all-films')
        await walk(g, 'pictures', [(lambda: scroll(g, '.wall', 700), lambda: press(g, HOME + '.wall-film a[href*="film"]', 14)), (None, None)]); await g.context.close()

        # Watch: the player adds no step of its own; a film started is a step and so is a theme: Back returns to the film before, then takes the theme off
        g = await page(); await go(g, 'watch.html?q=maya#FILM-4307'); first = (await g.evaluate(SEEN))['film']; await g.select_option('#theme', 'Kinship')
        await walk(g, 'Watch', [(lambda: press(g, '#az .card .t a'), lambda: press(g, '#now-title a')), (None, None)])
        await g.evaluate('void setTimeout(()=>history.back(),20)'); await ready(g)
        seen = await g.evaluate(SEEN); assert seen['film'] != first and seen['theme'] == 'Kinship' and '#FILM-4307' not in seen['url'], seen
        for theme in ('Kinship', ''):
            await g.evaluate('history.back()'); await g.wait_for_timeout(600); seen = await g.evaluate(SEEN)
            assert seen['film'] == first and seen['theme'] == theme and seen['q'] == 'maya' and '#FILM-4307' in seen['url'], seen
        await walk(g, 'Watch to globe', [(None, lambda: press(g, '#now-map')), (None, None)])
        # a page brought back whole from the browser's cache shows what was saved and the language chosen since
        await g.evaluate('void setTimeout(()=>history.back(),20)'); await g.wait_for_timeout(300); await ready(g)
        await g.evaluate("""()=>{const s=document.querySelector('#now-scr').dataset;localStorage.setItem('atlas-screening-v1',JSON.stringify([{fid:s.fid,title:s.title}]));
          localStorage.setItem('atlas-ui-lang','fr');dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))}"""); await g.wait_for_timeout(300)
        assert await g.get_attribute('#now-scr', 'aria-pressed') == 'true' and await g.evaluate('document.documentElement.lang') == 'fr'
        await g.context.close(); await b.close()
        assert not errors, errors[:3]
        print('back and forward: passed')
asyncio.run(main())
