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
lands.csv and marks it "merged". Standard library only.

Closed rows (merged, rejected) leave the Queue file for the land history in atlas/history/lands-history-NN.csv, the
same columns, in append-only volumes: a new volume starts when the last one passes SPLIT_LIMIT, and a volume is never
rewritten. The merge moves them after every run; `python3 tools/atlas/lands.py <atlas> --archive-closed` does the
same by hand. Moving is safe to repeat: a second run moves nothing."""
import csv, io, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from schema import LAND_ID, CLEAR, split_list, SEP, fold, SPLIT_LIMIT  # noqa: E402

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

CLOSED = ('merged', 'rejected')
HISTORY_VOLUME = re.compile(r'^lands-history-(\d{2})\.csv$')

def history_dir(atlas):
    return os.path.join(atlas, 'history')

def history_paths(atlas):
    d = history_dir(atlas)
    if not os.path.isdir(d):
        return []
    return [os.path.join(d, f) for f in sorted(os.listdir(d)) if HISTORY_VOLUME.match(f)]

def read_history(atlas):
    """Every closed lands proposal, oldest volume first."""
    out = []
    for p in history_paths(atlas):
        out += _read(p, PCOLS) or []
    return out

def archive_closed(atlas, limit=None):
    """Move merged and rejected rows from the Queue file to the land history. Returns the number moved."""
    limit = SPLIT_LIMIT if limit is None else limit
    q = proposals_path(atlas)
    rows = _read(q, PCOLS)
    if not rows:
        return 0
    closed = [r for r in rows if r['land_status'] in CLOSED]
    if not closed:
        return 0
    os.makedirs(history_dir(atlas), exist_ok=True)
    vols = history_paths(atlas)
    n = int(HISTORY_VOLUME.match(os.path.basename(vols[-1])).group(1)) if vols else 1
    path = vols[-1] if vols else os.path.join(history_dir(atlas), f'lands-history-{n:02d}.csv')
    for r in closed:
        if os.path.exists(path) and os.path.getsize(path) >= limit:
            n += 1
            path = os.path.join(history_dir(atlas), f'lands-history-{n:02d}.csv')
        new = not os.path.exists(path)
        with open(path, 'a', encoding='utf-8', newline='') as fh:
            w = csv.DictWriter(fh, fieldnames=PCOLS, lineterminator='\n')
            if new:
                w.writeheader()
            w.writerow({c: r[c] for c in PCOLS})
    _write(q, PCOLS, [r for r in rows if r['land_status'] not in CLOSED])
    return len(closed)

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
    if atlas is not None:
        errors += check_kin(read_kin(atlas), table)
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

# ------------------------------------------------------------------ land links and the people the person names
# John's ruling of 13 Dec 2026 (Daniel Flores y Ascencio, DIR-0615): a land link names the person's own people or
# community as their own words name it (or another spelling or autonym of that same people), never a people inferred
# from history, region, a community's affiliation, a treaty group or ancestry. A new or changed link whose land the
# row's own words (nation, community, aliases, source quotes) do not name, and whose (nation term, land) pair is not
# marked same-people in atlas/master/lists/land-pairs.csv, needs independent review: it is never accepted
# automatically. A pair reviewed as not the same people stops an accepted row.
PAIR_COLS = ['nation_term', 'land_id', 'verdict', 'reason', 'reviewed_on']
SAME = 'same-people'
WORD_COLS = ('nation', 'community', 'aliases', 'source_1_quote', 'source_2_quote', 'source_3_quote')
_MARKS = str.maketrans({c: '' for c in ":·ˑ'’ʼʻ`´ꞌ"})
_NOT_TERMS = {'land', 'lands', 'people', 'peoples', 'language', 'nation', 'nations', 'first nation', 'first nations',
              'tribe', 'band', 'community', 'territory', 'reserve', 'reservation', 'pueblo', 'the', 'western', 'eastern',
              'northern', 'southern', 'del norte', 'del sur',
              # places that qualify a land's name in brackets ("Cheyenne-Arapaho (Oklahoma)"): never a people's name
              'oklahoma', 'wisconsin', 'north carolina', 'bc', 'yukon', 'mexico', 'guerrero', 'michoacan', 'morelos',
              'puebla', 'tlaxcala', 'veracruz', 'hidalgo', 'san luis potosi', 'oaxaca', 'bay of plenty', 'wellington',
              'taranaki'}
_GENERIC = {'nation', 'nations', 'first', 'tribe', 'indians'}   # "Prairie Band Potawatomi Nation" = "Prairie Band Potawatomi"

def pairs_path(atlas):
    return os.path.join(atlas, 'master', 'lists', 'land-pairs.csv')

def _norm(t):
    return fold(str(t or '').translate(_MARKS))

def verdict_of(x):
    """'same-people' for the reviewed verdicts that pass ('same people', 'Same-people' …); anything else as written."""
    k = re.sub(r'[\s_-]+', '-', (x or '').strip().lower())
    return SAME if k in ('same-people', 'same') else k

def read_pairs(atlas):
    """{(normalised nation term, land_id): {verdict, reason, nation_term}} from land-pairs.csv; {} when there is none."""
    p = pairs_path(atlas) if atlas else None
    if not p or not os.path.exists(p):
        return {}
    out = {}
    for r in _read(p, PAIR_COLS):
        k = (_norm(r['nation_term']), r['land_id'])
        if r['nation_term'] and r['land_id'] and (k not in out or out[k]['verdict'] == SAME):
            out[k] = dict(r, verdict=verdict_of(r['verdict']))   # two spellings that read alike: the stricter verdict holds
    return out

def read_with_pending(atlas):
    """The lands table plus the lands an open "add land" proposal would add, so a link to one can be judged by name."""
    table = read(atlas)
    if table is None:
        return None
    table = dict(table)
    for p in _read(proposals_path(atlas), PCOLS) or []:
        if p['land_action'] == 'add land' and p['land_status'] in ('new', 'needs more', 'accepted') and p['land_id'] not in table:
            table[p['land_id']] = {c: p[c] for c in COLS}
    return table

def row_words(row):
    """The row's own words: nation, community, aliases and every stored source quote (more_sources: the words part)."""
    parts = [str(row.get(c) or '') for c in WORD_COLS]
    for line in str(row.get('more_sources') or '').splitlines():
        bits = line.split('|')
        if len(bits) > 1:
            parts.append(bits[1])
    return ' ; '.join(p for p in parts if p.strip())

def land_terms(land_id, table):
    """The names a land answers to: its name split at brackets and slashes, its aliases and people, and those of the
    land it is shown as (parent_id). A place is not a people's name: place qualifiers are left out, and a point's place
    (first part) counts only for a point of kind Land, where the place is the community (Kahnawà:ke, Ohsweken)."""
    out, seen = set(), set()
    while land_id in table and land_id not in seen:
        seen.add(land_id)
        r = table[land_id]
        place = (r.get('place') or '').split(',')[0] if r.get('kind') == 'Land' else ''
        for cell in (r.get('name'), r.get('aliases'), r.get('people'), place):
            for t in re.split(r'[()\[\]/;,]', cell or ''):
                n = _norm(t)
                if len(n.replace(' ', '')) >= 3 and n not in _NOT_TERMS:
                    out.add(n)
        land_id = r.get('parent_id')
    return out

def _loose(t):
    return ' '.join(w for w in t.split() if w not in _GENERIC)

def _has(words_n, term_n):
    """The term stands in the words as a whole phrase; or, leaving out Nation, First, Tribe and Indians, a phrase of two
    or more words does ("Oneida of the Thames" names the Oneida Nation of the Thames; "Seneca" alone names no Nation)."""
    if not term_n:
        return False
    if f' {term_n} ' in f' {words_n} ':
        return True
    loose = _loose(term_n)
    return len(loose.split()) >= 2 and f' {loose} ' in f' {_loose(words_n)} '

def link_verdict(row, land_id, table, pairs):
    """(ok, pair): ok when the row's words name the land or a same-people pair covers it; pair = a reviewed pair whose
    nation term is in the row's words and whose verdict is not same-people (or None). A community point (LAND-ICA-…)
    passes only when the row's words name it: a pair never stands in for the community's name."""
    words = _norm(row_words(row))
    if any(_has(words, t) for t in land_terms(land_id, table)):
        return True, None
    bad = None
    for (term, lid), p in pairs.items():
        if lid != land_id or not (_has(words, term) or term == _norm(row.get('nation'))):
            continue
        if p['verdict'] == SAME and not land_id.startswith('LAND-ICA-'):
            return True, None
        if p['verdict'] == SAME:
            continue
        bad = bad or p
    return False, bad

def queue_maker_view(r, published_maker):
    """The filmmaker as a Queue row would leave them: a correct (or add film) row's blank cells keep the published value,
    its "[clear]" cells (r['_clear'], or the literal) empty it."""
    out = dict(published_maker or {})
    cleared = set(r.get('_clear') or ())
    for c in ('lands', 'more_sources') + WORD_COLS:
        x = str(r.get(c) or '').strip()
        if c in cleared or x == CLEAR:
            out[c] = ''
        elif x:
            out[c] = x
    return out

def new_links(r, published_maker):
    """The land ids a Queue row adds: on add filmmaker every id in its lands cell, on correct / add film those not
    already on the published filmmaker."""
    cell = str(r.get('lands') or '').strip()
    if not cell or cell == CLEAR:
        return []
    have = set(land_ids((published_maker or {}).get('lands')))
    return [l for l in land_ids(cell) if l not in have]

def link_text(cell, land_id):
    return next((e for e in split_list(cell) if e.endswith(f'[{land_id}]')), land_id)

def unnamed_links(r, published_maker, table, pairs):
    """[(link text, reviewed-not-same pair or None)] for every new link the row's own words do not name."""
    if not table:
        return []
    view = queue_maker_view(r, published_maker)
    out = []
    for l in new_links(r, published_maker):
        if l not in table:
            continue                      # an unknown id is already an error of its own
        ok, bad = link_verdict(view, l, table, pairs)
        if not ok:
            out.append((link_text(r.get('lands'), l), bad))
    return out

def link_message(text, bad):
    if bad:
        return (f'land link "{text}": the pair ({bad["nation_term"]} → {bad["land_id"]}) was reviewed as '
                f'{bad["verdict"] or "not the same people"} in atlas/master/lists/land-pairs.csv'
                + (f' ({bad["reason"]})' if bad.get('reason') else '')
                + '; a land link names the person\'s own people or community as their words name it (RULINGS.md, 13 Dec 2026)')
    return (f'land link "{text}" is not named in the row\'s own words (nation, community, aliases, source quotes) and its '
            f'pair is not marked {SAME} in atlas/master/lists/land-pairs.csv: independent review needed (never accepted '
            f'automatically); a land link names the person\'s own people or community as their words name it, a community '
            f'point the community as they name it (RULINGS.md, 13 Dec 2026)')

LINK_ACTIONS = ('add filmmaker', 'add film', 'correct')

def check_links(queue_rows, published_rows, table, pairs, resolve=lambda x: (x or '').strip()):
    """Errors and notes for the new or changed land links of open Queue rows. A link the row's words do not name and no
    same-people pair covers is a note (independent review); on an accepted row whose pair was reviewed as not the same
    people it is an error. The master itself is summarised in one note."""
    errors, notes = [], []
    if not table:
        return errors, notes
    makers = {}
    for p in published_rows:
        makers.setdefault(str(p.get('filmmaker_id') or '').strip(), p)
    for r in queue_rows:
        s, a = str(r.get('queue_status') or '').strip(), str(r.get('queue_action') or '').strip()
        if s not in ('new', 'needs more', 'accepted') or a not in LINK_ACTIONS:
            continue
        mid = resolve(r.get('filmmaker_id')) or resolve(r.get('queue_target'))
        if a == 'correct' and resolve(r.get('queue_target')) in makers:
            mid = resolve(r.get('queue_target'))
        pub = makers.get(mid) if a != 'add filmmaker' else None
        where = f"Queue row {r.get('_row')}" + (f" ({r.get('qid')})" if r.get('qid') else '') + (f' {mid}' if mid else '')
        for text, bad in unnamed_links(r, pub, table, pairs):
            msg = f'{where}: {link_message(text, bad)}'
            (errors if bad and s == 'accepted' else notes).append(msg if bad and s == 'accepted' else 'LANDS ' + msg)
    loose = []
    for mid, p in makers.items():
        view = queue_maker_view({}, p)
        for l in land_ids(p.get('lands')):
            if l in table and not link_verdict(view, l, table, pairs)[0]:
                loose.append(f'{mid} {l}')
    if loose:
        notes.append(f'Published: {len(loose)} land links are not named in the filmmaker\'s own words and have no '
                     f'{SAME} pair in atlas/master/lists/land-pairs.csv: ' + ', '.join(loose[:20]) + (' …' if len(loose) > 20 else ''))
    return errors, notes

# ------------------------------------------------------------------ merge
def _apply(table, p):
    """One accepted proposal applied to the table (in memory)."""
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

def after_merge(atlas):
    """The lands table as the merge will leave it: the accepted proposals applied, nothing written."""
    table = read(atlas)
    if table is None:
        return None
    table = {i: dict(r) for i, r in table.items()}
    for p in _read(proposals_path(atlas), PCOLS) or []:
        if p['land_status'] == 'accepted':
            _apply(table, p)
    return table

def relabel(cell, table):
    """A lands cell with the name beside each id set to the land's name in the table ("Name [ID]; Name [ID]"). The ids,
    their order and any entry whose id the table does not hold stay as they are. The id is what links a filmmaker to a
    land; the name beside it is a label for the reader of the file, and a renamed land left the old label behind."""
    entries, out = split_list(cell), []
    for entry in entries:
        m = re.search(r'\[([^\[\]]+)\]\s*$', entry)
        r = table.get(m.group(1).strip()) if m else None
        out.append(f"{r['name'].strip()} [{m.group(1).strip()}]" if r and (r.get('name') or '').strip() else entry)
    return '; '.join(out) if out != entries else cell

def relabel_sheet(ws, col, table, id_col=None):
    """relabel() on every lands cell of the Published sheet (rows from 3). Returns the number of filmmakers whose cell
    changed (the sheet repeats a filmmaker's cell on each of their credit rows; the files hold it once)."""
    who = set()
    if table is None:
        return 0
    for r in range(3, ws.max_row + 1):
        c = ws.cell(r, col)
        if c.value:
            new = relabel(str(c.value), table)
            if new != c.value:
                c.value = new
                who.add(ws.cell(r, id_col).value if id_col else r)
    return len(who)

def merge(atlas, today):
    """Apply accepted lands proposals to lands.csv; mark them merged. Returns the number applied."""
    table, props = read(atlas), _read(proposals_path(atlas), PCOLS)
    if table is None or not props:
        return 0
    n = 0
    for p in props:
        if p['land_status'] != 'accepted':
            continue
        _apply(table, p)
        p['land_status'] = 'merged'
        p['review_note'] = (p['review_note'] + f' Merged {today}.').strip()
        n += 1
    if n:
        _write(path(atlas), COLS, sorted(table.values(), key=lambda r: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', r['land_id'])]))
        _write(proposals_path(atlas), PCOLS, props)
    archive_closed(atlas)
    return n

# ------------------------------------------------------------------ build
SUPPLIED = ('ATLAS_NAMES_DATA', 'ATLAS_RESEARCH_ADDITIONS', 'ATLAS_SOUTH_AMERICA_50', 'ATLAS_SOUTH_AMERICA_50_BATCH2')

def apply_globals(globals_, table):
    """Write the table's name, aliases, kind and notes into the land names and batch lands (in place). Returns changes."""
    n = 0
    # a NAME- entry new to the table (13 Dec 2026, e.g. the Nahua umbrella NAME-172) joins the land names, so the card
    # shows it; it has no geography
    names = globals_.get('ATLAS_NAMES_DATA')
    if isinstance(names, dict) and isinstance(names.get('records'), list):
        have = {rec.get('id') for rec in names['records']}
        for i, r in table.items():
            if i.startswith('NAME-') and i not in have and r['shown'] != 'held':
                region = 'Mexico and Mesoamerica' if 'MEX' in r['country_codes'] else ''
                names['records'].append({'region': region, 'name': r['name'],
                                         'usage': {'People': 'People / nation', 'Land': 'Land', 'Language': 'Language'}.get(r['kind'], r['kind']),
                                         'context': r['name_note'], 'id': i, 'geometry': None, 'source': r['name_source'],
                                         'sourceURL': r['name_source_url'], 'aliases': split_list(r['aliases'])})
                n += 1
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

# ------------------------------------------------------------------ kin: an umbrella people and its regional lands
# An umbrella people (the Nahua umbrella NAME-172) has no geography: it is on the card and in search only (John, 12 and
# 13 Dec 2026). The regional lands it gathers are listed in atlas/master/lists/land-kin.csv, one row per land, each with
# its basis and source. The site lights them together when one is open and steps between them (John, 13 Dec 2026:
# "Light up and navigation"). This is not parent_id: nothing is joined, every land keeps its own name, shapes and films.
# A town (kind Land) is never listed: it lights when a filmmaker linked to it is also linked to the umbrella or to one
# of its lands (assets/catalogue.js, landKin).
KIN_COLS = ['umbrella_id', 'land_id', 'basis', 'source_url', 'reviewed_on']

def kin_path(atlas):
    return os.path.join(atlas, 'master', 'lists', 'land-kin.csv')

def read_kin(atlas):
    """The rows of land-kin.csv; [] when there is none."""
    p = kin_path(atlas) if atlas else None
    return (_read(p, KIN_COLS) or []) if p and os.path.exists(p) else []

def check_kin(rows, table):
    """Errors in land-kin.csv against the lands table."""
    errors, seen = [], set()
    umbrellas = {r['umbrella_id'] for r in rows}
    for n, r in enumerate(rows, 2):
        where, u, l = f'land-kin.csv row {n}', r['umbrella_id'], r['land_id']
        if u not in table or l not in table:
            errors.append(f'{where}: {u if u not in table else l} is not in atlas/master/lands.csv'); continue
        if not u.startswith('NAME-') or table[u]['parent_id']:
            errors.append(f'{where}: the umbrella {u} must be a name of its own (NAME-…, no parent_id)')
        if table[u]['kind'] != 'People' or table[l]['kind'] != 'People':
            errors.append(f'{where}: an umbrella and its lands are kind People; a town lights through its filmmakers and is not listed')
        if l == u or l in umbrellas:
            errors.append(f'{where}: {l} is an umbrella and cannot be listed under one')
        if (u, l) in seen or any(l == x for _, x in seen if (_, x) != (u, l)):
            errors.append(f'{where}: {l} is listed more than once')
        seen.add((u, l))
        if not r['basis'] or not r['source_url'].startswith('https://'):
            errors.append(f'{where}: a basis and an https source are needed')
    return errors

def kin_of(rows, table):
    """{umbrella_id: [land_id, …]} for the independently reviewed rows (reviewed_on filled in) whose ids are in the
    table and shown. A row waiting for review changes nothing on the site."""
    out = {}
    for r in rows:
        u, l = r['umbrella_id'], r['land_id']
        if r['reviewed_on'] and u in table and l in table and table[u]['shown'] != 'held' and table[l]['shown'] != 'held' and l not in out.setdefault(u, []):
            out[u].append(l)
    return {u: ls for u, ls in out.items() if ls}

def apply_kin(globals_, kin):
    """Write each umbrella's lands onto its land-name record (kin: [land ids]), where the catalogue reads them."""
    n = 0
    for rec in ((globals_.get('ATLAS_NAMES_DATA') or {}).get('records') or []):
        want = kin.get(rec.get('id')) or []
        if (rec.get('kin') or []) != want:
            if want:
                rec['kin'] = list(want)
            else:
                rec.pop('kin', None)
            n += 1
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
        if not f and i.startswith('LAND-ICA-') and r['lat'] and r['lon'] and r['shown'] != 'held':
            # a community point new to the table (13 Dec 2026): it gets its own feature, filled in below
            lat, lon = float(r['lat']), float(r['lon'])
            f = {'type': 'Feature', 'id': i[5:], 'properties': {'name': r['name'], 'sourceId': i[5:], 'atlasOwn': True,
                                                                'lat': lat, 'lon': lon, 'usage': r['kind']},
                 'geometry': {'type': 'Polygon', 'coordinates': [[[lon, round(lat + .02, 6)], [round(lon + .021388, 6), round(lat - .01, 6)],
                                                                  [round(lon - .021388, 6), round(lat - .01, 6)], [lon, round(lat + .02, 6)]]]}}
            body['features'].append(f); feats[i[5:]] = f; n += 1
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
        # the table's other names for a Native Land land (16 Dec 2026): written on the land's first shape so that the
        # pages can find the land by them (assets/catalogue.js gathers them from every shape of the land)
        al = split_list(r['aliases'])
        if not pr.get('atlasOwn') and (pr.get('aliases') or []) != al:
            if al:
                pr['aliases'] = al
            else:
                pr.pop('aliases', None)
            n += 1
        if (pr.get('people') or '') != r['people']:
            if r['people']:
                pr['people'] = r['people']
            else:
                pr.pop('people', None)
            n += 1
        if not pr.get('atlasOwn') and r['lat'] and r['lon'] and r['name_source_url'] and 'native-land.ca' not in r['name_source_url']:
            # an inherited land the atlas has reviewed (25 Dec 2026): its own name source and its own point replace Native
            # Land's address and position (R-045.1, R-045.4); the old address stays in originalURL
            if pr.get('url') != r['name_source_url']:
                pr.setdefault('originalURL', pr.get('url') or ''); pr['url'] = r['name_source_url']; n += 1
            for col, key in (('place', 'place'), ('location_source', 'gazetteer'), ('location_note', 'basis')):
                if (pr.get(key) or '') != r[col]:
                    pr[key] = r[col]; n += 1
            lat, lon = float(r['lat']), float(r['lon'])
            if pr.get('lat') != lat or pr.get('lon') != lon:
                pr['lat'], pr['lon'] = lat, lon; n += 1
                f['geometry'] = {'type': 'Polygon', 'coordinates': [[[lon, round(lat + .02, 6)], [round(lon + .021388, 6), round(lat - .01, 6)],
                                                                     [round(lon - .021388, 6), round(lat - .01, 6)], [lon, round(lat + .02, 6)]]]}
        if pr.get('atlasOwn'):
            for col, key in OWN_FIELDS.items():
                if (pr.get(key) or '') != r[col]:
                    pr[key] = r[col]; n += 1
            for col in ('lat', 'lon'):
                if r[col] and pr.get(col) != float(r[col]):
                    pr[col] = float(r[col]); n += 1
                    # the point's small marker (the atlas's own points have no shape): a triangle around it
                    lat, lon = pr['lat'], pr['lon']
                    f['geometry'] = {'type': 'Polygon', 'coordinates': [[[lon, round(lat + .02, 6)], [round(lon + .021388, 6), round(lat - .01, 6)],
                                                                         [round(lon - .021388, 6), round(lat - .01, 6)], [lon, round(lat + .02, 6)]]]}
    if n:
        open(p, 'w', encoding='utf-8').write(head + json.dumps(body, ensure_ascii=False, separators=(',', ':')) + tail)
    return n

def held(table):
    return {i for i, r in table.items() if r['shown'] == 'held'}

if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[2] == '--archive-closed':
        print('lands proposals moved to the land history:', archive_closed(sys.argv[1]))
    else:
        raise SystemExit('usage: python3 tools/atlas/lands.py <atlas> --archive-closed')
