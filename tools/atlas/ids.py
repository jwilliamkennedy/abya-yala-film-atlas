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

import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from schema import ID_KINDS as KINDS, CLEAR, NO_CLEAR, OPEN_QUEUE_FILE  # noqa: E402  (one definition for every tool)
CANON = {k: re.compile(p + r'-(\d{4,})') for k, p in KINDS.items()}
QID = re.compile(r'Q\d{6,}')
COLS = ['former_id', 'current_id', 'kind', 'assigned_on']
ID_COLS = ('queue_target', 'filmmaker_id', 'film_id', 'co_directed_with')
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
