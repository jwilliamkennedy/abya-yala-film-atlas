"""Move accepted Queue rows into Published (run after checking each row against its source).

usage: python3 tools/atlas/merge.py <atlas folder (CSV files; see atlasio.py)>
  queue_status "accepted" rows are applied, then marked "merged" (they stay in the Queue as the record of the change):
    add filmmaker / add film / lead   the row is appended to Published (a lead becomes published)
    correct   queue_target = a film_id: that film's row takes the Queue row's cells;
              queue_target = a filmmaker_id: the filmmaker columns of all their rows take the Queue row's values
    remove    the target rows leave Published and are copied back into the Queue (status "removed"): nothing is deleted;
              queue_target = a film_id with filmmaker_id set removes only that filmmaker's credit on the film
Machine columns of Published rows are kept, so unchanged values stay exact. Writes the Published fingerprint
(atlas/master/PUBLISHED.sha256) that the check uses to spot edits made outside this step."""
import sys, hashlib, json, datetime, copy
from openpyxl import load_workbook
sys.path.insert(0, __import__('os').path.dirname(__file__))
from schema import *

def fingerprint(ws):
    h = hashlib.sha256()
    for row in ws.iter_rows(min_row=2, values_only=True):
        h.update(json.dumps([None if v in ('', None) else str(v) for v in row], ensure_ascii=False).encode())
    return h.hexdigest()

def main(path):
    import build, check, atlasio
    wbv = atlasio.load(path)
    pub_rows = build.read_sheet(wbv['Published'], PUBLISHED_COLS)
    q_rows = build.read_sheet(wbv['Queue'], QUEUE_COLS)
    # Validate only the actual accepted transaction. No partial publication.
    accepted = [r for r in q_rows if check.v(r.get('queue_status')) == 'accepted']
    errs, _ = check.check_queue(accepted, wbv, pub_rows)
    if errs:
        raise SystemExit('not merged (atomic batch):\n' + '\n'.join(errs))
    wb = atlasio.load(path)
    wp, wq = wb['Published'], wb['Queue']
    ph = [c.value for c in wp[2]]; qh = [c.value for c in wq[2]]
    P = {h: i + 1 for i, h in enumerate(ph) if h}; Q = {h: i + 1 for i, h in enumerate(qh) if h}
    maker_cols = [c[0] for c in MAKER]
    film_cols = [c for c in PUBLISHED_COLS if c not in maker_cols and c not in ('maker_json', 'film_json')]
    today = datetime.date.today().isoformat()
    def qv(r, c): return wq.cell(r, Q[c]).value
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
                wp.cell(n, P['maker_json']).value = None
            if not existing and wp.cell(n, P['status']).value not in ON_MAP:
                # accepted = identity sourced and directing credit sourced (checked against both pages)
                wp.cell(n, P['status']).value = 'Discovery · directing credit sourced'
                wp.cell(n, P['review_status']).value = 'Credit sourced; identity from source'
            applied['added'] += 1
        elif a == 'correct':
            hit = False
            for pr in range(3, wp.max_row + 1):
                fid, mid = wp.cell(pr, P['film_id']).value, wp.cell(pr, P['filmmaker_id']).value
                if t == fid and str(mid) == str(qv(r, 'filmmaker_id') or mid):
                    # A correction is always a patch; blank means leave unchanged.
                    for c in film_cols:
                        if qv(r, c) not in (None, ''):
                            wp.cell(pr, P[c]).value = qv(r, c)
                    hit = True
                if t == mid:
                    for c in maker_cols:
                        if c != 'filmmaker_id' and qv(r, c) not in (None, ''):
                            wp.cell(pr, P[c]).value = qv(r, c)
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
            # a filmmaker's hidden record data sits on one of their rows: if that row leaves, hand it to a row that stays
            for pr in rows:
                mj = wp.cell(pr, P['maker_json']).value
                if mj:
                    mid = wp.cell(pr, P['filmmaker_id']).value
                    stay = [x for x in range(3, wp.max_row + 1) if x not in rows and wp.cell(x, P['filmmaker_id']).value == mid]
                    if stay:
                        wp.cell(stay[0], P['maker_json']).value = mj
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
    wp.protection.sheet = True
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
    errors, _ = check.check_published(result_rows, wb)
    introduced = relation_pairs(result_rows) - relation_pairs(pub_rows)
    if errors or introduced:
        raise SystemExit('not merged (atomic batch): ' + repr((errors, sorted(introduced))))
    atlasio.save(wb, path)
    fp = fingerprint(atlasio.load(path)['Published'])
    open(atlasio.fp_path(path), 'w').write(fp + '\n')
    print(applied, '| Published fingerprint', fp[:12])

if __name__ == '__main__':
    main(sys.argv[1])
