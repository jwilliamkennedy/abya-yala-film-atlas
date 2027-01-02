"""The home by keyboard: the order of Tab, names and roles, where the focus goes when a view opens or closes, what is said, and targets of 24 px.
Usage: ATLAS_QA_BASE=http://127.0.0.1:8825/beta/ python3 tools/qa/home-keyboard.py"""
import asyncio, os
from playwright.async_api import async_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8825/beta/')
JS = """([what,arg])=>{
 const R=document.querySelector('#atlas-home').shadowRoot,$=s=>R.querySelector(s),on=R.activeElement;
 return {
  focus:()=>$(arg).focus(),at:()=>!!on&&on.matches(arg),
  here:()=>{window.__on=on;if(!on)return null;const c=getComputedStyle(on),b=on.getBoundingClientRect();
   return {key:on.id||on.classList[0]||on.localName,ring:on.matches('.map')?getComputedStyle($('.lens')).borderTopStyle!=='none':c.outlineStyle!=='none'||c.boxShadow!=='none',
    seen:b.right>0&&b.left<innerWidth&&b.bottom>0&&b.top<innerHeight}},
  count:()=>R.querySelectorAll(arg).length,open:()=>!$(arg).hidden,film:()=>$('h1').textContent,
  // the middle of each target, and eleven pixels from it on every side, all belong to it
  small:()=>arg.filter(s=>{const e=$(s);e.scrollIntoView({block:'nearest'});const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
   return [[0,0],[-11,0],[11,0],[0,-11],[0,11]].some(([u,v])=>!e.contains(R.elementFromPoint(x+u,y+v)))}),
  listen:()=>{window.__said=[];new MutationObserver(()=>{const t=$('.heard').textContent;if(t)__said.push(t)}).observe($('.heard'),{childList:true,characterData:true,subtree:true})},
  said:()=>__said.splice(0)
 }[what]()}"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])

        async def opened(query='', still=True, w=1440, h=900):
            c = await browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce' if still else 'no-preference')
            await c.add_init_script("localStorage.setItem('atlas-ui-lang','en')")
            await c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
            g = await c.new_page(); g.set_default_timeout(90000)
            await g.goto(BASE + 'index.html' + query)
            await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
            await g.wait_for_timeout(400); await g.keyboard.press('Shift')
            return c, g, (lambda what, arg=None: g.evaluate(JS, [what, arg]))

        async def keys(g, *names):
            for k in names: await g.keyboard.press(k); await g.wait_for_timeout(350)

        # 1. Tab: as the page is seen, each stop named and ringed, the globe and a long strip one stop each, and out at the end.
        for query, most in (('', 48), ('?themes=%5B%22Water%22%5D', 48)):
            c, g, ask = await opened(query); cdp = await c.new_cdp_session(g); order = []
            while True:
                await g.keyboard.press('Tab'); here = await ask('here')
                if not here: break
                found = (await cdp.send('Runtime.evaluate', {'expression': '__on'}))['result']['objectId']
                node = (await cdp.send('Accessibility.getPartialAXTree', {'objectId': found, 'fetchRelatives': False}))['nodes'][0]
                assert node['name']['value'].strip() and node['role']['value'] not in ('generic', 'none'), (here, node)
                assert here['ring'] and here['seen'], here
                order.append(here['key']); assert len(order) <= most, order
            way = [order.index(k) for k in ('wordmark', 'menu', 'filter', 'map', 'reset', 'help', 'grip', 'picture')]
            assert way == sorted(way), order
            await c.close()

        # 2. The focus is never lost: it goes back where a view was opened from, or to the new view's heading.
        c, g, ask = await opened()
        async def on(where): assert await ask('at', where), (where, await ask('here'), g.url)
        await ask('listen')
        await ask('focus', '.filter'); await keys(g, 'Enter', 'Tab', 'Tab'); assert await ask('open', '#families')
        await keys(g, 'Enter'); await on('.filter'); assert 'themes=' in g.url; said = await ask('said'); assert len(said) == 1 and 'film' in said[0], said
        await keys(g, 'Enter', 'Escape'); await on('.filter'); await keys(g, 'Escape'); await on('.filter'); assert 'themes=' not in g.url
        await keys(g, 'Enter'); await ask('focus', '.reset'); assert not await ask('open', '#families'), 'left open behind the keyboard'
        await ask('focus', '.bar .menu'); await keys(g, 'Enter'); assert await ask('open', '#pages')
        await ask('focus', '.picture'); assert not await ask('open', '#pages')
        await ask('focus', '.bar .search'); await keys(g, 'Enter'); await on('.drawer input'); await g.keyboard.type('zapotec'); await g.wait_for_timeout(400)
        await keys(g, 'ArrowDown', 'Enter'); await on('.view-name a'); await keys(g, 'Escape'); await on('.drawer input'); await keys(g, 'Escape'); await on('.bar .search')
        for control, back in (('.expand', '.expand'), ('.picture', '.picture'), ('h1 a', 'h1 a')):
            await ask('focus', control); await keys(g, 'Enter'); await on(control); await keys(g, 'Escape'); await on(back)
        await ask('focus', '.themes a'); await keys(g, 'Enter'); assert await ask('here'); await c.close()
        c, g, ask = await opened('?themes=%5B%22Water%22%5D')
        await ask('focus', '.about-film'); await keys(g, 'Enter'); await on('.about-film'); await keys(g, 'Escape'); await on('.about-film')
        await ask('focus', '.wall-open'); await keys(g, 'Enter'); await on('.wall'); await keys(g, 'Escape'); await on('.wall-open')
        await ask('focus', '.reader-play'); await keys(g, 'Enter'); await on('.play'); await keys(g, 'Escape'); await on('.reader-play')
        await ask('focus', '.return'); await keys(g, 'Enter'); assert await ask('here'); await c.close()
        c, g, ask = await opened('?themes=%5B%22Water%22%5D&form=Documentary'); await ask('focus', '.view-facts button'); await keys(g, 'Enter'); assert await ask('here')
        # The strip's arrow keys take the keyboard to the film they open.
        await ask('focus', '.reel [aria-pressed=true]'); film = await ask('film'); await keys(g, 'ArrowRight'); assert await ask('at', '.reel [aria-pressed=true]') and await ask('film') != film
        for _ in range(70): await g.keyboard.press('ArrowRight')   # past the sixty the strip holds
        assert await ask('at', '.reel [aria-pressed=true]')
        await c.close()

        # 3. The globe without a pointer: one stop, its arrow keys reach a name, Enter opens it, Escape comes back to it, Tab goes on.
        c, g, ask = await opened(); await ask('focus', '.map'); await keys(g, 'ArrowUp'); await on('.labels [data-land]')
        await keys(g, 'Enter'); await on('.labels [data-land]'); assert 'land=' in g.url
        await keys(g, 'Escape'); await on('.labels [data-land]'); await keys(g, 'Tab'); await on('.reset')
        # 4. Targets of 24 px.
        assert not (small := await ask('small', ['.bar .search', '.mast-moon', '.bar .menu', '.filter', '.count', '.maker a', '.watch', '.source a', '.prev', '.next'])), small
        await c.close()

        # 5. With motion, the seven turn in silence, and Play keeps one name; a film asked for is said once.
        c, g, ask = await opened(still=False); await ask('listen'); film = await ask('film'); await g.wait_for_timeout(7000)
        assert await ask('film') == film, 'the seven wait for Play'
        await ask('focus', '.play'); await keys(g, 'Enter'); await ask('focus', '.map'); await ask('said'); await g.wait_for_timeout(7000)
        assert await ask('film') != film and await ask('said') == []
        await ask('focus', '.next'); await keys(g, 'Enter'); said = await ask('said'); assert len(said) == 1 and await ask('film') in said[0], said
        await browser.close()
    print('HOME_KEYBOARD')


asyncio.run(main())
