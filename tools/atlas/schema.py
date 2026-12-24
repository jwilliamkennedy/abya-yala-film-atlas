"""The atlas's columns, shared by every tool: how each cell is written from a record and read back.

The atlas is CSV in the private research repository (atlas/master, atlas/queue, atlas/history; every file and column is described in
its atlas/DATA.md). One row per film credit; a filmmaker's columns repeat on each of their rows and must agree
(filmmaker_id is the key); a film's facts repeat on each director's row and should agree (FILM_FACT_COLS).
The tools still hold it in memory as three sheets: Published (the master), Queue and Lists (vocabularies).
The build reads every record from these columns alone (13 Dec 2026, data review step 6: the old site's per-record
JSON, maker_json / film_json, is retired to the research repository's archive/)."""
import csv, json, os, re, unicodedata

SEP = '; '        # lists inside a cell
FSEP = ' | '      # fields inside one source / question / watch entry

def _s(v):
    return '' if v is None else str(v)

def split_list(cell):
    return [x.strip() for x in re.split(r'\s*;\s*', _s(cell)) if x.strip()]

def num(cell):
    if cell in (None, ''):
        return None
    if isinstance(cell, (int, float)):
        return int(cell) if float(cell).is_integer() else cell
    t = str(cell).strip()
    if re.fullmatch(r'-?\d+', t):
        return int(t)
    if re.fullmatch(r'-?\d+\.\d+', t):
        return float(t)
    return t

# ---------------- filmmaker columns ----------------
def src_detail(s):
    return FSEP.join([_s(s.get('type')), _s(s.get('authority')), _s(s.get('checkedOn'))]).rstrip(' |')

def parse_src(url, quote, detail):
    parts = [p.strip() for p in _s(detail).split('|')] + ['', '', '']
    out = {'url': _s(url).strip(), 'type': parts[0], 'evidence': _s(quote).strip(), 'authority': parts[1]}
    if parts[2]:
        out['checkedOn'] = parts[2]
    return out

def more_sources_cell(sources):
    return '\n'.join(FSEP.join([_s(s.get('url')), _s(s.get('evidence')), src_detail(s)]) for s in sources)

def parse_more_sources(cell):
    out = []
    for line in _s(cell).splitlines():
        if not line.strip():
            continue
        p = [x.strip() for x in line.split('|')]
        p += [''] * (5 - len(p))
        out.append(parse_src(p[0], p[1], ' | '.join(p[2:5])))
    return out

def issues_cell(issues):
    return '\n'.join(FSEP.join([_s(i.get('type')), _s(i.get('action'))] + ([_s(i['message'])] if i.get('message') else [])) for i in issues)

def parse_issues(cell):
    out = []
    for line in _s(cell).splitlines():
        if not line.strip():
            continue
        p = [x.strip() for x in line.split('|')]
        i = {'type': p[0], 'action': p[1] if len(p) > 1 else ''}
        if len(p) > 2 and p[2]:
            i['message'] = p[2]
        out.append(i)
    return out

# (column, header group, width, render(record)->cell, apply(record, cell)) — record-level fields
def _set(field, conv=lambda c: _s(c).strip()):
    def f(r, c):
        r[field] = conv(c)
    return f

def _set_codes(r, c):
    codes = split_list(c)
    r['countryCodes'] = codes
    r['country'] = codes[0] if codes else None

def _set_sources(r, cells):
    srcs = [parse_src(*cells[i:i + 3]) for i in (0, 3, 6) if _s(cells[i]).strip()]
    r['sources'] = srcs + parse_more_sources(cells[9])

MAKER = [
    ('filmmaker_id', 14, lambda r: r['id']),
    ('name', 26, lambda r: r.get('name')),
    ('aliases', 22, lambda r: SEP.join(a if isinstance(a, str) else a.get('name', '') for a in r.get('aliases') or [])),
    ('entity', 11, lambda r: r.get('entity')),
    ('nation', 24, lambda r: r.get('nation')),
    ('community', 28, lambda r: r.get('community')),
    ('affiliation_basis', 22, lambda r: r.get('affiliation')),
    ('country_codes', 10, lambda r: SEP.join(r.get('countryCodes') or [])),
    ('country_basis', 26, lambda r: r.get('countryBasis')),
    ('country_source', 26, lambda r: r.get('countrySource')),
    ('lands', 30, None),          # filled from the land links (reference tables)
    ('status', 24, lambda r: r.get('status')),
    ('review_status', 26, lambda r: r.get('auditStatus')),
    ('maker_evidence', 34, lambda r: r.get('evidence')),
    ('maker_notes', 30, lambda r: r.get('notes')),
    ('audit_note', 30, lambda r: r.get('auditNote')),
    ('open_questions', 34, lambda r: issues_cell(r.get('issues') or [])),
]
for n in (1, 2, 3):
    MAKER += [(f'source_{n}_url', 30, None), (f'source_{n}_quote', 34, None), (f'source_{n}_detail', 26, None)]
MAKER += [('more_sources', 30, None)]

MAKER_APPLY = {
    'name': _set('name'), 'aliases': lambda r, c: r.__setitem__('aliases', split_list(c)), 'entity': _set('entity'),
    'nation': _set('nation'), 'community': _set('community'), 'affiliation_basis': _set('affiliation'),
    'country_codes': _set_codes, 'country_basis': _set('countryBasis'), 'country_source': _set('countrySource'),
    'status': _set('status'), 'review_status': _set('auditStatus'), 'maker_evidence': _set('evidence'),
    'maker_notes': _set('notes'), 'audit_note': _set('auditNote'),
    'open_questions': lambda r, c: r.__setitem__('issues', parse_issues(c)),
}

def source_cells(r):
    s = r.get('sources') or []
    cells = []
    for i in range(3):
        cells += [s[i].get('url'), s[i].get('evidence'), src_detail(s[i])] if i < len(s) else ['', '', '']
    return cells + [more_sources_cell(s[3:])]

# ---------------- film columns ----------------
FILM = [
    ('film_id', 16), ('title', 30), ('year', 7), ('credit', 20), ('credit_note', 22), ('medium', 16), ('runtime_min', 9),
    ('co_directed_with', 18), ('film_source', 30), ('film_notes', 28), ('film_checked', 11),
    ('languages', 22), ('language_codes', 16), ('language_source', 28), ('language_note', 26),
    ('themes', 34), ('primary_theme', 22), ('form', 13), ('length', 9), ('theme_source', 28),
]
FILM_FIELD = {'title': 'title', 'year': 'year', 'credit': 'credit', 'credit_note': 'creditNote', 'medium': 'medium',
              'runtime_min': 'runtimeMinutes', 'film_source': 'sourceURL', 'film_notes': 'notes', 'film_checked': 'checkedOn',
              'primary_theme': 'primaryTheme', 'form': 'weaveForm', 'length': 'weaveLength', 'theme_source': 'themeSource'}
NUMERIC = {'year', 'runtime_min'}
# cells that show a readable word for a stored code (the records keep the code)
SHOW = {'length': {'S': 'Short', 'F': 'Feature'}}
def show(col, value):
    return SHOW.get(col, {}).get(value, value)
def store(col, cell):
    back = {v: k for k, v in SHOW.get(col, {}).items()}
    return back.get(cell, cell)

IMAGE = [('image_url', 30, 'image'), ('image_original', 30, 'originalImage'), ('image_page', 30, 'sourceURL'),
         ('image_credit', 22, 'publisher'), ('image_kind', 20, 'kind'), ('image_basis', 30, 'matchBasis'),
         ('image_rights', 20, 'rightsStatus'), ('image_checked', 11, 'checkedOn')]
WATCH = []
for n in (1, 2):
    WATCH += [(f'watch_{n}_label', 18), (f'watch_{n}_url', 30), (f'watch_{n}_note', 22)]
MACHINE = []   # retired 13 Dec 2026 (maker_json, film_json)
QUEUE = [('queue_action', 14), ('queue_target', 16), ('queue_status', 12), ('proposed_by', 12), ('proposed_on', 11),
         ('evidence_url', 30), ('review_note', 30)]

GROUPS = [('Filmmaker', [c[0] for c in MAKER], '1F4E79'), ('Film', [c[0] for c in FILM], '375623'),
          ('Image', [c[0] for c in IMAGE], '833C0B'), ('Watch', [c[0] for c in WATCH], '7030A0')]
PUBLISHED_COLS = [c for _, cols, _ in GROUPS for c in cols]
QUEUE_COLS = [c[0] for c in QUEUE] + PUBLISHED_COLS
WIDTH = {c[0]: c[1] for c in MAKER + [(a, b) for a, b in FILM] + [(a, b) for a, b, _ in IMAGE] + WATCH + MACHINE + QUEUE}

# A co-directed film has one film_id and a credit row under each director (13 Dec 2026, data review step 3):
#   FILM_FACT_COLS  facts of the film itself: the same on every credit row of a film_id. A correct row aimed at a film_id
#                   writes them to every credit row of that film (one Queue row for all its directors).
#   CREDIT_COLS     facts of one director's credit: a correct row writes them to the row of the filmmaker_id it names.
CREDIT_COLS = ['film_id', 'credit', 'credit_note', 'co_directed_with', 'film_source', 'film_notes', 'film_checked']
FILM_FACT_COLS = [c[0] for c in FILM if c[0] not in CREDIT_COLS] + [c[0] for c in IMAGE] + [c[0] for c in WATCH]

ON_MAP = ['Map Ready', 'Discovery · credit supported', 'Discovery · directing credit sourced']
LEAD_STATUSES = ['Discovery · review pending', 'Candidate', 'Verification Needed']
QUEUE_ACTIONS = ['add filmmaker', 'add film', 'correct', 'remove', 'lead']
QUEUE_STATUSES = ['new', 'needs more', 'accepted', 'rejected', 'merged', 'removed']  # merged / removed are set by merge.py
ENTITIES = ['Person', 'Collective', 'Collaborator (Non-Indigenous)']

def dumps(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':'))  # key order kept as recorded

# ---------------- the tables and their files (research repository, atlas/) ----------------
# Every tool takes these from here (13 Dec 2026, data review step 2); standard library only, so auto_accept.py and
# the health tools need no openpyxl.
MAKER_COLS = [c[0] for c in MAKER]                                  # atlas/master/filmmakers-*.csv
MACHINE_COLS = [c[0] for c in MACHINE]                              # atlas/legacy/published-json.csv (retiring)
FILM_COLS = [c for c in PUBLISHED_COLS if c not in MAKER_COLS and c not in MACHINE_COLS]  # films-*.csv after row, filmmaker_id
QCOLS = ['qid'] + [c for c in QUEUE_COLS if c not in MACHINE_COLS]  # every Queue file: the 69 columns
OPEN_STATUSES = ('new', 'needs more', 'accepted')                    # rows in proposals / leads; the rest are history
SPLIT_LIMIT = 700 * 1024      # a CSV file is split in two when it passes this on saving
VIEW_LIMIT = 950 * 1024       # no CSV file people open may pass this (GitHub's file view stops at 1 MB)
RANGE = r'(?:-([a-z]{1,2})-([a-z]{1,2}))?'                         # a file's name range: leads-a-e.csv
QUEUE_FILE = re.compile(r'^(proposals|leads|history(?:-[a-z]+)?)' + RANGE + r'\.csv$')  # any file of Queue rows, by name
OPEN_QUEUE_FILE = re.compile(r'^(proposals|leads)' + RANGE + r'\.csv$')                 # atlas/queue/
HISTORY_FILE = re.compile(r'^(history(?:-[a-z]+)?)' + RANGE + r'\.csv$')  # atlas/history/: merged, rejected, removed rows

def history_dir(atlas):
    """The folder of the Queue's history files (atlas/queue/ until 14 Dec 2026)."""
    return os.path.join(atlas, 'history')

def queue_files(atlas, need_history=False):
    """Every file of Queue rows as (folder, file name): proposals and leads in atlas/queue/, history in atlas/history/.
    Sorted by file name across both folders, the order in which load() gives a blank or repeated qid the next number:
    the same order as when every file was in atlas/queue/. A history file left in atlas/queue/ stops the tools (its
    rows would otherwise go unread, and their qids and ids could be given again); so does a missing atlas/history/
    when need_history is set (the merge and the check need every id the history holds)."""
    q, h = os.path.join(atlas, 'queue'), history_dir(atlas)
    stray = sorted(f for f in os.listdir(q) if HISTORY_FILE.match(f))
    if stray:
        raise SystemExit(f'atlas/queue/ holds history files ({", ".join(stray[:3])}{" ..." if len(stray) > 3 else ""}); '
                         'they belong in atlas/history/ (git mv them there)')
    if need_history and not os.path.isdir(h):
        raise SystemExit('atlas/history/ is missing: the Queue history must be read, so that no qid or id is given twice')
    found = [(q, f) for f in os.listdir(q) if OPEN_QUEUE_FILE.match(f)]
    if os.path.isdir(h):
        found += [(h, f) for f in os.listdir(h) if HISTORY_FILE.match(f)]
    return sorted(found, key=lambda x: x[1])
MASTER_FILE = re.compile(r'^((filmmakers|films|credits|credit-facts)' + RANGE + r'\.csv|lists\.csv|ids\.csv|PUBLISHED\.sha256|README\.md)$')

# ---------------- the master's films: two layouts (separate films and credits tables, approved by John 13 Dec 2026) ----
# credit rows  films-*.csv holds one row per credit: row, filmmaker_id, then every film column (FILM_COLS); a film's
#              facts repeat on each of its credit rows.
# split        films-*.csv: one row per film (FILMS_TABLE_COLS: film_id and the film's facts), filed by title.
#              credits-*.csv: one row per credit (CREDIT_FILE_COLS: row, filmmaker_id, film_id and the credit's own
#              columns), filed by the filmmaker's name; a filmmaker with no film yet keeps one credit with film_id blank.
#              credit-facts-*.csv (CREDIT_FACT_COLS: row, filmmaker_id, film_id, field, value): the film facts one credit
#              row holds that differ from its film's row (a blank value is a held blank), and the facts of a credit row
#              with no film_id. Nothing is chosen or lost: a film's row takes, field by field, the value its credit rows
#              agree on, or the one value the non-blank cells share (the rest of its credit rows keep theirs here), or,
#              where two credit rows hold different values, the value of the first credit row (by row).
#              The layout is split when any credits*.csv file is in atlas/master.
# Every tool reads both through master_film_rows(), which gives the credit rows of the old layout either way, so the
# Published sheet (and its fingerprint) is the same in both.
CREDIT_ROW_COLS = ['row', 'filmmaker_id'] + FILM_COLS
CREDIT_FILE_COLS = ['row', 'filmmaker_id'] + CREDIT_COLS
FILMS_TABLE_COLS = ['film_id'] + FILM_FACT_COLS
CREDIT_FACT_COLS = ['row', 'filmmaker_id', 'film_id', 'field', 'value']

def table_files(folder, base):
    """The files of one master table (films, credits, credit-facts, filmmakers): base.csv or base-<range>.csv, sorted."""
    pat = re.compile('^' + re.escape(base) + RANGE + r'\.csv$')
    return sorted(f for f in os.listdir(folder) if pat.match(f)) if os.path.isdir(folder) else []

def master_layout(atlas):
    return 'split' if table_files(os.path.join(atlas, 'master'), 'credits') else 'credit rows'

def _read_csv(path):
    with open(path, encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))

def film_fact_splits(rows):
    """{film_id: [film fact columns]} for every film whose credit rows do not carry the same facts (exact cells)."""
    seen, out = {}, {}
    for r in rows:
        fid = _s(r.get('film_id'))
        if not fid:
            continue
        facts = [_s(r.get(c)) for c in FILM_FACT_COLS]
        if fid not in seen:
            seen[fid] = facts
        elif seen[fid] != facts:
            cols = [c for c, a, b in zip(FILM_FACT_COLS, seen[fid], facts) if a != b]
            out[fid] = sorted(set(out.get(fid, [])) | set(cols), key=FILM_FACT_COLS.index)
    return out

def split_tables(rows):
    """Credit rows (CREDIT_ROW_COLS, in row order) as the three tables of the split layout: (films, credits, held).
    films: one dict per film_id (first appearance order); credits: one per row; held: the per-credit facts that differ
    from the film's row, and the facts of a credit row with no film_id (see the layout note above)."""
    by = {}
    for r in rows:
        if _s(r.get('film_id')):
            by.setdefault(_s(r['film_id']), []).append(r)
    films = {}
    for fid, rs in by.items():
        f = {'film_id': fid}
        for c in FILM_FACT_COLS:
            vals = [_s(r.get(c)) for r in rs]
            full = list(dict.fromkeys(v for v in vals if v))
            f[c] = full[0] if len(full) == 1 else vals[0]
        films[fid] = f
    credits, held = [], []
    for r in rows:
        credits.append({c: _s(r.get(c)) for c in CREDIT_FILE_COLS})
        film = films.get(_s(r.get('film_id')), {})
        for c in FILM_FACT_COLS:
            if _s(r.get(c)) != film.get(c, ''):
                held.append({'row': _s(r.get('row')), 'filmmaker_id': _s(r.get('filmmaker_id')),
                             'film_id': _s(r.get('film_id')), 'field': c, 'value': _s(r.get(c))})
    return list(films.values()), credits, held

def master_film_rows(atlas):
    """The master's credit rows (CREDIT_ROW_COLS, file order, cells exactly as stored) in either layout. Stops with a
    message on a malformed split layout: a film listed twice or with no id, a credit naming a film that is not in the
    films table, a film with no credit, a held fact that names no credit row or no film fact, or an unknown column."""
    d = os.path.join(atlas, 'master')
    if master_layout(atlas) == 'credit rows':
        return [r for f in table_files(d, 'films') for r in _read_csv(os.path.join(d, f))]
    films = {}
    for f in table_files(d, 'films'):
        for r in _read_csv(os.path.join(d, f)):
            if set(r) != set(FILMS_TABLE_COLS):
                raise SystemExit(f'master/{f}: the films table needs exactly the columns {FILMS_TABLE_COLS}')
            fid = r['film_id']
            if not fid:
                raise SystemExit(f'master/{f}: a film with no film_id')
            if fid in films:
                raise SystemExit(f'master: film {fid} is listed twice in the films table')
            films[fid] = r
    held = {}
    for f in table_files(d, 'credit-facts'):
        for h in _read_csv(os.path.join(d, f)):
            if set(h) != set(CREDIT_FACT_COLS):
                raise SystemExit(f'master/{f}: the held credit facts need exactly the columns {CREDIT_FACT_COLS}')
            if h['field'] not in FILM_FACT_COLS:
                raise SystemExit(f'master/{f}: row {h["row"]}: "{h["field"]}" is not a film fact')
            k = (h['row'], h['filmmaker_id'], h['film_id'])
            if h['field'] in held.get(k, {}):
                raise SystemExit(f'master/{f}: row {h["row"]}: {h["field"]} is held twice')
            held.setdefault(k, {})[h['field']] = h['value']
    out, used = [], set()
    for f in table_files(d, 'credits'):
        for c in _read_csv(os.path.join(d, f)):
            if set(c) != set(CREDIT_FILE_COLS):
                raise SystemExit(f'master/{f}: the credits table needs exactly the columns {CREDIT_FILE_COLS}')
            fid = c['film_id']
            if fid and fid not in films:
                raise SystemExit(f'master/{f}: credit {c["filmmaker_id"]} / {fid} names a film that is not in the films table')
            r = {k: '' for k in CREDIT_ROW_COLS}
            r.update(c)
            if fid:
                r.update({k: films[fid][k] for k in FILM_FACT_COLS})
                used.add(fid)
            r.update(held.pop((c['row'], c['filmmaker_id'], fid), {}))
            out.append(r)
    if held:
        raise SystemExit(f'master: held credit facts for credits that are not in the credits table {sorted(held)[:5]}')
    lone = sorted(set(films) - used)
    if lone:
        raise SystemExit(f'master: films with no credit {lone[:10]}')
    return out

# ---------------- identifiers ----------------
ID_KINDS = {'filmmaker': 'DIR', 'film': 'FILM'}                     # DIR-NNNN, FILM-NNNN (tools/atlas/ids.py)
# Every id's recorded state (atlas/master/ids.csv, column state; Task 2 item E). An alias row (current_id differs from
# former_id) is "former" or "confirmed duplicate"; every other row stands for itself (current_id = former_id).
ID_STATES = ('active', 'former', 'removed', 'unpublished collaborator', 'unresolved', 'confirmed duplicate')
ID_ALIAS_STATES = ('former', 'confirmed duplicate')
QID = re.compile(r'Q(\d+)')                                         # Queue row: Q000000
CLEAR = '[clear]'                                                    # in a correct row: empty this cell
NO_CLEAR = ('filmmaker_id', 'film_id', 'name', 'title', 'credit')
# Land ids in the lands column ("Name [ID]"): a Native Land Digital feature, a point the atlas added, the atlas's own
# land names, and community names kept from the October 2026 batches.
LAND_ID = re.compile(r'LAND-\d+|LAND-ICA-[A-Z0-9-]+|NAME-\d{3}|SA50-COMMUNITY-[0-9a-f]+|SAB2-COMMUNITY-[0-9a-f]+|REFERENCE-\d{8}-[A-Z0-9-]+')

def qnum(q):
    m = QID.fullmatch(q or '')
    return int(m.group(1)) if m else None

# ---------------- text ----------------
_FOLD = str.maketrans({'ł': 'l', 'Ł': 'l', 'ŋ': 'n', 'Ŋ': 'n', 'ø': 'o', 'Ø': 'o', 'đ': 'd', 'Đ': 'd', 'ß': 'ss',
                       'æ': 'ae', 'Æ': 'ae', 'œ': 'oe', 'Œ': 'oe', 'ı': 'i', 'ʼ': '', '’': '', 'ʻ': '', "'": '', 'ꞌ': ''})

def fold(t):
    """Case- and accent-insensitive text for matching names and titles. Letters outside ASCII are folded (Ł to l, ŋ to
    n) or kept (syllabics, other scripts), never dropped: dropping them turned "Łingít" into "ingit"."""
    t = unicodedata.normalize('NFKD', str(t or '').translate(_FOLD))
    t = ''.join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r'[\W_]+', ' ', t).strip()

def search_key(s):
    """The map's search key (assets: accents dropped, every other non-letter a space), so typing variants match."""
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', str(s or '')) if not unicodedata.combining(c)).lower()).strip()

# Review wording that stays out of what visitors read: the map's data (credit details, language notes) ...
INTERNAL_WORDS = re.compile(r'research lead|pending|audit|verif|workbook|queue|staged|mirror|import|fill\b|recorded with the film', re.I)
# ... and, more strictly, the filmmaker pages (credit details, quotes, source types)
INTERNAL_WORDS_PAGE = re.compile(r'verif|pending|confirm|do not|not imported|inferred|secure|rights|audit|research|mirror|staged|promot|checked|retain|import|lead\b|workbook|queue|assess|establish|independent|catalog|discovery|evidence|programme|program |listed|documented|review|preserve|per source|attribution|credits? the|describes', re.I)
# Watch links (R-064, 24 Dec 2026): any service counts, whatever the label says ("Tubi", "Rent on VUCAVU"). A link in the
# watch columns is the whole film unless its label or its note says that it is a trailer, an excerpt, documentation of the
# work, a private screener or an interactive piece. The home page (beta/assets/home.js, notFilm) uses the same words.
NOT_FILM_LABEL = r'trailer|teaser|tr[aá]iler|preview|excerpt|\bclip\b|documentation|making.of|interactive vr|spira screener'
NOT_FILM_NOTE = r'^\W*trailer\b|trailer only|only (a|the) trailer|not (the |a )?full[- ](film|short)|private screener'
def whole_film(label, note=''):
    return not re.search(NOT_FILM_LABEL, label or '', re.I) and not re.search(NOT_FILM_NOTE, note or '', re.I)
# ... and the same test as the filmmaker pages apply it (JavaScript, in the page export)
PAGE_WHOLE_FILM_JS = f"l=>!/{NOT_FILM_LABEL}/i.test(l.title||'')&&!/{NOT_FILM_NOTE}/i.test(l.context||'')"

# ---------------- vocabularies: atlas/master/lists/, one file per list (13 Dec 2026, data review step 4) ----------------
# Each file has a header and one row per value, so pairs (theme and family, language and codes, country code and name)
# can no longer slip. They change by hand (John or Claude), not through the Queue. The tools still see them as the old
# Lists sheet (one column per list, in the old order), which lists_rows() rebuilds; without lists/ it reads lists.csv.
LISTS_DIR = 'lists'
LIST_FILE = re.compile(r'^([a-z]+(-[a-z]+)*\.csv|README\.md)$')
# old Lists column -> (file, column in the file, filter on another column or None)
LISTS_SHEET = [
    ('status (Published)', 'statuses.csv', 'value', ('kind', 'published')),
    ('status (Queue leads)', 'statuses.csv', 'value', ('kind', 'lead')),
    ('entity', 'entities.csv', 'value', None),
    ('queue_action', 'queue-actions.csv', 'value', None),
    ('queue_status', 'queue-statuses.csv', 'value', None),
    ('form', 'forms.csv', 'value', None),
    ('length', 'lengths.csv', 'value', None),
    ('theme', 'themes.csv', 'theme', None),
    ('theme family', 'themes.csv', 'family', None),
    ('language', 'languages.csv', 'label', None),
    ('glottocode', 'languages.csv', 'glottocode', None),
    ('iso639_3', 'languages.csv', 'iso639_3', None),
    ('language indigenous', 'languages.csv', 'indigenous', None),
    ('country code', 'countries.csv', 'code', None),
    ('country name', 'countries.csv', 'name', None),
    ('credit role', 'credit-roles.csv', 'value', None),
    ('affiliation basis', 'affiliation-bases.csv', 'value', None),
    ('country basis', 'country-bases.csv', 'value', None),
    ('review status', 'review-statuses.csv', 'value', None),
]

def lists_dir(atlas):
    d = os.path.join(atlas, 'master', LISTS_DIR)
    return d if os.path.isdir(d) else None

def read_list(atlas, name):
    """One vocabulary file as a list of dicts (rows in file order)."""
    with open(os.path.join(atlas, 'master', LISTS_DIR, name), encoding='utf-8-sig', newline='') as fh:
        return [{k: (v or '').strip() for k, v in r.items()} for r in csv.DictReader(fh)]

def lists_rows(atlas):
    """The old Lists sheet as rows (header first): from atlas/master/lists/ when it exists, else atlas/master/lists.csv."""
    d = lists_dir(atlas)
    if not d:
        with open(os.path.join(atlas, 'master', 'lists.csv'), encoding='utf-8', newline='') as fh:
            return list(csv.reader(fh))
    cols, cache = [], {}
    for head, f, col, where in LISTS_SHEET:
        rows = cache.setdefault(f, read_list(atlas, f))
        cols.append([head] + [r[col] for r in rows if not where or r.get(where[0]) == where[1]])
    n = max(len(c) for c in cols)
    return [[c[i] if i < len(c) else '' for c in cols] for i in range(n)]

def countries(atlas):
    """Countries as the build uses them (code, name, region, coordinates [lon, lat], iso, scope, coverage, note)."""
    out = []
    for r in read_list(atlas, 'countries.csv'):
        c = {'code': r['code'], 'name': r['name'], 'region': r['region'],
             'coordinates': [json.loads(r['lon']), json.loads(r['lat'])], 'iso': r['iso']}
        c.update({k: r[k] for k in ('scope', 'coverage', 'note')})
        out.append(c)
    return out

def theme_families(atlas):
    """{family: [themes]} in the order the site shows them (file order)."""
    fam = {}
    for r in read_list(atlas, 'themes.csv'):
        fam.setdefault(r['family'], []).append(r['theme'])
    return fam

def languages_path(atlas):
    return os.path.join(atlas, 'master', LISTS_DIR, 'languages.csv')

