#!/usr/bin/env python3
"""Watch: a role is never an affiliation, Related films, the list in the address, Back and Forward through the films played, the genre menu,
   Save and Full screen, the phone's search row, card names.
   usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/watch.py"""
import asyncio, json, os
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
LABEL = 'Collaborator (Non-Indigenous)'
SHOWN = "()=>[...document.querySelectorAll('#az .card')].map(c=>c.dataset.fid)"
# the film the address names, and what the page shows of it: title, credit, topics, Save, the one frame's address
HELD = """()=>{const f=ATLAS_WATCH.films.find(f=>'#'+f.fid===location.hash),fr=document.querySelectorAll('#now iframe'),q=s=>document.querySelector(s);
 return {fid:f&&f.fid,title:q('#now-title a').textContent,named:f&&f.t,save:q('#now-scr').dataset.fid,src:fr[0].getAttribute('src')||'',frames:fr.length,embeds:f?f.links.map(l=>l.embed).filter(Boolean):[],
  topics:[...document.querySelectorAll('#now-in a[href^="themes/"]')].map(a=>a.textContent),th:f&&f.th||[],by:q('#now-by .who').textContent,maker:f&&f.makers[0].name,tab:document.title}}"""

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
        # an old address of the back row opens its film, and the word is dropped from the address
        await go(g, '?row=back&q=cree#FILM-4307')
        assert await g.evaluate("document.documentElement.dataset.row") is None and 'row=back' not in g.url and g.url.endswith('#FILM-4307') and not await g.locator('#row-on,#row-leave').count()
        print('ADDRESS', film)

        # Back and Forward: every film started is one step, in a frame of its own; at each step the words, Save and the frame are of the film the address names
        h = await b.new_context(viewport={'width': 1280, 'height': 800})
        async def player(r):   # the players answer with an empty page, so a frame's address can be read
            if r.request.url.startswith(BASE): await r.continue_()
            elif r.request.resource_type == 'document': await r.fulfill(content_type='text/html', body='<!doctype html><title>player</title>')
            else: await r.abort()
        await h.route('**/*', player)
        g2 = await h.new_page(); g2.errors = []; g2.on('pageerror', lambda e: g2.errors.append(str(e)))
        base = lambda u: u.split('?')[0].split('#')[0]
        async def held(where):
            await g2.wait_for_timeout(600); v = await g2.evaluate(HELD); inner = [f.url for f in g2.frames if f.parent_frame == g2.main_frame]
            assert v['title'] == v['named'] and v['save'] == v['fid'] and v['topics'] == v['th'] and v['maker'] in v['by'] and v['frames'] == len(inner) == 1 \
                and base(v['src']) == base(inner[0]) and base(inner[0]) in [base(e) for e in v['embeds']] and v['tab'] == tab, (where, v, inner)
            return v['fid']
        async def turn(d, want, where):
            await (g2.go_back() if d < 0 else g2.go_forward()); got = await held(where); assert got == want, (where, got, want)
        await g2.goto('about:blank'); await g2.goto(BASE + 'watch.html#FILM-4101', wait_until='load'); await g2.wait_for_selector('.shelf .card'); tab = await g2.title()
        A = await held('A, by its address')
        await g2.locator('.shelf .card .pic').nth(2).click(); B = await held('B, a card')
        await g2.locator('#queue-list a[data-play]').nth(1).click(); C = await held('C, a related film')
        await g2.click('#next'); D = await held('D, Play another')
        assert len({A, B, C, D}) == 4, (A, B, C, D)
        for want in (C, B, A): await turn(-1, want, 'Back')
        for want in (B, C, D): await turn(1, want, 'Forward')
        await turn(-1, C, 'Back')
        await g2.locator('.shelf .card .pic').nth(4).click(); E = await held('E, a new film'); assert E not in (A, B, C, D)
        await turn(1, E, 'Forward has nothing'); await turn(-1, C, 'Back from E')
        # a list opened and a film chosen from it are two steps; the first film's Back leaves Watch, and Forward returns to it
        await g2.locator('.shelf .all').first.click(); await g2.wait_for_selector('#az .card'); assert await held('See all') == C and 'view=az' in g2.url
        await g2.locator('#az .card .pic').nth(3).click(); F = await held('F, from the list')
        await turn(-1, C, 'Back to the list'); assert 'view=az' in g2.url
        await turn(-1, C, 'Back to the shelves'); assert 'view=az' not in g2.url
        await turn(1, C, 'Forward'); await turn(1, F, 'Forward')
        for want in (C, C, B, A): await turn(-1, want, 'Back')
        await g2.go_back(); assert g2.url == 'about:blank'   # one press for each film and each list: the players added no step of their own
        await g2.go_forward(wait_until='load'); await g2.wait_for_selector('#now-title a'); assert await held('Watch again') == A
        await turn(1, B, 'Forward after leaving')
        # a film that follows another by itself is a step too
        await g2.goto(BASE + 'watch.html?list=FILM-4101,FILM-4307', wait_until='load'); await g2.wait_for_selector('#now-title a'); assert await held('a list') == 'FILM-4101'
        first = [f for f in g2.frames if f.parent_frame == g2.main_frame][0]
        await first.evaluate("parent.postMessage(JSON.stringify(/vimeo/.test(location.host)?{event:'ended'}:{event:'onStateChange',info:0}),'*')")
        await g2.wait_for_function("location.hash==='#FILM-4307'"); assert await held('the film that follows') == 'FILM-4307'
        await turn(-1, 'FILM-4101', 'Back in a list'); await turn(1, 'FILM-4307', 'Forward in a list')
        assert not g2.errors, g2.errors
        print('HISTORY', A, B, C, D, E, 'Back and Forward agree at every step')

        # Save: the ribbon on the player and the word under it are one control; Play another stands above Full screen on the player's right edge
        await g2.goto(BASE + 'watch.html#FILM-4101', wait_until='load'); await g2.wait_for_selector('.shelf .card'); await g2.wait_for_timeout(400)
        acts = await g2.evaluate("()=>[...document.querySelectorAll('.now-acts .btn')].filter(b=>b.getClientRects().length).map(b=>b.textContent)")
        assert acts == ['Save', 'On the globe', 'Share', 'Full screen'], acts
        pressed = lambda: g2.evaluate("()=>[document.querySelector('#now-ribbon').getAttribute('aria-pressed'),document.querySelector('#now-ribbon').getAttribute('aria-label'),document.querySelector('#now-scr').getAttribute('aria-pressed'),document.querySelector('#now-scr').textContent]")
        assert await pressed() == ['false', 'Save', 'false', 'Save']
        await g2.click('#now-scr'); assert await pressed() == ['true', 'Saved', 'true', '✓ Saved']
        await g2.click('#now-ribbon'); assert await pressed() == ['false', 'Save', 'false', 'Save']
        place = await g2.evaluate("""()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),f=r('.frame'),n=r('#next'),u=r('#now-full'),t=r('#now-in'),s=r('#now-scr');
          return {right:[f.right,n.right,u.right],over:n.bottom<=u.top+1,line:Math.abs(n.top-t.top)<12,left:[r('#now-title').left,r('#now-by').left,t.left,s.left],label:document.querySelector('#now-in b').textContent}}""")
        assert max(place['right']) - min(place['right']) <= 1 and place['over'] and place['line'] and max(place['left']) - min(place['left']) <= 1 and place['label'] == 'Topics', place
        # Full screen: the page's own frame fills the screen, for a YouTube film and a Vimeo one; a second press comes back to the word, and the player was not loaded again
        for fid, host in (('FILM-4101', 'youtube'), ('FILM-2176', 'vimeo')):
            await g2.goto('about:blank'); await g2.goto(BASE + 'watch.html#' + fid, wait_until='load'); await g2.wait_for_selector('#now-title a'); await g2.wait_for_timeout(500)
            assert host in await g2.get_attribute('#now-frame', 'src') and await g2.evaluate("document.fullscreenEnabled")
            await g2.evaluate("document.querySelector('#now-frame').mine=1"); await g2.click('#now-full'); await g2.wait_for_function("document.fullscreenElement===document.querySelector('.frame')", polling=100)
            fills = await g2.evaluate("()=>{const a=document.querySelector('#now-frame').getBoundingClientRect(),b=document.querySelector('.frame').getBoundingClientRect();return [a.width,a.height,b.width,b.height,innerWidth,innerHeight]}")
            assert fills[0] == fills[2] == fills[4] and fills[1] == fills[3] == fills[5], fills
            await g2.evaluate("document.querySelector('#now-full').click()"); await g2.wait_for_function("!document.fullscreenElement", polling=100)
            assert await g2.evaluate("document.activeElement.id==='now-full'&&document.querySelector('#now-frame').mine===1")
        print('SAVE AND FULL SCREEN', acts)
        await h.close()

        # genres: a menu of their own beside the topics, with every genre Watch holds and its count; a topic and a genre work together, through Back and Forward
        await go(g, '#FILM-4101')
        gen = await g.evaluate("""()=>{const G=['Documentary','Fiction','Animation','Experimental','Music Video','Hybrid'],c={};
          for(const f of ATLAS_WATCH.films)for(const x of new Set((f.fx||'').split(' · ')))if(G.includes(x))c[x]=(c[x]||0)+1;
          const o=[...document.querySelectorAll('#genre option')],r=s=>document.querySelector(s).getBoundingClientRect();
          return {want:c,menu:Object.fromEntries(o.slice(1).map(x=>[x.value,+x.textContent.match(/\\((\\d+)\\)$/)[1]])),order:o.map(x=>x.value),first:o[0].textContent,
           inTopics:document.querySelectorAll('#theme optgroup[label=Genre],#theme option[value^="form:"]').length,groups:[...document.querySelectorAll('#theme optgroup')].map(x=>x.label),
           line:[r('#q').top,r('#theme').top,r('#genre').top],font:[getComputedStyle(document.querySelector('#theme')).fontSize,getComputedStyle(document.querySelector('#genre')).fontSize],label:document.querySelector('#genre').getAttribute('aria-label')}}""")
        assert gen['menu'] == gen['want'] and gen['order'] == [''] + [x for x in ('Documentary', 'Fiction', 'Animation', 'Experimental', 'Music Video', 'Hybrid') if x in gen['want']], gen
        assert gen['first'] == 'All genres' and gen['label'] == 'Genre' and not gen['inTopics'] and len(gen['groups']) == 5 and len(set(gen['line'])) == 1 and gen['font'] == ['18px', '18px'], gen
        await g.select_option('#genre', 'Music Video'); shown = await g.evaluate(SHOWN)
        forms = lambda ids: g.evaluate("ids=>ids.map(id=>ATLAS_WATCH.films.find(f=>f.fid===id)).map(f=>[(f.fx||'').split(' · ').includes('Music Video'),(f.th||[]).includes('Music and Performance')])", ids)
        assert 'genre=Music+Video' in g.url and len(shown) == gen['want']['Music Video'] and all(x[0] for x in await forms(shown)) and await g.inner_text('#count') == f'{len(shown)} films', g.url
        await g.select_option('#theme', 'Music and Performance'); both = await g.evaluate(SHOWN)
        assert 0 < len(both) < len(shown) and all(x[0] and x[1] for x in await forms(both)) and 'genre=Music+Video' in g.url and 'theme=Music+and+Performance' in g.url, g.url
        await g.go_back(); await g.wait_for_function("()=>document.querySelector('#theme').value===''"); assert await g.input_value('#genre') == 'Music Video' and await g.evaluate(SHOWN) == shown
        await g.go_back(); await g.wait_for_function("()=>document.querySelector('#genre').value===''"); assert 'genre=' not in g.url and await g.is_hidden('#az')
        await g.go_forward(); await g.go_forward(); await g.wait_for_function("()=>document.querySelector('#theme').value==='Music and Performance'")
        assert await g.input_value('#genre') == 'Music Video' and await g.evaluate(SHOWN) == both
        await g.fill('#q', 'a'); await g.check('#here'); narrowed = await g.evaluate(SHOWN)   # the search and Plays here narrow the two further
        assert narrowed and set(narrowed) <= set(both) and all(x in g.url for x in ('here=1', 'q=a', 'genre=Music+Video', 'theme=Music+and+Performance')), g.url
        for lang, all_, name in (('es', 'Todos los géneros', 'Video musical'), ('pt', 'Todos os gêneros', 'Videoclipe'), ('fr', 'Tous les genres', 'Vidéoclip')):
            await go(g, '?genre=Music+Video&lang=' + lang)
            await g.wait_for_function("([a,n])=>{const s=document.querySelector('#genre');return s.options[0].textContent===a&&s.selectedOptions[0].textContent.startsWith(n+' (')}", arg=[all_, name], timeout=15000)
        print('GENRES', gen['menu'], 'with Music and Performance', len(both))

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
