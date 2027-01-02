#!/usr/bin/env python3
"""A film's page, a filmmaker's page, Themes and the correction form in French (1 Jan 2027): roles, "avec" and "et", theme names from
assets/theme-names.js with English addresses, 5 065 and "1er janvier 2027", the form's choices shown in French and sent in English.
English keeps its own wording. usage, with the built beta served: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/french-record-pages.py"""
import os, re
from playwright.sync_api import sync_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
WORDS = "()=>{const w=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT),o=[];let n;while((n=w.nextNode()))if(!n.parentElement.closest('script,style'))o.push(n.nodeValue.trim());return o.filter(Boolean)}"
with sync_playwright() as p:
    b = p.chromium.launch()
    def opened(lang, path):
        c = b.new_context(viewport={'width': 1280, 'height': 800})
        c.add_init_script(f"localStorage.setItem('atlas-ui-lang','{lang}')")
        c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE.split('/beta/')[0]) else r.abort())
        g = c.new_page(); g.set_default_timeout(60000); g.goto(BASE + path); g.wait_for_timeout(1200)
        return c, g
    c, g = opened('fr', 'film/FILM-0227.html'); words = g.evaluate(WORDS)
    assert 'Réalisation' in words and 'avec' in words and 'et' in words, words[:40]
    assert not {'with', 'and', 'Director', 'Borders'} & set(words), words
    assert 'Frontières' in words and any(w.startswith('· générique') for w in words), words
    assert g.locator('.themes a').first.get_attribute('href').endswith('themes/borders.html')
    assert re.fullmatch(r'Mis à jour le (1er|[2-9]|[12]\d|3[01]) \S+ \d{4}', g.inner_text('[data-updated]')), g.inner_text('[data-updated]')
    assert g.inner_text('.people a') == 'Mike Kanentakeron Mitchell' and 'Accessed' in g.inner_text('.cite p')   # names and the MLA line are left alone
    c.close()
    c, g = opened('fr', 'maker/DIR-0292.html'); words = g.evaluate(WORDS)
    assert 'Coréalisation' in words and 'avec' in words and '(Peuple),' in words and 'Court métrage' in words, words[:40]
    assert not {'with', 'Co-director', 'Short', '(People),'} & set(words), words
    c.close()
    c, g = opened('fr', 'themes/water.html')
    assert g.inner_text('main h1') == 'Eau' and g.title().startswith('Eau · ') and g.inner_text('.facet-bar .all') == 'Tous les thèmes'
    assert re.fullmatch(r'\d+ à regarder', g.inner_text('.watch-theme')) and g.inner_text('.decades .d >> nth=0') == '1920'
    assert g.locator('.decades a.col').first.get_attribute('title').startswith(('1 film dans les années', '2 films dans les années'))
    c.close()
    c, g = opened('fr', 'themes.html'); lead = g.inner_text('main .who >> nth=0')
    assert re.search(r'\d\u202f\d{3} des \d\u202f\d{3} films', lead) and not re.search(r'\d,\d{3}', lead) and lead.startswith('À ce jour, ') and lead.endswith(' films sont rattachés à un thème.'), lead
    c.close()
    c, g = opened('fr', 'corrections.html?about=Test&kind=geographic%20visibility')
    assert g.input_value('#kind') == 'Change geographic visibility' and g.evaluate("document.querySelector('#kind').selectedOptions[0].text") == 'Modifier la visibilité géographique'
    assert g.locator('#visibility-field').is_visible() and g.inner_text('#send') == 'Envoyer la demande'
    g.click('#copy'); assert g.inner_text('#copied') == 'Décrivez votre préoccupation ou la modification demandée.', g.inner_text('#copied')
    c.close()
    c, g = opened('en', 'themes/water.html')
    assert g.inner_text('main h1') == 'Water' and g.inner_text('.decades .d >> nth=0') == '1920s' and g.inner_text('.watch-theme').startswith('Watch ')
    assert re.fullmatch(r'Updated \d{1,2} [A-Z][a-z]+ \d{4}', g.inner_text('[data-updated]')), g.inner_text('[data-updated]')
    c.close(); b.close()
print('french-record-pages: passed')
