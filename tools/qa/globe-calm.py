"""The globe shows a fifth fewer names and stills than it did (John, 1 Jan 2027: "too visually intense", then "20% less"):
about thirty names and five to nine stills on a laptop, about a dozen names and two to four stills on a phone, at rest and
zoomed in alike; and coming closer or turning the globe brings names that were not there before.
Connect has no "Draw a line", and its empty frame says "Press a name to add a film."
usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/globe-calm.py"""
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
SEEN = """()=>{const r=document.querySelector('#atlas-home').shadowRoot,L=r.querySelector('.labels');
const k=[...L.children].filter(e=>e.dataset.land&&!e.classList.contains('gone')&&!e.classList.contains('off')&&!e.classList.contains('mute'));
return {names:k.map(e=>e.dataset.land),stills:L.querySelectorAll('img:not(.leaving)').length}}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for w, h, least, most, stills in [(1460, 900, 20, 32, 10), (390, 844, 6, 13, 5)]:
            c = await b.new_context(viewport={'width': w, 'height': h}); pg = await c.new_page()
            await pg.goto(BASE, wait_until='domcontentloaded'); await pg.wait_for_timeout(9000)
            rest = await pg.evaluate(SEEN)
            assert least <= len(rest['names']) <= most and rest['stills'] <= stills, (w, 'rest', rest)
            zin = pg.locator('#atlas-home').locator('button[aria-label="Zoom in"]')
            for _ in range(4): await zin.click(); await pg.wait_for_timeout(900)
            await pg.wait_for_timeout(2500); near = await pg.evaluate(SEEN)
            assert least <= len(near['names']) <= most and near['stills'] <= stills, (w, 'zoomed', near)
            assert set(near['names']) - set(rest['names']), (w, 'coming closer brought no new name', near)
            if w > 900:
                box = await pg.locator('#atlas-home').locator('.map').bounding_box(); x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x - 260, y - 120, steps=12); await pg.mouse.up(); await pg.wait_for_timeout(2500)
                turned = await pg.evaluate(SEEN)
                assert least <= len(turned['names']) <= most and set(turned['names']) - set(near['names']), (w, 'turned', turned)
            await pg.goto(BASE + '?menu=collection', wait_until='domcontentloaded'); await pg.wait_for_timeout(8000)
            said = await pg.evaluate("()=>{const r=document.querySelector('#atlas-home').shadowRoot;return r.querySelector('.drawer').innerText}")
            assert 'Press a name to add a film.' in said and 'Draw a line' not in said, (w, said[:200])
            await c.close()
        await b.close()
    print('globe: a fifth fewer names and stills at rest and close in; new names on zoom and turn; Connect says how to add a film')
asyncio.run(main())
