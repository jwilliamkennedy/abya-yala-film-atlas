"""Move accepted Queue rows into Published (run after checking each row against its source).

usage: python3 tools/atlas/merge.py <atlas folder (CSV files; see atlasio.py)>
  queue_status "accepted" rows are applied, then marked "merged" (they stay in the Queue as the record of the change):
    add filmmaker / add film / lead   the row is appended to Published (a lead becomes published)
    correct   queue_target = a film_id: the film's facts (title, year, languages, themes, image, watch ...) go to every
              credit row of that film, the credit's own columns (credit, credit_note, co_directed_with, film_source,
              film_notes, film_checked) to the row of the filmmaker_id the Queue row names;
              queue_target = a filmmaker_id: the filmmaker columns of all their rows take the Queue row's values;
              a blank cell leaves the value unchanged, a cell that reads exactly "[clear]" empties it
    remove    the target rows leave Published and are copied back into the Queue (status "removed"): nothing is deleted;
              queue_target = a film_id with filmmaker_id set removes only that filmmaker's credit on the film
language_codes is written from languages and the language list on every Published row (it is never typed).
Writes the Published fingerprint
(atlas/master/PUBLISHED.sha256) that the check uses to spot edits made outside this step.
The master's films are read and written in either layout (one row per credit, or separate films and credits tables;
schema.master_layout); the Published sheet and its fingerprint are the same in both.
Ids (once atlas/master/ids.csv exists; tools/atlas/ids.py): a former id in a Queue row is read as the id that replaced
it. A new filmmaker or film whose id is temporary (any id that is not DIR-NNNN / FILM-NNNN and not yet published) or
blank gets the next DIR-/FILM- number; the temporary id is recorded in ids.csv as a former id, and references to it in
this batch (queue_target, filmmaker_id, co_directed_with) and in Published co_directed_with are rewritten.
Id states: the first run on an ids.csv without the state column derives every id's state and the missing rows
(id_states.py); after that (once ids.csv has the state column): after the batch, every Published id is "active" in ids.csv, and an id
that left Published becomes "removed" ("unpublished collaborator" while a co_directed_with still names it); see
ids.Table.sync."""
import sys, hashlib, json, datetime, copy
from openpyxl import load_workbook
sys.path.insert(0, __import__('os').path.dirname(__file__))
from schema import *
import ids as IDS

def fingerprint(ws):
    h = hashlib.sha256()
    for row in ws.iter_rows(min_row=2, values_only=True):
        h.update(json.dumps([None if v in ('', None) else str(v) for v in row], ensure_ascii=False).encode())
    return h.hexdigest()

def legacy_fingerprint(path, ws):
    """The fingerprint as written before 13 Dec 2026, when the Published sheet also carried maker_json and film_json
    (atlas/legacy/published-json.csv). Accepted by the check until the next merge writes the new one."""
    import csv, os
    p = os.path.join(path, 'legacy', 'published-json.csv')
    if not os.path.isdir(path) or not os.path.exists(p):
        return None
    csv.field_size_limit(10 ** 9)
    mach = {(m['filmmaker_id'], m['film_id']): m for m in csv.DictReader(open(p, encoding='utf-8', newline=''))}
    rows = ws.iter_rows(min_row=2, values_only=True)
    head = list(next(rows))
    mi, fi = head.index('filmmaker_id'), head.index('film_id')
    h = hashlib.sha256()
    h.update(json.dumps([None if v in ('', None) else str(v) for v in head + ['maker_json', 'film_json']], ensure_ascii=False).encode())
    for row in rows:
        m = mach.get((row[mi] or '', row[fi] or ''), {})
        row = list(row) + [m.get('maker_json'), m.get('film_json')]
        h.update(json.dumps([None if v in ('', None) else str(v) for v in row], ensure_ascii=False).encode())
    return h.hexdigest()

def number_new(wp, wq, P, Q, table, fold):
    """Give the accepted new rows their DIR-/FILM- ids (see the module note). Returns {temporary id: new id}."""
    def cell(ws, r, c, M):
        x = ws.cell(r, M[c]).value
        return '' if x is None else str(x).strip()
    pub_m = {cell(wp, x, 'filmmaker_id', P) for x in range(3, wp.max_row + 1)} - {''}
    pub_f = {cell(wp, x, 'film_id', P) for x in range(3, wp.max_row + 1)} - {''}
    taken = pub_m | pub_f
    for x in range(3, wq.max_row + 1):          # every id the Queue and its history hold: no number is given twice
        taken.update(cell(wq, x, c, Q) for c in ('filmmaker_id', 'film_id', 'queue_target'))
        taken.update(IDS.split_ids(cell(wq, x, 'co_directed_with', Q)))
    acc = [x for x in range(3, wq.max_row + 1) if cell(wq, x, 'queue_status', Q) == 'accepted']
    batch, by_name = {}, {}
    def new(kind, former=None):
        nid = table.mint(kind, taken)
        taken.add(nid)
        if former:
            table.record(former, nid, kind)
            batch[former] = nid
        return nid
    for x in acc:
        a = cell(wq, x, 'queue_action', Q)
        if a in ('add filmmaker', 'lead'):
            mid = cell(wq, x, 'filmmaker_id', Q)
            if not mid and fold(cell(wq, x, 'name', Q)):
                k = fold(cell(wq, x, 'name', Q))
                wq.cell(x, Q['filmmaker_id']).value = by_name[k] = by_name.get(k) or new('filmmaker')
            elif mid and mid not in pub_m and not IDS.is_canonical(mid, 'filmmaker') and mid not in batch:
                new('filmmaker', mid)
        if a in ('add filmmaker', 'add film', 'lead', 'correct'):
            fid = cell(wq, x, 'film_id', Q)
            if not fid and a != 'correct' and cell(wq, x, 'title', Q):
                wq.cell(x, Q['film_id']).value = new('film')
            elif fid and fid not in pub_f and not IDS.is_canonical(fid, 'film') and fid not in batch:
                new('film', fid)
    for x in acc:                                # references to the temporary ids inside this batch
        for c in ('filmmaker_id', 'film_id', 'queue_target'):
            t = cell(wq, x, c, Q)
            if t in batch:
                wq.cell(x, Q[c]).value = batch[t]
    for ws, M, rows in ((wq, Q, acc), (wp, P, range(3, wp.max_row + 1))):
        for x in rows:
            cd = cell(ws, x, 'co_directed_with', M)
            nv = '; '.join(batch.get(t, t) for t in IDS.split_ids(cd))
            if cd and nv != '; '.join(IDS.split_ids(cd)):
                ws.cell(x, M['co_directed_with']).value = nv
    return batch

def language_codes(languages, look):
    """The codes of a languages cell, from the language list (glottocode), in the same order; "—" for a language that
    has no code yet. language_codes is never typed: the merge writes it from languages."""
    return SEP.join((look.get(l) or '—') for l in split_list(languages))

def fill_language_codes(wp, P, look):
    """Write language_codes on every Published row from its languages (so the cell always agrees with the list)."""
    n = 0
    for pr in range(3, wp.max_row + 1):
        want = language_codes(wp.cell(pr, P['languages']).value, look) or None
        if (wp.cell(pr, P['language_codes']).value or None) != want:
            wp.cell(pr, P['language_codes']).value = want
            n += 1
    return n

def main(path):
    import build, check, atlasio
    wbv = atlasio.load(path)
    # Never replace a mismatched fingerprint with one computed from unreviewed edits.
    from pathlib import Path
    lock = Path(atlasio.fp_path(path))
    if lock.exists():
        expected = lock.read_text().strip()
        if fingerprint(wbv['Published']) != expected and legacy_fingerprint(path, wbv['Published']) != expected:
            raise SystemExit('not merged (atomic batch): Published changed outside the merge. Restore the reviewed master first.')
    pub_rows = build.read_sheet(wbv['Published'], PUBLISHED_COLS)
    q_rows = build.read_sheet(wbv['Queue'], QUEUE_COLS)
    table = IDS.load(path) if IDS.active(path) else None
    # Validate only the actual accepted transaction. No partial publication.
    accepted = [r for r in q_rows if check.v(r.get('queue_status')) == 'accepted']
    errs, _ = check.check_queue(accepted, wbv, pub_rows, table)
    # a land link reviewed as not naming the person's own people does not merge (John, 13 Dec 2026)
    import lands as LANDS
    errs += LANDS.check_links(accepted, pub_rows, LANDS.read_with_pending(path), LANDS.read_pairs(path),
                              table.resolve if table is not None else (lambda x: check.v(x)))[0]
    if errs:
        raise SystemExit('not merged (atomic batch):\n' + '\n'.join(errs))
    wb = atlasio.load(path)
    wp, wq = wb['Published'], wb['Queue']
    ph = [c.value for c in wp[2]]; qh = [c.value for c in wq[2]]
    P = {h: i + 1 for i, h in enumerate(ph) if h}; Q = {h: i + 1 for i, h in enumerate(qh) if h}
    maker_cols = MAKER_COLS
    today = datetime.date.today().isoformat()
    minted = number_new(wp, wq, P, Q, table, fold) if table is not None else {}
    def qv(r, c): return wq.cell(r, Q[c]).value
    def patch(pr, r, c):
        # A correction is always a patch: blank leaves the value unchanged, "[clear]" empties it.
        x = qv(r, c)
        if x in (None, ''):
            return
        if str(x).strip() == IDS.CLEAR:
            if c not in IDS.NO_CLEAR:
                wp.cell(pr, P[c]).value = None
        else:
            wp.cell(pr, P[c]).value = x
    def prow_values(r): return {c: wp.cell(r, i).value for c, i in P.items()}
    applied = {'added': 0, 'corrected': 0, 'removed': 0}
    removed_rows = []
    wp.protection.sheet = False
    for r in range(3, wq.max_row + 1):
        if str(qv(r, 'queue_status') or '').strip() != 'accepted':
            continue
        a, t = str(qv(r, 'queue_action') or '').strip(), str(qv(r, 'queue_target') or '').strip()
        if a in ('add filmmaker', 'add film', 'lead'):
            mid = qv(r, 'filmmaker_id')
            if any(wp.cell(x, P['filmmaker_id']).value == mid and wp.cell(x, P['film_id']).value == qv(r, 'film_id')
                   for x in range(3, wp.max_row + 1)):
                raise SystemExit(f'not merged (atomic batch): Queue row {r}: duplicate credit {mid} / {qv(r, "film_id")}')
            n = wp.max_row + 1
            existing = next((x for x in range(3, wp.max_row + 1) if wp.cell(x, P['filmmaker_id']).value == mid), None)
            for c, i in P.items():
                if c in Q:
                    wp.cell(n, i).value = qv(r, c)
            if existing:  # a film for someone already published: their filmmaker columns come from Published, not the Queue copy
                for c in maker_cols:
                    wp.cell(n, P[c]).value = wp.cell(existing, P[c]).value
            if not existing and wp.cell(n, P['status']).value not in ON_MAP:
                # accepted = identity sourced and directing credit sourced (checked against both pages)
                wp.cell(n, P['status']).value = 'Discovery · directing credit sourced'
                wp.cell(n, P['review_status']).value = 'Credit sourced; identity from source'
            applied['added'] += 1
        elif a == 'correct':
            hit = False
            # aimed at a film_id: the film's own facts go to every credit row of that film (all its directors), the
            # credit's columns only to the row of the filmmaker_id the Queue row names. A row that moves its credit to
            # another film_id changes only that credit.
            qmid = str(qv(r, 'filmmaker_id') or '').strip()
            moves = str(qv(r, 'film_id') or '').strip() not in ('', t)
            for pr in range(3, wp.max_row + 1):
                fid, mid = wp.cell(pr, P['film_id']).value, wp.cell(pr, P['filmmaker_id']).value
                if t == fid:
                    own = not qmid or str(mid) == qmid
                    if own:
                        for c in CREDIT_COLS:
                            patch(pr, r, c)
                    if own or not moves:
                        for c in FILM_FACT_COLS:
                            patch(pr, r, c)
                    hit = hit or own
                if t == mid:
                    for c in maker_cols:
                        if c != 'filmmaker_id':
                            patch(pr, r, c)
                    hit = True
            if not hit:
                raise SystemExit(f'not merged (atomic batch): Queue row {r}: target {t} not found')
            applied['corrected'] += 1
        elif a == 'remove':
            # queue_target = a filmmaker_id: all their rows leave. queue_target = a film_id: only the credit of the
            # filmmaker the row names leaves (a shared film_id also carries co-directors' credits); with no
            # filmmaker_id on the row, every credit on that film_id leaves, as before.
            qmid = str(qv(r, 'filmmaker_id') or '').strip()
            rows = [pr for pr in range(3, wp.max_row + 1)
                    if t == wp.cell(pr, P['filmmaker_id']).value
                    or (t == wp.cell(pr, P['film_id']).value and (not qmid or qmid == wp.cell(pr, P['filmmaker_id']).value))]
            if not rows:
                raise SystemExit(f'not merged (atomic batch): Queue row {r}: removal target {t} not found')
            for pr in rows:
                removed_rows.append(prow_values(pr))
            for pr in sorted(rows, reverse=True):
                wp.delete_rows(pr)
            applied['removed'] += 1
        else:
            continue
        wq.cell(r, Q['queue_status']).value = 'merged'
        wq.cell(r, Q['review_note']).value = ((qv(r, 'review_note') or '') + f' Merged {today}.').strip()
    for vals in removed_rows:
        n = wq.max_row + 1
        for c, v in vals.items():
            if c in Q:
                wq.cell(n, Q[c]).value = v
        wq.cell(n, Q['queue_action']).value = 'remove'; wq.cell(n, Q['queue_status']).value = 'removed'
        wq.cell(n, Q['queue_target']).value = vals.get('film_id') or vals.get('filmmaker_id')
        wq.cell(n, Q['proposed_on']).value = today; wq.cell(n, Q['review_note']).value = f'Removed from Published {today}; restore by setting queue_action "lead" or "add film" and status "accepted".'
    # a renamed land: the name beside its id in the filmmakers' lands cells follows the lands table (16 Dec 2026). The
    # ids are untouched, so no link changes; the table is read as this merge will leave it.
    relabelled = LANDS.relabel_sheet(wp, P['lands'], LANDS.after_merge(path), P['filmmaker_id']) if 'lands' in P else 0
    wp.protection.sheet = True
    fill_language_codes(wp, P, check.language_lookup(wb))
    # Fail before writing any file if the resulting graph introduces a conflict.
    def relation_pairs(records):
        from collections import defaultdict
        works = defaultdict(list)
        for record in records:
            if check.v(record.get('film_id')):
                works[check.v(record['film_id'])].append(record)
        conflicts = set()
        for fid, rs in works.items():
            for i, a in enumerate(rs):
                for b in rs[i+1:]:
                    mids = sorted((check.v(a.get('filmmaker_id')), check.v(b.get('filmmaker_id'))))
                    for reason in filter(None, check.film_conflict(a, b).split(' and ')):
                        conflicts.add((fid, *mids, reason))
        return conflicts
    result_rows = build.read_sheet(wp, PUBLISHED_COLS)
    # every id keeps a recorded state (atlas/master/ids.csv): new ids become "active", ids that left Published
    # "removed" (or "unpublished collaborator" while a co_directed_with names them)
    derived = {}
    if table is not None and not table.has_states and atlasio.is_folder(path):
        # the first run after ids.csv gained no state column: every state is derived from the atlas (id_states.py)
        import id_states
        derived = id_states.derive(table, result_rows, id_states.queue_rows(path), today)
    states = table.sync(result_rows, today) if table is not None else {}
    errors, _ = check.check_published(result_rows, wb, table)
    introduced = relation_pairs(result_rows) - relation_pairs(pub_rows)
    if errors or introduced:
        raise SystemExit('not merged (atomic batch): ' + repr((errors, sorted(introduced))))
    atlasio.save(wb, path)
    import lands as LANDS
    nl = LANDS.merge(path, today)   # accepted rows of atlas/queue/lands-proposals.csv go into atlas/master/lands.csv
    if nl:
        print('lands table:', nl, 'proposals merged')
        # counted, so that the publish run sees a change and rebuilds the beta (it looks for the all-zero result)
        applied['lands'] = nl
    if relabelled:
        print('lands cells:', relabelled, 'filmmakers brought up to the names in the lands table (ids unchanged)')
        applied['land names in cells'] = relabelled
    if table is not None:
        table.save()
        if minted:
            print('new ids:', ', '.join(f'{a} -> {b}' for a, b in minted.items()))
        if derived:
            print('id states derived:', ', '.join(f'{n} {s}' for s, n in derived.most_common()), 'rows added')
        if states:
            print('id states:', ', '.join(f'{i} {o or "(new)"} -> {n}' for i, (o, n) in sorted(states.items())))
    fp = fingerprint(atlasio.load(path)['Published'])
    open(atlasio.fp_path(path), 'w').write(fp + '\n')
    print(applied, '| Published fingerprint', fp[:12])

if __name__ == '__main__':
    main(sys.argv[1])
