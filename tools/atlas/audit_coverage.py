"""Coverage report for one audit pass (the format is in the research repository's RUNBOOK.md, "Audits").

usage: python3 tools/atlas/audit_coverage.py <pass folder> [--write]

A pass folder (audit/<topic>-<YYYY-MM-DD>/ while it runs, archive/ when finished) holds
  - the roster: roster.csv (or, for the 12 Dec 2026 naming audit, partition-nomenclature.csv), one row per record in
    scope: record_id, owner (or chat), record_type, label_as_shown, region;
  - ledger/<owner>.csv: the pass, one row per record its owner examined (LEDGER columns below);
  - ledger-<YYYY-MM-DD>/*.csv (optional): a later re-check of records in the same roster, any file names.
Coverage rule: every record in the roster gets one ledger row. The report counts, per owner, the records assigned,
examined, verified, corrected (correction proposed) and unresolved; each re-check folder gets its own dated section,
and status.csv gives every record its latest status (the row with the latest examined_on; on the same date the later
section). Nothing is merged across sections into the pass's own count.
Prints the report and exits 1 on any validation error; --write saves coverage.md and status.csv in the pass folder."""
import argparse, csv, os, re, sys, unicodedata
from collections import Counter, defaultdict
from datetime import date

LEDGER = ['record_id', 'record_type', 'label_as_shown', 'region', 'examined_on', 'result', 'names_found',
          'who_uses', 'scope', 'tag', 'sources', 'queue_commit', 'note']
# A re-check ledger (ledger-<YYYY-MM-DD>/) may leave out queue_commit, as the 14 Dec 2026 ones do; ledger/ may not.
LEDGER_SHORT = [c for c in LEDGER if c != 'queue_commit']
RESULTS = ['verified', 'correction proposed', 'unresolved']
ROSTERS = ('roster.csv', 'partition-nomenclature.csv')
RECHECK = re.compile(r'^ledger-(\d{4}-\d{2}-\d{2})$')
SHOWN = ('record_type', 'label_as_shown', 'region')


def norm(v):
    return unicodedata.normalize('NFC', (v or '').replace('\xa0', ' ')).strip()


def read(path):
    with open(path, encoding='utf-8-sig', newline='') as f:
        r = csv.DictReader(f, strict=True)
        return r.fieldnames or [], list(r)


def load_roster(folder):
    for name in ROSTERS:
        p = os.path.join(folder, name)
        if os.path.exists(p):
            head, rows = read(p)
            owner = 'owner' if 'owner' in head else 'chat'
            missing = {'record_id', owner, *SHOWN} - set(head)
            if missing:
                raise SystemExit(f'{name}: missing columns {sorted(missing)}')
            roster, dup = {}, []
            for r in rows:
                if r['record_id'] in roster or not r['record_id']:
                    dup.append(r['record_id'])
                roster[r['record_id']] = dict(r, owner=r[owner])
            if dup:
                raise SystemExit(f'{name}: blank or duplicate record_id {dup[:5]}')
            return name, roster
    raise SystemExit(f'{folder}: no roster ({" or ".join(ROSTERS)})')


def check_rows(files, roster, owned):
    """Validate ledger files; return ({record_id: row}, errors, differences from the roster)."""
    good, errors, diffs = {}, [], []
    for path in files:
        stem = os.path.splitext(os.path.basename(path))[0]
        try:
            head, rows = read(path)
        except (csv.Error, UnicodeError) as e:
            errors.append(f'{os.path.basename(path)}: unreadable CSV ({e})')
            continue
        if head != LEDGER and not (head == LEDGER_SHORT and not owned):
            errors.append(f'{os.path.basename(path)}: header is not the ledger format')
            continue
        local = Counter(r['record_id'] for r in rows)
        for i, r in enumerate(rows, 2):
            key, loc = r['record_id'], f'{os.path.basename(path)} row {i}'
            if None in r or any(v is None for v in r.values()):
                errors.append(f'{loc}: malformed row'); continue
            ref = roster.get(key)
            if not ref:
                errors.append(f'{loc}: {key} is not in the roster'); continue
            if owned and ref['owner'] != stem:
                errors.append(f'{loc}: {key} belongs to {ref["owner"]}'); continue
            if local[key] > 1 or key in good:
                errors.append(f'{loc}: {key} has more than one row'); continue
            if r['result'] not in RESULTS:
                errors.append(f'{loc}: result {r["result"]!r} is not one of {RESULTS}'); continue
            try:
                ok = date.fromisoformat(r['examined_on']).isoformat() == r['examined_on']
            except ValueError:
                ok = False
            if not ok:
                errors.append(f'{loc}: examined_on {r["examined_on"]!r} is not YYYY-MM-DD'); continue
            if r['result'] != 'unresolved' and not r['sources'].strip():
                errors.append(f'{loc}: {r["result"]} with no sources'); continue
            for c in SHOWN:
                if norm(r[c]) != norm(ref[c]):
                    (diffs if not owned else errors).append(f'{loc}: {key} {c} {ref[c]!r} in the roster, {r[c]!r} here')
            if owned and any(norm(r[c]) != norm(ref[c]) for c in SHOWN):
                continue
            good[key] = dict(r, _file=stem)
    return good, errors, diffs


def counts_table(first, rows_by_key, roster, group, remaining=True):
    """One line per group (owner or region): assigned, examined, verified, corrected, unresolved, remaining, coverage."""
    tot, regions, order = defaultdict(Counter), defaultdict(set), []
    for key, ref in roster.items():
        g = ref[group]
        if g not in tot:
            order.append(g)
        tot[g]['assigned'] += 1
        regions[g].add(ref['region'])
        if key in rows_by_key:
            tot[g]['examined'] += 1
            tot[g][rows_by_key[key]['result']] += 1
    by_owner = group == 'owner'
    out = [f'| {first} |' + (' Region |' if by_owner else '') + ' Assigned | Examined | Verified | Corrected '
           '(correction proposed) | Unresolved |' + (' Remaining | Coverage |' if remaining else ''),
           '|---|' + ('---|' if by_owner else '') + '---:|---:|---:|---:|---:|' + ('---:|---:|' if remaining else '')]
    allc = Counter()

    def line(name, region, c):
        a, e = c['assigned'], c['examined']
        return (f'| {name} |' + (f' {region} |' if by_owner else '') + f' {a} | {e} | {c["verified"]} | '
                f'{c["correction proposed"]} | {c["unresolved"]} |'
                + (f' {a - e} | {100 * e / a if a else 0:.1f}% |' if remaining else ''))
    for g in (sorted(order) if by_owner else order):
        allc.update(tot[g])
        out.append(line(g, '; '.join(sorted(regions[g])), tot[g]))
    out.append(line('**TOTAL**', 'All records in the roster', allc))
    return out, allc


def report(folder):
    roster_name, roster = load_roster(folder)
    main_dir = os.path.join(folder, 'ledger')
    owners = sorted({r['owner'] for r in roster.values()})
    main_files = [os.path.join(main_dir, f'{o}.csv') for o in owners if os.path.exists(os.path.join(main_dir, f'{o}.csv'))]
    absent = [o for o in owners if not os.path.exists(os.path.join(main_dir, f'{o}.csv'))]
    main, errors, _ = check_rows(main_files, roster, owned=True)
    name = os.path.basename(os.path.normpath(folder))
    lines = [f'# Coverage: {name}', '',
             f'Generated by `tools/atlas/audit_coverage.py` from `{roster_name}` and the ledgers in this folder. '
             'Counts are valid unique ledger rows, not commits or accepted changes. Verified means examined and no '
             'change needed; corrected means a correction was proposed, not that it was accepted; unresolved is '
             'examined, not verified. Records with no ledger row count as remaining.', '',
             '## The pass (ledger/)', '']
    table, _ = counts_table('Owner', main, roster, 'owner')
    lines += table
    lines += ['', 'Missing ledger files: ' + (', '.join(absent) or 'none') + '.', '',
              f'Validation errors: {len(errors)}.']
    lines += ['- ' + e for e in errors]
    sections = sorted(d for d in os.listdir(folder) if RECHECK.match(d) and os.path.isdir(os.path.join(folder, d)))
    history = {k: [(r['examined_on'], 0, 'ledger', r)] for k, r in main.items()}
    for n, d in enumerate(sections, 1):
        day = RECHECK.match(d).group(1)
        files = sorted(os.path.join(folder, d, f) for f in os.listdir(os.path.join(folder, d)) if f.endswith('.csv'))
        rows, errs, diffs = check_rows(files, roster, owned=False)
        errors += errs
        for k, r in rows.items():
            history.setdefault(k, []).append((r['examined_on'], n, d, r))
        lines += ['', f'## Re-check of {day} ({d}/)', '',
                  f'{len(rows)} records re-examined, from {len(files)} ledgers: '
                  + ', '.join(f'{os.path.splitext(os.path.basename(f))[0]} '
                              f'{sum(1 for r in rows.values() if r["_file"] == os.path.splitext(os.path.basename(f))[0])}'
                              for f in files) + '.', '',
                  'Results of this re-check, by region (assigned = every record of that region in the roster; '
                  'a re-check covers only the records it was given):', '']
        lines += counts_table('Region', rows, roster, 'region', remaining=False)[0]
        trans = Counter((main[k]['result'] if k in main else 'not examined', r['result']) for k, r in rows.items())
        lines += ['', 'From the earlier status to this re-check (records):', '',
                  '| Before | Verified | Corrected | Unresolved |', '|---|---:|---:|---:|']
        for before in RESULTS + ['not examined']:
            if any(b == before for b, _ in trans):
                lines.append(f'| {before} | ' + ' | '.join(str(trans[(before, a)]) for a in RESULTS) + ' |')
        left = Counter(main[k]['result'] if k in main else 'not examined' for k in roster if k not in rows)
        lines += ['', f'Not in this re-check: {sum(left.values())} records (earlier status: '
                  + ', '.join(f'{b} {left[b]}' for b in RESULTS + ['not examined'] if left[b]) + ').']
        lines += ['', f'Validation errors: {len(errs)}.'] + ['- ' + e for e in errs]
        if diffs:
            lines += ['', f'Ledger cells that differ from the roster (kept as written; not errors): {len(diffs)}.']
            lines += ['- ' + e for e in diffs]
    latest = {}
    for k, h in history.items():
        latest[k] = max(h, key=lambda t: (t[0], t[1]))
    status = []
    for k, ref in roster.items():
        first = main.get(k)
        on, _, where, r = latest.get(k, ('', 0, '', None))
        status.append({'record_id': k, 'record_type': ref['record_type'], 'label_as_shown': ref['label_as_shown'],
                       'region': ref['region'], 'owner': ref['owner'],
                       'pass_result': first['result'] if first else 'not examined',
                       'latest_result': r['result'] if r else 'not examined',
                       'latest_examined_on': on, 'latest_ledger': f'{where}/{r["_file"]}.csv' if r else ''})
    if sections:
        lines += ['', '## Latest status of every record', '',
                  'Each record\'s latest ledger row, across the pass and its re-checks (one row per record in `status.csv`).', '']
        lines += counts_table('Region', {s['record_id']: {'result': s['latest_result']} for s in status
                                         if s['latest_result'] != 'not examined'},
                              roster, 'region')[0]
    lines += ['', f'Run `python3 tools/atlas/audit_coverage.py {folder.rstrip("/")} --write` (site repository tools) '
              'from the research repository root to regenerate this file and status.csv.', '']
    return '\n'.join(lines), errors, status


STATUS_COLS = ['record_id', 'record_type', 'label_as_shown', 'region', 'owner', 'pass_result', 'latest_result',
               'latest_examined_on', 'latest_ledger']


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('folder')
    ap.add_argument('--write', action='store_true')
    a = ap.parse_args(argv)
    text, errors, status = report(a.folder)
    if a.write:
        with open(os.path.join(a.folder, 'coverage.md'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
        with open(os.path.join(a.folder, 'status.csv'), 'w', encoding='utf-8', newline='') as f:
            w = csv.DictWriter(f, fieldnames=STATUS_COLS, lineterminator='\n')
            w.writeheader()
            w.writerows(status)
    print(text)
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
