"""Check the research repository's layout, so it stays its CSV folders (master, Queue and its history) and its workflows.

usage: python3 tools/atlas/structure.py <research repository root>
Run by the research repository's Queue check after the format check; prints ERROR lines and exits 1 on any.
  - every CSV file people or connectors open must stay under 950 KB (GitHub's file view stops at 1 MB). The publish
    workflow splits files at 700 KB, so this only fires if a file grew by more than 250 KB in one go.
  - nothing may be added outside the layout below: no new workflows, scripts or loose files. Agents ask John first;
    one-off work goes in archive/ (where nothing runs) or in an issue comment."""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from schema import VIEW_LIMIT as LIMIT, MASTER_FILE, OPEN_QUEUE_FILE, HISTORY_FILE, LIST_FILE  # noqa: E402

ALLOWED = {
    # audit/ holds an audit pass while it is in progress, one folder per pass; a finished pass moves to archive/ with its
    # index (RUNBOOK.md, "Audits"). Neither is required to exist; nothing inside archive/ is checked.
    '.': {'atlas', 'archive', 'audit', '.github', 'AGENTS.md', 'CLAUDE.md', 'README.md', 'RUNBOOK.md', '.gitignore', '.git'},
    # REMOVALS.md: what was taken off, when and why, written by the publish run (tools/atlas/removals.py, 23 Dec 2026)
    # DECISIONS.md: the decision register beside RULINGS.md (Task 2 item D, 14 Dec 2026)
    'atlas': {'master', 'queue', 'history', 'legacy', 'INTAKE.md', 'README.md', 'RULINGS.md', 'DATA.md', 'DECISIONS.md', 'REMOVALS.md'},
    'atlas/legacy': {'published-json.csv', 'queue-json.csv', 'snapshot-2026-11-08.json', 'README.md'},
    '.github': {'workflows', 'atlas'},
    # site-backup.yml: a weekly copy of the public site repository, history and all, kept as a private release file (19 Dec 2026)
    # entry-apply.yml: writes the entry area's entries into the Queue and starts the beta's publish run (19 Dec 2026)
    # upkeep.yml: files the nightly check's broken stills in the Queue and keeps the monthly list of dead watch links (23 Dec 2026)
    '.github/workflows': {'queue-check.yml', 'publish-beta.yml', 'leads-verify.yml', 'pages-fetch.yml', 'queue-push.yml', 'site-backup.yml', 'entry-apply.yml', 'upkeep.yml'},
    '.github/atlas': {'workbook-template.xlsx', 'fetch-list.txt', 'push-request.txt'},
}
PATTERNS = {
    'atlas/master': re.compile(f'(?:{MASTER_FILE.pattern})|^lists$|^lands\\.csv$'),
    'atlas/master/lists': LIST_FILE,
    'atlas/queue': re.compile(f'(?:{OPEN_QUEUE_FILE.pattern})|^README\\.md$|^lands-proposals\\.csv$'),
    # the Queue's history (merged, rejected and removed rows): atlas/history/ since 14 Dec 2026
    # and the land history, closed rows of atlas/queue/lands-proposals.csv (lands.py), since 15 Dec 2026
    'atlas/history': re.compile(f'(?:{HISTORY_FILE.pattern})|^README\\.md$|^lands-history-\\d{{2}}\\.csv$'),
}
OPENED = re.compile(r'^.+\.csv$')
AUDIT_FILES = {'README.md'}  # besides one folder per pass in progress

def main(root):
    errors = []
    for d, names in ALLOWED.items():
        p = os.path.join(root, d)
        if not os.path.isdir(p):
            errors.append(f'{d}/ is missing'); continue
        for f in sorted(os.listdir(p)):
            if f not in names:
                errors.append(f'{d}/{f} is outside the agreed layout (ask John before adding workflows, scripts or files; one-off work goes in archive/)')
    audit = os.path.join(root, 'audit')
    if os.path.isdir(audit):
        for f in sorted(os.listdir(audit)):
            if f not in AUDIT_FILES and not os.path.isdir(os.path.join(audit, f)):
                errors.append(f'audit/{f} is not a pass folder (audit/ holds one folder per pass in progress; see RUNBOOK.md, "Audits")')
    for d, pat in PATTERNS.items():
        p = os.path.join(root, d)
        if not os.path.isdir(p):
            if d == 'atlas/history':
                errors.append(f'{d}/ is missing (the Queue history; the merge and the check read it)')
            continue
        for f in sorted(os.listdir(p)):
            if not pat.match(f):
                guide = f'{d}/README.md' if os.path.exists(os.path.join(p, 'README.md')) else 'atlas/DATA.md'
                errors.append(f'{d}/{f} is not a master or Queue file (only the files described in {guide} belong here)')
            elif OPENED.match(f) and os.path.getsize(os.path.join(p, f)) > LIMIT:
                errors.append(f'{d}/{f} is {os.path.getsize(os.path.join(p, f)) // 1024} KB; files must stay under 950 KB '
                              '(the publish workflow splits them; commit again or run tools/atlas/atlasio.py atlas --tidy)')
    for e in errors:
        print('ERROR structure:', e)
    print(f'structure: {len(errors)} errors')
    sys.exit(1 if errors else 0)

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
