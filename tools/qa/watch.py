#!/usr/bin/env python3
"""Watch: a role is never an affiliation, Related films, the list in the address, the phone's search row, card names.
   usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/watch.py"""
import asyncio, json, os
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
LABEL = 'Collaborator (Non-Indigenous)'
SHOWN = "()=>[...document.querySelectorAll('#az .card')].map(c=>c.dataset.fid)"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-proxy-server'])
        async def page(w, h, **kw):
            c = await b.new_context(viewport={'width': w, 'height': h}, **kw)
            await c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
            g = await c.new_page()
            g.errors = []; g.on('pageerror', lambda e: g.errors.append(str(e)))
            return g
        async def go(g, tail):
            await g.goto('about:blank'); await g.goto(BASE + 'watch.html' + tail, wait_until='load', timeout=90000)
            await g.wait_for_selector('#now-title a', timeout=30000)
        g = await page(1440, 900)

        # a role stands in its own field, and is shown outside the parentheses an affiliation stands in
        await go(g, '#FILM-4101')
        makers = await g.evaluate("()=>ATLAS_WATCH.films.flatMap(f=>f.makers.map(m=>({...m,fid:f.fid})))")
        assert not [m for m in makers if 'collaborator' in m['people'].lower()]
        roles = [m for m in makers if m.get('role')]
        assert roles and all(m['role'] == LABEL and not m['people'] for m in roles), roles
        by = await g.inner_text('#now-by')
        assert LABEL in by and '(' + LABEL not in by and '(Nahua)' in by, by
        # two collaborators share nothing by being collaborators: no such film comes first for a film of another's
        ids = {m['fid']: {x['id'] for x in makers if x['fid'] == m['fid']} for m in roles}
        for fid in ids:
            await go(g, '#' + fid)
            near = await g.evaluate("()=>[...document.querySelectorAll('#queue-list a[data-play]')].slice(0,5).map(a=>a.dataset.play)")
            assert len(near) == 5 and not [n for n in near if n in ids and not ids[n] & ids[fid]], (fid, near)
        # beside the player the whole credit stands, the co-director's affiliation with it
        await g.set_viewport_size({'width': 1280, 'height': 720}); await go(g, '#FILM-1605')
        near = g.locator('#queue-list li', has=g.locator('a[data-play="FILM-4101"]'))
        fits = await near.evaluate("l=>{const b=l.querySelector('.by'),r=document.createRange();r.selectNodeContents(b);return r.getBoundingClientRect().bottom<=b.getBoundingClientRect().bottom+6&&l.querySelector('.q-text').offsetHeight<=l.clientHeight+12}")
        assert fits and '(Nahua)' in await near.inner_text()
        # at the narrowest width that has the list, every credit in it is whole and every row shown is inside it
        await g.set_viewport_size({'width': 1000, 'height': 800})
        for fid in ('FILM-1605', 'FILM-1679', 'FILM-0317', 'FILM-0496'):
            await go(g, '#' + fid); await g.wait_for_timeout(200)
            rows = await g.evaluate("""()=>{const ol=document.querySelector('#queue-list'),end=ol.getBoundingClientRect().bottom+1;return [...ol.children].filter(l=>!l.hidden).map(l=>{
              const b=l.querySelector('.by');return b.scrollHeight<=b.clientHeight+3&&l.querySelector('.q-text').offsetHeight<=l.offsetHeight&&l.getBoundingClientRect().bottom<=end})}""")
            assert len(rows) > 1 and all(rows), (fid, rows)
        await g.set_viewport_size({'width': 1440, 'height': 900})
        print('ROLES', {m['fid'] for m in roles})

        # typing is kept in the address without a step per letter; reload and Back bring the list again
        await go(g, '#FILM-4101')
        steps = await g.evaluate('history.length')
        await g.locator('#q').press_sequentially('collaborator', delay=10)
        assert 'q=collaborator' in g.url and await g.evaluate('history.length') == steps, g.url
        assert set(await g.evaluate(SHOWN)) == set(ids)
        await g.fill('#q', 'maya'); await g.check('#here')
        await g.select_option('#theme', 'Kinship')
        want = await g.evaluate(SHOWN)
        assert want and all(x in g.url for x in ('q=maya', 'here=1', 'theme=Kinship')), g.url
        await g.reload(wait_until='load'); await g.wait_for_selector('#now-title a')
        assert await g.evaluate(SHOWN) == want and await g.input_value('#q') == 'maya' and await g.is_checked('#here')
        # the theme was one step: Back takes it off and keeps the search; Forward puts it back
        await g.go_back(); await g.wait_for_function("()=>document.querySelector('#theme').value===''")
        assert await g.input_value('#q') == 'maya' and await g.is_checked('#here') and len(await g.evaluate(SHOWN)) > len(want)
        await g.go_forward(); await g.wait_for_function("()=>document.querySelector('#theme').value==='Kinship'")
        assert await g.evaluate(SHOWN) == want
        # opening a film's own page and coming back; another film in the player keeps the list
        await g.locator('#az .card .t a').first.click()
        assert 'q=maya' in g.url and g.url.endswith('#' + want[0]), g.url
        film = g.url
        await g.goto(BASE + 'film/' + want[0] + '.html', wait_until='load'); await g.go_back(wait_until='load')
        await g.wait_for_selector('#now-title a')
        assert g.url == film and await g.evaluate(SHOWN) == want
        # Share copies the one film, without the list
        await g.evaluate("()=>{window.copied='';Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{copied=t;return Promise.resolve();}},configurable:true});}")
        await g.click('#now-share')
        assert await g.evaluate('copied') == BASE + 'watch.html#' + want[0]
        for tail, n in (('?c=CAN', 0), ('?len=S&q=cree', 0), ('?brief=10', 0), ('?view=az', 1000)):
            await go(g, tail); assert len(await g.evaluate(SHOWN)) > n and tail.split('&')[0][1:] in g.url, (tail, g.url)
        await go(g, '?list=FILM-4101,FILM-4307&q=cree')
        assert await g.locator('#queue-list li').count() == 2 and 'list=' in g.url and 'q=cree' in g.url
        await go(g, '?row=back&q=cree#FILM-4307')
        assert await g.evaluate("document.documentElement.dataset.row") == 'back' and 'row=back' in g.url
        print('ADDRESS', film)

        # what a card's buttons show is in their names, in each language
        for lang in ('en', 'es', 'pt', 'fr'):
            await go(g, '?view=az&q=nahua&lang=' + lang); await g.wait_for_timeout(300)
            names = await g.evaluate("""()=>[...document.querySelectorAll('#az .card .pic,#az .card .save')].map(b=>({label:b.getAttribute('aria-label'),
              title:b.closest('.card').querySelector('.t a').textContent,text:[...b.children].filter(x=>!x.ariaHidden).map(x=>x.textContent).join(' ')}))""")
            assert names and all(not n['label'] and n['title'] in n['text'] for n in names), names[:3]
        assert not g.errors, g.errors
        print('CARD_NAMES', len(names))

        # five films of our own: a shared affiliation outweighs shared themes; a shared role weighs nothing
        def film(fid, people='', role='', th=()):
            return {'fid': fid, 't': fid, 'makers': [{'id': 'DIR-' + fid, 'name': 'Maker ' + fid, 'people': people, 'role': role}], 'th': list(th), 'links': [{'label': 'Free', 'url': 'https://vimeo.com/1', 'embed': 'https://player.vimeo.com/video/1'}]}
        few = [film('FILM-1', 'Nahua', th=['Water']), film('FILM-2', 'Nahua'), film('FILM-3', role=LABEL, th=['Youth']), film('FILM-4', role=LABEL), film('FILM-5', 'Cree', th=['Water', 'Youth'])]
        f5 = await page(1440, 900)
        await f5.context.route('**/watch-data.js*', lambda r: r.fulfill(content_type='text/javascript', body='window.ATLAS_WATCH=' + json.dumps({'films': few})))
        for fid, first in (('FILM-1', 'FILM-2'), ('FILM-3', 'FILM-5')):
            await go(f5, '#' + fid)
            assert await f5.locator('#queue-list a[data-play]').first.get_attribute('data-play') == first, fid
        assert not f5.errors, f5.errors
        print('AFFILIATION')

        # on a phone the player and the row under it stand in the first screen
        m = await page(390, 844, has_touch=True, is_mobile=True)
        for fid in ('FILM-4307', 'FILM-4101', 'FILM-1969'):
            await go(m, '#' + fid)
            box = {s: await m.locator(s).bounding_box() for s in ('.frame', '#v-browse', '#q')}
            assert box['.frame']['y'] < box['#q']['y'] and box['#q']['y'] + box['#q']['height'] <= 844 and box['#q']['width'] > 200, box
            assert abs(box['#q']['y'] - box['#v-browse']['y']) < 12, box
        assert await m.evaluate('document.documentElement.scrollWidth') == 390 and not m.errors, m.errors
        print('PHONE', box['#q'])
        await b.close()
asyncio.run(main())
