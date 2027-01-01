#!/usr/bin/env python3
"""The same short visit in another browser: search, a theme, Connect and the page of two, the Index, Watch.
   It fails on a script error or a page that scrolls sideways. globe-browser-compatibility.yml runs it in Firefox, in WebKit and in WebKit as an iPhone.
   usage: ENGINE=webkit DEVICE='iPhone 15' ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/browsers.py"""
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
ENGINE, DEVICE = os.environ.get('ENGINE', 'chromium'), os.environ.get('DEVICE', '')
SHOTS = os.environ.get('SHOTS', '')

async def main():
    async with async_playwright() as p:
        b = await getattr(p, ENGINE).launch()
        c = await b.new_context(**(p.devices[DEVICE] if DEVICE else {'viewport': {'width': 1280, 'height': 720}}))
        c.set_default_timeout(90000)
        await c.route(lambda u: not u.startswith((BASE, 'data:', 'blob:')), lambda r: r.abort())
        g = await c.new_page(); errors = []; g.on('pageerror', lambda e: errors.append(f'{g.url}: {e}'))
        width = g.viewport_size['width']

        async def check(step):
            await g.wait_for_timeout(500)
            if SHOTS: await g.screenshot(path=f'{SHOTS}/{step}.png', timeout=30000)
            wide = await g.evaluate('document.documentElement.scrollWidth')
            assert wide <= width, (step, 'scrolls sideways', wide, width)
            assert not errors, (step, errors)
            print('OK', ENGINE, DEVICE, step, flush=True)

        async def home(tail):
            await g.goto(BASE + tail, wait_until='domcontentloaded')
            await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'")
            return g.locator('#atlas-home')

        h = await home('?menu=find')
        await h.locator('.drawer input[type=search]').fill('lohil kin')
        await h.locator('.drawer .results a', has_text='Lo’Hil K’in').first.wait_for(); await check('search')
        h = await home(''); await check('home')
        await h.locator('.filter').click(); await h.locator('#families .part.on a').first.click()
        await g.wait_for_function("new URLSearchParams(location.search).has('themes')"); await check('theme')
        h = await home('?menu=collection&add=FILM-4101,FILM-1605')
        await h.locator('.still').nth(1).wait_for(); await check('connect')
        await h.locator('.see-two').click(); await h.locator('.pair-editor .face').nth(1).wait_for(); await check('two')
        for page, row in (('indexes', '.ix-row'), ('watch', '#az .card')):
            await g.goto(BASE + page + '.html?q=maya', wait_until='domcontentloaded')
            await g.locator(row).first.wait_for(); await check(page)
        await b.close()
asyncio.run(main())
