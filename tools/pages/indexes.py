"""The Index page: beta/indexes.html (17 Dec 2026), after the reference studies John shared that evening.
Films and Filmmakers (its menu also opens Languages, Topics and Timeline, which are pages of their own); a list or a wall of stills; filters for affiliation (?land=, as the Atlas's "View index" sends it),
decade, language, form and theme. The page is drawn by assets/index-page.js from data/index-data.js (tools/pages/index-data.cjs),
which uses the Atlas's own film grouping and land links, so its totals are the rail's.
This script writes the page's shell, on the filmmaker directory's own shell, and stamps the versions of its files.
usage: python3 tools/pages/indexes.py beta   (after: node tools/pages/index-data.cjs beta)"""
import sys, re, html, hashlib, pathlib

BETA = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'beta')
esc = lambda s: html.escape(str(s or ''), quote=True)
ver = lambda p: hashlib.sha1((BETA / p).read_bytes()).hexdigest()[:8]

shell = (BETA / 'maker' / 'index.html').read_text(encoding='utf-8')
head, rest = shell.split('<main>', 1)
foot = '</main>' + rest.split('</main>', 1)[1]
desc = 'Films of the Indigenous Cinema Atlas: every film and filmmaker on the public map, A to Z, by affiliation, decade, language, form and theme.'
h = re.sub(r'<title>.*?</title>', '<title>Films · Indigenous Cinema Atlas</title>', head, flags=re.S)
h = re.sub(r'<meta name="description" content="[^"]*"', f'<meta name="description" content="{esc(desc)}"', h)
h = re.sub(r'<link rel="canonical" href="[^"]*">', '<link rel="canonical" href="https://jwilliamkennedy.github.io/abya-yala-film-atlas/beta/indexes.html">', h)
h = h.replace('href="../', 'href="').replace('src="../', 'src="')
h = h.replace('</head>', f'<link rel="stylesheet" href="assets/index-page.css?v={ver("assets/index-page.css")}">'
              '<script src="assets/arrival.js?v=1" data-has="ATLAS_INDEX" data-drawn=".ix-body" data-under=".ix-tools"></script>'
              f'<script defer src="assets/theme-names.js?v=1"></script>'
              f'<script defer src="data/index-data.js?v={ver("data/index-data.js")}"></script>'
              f'<script defer src="assets/title.js?v={ver("assets/title.js")}"></script>'
              f'<script defer src="assets/mla.js?v={ver("assets/mla.js")}"></script>'
              f'<script defer src="assets/search-key.js?v={ver("assets/search-key.js")}"></script>'
              f'<script defer src="assets/index-page.js?v={ver("assets/index-page.js")}"></script></head>', 1)
foot = foot.replace('href="../', 'href="').replace('src="../', 'src="')
# 18 Dec 2026: the title, tabs, List / Images and the search stand in the page itself (as assets/index-page.js draws them), so the
# first paint is the Index's own head and not an empty page that fills when the data arrives.
SHELL = ('<div class="ix-top"><h1>Films</h1>'
         '<button class="ix-filtertoggle" type="button" aria-expanded="false">Filters <span aria-hidden="true">+</span></button>'
         '<nav class="ix-tabs" aria-label="Films"><a href="#films">All films</a><a href="#filmmakers">Filmmakers</a><a href="languages.html">Languages</a><a href="themes.html">Topics</a><a href="timeline.html">Timeline</a></nav>'
         '<div class="ix-views"><button type="button" data-view="list">List</button><span>/</span><button type="button" data-view="images">Images</button><button type="button" class="ix-choose" aria-pressed="false">Choose films</button></div></div>'
         '<div class="ix-tools"><label class="ix-q"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg><input type="search" disabled placeholder="Type a title or a filmmaker" aria-label="Type a title or a filmmaker"></label></div>'
         '<div class="ix-line"><div class="ix-said"></div></div>')
body = ('<div id="ix-app" class="ix">' + SHELL + '<noscript><h1>Films</h1><p>The list of films needs JavaScript. '
        '<a href="maker/index.html">Filmmakers A–Z</a> · <a href="languages.html">Languages</a> · '
        '<a href="themes.html">Topics</a> · <a href="timeline.html">Timeline</a></p></noscript></div>'
        # the current tab and view, marked before the script runs (it marks them again from the address)
        # 1 Jan 2027: one Languages page. The list that stood here at #languages is gone; its old address opens languages.html.
        "<script>(function(){var a=document.getElementById('ix-app'),h=location.hash.slice(1),l=/[?&]lang=(es|pt|fr)\\b/.exec(location.search),t=h==='filmmakers'?h:'films',"
        "v=/[?&]view=images/.test(location.search)?'images':'list';if(h==='languages'){location.replace('languages.html'+(l?'?lang='+l[1]:''));return}"
        "a.querySelectorAll('.ix-tabs a').forEach(function(x){x.toggleAttribute('aria-current',x.getAttribute('href')==='#'+t)});"
        "a.querySelectorAll('.ix-views [data-view]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.view===v)})})()</script>")
(BETA / 'indexes.html').write_text(h + '<main class="ix-main">' + body + foot, encoding='utf-8')
print('indexes.html written')
