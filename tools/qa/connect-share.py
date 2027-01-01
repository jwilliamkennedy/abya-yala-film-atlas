"""Connect's waiting frames, the words under a pair, whole pictures, and programmes sent by link (1 Jan 2027).
Serve the site and set ATLAS_QA_BASE, as for atlas-route-browser.py."""
import asyncio
import base64
import json
import os
import re
from urllib.parse import urlsplit, parse_qs
from playwright.async_api import async_playwright

BASE = os.environ.get("ATLAS_QA_BASE", "http://127.0.0.1:8985/beta/")
SAYS = "Press a land on the globe to add a film."
B36 = "0123456789abcdefghijklmnopqrstuvwxyz"

def digits(n, width=3):
    out = ""
    while n:
        n, r = divmod(n, 36)
        out = B36[r] + out
    return out.rjust(width, "0")

def old_link(films, words):
    """A link as the Atlas made them until 31 December 2026: a place in the list of lands, and the words in the query."""
    text = base64.urlsafe_b64encode(json.dumps(words).encode()).decode().rstrip("=")
    return "?menu=collection&p=r" + "".join(digits(d) + digits(f) + str(at) for d, f, at in films) + "." + text

async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        origin, asked = urlsplit(BASE).netloc, []

        async def visitor(width=1440, height=900, edit=None):
            context = await browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
            await context.route(lambda u: urlsplit(u).netloc != origin, lambda r: r.abort())
            if edit:
                async def changed(route):
                    response = await route.fetch()
                    body = await response.text()
                    assert edit[0] in body, edit[0]
                    await route.fulfill(response=response, body=body.replace(*edit))
                await context.route("**/assets/home.js*", changed)
            await context.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>{window.__link=v}}})")
            page = await context.new_page()
            page.on("request", lambda r: asked.append(r.url))
            return page

        async def open_at(page, query=""):
            await page.goto("about:blank")
            await page.goto(BASE + query, wait_until="domcontentloaded", timeout=90000)
            await page.wait_for_function("document.documentElement.dataset.atlasHome==='ready'", timeout=90000)
            return page.locator("#atlas-home")

        async def share(page):
            await page.evaluate("window.__link=''")
            await page.locator("#atlas-home .connect-foot button").filter(has_text="Share").click()
            await page.wait_for_function("window.__link")
            return await page.evaluate("window.__link")

        kept = "JSON.stringify([...Array(localStorage.length)].map((_,i)=>localStorage.key(i)).filter(k=>/^atlas-co/.test(k)).sort().map(k=>[k,localStorage.getItem(k)]))"
        pins = "JSON.stringify(AtlasCollections.current().pins)"
        sent = lambda home: home.locator(".sent h3 a").all_inner_texts()

        # ---- The frames ----
        page = await visitor()
        home = await open_at(page, "?menu=collection")
        frames, field, hits = home.locator(".open-frame"), home.locator(".open-frame input"), home.locator(".frame-hits .hit")
        assert await frames.count() == 2 and await field.count() == 0 and await frames.nth(0).inner_text() == SAYS
        await frames.nth(0).locator("button").focus()
        await page.keyboard.type("xun")                       # typing on a frame begins its search
        await hits.first.wait_for()
        assert await field.input_value() == "xun"
        await page.keyboard.press("Escape")
        assert await field.count() == 0 and await hits.count() == 0 and await frames.nth(0).inner_text() == SAYS
        await page.keyboard.press("Enter")
        await field.fill("Xun Sero")
        await hits.first.wait_for()
        await field.fill("")
        assert await field.count() == 0 and await frames.nth(0).inner_text() == SAYS and page.url.endswith("?menu=collection")
        # A film for the second frame stays there; the next goes before it.
        await frames.nth(1).locator("button").click()
        await field.fill("Tseltal")                           # a land
        await hits.first.wait_for()
        await field.fill("you are on indian land")
        await hits.filter(has_text="You Are on Indian Land").first.click()
        await home.locator(".still").wait_for()
        order = await home.locator(".stills>:is(.still,.open-frame)").evaluate_all("l=>l.map(e=>e.classList[0])")
        assert order == ["open-frame", "still"], order
        await frames.locator("button").click()
        await field.fill("Mariano Estrada")                   # a person
        await hits.filter(has_text="Lo’Hil K’in").first.wait_for()
        await page.keyboard.press("ArrowDown")
        await hits.filter(has_text="Lo’Hil K’in").first.press("Enter")
        await home.locator(".still").nth(1).wait_for()
        assert "Lo’Hil" in await home.locator(".still .face-title").first.inner_text()
        assert await home.locator(".stills>.common").inner_text() == "These two share no theme on record."
        print("FRAMES", flush=True)

        # ---- The words under a pair, and whole pictures ----
        await page.evaluate("localStorage.clear()")
        await open_at(page, "?menu=collection&add=FILM-0227,FILM-1382")
        assert await home.locator(".stills>.common").inner_text() == "No themes are recorded for Stoic Off!!!."
        await page.evaluate("localStorage.clear()")
        await open_at(page, "?menu=collection&add=FILM-0006,FILM-0390")   # a poster, and a wide still
        await home.locator(".see-two").click()
        faces = home.locator(".pair-editor .face-art")
        await page.wait_for_function("[...document.querySelector('#atlas-home').shadowRoot.querySelectorAll('.pair-editor .face-art img')].every(i=>i.complete&&i.naturalWidth)")
        fit = await faces.evaluate_all("l=>l.map(a=>[a.querySelector('img').naturalWidth/a.querySelector('img').naturalHeight,getComputedStyle(a.querySelector('img')).objectFit])")
        assert all((f == "contain") == (r < 1.45) for r, f in fit) and {f for _, f in fit} == {"contain", "cover"}, fit
        assert await home.locator(".pair-editor .common").count() == 1
        print("PAIR", fit, flush=True)

        # ---- Sending: films in the query, words after the #, notes only when asked ----
        await page.evaluate("localStorage.clear()")
        await open_at(page, "?menu=collection&add=FILM-0227,FILM-0390,FILM-0061")
        tick = home.locator(".with-notes input")
        assert not await tick.is_visible()
        await page.evaluate("()=>{const c=AtlasCollections.current();for(const x of c.items){const l=AtlasCatalogue.recordLandReferences(x.record).filter(a=>a.mapped);c.pins[x.id]=l.at(-1).id}AtlasCollections.save()}")
        held = json.loads(await page.evaluate(pins))
        plain = await share(page)
        assert "#" not in plain and all(land in plain for land in held.values()), plain
        await home.locator(".notes textarea").fill("Two rivers.")
        assert await tick.is_visible() and not await tick.is_checked()
        assert await share(page) == plain   # the button says Share again once something changed
        await tick.check()
        full = await share(page)
        assert full.split("#")[0] == plain and "#words=" in full
        print("LINK", full, flush=True)

        # The regression: both titles in order, each with its filmmaker and affiliation, in a fresh phone.
        await page.evaluate("localStorage.clear()")
        await open_at(page, "?menu=collection&add=FILM-0227,FILM-0390")
        pair = await share(page)
        phone = await visitor(390, 844)
        there = await open_at(phone, pair[len(BASE):])
        assert await sent(there) == ["You Are on Indian Land", "Lo’Hil K’in (Fiesta de burla)"]
        rows = await there.locator(".sent li").all_inner_texts()
        assert "Mike Kanentakeron Mitchell" in rows[0] and "Kanien" in rows[0] and "Mariano Estrada" in rows[1] and "Tseltal" in rows[1], rows

        # The words reach the reader and no server, and stay in the address; a list of lands in another order changes nothing.
        other = await visitor(edit=("const refs=f=>(index.refs.get(f.id)||[])", "const refs=f=>(index.refs.get(f.id)||[]).slice().reverse()"))
        asked.clear()
        reader = await open_at(other, full[len(BASE):])
        assert len(await sent(reader)) == 3 and await reader.locator(".lede").inner_text() == "Two rivers."
        words = full.split("#words=")[1]
        assert other.url.endswith("#words=" + words) and not any(words in u.split("#")[0] for u in asked)
        await reader.locator("button").filter(has_text="Make it yours").click()
        await reader.locator(".still").nth(2).wait_for()
        assert json.loads(await other.evaluate(pins)) == held and "#" not in other.url
        print("LANDS", held, flush=True)

        # ---- A link opened changes nothing of the reader's own until it is taken ----
        await page.evaluate("localStorage.clear()")
        await open_at(page, "?menu=collection&add=FILM-0390")
        await home.locator(".notes textarea").fill("Mine.")
        await home.locator(".drawer .keep-save").click()
        await home.locator(".notes textarea").fill("Mine, later.")
        mine = await page.evaluate(kept)
        weave = base64.urlsafe_b64encode(json.dumps({"version": 2, "weave": {"id": "sent", "name": "Sent", "note": "Theirs.", "items": [
            {"type": "film", "record": "DIR-0292", "film": "FILM-0227", "title": "You Are on Indian Land", "maker": "Mike Kanentakeron Mitchell", "year": "1969"}]}}).encode()).decode().rstrip("=")
        old = old_link([(292, 227, 1), (1031, 2333, 0)], ["An old one", "Old words.", "A question?"])
        for query in (full[len(BASE):], old, "#weave=" + weave):
            await open_at(page, query)
            await home.locator(".sent li").first.wait_for()
            assert await page.evaluate(kept) == mine, query
            if query == old:
                # An old link opens as before; a second record of a film opens by its own number.
                assert await home.locator(".sent-title").inner_text() == "An old one" and await home.locator(".lede").inner_text() == "Old words."
                assert "A question?" in await home.locator(".asked").inner_text()
                assert await sent(home) == ["You Are on Indian Land", "Rukuñambi, Tangua benache (Camino viejo)"]
                second = await page.evaluate("AtlasCatalogue.recordLandReferences('DIR-0292').filter(a=>a.mapped)[1].name")
                assert second.split(" (")[0] in await home.locator(".sent li").first.inner_text(), second
            await open_at(page, "?menu=collection")
            assert await home.locator(".notes textarea").input_value() == "Mine, later." and await home.locator(".still").count() == 1
            assert await page.evaluate(kept) == mine
        await open_at(page, full[len(BASE):])
        await home.locator("button").filter(has_text="Make it yours").click()
        await home.locator(".still").nth(2).wait_for()
        assert await page.evaluate(kept) != mine
        print("OPENED_NOT_TAKEN", flush=True)
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
