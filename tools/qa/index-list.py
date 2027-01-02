"""The Films list (1 Jan 2027): it goes on loading as the reader scrolls, with no button and no jump, and its foot is reached at the end;
the row of menus, even at every width; where the first film starts; a card among the pictures; the sizes; counts as French writes them.
usage: ATLAS_QA_BASE=http://127.0.0.1:8862/beta/ python3 tools/qa/index-list.py [folder for screenshots]"""
import asyncio, os, sys
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
ROWS = ".ix-list>.ix-row,.ix-card"
SEE = """()=>({rows:document.querySelectorAll('.ix-list>.ix-row,.ix-card').length,button:!!document.querySelector('.ix-more button,.ix-body button:not([data-sort])'),
  count:document.querySelector('.ix-count').firstChild.nodeValue,total:ATLAS_INDEX.films.length,makers:ATLAS_INDEX.makers.length,
  foot:Math.round(document.querySelector('footer.page-foot').getBoundingClientRect().bottom-innerHeight)})"""
MENUS = """()=>{const b=e=>e.getBoundingClientRect(),r=v=>Math.round(v),s=[...document.querySelectorAll('.ix-select')].map(b),q=b(document.querySelector('.ix-q')),c=document.querySelector('.ix-clear');
 return {tops:s.map(x=>r(x.top)),widths:s.map(x=>r(x.width)),left:r(s[0].left),ends:s.map(x=>r(x.right)),q:[r(q.left),r(q.right)],edge:r(b(document.querySelector('.ix-top')).right),
  row:r(b(document.querySelector('.ix-list>.ix-row')).top),clear:c.hidden?null:[r(b(c).right),r(b(c).top+b(c).height/2),r(q.top+q.height/2)],over:document.documentElement.scrollWidth-innerWidth,
  first:[...document.querySelectorAll('.ix-select select')].map(e=>e.options[0].textContent),
  boxed:[...document.querySelectorAll('.ix-select,.ix-select select')].some(e=>{const s=getComputedStyle(e);return parseFloat(s.borderTopWidth)||parseFloat(s.borderLeftWidth)||s.backgroundColor!=='rgba(0, 0, 0, 0)'}),
  cut:[...document.querySelectorAll('.ix-select select')].filter(e=>{const c=document.createElement('canvas').getContext('2d'),s=getComputedStyle(e);c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
   return c.measureText(e.selectedOptions[0].textContent).width>e.clientWidth-parseFloat(s.paddingRight)}).map(e=>e.selectedOptions[0].textContent)}}"""
SIZES = """()=>{const px=s=>{const e=[...document.querySelectorAll(s)].find(e=>e.offsetParent);return e?parseFloat(getComputedStyle(e).fontSize):null};
 return {title:px('.ix-row .ix-t'),maker:px('.ix-row .ix-m a'),year:px('.ix-row .ix-n'),count:px('.ix-count'),head:px('.ix-head button'),views:px('.ix-views button'),az:px('.ix-az button'),menu:px('.ix-select select'),q:px('.ix-q input'),toggle:px('.ix-filtertoggle')}}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        errors = []
        async def page(path, w=1280, h=720):
            g = await b.new_page(viewport={'width': w, 'height': h}); g.set_default_timeout(60000)
            g.on('pageerror', lambda e: errors.append(f'{path}: {e}')); await g.goto(BASE + path); await g.wait_for_selector(ROWS); return g
        async def down(g):   # to the end of what is there, as a reader's wheel goes
            await g.evaluate('scrollTo(0,document.documentElement.scrollHeight)'); await g.mouse.wheel(0, 3000); await g.wait_for_timeout(450)
        fmt = lambda n: f'{n:,}'

        # 1. The list goes on as one scrolls: no button; the rows in view stay where they are when more arrive; every film once
        g = await page('indexes.html'); v = await g.evaluate(SEE); total = v['total']; assert 0 < v['rows'] < total and not v['button'], v
        seen = [v['rows']]
        for _ in range(4):
            await down(g); y = await g.evaluate("[scrollY,document.querySelector('.ix-row[data-i=\"40\"]').getBoundingClientRect().top]"); await g.wait_for_timeout(300)
            z = await g.evaluate("[scrollY,document.querySelector('.ix-row[data-i=\"40\"]').getBoundingClientRect().top]"); assert y == z, ('the list moved by itself', y, z)
            seen.append((await g.evaluate(SEE))['rows'])
        assert seen == sorted(set(seen)) and seen[-1] >= seen[0] + 400, seen
        groups = await g.evaluate("[...document.querySelectorAll('[data-key=theme] optgroup')].map(o=>o.label)"); assert groups == ['Land', 'Sovereignty', 'Knowledge', 'Relationality', 'Expressiveness'], groups
        ids = await g.evaluate("[...document.querySelectorAll('.ix-list>.ix-row .ix-t')].map(a=>a.getAttribute('href'))"); assert len(set(ids)) == len(ids) == seen[-1]
        assert not (await g.evaluate(SEE))['button']
        # 2. Filters still narrow the list; the choice made is named alone; at the end of a list every film is there and the foot of the page is reached
        await g.goto(BASE + 'indexes.html'); await g.wait_for_selector(ROWS); await g.select_option('[data-key=form]', 'Documentary'); await g.wait_for_timeout(300); v = await g.evaluate(SEE)
        n = int(v['count'].split()[0].replace(',', '')); assert 100 < n < total, v
        assert await g.evaluate("document.querySelector('[data-key=form]').selectedOptions[0].textContent") == 'Documentary'
        await g.select_option('[data-key=theme]', 'Water'); await g.wait_for_timeout(300); v = await g.evaluate(SEE); w = int(v['count'].split()[0]); assert 60 < w < n and v['rows'] < w, v
        for _ in range(4): await down(g)
        v = await g.evaluate(SEE); assert v['rows'] == w and v['foot'] <= 0 and not v['button'], v
        await g.click('.ix-clear'); await g.wait_for_timeout(300); v = await g.evaluate(SEE); assert v['count'] == f'{fmt(total)} films' and v['rows'] < total, v
        print('scroll', seen, '/ filters', n, w, '/ foot reached')

        # 3. Filmmakers and the pictures go on the same way; a card is a still, the title, year · minutes, the filmmaker
        await g.goto(BASE + 'indexes.html#filmmakers'); await g.wait_for_selector('.ix-row.maker'); a = (await g.evaluate(SEE))['rows']; await down(g); await down(g); assert (await g.evaluate(SEE))['rows'] > a
        await g.goto(BASE + 'indexes.html?view=images'); await g.wait_for_selector('.ix-card'); a = (await g.evaluate(SEE))['rows']; await down(g); await down(g); v = await g.evaluate(SEE); assert v['rows'] > a and not v['button'], v
        cards = await g.evaluate("""()=>[...document.querySelectorAll('.ix-card')].map(c=>[[...c.children].map(e=>e.matches('.ix-thumb')?'still':e.matches('.ix-t')?'title':e.matches('small.ix-by')?'line':e.tagName).join(),
          [...c.querySelectorAll('small.ix-by')].map(e=>e.innerText)])""")
        assert {k for k, _ in cards} <= {'still,title,line,line', 'still,title,line', 'still,title'}, {k for k, _ in cards}
        first = next(lines for k, lines in cards if len(lines) == 2 and ' · ' in lines[0]); assert first[0].split(' · ')[0].isdigit() and first[0].endswith(' min'), first
        if SHOTS: await g.evaluate('scrollTo(0,0)'); await g.screenshot(path=f'{SHOTS}/cards-1280.png')
        await g.close(); print('cards', first)

        # 4. The search on its line; the menus even under it (five, or three and two), nothing boxed, no word cut; Clear filters at the end of the
        #    search's line; the first film no lower than about 340px on a laptop; the sizes
        for lang, w, h, shape, low in (('en', 1460, 900, [5], 340), ('en', 1280, 720, [5], 340), ('en', 1024, 768, [5], 0), ('en', 768, 1024, [3, 2], 0), ('fr', 1280, 720, [5], 0), ('fr', 1024, 768, [3, 2], 0), ('es', 1024, 768, [3, 2], 0), ('pt', 768, 1024, [3, 2], 0)):
            g = await page(f'indexes.html?lang={lang}' if lang != 'en' else 'indexes.html', w, h); await g.evaluate('document.fonts.ready'); await g.wait_for_timeout(500); m = await g.evaluate(MENUS)
            lines = sorted(set(m['tops'])); got = [m['tops'].count(t) for t in lines]
            assert got == shape and not m['boxed'] and not m['cut'] and not m['over'] and m['clear'] is None, (lang, w, m)
            for t in lines:
                i = [k for k, x in enumerate(m['tops']) if x == t]; assert max(m['widths'][k] for k in i) - min(m['widths'][k] for k in i) <= 1 and m['ends'][i[-1]] == m['edge'] and (i[0] or m['left'] == m['q'][0]), (lang, w, m)
            assert m['q'][1] == m['edge'] and (not low or m['row'] <= low), (lang, w, m)
            assert m['first'] == {'en': ['All decades', 'All languages', 'All genres', 'All topics', 'Watch: all'], 'es': ['Todas las décadas', 'Todas las lenguas', 'Todos los géneros', 'Todos los temas', 'Ver: todas'],
                                  'pt': ['Todas as décadas', 'Todas as línguas', 'Todos os gêneros', 'Todos os temas', 'Assistir: todos'], 'fr': ['Toutes les décennies', 'Toutes les langues', 'Tous les genres', 'Tous les thèmes', 'Regarder\u00a0: tous']}[lang], m['first']
            s = await g.evaluate(SIZES); assert s == {'title': 20 if w > 900 else 18, 'maker': 15, 'year': 15, 'count': 15, 'head': 14, 'views': 14, 'az': 15, 'menu': 18, 'q': 18, 'toggle': None}, (lang, w, s)
            await g.select_option('[data-key=watch]', 'yes'); await g.wait_for_timeout(300); c = await g.evaluate(MENUS)
            assert c['clear'] and c['clear'][0] == c['edge'] and abs(c['clear'][1] - c['clear'][2]) <= 3 and c['q'][1] < c['edge'] and c['tops'] == m['tops'] and not c['over'], (lang, w, c)
            if lang == 'en': assert not c['cut'] or w < 1280, (w, c['cut'])
            print(lang, w, 'menus', got, m['widths'], 'first film at', m['row'])
            if SHOTS: await g.screenshot(path=f'{SHOTS}/menus-{lang}-{w}.png')
            await g.close()
        # the phone keeps its Filters +, with its own sizes
        g = await page('indexes.html?form=Documentary', 390, 844); await g.wait_for_timeout(400)
        assert not await g.locator('.ix-select').first.is_visible() and not await g.locator('.ix-clear').is_visible()
        await g.click('.ix-filtertoggle'); assert await g.locator('.ix-select').first.is_visible() and await g.locator('.ix-clear').is_visible()
        s = await g.evaluate(SIZES); assert (s['title'], s['maker'], s['year'], s['count'], s['views'], s['menu'], s['q'], s['toggle']) == (18, 15, 14, 15, 14, 16, 16, 16), s
        await g.close()

        # 5. Counts as French writes them, in the two lists and after a change of list
        g = await page('indexes.html?lang=fr'); await g.wait_for_timeout(500); said = [await g.inner_text('.ix-count')]
        for tab in ('filmmakers', 'films'): await g.click(f'.ix-tabs a[href="#{tab}"]'); await g.wait_for_timeout(500); said.append(await g.inner_text('.ix-count'))
        sp = '\u202f'; assert said[0] == said[2] == fmt(total).replace(',', sp) + ' films' and said[1] == fmt(v['makers']).replace(',', sp) + ' cinéastes' and ',' not in ''.join(said), said
        await g.select_option('[data-key=form]', 'Documentary'); await g.wait_for_timeout(400); assert (await g.inner_text('.ix-aside')).startswith('Le genre est indiqué pour'), await g.inner_text('.ix-aside')
        await g.close(); print('fr', said)
        assert not errors, errors
        await b.close(); print('index list: passed')
asyncio.run(main())
