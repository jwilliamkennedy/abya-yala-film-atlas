"""The globe and the film panel: the edge, the waiting programme, the phone's first screen, the open menu, one underline, themes in four languages.
Usage: ATLAS_QA_BASE=http://127.0.0.1:8804/beta/ python3 tools/qa/globe-panel.py"""
import asyncio, os
from playwright.async_api import async_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8894/beta/')
JS = """([what,arg])=>{
 const R=document.querySelector('#atlas-home').shadowRoot,$=s=>R.querySelector(s),box=s=>{const b=$(s).getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom}};
 return {
  film:()=>$('h1').textContent,width:()=>+$('.grip').getAttribute('aria-valuenow'),state:()=>$('.play').getAttribute('aria-pressed'),
  box:()=>box(arg),press:()=>$(arg).click(),focus:()=>$(arg).focus(),speak:()=>{const s=$('.lang select');s.value=arg;s.dispatchEvent(new Event('change'))},
  focused:()=>R.activeElement?.className||'',
  parts:()=>[...R.querySelectorAll('#families .part a')].map(a=>a.textContent),
  ids:()=>[...R.querySelectorAll('#families .part a')].map(a=>new URL(a.href).searchParams.get('themes')||''),
  small:()=>{const z=+$('.frame').style.zoom,least=[];for(const e of R.querySelectorAll('article *'))if(e.getClientRects().length&&[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()))least.push(parseFloat(getComputedStyle(e).fontSize)*z);return Math.min(...least)}
 }[what]()}"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])

        async def opened(w, h, query='', touch=False, lang='en', still=False):
            c = await browser.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, reduced_motion='reduce' if still else 'no-preference')
            await c.add_init_script(f"localStorage.setItem('atlas-ui-lang','{lang}')")
            await c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
            g = await c.new_page(); g.set_default_timeout(90000)
            await g.goto(BASE + 'index.html' + query)
            await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
            await g.wait_for_timeout(400)
            return c, g, (lambda what, arg=None: g.evaluate(JS, [what, arg]))

        # 1. The edge: its arrow keys change the width, here and in Connect, and never the film.
        for query in ('', '?menu=collection'):
            c, g, ask = await opened(1280, 720, query, still=True)
            film = None if query else await ask('film')
            await ask('focus', '.grip')
            for key, width in (('ArrowLeft', 452), ('ArrowRight', 436), ('Home', 540), ('End', 340)):
                await g.keyboard.press(key); assert await ask('width') == width, (query, key, await ask('width'))
            assert film is None or await ask('film') == film
            await c.close()

        # 2. The seven wait for a press of Play (1 Jan 2027). Then they wait for the pointer and the keyboard, and go on after; Play pressed in the panel is obeyed; Pause stays.
        c, g, ask = await opened(1280, 720)
        first = await ask('film'); await g.mouse.move(400, 400); await g.wait_for_timeout(6600)
        assert await ask('film') == first and await ask('state') == 'false', 'moved unasked'
        await ask('press', '.play'); await g.mouse.move(1000, 400); await g.mouse.move(400, 400); await g.wait_for_timeout(6600)
        second = await ask('film'); assert second != first, 'did not go on after the pointer left'
        await g.mouse.move(1000, 400); await g.wait_for_timeout(300); under = await ask('film'); await g.wait_for_timeout(6600)
        assert await ask('film') == under, 'moved under the pointer'
        await g.mouse.move(400, 400)
        await g.keyboard.press('Tab'); await ask('focus', '.picture')
        assert (await ask('focused')).startswith('picture')
        held = await ask('film'); await g.wait_for_timeout(6600)
        assert await ask('film') == held, 'moved under the keyboard'
        b = await ask('box', '.play'); await g.mouse.click(b['x'] + 20, b['y'] + 12); assert await ask('state') == 'false'
        await g.mouse.move(400, 400); await g.wait_for_timeout(6600); assert await ask('film') == held, 'moved while paused'
        await g.mouse.click(b['x'] + 20, b['y'] + 12); await g.wait_for_timeout(6600); assert await ask('film') != held, 'Play was not obeyed'
        await c.close()

        # 3. The phone's first screen, and a finger on the panel.
        c, g, ask = await opened(390, 844, touch=True)
        pic, play, title = [await ask('box', s) for s in ('.picture', '.play', 'h1')]
        assert pic['y'] <= 486 and pic['bottom'] <= play['y'] + 1 and play['bottom'] <= title['y'] + 1 and title['bottom'] < 844, (pic, play, title)
        first = await ask('film'); await g.touchscreen.tap(200, title['bottom'] + 55); await g.wait_for_timeout(6600)
        assert await ask('film') == first, 'moved under a finger'
        await c.close()
        c, g, ask = await opened(360, 740, touch=True, lang='es'); assert (await ask('box', 'h1'))['bottom'] < 740; await c.close()
        c, g, ask = await opened(390, 500, '?menu=find', touch=True)
        field, hit = await ask('box', '.drawer input'), await ask('box', '.results a:nth-child(2)')
        assert field['y'] > 58 and hit['bottom'] < 500, (field, hit); await c.close()

        # 4. The open menu leaves the still uncovered, the globe stays, and closing puts the panel back.
        # 6. Nothing in the panel under 14 px, and the strip still on the page.
        c, g, ask = await opened(1024, 768, still=True)
        for w, h in ((1024, 768), (1280, 720), (1366, 768), (1440, 900)):
            await g.set_viewport_size({'width': w, 'height': h}); await g.wait_for_timeout(500)
            rest, globe = await ask('box', '.picture'), await ask('box', '.sphere')
            assert await ask('small') >= 13.95 and (await ask('box', '.pstrip'))['bottom'] <= h, (w, await ask('small'), await ask('box', '.pstrip'))
            await ask('press', '.filter'); assert (await ask('box', '.picture'))['y'] >= (await ask('box', '#families'))['bottom'] - 1, w
            assert await ask('box', '.sphere') == globe
            await ask('press', '.filter'); assert await ask('box', '.picture') == rest

        # 5. One line under the page you are on, none added under the pointer, and a ring for the keyboard.
        for page, item in (('index.html', '.bar nav a'), ('watch.html', '#atlas-rail>.rail-item'), ('about.html', '#atlas-rail>.rail-item'), ('indexes.html', '#atlas-rail>.rail-item')):
            if page != 'index.html': await g.goto(BASE + page); await g.wait_for_selector(item)
            links = g.locator(item); seen = 0
            for n in range(await links.count()):
                a = links.nth(n)
                if not await a.is_visible(): continue
                await a.hover(); await g.wait_for_timeout(60)
                line, now, shadow = await a.evaluate("a=>[[a,...a.querySelectorAll('*')].some(e=>getComputedStyle(e).textDecorationLine.includes('underline')),a.hasAttribute('aria-current'),getComputedStyle(a).boxShadow!=='none']")
                assert not line and shadow == now, (page, n, line, now, shadow); seen += 1
            assert seen > 4, (page, seen)
        await c.close()

        # 7. Themes and genres in the reader's language; the addresses keep the English names.
        c, g, ask = await opened(320, 640, touch=True, still=True)
        names, ids = await ask('parts'), await ask('ids')
        for lang in ('es', 'pt', 'fr'):
            await ask('speak', lang); await ask('press', '.filter')
            words = await ask('parts'); assert await ask('ids') == ids
            same = {a for a, b in zip(names, words) if a == b}
            assert same <= {'MMIWG2S', 'LGBTQIA2S', 'Animation', 'Fiction', 'Experimental', 'Performance', 'Drama', 'Romance', 'Thriller', 'Western', 'Crime', 'Horror'}, (lang, same)
            assert await g.evaluate('document.documentElement.scrollWidth') <= 320
        await c.close()
        await browser.close()
        print('globe and film panel: pass')

asyncio.run(main())
