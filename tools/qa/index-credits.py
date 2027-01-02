"""The Index: a person's own films beside the broad search, how many films have what is filtered, and one answer from the three searches (1 Jan 2027).
usage: ATLAS_QA_BASE=http://127.0.0.1:8823/beta/ python3 tools/qa/index-credits.py [folder for screenshots]"""
import asyncio, os, sys
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
SEE = """()=>({count:document.querySelector('.ix-count').firstChild.nodeValue,chosen:document.querySelector('.ix-chosen').innerText,aside:document.querySelector('.ix-aside').innerText.trim(),
 search:location.search,ids:[...document.querySelectorAll('.ix-row .ix-t')].map(a=>a.getAttribute('href')).sort().join()})"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        errors = []
        async def page(path, w=1280, h=720):
            g = await b.new_page(viewport={'width': w, 'height': h}); g.set_default_timeout(60000)
            g.on('pageerror', lambda e: errors.append(f'{path}: {e}')); await g.goto(BASE + path); return g
        async def shot(g, name):
            if SHOTS: await g.screenshot(path=f'{SHOTS}/{name}.png')

        # 1. A filmmaker's whole name: the broad result stays, and one link narrows it to the films credited to them
        g = await page('indexes.html'); await g.wait_for_selector('.ix-row')
        see = lambda: g.evaluate(SEE)
        assert not (await see())['aside']
        box = g.locator('.ix-q input')
        async def type_(q): await box.fill(q); await g.wait_for_timeout(350); return await see()
        assert not (await type_('Luna'))['aside'] and not (await type_('Zapotec'))['aside']
        broad = await type_('luna maran'); own = await g.evaluate("()=>{const i=ATLAS_INDEX.makers.findIndex(m=>m[1]==='Luna Marán');return ATLAS_INDEX.films.filter(f=>f[1].includes(i)).length}")
        assert int(broad['count'].split()[0]) > own and broad['aside'] == f'{own} credited to Luna Marán', broad
        await shot(g, 'broad-1280'); await g.click('.ix-aside a'); await g.wait_for_timeout(300); narrow = await see()
        assert narrow['count'] == f'{own} films' and 'maker=' in narrow['search'] and 'q=' in narrow['search'] and 'Credited to Luna Marán' in narrow['chosen'] and not narrow['aside'], narrow
        await shot(g, 'credited-1280')
        # with another filter, then Back to each step, reload, and the ×
        year = g.locator('.ix-row .ix-n a').first; decade = await year.get_attribute('data-value'); await year.click(); await g.wait_for_timeout(300); both = await see()
        assert 'maker=' in both['search'] and 'year=' + decade in both['search'] and int(both['count'].split()[0]) < own and 'Year is recorded for' in both['aside'], both
        await g.reload(); await g.wait_for_selector('.ix-row'); assert await see() == both, await see()
        await g.go_back(); await g.wait_for_timeout(400); assert (await see())['ids'] == narrow['ids']
        await g.click('.ix-tabs a[href="#filmmakers"]'); await g.wait_for_timeout(300); assert (await see())['count'] == '1 filmmaker'
        await g.go_back(); await g.wait_for_timeout(400); await g.go_back(); await g.wait_for_timeout(400); back = await see(); assert back['ids'] == broad['ids'] and back['aside'] == broad['aside'], back
        await g.go_forward(); await g.wait_for_timeout(400); await g.click('[data-clear="maker"]'); await g.wait_for_timeout(300); assert (await see())['ids'] == broad['ids']
        await g.click('.ix-aside a'); await g.wait_for_timeout(300); other = await type_('Sky Hopinka'); assert 'maker=' not in other['search'] and not other['count'].startswith('0'), other
        print('credited', broad['count'], '/', broad['aside'], '/', both['chosen'].replace('\n', ' '), both['count'])

        # 2. How many films have what is filtered recorded: only then, the fewest of two, and in four languages
        for query, said in (('?language=Cree', 'Language is recorded for'), ('?language=English&theme=Water', 'Language'), ('?form=Documentary', 'Genre'), ('?theme=Water', 'Topic'), ('?year=1990', 'Year'), ('?watch=yes', '')):
            await g.goto(BASE + 'indexes.html' + query); await g.wait_for_selector('.ix-row'); got = (await see())['aside']
            assert got.startswith(said) and bool(got) == bool(said) and got.count('.') <= 1, (query, got); print(query, got)
        await g.close()
        for lang, a, c in (('es', 'acreditadas a Luna', 'La lengua consta'), ('pt', 'creditados a Luna', 'A língua consta'), ('fr', 'avec Luna Marán au générique', 'La langue est indiquée')):
            g = await page(f'indexes.html?lang={lang}&q=Luna+Marán'); await g.wait_for_selector('.ix-row'); await g.wait_for_timeout(400); assert a in (await see())['aside'], (lang, await see())
            await g.click('.ix-aside a'); await g.wait_for_timeout(400); assert a.split()[0].capitalize() in (await see())['chosen'], (lang, await see())
            await g.goto(BASE + f'indexes.html?lang={lang}&language=Cree'); await g.wait_for_selector('.ix-row'); await g.wait_for_timeout(400); assert (await see())['aside'].startswith(c), (lang, await see()); await g.close()

        # 3. Never more than one line taller for it, and nothing past the edge
        for w, h in ((390, 844), (1280, 720), (1440, 900)):
            for query in ('?q=Luna+Marán', '?q=Luna+Marán&maker=DIR-0233', '?language=Cree', '?q=Luna+Marán&year=2010', '?form=Documentary&q=Luna+Marán'):
                g = await page('indexes.html' + query, w, h); await g.wait_for_selector('.ix-row'); await g.evaluate('document.fonts.ready'); await g.wait_for_timeout(300)
                m = await g.evaluate("()=>{const top=()=>Math.round(document.querySelector('.ix-row').getBoundingClientRect().top),a=document.querySelector('.ix-aside'),now=top(),over=document.documentElement.scrollWidth-innerWidth;a.style.display='none';const without=top();a.style.display='';return {now,without,over}}")
                print(w, query, m); assert m['now'] - m['without'] <= 40 and m['over'] <= 0, m
                await shot(g, f'{w}-{query[1:].replace("&", "-")}'); await g.close()

        # 4. Home, Index and Watch read form and length, and the home reads every land name the Index does
        said = {}
        for name, path, field, count, ready in (('Index', 'indexes.html', '.ix-q input', '.ix-count', '.ix-row'), ('home', 'index.html?menu=find', '.drawer input[type=search]', '.drawer .total', '.drawer .results a'), ('Watch', 'watch.html?view=az', '#q', '#count', '#q')):
            g = await page(path); await g.wait_for_selector(ready)
            for q in ('Documentary', 'Short', 'Feature', 'ʔ', 'Luna Marán', 'Zapotec'):
                await g.fill(field, ''); await g.fill(field, q); await g.wait_for_timeout(450); said[name, q] = int((await g.inner_text(count)).split()[0].replace(',', ''))
            await g.close()
        print(said)
        for q in ('Documentary', 'Short', 'Feature', 'ʔ', 'Luna Marán', 'Zapotec'): assert said['Index', q] == said['home', q] >= said['Watch', q] > 0, (q, said)
        assert not errors, errors
        await b.close(); print('index credits: passed')
asyncio.run(main())
