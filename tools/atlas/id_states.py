"""Derive every id's recorded state for atlas/master/ids.csv (Task 2, item E), from evidence in the atlas alone.

The merge runs this once, on the first run after ids.csv has no state column: it fills state and state_basis on
every existing row and adds one row for every other id the evidence names. After that, ids.Table.sync() keeps the
states in step with each merge. Nothing here is typed by hand; every state comes from one of these:

  active                    the id has a record in Published (filmmaker_id for DIR, film_id for FILM)
  former                    an existing ids.csv alias row; or a removed temporary id whose History name and film are
                            those of a filmmaker added again later (the add filmmaker row and the rows that name the
                            old id are cited)
  confirmed duplicate       History removed it with the note "Duplicate of <id>"; it resolves to that id
  unpublished collaborator  a co_directed_with in Published names it and it has no record
  removed                   History removed its record (or every credit of it)
  unresolved                the evidence settles nothing (for example a lead closed without publication)

The universe: every id in ids.csv (both columns), every Published id, every id-like co_directed_with token in
Published, every DIR-/FILM- number in the Queue or its History, and every code in tools/atlas/traced-ids.csv (the
old codes Task 1 traced on 13 Dec 2026: each stays registered even when it is found only in History, with its state
from History). Other temporary ids found only in History are not registered (except one shown to be a filmmaker added
again). Standard library only."""
import collections, csv, glob, os, re, unicodedata

import ids as IDS

CO_ID = re.compile(r'[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9_]+)+')
DUP = re.compile(r'\bDuplicate (?:film credit )?of ([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9_]+)+)')
TRACED = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'traced-ids.csv')
ORDER = ['former', 'confirmed duplicate', 'active', 'removed', 'unpublished collaborator', 'unresolved']


def _rows(path):
    with open(path, encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))


def queue_rows(atlas):
    """Every Queue and History row (lands proposals excluded), as written."""
    out = []
    for f in sorted(glob.glob(os.path.join(atlas, 'queue', '*.csv')) + glob.glob(os.path.join(atlas, 'history', '*.csv')), key=os.path.basename):
        if not os.path.basename(f).startswith('lands'):
            out.extend(_rows(f))
    return out


def traced_codes(path=TRACED):
    """{id: (kind, traced_by)} from traced-ids.csv (empty when the file is absent)."""
    if not os.path.exists(path):
        return {}
    return {r['id'].strip(): (r['kind'].strip() or 'filmmaker', r['traced_by'].strip()) for r in _rows(path) if r['id'].strip()}


def fold(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', s).strip()


def derive(table, published_rows, queue, on, traced=None):
    """Fill state/state_basis on table (an ids.Table read from a file without them) and add the missing rows.
    published_rows: Published as dicts; queue: Queue and History rows as dicts. Returns {state: count added}."""
    v = lambda x: str(x or '').strip()
    pub = {'filmmaker': set(), 'film': set()}
    co_refs = collections.defaultdict(list)
    for r in published_rows:
        mid, fid = v(r.get('filmmaker_id')), v(r.get('film_id'))
        if mid:
            pub['filmmaker'].add(mid)
        if fid:
            pub['film'].add(fid)
        for t in IDS.split_ids(r.get('co_directed_with')):
            if CO_ID.fullmatch(t):
                co_refs[t].append(f'{fid}/{mid}')
    by_id = collections.defaultdict(list)
    for r in queue:
        for c in ('filmmaker_id', 'film_id', 'queue_target'):
            if v(r.get(c)):
                by_id[v(r[c])].append((c, r))

    def story(i):
        rem, dup, who, st = [], None, '', collections.Counter()
        for c, r in by_id.get(i, []):
            a, s = v(r.get('queue_action')), v(r.get('queue_status'))
            st[(a, s)] += 1
            who = who or v(r.get('name')) or v(r.get('title'))
            if a == 'remove' and s in ('merged', 'removed') and (v(r.get('queue_target')) == i or c == 'filmmaker_id'):
                if r['qid'] not in rem:
                    rem.append(r['qid'])
                m = DUP.search(r.get('review_note') or '')
                if m and m.group(1) != i and v(r.get('queue_target')) == i:
                    dup = (m.group(1), r['qid'])
        return rem, dup, who, st

    # existing rows: aliases are "former"
    for r in table.rows:
        r['state'], r['state_basis'] = ('former' if IDS.is_alias(r) else 'active'), ''
    known = set(table.reg) | {r['current_id'] for r in table.rows}
    universe = {}
    for r in table.rows:
        universe.setdefault(r['current_id'], r['kind'])
    for k in pub:
        for i in pub[k]:
            universe.setdefault(i, k)
    for t in co_refs:
        universe.setdefault(t, 'filmmaker')
    traced = traced_codes() if traced is None else traced
    for t, (k, _) in traced.items():
        universe.setdefault(t, k)
    for i in by_id:
        k = IDS.kind_of(i)
        if k:
            universe.setdefault(i, k)
    new = {}

    def put(i, cur, kind, state, basis):
        new[i] = {'former_id': i, 'current_id': cur, 'kind': kind, 'assigned_on': on, 'state': state,
                  'state_basis': basis}

    # a removed temporary filmmaker id whose History name and film are those of a filmmaker added again later
    adds = [r for r in queue if v(r.get('queue_action')) in ('add filmmaker', 'lead') and v(r.get('queue_status')) == 'merged'
            and v(r.get('filmmaker_id')) in pub['filmmaker']]
    hist = collections.defaultdict(lambda: {'names': set(), 'films': set(), 'removed': []})
    for r in queue:
        y = v(r.get('filmmaker_id'))
        if not y or y in known or y in pub['filmmaker'] or IDS.is_canonical(y):
            continue
        h = hist[y]
        if v(r.get('name')):
            h['names'].add(fold(r['name']))
        if v(r.get('film_id')):
            h['films'].add(table.resolve(v(r['film_id'])))
        if v(r.get('queue_action')) == 'remove' and v(r.get('queue_status')) in ('merged', 'removed') and r['qid'] not in h['removed']:
            h['removed'].append(r['qid'])
    for y, h in sorted(hist.items()):
        if not h['removed']:
            continue
        hits = sorted({(v(a['filmmaker_id']), a['qid'], table.resolve(v(a.get('film_id')))) for a in adds
                       if fold(a.get('name')) in h['names'] and table.resolve(v(a.get('film_id'))) in h['films']})
        if len({x for x, _, _ in hits}) == 1:
            x, q, f = hits[0]
            named = sorted({r['qid'] for r in queue if y in (r.get('review_note') or '') and v(r.get('queue_status')) == 'merged'
                            and v(r.get('queue_action')) != 'remove' and r['qid'] != q})
            put(y, x, 'filmmaker', 'former',
                f'removed ({", ".join(h["removed"][-2:])}); added again as {x} by {q} (merged add filmmaker, same name, same film {f})'
                + (f'; {", ".join(named)} (merged) name {y} in their notes and point its references to {x}' if named else ''))
            universe.pop(y, None)

    for i in sorted(universe):
        if i in table.reg or i in new:
            continue
        kind = universe[i]
        if i in pub.get(kind, ()):
            put(i, i, kind, 'active', '')
            continue
        rem, dup, who, st = story(i)
        hist_s = ', '.join(f'{a} {s} {n}' for (a, s), n in sorted(st.items()))
        if i in co_refs:
            basis = (f'named in co_directed_with of {"; ".join(co_refs[i][:4])}' + (' …' if len(co_refs[i]) > 4 else '')
                     + '; no filmmaker record in Published')
            if not st:
                put(i, i, kind, 'unresolved', basis + '; not in the Queue or History')
            else:
                put(i, i, kind, 'unpublished collaborator', basis + (f'; History: {who}' if who else '')
                    + (f'; its record was removed ({", ".join(rem[-3:])})' if rem else ''))
            continue
        if dup:
            target = table.resolve(dup[0])
            if target in table.reg or target in universe or IDS.is_canonical(target):
                put(i, target, kind, 'confirmed duplicate',
                    f'removed as "Duplicate of {dup[0]}" ({dup[1]})' + (f'; {dup[0]} is now {target}' if target != dup[0] else ''))
                continue
        if rem:
            put(i, i, kind, 'removed', f'removed from Published ({", ".join(rem[-3:])}); {who}'.strip('; '))
            continue
        if st and all(a == 'lead' or s == 'rejected' for (a, s) in st):
            why = f'never published: only {hist_s} in the Queue ({who}); none of the six states fits a lead closed without publication; the number is not reused'
        else:
            why = f'not in Published; Queue/History: {hist_s or "none"}' + (f'; {who}' if who else '')
        put(i, i, kind, 'unresolved', why)

    for i, r in new.items():                     # say where a traced code came from
        if i in traced and i not in table.reg:
            r['state_basis'] = (r['state_basis'] + '; ' if r['state_basis'] else '') + f'traced by {traced[i][1]}'
    rank = {s: n for n, s in enumerate(ORDER)}
    for r in sorted(new.values(), key=lambda r: (rank[r['state']], r['kind'], r['former_id'])):
        table._add(r)
    table.has_states = True
    return collections.Counter(r['state'] for r in new.values())
