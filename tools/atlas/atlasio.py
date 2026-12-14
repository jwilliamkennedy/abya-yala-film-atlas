"""Read and write the atlas, kept as plain CSV in the private research repository (its atlas/ folder).

The tools (check, merge, build, verify_queue) work on three sheets, Published, Queue and Lists, with their column names
on row 2, as they always have. load() builds those sheets in memory from the CSV files; save() writes them back. Give the
tools the atlas folder (e.g. atlas/); a path ending in .xlsx still opens a workbook, for old copies.

  <atlas>/master/filmmakers*.csv     one row per filmmaker (the filmmaker columns), by name
  <atlas>/master/films*.csv          one row per credit: row (its order), filmmaker_id, film columns, by filmmaker name;
                                     or, in the split layout (once credits*.csv exists), one row per film: film_id and
                                     the film's facts, by title
  <atlas>/master/credits*.csv        split layout only: one row per credit (row, filmmaker_id, film_id, the credit's own
                                     columns), by filmmaker name
  <atlas>/master/credit-facts*.csv   split layout only: film facts a credit row holds apart from its film's row (and those
                                     of a credit row with no film_id). Both layouts load as the same Published sheet
                                     (schema.master_film_rows); save() writes the layout already on disk.
  <atlas>/master/lists/*.csv         the vocabularies, one file per list (the Lists sheet; before 13 Dec 2026 lists.csv)
  <atlas>/master/PUBLISHED.sha256    fingerprint of Published, written by the merge
  <atlas>/master/ids.csv             former ids and the DIR-/FILM- ids that replaced them (tools/atlas/ids.py); open Queue
                                     rows that carry a former id are read with the current one
  <atlas>/queue/proposals*.csv       open proposals (new, needs more, accepted), by name
  <atlas>/queue/leads*.csv           open leads, by name
  <atlas>/history/history-merged*.csv, history-removed*.csv, history-rejected*.csv   the record, by name (until Dec
                                     2026 in <atlas>/queue/; both layouts are read, and a save writes atlas/history/
                                     once that folder exists)
  <atlas>/legacy/snapshot-2026-11-08.json   the frozen reference tables the build still reads (land links, land names'
                                     shapes, verification notes); the old per-record JSON was retired on 13 Dec 2026

Every file people open stays under GitHub's 1 MB file-view limit (connectors cannot open larger files). A file covers a
range of names by their first two letters: "leads-a-l.csv" is names from A to L, "proposals.csv" is every name. When a
file passes LIMIT on saving, its range is split in two (for example leads-a-l.csv becomes leads-a-f.csv and
leads-g-l.csv). Ranges never merge again. Nameless sparse history records use a stable Queue-ID bucket rather than the unsplittable aa name bucket. A row may be added
to any file of its kind; the next save puts it in the right one."""
import csv, io, os, re, sys, unicodedata
from openpyxl import Workbook, load_workbook
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from schema import (PUBLISHED_COLS, QUEUE_COLS, MAKER_COLS, FILM_COLS, QCOLS,  # noqa: E402
                    OPEN_STATUSES as OPEN, NUMERIC as NUM, SPLIT_LIMIT as LIMIT, RANGE, QUEUE_FILE, fold, qnum,
                    lists_rows, lists_dir, queue_files, history_dir, HISTORY_FILE, CREDIT_FILE_COLS, CREDIT_FACT_COLS,
                    FILMS_TABLE_COLS, master_layout, master_film_rows, film_fact_splits, split_tables)
csv.field_size_limit(10 ** 8)
FILMS_FILES = 'films-files.txt'   # --split lists the films files it moved here; --join writes the same names

def is_folder(path):
    return os.path.isdir(os.path.join(path, 'master'))

def fp_path(path):
    """Where the Published fingerprint lives for this atlas."""
    return os.path.join(path, 'master', 'PUBLISHED.sha256') if is_folder(path) else \
        os.path.join(os.path.dirname(os.path.abspath(path)), 'PUBLISHED.sha256')

def raw(v):                       # master cells: exactly as stored
    return '' if v is None else str(v)

def text(v):                      # Queue cells: whole floats written as integers
    if v is None:
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v)

def number(c, v):
    if c in NUM and re.fullmatch(r'-?\d+', v):
        return int(v)
    if c in NUM and re.fullmatch(r'-?\d+\.\d+', v):
        return float(v)
    return v

def read(path):
    with open(path, encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))

def write(path, cols, rows):
    with open(path, 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=cols, extrasaction='ignore', lineterminator='\n')
        w.writeheader(); w.writerows(rows)

# ------------------------------------------------------------------------------------------------ files by name range
def key(name):
    """A name's first two letters (accents folded), the key that decides its file."""
    s = re.sub(r'[^a-z]', '', fold(name))
    return (s + 'aa')[:2] if s else 'aa'

def prev(k):
    return k[0] + chr(ord(k[1]) - 1) if k[1] > 'a' else chr(ord(k[0]) - 1) + 'z'

def pattern(base):
    return re.compile('^' + re.escape(base) + RANGE + r'\.csv$')

def files_of(folder, base):
    return sorted(f for f in os.listdir(folder) if pattern(base).match(f))

def ranges(folder, base):
    """The ranges of the files now on disk, made into a clean partition of aa..zz."""
    starts = set()
    for f in files_of(folder, base):
        m = pattern(base).match(f)
        s = m.group(1) or 'a'
        starts.add((s + 'a')[:2])
    starts = sorted(starts | {'aa'})
    return [(lo, prev(starts[i + 1]) if i + 1 < len(starts) else 'zz') for i, lo in enumerate(starts)]

def name_of(base, lo, hi):
    if (lo, hi) == ('aa', 'zz'):
        return f'{base}.csv'
    return f"{base}-{lo[0] if lo[1] == 'a' else lo}-{hi[0] if hi[1] == 'z' else hi}.csv"

def size(cols, rows):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=cols, extrasaction='ignore', lineterminator='\n')
    w.writeheader(); w.writerows(rows)
    return len(buf.getvalue().encode('utf-8'))

def write_split(folder, base, cols, rows, keyfn):
    """Write rows to base*.csv files, one per name range, splitting any range whose file would pass LIMIT."""
    ks = [keyfn(r) for r in rows]
    todo, done = ranges(folder, base), []
    while todo:
        lo, hi = todo.pop(0)
        part = [i for i, k in enumerate(ks) if lo <= k <= hi]
        if size(cols, [rows[i] for i in part]) > LIMIT:
            inside = sorted(ks[i] for i in part)
            # split at a whole letter nearest the middle (leads-a-f, leads-g-l); within one letter, at two letters
            cuts = sorted({k[0] + 'a' for k in inside if k[0] + 'a' > lo})
            if cuts:
                mid = min(cuts, key=lambda c: abs(sum(k < c for k in inside) - len(inside) / 2))
            else:
                mid = inside[len(inside) // 2]
                if mid <= lo:
                    mid = next((k for k in inside if k > lo), None)
            if mid:
                todo[:0] = [(lo, prev(mid)), (mid, hi)]
                continue
        done.append((lo, hi, part))
    keep = set()
    for lo, hi, part in done:
        f = name_of(base, lo, hi)
        keep.add(f)
        write(os.path.join(folder, f), cols, [rows[i] for i in part])
    for f in files_of(folder, base):
        if f not in keep:
            os.remove(os.path.join(folder, f))
    return sorted(keep)

# ------------------------------------------------------------------------------------------------ CSV -> sheets
def master_rows(path):
    d = os.path.join(path, 'master')
    makers, films = {}, []
    for f in files_of(d, 'filmmakers'):
        for m in read(f'{d}/{f}'):
            bad = [k for k in m if k not in MAKER_COLS]
            if bad:
                sys.exit(f'master/{f}: unknown columns {bad}')
            if m['filmmaker_id'] in makers:
                sys.exit(f'master: filmmaker {m["filmmaker_id"]} is listed twice')
            makers[m['filmmaker_id']] = m
    films = master_film_rows(path)              # credit rows, in either layout (schema.py)
    missing = sorted({f['filmmaker_id'] for f in films} - set(makers))
    unused = sorted(set(makers) - {f['filmmaker_id'] for f in films})
    if missing or unused:
        sys.exit(f'master: films without a filmmaker row {missing[:10]}; filmmakers without a film {unused[:10]}')
    try:
        films.sort(key=lambda f: int(f['row']))
    except ValueError:
        sys.exit('master: every row of the films files needs a whole number in "row"')
    rows, seen = [], set()
    for f in films:
        k = (f['filmmaker_id'], f['film_id'])
        if k in seen:
            sys.exit(f'master: {k} appears twice in the films files')
        seen.add(k)
        r = dict(makers[f['filmmaker_id']]); r.update({c: v for c, v in f.items() if c != 'row'})
        rows.append(r)
    return rows, lists_rows(path)   # atlas/master/lists/ (one file per list), or the old lists.csv

def queue_rows(path, makers, film_makers=None):
    rows = []
    for d, f in queue_files(path):              # atlas/queue/ and atlas/history/, in file-name order (schema.py)
        for r in read(f'{d}/{f}'):
            bad = [k for k in r if k and k not in QCOLS]
            if bad:
                sys.exit(f'{os.path.basename(d)}/{f}: unknown columns {bad}')
            r = {k: (v or '').strip() for k, v in r.items() if k}
            if any(r.get(c) for c in QCOLS if c != 'qid'):
                rows.append(r)
    seen, nxt = set(), max([qnum(r.get('qid')) or 0 for r in rows] + [0]) + 1
    for r in rows:                               # blank or repeated ids get the next number
        if not qnum(r.get('qid')) or r['qid'] in seen:
            r['qid'] = f'Q{nxt:06d}'; nxt += 1
        seen.add(r['qid'])
    rows.sort(key=lambda r: qnum(r['qid']))
    import ids
    table = ids.load(path) if ids.active(path) else None
    for r in rows:
        # open rows may carry ids that were replaced (atlas/master/ids.csv): they are read as the current ids, and the
        # next save writes the current ids. History rows keep the ids they were written with.
        if table and r.get('queue_status') in OPEN:
            for c in ('queue_target', 'filmmaker_id', 'film_id'):
                if table.is_former(r.get(c)):
                    r[c] = table.resolve(r[c])
            if r.get('co_directed_with'):
                r['co_directed_with'] = table.resolve_list(r['co_directed_with'])
        # add film rows may leave the filmmaker columns blank: they are copied from Published
        if r.get('queue_action') == 'add film' and r.get('queue_target') in makers and not r.get('name'):
            r.update(makers[r['queue_target']])
        # correct and remove rows may leave filmmaker_id blank: it is the target, or the target film's only director
        if r.get('queue_action') in ('correct', 'remove') and not r.get('filmmaker_id'):
            t = r.get('queue_target', '')
            if t in makers:
                r['filmmaker_id'] = t
            elif len(set((film_makers or {}).get(t, []))) == 1:
                r['filmmaker_id'] = film_makers[t][0]
    return rows

def sheet(wb, title, cols, rows, conv):
    ws = wb.create_sheet(title)
    ws.append([None] * len(cols))                # row 1: group labels in the workbook; unused by the tools
    ws.append(cols)
    for r in rows:
        ws.append([None if r.get(c, '') == '' else conv(c, r[c]) for c in cols])
    return ws

def load(path):
    """The atlas as an openpyxl workbook with sheets Published, Queue and Lists."""
    if not is_folder(path):
        return load_workbook(path, data_only=True)
    pub, lists = master_rows(path)
    makers = {}
    for r in pub:
        makers.setdefault(r['filmmaker_id'], {c: r.get(c, '') for c in MAKER_COLS})
    film_makers = {}
    for r in pub:
        film_makers.setdefault(r['film_id'], []).append(r['filmmaker_id'])
    queue = queue_rows(path, makers, film_makers)
    wb = Workbook(); wb.remove(wb.active)
    sheet(wb, 'Published', PUBLISHED_COLS, pub, number)
    sheet(wb, 'Queue', QUEUE_COLS + ['qid'], queue,
          lambda c, v: int(v) if c in NUM and re.fullmatch(r'-?\d+', v) else v)
    wl = wb.create_sheet('Lists')
    for row in lists:
        wl.append([v or None for v in row])
    return wb

# ------------------------------------------------------------------------------------------------ sheets -> CSV
def sheet_dicts(ws, conv):
    rows = ws.iter_rows(min_row=2, values_only=True)
    head = list(next(rows))
    out = []
    for r in rows:
        d = {h: conv(r[i]) if i < len(r) else '' for i, h in enumerate(head) if h}
        if any(d.values()):
            out.append(d)
    return out

def history_key(r):
    """Sparse archived corrections have no name. Partition them by their immutable Queue ID.
    Never fill in a name or modify the archived record just to choose a file."""
    if text(r.get('name')):
        return key(r['name'])
    bucket = (qnum(r.get('qid')) or 0) % (26 * 26)
    return chr(97 + bucket // 26) + chr(97 + bucket % 26)


def history_kind(r):
    s = re.sub(r'[^a-z]+', '-', (r.get('queue_status') or 'other').lower()).strip('-') or 'other'
    return f'history-{s}'

def film_sort(fid):
    m = re.fullmatch(r'FILM-(\d+)', fid)
    return (0, int(m.group(1)), '') if m else (1, 0, fid)

def row_numbers(path):
    """{(filmmaker_id, film_id): row} as the master's files now number the credits (either layout)."""
    return {(r['filmmaker_id'], r['film_id']): int(r['row']) for r in master_film_rows(path)
            if re.fullmatch(r'\d+', r.get('row', ''))}

def save(wb, path, layout=None, row_map=None):
    """Write Published, Queue and Lists back to the CSV files (or save the workbook, for an .xlsx path). The films are
    written in the layout already on disk (schema.master_layout), or in the one given ('split' or 'credit rows')."""
    if not is_folder(path):
        wb.save(path); return
    d, q = os.path.join(path, 'master'), os.path.join(path, 'queue')
    layout = layout or master_layout(path)
    pub = sheet_dicts(wb['Published'], raw)
    makers, bad = {}, set()
    for r in pub:
        m = {c: r.get(c, '') for c in MAKER_COLS}
        if makers.setdefault(m['filmmaker_id'], m) != m:
            bad.add(m['filmmaker_id'])
    if bad:
        sys.exit(f'save: filmmaker columns differ between rows of {sorted(bad)}; nothing written')
    queue = sheet_dicts(wb['Queue'], text)
    nxt = max([qnum(r.get('qid')) or 0 for r in queue] + [0]) + 1
    for r in queue:
        if not qnum(r.get('qid')):
            r['qid'] = f'Q{nxt:06d}'; nxt += 1
    # "row" keeps Published's order. Rows keep the number they had (gaps are fine), so a change touches only its own
    # lines; a new row, or one whose number no longer fits, takes the next number after the row before it.
    old = row_numbers(path) if row_map is None else row_map
    prev_row = 0
    for r in pub:
        n = old.get((r['filmmaker_id'], r['film_id']), 0)
        r['row'] = prev_row = n if n > prev_row else prev_row + 1
    files = {}
    files['filmmakers'] = write_split(d, 'filmmakers', MAKER_COLS, list(makers.values()), lambda m: key(m['name']))
    if layout == 'split':
        films, credits, held = split_tables(pub)
        films.sort(key=lambda f: film_sort(f['film_id']))
        files['films'] = write_split(d, 'films', FILMS_TABLE_COLS, films, lambda r: key(r['title']))
        files['credits'] = write_split(d, 'credits', CREDIT_FILE_COLS, credits,
                                       lambda r: key(makers[r['filmmaker_id']]['name']))
        files['credit-facts'] = write_split(d, 'credit-facts', CREDIT_FACT_COLS, held,
                                            lambda r: key(makers[r['filmmaker_id']]['name']))
    else:
        files['films'] = write_split(d, 'films', ['row', 'filmmaker_id'] + FILM_COLS, pub,
                                     lambda r: key(makers[r['filmmaker_id']]['name']))
    if not lists_dir(path):   # since 13 Dec 2026 the vocabularies are atlas/master/lists/, edited by hand; never written here
        with open(f'{d}/lists.csv', 'w', newline='', encoding='utf-8') as fh:
            w = csv.writer(fh, lineterminator='\n')
            for r in wb['Lists'].iter_rows(values_only=True):
                r = [raw(v) for v in r]
                while r and r[-1] == '':
                    r.pop()
                w.writerow(r)
    groups = {'proposals': [], 'leads': []}
    for r in queue:
        if r.get('queue_status') not in OPEN:
            groups.setdefault(history_kind(r), []).append(r)
        elif r.get('queue_action') == 'lead':
            groups['leads'].append(r)
        else:
            groups['proposals'].append(r)
    h = history_dir(path)                        # atlas/history/ (atlas/queue/ in the layout before Dec 2026)
    for base, rs in groups.items():
        past = base.startswith('history-')
        files[base] = write_split(h if past else q, base, QCOLS, rs, history_key if past else lambda r: key(r.get('name')))
    for f in os.listdir(q):                      # files of a kind that no longer has rows (and the old history.csv);
        m = QUEUE_FILE.match(f)                  # once atlas/history/ exists, history files left in atlas/queue/ (their
        if m and (m.group(1) not in groups or (h != q and m.group(1).startswith('history'))):  # rows were read and are
            os.remove(os.path.join(q, f))        # now written in atlas/history/)
    if h != q:
        for f in os.listdir(h):
            m = HISTORY_FILE.match(f)
            if m and m.group(1) not in groups:
                os.remove(os.path.join(h, f))
    return files

if __name__ == '__main__':
    # python3 tools/atlas/atlasio.py <atlas folder> <out.xlsx> [template.xlsx]: write the atlas as one workbook
    # (into a copy of the template, keeping its formatting and drop-downs, when one is given)
    # python3 tools/atlas/atlasio.py <atlas folder> --tidy: rewrite the CSV files in their standard layout (ids, files)
    # python3 tools/atlas/atlasio.py <atlas folder> --split <folder>: move the films files of the credit-row layout into
    # <folder> (e.g. archive/films-credit-rows-YYYY-MM-DD/; nothing is deleted) and write the separate films and credits
    # tables. Every credit row converts back cell for cell: facts a credit row holds apart from its film's row are kept
    # in credit-facts*.csv (schema.split_tables); the report lists them.
    src, dst = sys.argv[1], sys.argv[2]
    if dst == '--tidy':
        print('tidy:', save(load(src), src)); sys.exit()
    if dst == '--split':
        if master_layout(src) == 'split':
            sys.exit('split: the master already has separate films and credits tables')
        mem, rows_now = load(src), row_numbers(src)
        to = sys.argv[3]
        os.makedirs(to, exist_ok=True)
        m = os.path.join(src, 'master')
        for f in files_of(m, 'films'):
            if os.path.exists(os.path.join(to, f)):
                sys.exit(f'split: {to}/{f} already exists; nothing moved')
        names = files_of(m, 'films')
        for f in names:
            os.replace(os.path.join(m, f), os.path.join(to, f))
        with open(os.path.join(to, FILMS_FILES), 'w', encoding='utf-8', newline='') as fh:   # for --join: the same files
            fh.write(''.join(f + '\n' for f in names))
        print('split:', save(mem, src, layout='split', row_map=rows_now))
        for fid, cols in sorted(film_fact_splits(master_film_rows(src)).items()):
            print(f'  film {fid}: its credit rows differ on {", ".join(cols)}; the film row takes, field by field, the '
                  'value they share; each credit row keeps its own in credit-facts')
        held = [r for f in files_of(os.path.join(src, 'master'), 'credit-facts')
                for r in read(os.path.join(src, 'master', f))]
        for mid in sorted({h['filmmaker_id'] for h in held if not h['film_id']}):
            print(f'  filmmaker {mid}: a credit row with no film_id; its film facts are kept in credit-facts')
        print(f'  held credit facts: {len(held)}'); sys.exit()
    if dst == '--join':
        # python3 tools/atlas/atlasio.py <atlas folder> --join <folder>: back to one row per credit, in the films file
        # names --split recorded in <folder>/films-files.txt (so the master is byte-identical to before the split when
        # nothing changed since). The split tables are moved into <folder>/split-tables/ (nothing is deleted).
        if master_layout(src) != 'split':
            sys.exit('join: the master already has one row per credit')
        to = sys.argv[3]
        listed = os.path.join(to, FILMS_FILES)
        if not os.path.exists(listed):
            sys.exit(f'join: {listed} is missing (written by --split); nothing changed')
        names = [x.strip() for x in open(listed, encoding='utf-8') if x.strip()]
        mem, rows_now = load(src), row_numbers(src)
        m, keep = os.path.join(src, 'master'), os.path.join(to, 'split-tables')
        moving = [f for base in ('films', 'credits', 'credit-facts') for f in files_of(m, base)]
        if any(os.path.exists(os.path.join(keep, f)) for f in moving):
            sys.exit(f'join: {keep} already holds split tables; nothing changed')
        os.makedirs(keep, exist_ok=True)
        for f in moving:
            os.replace(os.path.join(m, f), os.path.join(keep, f))
        for f in names:                                 # the recorded names decide the files' name ranges (write_split)
            open(os.path.join(m, f), 'w').close()
        print('join:', save(mem, src, layout='credit rows', row_map=rows_now)); sys.exit()
    tpl = sys.argv[3] if len(sys.argv) > 3 else None
    mem = load(src)
    if not tpl:
        mem.save(dst); print('wrote', dst); sys.exit()
    wb = load_workbook(tpl)
    for name in ('Published', 'Queue', 'Lists'):
        ws, ms = wb[name], mem[name]
        first = 1 if name == 'Lists' else 3
        rows = list(ms.iter_rows(min_row=first, values_only=True))
        for n, r in enumerate(rows, first):
            for i, v in enumerate(r, 1):
                ws.cell(n, i).value = v
        for n in range(first + len(rows), ws.max_row + 1):
            for i in range(1, ws.max_column + 1):
                ws.cell(n, i).value = None
    wb.save(dst)
    print('wrote', dst, {n: len(sheet_dicts(mem[n], raw)) for n in ('Published', 'Queue')})
