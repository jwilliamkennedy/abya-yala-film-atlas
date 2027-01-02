#!/usr/bin/env python3
"""The night switch, plain (1 January 2027). On the home, Watch, the Index, a film's page and About, at 1460 and 390:
   the moon sets the theme and keeps it, stays a crescent (no gold disc), and two frames later the ground already has its colour;
   no transition or animation longer than 250 ms starts on the switch and nothing in the bar moves. Nothing runs without end under the home.
   A reader whose system is dark and who has saved nothing gets day. Opening Playlist does not change the theme, on the globe
   or on the flat map. A page opened with night saved is night on every frame from the first.
   usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/night-plain.py [switch] [playlist] [frames]"""
import asyncio, os, sys
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
PAGES = (('home', 'index.html'), ('watch', 'watch.html'), ('index', 'indexes.html'), ('film', 'film/FILM-0006.html'), ('about', 'about.html'))
LIB = """window.QA=(()=>{const home=()=>document.querySelector('#atlas-home'),R=()=>home()?.shadowRoot||document,
  lum=c=>{const m=(c.match(/[\\d.]+/g)||[]).map(Number);return m.length>3&&m[3]===0?null:(.2126*m[0]+.7152*m[1]+.0722*m[2])/255},
  name=e=>e?e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\\s+/)[0]:''):'?',
  moon=()=>[...R().querySelectorAll('.mast-moon,.ui-theme-toggle')].find(e=>e.getClientRects().length&&!e.disabled),
  running=()=>[...new Set([...document.getAnimations(),...(home()?.shadowRoot.getAnimations()||[])])],
  ground=()=>lum(getComputedStyle(home()||document.body).backgroundColor),
  places=()=>[...R().querySelectorAll(home()?'.bar *,.controls *,.filter,.map':'#atlas-rail *')].filter(e=>e.getClientRects().length&&!e.closest('svg')).map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round).join()}).join(';'),
  state=()=>({theme:document.documentElement.dataset.readingTheme,saved:localStorage.getItem('atlas-reading-theme'),host:home()?home().hasAttribute('night'):null,ground:ground()}),
  frame=()=>new Promise(ok=>requestAnimationFrame(ok));
 return {state,endless:()=>running().filter(a=>a.effect.getComputedTiming().iterations===Infinity).map(a=>(a.animationName||'')+' on '+name(a.effect.target)),async press(){const m=moon(),old=new Set(running()),was=places();m.click();await frame();await frame();
   const icon=[...m.querySelectorAll('svg,svg *')].filter(e=>e.getClientRects().length).map(e=>e.getAttribute('class')).filter(Boolean).join();
   const started=running().filter(a=>!old.has(a)).map(a=>({what:(a.transitionProperty||a.animationName||'')+' on '+name(a.effect?.target)+(a.effect?.pseudoElement||''),ms:a.effect.getComputedTiming().endTime}));
   return {...state(),pressed:m.getAttribute('aria-pressed'),label:m.getAttribute('aria-label'),icon,started,moved:places()!==was}}}})()"""
# Every frame from the document's first: the theme, and the colour of each ground that is painted.
FRAMES = """try{localStorage.setItem('atlas-reading-theme','night');localStorage.setItem('atlas-palette-pass','88')}catch(e){}
window.__frames=[];(function tick(){const d=document.documentElement;if(d&&document.body){const o={theme:d.dataset.readingTheme};
 for(const s of ['html','body','#atlas-home','#atlas-rail','#mast-early']){const e=document.querySelector(s);if(e&&e.getClientRects().length&&getComputedStyle(e).visibility==='visible')o[s]=getComputedStyle(e).backgroundColor}
 window.__frames.push(o)}if(window.__frames.length<900)requestAnimationFrame(tick)})()"""

def lum(c):
    m = [float(x) for x in c.replace('rgba(', '').replace('rgb(', '').replace(')', '').split(',')]
    return None if len(m) > 3 and m[3] == 0 else (.2126 * m[0] + .7152 * m[1] + .0722 * m[2]) / 255

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        async def context(w, h, init='', **more):
            c = await b.new_context(viewport={'width': w, 'height': h}, **more)
            await c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
            if init: await c.add_init_script(init)
            return c
        async def go(c, name, url):
            g = await c.new_page(); g.set_default_timeout(90000); await g.goto(BASE + url)
            if name == 'home': await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
            elif name == 'flat': await g.wait_for_function("window.AtlasConstellate&&window.AtlasCollections&&document.querySelector('.fw-proxy')")
            else: await g.wait_for_selector('#atlas-rail .mast-moon')
            await g.evaluate('document.fonts.ready'); await g.wait_for_timeout(1200 if name in ('home', 'flat') else 300); await g.evaluate(LIB); return g

        # 1. The switch, on each kind of page, at a laptop's width and a phone's. Motion is allowed here, so a fade would run if there were one.
        #    The laptop's system is set to dark: with nothing saved the page still opens in day. Only the reader's own choice brings night.
        async def switch():
          for w, h, system in ((1460, 900, 'dark'), (390, 844, 'light')):
            c = await context(w, h, color_scheme=system)
            for name, url in PAGES:
                g = await go(c, name, url); s = await g.evaluate('QA.state()')
                assert s['theme'] != 'night' and s['saved'] != 'night' and s['ground'] > .8, (name, w, 'does not open in day', s)
                seen, icons = {}, []
                for turn, want in enumerate(('night', 'paper', 'night', 'paper')):
                    s = await g.evaluate('QA.press()'); night = want == 'night'
                    assert s['theme'] == want and s['saved'] == want and s['pressed'] == str(night).lower(), (name, w, turn, 'the moon did not set the theme', s)
                    assert s['host'] in (None, night), (name, w, turn, 'the home did not follow', s)
                    assert (s['ground'] < .1) if night else (s['ground'] > .8), (name, w, turn, 'the ground is not there two frames later', s['ground'])
                    assert s['label'] == ('Switch to the day theme' if night else 'Switch to the night theme'), (name, w, turn, s['label'])
                    assert not s['moved'], (name, w, turn, 'something in the bar moved')
                    icons.append(s['icon'])
                    for a in s['started']:
                        if a['ms'] > 250: seen[a['what']] = seen.get(a['what'], 0) + 1
                    await g.wait_for_timeout(350)
                # a fade of the switch runs every time; a still that happened to arrive during one press does not
                slow = sorted(k for k, n in seen.items() if n > 1)
                assert not slow, (name, w, 'longer than 250 ms on the switch', slow)
                assert set(icons) == {'crescent'}, (name, w, 'the moon is not a plain crescent in both states', icons)
                endless = await g.evaluate('QA.endless()'); assert name != 'home' or not endless, (name, w, 'runs without end', endless)
                await g.close()
            await c.close(); print('switch', w, 'ok on', ', '.join(n for n, _ in PAGES), flush=True)

        # 2. Opening Playlist leaves the theme alone: on the globe, and on the flat map, where it used to turn the page to night.
        async def playlist():
          c = await context(1460, 900)
          g = await go(c, 'home', 'index.html'); was = await g.evaluate('QA.state()')
          await g.evaluate("document.querySelector('#atlas-home').shadowRoot.querySelector('.bar nav a[href*=collection]').click()"); await g.wait_for_timeout(1200)
          now = await g.evaluate('QA.state()'); assert 'menu=collection' in g.url and now == was and now['theme'] != 'night', ('Playlist changed the theme on the globe', was, now)
          await g.close()
          g = await go(c, 'flat', 'flat.html'); was = await g.evaluate("document.documentElement.dataset.readingTheme")
          await g.evaluate("document.querySelector('.fw-proxy').click()"); await g.wait_for_function("document.body.classList.contains('is-constellating')"); await g.wait_for_timeout(800)
          now = await g.evaluate("document.documentElement.dataset.readingTheme"); assert was == now == 'paper', ('Playlist changed the theme on the flat map', was, now)
          await c.close(); print('Playlist leaves the theme alone: globe and flat map', flush=True)

        # 3. Night saved: night on every frame, from the first. No pale ground before the globe stands, none as the home takes its place.
        async def frames():
          for w, h in ((1460, 900), (390, 844)):
            c = await context(w, h, FRAMES)
            for name, url in PAGES:
                g = await go(c, name, url); await g.wait_for_timeout(700); read = await g.evaluate('window.__frames')
                assert len(read) > 5, (name, w, 'no frames read')
                for i, f in enumerate(read):
                    assert f.pop('theme') == 'night', (name, w, 'frame', i, 'is not night')
                    pale = {k: v for k, v in f.items() if lum(v) is not None and lum(v) > .2}
                    assert not pale, (name, w, 'frame', i, 'of', len(read), 'has a day ground', pale)
                await g.close()
            await c.close(); print('night saved', w, 'night on every frame:', ', '.join(n for n, _ in PAGES), flush=True)
        for step in (switch, playlist, frames):
            if len(sys.argv) < 2 or step.__name__ in sys.argv: await step()
        await b.close()
    print('night-plain: ok')

asyncio.run(main())
