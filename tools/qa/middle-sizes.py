"""Windows between a phone and a desktop: the still on the first screen, the film kept across the switch, a long title, search, Connect as it was.
Usage: ATLAS_QA_BASE=http://127.0.0.1:8821/beta/ python3 tools/qa/middle-sizes.py"""
import asyncio, os
from playwright.async_api import async_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8894/beta/')
SHOTS = os.environ.get('ATLAS_QA_SHOTS')
JS = """()=>{const R=document.querySelector('#atlas-home').shadowRoot,box=q=>{const e=R.querySelector(q),b=e?.getBoundingClientRect();return b?.height?{x:b.x,y:b.y,right:b.right,bottom:b.bottom}:null},h=R.querySelector('h1');
 return {still:box('.picture'),title:box('h1'),map:box('.map'),field:box('.drawer input'),menu:box('#families'),film:h.textContent,cut:h.scrollWidth>h.clientWidth+1,
  over:document.documentElement.scrollWidth>innerWidth,line:parseFloat(getComputedStyle(h).lineHeight)}}"""
PRESS = "q=>document.querySelector('#atlas-home').shadowRoot.querySelector(q).click()"
# The top of the still may not stand lower than this, and this much of it must be seen.
SIZES = {(901, 700): (100, 1), (900, 700): (100, 1), (844, 390): (100, 1), (667, 375): (100, 1), (1024, 600): (100, 1),
         (768, 1024): (560, 1), (820, 1180): (600, 1), (390, 844): (480, 1), (601, 700): (420, .9)}


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        c = await browser.new_context(viewport={'width': 901, 'height': 700}, reduced_motion='reduce')
        await c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
        g = await c.new_page(); g.set_default_timeout(90000)

        async def go(query=''):
            await g.goto(BASE + 'index.html' + query)
            await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
            await g.wait_for_timeout(500)

        async def at(w, h, name=None):
            await g.set_viewport_size({'width': w, 'height': h}); await g.wait_for_timeout(700)
            if SHOTS and name: await g.screenshot(path=f'{SHOTS}/{name}-{w}x{h}.png')
            return await g.evaluate(JS)

        # 1. The third film stays, in view, through every size.
        await go(); first = (await g.evaluate(JS))['film']
        for _ in range(2): await g.evaluate(PRESS, '.pstrip button[aria-pressed=true]+button'); await g.wait_for_timeout(500)
        film = (await g.evaluate(JS))['film']; assert film != first
        for (w, h), (top, part) in SIZES.items():
            v = await at(w, h); s = v['still']
            assert v['film'] == film, (w, h, v['film'])
            seen = (min(h, s['bottom']) - s['y']) / (s['bottom'] - s['y'])
            print(w, h, 'still', round(s['y']), 'to', round(s['bottom']), 'seen', round(seen, 2), 'title', round(v['title']['y']))
            assert s['y'] <= top and seen >= part and not v['over'], (w, h, v)

        # 2. The open menu beside a film leaves the still uncovered.
        await at(900, 700); await g.evaluate(PRESS, '.filter'); v = await at(900, 700, 'menu')
        assert v['menu']['right'] <= v['still']['x'], v
        v = await at(844, 390, 'menu'); assert v['menu']['right'] <= v['still']['x'] and v['menu']['bottom'] <= 390, v

        # 3. The longest titles are whole, never cut at the side, beside the globe and under it.
        for film in ('FILM-3392', 'FILM-3886'):
            await go('?film=' + film)
            for w, h in ((900, 700), (844, 390), (768, 1024)):
                v = await at(w, h, film); t = v['title']
                print(film, w, h, 'title', round(t['y']), 'lines', round((t['bottom'] - t['y']) / v['line']))
                assert not v['cut'] and not v['over'] and t['right'] <= w and t['y'] < h, (film, w, h, v)

        # 4. A theme and the search stand beside the globe; Connect keeps its own large globe.
        theme = await g.evaluate("new URL(document.querySelector('#atlas-home').shadowRoot.querySelector('#families .part a').href).search")
        await go(theme)
        for w, h in ((900, 700), (844, 390)): v = await at(w, h, 'theme'); assert v['film'] and not v['over'], v
        await go('?menu=find'); v = await at(844, 390, 'search'); assert v['field']['x'] >= 422 and 58 < v['field']['y'] < v['field']['bottom'] < 200, v
        await go('?menu=collection')
        for w, h, tall in ((900, 700, 560), (768, 1024, 560), (844, 390, 211)):
            v = await at(w, h, 'connect'); assert abs(v['map']['bottom'] - v['map']['y'] - tall) < 2 and v['map']['right'] == w, (w, h, v)
        await c.close(); await browser.close()

asyncio.run(main())
