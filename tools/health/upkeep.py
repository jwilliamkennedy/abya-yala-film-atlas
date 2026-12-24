"""Upkeep, run daily by the private research repository (.github/workflows/upkeep.yml). Standard library, and the site's own tools.

  stills   Reads stills.csv, the nightly check's count of nights in a row (branch ci-health). A still that is gone (404 or 410)
           three nights in a row, or that has failed in any other way for ten, is tested once more here; if it still fails, one
           accepted "correct" row empties the film's image cells. The film then shows a title card and joins the entry area's
           list of films with no image. The old address stays in the row's note, so nothing is lost.
  links    Reads watch-links.csv, the monthly check of every watch link (branch ci-link-audit), and prints the list as an issue.
           It changes no record: a dead link may have moved, and finding where is a person's work.

usage: upkeep.py stills <research repo> <site tools dir> <stills.csv>
       upkeep.py links <watch-links.csv> <watch-links.json>"""
import csv, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

GONE_NIGHTS, OTHER_NIGHTS, MOST = 3, 10, 40
CELLS = ['image_url', 'image_original', 'image_page', 'image_credit', 'image_kind', 'image_basis', 'image_rights', 'image_checked']
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131 Safari/537.36', 'Accept': 'image/avif,image/webp,image/*,*/*;q=0.8'}


def works(url):
    """True unless the address clearly fails. A site that refuses automated visits counts as working."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
            return r.headers.get('content-type', '').startswith(('image/', 'application/octet-stream')) or not r.headers.get('content-type', '').startswith('text/html')
    except urllib.error.HTTPError as e:
        return e.code in (401, 403, 405, 406, 429, 999)
    except Exception:
        return False


def stills(repo, tools, listing):
    sys.path.insert(0, os.path.join(tools, 'entry'))
    import entry_apply as E
    A = E.Atlas(repo, tools)
    due = []
    for r in csv.DictReader(open(listing, encoding='utf-8')):
        film, nights = A.films.get(A.resolve(r['film_id'])), int(r['nights'])
        if not film or film.get('image_url') != r['image_url'] or not r['image_url'].startswith('http'):
            continue                                     # changed since, or kept on the site itself
        if nights < (GONE_NIGHTS if r['status'] in ('404', '410') else OTHER_NIGHTS) or works(r['image_url']):
            continue
        due.append((film, r))
    waiting = {(q.get('queue_target'), q.get('review_note', '').split(' [still ')[-1]) for q in open_rows(A)}
    rows, today = [], time.strftime('%Y-%m-%d', time.gmtime())
    for film, r in due[:MOST]:
        mark = r['image_url'] + ']'
        if (film['film_id'], mark) in waiting:
            continue
        row = {'queue_action': 'correct', 'queue_target': film['film_id'], 'queue_status': 'accepted', 'proposed_by': 'Nightly still check',
               'proposed_on': today, 'evidence_url': film.get('image_page') or r['image_url'], 'filmmaker_id': '', 'film_id': film['film_id'],
               'review_note': f'The still no longer loads: {r["status"]} on {r["nights"]} nights in a row since {r["since"]}, and again today. '
                              f'Its cells are emptied; the film shows a title card until another image is found. [still {mark}'}
        row.update({c: '[clear]' for c in CELLS if (film.get(c) or '').strip()})
        rows.append(row)
    if not rows:
        print('stills: none to take off')
        return 0
    errors = A.check_errors()
    path = A.queue_file('proposals', '')
    before = E.append_rows(path, rows, A.S.QCOLS)
    new = A.check_errors() - errors
    ok, why = (False, '\n'.join(sorted(new)[:10])) if new else A.trial_merge()
    if not ok:
        with open(path, 'w', encoding='utf-8', newline='') as fh:
            fh.write(before)
        raise SystemExit('stills: the Queue check or the trial merge refused the rows; nothing was written.\n' + why)
    print(f'stills: {len(rows)} taken off')
    for row in rows:
        print('  ', row['film_id'], A.films[row['film_id']]['title'])
    out = os.environ.get('GITHUB_OUTPUT')
    if out:
        with open(out, 'a') as fh:
            fh.write(f'count={len(rows)}\n')
    return 0


def open_rows(A):
    for d, f in A.S.queue_files(A.atlas):
        if os.path.basename(d) == 'queue' and f.endswith('.csv'):
            with open(os.path.join(d, f), encoding='utf-8-sig', newline='') as fh:
                yield from csv.DictReader(fh)


def links(listing, about):
    a = json.load(open(about))
    rows = list(csv.DictReader(open(listing, encoding='utf-8')))
    cell = lambda s: re.sub(r'\s+', ' ', s or '').replace('|', '\\|') or '—'
    gone = [r for r in rows if r['status'] in ('404', '410') or r['note'] in ('page says not found', 'video removed or private', 'video unavailable')]
    away = [r for r in rows if r not in gone]
    host = lambda r: re.sub(r'^www\.', '', urllib.parse.urlsplit(r['url']).netloc.lower())
    print(f'<!-- {a["date"]} v2 -->\nChecked {a["date"]}: {a["links"]:,} watch links. **{len(gone)} are gone** and {len(away)} are on sites that did not answer. '
          f'{a["refused"]} more refuse automated visits and could not be tested.\n')
    print('Each was tested twice. Nothing has been changed. A replacement goes in through the entry area (Images and where to watch) or the Queue.\n')
    def table(some):
        print('| Film | Filmmaker | Link | What it answers | Another link |\n|---|---|---|---|---|')
        for r in some:
            print(f'| {cell(r["title"])} ({r["year"] or "no year"}), {r["film_id"]} | {cell(r["filmmaker"])} | [{cell(r["label"] or "Watch")}]({r["url"]}) | {cell(r["note"] or r["status"])} | {"yes" if r["other_link"] else "no"} |')
    print('## Gone\n')
    table(sorted(gone, key=lambda r: (bool(r['other_link']), r['title'])))
    if away:
        print('\n## The site did not answer\n\nThis may pass: the film is probably still there. If a site is on this list two months running, look at it.')
        by = {}
        for r in away:
            by.setdefault('.'.join(host(r).split('.')[-2:]), []).append(r)
        for site, some in sorted(by.items(), key=lambda kv: -len(kv[1])):
            print(f'\n### {site} ({len(some)})\n')
            table(some)
    return 0


if __name__ == '__main__':
    sys.exit(stills(*sys.argv[2:5]) if sys.argv[1] == 'stills' else links(*sys.argv[2:4]))
