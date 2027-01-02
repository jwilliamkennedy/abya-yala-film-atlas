"""One header menu for every page of the beta except the map itself (which builds the same menu in menus-20261107.js).
Same public items, same order, same words as the globe: About · Map · Watch · More
(Browse: Languages, Themes, Timeline · Your list: Screening list · About the data: Data, Reuse, and CARE,
Resources, Suggest a correction). Filmmakers, Films and Land are switched inside the map's sidebar (2026-11-09).
Also loads the shared interface layer (assets/ui-20261109.css and .js) after site-menu.css, and last of all the left rail
(assets/rail-20261121.css and .js, 2026-11-21), which replaces this header at 901px and wider; the header stays in the page for phones
and for the rail to draw on. The current page is marked. Safe to run again.
usage: python3 tools/pages/nav.py beta"""
import sys, re, pathlib

TOP = [('About', 'about.html'), ('Atlas', './'), ('Films', 'indexes.html'), ('Watch', 'watch.html')]
MORE = [[('Languages', 'languages.html'), ('Topics', 'themes.html'), ('Timeline', 'timeline.html')],
        [('Saved', 'screening.html')],
        [('Suggest a correction', 'corrections.html')]]   # Data and CARE, and Resources, are tabs at the top of About
# the atlas mark (lens and meridian, 2026-11-15), drawn in the page's ink (the same icon on every page, in light and night themes)
MARK = ('<svg class="brand-mark" viewBox="0 0 120 120" aria-hidden="true" focusable="false"><circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" stroke-width="7"/><path class="meridian" d="M44 16 C66 30 50 46 62 60 C74 74 56 88 66 104" fill="none" stroke="#5f8199" stroke-width="8" stroke-linecap="round"/><circle cx="62" cy="60" r="7" fill="currentColor"/></svg>')

CSS = '''<style id="site-nav-css">
/* the header sits exactly where the map's does: brand at left, the menu right after it, same sizes */
header{display:flex!important;flex-wrap:nowrap!important;justify-content:flex-start!important;align-items:center!important;gap:24px!important;padding:10px 28px!important;min-height:94px;box-sizing:border-box}
header .brand{display:flex;align-items:center;gap:22px!important;flex:none;border:0;color:var(--ink)}
header .brand>span{font:400 30px/1.1 var(--ui-serif,Georgia,serif)!important;letter-spacing:-.035em;color:var(--ink)}
header .brand small{display:block;font:500 11px/1.4 var(--sans,system-ui,sans-serif)!important;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);margin-top:6px!important}
header nav.primary{flex-wrap:nowrap!important;gap:0 20px!important}
header nav.primary>a,header nav.primary .more-menu summary{font:400 15px/1 var(--sans,system-ui,sans-serif)!important;letter-spacing:normal;height:44px;display:flex;align-items:center;padding:0 2px!important;opacity:1}
@media (max-width:1000px) and (min-width:761px){header{flex-wrap:wrap!important;row-gap:0!important}}
@media (max-width:760px){
 header{display:block!important;padding:12px 16px 4px!important;min-height:0}
 header .brand>span{font-size:22px!important}
 header nav.primary{flex-wrap:wrap!important;column-gap:18px!important;margin-top:5px}
 header nav.primary>a,header nav.primary .more-menu summary{height:44px;font-size:16px!important}
}
nav.primary{display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px}
nav.primary>a{color:var(--ink);border:0;font-size:15px;padding:6px 0}
nav.primary a[aria-current]{box-shadow:inset 0 -2px 0 var(--accent,var(--gold))}
/* links: ink inside the atlas, red with an arrow when they leave it (the same rule as the map) */
main a:not([href^="http"]):not(.primary):not(.btn){color:var(--ink);border-bottom-color:color-mix(in srgb,var(--ink) 30%,transparent)}
main a:not([href^="http"]):not(.primary):not(.btn):hover{border-bottom-color:var(--ink)}
main a[href^="http"]{color:var(--accent,var(--gold))}
</style>'''

# sets html[data-rail] before first paint, so pages do not jump when the rail takes the header's place
# 17 Dec 2026: the pages wear the top bar from the first paint (no rail, no shift): the head sets the bar's state at once.
RAIL_EARLY = '''<script id="rail-early">(function(){var d=document.documentElement;try{if(localStorage.getItem('atlas-reading-theme')==='night')d.setAttribute('data-reading-theme','night')}catch(e){}d.setAttribute('data-rail','top');d.setAttribute('data-masthead','true')})()</script>'''

# The faces the bar and the titles use, fetched with the page rather than when first drawn, so nothing reflows.
# 18 Dec 2026: the title face (Bodoni 400, "AtlasTitle") and each page's text faces were not in the list, so every
# title and most body text was drawn in a stand-in face and redrawn a moment later. Each page now names what its first screen uses.
def _font(f): return f'<link rel="preload" href="{{up}}assets/{f}" as="font" type="font/woff2" crossorigin>'
K5, K6, K7 = 'fonts72/karla-latin-500-normal.woff2', 'fonts72/karla-latin-600-normal.woff2', 'fonts72/karla-latin-700-normal.woff2'
NS, NSI = 'fonts-noto-serif/noto-serif-latin-400-normal.woff2', 'fonts-noto-serif/noto-serif-latin-400-italic.woff2'
FONTS_BAR = ('fonts72/karla-latin-400-normal.woff2', 'fonts72/bodoni-moda-latin-500-normal.woff2', 'fonts72/bodoni-moda-latin-500-italic.woff2',
             'fonts72/bodoni-moda-latin-400-normal.woff2')
FONTS_PAGE = {'about.html': (NS, K6, K5), 'watch.html': (NS, K6, K5), 'resources.html': (NS, K6), 'timeline.html': (NS,),
              'themes.html': (NSI, K5, K6), 'languages.html': (NSI, K5, K6), 'data.html': (K7,), 'indexes.html': (K5,), 'maker': (NS, K6), 'film': ()}
def fonts(rel):
    key = 'film' if rel.parts[0] == 'film' else 'maker' if rel.parts[0] == 'maker' and rel.name != 'index.html' else home_of(str(rel))
    return ''.join(_font(f) for f in FONTS_BAR + FONTS_PAGE.get(key, ()))

SEARCH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg>'
BAR_ITEMS = [('map', 'Atlas', './'), ('index', 'Films', 'indexes.html'), ('watch', 'Watch', 'watch.html'), ('connect', 'Playlist', '?menu=collection'), ('about', 'About', 'about.html')]
# 19 Dec 2026: a short menu. Languages, Themes and Timeline are reached from Index; the full map and filters from the Atlas.
MENU_ITEMS = [('screening', 'Saved', 'screening.html'), ('resources', 'Resources', 'resources.html'),
              ('data', 'Data Ethics', 'data.html'), ('correct', 'Suggest a correction', 'corrections.html')]
# The lights: a moon in the bar, wired by assets/rail-20261121.js.
MOON = '<button class="mast-moon" type="button" aria-pressed="false" aria-label="Switch to the night theme" title="Switch to the night theme"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="crescent" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg></button>'
PAGE_KEY = {'indexes.html': 'index', 'watch.html': 'watch', 'about.html': 'about', 'languages.html': 'languages', 'themes.html': 'themes',
            'timeline.html': 'timeline', 'screening.html': 'screening', 'resources.html': 'resources', 'data.html': 'data', 'corrections.html': 'correct'}

SECTION = {'film': 'index', 'languages': 'index', 'themes': 'index', 'timeline': 'index', 'data': 'about', 'resources': 'about'}
# 27 Dec 2026: the tabs above the title, written into the page so that nothing moves when the scripts run.
# 1 Jan 2027: the section that was "Index" is "Films" (the bar's word and the head's); its first menu item, the list itself, is "All films".
TABS = {'About the atlas': [('About', 'about.html'), ('Data Ethics', 'data.html'), ('Resources', 'resources.html')],
        'Films': [('All films', 'indexes.html#films'), ('Filmmakers', 'indexes.html#filmmakers'), ('Languages', 'languages.html'), ('Topics', 'themes.html'), ('Timeline', 'timeline.html')]}
def home_of(rel):
    """themes/water.html belongs to themes.html; timeline/1990s.html to timeline.html."""
    first = rel.split('/')[0]
    if rel == 'maker/index.html': return 'indexes.html#filmmakers'   # the A–Z list is the Index's Filmmakers, as plain pages
    return first + '.html' if '/' in rel and first in ('themes', 'timeline') else rel
def tabs(rel):
    up, rel = '../' * rel.count('/'), home_of(rel)
    for label, items in TABS.items():
        if any(h == rel for _, h in items):
            return (f'<!--tabs--><nav class="{"about-tabs" if label != "Films" else "section-tabs index-band"}" aria-label="{label}">'
                    + (f'<a class="index-name" href="{up}indexes.html">Films</a>' if label == 'Films' else '')
                    + ''.join(f'<a href="{up}{h}"{" aria-current=" + chr(34) + "page" + chr(34) if h == rel else ""}>{t}</a>' for t, h in items) + '</nav><!--/tabs-->')
    return ''

# 27 Dec 2026: one quiet foot on every page. "Cite this page" copies the MLA line the filmmakers' pages use (assets/rail-20261121.js writes it);
# the date is the catalogue's, from data/updated.js, so a rebuild does not touch two thousand pages to change a day.
def foot(depth, rel, correct=''):
    up = '../' * depth
    return ('<!--foot--><footer class="page-foot"><button type="button" data-cite-page>Cite this page</button>'
            f'<a href="{up}map-sources.html">Map sources</a><a href="{up}data.html">Data Ethics</a><a href="{correct or up + "corrections.html"}">Suggest a correction</a>'
            f'<span data-updated hidden></span></footer><script defer src="{up}data/updated.js"></script><!--/foot-->')
# The next page is asked for when the pointer rests on its link. Browsers that do not know the rule pass over it.
SPECULATE = '<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"selector_matches":"[download],[target=_blank]"}}]},"eagerness":"moderate"}]}</script>'

def bar(depth, rel, correct=''):
    """The top bar as assets/rail-20261121.js would build it (masthead()), written into the page so it is there at first paint."""
    up = '../' * depth
    # Bare query strings reload the current catalogue page. Target the Atlas entry.
    home = up or './'
    cur = 'film' if rel.startswith('film/') else 'index' if rel.startswith('maker/') else PAGE_KEY.get(home_of(rel), '')
    target = lambda h: correct if correct and h == 'corrections.html' else (home if h.startswith('?') else up) + h
    # A page inside a section marks the section too: Themes, Languages and Timeline are the Index's, Data and CARE and Resources are About's.
    within = SECTION.get(cur)
    mark = lambda k: ' aria-current="page"' if k == cur else ' aria-current="true"' if k == within else ''
    item = lambda k, t, h, c='': f'<a class="rail-item{c}" data-rail="{"phone-" if c else ""}{k}" href="{target(h)}"{mark(k)}><span class="full">{t}</span></a>'
    return ('<!--mast--><nav id="atlas-rail" class="atlas-mast" aria-label="Atlas">'
            f'<a href="{up}./" class="mast-title">{MARK}<span>Indigenous Cinema <em>Atlas</em></span></a>'
            + ''.join(item(*x) for x in BAR_ITEMS)
            + f'<a href="{home}?menu=find" aria-label="Search" class="mast-search">{SEARCH_SVG}</a>'
            + '<label class="mast-language" data-static="1"><span>EN</span></label>' + MOON
            + '<details><summary aria-label="Menu"><svg viewBox="0 0 32 20"><path d="M1 6h30M1 14h30"/></svg></summary><div>'
            + ''.join(item(*x) for x in MENU_ITEMS)
            # phones: the bar's five links head the menu (masthead.css puts them first)
            + ''.join(item(*x, ' phone' + (' last' if x[0] == 'about' else '')) for x in BAR_ITEMS) + '</div></details></nav><!--/mast-->')

JS = '''<script id="site-nav-js">document.addEventListener('click',function(e){document.querySelectorAll('details.more-menu[open]').forEach(function(d){if(!d.contains(e.target))d.open=false;});});
document.addEventListener('keydown',function(e){if(e.key==='Escape')document.querySelectorAll('details.more-menu[open]').forEach(function(d){d.open=false;d.querySelector('summary').focus();});});</script>'''

def nav(depth, current):
    up = '../' * depth
    cur = lambda href: ' aria-current="page"' if href == current else ''
    top = ''.join(f'<a href="{up}{h}"{cur(h)}>{t}</a>' for t, h in TOP)
    here = any(h == current for items in MORE for _, h in items)
    groups = '<span class="more-sep"></span>'.join(''.join(
        f'<a href="{up}{h}"{cur(h)}{" data-screen-count" if h == "screening.html" else ""}>{t}</a>' for t, h in items) for items in MORE)
    return (f'<nav class="primary" aria-label="Explore the atlas">{top}'
            f'<details class="more-menu{" here" if here else ""}"><summary>More</summary><div>{groups}</div></details></nav>')

def main(root):
    root = pathlib.Path(root)
    import hashlib
    ver = lambda name: hashlib.sha1((root / 'assets' / name).read_bytes()).hexdigest()[:8] if (root / 'assets' / name).exists() else '1'
    V = {k: ver(k) for k in ('site-menu.css', 'site-menu.js', 'ui-20261109.css', 'ui-20261109.js', 'rail-20261121.css', 'rail-20261121.js', 'theme-names.js')}
    # the interface words by their own hash, so a change of wording reaches every page (it was fixed at v=23)
    I18N = hashlib.sha1((root / 'i18n-20261107.js').read_bytes()).hexdigest()[:8]
    m = re.search(r'"built":"([\d-]+)"', (root / 'data' / 'index-data.js').read_text(encoding='utf-8')[:400])
    if m: (root / 'data' / 'updated.js').write_text("window.ATLAS_UPDATED='%s';dispatchEvent(new Event('atlas-updated'));\n" % m.group(1), encoding='utf-8')
    n = 0
    for f in root.rglob('*.html'):
        rel = f.relative_to(root)
        if str(rel) in ('index.html', 'flat.html') or rel.parts[0].startswith('_'):
            continue
        t = f.read_text(encoding='utf-8')
        if '<nav class="primary"' not in t:
            continue
        depth = len(rel.parts) - 1
        current = './' if rel.parts[0] == 'maker' else str(rel)
        new = re.sub(r'<nav class="primary".*?</nav>', lambda m: nav(depth, current), t, count=1, flags=re.S)
        up = '../' * depth
        new = new.replace('<a class="brand" href="./">Indigenous Cinema Atlas<small>Abya Yala and Turtle Island</small></a>',
                          f'<a class="brand" href="{up}./">{MARK}<span>Indigenous Cinema Atlas<small>Abya Yala and Turtle Island</small></span></a>')
        new = re.sub(r'<img src="(?:\.\./)*assets/icon-1107\.svg" alt="">', MARK, new)
        new = re.sub(r'<script id="site-nav-js">.*?</script>', '', new, flags=re.S)
        new = re.sub(r'<link rel="stylesheet" href="(?:\.\./)*assets/site-menu\.css[^"]*"><script defer src="(?:\.\./)*assets/site-menu\.js[^"]*"></script>(?:<script defer src="(?:\.\./)*assets/theme-names\.js[^"]*"></script>)?(?:<script defer src="(?:\.\./)*i18n-20261107\.js[^"]*"></script>)?\n', '', new)
        new = re.sub(r'<link rel="stylesheet" href="(?:\.\./)*assets/ui-20261109\.css[^"]*"><script defer src="(?:\.\./)*assets/ui-20261109\.js[^"]*"></script>\n', '', new)
        new = re.sub(r'<main.*</main>', lambda m: re.sub(r'(<a [^>]*href="https?://[^"]*"[^>]*>)([^<]*?)</a>',
                     lambda a: a.group(0) if '\u2197' in a.group(2) or not a.group(2).strip() else f'{a.group(1)}{a.group(2)} \u2197</a>', m.group(0)), new, count=1, flags=re.S)
        new = re.sub('\u2197\ufe0e?', '\u2197\ufe0e', new)   # a phone draws the bare arrow as a blue picture; with this sign it stays a letter
        new = re.sub(r'<script id="rail-early">.*?</script><link rel="stylesheet" href="(?:\.\./)*assets/rail-20261121\.css[^"]*"><script defer src="(?:\.\./)*assets/rail-20261121\.js[^"]*"></script>\n', '', new, flags=re.S)
        if 'id="site-nav-css"' in new:
            new = re.sub(r'<style id="site-nav-css">.*?</style>', lambda m: CSS, new, flags=re.S)
        else:
            new = new.replace('</head>', CSS + '\n</head>', 1)
        # a film's, a filmmaker's and the Themes pages name themes, forms and lengths: their words in other languages are in assets/theme-names.js
        words = f'<script defer src="{up}assets/theme-names.js?v={V["theme-names.js"]}"></script>' if rel.parts[0] in ('film', 'maker', 'themes', 'themes.html') else ''
        # shared stylesheets last, after the page's own styles and site-nav-css, so the shared layer wins the cascade
        new = new.replace('</head>', f'<link rel="stylesheet" href="{up}assets/site-menu.css?v={V["site-menu.css"]}"><script defer src="{up}assets/site-menu.js?v={V["site-menu.js"]}"></script>{words}<script defer src="{up}i18n-20261107.js?v={I18N}"></script>\n</head>', 1)
        new = new.replace('</head>', f'<link rel="stylesheet" href="{up}assets/ui-20261109.css?v={V["ui-20261109.css"]}"><script defer src="{up}assets/ui-20261109.js?v={V["ui-20261109.js"]}"></script>\n</head>', 1)
        new = new.replace('</head>', f'{RAIL_EARLY}<link rel="stylesheet" href="{up}assets/rail-20261121.css?v={V["rail-20261121.css"]}"><script defer src="{up}assets/rail-20261121.js?v={V["rail-20261121.js"]}"></script>\n</head>', 1)
        new = re.sub(r'<!--mast-->.*?<!--/mast-->', '', new, flags=re.S)
        # On a film's or a filmmaker's page the menu and the foot pass the record too, by the page's own link.
        own = rel.parts[0] in ('film', 'maker') and re.search(r'href="(\.\./corrections\.html\?about=[^"]*)"', new.split('<main', 1)[-1])
        correct = own.group(1) if own else ''
        new = re.sub(r'(<body[^>]*>)', lambda m: m.group(1) + bar(depth, str(rel), correct), new, count=1)
        new = re.sub(r'<!--foot-->.*?<!--/foot-->', '', new, flags=re.S)
        i = new.rfind('</main>')
        if i >= 0: new = new[:i + 7] + foot(depth, str(rel), correct) + new[i + 7:]
        new = new.replace(SPECULATE, '').replace('</head>', SPECULATE + '</head>', 1)
        new = re.sub(r'<!--tabs-->.*?<!--/tabs-->', '', new, flags=re.S)
        if tabs(str(rel)):
            new = re.sub(r'<nav class="eyebrow pair".*?</nav>\n?', '', new, count=1, flags=re.S)
            new = re.sub(r'(<main[^>]*>)', lambda m: m.group(1) + tabs(str(rel)), new, count=1)
        new = re.sub(r'<link rel="preload" href="(?:\.\./)*assets/fonts[^"/]*/[^"]*" as="font"[^>]*>', '', new)
        new = new.replace('</head>', fonts(rel).replace('{up}', up) + '</head>', 1)
        if new != t:
            f.write_text(new, encoding='utf-8'); n += 1
    print('header menu written on', n, 'pages')

if __name__ == '__main__':
    main(sys.argv[1])
