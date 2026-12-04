"""Carry Queue rows committed during a publish run onto the publish commit, so the run can still push.

usage: python3 tools/atlas/queue_rebase.py <base> <ours> <theirs>

<base>   the commit the publish run started from
<ours>   the run's own commit (merged master, accepted rows moved to history, tidied Queue)
<theirs> main as it is now (base plus whatever agents committed meanwhile, almost always appended rows)

Run in a work tree checked out at <theirs>. It writes, for every file under atlas/: the master and legacy files from
<ours> (only the publish run writes them); each Queue file as <ours> has it, plus the rows added upstream since <base>,
minus the rows upstream changed or took away. A row both sides changed keeps the run's version and is named in the log
(the upstream edit stays in git history). The tidy files the carried rows by name and gives them ids on the next run.
Rows are compared as parsed CSV records without their qid, because the tidy fills in ids and rewrites every file."""
import collections, csv, io, os, subprocess, sys

csv.field_size_limit(10 ** 8)

def git(*a):
    return subprocess.run(['git', *a], check=True, capture_output=True).stdout

def files(rev):
    out = git('ls-tree', '-r', '--name-only', rev, '--', 'atlas').decode().splitlines()
    return set(out)

def rows_of(rev, path):
    try:
        raw = git('show', f'{rev}:{path}').decode('utf-8-sig')
    except subprocess.CalledProcessError:
        return None, []
    rd = csv.DictReader(io.StringIO(raw, newline=''))
    return rd.fieldnames, [{k: (v or '') for k, v in r.items() if k} for r in rd]

def key(r):
    return tuple(sorted((k, v.strip()) for k, v in r.items() if k != 'qid'))

def kind(path):
    base = os.path.basename(path)[:-4]
    for p in ('history-merged', 'history-rejected', 'history-removed', 'proposals', 'leads'):
        if base == p or base.startswith(p + '-'):
            return p
    return base

def main(base, ours, theirs):
    B, O, T = files(base), files(ours), files(theirs)
    queue = lambda s: {p for p in s if p.startswith('atlas/queue/') and p.endswith('.csv')}
    # 1. everything outside the Queue: the run's version
    for p in sorted((O | T) - queue(O | T)):
        if p in O:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            open(p, 'wb').write(git('show', f'{ours}:{p}'))
        elif p not in B:
            pass                                    # new upstream outside the Queue: keep it as checked out
        elif os.path.exists(p):
            os.remove(p)                            # the run removed it
    # 2. what upstream added and took away in the Queue since base, across all files (the tidy moves rows between files)
    base_rows, their_rows = collections.Counter(), collections.Counter()
    added = []                                      # (path upstream, row)
    for p in queue(B):
        base_rows.update(key(r) for r in rows_of(base, p)[1])
    for p in queue(T):
        for r in rows_of(theirs, p)[1]:
            their_rows[key(r)] += 1
    seen = collections.Counter()
    for p in sorted(queue(T)):
        for r in rows_of(theirs, p)[1]:
            k = key(r)
            seen[k] += 1
            if seen[k] > base_rows[k]:
                added.append((p, r))
    gone = base_rows - their_rows                   # rows upstream edited or deleted (their old versions)
    # 3. the run's Queue files, less what upstream took away, plus what it added
    out, cols = {}, {}
    for p in sorted(queue(O)):
        c, rs = rows_of(ours, p)
        cols[p], out[p] = c, rs
    drop, kept_both = collections.Counter(gone), []
    for p in out:
        keep = []
        for r in out[p]:
            k = key(r)
            if drop[k] > 0:
                drop[k] -= 1                        # unchanged by the run, changed or deleted upstream: upstream wins
                continue
            keep.append(r)
        out[p] = keep
    # rows in drop that were not found unchanged in ours were changed by the run too: the run's version stays
    for k, n in drop.items():
        if n > 0:
            kept_both.append(dict(k))
    carried = 0
    for p, r in added:
        target = p if p in out else next((q for q in sorted(out) if kind(q) == kind(p)), None)
        if target is None:
            target, cols[p], out[p] = p, rows_of(theirs, p)[0], []
        out[target].append(r)
        carried += 1
    for p in queue(T) - queue(O):
        if p not in out and os.path.exists(p):
            os.remove(p)
    for p, rs in out.items():
        with open(p, 'w', newline='', encoding='utf-8') as fh:
            w = csv.DictWriter(fh, fieldnames=cols[p], extrasaction='ignore', lineterminator='\n')
            w.writeheader()
            w.writerows(rs)
    print(f'carried {carried} Queue rows committed meanwhile; {sum(gone.values())} rows changed or removed upstream')
    for r in kept_both:
        print(f"::warning::Changed both upstream and by this run; the run's version kept: "
              f"{r.get('queue_action')} {r.get('name') or r.get('queue_target')} {r.get('title')}")

if __name__ == '__main__':
    main(*sys.argv[1:4])
