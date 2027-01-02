"""Search, filters and the Index (1 Jan 2027): one search key in the three places, filters that keep each other, and the Index's first rows.
usage: ATLAS_QA_BASE=http://127.0.0.1:8803/beta/ python3 tools/qa/search-filters.py"""
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
# Spellings of one name: each must find the same films.
SAME = [["Lo’Hil K’in", "Lo'Hil K'in", "lohil kin"], ["K’iche’", "K'iche'", "Kiche"], ["Kanienʼkehá꞉ka", "Kanien’kehá:ka", "Kanienkehaka"], ["Łingít", "lingit"]]
# Names one letter apart: different peoples, lands or languages, and the key keeps them so.
APART = [["Awá", "U’wa"], ["Métis", "Matis"], ["Aché", "Achi"], ["Dene", "Diné"], ["Kiowa", "Kaiowá"], ["Lakȟóta", "Dakȟóta"], ["Nahua", "Nahuát"]]
FACTS = "()=>{let r=document;for(const e of document.querySelectorAll('*'))if(e.shadowRoot?.querySelector('#families'))r=e.shadowRoot;return {facts:[...r.querySelectorAll('.view-facts')].filter(e=>e.offsetParent).map(e=>e.innerText.split('\\n').join('|')).join(),search:location.search,families:[...r.querySelectorAll('#families a')].map(a=>[a.textContent,a.getAttribute('href')])}}"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        errors = []
        async def page(path, w=1280, h=720):
            g = await b.new_page(viewport={'width': w, 'height': h}); g.set_default_timeout(60000)
            g.on('pageerror', lambda e: errors.append(f'{path}: {e}')); await g.goto(BASE + path); return g

        # 1. One key
        counts = {}
        async def ask(name, g, box, count):
            for q in [q for group in SAME for q in group] + ['ᓄᓇ', '映画', 'Isis Ahumada']:
                await g.fill(box, ''); await g.fill(box, q); await g.wait_for_timeout(350)
                counts[name, q] = (await g.inner_text(count)).split('\n')[0]
            for group in SAME: assert len({counts[name, q] for q in group}) == 1 and not counts[name, group[0]].startswith(('0', 'No')), (name, group, [counts[name, q] for q in group])
            assert counts[name, '映画'] in ('0 films', 'No matches'), counts[name, '映画']
            assert not counts[name, 'ᓄᓇ'].startswith(('0', 'No')) and not counts[name, 'Isis Ahumada'].startswith(('0', 'No')), (name, counts[name, 'ᓄᓇ'], counts[name, 'Isis Ahumada'])
        g = await page('indexes.html'); await g.wait_for_selector('.ix-row'); await ask('Index', g, '.ix-q input', '.ix-count')
        # no one whose affiliation is the one name is found by typing the other, except where the one holds the other whole
        for a, c in APART + [x[::-1] for x in APART]:
            wrong = await g.evaluate('([a,c])=>{const K=AtlasSearch.key;return K(a)===K(c)||!K(c).includes(K(a))&&ATLAS_INDEX.makers.filter(m=>m[2]===c&&AtlasSearch.words(a).every(w=>K(m[1]+" "+m[2]).includes(w))).map(m=>m[1])}', [a, c])
            assert wrong in (False, []), (a, c, wrong)
        await g.close()
        g = await page('watch.html?view=az'); await g.wait_for_selector('#q'); await ask('Watch', g, '#q', '#count'); await g.close()
        g = await page('index.html?menu=find'); await g.wait_for_selector('.drawer .results a'); await ask('home', g, '.drawer input[type=search]', '.drawer .total'); await g.close()
        for group in SAME: assert counts['Index', group[0]] == counts['home', group[0]], (group[0], counts['Index', group[0]], counts['home', group[0]])
        print('search', {f'{n} {q}': v for (n, q), v in counts.items() if q in [s[0] for s in SAME]})

        # 2. Filters keep each other, say so beside the count, and go one at a time
        g = await page('index.html?language=Cree&length=Short'); await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'"); await g.wait_for_selector('.view-facts')
        v = await g.evaluate(FACTS); assert 'Cree ×' in v['facts'] and 'Short ×' in v['facts'], v['facts']
        for label, href in v['families']:
            if not label.startswith('Clear'): assert 'language=Cree' in href and 'length=Short' in href, (label, href)
        await g.click('.filter'); await g.locator('.fams button', has_text='Relationality').click(); await g.locator('#families a', has_text='Youth').click(); await g.wait_for_timeout(600)
        youth = await g.evaluate(FACTS); assert all(w in youth['facts'] for w in ('Youth ×', 'Cree ×', 'Short ×')), youth['facts']
        await g.reload(); await g.wait_for_selector('.view-facts'); assert (await g.evaluate(FACTS))['facts'] == youth['facts']
        index = await g.locator('.view-facts a', has_text='View index').get_attribute('href'); said = youth['facts'].split('|')[0]
        await g.go_back(); await g.wait_for_timeout(600); assert (await g.evaluate(FACTS))['facts'] == v['facts']
        await g.locator('.view-facts button', has_text='Cree').click(); await g.wait_for_timeout(600)
        assert (await g.evaluate(FACTS))['search'] == '?length=Short'
        await g.goto(BASE + 'index.html?language=Cree&length=Short&form=Animation&theme=Water'); await g.wait_for_selector('.drawer .view-facts')
        zero = (await g.evaluate(FACTS))['facts']; assert zero.startswith('0 films') and zero.count('×') == 4, zero
        # a land and a theme pressed off in the menu: the land stays, and its pictures do not open instead
        await g.goto(BASE + 'index.html?land=LAND-36573&theme=Kinship'); await g.wait_for_selector('.view-facts'); await g.click('.filter')
        await g.locator('#families a[aria-current]').click(); await g.wait_for_timeout(600); assert (await g.evaluate(FACTS))['search'] == '?land=LAND-36573', (await g.evaluate(FACTS))['search']
        # More filters keeps the land and the other menus
        await g.goto(BASE + 'index.html?menu=more&land=LAND-36573&language=English'); await g.wait_for_selector('.drawer form'); await g.select_option('.drawer select[name=length]', 'Short'); await g.wait_for_timeout(600)
        s = (await g.evaluate(FACTS))['search']; assert all(x in s for x in ('land=LAND-36573', 'language=English', 'length=Short')), s
        await g.goto(BASE + index); await g.wait_for_selector('.ix-count'); got = (await g.inner_text('.ix-count')).split('\n')[0]; chosen = await g.inner_text('.ix-chosen')
        assert got == said and all(w in chosen for w in ('Youth', 'Cree', 'Short')), (got, said, chosen)
        await g.close(); print('filters', youth['facts'], '/', zero)

        # 3. The Index's first rows, and names far enough apart to press
        for w, h, top, rows in ((390, 844, 343, 4), (1280, 720, 343, 4)):
            g = await page('indexes.html', w, h); await g.wait_for_selector('.ix-row'); await g.evaluate('document.fonts.ready'); await g.wait_for_timeout(400)
            m = await g.evaluate("""()=>{const r=[...document.querySelectorAll('.ix-row')],box=e=>e.getBoundingClientRect();
              const links=[...document.querySelectorAll('.ix-row :is(.ix-m,.ix-n) a')].slice(0,60).flatMap(a=>[...a.getClientRects()]);
              return {title:box(r[0].querySelector('.ix-t')).top,whole:r.filter(x=>box(x).bottom<=innerHeight).length,low:Math.min(...links.map(b=>b.height)),over:document.documentElement.scrollWidth-innerWidth,
               touch:links.filter((a,i)=>links.some((b,j)=>j>i&&a.left<b.right&&b.left<a.right&&a.top<b.bottom-1&&b.top<a.bottom-1)).length,count:box(document.querySelector('.ix-count')).top}}""")
            print(w, m); assert m['title'] <= top and m['whole'] >= rows and m['low'] >= 24 and not m['over'] and (w > 760 or not m['touch']) and 0 < m['count'] < h, m
            await g.close()
        g = await page('indexes.html?view=images', 390, 844); await g.wait_for_selector('.ix-card'); assert await g.locator('.ix-card .ix-titlecard').count() and not await g.locator('.ix-thumb:empty:not(img)').count()
        assert not errors, errors
        await b.close(); print('search and filters: passed')
asyncio.run(main())
