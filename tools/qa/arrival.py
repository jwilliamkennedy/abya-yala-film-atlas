#!/usr/bin/env python3
"""When the data does not arrive (1 Jan 2027, assets/arrival.js). A file that fails once is asked for again and nothing is said. One that
stays away, or hangs, is said plainly, in the reader's language, with Try again and the pages that still work; once it is there, Try again
brings the page back at the same address. What is saved in the browser is the same to the letter throughout.
usage, from the repository, with the built beta served: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/arrival.py [folder for pictures]"""
import asyncio, json, os, re, sys, time
from playwright.async_api import async_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
READY = "document.documentElement.dataset.atlasHome==='ready'"
NOTE = "(document.querySelector('#atlas-missed')||document.querySelector('#atlas-early')?.shadowRoot.querySelector('#atlas-missed'))"
film = {'id': 'film:DIR-0059:FILM-0247', 'type': 'film', 'record': 'DIR-0059', 'film': 'FILM-0247', 'title': 'Kanehsatake: 270 Years of Resistance'}
kept = {'id': 'kept', 'name': 'Week 2', 'note': 'mine', 'items': [film], 'threads': [], 'links': []}
SAVED = {'atlas-collections-v1': json.dumps({'version': 2, 'active': 'kept', 'collections': [kept]}),
         'atlas-connect-draft-v1': json.dumps({'version': 1, 'active': 'kept', 'collections': [kept]}),
         'atlas-screening-v1': json.dumps([{'fid': 'FILM-0247', 'rid': 'DIR-0059', 'title': 'Kanehsatake', 'note': 'Week 2'}])}

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        async def visit(path, name, fate, size=(1280, 720), **local):
            """fate(n) for the nth request of the file: False fails it, a number holds it that many seconds, True lets it through."""
            c = await browser.new_context(viewport={'width': size[0], 'height': size[1]}, reduced_motion='reduce')
            asked = []
            async def route(r):
                u = r.request.url
                if not u.startswith(BASE.split('/beta')[0]): return await r.abort()
                if re.search(f'/{re.escape(name)}(\\?|$)', u):
                    asked.append(time.time()); do = fate(len(asked))
                    if do is False: return await r.abort()
                    if do is not True: await asyncio.sleep(do)
                try: await r.continue_()
                except Exception: pass
            await c.route('**/*', route)
            await c.add_init_script('for(const [k,v] of Object.entries(%s))if(localStorage.getItem(k)===null)localStorage.setItem(k,v)' % json.dumps({**SAVED, **{k.replace('_', '-'): v for k, v in local.items()}}))
            pg = await c.new_page(); pg.asked = asked; pg.start = time.time()
            await pg.goto(BASE + path, wait_until='commit'); return pg
        async def note(pg, want, shot=''):
            await pg.wait_for_function(f'!!{NOTE}', timeout=40000); pg.after = time.time() - pg.start
            got = await pg.evaluate(f"(n=>[n.querySelector('p').textContent,...[...n.querySelectorAll('button,a')].filter(x=>x.getClientRects().length).map(x=>x.textContent)])({NOTE})")
            assert got == want, got
            if SHOTS and shot: await pg.wait_for_timeout(700); await pg.screenshot(path=f'{SHOTS}/{shot}.png')
        async def same(pg, path):
            now = await pg.evaluate('k=>k.map(x=>localStorage.getItem(x))', list(SAVED))
            assert now == list(SAVED.values()), 'saved work changed: ' + str([k for k, a, b in zip(SAVED, now, SAVED.values()) if a != b])
            assert pg.url.replace('index.html', '') == (BASE + path).replace('index.html', ''), pg.url
        EN = ['The atlas’s data has not arrived.', 'Try again', 'Films', 'Watch']

        # 1. Away for good, then there again. The plain address, a film's, a programme's.
        for path, size, lang, want in [
                ('index.html', (1280, 720), 'en', EN), ('index.html', (390, 844), 'en', EN), ('index.html', (1440, 900), 'fr', ['Les données de l’atlas n’ont pas pu être chargées.', 'Réessayer', 'Films', 'Regarder']),
                ('index.html?film=FILM-0247', (1280, 720), 'es', ['Los datos del atlas no han llegado.', 'Intentar de nuevo', 'Películas', 'Ver']),
                ('index.html?menu=collection&p=r08406b00ed0au0', (390, 844), 'pt', ['Os dados do atlas não chegaram.', 'Tentar de novo', 'Filmes', 'Assistir'])]:
            there = [False]
            pg = await visit(path, 'atlas-data.js', lambda n: there[0], size, atlas_ui_lang=lang)
            await note(pg, want, f'home-{lang}-{size[0]}'); await same(pg, path); assert len(pg.asked) == 2, len(pg.asked)
            print('home', path, size, lang, f'said after {pg.after:.1f} s')
            button = pg.get_by_role('button', name=want[1]); await button.click()
            await pg.wait_for_function(f"!{NOTE}.querySelector('button').disabled&&performance.now()>0", timeout=20000)   # still away: the words stay
            there[0] = True; await button.click()
            await pg.wait_for_function(READY, timeout=60000); await pg.wait_for_function(f'!{NOTE}', timeout=5000); await same(pg, path)
            await pg.context.close()

        # 2. It fails once: asked for again, and nothing is said.
        for name in ('atlas-data.js', 'd3.min.js'):
            pg = await visit('index.html?film=FILM-0247', name, lambda n: n > 1); await pg.wait_for_function(READY, timeout=60000)
            assert await pg.evaluate(f'!{NOTE}'); await same(pg, 'index.html?film=FILM-0247'); await pg.context.close(); print('once:', name, 'recovered by itself')

        # 3. It hangs: said after fifteen seconds, taken back when it comes.
        pg = await visit('index.html', 'atlas-data.js', lambda n: 20); await note(pg, EN)
        assert pg.after > 14, pg.after; await pg.wait_for_function(READY, timeout=60000); await pg.wait_for_function(f'!{NOTE}', timeout=5000)
        assert len(pg.asked) == 1 and await pg.evaluate("document.documentElement.dataset.missed===undefined"); await same(pg, 'index.html'); await pg.context.close()
        print(f'hangs 20 s: said after {pg.after:.1f} s, then gone')

        # 4. What the page can do without: it opens and says nothing; what comes after the first view is asked for once more.
        for name, has in (('ids-data.js', ''), ('atlas-detail.js', 'ATLAS_DETAIL'), ('watch-data.js', 'ATLAS_WATCH')):
            pg = await visit('index.html', name, lambda n: n > 1); await pg.wait_for_function(READY, timeout=60000)
            if has: await pg.wait_for_function(f'!!window.{has}', timeout=30000)
            assert await pg.evaluate(f'!{NOTE}'); await pg.context.close(); print('without', name, 'the globe opens' + (', and it comes the second time' if has else ''))

        # 5. Index and Watch, and their own data.
        for path, name, here in (('indexes.html?view=images#films', 'index-data.js', 'Films'), ('watch.html?theme=Kinship#FILM-0472', 'watch-data.js', 'Watch')):
            there = [False]; pg = await visit(path, name, lambda n: there[0], (1280, 720) if here == 'Films' else (390, 844))
            await note(pg, [w for w in EN if w != here], here.lower()); await same(pg, path)
            assert await pg.evaluate("[...document.querySelector('#atlas-missed').parentElement.children].every((e,i,a)=>i<=a.findIndex(x=>x.id==='atlas-missed')||!e.getClientRects().length)")
            await pg.evaluate("AtlasI18n.set('es')"); await pg.wait_for_function(f"{NOTE}.textContent.includes('no han llegado')", timeout=3000); await pg.evaluate("AtlasI18n.set('en')")
            there[0] = True; await pg.get_by_role('button', name=re.compile('Try again|Intentar')).click()
            await pg.wait_for_function({'Films': "document.querySelector('.ix-body')?.children.length", 'Watch': "document.querySelector(':is(#browse,#az)>section')"}[here], timeout=30000)
            await pg.wait_for_function(f'!{NOTE}', timeout=5000); await same(pg, path); await pg.context.close(); print(here, f'said after {pg.after:.1f} s, back at its address')
        await browser.close()
    print('arrival: all passed')
asyncio.run(main())
