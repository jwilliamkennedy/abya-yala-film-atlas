"""The Index, Watch, Saved and the Timeline in French (1 Jan 2027): numbers, decades and punctuation as French writes them, nothing
of the atlas's own (a title, a name) put into another language, and English as it was.
usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/french-pages.py"""
import asyncio, os, re
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
NN, NB = '\u202f', '\u00a0'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        async def local(route):
            if route.request.url.startswith(('http://127.0.0.1', 'http://localhost', 'data:', 'blob:', 'about:')): await route.continue_()
            else: await route.abort()
        async def page(lang, address, wait):
            c = await b.new_context(viewport={'width': 1280, 'height': 800}); await c.route('**/*', local)
            await c.add_init_script("try{localStorage.setItem('atlas-ui-lang','%s')}catch(e){}" % lang)
            g = await c.new_page(); await g.goto(BASE + address, wait_until='domcontentloaded'); await g.wait_for_selector(wait); await g.wait_for_timeout(900); return g
        text = lambda g, s: g.evaluate("s=>[...document.querySelectorAll(s)].map(e=>e.textContent.trim())", s)

        # the Index: the count, a decade in a menu, what was searched for, nothing found
        g = await page('fr', 'indexes.html#films', '.ix-row')
        count = (await text(g, '.ix-count'))[0]; assert re.fullmatch(r'\d' + NN + r'\d{3} films', count), count
        years = await g.evaluate("[...document.querySelector('[data-key=year]').options].map(o=>o.textContent)")
        assert years[0] == 'Toutes les décennies' and all(re.fullmatch(r'Années \d{3}0 \([\d' + NN + r']+\)', y) for y in years[1:]), years
        assert any(NN in y for y in years), years
        await g.goto(BASE + 'indexes.html?q=zzzzqq#films'); await g.wait_for_selector('.ix-empty'); await g.wait_for_timeout(600)
        assert (await text(g, '.ix-chosen button span:not(.ix-vh)'))[0] == '«' + NB + 'zzzzqq' + NB + '»'
        assert (await text(g, '.ix-count'))[0] == 'Aucun film' and (await text(g, '.ix-empty'))[0] == 'Aucun film ne correspond à ces filtres.'
        await g.context.close()

        # Watch: a film whose title is an English word of the interface keeps it; so does the collective 1491s; the strip of decades is short
        g = await page('fr', 'watch.html?view=az#FILM-3867', '#az .card')
        assert re.fullmatch(r'\d' + NN + r'\d{3} films', (await text(g, '#count'))[0])
        assert await g.title() == 'Regarder · Indigenous Cinema Atlas'
        titles = await text(g, '#az .card .t a'); assert 'More' in titles and 'Plus' not in titles, [t for t in titles if t in ('More', 'Plus')]
        assert '1491s' in await text(g, '#now-by .who a')
        assert await g.get_attribute('#now-frame', 'title') == 'Lecteur' + NB + ': New Moon Wolf Pack Auditions'
        await g.select_option('#sort', 'new'); await g.wait_for_timeout(900)
        strip = await text(g, '#jump button'); heads = await text(g, '#az .az-sec h2')
        assert re.fullmatch(r'\d{3}0', strip[0]) and strip[-1] == 'Sans date' and heads[0].startswith('Années 20'), (strip, heads[:2])
        assert (await g.get_attribute('#jump button', 'aria-label')).startswith('Aller aux années ')
        await g.context.close()

        # the Timeline: the sentence, the bars, the stills
        g = await page('fr', 'timeline.html', '.tl-stills a.on')
        who = (await text(g, 'p.who'))[0]; assert re.match(r'La carte publique compte \d' + NN + r'\d{3} films' + NN + '; ', who) and 'par décennie. ' in who, who
        assert re.fullmatch(r'\d{3}0', (await text(g, '.bars i'))[0]) and 'dans les années' in await g.get_attribute('.bars a', 'title')
        assert (await text(g, '.decades-list .nm'))[0].startswith('Années ')
        await g.context.close()

        # Saved: the question before the list is cleared is asked in French
        g = await page('fr', 'screening.html', '#empty')
        assert 'Enregistrer' in (await text(g, '#empty'))[0] and '«' + NB in (await text(g, '#empty'))[0]
        await g.evaluate("localStorage.setItem('atlas-screening-v1',JSON.stringify([{fid:'FILM-3867',rid:'DIR-0266',title:'New Moon Wolf Pack Auditions',year:2009,maker:'1491s',page:location.href,watch:'',added:1,note:''}]))")
        await g.reload(); await g.wait_for_selector('#list li'); asked = []
        g.on('dialog', lambda d: (asked.append(d.message), asyncio.ensure_future(d.dismiss())))
        await g.click('#clear'); await g.wait_for_timeout(300); assert asked == ['Effacer votre liste de projection' + NN + '?'], asked
        assert '1491s' in (await text(g, '#list small'))[0]
        await g.context.close()

        # English is as it was
        g = await page('en', 'indexes.html#films', '.ix-row')
        assert re.fullmatch(r'\d,\d{3} films', (await text(g, '.ix-count'))[0])
        assert re.fullmatch(r'\d{3}0s \([\d,]+\)', (await g.evaluate("document.querySelector('[data-key=year]').options[1].textContent")))
        await g.context.close()
        g = await page('en', 'watch.html?view=az#FILM-3867', '#az .card')
        assert re.fullmatch(r'[\d,]+ films', (await text(g, '#count'))[0]) and await g.title() == 'Watch · Indigenous Cinema Atlas'
        await g.context.close()
        await b.close()
    print('French pages: the Index, Watch, Saved and the Timeline pass')
asyncio.run(main())
