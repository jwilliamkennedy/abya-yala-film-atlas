"""Write the flat beta files.

  beta/atlas-data.js       everything of ours in one file: reference tables (land names and links, country index, verification
                           notes; frozen from the captured beta, with the workbook's land-link edits applied), the records,
                           images, watch links, theme tags, and the film tags the filters use
  beta/index.html          made to load it (plus the land points and names, land-points-data.js, and territory-fixes.js)
                           instead of any layers; flat.html loads the Native Land shapes

Normally called by tools/atlas/build.py (from the atlas CSV files). For the one-time identity test it can bake a captured
state directly:  python3 tools/atlas/bake.py <state.json> --all-records   (never commit that output: it holds leads)."""
import json, re, sys, pathlib

B = pathlib.Path('beta')
OWNED = ['ATLAS_PROFILE_MEDIA', 'ATLAS_FILM_EXPLORATION', 'ATLAS_THEMES_1103']
# Only these historical scripts were folded into atlas-data.js. Other loaders
# have independent owners and must survive publication, including cache keys.
LEGACY_PAGE_LAYERS = {
    'artwork-additions-data.js',
    'atlas-update-1031-data.js',
    'autonyms-data.js',
    'beta-pilot25-20261105-data.js',
    'beta-test-1101-data.js',
    'card-verification-data.js',
    'connections-data.js',
    'country-relay-data.js',
    'dedupe-20261107-data.js',
    'facets-data.js',
    'film-exploration-data.js',
    'land-crossindex-data.js',
    'landlinks-1031-data.js',
    'mirror-filmography-20261107-data.js',
    'next25-20261105-data.js',
    'pilot-catalog-data.js',
    'profile-media-data.js',
    'rebuild-supplement-data.js',
    'research-1101-data.js',
    'research-1102-data.js',
    'research-additions-data.js',
    'south-america-directors-50-batch2-data.js',
    'south-america-directors-50-data.js',
    'themes-1103-data.js',
    'thumbnail-expansion-data.js',
    'thumbnails-1102-data.js',
    'thumbnails-af-20261107-data.js',
    'thumbnails-mirror-gap-20261107-data.js',
    'thumbnails-sourced-1031-data.js',
    'thumbnails-wiki-data.js',
    'titlefix-20261107-data.js',
    'verification-data.js',
    'verified-ayoreo-20261107-data.js',
    'verified11d-20261107-data.js',
    'verified30-20261106-data.js',
    'verified30b-20261107-data.js',
    'verified4c-20261107-data.js',
    'verified6-20261107-data.js',
    'verified8d-20261107-data.js',
    'watch-20261107-data.js',
}

def js(name, value):
    return f'window.{name}=' + json.dumps(value, ensure_ascii=False, separators=(',', ':')) + ';\n'

def merge_js(name, value):
    return f'window.{name}=Object.assign(window.{name}||{{}},' + json.dumps(value, ensure_ascii=False, separators=(',', ':')) + ');\n'

# The reference tables frozen on 8 Nov 2026, as published: only the parts the pages read (13 Dec 2026, data review step 3).
# Everything else in them (held and unused leads, research batch notes, counts) stays in the private snapshot.
# key -> the fields kept; a missing global is not published at all.
REFERENCE_KEEP = {
    'ATLAS_CARD_VERIFICATION': ('checkedOn', 'films'),            # flat.html card notes (published films only)
    'ATLAS_CONNECTIONS': ('communities', 'directors', 'countries'),  # flat.html (published filmmakers only; no country leads)
    'ATLAS_COUNTRY_RELAY': ('method', 'countries'),               # flat.html
    'ATLAS_LAND_CROSSINDEX': ('summary', 'edges', 'biographies', 'aliases', 'update1031'),  # land links (published only)
    'ATLAS_NAMES_DATA': ('records', 'provenance'),                # land names (catalogue.js)
    'ATLAS_RESEARCH_ADDITIONS': ('lands',),                       # their lands only (catalogue.js)
    'ATLAS_SOUTH_AMERICA_50': ('lands',),
    'ATLAS_SOUTH_AMERICA_50_BATCH2': ('lands',),
    'ATLAS_VERIFICATION': ('checkedOn', 'creditChecks'),          # flat.html credit checks (published filmmakers only)
}

def published_only(value, rec_ids, film_ids):
    """Entries that name a filmmaker (record) or a film (keyed by film id) that is not on the map are left out."""
    if isinstance(value, list):
        return [x for x in value if not (isinstance(x, dict) and (('record' in x and x['record'] not in rec_ids)
                                                                  or (str(x.get('id', '')).startswith(('DIR-', 'NEW-', 'LEAD-')) and x['id'] not in rec_ids)))]
    if isinstance(value, dict):
        return {k: v for k, v in value.items() if not (str(k).startswith('FILM-') and k not in film_ids)}
    return value

COUNTRY_FIELDS = ('code', 'name', 'region', 'coordinates', 'iso')

def no_leads(countries):
    """Country entries as the pages read them (code, name, region, map point, ISO number). Their research notes, coverage
    words and leads (names of people not on the map) stay in the private reference tables."""
    return [{k: c[k] for k in COUNTRY_FIELDS if k in c} if isinstance(c, dict) else c for c in countries or []]

def reference_globals(base_globals, records, all_ids=None, keep_record_arrays=False):
    """The reference tables as published: only the fields in REFERENCE_KEEP, only about published filmmakers and films."""
    film_ids = {f['id'] for r in records for f in r.get('films') or []}
    rec_ids = {r['id'] for r in records}
    ref = {}
    for k, keep in REFERENCE_KEEP.items():
        v = base_globals.get(k)
        if not isinstance(v, dict):
            continue
        v = {kk: published_only(vv, rec_ids, film_ids) for kk, vv in v.items() if kk in keep}
        if k == 'ATLAS_CONNECTIONS' and isinstance(v.get('countries'), list):
            v['countries'] = no_leads(v['countries'])
        ref[k] = v
    return ref

# Provenance is written in the atlas's own neutral terms: tools used in research are not named in public data (14 Nov 2026).
# Any tool or agent name in front of "(thin-countries pass)" becomes "Atlas research".
NEUTRAL = [(re.compile(r'\b[A-Z][A-Za-z]+ \(thin-countries pass\)'), 'Atlas research (thin-countries pass)'),
           (re.compile(r'ChatGPT research mirror'), 'Atlas research note')]


def neutral(text):
    for a, b in NEUTRAL:
        text = a.sub(b, text)
    return text


INTERNAL_WORDS = re.compile(r'research lead|pending|audit|verif|workbook|queue|staged|mirror|import|fill\b|recorded with the film', re.I)

# Old-site fields that no page reads: left out of the public file (13 Dec 2026, data review step 3). They stay in
# atlas/legacy/published-json.csv in the private research repository.
RECORD_UNREAD = {'issues_json', 'identityWordingNote', 'previousCountry', 'affiliationSources', 'supplement', 'importedOn',
                 'mergedFrom', 'countryReview'}
RECORD_METADATA_READ = {'role', 'reviewedOn', 'exploreLinks'}
FILM_UNREAD = {'metadata', 'imageSourceURL'}

def public(records):
    """The records as the public file carries them: research notes, audit notes, open issues, internal file names and
    review wording stay in the workbook. Source quotes, credits, countries and their basis stay."""
    out = []
    for r in records:
        r = dict(r, notes='', auditNote='', issues=[])
        for k in list(r):
            if k in RECORD_UNREAD or k.endswith('_json'):
                r.pop(k)
        if isinstance(r.get('metadata'), dict):  # only the "Sources checked" box of flat.html reads it
            r['metadata'] = {k: v for k, v in r['metadata'].items() if k in RECORD_METADATA_READ}
        if not str(r.get('countrySource') or '').startswith('http'):
            r['countrySource'] = ''
        films = []
        for f in r.get('films') or []:
            f = {k: v for k, v in f.items() if k not in FILM_UNREAD}
            f['notes'] = None
            if not str(f.get('creditNote') or '').startswith('Credited as'):
                f['creditNote'] = None
            c = str(f.get('credit') or '')
            if ' — ' in c and INTERNAL_WORDS.search(c.split(' — ', 1)[1]):
                f['credit'] = c.split(' — ', 1)[0]  # the role; the review wording after it stays in the workbook
            if INTERNAL_WORDS.search(str(f.get('languageNote') or '')) or '.csv' in str(f.get('languageNote') or ''):
                f['languageNote'] = ''
            films.append(f)
        r['films'] = films
        out.append(prune(r))
    return out

def prune(o):
    """Leave out empty values (null, ''): the map reads a missing field the same way, and the file is smaller."""
    if isinstance(o, dict):
        return {k: prune(v) for k, v in o.items() if v is not None and v != ''}
    if isinstance(o, list):
        return [prune(x) for x in o]
    return o

def write(records, countries, meta, owned, base_globals, edges=None, keep_record_arrays=False, all_ids=None, facets=None):
    """owned: {global: {film_id: entry}} for published films; base_globals: captured globals (reference source)."""
    film_ids = {f['id'] for r in records for f in r.get('films') or []}
    rec_ids = {r['id'] for r in records}
    ref = reference_globals(base_globals, records, all_ids, keep_record_arrays)
    if edges is not None:
        ref['ATLAS_LAND_CROSSINDEX'] = dict(ref['ATLAS_LAND_CROSSINDEX'], edges=published_only(edges, rec_ids, film_ids))
    orphans = {}  # images, watch links and theme tags of films that are not on the map are not published (13 Dec 2026)
    th_base = base_globals.get('ATLAS_THEMES_1103', {})
    head = ('/* The atlas data: built by tools/atlas/build.py from the atlas master (private research repository). Change the atlas through its Queue, not this file.\n'
            '   1. reference tables (land names and links, country index, verification notes; frozen 8 Nov 2026 from the layered beta)\n'
            '   2. filmmakers and films (Published sheet)  3. images, watch links, theme tags  4. film tags for filters (languages, themes, form, length) */\n')
    txt = (head + ''.join(js(k, ref[k]) for k in sorted(ref))
           + js('ATLAS_PROFILE_MEDIA', orphans.get('ATLAS_PROFILE_MEDIA', {}))
           + js('ATLAS_FILM_EXPLORATION', orphans.get('ATLAS_FILM_EXPLORATION', {}))
           + js('ATLAS_THEMES_1103', {**{k: v for k, v in th_base.items() if k != 'films'}, 'films': orphans.get('ATLAS_THEMES_1103', {})})
           + js('ATLAS_FLAT', {'records': public(records), 'countries': no_leads(countries), 'meta': meta})
           + 'Object.assign(window.ATLAS_PROFILE_MEDIA,' + json.dumps(owned.get('ATLAS_PROFILE_MEDIA', {}), ensure_ascii=False, separators=(',', ':')) + ');\n'
           + 'Object.assign(window.ATLAS_FILM_EXPLORATION,' + json.dumps(owned.get('ATLAS_FILM_EXPLORATION', {}), ensure_ascii=False, separators=(',', ':')) + ');\n'
           + 'Object.assign(window.ATLAS_THEMES_1103.films,' + json.dumps(owned.get('ATLAS_THEMES_1103', {}), ensure_ascii=False, separators=(',', ':')) + ');\n'
           + (js('ATLAS_FACETS', facets) if facets is not None else ''))
    (B / 'atlas-data.js').write_text(neutral(txt), encoding='utf-8')
    page()
    if (B / 'flat.html').exists():
        page(B / 'flat.html')
    return {'atlas-data.js MB': round((B / 'atlas-data.js').stat().st_size / 1e6, 2)}

def page(path=B / 'index.html'):
    """Make the beta page load atlas-data.js instead of any data layers (idempotent: run on the flat page it changes nothing)."""
    html = path.read_text(encoding='utf-8')
    tags = list(re.finditer(r'[ \t]*<script\b[^>]*\bsrc="([^"?]+)(?:\?[^"]*)?"[^>]*></script>\n?', html))
    out = html
    needs_catalogue = not any(tag.group(1) == "atlas-data.js" for tag in tags)
    for m in tags:
        src = m.group(1)
        if src in LEGACY_PAGE_LAYERS:
            rep = '<script src="atlas-data.js"></script>\n' if needs_catalogue else ''
            needs_catalogue = False
            out = out.replace(m.group(0), rep, 1)
    if 'territory-fixes.js' not in out:
        out = re.sub(r'(<script\b[^>]*\bsrc="(?:territories-data|land-points-data)\.js[^"]*"[^>]*></script>)', r'\1<script src="territory-fixes.js" defer></script>', out, count=1)
    path.write_text(out, encoding='utf-8')

if __name__ == '__main__':
    state = json.load(open(sys.argv[1], encoding='utf-8'))
    g = state['globals']
    ON_MAP = {'Map Ready', 'Discovery · credit supported', 'Discovery · directing credit sourced'}
    recs = state['records'] if '--all-records' in sys.argv else [r for r in state['records'] if r['status'] in ON_MAP]
    ids = {f['id'] for r in recs for f in r['films']}
    owned = {'ATLAS_PROFILE_MEDIA': {k: v for k, v in g.get('ATLAS_PROFILE_MEDIA', {}).items() if k in ids},
             'ATLAS_FILM_EXPLORATION': {k: v for k, v in g.get('ATLAS_FILM_EXPLORATION', {}).items() if k in ids},
             'ATLAS_THEMES_1103': {k: v for k, v in g.get('ATLAS_THEMES_1103', {}).get('films', {}).items() if k in ids}}
    all_ids = [r['id'] for r in state['records']] + [f['id'] for r in state['records'] for f in r['films']]
    print(write(recs, state['countries'], state['meta'], owned, g, keep_record_arrays='--all-records' in sys.argv, all_ids=all_ids))
