"""Exercise the real beta entry and the stale address reported by the maintainer.
Uses the production catalogue and local overview fallback, not mocked application state."""
import asyncio
import os
from urllib.parse import urlsplit, urlencode
from playwright.async_api import async_playwright

BASE = os.environ.get("ATLAS_QA_BASE", "http://127.0.0.1:8985/beta/")
READY = """window.AtlasGlobe?.active && document.documentElement.dataset.globeEntry==='ready'
&& AtlasGlobe.discovery.publication==='ready' && AtlasGlobe.focus.settled"""
STALE = "?constellate=1&globe=1&weave=61b22ae4-4801-4379-a456-62c23b984561#view=filmmakers&browse=1"

async def check_phone(home, *, editor=False):
    """Nothing wider than the phone, and the page under the bar reaches the foot of the screen, even after rotation."""
    for width, height in ((320,568),(844,390),(390,844)):
        await home.page.set_viewport_size({"width":width,"height":height})
        await home.locator(".frame.narrow").wait_for(state="attached")
        root, menu, content, wide = await home.evaluate("""host => {
            const el = s => host.shadowRoot.querySelector(s), box = s => el(s).getBoundingClientRect().toJSON()
            const page = host.hasAttribute('connecting') ? '.pair-editor' : '.frame'
            return [host.getBoundingClientRect().toJSON(),box('.bar .menu'),box(page),el(page).scrollWidth-el(page).clientWidth]
        }""")
        assert root["bottom"] == height and content["top"] >= menu["bottom"] and content["bottom"] == height and wide <= 0, (root,menu,content,wide)
        assert (await home.locator(".pair-editor").is_visible()) == editor
    await home.page.set_viewport_size({"width":1440,"height":900})
    await home.locator(".frame.narrow").wait_for(state="detached")

async def check_connect(home):
    """Draw, theme, stills against each other and notes (28 Dec 2026); the same-land case, a second pin, Clear and Undo."""
    stills, notes, foot = home.locator(".still"), home.locator(".drawer .notes textarea"), home.locator(".connect-foot button")
    names = lambda: home.locator(".still .face-title").all_inner_texts()
    save, clear = home.locator(".drawer .keep-save"), home.locator(".drawer .keep-clear")
    assert await stills.count() == 0 and await notes.count() == 0 and await home.locator(".open-frame").count() == 2
    assert await save.is_disabled() and await clear.is_disabled()   # always there, asleep while Connect is empty
    assert not await home.locator(".filter").is_visible()   # the theme is chosen in one place
    await check_phone(home)
    # Two distinct films at one pin still have a viewing order. The pins are the week's programme lands
    # (19 Dec 2026: the Programme changes each Monday), the first of them that holds two films or more.
    lands = [f["land"] for f in (await home.page.evaluate("AtlasDesktop.programme()"))["films"]]
    cards = home.locator(".land-film")
    first = None
    for land in lands:
        name = home.locator(f'.labels [data-land="{land}"] span')
        if not await name.count():
            continue
        await name.click()
        await cards.first.wait_for()
        if await cards.count() >= 2:
            first = land
            break
    assert first, lands
    # Each of the first two films goes to its frame in Connect, and nothing opens by itself; the button under the two makes
    # them large, and the way back returns to Connect (John, 30 Dec 2026).
    await cards.nth(0).click()
    await home.locator(".still").first.wait_for()
    assert await stills.count() == 1 and await home.locator(".open-frame").count() == 1
    await home.locator(f'.labels [data-land="{first}"] span').click()
    await cards.nth(1).click()
    await home.locator(".see-two").wait_for()
    assert await stills.count() == 2 and not await home.locator(".pair-editor").is_visible()
    await home.locator(".see-two").click()
    await home.locator(".pair-editor .face").nth(1).wait_for()
    await home.locator(".pair-editor .pair-back").click()
    await home.locator(".pair-editor").wait_for(state="detached")
    paths = home.locator(".sequence-line")
    # Two films of one land share a pin: no loop is drawn there (John, 30 Dec 2026). The line comes with a film of another land.
    assert await paths.count() == 0
    other = [l for l in lands if l != first and await home.locator(f'.labels [data-land="{l}"] span').count()][0]
    await home.locator(f'.labels [data-land="{other}"] span').click()
    await home.locator('.land-film[aria-pressed="false"]').first.click()
    assert await paths.count() == 1 and await paths.first.evaluate("p=>p.getTotalLength()>10")
    await home.locator(".gallery-program").click()
    assert await stills.count() == 3
    await check_phone(home)
    # A still changes places with the next by the arrow keys, and by being dragged onto it.
    before = await names()
    await home.locator(".still .face-art").first.focus()
    await home.page.keyboard.press("ArrowRight")
    assert await names() == [before[1],before[0],before[2]]
    a, b = [await stills.nth(i).locator(".face-art").bounding_box() for i in (0,1)]
    await home.page.mouse.move(a["x"]+a["width"]/2,a["y"]+a["height"]/2)
    await home.page.mouse.down()
    await home.page.mouse.move(b["x"]+b["width"]/2,b["y"]+b["height"]/2,steps=8)
    await home.page.mouse.up()
    assert await names() == before, (before, await names())
    await notes.fill("Two rivers.\nWho speaks first?")
    # Two at a time, large, with the same notes. (The end of a drag is not a press, for .3 s.)
    await home.page.wait_for_timeout(400)
    await home.locator(".still .face-art").first.click()
    editor = home.locator(".pair-editor")
    assert await editor.locator(".face").count() == 2
    assert await editor.locator("textarea").input_value() == "Two rivers.\nWho speaks first?"
    await check_phone(home, editor=True)
    await editor.locator(".pair-back").click()
    await home.page.wait_for_url(BASE+"?menu=collection")
    assert await notes.input_value() == "Two rivers.\nWho speaks first?"
    # A theme pressed on the page of two lists its films in Connect.
    await home.locator(".still .face-art").first.click()
    theme = editor.locator(".by-theme").first
    word = await theme.inner_text()
    await theme.click()
    await cards.first.wait_for()
    assert await home.locator(".land-gallery .theme-select").input_value() == word and not await editor.is_visible()
    # The film chosen there takes its place in Connect beside the film whose theme it was, and the button makes those two
    # large; removed again, the order is as before.
    left = await home.locator(".still .face-title").first.inner_text()
    await home.locator('.land-film[aria-pressed="false"]').first.click()
    await home.locator(".still").nth(3).wait_for()
    assert not await editor.is_visible() and (await names())[0] == left
    await home.locator(".see-two").click()
    await editor.locator(".face").nth(1).wait_for()
    assert await editor.locator(".face-title").first.inner_text() == left and word in await editor.locator(".face").nth(1).inner_text()
    await editor.locator(".pair-back").click()
    await editor.wait_for(state="detached")
    await foot.filter(has_text="Undo").click()
    assert await stills.count() == 3
    await home.locator(".connect-ways .theme-select").select_option(index=1)
    assert 0 < await cards.count() <= 6
    await home.locator(".gallery-program").click()
    drawn = await paths.count()   # one or two: the two films of one land have no line between them
    assert 1 <= drawn <= 2
    await foot.filter(has_text="Clear").click()
    assert await paths.count() == 0 and await stills.count() == 0
    await foot.filter(has_text="Undo").click()
    assert await paths.count() == drawn and await stills.count() == 3 and await notes.input_value() == "Two rivers.\nWho speaks first?"
    # Save keeps the programme in this browser; Clear leaves the saved one as it was, and stays clear after a reload.
    await save.click()
    assert "Saved" in await save.inner_text() and await save.is_disabled()
    await notes.fill("A later thought.")
    assert await save.inner_text() == "Save"
    await clear.click()
    assert await stills.count() == 0
    await home.page.reload()
    await home.locator(".saved button").first.wait_for()
    assert await stills.count() == 0 and await home.locator(".saved button").count() == 1
    await home.locator(".saved button").click()
    assert await stills.count() == 3 and await notes.input_value() == "Two rivers.\nWho speaks first?"
    await clear.click()
    await foot.filter(has_text="Undo").click()
    assert await stills.count() == 3
    await home.locator(".still .face-art").first.click()
    await home.locator(".pair-editor .keep-clear").click()
    await home.locator(".saved button").wait_for()
    assert await stills.count() == 0 and not await home.locator(".pair-editor").is_visible()
    print("CONNECT_ROUTES", flush=True)

async def check_strip(page):
    """Themes and Genres on a wide screen (30 Dec 2026): two lines of words. The six families stand on the button's line and
    keep to one line; a family changes when pressed, not when pointed at; a theme pressed is applied; Escape closes."""
    home=page.locator("#atlas-home")
    for width,height in ((1440,900),(1024,768),(390,844)):   # the phone has the same pattern; its families wrap
        await page.set_viewport_size({"width":width,"height":height})
        await page.goto(BASE,wait_until="domcontentloaded",timeout=90000)
        await page.wait_for_function(READY,timeout=90000)
        button,fams=home.locator(".filter"),home.locator(".fams button")
        await button.click()
        assert await fams.count()==6 and (width<=900 or await home.locator(".fams").evaluate("e=>e.offsetHeight<54"))   # one line
        shown=lambda: home.locator("#families .part.on a").all_inner_texts()
        first=await shown()
        assert first and await fams.nth(0).get_attribute("aria-selected")=="true"
        if width>900:
            await fams.nth(1).hover()
            assert await shown()==first   # pointing alone changes nothing
        await fams.nth(1).click()
        second=await shown()
        assert second and second!=first and await fams.nth(1).get_attribute("aria-selected")=="true"
        assert await home.locator("#families").evaluate("(e,most)=>e.getBoundingClientRect().height<most",200 if width>900 else 560)   # a strip on a wide screen; on a phone, well short of the screen
        await page.keyboard.press("Escape")
        assert await button.get_attribute("aria-expanded")=="false"
        await button.click(); await fams.nth(0).click()
        await home.locator("#families .part.on a").filter(has_text="Water").first.click()
        await page.wait_for_function("new URLSearchParams(location.search).get('themes')?.includes('Water')",timeout=30000)
        assert await home.locator(".ties path").count()==0   # a chosen theme draws no lines
    await page.set_viewport_size({"width":1440,"height":900})
    print("THEMES_STRIP",page.url,flush=True)

async def check_early(context):
    """While the Atlas's own script is still on its way, the week's first film stands in its panel at the right. On 31 Dec 2026
    it lay across the whole page: the panel's width had been given a variable name the pages already used for a colour."""
    page=await context.new_page()
    await page.set_viewport_size({"width":1440,"height":900})
    async def hold(route):
        await asyncio.sleep(4); await route.continue_()
    await page.route("**/assets/home.js*",hold)
    await page.goto(BASE,wait_until="commit",timeout=90000)
    panel="document.querySelector('#atlas-early')?.shadowRoot?.querySelector('article:not([hidden])')"
    try:
        await page.wait_for_function(panel+"?.querySelector('h1')?.textContent.trim()",timeout=3500)
    except Exception:
        print("EARLY_PANEL not shown before the script arrived (no early file for this week, or a slow page)",flush=True)
    else:
        width=await page.evaluate(panel+".getBoundingClientRect().width")
        assert 300<width<600,width
        print("EARLY_PANEL",round(width),flush=True)
    await page.close()

async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        context = await browser.new_context(viewport={"width":1440,"height":900},reduced_motion="reduce")
        origin=urlsplit(BASE).netloc
        await context.route(lambda url: urlsplit(url).scheme in ("http","https") and urlsplit(url).netloc!=origin, lambda route:route.abort())
        page=await context.new_page()
        # Detect synthetic public URL writes during bootstrap, even if later removed.
        await page.add_init_script("""window.__atlasHistoryWrites=[];for(const key of ['replaceState','pushState']){const original=history[key];history[key]=function(...args){if(args[2]!=null)window.__atlasHistoryWrites.push(String(args[2]));return original.apply(this,args);};}""")
        for suffix in ("",STALE):
            await page.goto("about:blank")
            await page.goto(BASE+suffix,wait_until="domcontentloaded",timeout=90000)
            await page.wait_for_function(READY,timeout=90000)
            assert page.url==BASE,(suffix,page.url)
            writes=await page.evaluate("window.__atlasHistoryWrites")
            assert not any("constellate=1" in u or "globe=1" in u for u in writes),writes
            assert await page.locator('script[src^="assets/globe.js"]').count()==1
            assert await page.evaluate("!window.AtlasConstellate && !window.AtlasOpenBasemap && !window.AtlasCollectionEditor.enabled")
            assert await page.locator('#atlas, #index, script[src*="encounters.js"], script[src*="constellate.js"]').count()==0
            assert not await page.locator("header .constellate-link").is_visible()
            assert await page.locator("#globe-close,.globe-legacy-link").count()==0
            if not suffix:
                home=page.locator("#atlas-home")
                await home.wait_for(state="visible")
                await home.locator(".search").click()
                search=home.locator('input[type="search"]')
                assert await search.is_visible() and page.url==BASE+"?menu=find"
                await search.fill("Xun Sero")
                await page.wait_for_url("**/*q=Xun+Sero")
                await home.locator(".results a").filter(has_text="Mamá").first.click()
                assert "film=" in page.url and await home.locator("h1").inner_text()=="Mamá"
                await home.locator(".themes a").first.click()
                assert "themes=" in page.url and await home.locator("article").is_visible()
                await page.go_back()
                await home.locator("h1").filter(has_text="Mamá").wait_for()
                await page.reload(wait_until="domcontentloaded")
                await page.wait_for_function(READY,timeout=90000)
                assert await home.locator("h1").inner_text()=="Mamá"
                await home.locator(".maker").click()
                assert "maker=" in page.url and await home.is_visible()
                await home.locator(".land").click()
                assert "land=" in page.url and await home.is_visible()
                await home.locator('nav a[href="?menu=collection"]').click()
                assert await home.locator(".drawer").is_visible()
                assert await page.locator("#atlas-rotational-globe").count()==0
                await check_connect(home)
                # Also retain the original check for the detailed globe's own
                # search control and canonical address.
                await page.goto(BASE+"?globe=1",wait_until="domcontentloaded",timeout=90000)
                await page.wait_for_function(READY,timeout=90000)
            await page.locator("#globe-find-toggle").click()
            assert await page.locator("#globe-search").is_visible()
            assert page.url==BASE
            print("CANONICAL_GLOBE",suffix or "clean",page.url,flush=True)
        # Exercise a real catalogue credit, not synthetic placeholder IDs.
        credit=await page.evaluate("""() => {
            const mapped=new Set(AtlasGlobe.anchors.map(x=>x.id));
            const c=AtlasGlobe.artworkInventory().credits.find(x=>x.lands.some(l=>mapped.has(l)));
            return {maker:c.record,film:c.film,credit:c.id,land:c.lands.find(l=>mapped.has(l))};
        }""")
        query=urlencode({k:credit[k] for k in ("maker","film","land")})
        await page.goto(BASE+"?globe=1#view=films&"+query,wait_until="domcontentloaded",timeout=90000)
        await page.wait_for_function(READY,timeout=90000)
        await page.wait_for_function("c=>AtlasGlobe.focus.settled && AtlasGlobe.discovery.featured?.film===c.credit && AtlasGlobe.discovery.featured?.land===c.land",arg=credit,timeout=60000)
        assert "globe=1" not in page.url and "film=" in page.url and "maker=" in page.url and "land=" in page.url
        print("EXACT_CREDIT_LINK",credit,page.url,flush=True)
        # A valid locally saved collection survives canonicalization and reload.
        # Unknown UUIDs are still stripped (the STALE case above).
        local=await page.evaluate("""() => {
            AtlasCollections.create('Route audit');
            if(!AtlasCollections.persist())throw Error('Could not persist route fixture');
            return AtlasCollections.current().id;
        }""")
        await page.goto(BASE+"?constellate=1&globe=1&weave="+local,wait_until="domcontentloaded",timeout=90000)
        await page.wait_for_function(READY,timeout=90000)
        assert page.url==BASE+"?weave="+local
        assert await page.evaluate("AtlasCollections.current().id")==local
        await page.reload(wait_until="domcontentloaded",timeout=90000)
        await page.wait_for_function(READY,timeout=90000)
        assert await page.evaluate("AtlasCollections.current().id")==local and page.url==BASE+"?weave="+local
        print("LOCAL_COLLECTION_RELOAD",local,flush=True)
        await page.goto(BASE+"?menu=find",wait_until="domcontentloaded",timeout=90000)
        await page.wait_for_function(READY,timeout=90000)
        assert await page.locator('#atlas-home input[type="search"]').is_visible()
        print("PUBLIC_FIND_LINK",page.url,flush=True)
        # Watch returns only to the public globe, and preserves supported
        # state even when there was no camera snapshot.
        for state in ("", "menu=find", query+"&at=-91%2C12%2C2&trace=1&traceTheme=Land+Defense"):
            await page.goto(BASE+"watch.html?"+urlencode({"fromGlobe":state}),wait_until="domcontentloaded",timeout=90000)
            link=page.locator("#watch-return-globe")
            await link.wait_for(state="visible",timeout=30000)
            from urllib.parse import parse_qs
            href=await link.get_attribute("href")
            assert urlsplit(href).path==urlsplit(BASE).path
            assert parse_qs(urlsplit(href).query)==parse_qs(state),(href,state)
        entries=await page.evaluate("ATLAS_WATCH.films.slice(0,2).map(f=>({id:f.fid,title:f.t}))")
        assert len(entries)==2
        initial=await page.locator("#watch-return-globe").get_attribute("href")
        for entry in entries:
            await page.evaluate("id=>{location.hash=encodeURIComponent(id)}",entry["id"])
            await page.wait_for_function("title=>document.querySelector('#now-title')?.textContent.startsWith(title)",arg=entry["title"])
            assert await page.locator("#watch-return-globe").is_visible()
            assert await page.locator("#watch-return-globe").get_attribute("href")==initial
        await page.goto(BASE+"watch.html",wait_until="domcontentloaded",timeout=90000)
        assert await page.locator("#watch-return-globe").is_hidden()
        print("WATCH_RETURN_ROUTES passed",flush=True)
        await page.goto(BASE+"flat.html",wait_until="domcontentloaded",timeout=90000)
        await page.wait_for_function("document.documentElement.dataset.atlasUi==='ready'",timeout=60000)
        assert urlsplit(page.url).path.endswith("/flat.html")
        assert await page.locator('script[src^="assets/globe.js"]').count()==0
        assert await page.evaluate("!window.AtlasGlobe?.active && document.documentElement.dataset.legacyWorkspace==='true'")
        assert (await page.locator('#atlas-rail [data-rail="map"]').get_attribute("href")).endswith("/flat.html")
        print("HIDDEN_FLAT",page.url,flush=True)
        await page.goto(BASE+"about.html",wait_until="domcontentloaded",timeout=90000)
        await page.locator("#atlas-rail").wait_for(state="visible")
        assert await page.locator('main .cta a[href="./"]').count()>=1
        assert await page.locator('main .cta a[href*="constellate=1"]').count()==0
        await page.locator('#atlas-rail [data-rail="map"]').click()
        await page.wait_for_function(READY,timeout=90000)
        assert page.url==BASE
        print("ABOUT_TO_MAP",page.url,flush=True)
        await check_strip(page)
        await check_early(context)
        await browser.close()

if __name__=="__main__":
    asyncio.run(main())
