"""The names decided on 1 January 2027, on every menu, in four languages: Films (was Index) with "All films" first in its menu,
Playlist (was Connect), Topics (was Themes), Genre (was Form), Data Ethics (was Data and CARE). Reads the top bar, the section
menu, every dropdown's label and first line, the label before a film's topics, the foot, About's menu, Saved and the tab's title;
then looks through every short interface word for an old name, or for a new one left in English in another language.
About's own section "Connect" is John's text and is left alone. Prints every difference and exits 1 if there is one.
usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/new-names.py [en es pt fr]"""
import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/')
LANGS = ['en', 'es', 'pt', 'fr']
W = {  # [en, es, pt, fr]
    'Atlas': ['Atlas', 'Atlas', 'Atlas', 'Atlas'], 'Films': ['Films', 'Películas', 'Filmes', 'Films'], 'Watch': ['Watch', 'Ver', 'Assistir', 'Regarder'],
    'Playlist': ['Playlist', 'Playlist', 'Playlist', 'Liste de lecture'], 'About': ['About', 'Acerca de', 'Sobre', 'À propos'],
    'All films': ['All films', 'Todas las películas', 'Todos os filmes', 'Tous les films'], 'Filmmakers': ['Filmmakers', 'Cineastas', 'Cineastas', 'Cinéastes'],
    'Languages': ['Languages', 'Lenguas', 'Línguas', 'Langues'], 'Topics': ['Topics', 'Temas', 'Temas', 'Thèmes'], 'Timeline': ['Timeline', 'Cronología', 'Linha do tempo', 'Chronologie'],
    'Topic': ['Topic', 'Tema', 'Tema', 'Thème'], 'All topics': ['All topics', 'Todos los temas', 'Todos os temas', 'Tous les thèmes'],
    'Genre': ['Genre', 'Género', 'Gênero', 'Genre'], 'All genres': ['All genres', 'Todos los géneros', 'Todos os gêneros', 'Tous les genres'],
    'All decades': ['All decades', 'Todas las décadas', 'Todas as décadas', 'Toutes les décennies'],
    'Data Ethics': ['Data Ethics', 'Ética de datos', 'Ética de dados', 'Éthique des données'],
    'Topics and Genres': ['Topics and Genres', 'Temas y géneros', 'Temas e gêneros', 'Thèmes et genres'],
    'Choose by topic': ['Choose by topic', 'Elegir por tema', 'Escolher por tema', 'Choisir par thème'],
    'Add to Playlist': ['Add to Playlist', 'Añadir a Playlist', 'Adicionar à Playlist', 'Ajouter à la liste de lecture'],
}
OLD = ['Index', 'Índice', 'Connect', 'Conectar', 'Connecter', 'Themes', 'Theme', 'Form', 'Forma', 'Forme', 'All forms', 'Todas las formas', 'Todas as formas',
       'Toutes les formes', 'Map and Connect', 'Data and CARE', 'Datos y CARE', 'Dados e CARE', 'Données et CARE']
ENGLISH = ['Topics', 'Topic', 'All topics', 'Data Ethics', 'All genres', 'All decades', 'All films', 'Load more', 'Watch: all', 'Topics and Genres', 'Choose by topic', 'Add to Playlist', 'Send to Playlist']
# Every short word of the interface: links, buttons, menu lines and their group labels, labels, headings, and what is said aloud or on hover.
# Names and titles from the atlas are not interface words. On the home only the Atlas itself is read (the older map under it is never shown).
WORDS = """(home)=>{const out=[],own='cite,[translate=no],.film-link,.ix-row,.card,.reel,.results,.pstrip,.face-title,.labels,.people,.films,blockquote,figcaption,.cited,.bib';
 const say=(s,e)=>{s=(s||'').replace(/\\s+/g,' ').replace(/ \\([\\d,.\\u202f\\u00a0 ]+\\)$/,'').trim();if(s&&s.length<=40)out.push([s,e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\\s+/)[0]:'')])};
 const go=root=>{for(const e of root.querySelectorAll('*')){
   if(e.shadowRoot)go(e.shadowRoot);
   if(e.closest(own)||(e.closest('main')&&e.closest('.contents,.contents-wrap,#constellate')))continue;
   if(e.matches('a,button,summary,option,label,dt,b,h1,h2,h3,small,span')&&!e.children.length)say(e.textContent,e);
   if(e.matches('optgroup'))say(e.label,e);
   for(const a of ['aria-label','title','placeholder'])if(e.hasAttribute(a))say(e.getAttribute(a),e);
 }};
 go(home?document.querySelector('#atlas-home').shadowRoot:document.body);out.push([document.title.split(' · ')[0],'title']);return out}"""
READ = """(home)=>{const R=home?document.querySelector('#atlas-home').shadowRoot:document,t=s=>[...R.querySelectorAll(s)].map(e=>e.textContent.replace(/\\s+/g,' ').trim()).filter(Boolean),
  sel=[...R.querySelectorAll('select')].filter(e=>e.id!=='ui-lang'&&!e.closest('.lang,.rail-lang,.mast-language')).map(e=>({key:e.dataset.key||e.id||e.name||e.className,aria:e.getAttribute('aria-label')||'',first:e.options[0]?e.options[0].textContent.trim():''}));
  return {title:document.title,rail:[...new Set(t('#atlas-rail .rail-item .full'))],bar:t('.bar nav a').map(s=>s.replace(/ ?\\d+$/,'')),menu:t('.ix-tabs a, main .index-band a:not(.index-name)'),
   head:t('.ix-top h1, main .index-band .index-name'),sel,foot:t('footer.page-foot a'),about:t('.about-tabs a'),dt:t('article.film dl dt, .told dl dt'),acts:t('.told .actions a'),
   eyebrow:t('p.eyebrow a'),saved:t('#t-views'),nowIn:t('#now-in b'),themes:t('.themes>span'),filter:t('.filter span'),drawer:t('.drawerTop h2')}}"""


async def main():
    langs = [a for a in sys.argv[1:] if a in LANGS] or LANGS
    wrong = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for lang in langs:
            i = LANGS.index(lang); w = lambda k: W[k][i]
            c = await browser.new_context(viewport={'width': 1460, 'height': 900}, reduced_motion='reduce')
            await c.route(lambda u: not u.startswith(BASE.split('/beta')[0]), lambda r: r.abort())
            await c.add_init_script("try{localStorage.setItem('atlas-ui-lang','%s')}catch(e){}" % lang)
            g = await c.new_page(); g.set_default_timeout(90000)

            async def read(address, ready, home=False):
                await g.goto(BASE + address); await g.wait_for_function(ready) if home else await g.wait_for_selector(ready, state='attached'); await g.wait_for_timeout(1500)
                got = await g.evaluate(READ, home)
                for s, where in await g.evaluate(WORDS, home):
                    if s in OLD: wrong.append(f'{lang} {address}: "{s}" ({where}) is an old name')
                    elif lang != 'en' and (s in ENGLISH or (s == 'Films' and lang != 'fr') or (s == 'Playlist' and lang == 'fr') or (s == 'Genre' and lang != 'fr')):
                        wrong.append(f'{lang} {address}: "{s}" ({where}) is in English')
                return got

            def want(address, what, got, expected):
                if got != expected: wrong.append(f'{lang} {address}: {what} reads {got!r}, not {expected!r}')

            bar = [w(k) for k in ('Atlas', 'Films', 'Watch', 'Playlist', 'About')]
            menu = [w(k) for k in ('All films', 'Filmmakers', 'Languages', 'Topics', 'Timeline')]

            a = 'indexes.html#films'; o = await read(a, '.ix-row'); sel = {s['key']: s for s in o['sel']}
            want(a, 'the top bar', o['rail'][:5], bar); want(a, 'the tab', o['title'], w('Films') + ' · Indigenous Cinema Atlas')
            want(a, 'the head word', o['head'], [w('Films')]); want(a, 'the menu', o['menu'], menu); want(a, 'the foot', w('Data Ethics') in o['foot'], True)
            for key, label, first in (('year', None, 'All decades'), ('form', 'Genre', 'All genres'), ('theme', 'Topic', 'All topics')):
                s = sel.get(key) or {'aria': '', 'first': ''}
                if label: want(a, f'the {key} menu’s label', s['aria'], w(label))
                want(a, f'the {key} menu’s first line', s['first'], w(first))
            a = 'themes/water.html'; o = await read(a, '.facet-bar')
            want(a, 'the head word', o['head'], [w('Films')]); want(a, 'the menu', o['menu'], menu); want(a, 'the top bar', o['rail'][:5], bar)
            a = 'watch.html'; o = await read(a, '#theme')
            want(a, 'the topic menu', [(s['aria'], s['first']) for s in o['sel'] if s['key'] == 'theme'], [(w('Topic'), w('All topics'))])
            want(a, 'a genre menu', w('All genres') in [s['first'] for s in o['sel']], True); want(a, 'the label before the topics', o['nowIn'][:1], [w('Topics')])
            a = 'film/FILM-0247.html'; o = await read(a, '.told')
            want(a, 'the genre label', w('Genre') in o['dt'], True); want(a, 'the Playlist link', w('Add to Playlist') in o['acts'], True)
            a = 'screening.html'; o = await read(a, '#t-views'); want(a, 'the second tab', o['saved'], [w('Playlist')])
            a = 'about.html'; o = await read(a, '.about-tabs'); want(a, 'About’s menu', o['about'][1:2], [w('Data Ethics')])
            a = 'map-sources.html'; o = await read(a, 'p.eyebrow'); want(a, 'the line above the title', o['eyebrow'], [w('Data Ethics')])
            await read('resources.html', '.about-tabs')
            a = 'index.html?menu=collection&add=FILM-0227'
            o = await read(a, "document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')", True)
            want(a, 'the top bar', o['bar'], bar); want(a, 'the panel', o['drawer'], [w('Playlist')]); want(a, 'the tab', o['title'], w('Playlist') + ' · Indigenous Cinema Atlas')
            want(a, 'the label before a film’s topics', o['themes'][:1], [w('Topics')]); want(a, 'the menu of topics', o['filter'], [w('Topics and Genres')])
            want(a, 'the topic menu', [s['first'] for s in o['sel'] if 'theme-select' in s['key']], [w('Choose by topic')])
            await c.close(); print(lang, 'read', flush=True)
        await browser.close()
    for x in dict.fromkeys(wrong): print('DIFFERENT', x)
    print(f'new names: {len(langs)} languages, {len(dict.fromkeys(wrong))} differences')
    sys.exit(1 if wrong else 0)

asyncio.run(main())
