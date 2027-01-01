"""Names and titles in every script: the atlas's own letters, nothing cut, and themes in the reader's language.
Usage: ATLAS_QA_BASE=http://127.0.0.1:8827/beta/ python3 tools/qa/names-and-titles.py"""
import asyncio, os
from playwright.async_api import async_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8894/beta/')
# Every word of the titles, names, affiliations and lands with a letter beyond Latin-1, set in the type of one element.
SET = """([sel,words])=>{const all=r=>[...r.querySelectorAll(sel),...[...r.querySelectorAll('*')].filter(e=>e.shadowRoot).flatMap(e=>all(e.shadowRoot))],e=all(document)[0];
 if(!e)return '';const s=getComputedStyle(e),d=document.createElement('div');document.querySelector('#qa-words')?.remove();d.id='qa-words';d.style.cssText='position:fixed;inset:0;font-size:20px';
 for(const w of words){const p=document.createElement('p');p.textContent=w;p.style.cssText=`font-family:${s.fontFamily}!important;font-style:${s.fontStyle}!important;font-weight:${s.fontWeight}!important`;d.append(p)}
 document.body.append(d);return [s.fontFamily.split(',')[0],s.fontStyle,s.fontWeight].join(' ')}"""
# How far the ink of an element's first and last lines lies outside the box that cuts it, in pixels.
CUT = """sel=>{const all=r=>[...r.querySelectorAll(sel),...[...r.querySelectorAll('*')].filter(e=>e.shadowRoot).flatMap(e=>all(e.shadowRoot))],g=document.createElement('canvas').getContext('2d');
 return all(document).filter(e=>e.getClientRects().length&&e.scrollHeight<=e.clientHeight+1).map(e=>{const s=getComputedStyle(e),z=e.currentCSSZoom||1,r=document.createRange();r.selectNodeContents(e.querySelector('a')||e);const q=r.getClientRects();if(!q.length)return [0,''];
  g.font=`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;const t=e.textContent,m=g.measureText(t),b=e.getBoundingClientRect(),top=q[0].top+(m.fontBoundingBoxAscent-m.actualBoundingBoxAscent)*z,low=q[q.length-1].top+(m.fontBoundingBoxAscent+m.actualBoundingBoxDescent)*z;
  return [Math.max(b.top-top,low-b.bottom,e.scrollWidth-e.clientWidth),t]}).sort((a,b)=>b[0]-a[0])[0]||null}"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])

        async def opened(w, h, path, lang='en'):
            c = await browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce', is_mobile=w < 600, has_touch=w < 600)
            await c.add_init_script(f"localStorage.setItem('atlas-ui-lang','{lang}')")
            await c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
            g = await c.new_page(); g.set_default_timeout(90000)
            await g.goto(BASE + path)
            if path.startswith('?'):
                await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
            await g.evaluate('document.fonts.ready.then(()=>1)'); await g.wait_for_timeout(500)
            return c, g

        # 1. The letters. The sans has no file with both ı and the ogonek, so ı̨ there is left to the reader's own type.
        c, g = await opened(1280, 720, 'indexes.html')
        words = await g.evaluate(r"""()=>[...new Set([...ATLAS_INDEX.films.map(f=>f[0]),...ATLAS_INDEX.makers.flatMap(m=>[m[1],m[2]]),...ATLAS_INDEX.lands.map(l=>l[1])].join(' ').split(/\s+/))].filter(w=>/[\u0100-\uffff]/u.test(w)||/[^\u0000-\uffff]/u.test(w))""")
        await c.close()
        assert len(words) > 300
        for path, spots in (('?land=LAND-36497', ('article h1', '.place .land', '.place .land em', '.labels em', '.labels span')), ('indexes.html#films', ('.ix-t', '.ix-m')),
                            ('film/FILM-4063.html', ('.film h1', '.people a', '.nation')), ('maker/DIR-1047.html', ('main h1', '.ft a')),
                            ('watch.html', ('.card .t', '.card .by', '.tile i')), ('timeline/2010s.html', ('a.t',))):
            c, g = await opened(1280, 720, path)
            cdp = await c.new_cdp_session(g); await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
            for spot in spots:
                face = await g.evaluate(SET, [spot, words]); assert face, (path, spot, 'is not on the page')
                await g.evaluate('document.fonts.ready.then(()=>1)'); await g.wait_for_timeout(250); await g.evaluate('document.fonts.ready.then(()=>1)')
                root = (await cdp.send('DOM.getDocument', {'depth': 0}))['root']['nodeId']
                ids = (await cdp.send('DOM.querySelectorAll', {'nodeId': root, 'selector': '#qa-words p'}))['nodeIds']
                bad = []
                for word, node in zip(words, ids):
                    used = (await cdp.send('CSS.getPlatformFontsForNode', {'nodeId': node}))['fonts']
                    if any(not f['isCustomFont'] for f in used) and not ('Sans' in face and '\u0131\u0328' in word): bad.append((word, [f['familyName'] for f in used]))
                assert not bad, (path, spot, face, len(bad), bad[:6])
            await c.close()
        print('LETTERS', len(words), 'words', flush=True)

        # 2. Nothing cut: a title card on a small phone, the names under small stills, Watch's titles with their years.
        c, g = await opened(320, 640, '?film=FILM-3392')
        card, room = await g.evaluate("""()=>{const R=document.querySelector('#atlas-home').shadowRoot;return ['.picture>.initial','.picture'].map(s=>R.querySelector(s).getBoundingClientRect().height)}""")
        assert card <= room + 1, ('the card is taller than its picture', card, room)
        await c.close()
        for w, h, path, sel in ((1440, 900, '?land=LAND-35908', '.reel>*>span:not(.initial)'), (1000, 800, 'watch.html#FILM-4101', '.q-text .t'),
                                (1440, 900, 'watch.html?view=az&q=history', '.card .t'), (390, 844, 'watch.html?view=az&q=history', '.card .t')):
            c, g = await opened(w, h, path); cut = await g.evaluate(CUT, sel)
            assert cut and cut[0] <= .6, (w, path, sel, cut); await c.close()
        print('WHOLE', flush=True)

        # 3. Themes and genres in the reader's language; addresses in English.
        for lang, water, kin in (('es', 'Agua', 'Parentesco'), ('pt', 'Água', 'Parentesco'), ('fr', 'Eau', 'Parenté')):
            c, g = await opened(1280, 720, 'indexes.html?theme=Water#films', lang)
            assert (await g.locator('.ix-chosen').inner_text()).split('\n')[1] == water
            assert (await g.locator('.ix-select option[value="Kinship"]').text_content()).startswith(kin + ' (') and 'theme=Water' in g.url
            await g.goto(BASE + 'watch.html#FILM-2357'); await g.wait_for_timeout(700)
            assert (await g.locator('#theme option[value="Kinship"]').text_content()).startswith(kin + ' (')
            assert not [t for t in await g.locator('#theme option').all_text_contents() if t.startswith('All ')]
            link = g.locator('#now-in a').first
            assert await link.get_attribute('href') == 'themes/women-and-gender.html' and await link.inner_text() != 'Women and Gender'
            await g.select_option('#theme', 'Kinship'); assert 'theme=Kinship' in g.url
            await c.close()
        print('THEMES', flush=True)
        await browser.close()

asyncio.run(main())
