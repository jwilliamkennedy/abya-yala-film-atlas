"""Connect, second look (1 Jan 2027): two films on one land and on lands side by side, the keyboard's place and what is said,
the help's line, and collaborators named with their label. Serve the site and set ATLAS_QA_BASE, as for atlas-route-browser.py."""
import asyncio
import os
from urllib.parse import urlsplit
from playwright.async_api import async_playwright

BASE = os.environ.get("ATLAS_QA_BASE", "http://127.0.0.1:8985/beta/")
LABEL = "Collaborator (Non-Indigenous)"
ROOT = "document.querySelector('#atlas-home').shadowRoot"

async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        context = await browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        await context.route(lambda u: urlsplit(u).netloc != urlsplit(BASE).netloc, lambda r: r.abort())
        page = await context.new_page()
        home = page.locator("#atlas-home")

        async def open_at(query=""):
            await page.goto("about:blank")
            await page.goto(BASE + query, wait_until="domcontentloaded", timeout=90000)
            await page.wait_for_function("document.documentElement.dataset.atlasHome==='ready'", timeout=90000)

        async def fresh(query):
            await page.evaluate("localStorage.clear()")
            await open_at(query)

        focus = lambda: page.evaluate(f"(e=>e?e.dataset.key||e.className||e.tagName:'')({ROOT}.activeElement)")
        said = lambda: page.evaluate(f"{ROOT}.querySelector('.program-feedback').textContent")
        pins = home.locator(".labels .in-program")
        await open_at()

        # Two films on one land: the name says both, and both stand first in the land's films.
        await fresh("?menu=collection&add=FILM-1605,FILM-4101")
        assert await pins.count() == 1
        name = await pins.get_attribute("aria-label")
        assert "Dicen que yo no lo sé" in name and "Tecuani" in name and await pins.get_attribute("aria-pressed") is None, name
        await pins.focus()
        await page.keyboard.press("Enter")
        first = await home.locator(".land-gallery .land-film").evaluate_all("l=>l.slice(0,2).map(e=>e.getAttribute('aria-pressed')+e.innerText)")
        assert all(v.startswith("true") and LABEL in v for v in first), first
        # Two lands a pixel apart: two names, each pressed by itself, and larger than the others.
        for query in ("FILM-4184,FILM-4495", "FILM-0160,FILM-4172"):
            await fresh("?menu=collection&add=" + query)
            assert await pins.count() == 2
            lands = []
            for i in range(2):
                box = await pins.nth(i).locator("span").bounding_box()
                await page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                lands.append(await home.locator(".land-gallery h2").inner_text())
                await page.keyboard.press("Escape")
            assert lands[0] != lands[1], lands
        size = lambda css: page.evaluate(f"parseFloat(getComputedStyle({ROOT}.querySelector('{css}')).fontSize)")
        assert await size(".labels .in-program span") > await size(".labels>:not(.in-program) span")
        print("LANDS", flush=True)

        # Enter in a frame's search takes the first film, and nothing opens by itself.
        await fresh("?menu=collection&add=FILM-0227")
        await home.locator(".open-frame button").focus()
        await page.keyboard.press("Enter")
        await page.keyboard.type("Fiesta de burla")
        await home.locator(".frame-hits .hit").first.wait_for()
        await page.keyboard.press("Enter")
        await home.locator(".still").nth(1).wait_for()
        assert await home.locator(".pair-editor").count() == 0 and "open=" not in page.url
        last = await focus()
        assert last.startswith("still|") and "Fiesta" in await said(), last
        await page.keyboard.press("ArrowLeft")
        assert await focus() == last and (await said()).startswith("Lo’Hil")
        # The page of two closes onto what opened it: a still, or the button; Clear goes to the heading and says so.
        for start, way in ((".still .face-art", "Escape"), (".see-two", "Enter")):
            await home.locator(start).first.focus()
            was = await focus()
            await page.keyboard.press("Enter")
            await home.locator(".pair-editor").wait_for()
            if way == "Enter":
                await home.locator(".pair-back").focus()
            await page.keyboard.press(way)
            await page.wait_for_function(f"!{ROOT}.querySelector('.pair-editor')")
            await page.wait_for_timeout(100)
            assert await focus() == was, (was, await focus())
        await home.locator(".see-two").press("Enter")
        await home.locator(".pair-editor .keep-clear").press("Enter")
        await page.wait_for_function(f"{ROOT}.activeElement?.tagName==='H2'")
        assert await said() == "Cleared" and await home.locator(".still").count() == 0
        await home.locator(".undo-film").press("Enter")
        assert await home.locator(".still").count() == 2 and await said() == "Undone · Clear"
        print("KEYS", flush=True)

        # Everyone credited, and the label with a collaborator.
        for film in ("FILM-4101", "FILM-4307", "FILM-2214", "FILM-1605"):
            await open_at("?film=" + film)
            assert LABEL in await home.locator("article").inner_text(), film
        await open_at("?film=FILM-4101")
        assert await home.locator("article .crew").inner_text() == "Also credited: Isis Ahumada · " + LABEL
        await fresh("?menu=collection&add=FILM-4101,FILM-4307")
        by = await home.locator(".still .face-by").all_inner_texts()
        assert by == ["Nelson Omar Aldape Martínez\nIsis Ahumada · " + LABEL, "José Eduardo Bravo Macías · " + LABEL], by
        await open_at("?menu=collection&p=r" + "19p35x0" + "1ex3bn0")   # DIR-1645 FILM-4101, DIR-1833 FILM-4307
        rows = await home.locator(".sent li p:first-of-type").all_inner_texts()
        assert rows == by, rows                                  # no land stands beside a collaborator's name
        assert "Rapa Nui" in await home.locator(".sent li").nth(1).inner_text()
        print("CREDITS", flush=True)

        for tongue, words in (("en", "a line joins two films"), ("es", "una línea une dos películas"), ("pt", "uma linha une dois filmes"), ("fr", "une ligne relie deux films")):
            await open_at("?menu=collection&lang=" + tongue)
            await home.locator(".help").click()
            assert words in await home.locator("#how").inner_text(), tongue
        await browser.close()
    print("connect-two: all passed")

asyncio.run(main())
