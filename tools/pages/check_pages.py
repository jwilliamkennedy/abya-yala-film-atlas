"""Check the beta before it is pushed: every kind of page loads without a script error, and the header (brand,
menu, More, language) sits in the same place on every page at desktop, laptop and phone widths. At 901px and wider the desktop navigation
(assets/rail-20261121.js) takes the header's place, so there the navigation must be present, in the same place, with the same items.
Exits 1 with the differences if not. Needs the beta served locally (as for dump.py).
usage: python3 tools/pages/check_pages.py http://127.0.0.1:8765/beta/ [chromium path]"""
import sys, asyncio
from playwright.async_api import async_playwright

PAGES = ['flat.html', 'indexes.html', 'about.html', 'resources.html', 'watch.html', 'languages.html', 'themes.html', 'timeline.html', 'screening.html',
         'data.html', 'corrections.html', 'maker/index.html', 'maker/DIR-0059.html', 'film/FILM-0247.html']
WIDTHS = [(1440, 900), (1000, 800), (390, 844)]
TOLERANCE = 4  # px

JS = '''() => { const r = s => { const e = document.querySelector(s); if (!e) return null; const c = e.getBoundingClientRect();
  return [Math.round(c.x), Math.round(c.y)]; };
  return { brand: r('header .brand'), nav: r('header nav.primary'), more: r('header .more-menu summary'),
           items: [...document.querySelectorAll('header nav.primary > a, header nav.primary > button')].filter(e=>!e.getAttribute('href')?.endsWith('?constellate=1')).map(e => e.textContent.trim()).join('|'),
           total: (()=>{ const l=document.querySelector('.atlas-ledger b'); if(l) return l.textContent.trim();
             const m=/([0-9,]+) films on the public map|of ([0-9,]+) films adjoined to a theme/.exec(document.querySelector('p.who')?.textContent||''); return m?(m[1]||m[2]):''; })(),
           publicBar: document.documentElement.hasAttribute('data-masthead'),
           mast: r('#atlas-rail.atlas-mast .mast-title'), mastMenu: r('#atlas-rail.atlas-mast summary'), mastWide: document.documentElement.scrollWidth - innerWidth,
           rail: r('#atlas-rail .rail-item[data-rail="map"]'),
           railItems: [...document.querySelectorAll('#atlas-rail .rail-item .full')].map(e => e.textContent.trim()).join('|') }; }'''

async def main(base, chrome=None):
    problems = []
    totals = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': chrome} if chrome else {}), args=['--no-sandbox'])
        for w, h in WIDTHS:
            ref = phone = None
            for page in PAGES:
                ctx = await b.new_context(viewport={'width': w, 'height': h})
                await ctx.route(lambda u: not u.startswith(base.split('/beta')[0]), lambda r: asyncio.ensure_future(r.abort()))
                pg = await ctx.new_page()
                errors = []
                pg.on('pageerror', lambda e: errors.append(str(e)))
                await pg.goto(base + page)
                await pg.wait_for_timeout(2500 if page == 'flat.html' else 700)
                got = await pg.evaluate(JS)
                routes = await pg.locator("#atlas-rail a").evaluate_all("links => links.map(a=>a.href)")
                # A missing Watch loader is silent on the map: the globe simply loses
                # playable encounters. Check the actual generated payload before publishing.
                if page in ('flat.html', 'watch.html'):
                    watch = await pg.evaluate("""() => {
                      const scripts = [...document.scripts].map(s => new URL(s.src || location.href, location.href).pathname);
                      const loaders = scripts.filter(s => s.endsWith('/watch-data.js'));
                      const globe = scripts.findIndex(s => s.endsWith('/assets/globe.js'));
                      const films = window.ATLAS_WATCH?.films;
                      return {loaders: loaders.length, films: Array.isArray(films) ? films.length : -1,
                              ordered: globe < 0 || scripts.indexOf(loaders[0]) < globe};
                    }""")
                    if watch['loaders'] != 1 or watch['films'] <= 0 or not watch['ordered']:
                        problems.append(f'{w}px {page}: Watch data missing, duplicated, empty or loaded after globe: {watch}')
                # One figure for the collection on every page that states it (the map's count; tools/pages/works.py).
                # 1 Jan 2027: Languages opens with its own count of languages and no longer states the total.
                if page in ('flat.html', 'themes.html', 'timeline.html') and w == WIDTHS[0][0]:
                    totals[page] = got['total']
                await ctx.close()
                if errors:
                    problems.append(f'{w}px {page}: script error: {errors[0][:160]}')
                if not got['nav'] or not got['more']:
                    problems.append(f'{w}px {page}: header menu missing'); continue
                if w >= 901 and not got['rail']:
                    problems.append(f'{w}px {page}: desktop menu missing'); continue
                if w >= 901:
                    if not 0 < got['rail'][0] < w or not 0 < got['rail'][1] < h:
                        problems.append(f'{w}px {page}: Atlas menu outside viewport')
                    if page=='flat.html':
                        continue  # Explicit legacy workspace keeps its own rail.
                    # 19 Dec 2026: the menu no longer carries Filters or Full map (both are on the Atlas itself); Connect and Search remain in the bar.
                    for query in ('?menu=collection', '?menu=find'):
                        if base + query not in routes:
                            problems.append(f'{w}px {page}: wrong Atlas destination for {query}')
                    if not got['publicBar'] or 'Atlas|Films|Watch|Playlist|About' not in got['railItems']:
                        problems.append(f'{w}px {page}: missing desktop navigation')
                if w < 901 and page != 'flat.html':
                    # 27 Dec 2026: phones wear the Atlas's own bar on every page; the older header stays with the older map.
                    if not got['publicBar'] or not got['mast'] or not got['mast'][0] or not got['mastMenu'] or not got['mastMenu'][0]:
                        problems.append(f'{w}px {page}: phone bar missing'); continue
                    if got['mastWide'] > 0:
                        problems.append(f'{w}px {page}: the page is {got["mastWide"]}px wider than the phone')
                    if phone is None:
                        phone = (page, got); continue
                    for k in ('mast', 'mastMenu'):
                        a, c = phone[1][k], got[k]
                        if abs(a[0] - c[0]) > TOLERANCE or abs(a[1] - c[1]) > TOLERANCE:
                            problems.append(f'{w}px {page}: {k} at {c}, on {phone[0]} at {a}')
                    continue
                if ref is None:
                    ref = (page, got); continue
                if w >= 901:
                    a, c = ref[1]['rail'], got['rail']
                    if abs(a[0] - c[0]) > TOLERANCE or abs(a[1] - c[1]) > TOLERANCE:
                        problems.append(f'{w}px {page}: rail at {c}, on {ref[0]} at {a}')
                    if got['railItems'] != ref[1]['railItems']:
                        problems.append(f'{w}px {page}: rail items differ: {got["railItems"]} vs {ref[1]["railItems"]}')
                for k in ('brand', 'nav', 'more'):
                    a, c = ref[1][k], got[k]
                    if a and c and (abs(a[0] - c[0]) > TOLERANCE or abs(a[1] - c[1]) > TOLERANCE):
                        problems.append(f'{w}px {page}: {k} at {c}, on {ref[0]} at {a}')
                if got['items'] != ref[1]['items']:
                    problems.append(f'{w}px {page}: menu items differ: {got["items"]} vs {ref[1]["items"]}')
            # Separately check the actual public entry at every width. The
            # legacy layout comparison above must not stand in for this check.
            ctx = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce')
            await ctx.route(lambda u: not u.startswith(base.split('/beta')[0]), lambda r: asyncio.ensure_future(r.abort()))
            pg = await ctx.new_page()
            errors = []
            pg.on('pageerror', lambda e: errors.append(str(e)))
            try:
                await pg.goto(base, wait_until='domcontentloaded', timeout=90000)
                await pg.wait_for_function("""window.AtlasGlobe?.active &&
                    document.documentElement.dataset.globeEntry==='ready' &&
                    AtlasGlobe.discovery.publication==='ready' && AtlasGlobe.focus.settled""", timeout=90000)
                # The sources and the Watch list are asked for after the first view (24 Dec 2026): both must arrive, once each,
                # and neither may be loaded before the globe's own code.
                await pg.wait_for_function("!!window.ATLAS_WATCH?.films?.length && AtlasGlobe.focus.settled", timeout=60000)
                entry = await pg.evaluate("""() => {
                    const scripts = [...document.scripts].map(s=>new URL(s.src || location.href, location.href).pathname);
                    const globe = scripts.findIndex(s=>s.endsWith('/assets/globe.js'));
                    const late = ['/atlas-detail.js','/watch-data.js'].map(n=>scripts.flatMap((s,i)=>s.endsWith(n)?[i]:[]));
                    return {public: !!window.AtlasRoute?.globe && !window.AtlasConstellate && !window.AtlasOpenBasemap,
                        legacyNodes: document.querySelectorAll('#atlas,#index,header .constellate-link').length,
                        globe: globe>=0, watch: late.every(i=>i.length===1 && i[0]>globe),
                        route: location.href, landCount: AtlasGlobe.geometryCount};
                }""")
                if not (entry['public'] and entry['globe'] and entry['watch'] and entry['landCount']>0 and
                        entry['legacyNodes']==0 and entry['route']==base):
                    problems.append(f'{w}px public globe: entry contract violated: {entry}')
            except Exception as exc:
                problems.append(f'{w}px public globe: failed to initialize: {str(exc)[:300]}')
            finally:
                await ctx.close()
            if errors:
                problems.append(f'{w}px public globe: script error: {errors[0][:160]}')
        await b.close()
    if len(set(totals.values())) != 1 or '' in totals.values():
        problems.append(f'film total differs between pages (or is missing): {totals}')
    for x in problems:
        print('PROBLEM', x)
    print(f'page check: {len(PAGES)+1} pages x {len(WIDTHS)} widths, {len(problems)} problems')
    sys.exit(1 if problems else 0)

if __name__ == '__main__':
    asyncio.run(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None))
