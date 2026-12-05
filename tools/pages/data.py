"""Write beta/data/atlas-names.csv (film title, year, filmmaker) from public.json, and beta/data.html offering it."""
import csv, json, sys, os, datetime, html
d = json.load(open(sys.argv[1])); out = sys.argv[2]; BASE = sys.argv[3].rstrip('/')
os.makedirs(os.path.join(out, 'data'), exist_ok=True)
today = datetime.date.today().isoformat()
# Credits on the public map: one per filmmaker per film, the same rows atlas-names.csv writes.
films_n = sum(len(r['films']) for r in d)
page = open(os.path.join(out, 'maker', 'index.html'), encoding='utf-8').read()

# CARE-limited public download: only the names/year file is offered on data.html.
# The detailed exports (atlas-films.csv, atlas-filmmakers.csv) are no longer written to the public site.
from pathlib import Path
with open(os.path.join(out, 'data', 'atlas-names.csv'), 'w', newline='', encoding='utf-8-sig') as fh:
    names = csv.writer(fh)
    names.writerow(['film_title', 'year', 'filmmaker'])
    for maker in d:
        for film in maker['films']:
            year = film.get('year')
            year = year if isinstance(year, int) and 1800 <= year <= 2100 else ''
            def safe_text(value):
                v = str(value or '')
                # Protect spreadsheet users from formula execution on CSV open.
                return "'" + v if v.startswith(('=', '+', '-', '@', '\t', '\r')) else v
            names.writerow([safe_text(film['title']), year, safe_text(maker['name'])])
body_template = Path(__file__).with_name('data-care-body.htmlfrag').read_text(encoding='utf-8')
assert body_template.count('{{FILM_CREDITS}}') == 2, 'CARE data page template count markers missing'
care_body = body_template.replace('{{FILM_CREDITS}}', f'{films_n:,}')
head, _ = page.split('<main>', 1)
head = head.replace('Filmmakers A–Z · Indigenous Cinema Atlas', 'Data · Indigenous Cinema Atlas').replace('href="../', 'href="').replace('src="../', 'src="')
Path(os.path.join(out, 'data.html')).write_text(head + '<main>' + care_body + '</main></body></html>', encoding='utf-8')
print('CARE names/year export', films_n, 'credits; publication page regenerated')
