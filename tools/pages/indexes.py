"""The Index page: beta/indexes.html (17 Dec 2026), after the reference studies John shared that evening.
Films, Filmmakers and Languages; a list or a wall of stills; filters for affiliation (?land=, as the Atlas's "View index" sends it),
decade, language, form and theme. The page is drawn by assets/index-page.js from data/index-data.js (tools/pages/index-data.cjs),
which uses the Atlas's own film grouping and land links, so its totals are the rail's.
This script writes the page's shell, on the filmmaker directory's own shell, and stamps the versions of its three files.
usage: python3 tools/pages/indexes.py beta   (after: node tools/pages/index-data.cjs beta)"""
import sys, re, html, hashlib, pathlib

BETA = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'beta')
esc = lambda s: html.escape(str(s or ''), quote=True)
ver = lambda p: hashlib.sha1((BETA / p).read_bytes()).hexdigest()[:8]

shell = (BETA / 'maker' / 'index.html').read_text(encoding='utf-8')
head, rest = shell.split('<main>', 1)
foot = '</main>' + rest.split('</main>', 1)[1]
desc = 'Index of the Indigenous Cinema Atlas: every film and filmmaker on the public map, A to Z, by affiliation, decade, language, form and theme.'
h = re.sub(r'<title>.*?</title>', '<title>Index · Indigenous Cinema Atlas</title>', head, flags=re.S)
h = re.sub(r'<meta name="description" content="[^"]*"', f'<meta name="description" content="{esc(desc)}"', h)
h = re.sub(r'<link rel="canonical" href="[^"]*">', '<link rel="canonical" href="https://jwilliamkennedy.github.io/abya-yala-film-atlas/beta/indexes.html">', h)
h = h.replace('href="../', 'href="').replace('src="../', 'src="')
h = h.replace('</head>', f'<link rel="stylesheet" href="assets/index-page.css?v={ver("assets/index-page.css")}">'
              f'<script defer src="data/index-data.js?v={ver("data/index-data.js")}"></script>'
              f'<script defer src="assets/index-page.js?v={ver("assets/index-page.js")}"></script></head>', 1)
foot = foot.replace('href="../', 'href="').replace('src="../', 'src="')
body = ('<div id="ix-app"><noscript><h1>Index</h1><p>The Index needs JavaScript. '
        '<a href="maker/index.html">Filmmakers A–Z</a> · <a href="languages.html">Languages</a> · '
        '<a href="themes.html">Themes</a> · <a href="timeline.html">Timeline</a></p></noscript></div>')
(BETA / 'indexes.html').write_text(h + '<main class="ix-main">' + body + foot, encoding='utf-8')
print('indexes.html written')
