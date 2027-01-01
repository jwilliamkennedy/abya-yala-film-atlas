#!/usr/bin/env python3
"""The other pages with a keyboard and a screen reader (1 Jan 2027): one h1 and headings in order, every control named, the keyboard never
dropped when the control pressed goes away, and an MLA line that names everyone who directed.
usage, from the repository, with the built beta served: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/pages-keyboard.py"""
import json, os, pathlib
from playwright.sync_api import sync_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
MLA = json.loads((pathlib.Path(__file__).resolve().parents[2] / 'beta/data/index-mla.json').read_text(encoding='utf-8'))
for fid, said in {'FILM-4101': 'Directed by Isis Ahumada and Nelson Omar Aldape Martínez', 'FILM-4506': 'Directed by Adolfo Fierro and Juan Daniel González Trujillo',
                  'FILM-4307': 'Directed by José Eduardo Bravo Macías', 'FILM-2214': 'Co-directed by André Lopes', 'FILM-1605': 'Directed by Isis Ahumada'}.items():
    assert MLA[fid][0] == said, (fid, MLA[fid])
    assert 'Collaborator (Non-Indigenous)' in MLA[fid][2], fid      # the Saved list keeps the label
assert not [f for f, v in MLA.items() if not isinstance(v, str) and '[' in v[0]]

OUTLINE = '''()=>{const seen=e=>e.checkVisibility({visibilityProperty:true})&&!e.closest('[aria-hidden=true]'),h=[...document.querySelectorAll('h1,h2,h3,h4')].filter(seen).map(e=>+e.tagName[1]);
const name=e=>(e.getAttribute('aria-label')||[...(e.labels||[])].map(l=>l.textContent).join('')||e.textContent||e.title).trim();
return {h1:h.filter(n=>n===1).length,skips:h.filter((n,i)=>n>(h[i-1]||0)+1).length,main:document.querySelectorAll('main').length,
 unnamed:[...document.querySelectorAll('a[href],button,input,select,textarea,summary')].filter(e=>seen(e)&&!name(e)).map(e=>e.outerHTML.slice(0,90))}}'''
AT = "()=>{const e=document.activeElement;return e===document.body?'':[e.id,e.className,e.getAttribute('aria-label'),e.textContent.trim().slice(0,60)].join('|')}"
saved = [{'fid': f, 'rid': r, 'title': t, 'year': 2001, 'maker': m, 'page': BASE + f'film/{f}.html', 'watch': '', 'note': ''}
         for f, r, t, m in [('FILM-0247', 'DIR-0059', 'One', 'Alanis Obomsawin'), ('FILM-4101', 'DIR-0001', 'Two', 'Nelson Omar Aldape Martínez'), ('FILM-1605', 'DIR-0002', 'Three', 'Isis Ahumada')]]

with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 1280, 'height': 800}, reduced_motion='reduce')
    c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE.split('/beta/')[0]) else r.abort())
    g = c.new_page(); g.set_default_timeout(60000)
    at = lambda: g.evaluate(AT)
    def press(what, want, key='Enter'):
        g.locator(what).first.focus(); g.keyboard.press(key); g.wait_for_timeout(250)
        assert want in at(), (what, 'leaves the keyboard on', at() or 'nothing')

    g.goto(BASE + 'screening.html'); g.evaluate("v=>localStorage.setItem('atlas-screening-v1',v)", json.dumps(saved))
    for path in ['indexes.html#films', 'indexes.html?view=images#films', 'indexes.html#filmmakers', 'indexes.html#languages', 'watch.html#FILM-0247', 'watch.html?view=az#FILM-0247', 'screening.html',
                 'film/FILM-4101.html', 'maker/DIR-0059.html', 'themes.html', 'themes/water.html', 'timeline.html', 'timeline/1990s.html', 'corrections.html', 'about.html']:
        g.goto('about:blank'); g.goto(BASE + path); g.wait_for_timeout(400); r = g.evaluate(OUTLINE)
        assert r == {'h1': 1, 'skips': 0, 'main': 1, 'unnamed': []}, (path, r)

    # Index: after the last choice is taken off, the keyboard is on the tab; the bar for the films chosen comes before the list
    g.goto(BASE + 'indexes.html?year=1990#films'); g.wait_for_selector('.ix-row')
    press('[data-clear=year]', 'Films')
    press('.ix-choose', 'ix-choose'); g.locator('[data-tick]').nth(2).focus(); g.keyboard.press('Space')
    assert '1 film' in g.inner_text('.ix-pick-bar p')
    assert g.evaluate("()=>!!(document.querySelector('.ix-pick-bar').compareDocumentPosition(document.querySelector('.ix-body'))&4)")
    for _ in range(40):
        g.keyboard.press('Tab')
        assert g.evaluate("()=>{const a=document.activeElement.getBoundingClientRect(),b=document.querySelector('.ix-pick-bar').getBoundingClientRect();return a.bottom<=b.top+1}"), ('under the bar', at())

    # Watch: a film beside the player, a shelf, a country, a letter, a choice taken off
    g.goto(BASE + 'watch.html#FILM-0247'); g.wait_for_selector('#queue-list a')
    name = g.inner_text('#queue-list li:nth-child(2) .t a'); press('#queue-list li:nth-child(2) .t a', name[:50]); assert g.locator('#now-title a').first.inner_text() == name
    press('#next', 'next'); assert g.get_attribute('#now-title', 'aria-live') == 'polite'
    press('.shelf .all', 'v-az'); press('#jump [data-letter]:not(:disabled)', '0s')   # newest first: the headings are decades
    press('#v-browse', 'v-browse'); press('[data-country]', 'v-az'); press('#pick-x', 'v-az')

    # Saved: the keyboard stays with the film moved, goes to the next when one is taken out, and the arrows walk the tabs
    g.goto(BASE + 'screening.html'); g.wait_for_selector('#list li')
    press('[data-down="0"]', 'Move down'); assert g.evaluate('document.activeElement.dataset.down') == '1' and [x['title'] for x in json.loads(g.evaluate("localStorage.getItem('atlas-screening-v1')"))] == ['Two', 'One', 'Three']
    press('[data-rm="2"]', 'Remove'); assert g.evaluate('document.activeElement.dataset.rm') == '1'
    g.on('dialog', lambda d: d.accept()); press('#clear', 'Nothing here yet')
    press('#t-films', 't-views', 'ArrowRight'); assert g.is_visible('#p-views'); press('#t-views', 't-films', 'ArrowLeft')

    # Small links are 24 px to press, whatever they measure on the page
    for path, what in [('film/FILM-0247.html', 'figcaption a'), ('maker/DIR-0059.html', '.crumb a'), ('themes/water.html', 'span.by a'), ('indexes.html', '.mast-search')]:
        g.goto(BASE + path); g.wait_for_selector(what)
        tall = g.evaluate('''s=>{const a=document.querySelector(s);a.scrollIntoView({block:'center'});const r=a.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
          return [-11,11].every(d=>a.contains(document.elementFromPoint(x,y+d)))}''', what)
        assert tall, (path, what)
    b.close()
print('pages-keyboard: passed')
