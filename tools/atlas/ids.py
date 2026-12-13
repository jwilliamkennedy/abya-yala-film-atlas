"""Stable record identifiers for the atlas (John, 13 Dec 2026: "identifiers that make sense ... Q, Dir, Film").

  filmmakers   DIR-NNNN    four digits (five once past 9999); a number is never reused
  films        FILM-NNNN   a co-directed film is one FILM id, on each director's credit row
  Queue rows   Q000000     (qid; unchanged)        lands   LAND-... / NAME-... (unchanged)

<atlas>/master/ids.csv is the permanent alias table: one row per former id (former_id, current_id, kind, assigned_on).
Nothing is ever deleted from it, so an old id written anywhere (a Queue row, an old link, a selection saved in a
browser) still resolves. New Queue rows may carry any temporary id, or none: the merge gives them the next DIR/FILM
number and records the temporary id here. The scheme is in force once ids.csv exists (active()).

This module needs only the standard library (auto_accept.py runs without openpyxl)."""
import csv, datetime, json, os, re

KINDS = {'filmmaker': 'DIR', 'film': 'FILM'}
CANON = {k: re.compile(p + r'-(\d{4,})') for k, p in KINDS.items()}
QID = re.compile(r'Q\d{6,}')
COLS = ['former_id', 'current_id', 'kind', 'assigned_on']
ID_COLS = ('queue_target', 'filmmaker_id', 'film_id', 'co_directed_with')
CLEAR = '[clear]'                                     # in a correct row: empty this cell in Published
NO_CLEAR = ('filmmaker_id', 'film_id', 'name', 'title')
TOKEN = re.compile(r'[A-Za-z0-9_-]+')                 # an id is a whole token: DIR-0059 never matches inside DIR-0059-W1031-4
ID_LIKE = re.compile(r'[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9_]+)+')
DATE = re.compile(r'(?<!\d)(20\d\d)-?(0[1-9]|1[0-2])-?(0[1-9]|[12]\d|3[01])(?!\d)')

def is_canonical(i, kind=None):
    i = (i or '').strip()
    return any(CANON[k].fullmatch(i) for k in ([kind] if kind else KINDS))

def number(i, kind):
    m = CANON[kind].fullmatch((i or '').strip())
    return int(m.group(1)) if m else None

def make(kind, n):
    return f'{KINDS[kind]}-{n:04d}'

def kind_of(i):
    return next((k for k in KINDS if CANON[k].fullmatch((i or '').strip())), None)

def split_ids(cell):
    return [x.strip() for x in re.split(r'\s*;\s*', str(cell or '')) if x.strip()]

def date_of(i):
    """The date embedded in an old id (Q20261108-01, LEAD-20261031-0057, ALIAS-2026-10-31), as YYYYMMDD, or ''."""
    m = DATE.search(i or '')
    return ''.join(m.groups()) if m else ''

def order_key(i):
    """The migration's numbering order: oldest first by the date embedded in the old id, then ids without a date;
    within each, by the old id."""
    return (date_of(i) or '99999999', i)

def path_of(atlas):
    return os.path.join(atlas, 'master', 'ids.csv')

def active(atlas):
    """True once the atlas has been migrated to the DIR/FILM scheme (ids.csv exists)."""
    return os.path.isdir(os.path.join(atlas, 'master')) and os.path.exists(path_of(atlas))

def today():
    return datetime.date.today().isoformat()

class Table:
    """The alias table: former id -> current id (transitive), plus minting of new numbers."""
    def __init__(self, rows=(), file=None):
        self.file, self.rows, self.map = file, [], {}
        for r in rows:
            self._add({c: (r.get(c) or '').strip() for c in COLS})

    def _add(self, r):
        if not r['former_id'] or not r['current_id']:
            return
        self.rows.append(r)
        self.map[r['former_id']] = r

    def __len__(self):
        return len(self.rows)

    def is_former(self, i):
        return (i or '').strip() in self.map

    def resolve(self, i):
        """Former id -> current id, following chains (a current id can itself be retired later). Anything else is
        returned unchanged (stripped)."""
        i = (i or '').strip()
        seen = set()
        while i in self.map and i not in seen:
            seen.add(i)
            i = self.map[i]['current_id']
        return i

    def resolve_list(self, cell):
        """A "; " list of ids (co_directed_with): each former id resolved; names and other text kept as written.
        The cell is returned exactly as given when nothing in it changes."""
        toks = split_ids(cell)
        new = [self.resolve(t) for t in toks]
        return '; '.join(new) if new != toks else (cell or '')

    def mapping(self):
        """{former id: final current id} for every row."""
        return {f: self.resolve(f) for f in self.map}

    def numbers(self, kind):
        out = set()
        for r in self.rows:
            for c in ('former_id', 'current_id'):
                n = number(r[c], kind)
                if n is not None:
                    out.add(n)
        return out

    def mint(self, kind, taken=()):
        """The next free id of this kind: one past the highest number used in this table or in `taken` (every id the
        caller can see: Published, the Queue and its history). Numbers are never reused, so an old link can never
        point at someone else."""
        nums = self.numbers(kind) | {n for n in (number(t, kind) for t in taken) if n is not None}
        return make(kind, max(nums | {0}) + 1)

    def record(self, former, current, kind, on=None):
        former, current = (former or '').strip(), (current or '').strip()
        if not former or former == current:
            return
        if former in self.map:
            if self.resolve(former) == self.resolve(current):
                return
            raise ValueError(f'ids.csv: {former} already resolves to {self.resolve(former)}, not {current}')
        if kind not in KINDS or not is_canonical(current, kind):
            raise ValueError(f'ids.csv: {current} is not a {kind} id')
        self._add({'former_id': former, 'current_id': current, 'kind': kind, 'assigned_on': on or today()})

    def save(self, file=None):
        file = file or self.file
        with open(file, 'w', newline='', encoding='utf-8') as fh:
            w = csv.DictWriter(fh, fieldnames=COLS, lineterminator='\n')
            w.writeheader()
            w.writerows(self.rows)

def load(atlas):
    """The atlas's alias table (empty, but with its file path, before the migration)."""
    p = path_of(atlas)
    rows = []
    if os.path.exists(p):
        with open(p, encoding='utf-8-sig', newline='') as fh:
            rows = list(csv.DictReader(fh))
    return Table(rows, p)

def translator(mapping):
    """A function that rewrites every whole-token occurrence of a mapped id in a text (JSON, CSV, JS) and returns
    (new text, number of replacements). Tokens are maximal runs of letters, digits, "_" and "-", so an id inside a
    longer id is never touched."""
    def tr(text):
        n = 0
        def sub(m):
            nonlocal n
            t = m.group()
            if t in mapping:
                n += 1
                return mapping[t]
            return t
        return TOKEN.sub(sub, text), n
    return tr

# ---------------------------------------------------------------------------------------------- the beta's resolver
JS_RUNTIME = r'''(function(){
 'use strict';
 var M=new Map(Object.entries(window.ATLAS_FORMER_IDS||{}));
 function resolve(id){var s=String(id==null?'':id),seen=0;while(M.has(s)&&seen++<20)s=M.get(s);return s;}
 function translate(text){return String(text).replace(/[A-Za-z0-9_-]+/g,function(t){return M.has(t)?resolve(t):t;});}
 window.AtlasIds=Object.freeze({resolve:resolve,translate:translate});
 if(!M.size)return;
 // Old links: ?maker=, ?film=, #maker=..., #view=...&record=... and shared selections are translated before any
 // script reads the address (this file loads before atlas-route.js and the map).
 function params(s){
  var p=new URLSearchParams(s),out=new URLSearchParams(),changed=false;
  p.forEach(function(v,k){var t=translate(v);if(t!==v)changed=true;out.append(k,t);});
  return changed?out.toString():s;
 }
 try{
  var u=new URL(location.href),q=u.search,h=u.hash;
  var q2=q?'?'+params(q.slice(1)):'';
  var h2=!h?'':h.indexOf('=')>=0?'#'+params(h.slice(1)):'#'+encodeURIComponent(translate(decodeURIComponent(h.slice(1))));
  if(h2==='#'+encodeURIComponent(decodeURIComponent(h.slice(1))))h2=h;
  if(q2!==q||h2!==h)history.replaceState(history.state,'',u.pathname+q2+h2);
 }catch(e){}
 // Selections saved in this browser (Connect collections, the screening list, recent posters): translated once per
 // version of the table.
 try{
  var mark='atlas-ids-version',ver=String(M.size);
  if(localStorage.getItem(mark)!==ver){
   for(var i=0;i<localStorage.length;i++){
    var k=localStorage.key(i);
    if(!k||!/^(atlas|weave)/.test(k)||k===mark)continue;
    var v=localStorage.getItem(k),t=v==null?v:translate(v);
    if(t!==v)localStorage.setItem(k,t);
   }
   localStorage.setItem(mark,ver);
  }
 }catch(e){}
})();
'''

def write_js(atlas, out):
    """beta/ids-data.js: window.ATLAS_FORMER_IDS (former id -> current id) and the small resolver above. Loaded first
    by beta/index.html and beta/flat.html. Written empty before the migration."""
    table = load(atlas) if active(atlas) else Table()
    head = ('/* Former record ids and the ids that replaced them (atlas/master/ids.csv in the research repository), built by\n'
            '   tools/atlas/build.py. Old links and selections saved in this browser keep working. */\n')
    data = json.dumps(dict(sorted(table.mapping().items())), ensure_ascii=False, separators=(',', ':'))
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write(head + 'window.ATLAS_FORMER_IDS=' + data + ';\n' + JS_RUNTIME)
    return len(table)

def read_js(path):
    """The mapping back out of a written ids-data.js (used by tools/pages/build.py for the old maker pages)."""
    if not os.path.exists(path):
        return {}
    t = open(path, encoding='utf-8').read()
    i = t.find('window.ATLAS_FORMER_IDS=')
    if i < 0:
        return {}
    obj, _ = json.JSONDecoder().raw_decode(t, i + len('window.ATLAS_FORMER_IDS='))
    return obj

# ---------------------------------------------------------------------------------------------- the one-off migration
URLISH = re.compile(r'(_url|_source|_page|_original)$|^more_sources$')
OPEN = ('new', 'needs more', 'accepted')
CANON_ANY = re.compile(r'(?<![A-Za-z0-9_-])(?:DIR|FILM)-\d{4,}(?![A-Za-z0-9_-])')

def _taken(atlas):
    """Every DIR-/FILM- number that appears anywhere in the atlas (master, Queue and its history, legacy files), so
    that no number already used by anyone, published or not, is given out again."""
    out = set()
    for sub in ('master', 'queue', 'legacy'):
        d = os.path.join(atlas, sub)
        for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            if f.endswith(('.csv', '.json')):
                out.update(CANON_ANY.findall(open(os.path.join(d, f), encoding='utf-8').read()))
    return out

def _records(raw):
    """RFC 4180 records of a CSV text with their exact source bytes (as auto_accept.py does)."""
    import io
    stream = io.StringIO(raw, newline='')
    reader = csv.reader(stream, strict=True)
    header = next(reader, None)
    head = raw[:stream.tell()]
    out, start = [], stream.tell()
    for cells in reader:
        end = stream.tell()
        out.append({'cells': cells, 'raw': raw[start:end]})
        start = end
    return header, head, out

def _open_queue(atlas, table, log):
    """Resolve the id cells (queue_target, filmmaker_id, film_id, co_directed_with) of OPEN Queue rows (proposals and
    leads; new, needs more, accepted). Only the records that change are written again; every other byte stays, and the
    file is parsed back and compared before it is saved (Queue README, 21 Nov 2026). History files keep their ids."""
    import io
    q = os.path.join(atlas, 'queue')
    total = 0
    for f in sorted(os.listdir(q)):
        if not re.match(r'^(proposals|leads)(-[a-z]{1,2}-[a-z]{1,2})?\.csv$', f):
            continue
        p = os.path.join(q, f)
        raw = open(p, encoding='utf-8', newline='').read()
        header, head, recs = _records(raw)
        if header is None:
            continue
        nl = '\r\n' if '\r\n' in raw[:5000] else '\n'
        idx = {h: i for i, h in enumerate(header)}
        changed = 0
        for rec in recs:
            cells = rec['cells']
            if len(cells) != len(header):
                raise SystemExit(f'{f}: a record has {len(cells)} cells, the header {len(header)}: stop (Queue README)')
            if cells[idx['queue_status']].strip() not in OPEN:
                continue
            new = list(cells)
            for c in ID_COLS:
                v = cells[idx[c]]
                nv = table.resolve_list(v) if c == 'co_directed_with' else (table.resolve(v) if table.is_former(v) else v)
                new[idx[c]] = nv
            if new != cells:
                buf = io.StringIO(newline='')
                csv.writer(buf, lineterminator=nl).writerow(new)
                rec['raw'], rec['new'] = buf.getvalue(), new
                changed += 1
        if not changed:
            continue
        text = head + ''.join(r['raw'] for r in recs)
        h2, _, back = _records(text)
        assert h2 == header and len(back) == len(recs)
        for a, b in zip(recs, back):
            want = a.get('new', a['cells'])
            if b['cells'] != want:
                raise SystemExit(f'{f}: a record did not survive the rewrite; nothing written')
            if 'new' not in a and b['raw'] != a['raw']:
                raise SystemExit(f'{f}: bytes of an unchanged record moved; nothing written')
            diff = [header[i] for i, (x, y) in enumerate(zip(a['cells'], want)) if x != y]
            if set(diff) - set(ID_COLS):
                raise SystemExit(f'{f}: a rewrite touched {diff}; nothing written')
        with open(p, 'w', encoding='utf-8', newline='') as fh:
            fh.write(text)
        log(f'  queue/{f}: {changed} open rows had former ids in their id cells')
        total += changed
    return total

def migrate(atlas, on=None, log=print):
    """Move the atlas to DIR-/FILM- ids. Safe to run again: a migrated atlas only has its open Queue rows resolved."""
    import shutil, sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import atlasio, merge
    on = on or today()
    table = load(atlas)
    wb = atlasio.load(atlas)
    ws = wb['Published']
    head = [c.value for c in ws[2]]
    C = {h: i + 1 for i, h in enumerate(head) if h}
    rows = [r for r in range(3, ws.max_row + 1) if any(ws.cell(r, i).value not in (None, '') for i in C.values())]
    cell = lambda r, c: '' if ws.cell(r, C[c]).value is None else str(ws.cell(r, C[c]).value).strip()
    makers = list(dict.fromkeys(cell(r, 'filmmaker_id') for r in rows))
    films = list(dict.fromkeys(cell(r, 'film_id') for r in rows if cell(r, 'film_id')))
    before = {'filmmakers': len(makers), 'credit rows': len(rows), 'films': len(films)}
    taken = _taken(atlas)
    bad = [i for i in makers + films if not TOKEN.fullmatch(i)]
    if bad:
        raise SystemExit(f'ids that are not single tokens: {bad[:10]}')
    stats = {'filmmakers renumbered': 0, 'films renumbered': 0, 'titled credits without film_id given one': 0}
    for kind, ids in (('filmmaker', makers), ('film', films)):
        todo = sorted((i for i in ids if not is_canonical(i, kind) and not table.is_former(i)), key=order_key)
        for i in todo:
            table.record(i, table.mint(kind, taken), kind, on)
            stats[f'{kind}s renumbered'] += 1
    mp = table.mapping()
    # a titled credit with no film_id gets one only when it has a credit source; without one the check would reject it
    # as a new film with no film_source, so it stays as it is (and stays off the beta, as before)
    blank = {}
    for r in rows:
        if not cell(r, 'film_id') and cell(r, 'title'):
            if cell(r, 'film_source'):
                blank[r] = table.mint('film', taken | set(blank.values()))
                stats['titled credits without film_id given one'] += 1
            else:
                log(f'  left without a film_id (no film_source): {cell(r, "filmmaker_id")} "{cell(r, "title")}"')
    tr = translator(mp)
    # 1. the master, through the Published sheet (machine columns included: they become legacy/published-json.csv)
    hits = {}
    disk = {}                                  # (old filmmaker_id, old film_id, title) -> (new, new): keeps "row"
    for r in rows:
        old = (cell(r, 'filmmaker_id'), cell(r, 'film_id'), cell(r, 'title'))
        for c, i in C.items():
            v = ws.cell(r, i).value
            if not isinstance(v, str) or not v:
                continue
            if c in ('filmmaker_id', 'film_id'):
                nv = table.resolve(v.strip()) if table.is_former(v.strip()) else v
            elif c == 'co_directed_with':
                nv = table.resolve_list(v)
            else:
                nv, n = tr(v)
                if n and URLISH.search(c):
                    log(f'  kept as written (a link): {c} on {old[0]}')
                    nv = v
            if nv != v:
                ws.cell(r, i).value = nv
                hits[c] = hits.get(c, 0) + 1
        if r in blank:
            ws.cell(r, C['film_id']).value = blank[r]
        disk[old] = (cell(r, 'filmmaker_id'), cell(r, 'film_id'))
    d, q = os.path.join(atlas, 'master'), os.path.join(atlas, 'queue')
    for f in atlasio.files_of(d, 'films'):
        p = os.path.join(d, f)
        with open(p, encoding='utf-8', newline='') as fh:
            rd = csv.DictReader(fh)
            cols, recs = rd.fieldnames, list(rd)
        for x in recs:
            x['filmmaker_id'], x['film_id'] = disk.get((x['filmmaker_id'], x['film_id'], x['title']), (x['filmmaker_id'], x['film_id']))
        atlasio.write(p, cols, recs)
    # atlasio.save also rewrites the Queue files and legacy/queue-json.csv: keep their bytes, they are handled below
    keep = {}
    for f in os.listdir(q):
        keep[os.path.join(q, f)] = open(os.path.join(q, f), 'rb').read()
    qj = atlasio.legacy(atlas, 'queue-json.csv')
    keep[qj] = open(qj, 'rb').read()
    atlasio.save(wb, atlas)
    for f in os.listdir(q):
        if os.path.join(q, f) not in keep:
            os.remove(os.path.join(q, f))
    for p, b in keep.items():
        open(p, 'wb').write(b)
    # 2. legacy files that are not written from the sheet: exact-token replacement
    for p in (qj, os.path.join(atlas, 'legacy', 'snapshot-2026-11-08.json')):
        if os.path.exists(p):
            t = open(p, encoding='utf-8', newline='').read()
            t2, n = tr(t)
            if p.endswith('.json'):
                json.loads(t2)
            if n:
                open(p, 'w', encoding='utf-8', newline='').write(t2)
            log(f'  legacy/{os.path.basename(p)}: {n} ids replaced')
    # 3. open Queue rows
    stats['open Queue rows resolved'] = _open_queue(atlas, table, log)
    # 4. the alias table and the fingerprint
    table.save()
    pub = atlasio.load(atlas)['Published']
    open(atlasio.fp_path(atlas), 'w').write(merge.fingerprint(pub) + '\n')
    after_rows = [r for r in pub.iter_rows(min_row=3, values_only=True) if any(v not in (None, '') for v in r)]
    ph = [c.value for c in pub[2]]
    mi, fi = ph.index('filmmaker_id'), ph.index('film_id')
    after = {'filmmakers': len({r[mi] for r in after_rows}), 'credit rows': len(after_rows),
             'films': len({r[fi] for r in after_rows if r[fi]})}
    stats.update({'cells changed by column': hits, 'former ids recorded (ids.csv)': len(table), 'before': before, 'after': after})
    return stats
