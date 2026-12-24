"""The removals record: atlas/REMOVALS.md in the private research repository, written from the Queue's history on every publish.

Everything in it is read from the atlas's own files, so it cannot fall out of step with them:
  what left     atlas/history/history-removed*.csv (one row for each credit that left the master)
  why           the accepted "remove" row that asked for it (atlas/history/history-merged*.csv), and any ruling in
                atlas/RULINGS.md that names the person or cites the row
  where it is   atlas/master/: a record that has come back since is listed as back, not as off
Nobody writes in REMOVALS.md by hand. It names people taken off, so it never leaves the private repository.

usage: python3 tools/atlas/removals.py <research repository>/atlas [--print]      Standard library only."""
import collections, csv, glob, os, re, sys, unicodedata

csv.field_size_limit(10 ** 8)
DUPLICATE = re.compile(r'\bduplicates?\b|\bsame (?:film|person|filmmaker|record)\b|\bmerged? (?:in)?to\b|\bfold(?:ed)?\b|\brenumber', re.I)
AUTO = re.compile(r'^Removed from Published \d{4}-\d\d-\d\d; restore by[^.]*\.\s*')
STAMP = re.compile(r'^(?:Merged|Accepted|Applied) (?:into Published )?(?:on )?\d{4}-\d\d-\d\d[^.;]*[.;]\s*', re.I)


# said once at the top of the list it applies to, so it is left out of each line
SAID = [re.compile(p, re.I) for p in (
    r'Moved off Published into the Queue until a source is found in which the person names their own people\.\s*',
    r'Not verified is not a finding that the person is not Indigenous; restore with such a source\.?\s*',
    r'This records his decision for the atlas, not a finding about the filmmaker\.\s*',
    r'\bMerged \d{4}-\d\d-\d\d\.?\s*',
    r'\bClaude review \d{4}-\d\d-\d\d:\s*|\s*\((?:proposed by )?Claude[^)]*\)')]
# Under R-063 no age, birth date or school is recorded anywhere. Older notes give some, so this page never repeats those notes.
AGE = re.compile(r'\bminors?\b|\bteen|\b\w+-year-old|\byears? old|\bgives? (?:her|his|their) age|\bstudent-workshop', re.I)
FIRM = re.compile(r'until a source is found|not verified, so off|not verified \(', re.I)
WEAK = re.compile(r'not verified|unverified|until it is verified|no source|does not name|names no|not established|identity', re.I)
JOHN = re.compile(r'\bJohn\b|his instruction|ruling', re.I)
KINDS = [
    ('unverified', 'No source yet that names their own people', 'Not verified is not a finding that a person is not Indigenous. With such a source they can come back.'),
    ('ruling', "John's decision for the atlas", 'These record a decision, not a finding about the filmmaker.'),
    ('age', 'Held under the old rule on age', 'R-063 replaced that rule on 21 Dec 2026, so these can be looked at again.'),
    ('duplicate', 'Another record of someone on the atlas, or a film credited to someone else', ''),
    ('other', 'Other reasons', '')]


def kind_of(raw, standing):
    if AGE.search(raw) and not FIRM.search(raw):
        return 'age'
    if standing:
        return 'ruling'
    return next((k for k, p in (('unverified', FIRM), ('duplicate', DUPLICATE), ('ruling', JOHN), ('unverified', WEAK)) if p.search(raw)), 'other')


def rows(atlas, pattern):
    out = []
    for f in sorted(glob.glob(os.path.join(atlas, pattern))):
        with open(f, encoding='utf-8-sig', newline='') as fh:
            out += csv.DictReader(fh)
    return out


def fold(s):
    s = unicodedata.normalize('NFKD', s or '')
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in s if not unicodedata.combining(c)).lower()).strip()


def cell(s, limit=0):
    s = re.sub(r'\s+', ' ', s or '').strip()
    if limit and len(s) > limit:
        s = s[:limit].rsplit(' ', 1)[0] + ' …'
    return s.replace('|', '\\|') or '—'


def collect(atlas):
    now = {}
    for r in rows(atlas, 'master/ids.csv'):
        now[r['former_id']] = r
    def current(i, depth=0):
        r = now.get(i)
        return current(r['current_id'], depth + 1) if r and r['current_id'] and r['current_id'] != i and r['state'] in ('former', '') and depth < 6 else i
    makers = {r['filmmaker_id']: r for r in rows(atlas, 'master/filmmakers-*.csv')}
    films = {r['film_id']: r for r in rows(atlas, 'master/films-*.csv')}
    credits = {(r['filmmaker_id'], r['film_id']) for r in rows(atlas, 'master/credits-*.csv')}
    names = {fold(r['name']): i for i, r in makers.items()}
    titles = collections.defaultdict(set)                 # filmmaker -> folded titles on the atlas now
    for m, f in credits:
        if f in films:
            titles[m].add(fold(films[f]['title']))
    asked = collections.defaultdict(list)                 # id -> the "remove" rows that asked for it
    for r in rows(atlas, 'history/history-merged*.csv'):
        if r['queue_action'] == 'remove':
            for i in re.split(r'[;,\s]+', r['queue_target'] or ''):
                if i:
                    asked[i].append(r)
                    if current(i) != i:
                        asked[current(i)].append(r)
    rulings = []
    path = os.path.join(atlas, 'RULINGS.md')
    if os.path.exists(path):
        num = None
        for line in open(path, encoding='utf-8'):
            m = re.match(r'\s*- \*\*(R-\d+(?:\.\d+)?)\*\*', line)
            num = m[1] if m else num
            if num:
                rulings.append((num, line, ' ' + fold(line) + ' '))
    gone, off = collections.OrderedDict(), collections.OrderedDict()
    for r in rows(atlas, 'history/history-removed*.csv'):
        mid, fid = current(r['filmmaker_id']), current(r['film_id'])
        gone.setdefault((mid, fold(r['name'])), []).append(dict(r, mid=mid, fid=fid))
    out = {'people': [], 'films': [], 'folded': [], 'back': []}
    for (mid, key), rs in gone.items():
        home = mid if mid in makers else names.get(key)
        def why(*ids):
            seen = {}
            for i in ids:
                for q in asked.get(i, []):
                    seen[q['qid']] = q
            return sorted(seen.values(), key=lambda q: q['qid'])
        if not home:                                      # the person is not on the atlas under any id or this name
            ask = why(mid, *[r['filmmaker_id'] for r in rs], *[r['fid'] for r in rs], *[r['film_id'] for r in rs])
            had = off.setdefault(key, ([], []))
            had[0].extend(rs)
            had[1].extend(q for q in ask if q not in had[1])
            continue
        for r in rs:
            if not r['fid']:
                continue
            ask = why(r['fid'], r['film_id'])
            reason = ' '.join(q['review_note'] or '' for q in ask)
            st = now.get(r['film_id']) or now.get(r['fid']) or {}
            if (home, r['fid']) in credits or fold(r['title']) in titles[home]:
                bucket = 'folded' if DUPLICATE.search(reason) or st.get('state') == 'confirmed duplicate' else 'back'
            elif st.get('state') == 'confirmed duplicate' or DUPLICATE.search(reason):
                bucket = 'folded'
            else:
                bucket = 'films'
            out[bucket].append(entry([r], ask, rulings, st.get('state', '')))
    out['people'] = [entry(rs, ask, rulings, '') for rs, ask in off.values()]
    for k in out:
        out[k].sort(key=lambda e: (e['date'], e['name'], e['titles']), reverse=False)
    return out


def entry(rs, ask, rulings, state):
    name = rs[0]['name']
    notes = []
    for q in ask:
        t = STAMP.sub('', AUTO.sub('', (q['review_note'] or '').strip())).strip()
        for pat in SAID:
            t = pat.sub('', t).strip()
        if t and t not in notes:
            notes.append(t)
    key = ' ' + fold(name) + ' '
    cited = [n for n, _, f in rulings if len(key) > 7 and key in f]
    qids = [q['qid'] for q in ask]
    cited += [n for n, line, _ in rulings if any(q and q in line for q in qids)]
    date = [m[1] for r in rs for m in [re.search(r'Removed from Published (\d{4}-\d\d-\d\d)', r['review_note'] or '')] if m]
    raw = ' '.join(q['review_note'] or '' for q in ask)
    standing = [n for n in cited if n.startswith(('R-01', 'R-02', 'R-03'))]
    kind = kind_of(raw, standing)
    if AGE.search(raw):
        notes = ['Old rule on age (R-009), replaced by R-063.' if kind == 'age' else 'The note mentions age, which is no longer recorded; see the Queue row.']
        cited = [n for n in cited if n in standing]
    return {'kind': kind, 'id': rs[0]['mid'], 'name': name, 'date': max(date or [r['proposed_on'] for r in rs] or ['']),
            'titles': '; '.join(dict.fromkeys(r['title'] for r in rs if r['title'])), 'films': len({r['fid'] or r['title'] for r in rs if r['title']}),
            'film': rs[0]['fid'], 'why': ' '.join(notes), 'rulings': list(dict.fromkeys(cited)), 'qids': qids, 'state': state,
            'by': '; '.join(dict.fromkeys(q['proposed_by'] for q in ask if q['proposed_by']))}


def write(atlas, data):
    p, f, d, b = (data[k] for k in ('people', 'films', 'folded', 'back'))
    say = lambda e: e['why'] if e['kind'] == 'age' else cell('. '.join(x for x in (', '.join(e['rulings']), e['why']) if x), 420) if e['rulings'] or e['why'] else 'No reason recorded'
    row = lambda *c: '| ' + ' | '.join(c) + ' |'
    out = ['# Removals', '',
           'What has been taken off the atlas, when and why. The publish run writes this page from the Queue\'s history; nobody edits it',
           'by hand. It names people who are off the atlas, so it stays in this repository.', '',
           'To take something off: an accepted `remove` row in the Queue, or "Take off" in the entry area. The reason written there',
           'is the reason shown here. To put something back: an accepted `add filmmaker` or `add film` row; it then moves to the last list.', '',
           '| | Count |', '|---|---:|', row('People and collectives off the atlas', str(len(p))),
           row('Films off, their filmmaker still on', str(len(f))), row('Duplicates folded into another record', str(len(d))),
           row('Taken off once and now back', str(len(b))), '',
           f'No reason is recorded for {sum(1 for e in p if not e["why"] and not e["rulings"])} of the people and {sum(1 for e in f if not e["why"] and not e["rulings"])} of the films.', '',
           '## People and collectives off the atlas']
    for kind, title, note in KINDS:
        some = [e for e in reversed(p) if e['kind'] == kind]
        if some:
            out += ['', f'### {title} ({len(some)})', ''] + ([note, ''] if note else []) + [ '| Off since | Name | Films | Why | Record |', '|---|---|---:|---|---|']
            out += [row(e['date'], cell(e['name']), str(e['films']), say(e), cell(e['id'])) for e in some]
    out += ['', '## Films off, their filmmaker still on', '', '| Off since | Film | Filmmaker | Why | Record |', '|---|---|---|---|---|']
    out += [row(e['date'], cell(e['titles'], 90), cell(e['name']), say(e), cell(e['film'])) for e in reversed(f)]
    out += ['', '## Duplicates folded into another record', '', 'The film is still on the atlas under its other record.', '',
            '| Folded | Film | Filmmaker | Record |', '|---|---|---|---|']
    out += [row(e['date'], cell(e['titles'], 90), cell(e['name']), cell(e['film'])) for e in reversed(d)]
    out += ['', '## Taken off once and now back', '', '| Was off | Film | Filmmaker | Record |', '|---|---|---|---|']
    out += [row(e['date'], cell(e['titles'], 90), cell(e['name']), cell(e['film'])) for e in reversed(b)]
    return '\n'.join(out) + '\n'


if __name__ == '__main__':
    atlas = sys.argv[1]
    data = collect(atlas)
    text = write(atlas, data)
    if '--print' in sys.argv:
        print(text)
    else:
        with open(os.path.join(atlas, 'REMOVALS.md'), 'w', encoding='utf-8') as fh:
            fh.write(text)
    print('removals: ' + ', '.join(f'{k} {len(v)}' for k, v in data.items()), file=sys.stderr)
