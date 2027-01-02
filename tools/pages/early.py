#!/usr/bin/env python3
"""The week's first film, ready before the Atlas is (27 Dec 2026).
Opens the served beta for this week and the next seven (?programme=N) and keeps the film panel as the home draws it, with the
count of films, as beta/data/early/<week>.html: about 1 KB on the wire. The script at the foot of beta/index.html stands it beside
the picture of the globe while the page loads. The weeks made are named in index.html's atlas-early tag, so a week with no file is
never asked for. Run it after every rebuild (tools/rebuild_pages.sh does), and at least once in eight weeks.
usage: python3 tools/pages/early.py http://127.0.0.1:8765/beta/index.html beta [chromium path]"""
import os, re, sys, time
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright

WEEKS = 8
FIRST = 1797206400  # Monday 14 Dec 2026, 00:00 UTC: the week 0 of programme() in assets/home.js

TAKE = """()=>{
 const root=document.querySelector('#atlas-home').shadowRoot,article=root.querySelector('article').cloneNode(true),got=AtlasDesktop.programme();
 for(const img of article.querySelectorAll('img'))img.removeAttribute('loading');
 // What a visitor adds or presses is not part of the page.
 article.querySelectorAll('.ribbon').forEach(e=>e.setAttribute('aria-pressed','false'));
 article.dataset.film=got.films[0].id;
 return {week:got.week,title:got.films[0].title,shown:article.querySelector('h1').textContent.trim(),playing:article.querySelector('.play').textContent,
  html:root.querySelector('.count').outerHTML+'\\n'+article.outerHTML+'\\n'}}"""


def main():
    url, base = sys.argv[1], sys.argv[2]
    folder = os.path.join(base, 'data', 'early')
    now = max(0, int((time.time() - FIRST) // 604800))
    made = {}
    with sync_playwright() as p:
        b = p.chromium.launch(**({'executable_path': sys.argv[3]} if len(sys.argv) > 3 else {}), args=['--no-sandbox'])
        # Reduced motion: the programme stands on its first film and does not play.
        c = b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce', locale='en-US')
        c.route(lambda u: not u.startswith(urljoin(url, '/')), lambda r: r.abort())
        for week in range(now, now + WEEKS):
            pg = c.new_page()
            pg.goto(urljoin(url, './') + f'?programme={week}', wait_until='domcontentloaded')
            pg.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&document.querySelector('#atlas-home').shadowRoot.querySelector('.picture img').getAttribute('src')", timeout=90000)
            # the pages it is cited from come a moment later; with them here, the panel does not move when the home takes over
            pg.wait_for_function("!document.querySelector('#atlas-home').shadowRoot.querySelector('.source').hidden", timeout=60000)
            got = pg.evaluate(TAKE)
            assert got['week'] == week and got['title'] == got['shown'] and got['playing'].startswith('Play · 1 '), got
            made[week] = got
            pg.close()
        b.close()
    os.makedirs(folder, exist_ok=True)
    for name in os.listdir(folder):
        if re.fullmatch(r'\d+\.html', name):
            os.remove(os.path.join(folder, name))
    for week, got in made.items():
        with open(os.path.join(folder, f'{week}.html'), 'w', encoding='utf-8') as f:
            f.write(got['html'])
        print(week, got['title'], len(got['html']))
    page = os.path.join(base, 'index.html')
    s = open(page, encoding='utf-8').read()
    s, n = re.subn(r'(<meta name="atlas-early" content=")[^"]*(">)', rf'\g<1>{now}-{now + WEEKS - 1}\2', s)
    assert n == 1, 'index.html has no atlas-early tag'
    open(page, 'w', encoding='utf-8').write(s)


if __name__ == '__main__':
    main()
