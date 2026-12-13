"""The Atlas Lands table (research repository: atlas/master/lands.csv) and its Queue (atlas/queue/lands-proposals.csv).

One row per land id the atlas uses (13 Dec 2026, data review step 5). The build reads the table and writes what it holds
into the data the pages read, in their current shapes, so assets/catalogue.js does not change:
  - the land names (ATLAS_NAMES_DATA) and the October batch lands: name, aliases, kind, name_source, name_note
  - the shapes file (beta/territories-data.js): the name, kind (usage) and people of each land's own Native Land
    feature (a new name goes on every shape of that land), and every field of the atlas's own points (name, place, lat,
    lon, gazetteer, basis, note, link)
  - lands marked shown = held: their links to filmmakers are not published
Only a value that differs from what the page data already holds is written, so an unchanged table changes nothing.
Still applied by catalogue.js itself (until it reads the table directly): which Native Land shapes a named land joins
(parent_id records it), the Hawaiʻi and alias relays, the Maya and Guarani relays, short display names.

A land is corrected through atlas/queue/lands-proposals.csv (its own small format; the 69-column Queue row is not
touched): one row per change, land_action "correct land" (land_id + the cells that change; "[clear]" empties one) or
"add land" (a new land_id with its cells). Another agent or John sets land_status "accepted"; the merge applies it to
lands.csv and marks it "merged". Standard library only."""
import csv, io, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from schema import LAND_ID, CLEAR, split_list, SEP  # noqa: E402

COLS = ['land_id', 'name', 'kind', 'people', 'aliases', 'parent_id', 'country_codes', 'place', 'lat', 'lon',
        'location_source', 'location_note', 'native_land_id', 'name_source', 'name_source_url', 'name_note', 'shown']
KINDS = ('Land', 'People', 'Language')
SHOWN = ('yes', 'held')
EDITABLE = [c for c in COLS if c != 'land_id']
PCOLS = ['lid', 'land_action', 'land_status', 'proposed_by', 'proposed_on', 'evidence_url', 'review_note'] + COLS
ACTIONS = ('correct land', 'add land')
STATUSES = ('new', 'needs more', 'accepted', 'rejected', 'merged')

def path(atlas):
    return os.path.join(atlas, 'master', 'lands.csv')

def proposals_path(atlas):
    return os.path.join(atlas, 'queue', 'lands-proposals.csv')

def _read(p, cols):
    if not os.path.exists(p):
        return None
    with open(p, encoding='utf-8-sig', newline='') as fh:
        r = csv.DictReader(fh, strict=True)
        if r.fieldnames != cols:
            raise SystemExit(f'{p}: the header must be exactly {",".join(cols)}')
        return [{k: (v or '').strip() for k, v in row.items()} for row in r]

def _write(p, cols, rows):
    with open(p, 'w', encoding='utf-8', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=cols, lineterminator='\n')
        w.writeheader(); w.writerows(rows)

def read(atlas):
    """{land_id: row}, or None when the atlas has no lands table yet."""
    rows = _read(path(atlas), COLS)
    return None if rows is None else {r['land_id']: r for r in rows}

def kind_of(usage):
    """The kind a usage text gives, as assets/catalogue.js reads it (landKind): unmarked names are People."""
    u = (usage or '').lower()
    return 'Language' if u.startswith('language') else 'People' if (not u or re.match(r'(people|confederacy|political)', u)) else 'Land'

def _usage(current, kind):
    """Keep the descriptive usage text while it still gives the table's kind; otherwise the kind itself."""
    return current if kind_of(current) == kind else kind

# ------------------------------------------------------------------ checks
def check(atlas, rows_with_lands=(), table=None):
    """Errors and notes about the table, the land ids in the lands columns, and the lands proposals. With atlas=None,
    only the lands cells are checked against the given table."""
    errors, notes = [], []
    if atlas is not None:
        table = read(atlas)
    if table is None:
        return errors, notes
    for i, r in (table.items() if atlas is not None else ()):
        if not LAND_ID.fullmatch(i):
            errors.append(f'lands.csv {i}: not a land id (LAND-<number>, LAND-ICA-…, NAME-NNN, SA50-/SAB2-COMMUNITY-…, REFERENCE-…)')
        if r['kind'] not in KINDS:
            errors.append(f'lands.csv {i}: kind "{r["kind"]}" must be Land, People or Language')
        if r['shown'] not in SHOWN:
            errors.append(f'lands.csv {i}: shown "{r["shown"]}" must be yes or held')
        if r['parent_id'] and r['parent_id'] not in table:
            errors.append(f'lands.csv {i}: parent_id {r["parent_id"]} is not in the table')
        if not r['name']:
            errors.append(f'lands.csv {i}: no name')
    for where, cell in rows_with_lands:
        for l in land_ids(cell):
            if l not in table:
                errors.append(f'{where}: land {l} is not in atlas/master/lands.csv (add it with an "add land" row in atlas/queue/lands-proposals.csv)')
        if any(e.count('[') > 1 for e in split_list(cell)):
            notes.append(f'{where}: a land name in the lands cell contains square brackets; only the id at the end of an entry may be bracketed')
    props = (_read(proposals_path(atlas), PCOLS) or []) if atlas is not None else []
    adding = {}
    for n, p in enumerate(props, 2):
        where = f'lands-proposals.csv row {n}'
        if p['land_action'] not in ACTIONS or p['land_status'] not in STATUSES:
            errors.append(f'{where}: land_action must be one of {ACTIONS} and land_status one of {STATUSES}'); continue
        if p['land_status'] in ('merged', 'rejected'):
            continue
        if not p['proposed_by'] or not p['evidence_url']:
            errors.append(f'{where}: proposed_by and evidence_url are needed')
        i = p['land_id']
        if p['land_action'] == 'correct land' and i not in table:
            errors.append(f'{where}: correct land needs an existing land_id (got "{i}")')
        if p['land_action'] == 'add land':
            if i in table or i in adding or not LAND_ID.fullmatch(i):
                errors.append(f'{where}: add land needs a new land id of a known family (got "{i}")')
            if not p['name'] or p['kind'] not in KINDS:
                errors.append(f'{where}: a new land needs a name and a kind (Land, People or Language)')
            adding[i] = p
        if p['kind'] and p['kind'] not in KINDS:
            errors.append(f'{where}: kind must be Land, People or Language')
        if p['shown'] and p['shown'] not in SHOWN:
            errors.append(f'{where}: shown must be yes or held')
        if CLEAR in (p['land_id'], p['name'], p['kind'], p['shown']):
            errors.append(f'{where}: land_id, name, kind and shown cannot be cleared')
    return errors, notes

def land_ids(cell):
    out = []
    for entry in split_list(cell):
        m = re.search(r'\[([^\[\]]+)\]\s*$', entry)
        if m and m.group(1).strip() not in out:
            out.append(m.group(1).strip())
    return out

# ------------------------------------------------------------------ merge
def merge(atlas, today):
    """Apply accepted lands proposals to lands.csv; mark them merged. Returns the number applied."""
    table, props = read(atlas), _read(proposals_path(atlas), PCOLS)
    if table is None or not props:
        return 0
    n = 0
    for p in props:
        if p['land_status'] != 'accepted':
            continue
        if p['land_action'] == 'add land':
            table[p['land_id']] = {c: ('' if p[c] == CLEAR else p[c]) for c in COLS}
            table[p['land_id']]['shown'] = table[p['land_id']]['shown'] or 'yes'
        else:
            r = table[p['land_id']]
            for c in EDITABLE:
                if p[c] == CLEAR:
                    r[c] = ''
                elif p[c]:
                    r[c] = p[c]
        p['land_status'] = 'merged'
        p['review_note'] = (p['review_note'] + f' Merged {today}.').strip()
        n += 1
    if n:
        _write(path(atlas), COLS, sorted(table.values(), key=lambda r: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', r['land_id'])]))
        _write(proposals_path(atlas), PCOLS, props)
    return n

# ------------------------------------------------------------------ build
SUPPLIED = ('ATLAS_NAMES_DATA', 'ATLAS_RESEARCH_ADDITIONS', 'ATLAS_SOUTH_AMERICA_50', 'ATLAS_SOUTH_AMERICA_50_BATCH2')

def apply_globals(globals_, table):
    """Write the table's name, aliases, kind and notes into the land names and batch lands (in place). Returns changes."""
    n = 0
    for g in SUPPLIED:
        v = globals_.get(g) or {}
        for rec in v.get('records' if g == 'ATLAS_NAMES_DATA' else 'lands') or []:
            r = table.get(rec.get('id'))
            if not r:
                continue
            want = {'name': r['name'], 'aliases': split_list(r['aliases']), 'context': r['name_note'], 'source': r['name_source'], 'sourceURL': r['name_source_url']}
            for k, x in want.items():
                if (rec.get(k) or ([] if k == 'aliases' else '')) != x:
                    rec[k] = x; n += 1
            # the kind: a supplied land's own usage, or (when it has none) its shape's, as the catalogue reads it
            if rec.get('usage') and kind_of(rec['usage']) != r['kind']:
                rec['usage'] = r['kind']; n += 1
    return n

def supplied_ids(globals_):
    return {rec.get('id') for g in SUPPLIED for rec in ((globals_.get(g) or {}).get('records' if g == 'ATLAS_NAMES_DATA' else 'lands') or [])}

OWN_FIELDS = {'name': 'name', 'name_source_url': 'url', 'place': 'place', 'location_source': 'gazetteer', 'location_note': 'basis', 'name_note': 'nameNote'}

def apply_territories(site_beta, table, globals_=None):
    """Write the table's kind and people (and every field of the atlas's own points) into beta/territories-data.js.
    The file is rewritten only when something differs. Returns the number of changes."""
    p = os.path.join(site_beta, 'territories-data.js')
    text = open(p, encoding='utf-8').read()
    head = 'window.ATLAS_TERRITORIES='
    assert text.startswith(head)
    body, rest = json.JSONDecoder().raw_decode(text[len(head):])
    tail = text[len(head) + rest:]
    feats = {}
    for f in body['features']:
        feats.setdefault(str(f['id']), f)
    named = supplied_ids(globals_ or {})
    n = 0
    for i, r in table.items():
        if r['parent_id'] or i in named or not i.startswith('LAND-'):
            continue
        f = feats.get(i[5:])
        if not f:
            continue
        pr = f['properties']
        if not pr.get('atlasOwn') and r['name'] and pr.get('name') != r['name']:
            # a Native Land land renamed by the table: every shape of that name (one land) takes the new name
            old = pr.get('name')
            for g in body['features']:
                if g['properties'].get('name') == old:
                    g['properties']['name'] = r['name']; n += 1
        cur = pr.get('usage', '')
        if kind_of(cur) != r['kind']:
            pr['usage'] = r['kind']; n += 1
        if (pr.get('people') or '') != r['people']:
            if r['people']:
                pr['people'] = r['people']
            else:
                pr.pop('people', None)
            n += 1
        if pr.get('atlasOwn'):
            for col, key in OWN_FIELDS.items():
                if (pr.get(key) or '') != r[col]:
                    pr[key] = r[col]; n += 1
            for col in ('lat', 'lon'):
                if r[col] and pr.get(col) != json.loads(r[col]):
                    pr[col] = json.loads(r[col]); n += 1
                    # the point's small marker (the atlas's own points have no shape): a triangle around it
                    lat, lon = pr['lat'], pr['lon']
                    f['geometry'] = {'type': 'Polygon', 'coordinates': [[[lon, round(lat + .02, 6)], [round(lon + .021388, 6), round(lat - .01, 6)],
                                                                         [round(lon - .021388, 6), round(lat - .01, 6)], [lon, round(lat + .02, 6)]]]}
    if n:
        open(p, 'w', encoding='utf-8').write(head + json.dumps(body, ensure_ascii=False, separators=(',', ':')) + tail)
    return n

def held(table):
    return {i for i, r in table.items() if r['shown'] == 'held'}
