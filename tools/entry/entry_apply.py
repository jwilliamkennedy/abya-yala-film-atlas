"""Write the entry area's entries into the Queue for merge or review, and send the owner's push requests on to the site.

usage:
  python3 entry_apply.py entries --repo <research repository> --tools <site repository>/tools --schema <schema.json>
                                 --api <Worker address> --state <state.json>
  python3 entry_apply.py records --repo <research repository> --tools <site repository>/tools --schema <schema.json>
                                 --api <Worker address>
  python3 entry_apply.py push    --state <state.json> --site <site repository clone> --api <Worker address>
                                 --publish <ok|failed|none>

Run by the research repository's "Entry area" workflow (entry-apply.yml). Both steps call the Worker with the run's
GitHub Actions OIDC token (ACTIONS_ID_TOKEN_REQUEST_URL / _TOKEN; audience = the Worker's origin); no other credential.

entries  For each pending entry, in the order entered:
           1. the rules of the forms (schema.json, with the lists read from atlas/master/lists): this step is the judge of
            an entry, the Worker also enforces editor permissions; and the owner-only kinds and boxes by role;
           2. the record it aims at is on the atlas; a new filmmaker's name or alias is not already published; a new
              film is not already on that filmmaker; an editor's new land link must be named by the row's own words
              (tools/atlas/lands.py: such links are never accepted without a second reader);
           3. its Queue row(s) are appended to atlas/queue/proposals*.csv in the Queue's own 69 columns, with
              queue_status "accepted", "new" or "needs more", proposed_by = the entrant's name and a review_note
              that records the decision and the entry ID;
           4. the repository's own check (tools/atlas/check.py) must report no error it did not report before; then the
              merge (tools/atlas/merge.py) and the master check are tried on a throwaway copy of atlas/, so an entry can
              never stop the publish run for everyone.
         An entry refused at any step leaves no byte behind; its reason goes back through /result. The accepted rows
         are committed in one commit as John Kennedy (author and committer, his address read from this repository's
         history, as AGENTS.md says) and pushed; then each entry's result is sent. An entry already written (its
         "[entry <id>]" mark is in the Queue or its history) keeps its decision and is not written twice.
records  Sends the Worker the work lists and the records as the master CSVs hold them now (only the parts that
         changed). The entry area's record sheets are read from these rows, so what a person sees is the CSV, plus
         whatever has been saved in the entry area since. Run at the start of "entries", and again after the publish
         run has merged the Queue into the master.
push     After the publish run has carried this run's entries to the beta: appends the date line and the one fixed line
         to the site repository's .github/atlas/promote-request.txt, commits as John Kennedy and pushes. It is held
         (left pending) while any entry of the same pull is unapplied, refused if the publish run failed, and refused
         unless an owner asked."""
import argparse, csv, datetime, io, json, os, re, shutil, subprocess, sys, tempfile, unicodedata
import urllib.error, urllib.parse, urllib.request

csv.field_size_limit(10 ** 8)
ENTRY_MARK = re.compile(r'\[entry (S\d{14}-[0-9a-f]{6,})\]')

# ------------------------------------------------------------------ the Worker
def oidc_token(audience):
    url, tok = os.environ.get('ACTIONS_ID_TOKEN_REQUEST_URL'), os.environ.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN')
    if not url or not tok:
        sys.exit('No GitHub Actions OIDC token: the workflow needs "permissions: id-token: write".')
    sep = '&' if '?' in url else '?'
    req = urllib.request.Request(f'{url}{sep}audience={urllib.parse.quote(audience, safe="")}',
                                 headers={'Authorization': f'Bearer {tok}', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)['value']


def api(base, method, path, body=None):
    origin = '{0.scheme}://{0.netloc}'.format(urllib.parse.urlsplit(base))
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(base.rstrip('/') + path, data=data, method=method, headers={
        'Authorization': f'Bearer {oidc_token(origin)}', 'Content-Type': 'application/json', 'Accept': 'application/json',
        # Cloudflare turns away Python's default signature before the request reaches the Worker (error 1010)
        'User-Agent': 'atlas-entry-apply/1 (+https://indigenouscinemaatlas.org)'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise SystemExit(f'{method} {path}: {e.code} {e.read().decode(errors="replace")[:300]}')


def report(base, rid, status, message, commit=''):
    api(base, 'POST', '/result', {'id': rid, 'status': status, 'message': message[:3900], 'commit': commit})

# ------------------------------------------------------------------ the same rules as entry/validate.js
def split_list(value):
    parts = value if isinstance(value, list) else str(value or '').split(';')
    out = []
    for p in parts:
        t = str(p or '').strip()
        if t and t not in out:
            out.append(t)
    return out


def validate(schema, e):
    """(errors, fields): validate.js, line for line, on what the Worker stored."""
    errors = []
    kind = schema['kinds'].get(e.get('kind'))
    if not kind:
        return ['Unknown kind of entry.'], {}
    if 'publish' in e:
        errors.append('Entries go to the beta only.')
    if kind['owners_only'] and e.get('role') != 'owner':
        errors.append('Only an owner of the atlas can do this.')
    P, L, lim, CLEAR = schema['patterns'], schema['lists'], schema['limits'], schema['clear']
    rx = lambda n: re.compile(P[n])
    target = str(e.get('target') or '').strip()
    t = kind['target']
    if t is None and target:
        errors.append('This kind of entry has no record to aim at.')
    if t == 'filmmaker' and not rx('filmmaker_id').search(target):
        errors.append('Choose the filmmaker this is about.')
    if t == 'film' and not rx('film_id').search(target):
        errors.append('Choose the film this is about.')
    if t == 'any' and not (rx('filmmaker_id').search(target) or rx('film_id').search(target)):
        errors.append('Choose the filmmaker or film this is about.')
    if t == 'land' and not rx('land_id').search(target):
        errors.append('Choose the land this is about.')
    given = e.get('fields') or {}
    if not isinstance(given, dict):
        return ['The entry has no boxes.'], {}
    by_name = {f['name']: f for f in kind['fields']}
    for k in given:
        if k not in by_name:
            errors.append(f'Unknown box: {k}.')
    fields = {}
    for f in kind['fields']:
        raw = given.get(f['name'])
        if raw is None:
            continue
        lab = f.get('label', f['name'])
        if f.get('owners_only') and e.get('role') != 'owner':
            errors.append(f'{lab}: only an owner of the atlas can change this.')
            continue
        if not isinstance(raw, str) and not (f['type'] in ('multi', 'lands') and isinstance(raw, list)):
            errors.append(f'{lab}: not text.')
            continue
        value = raw if isinstance(raw, list) else raw.strip()
        if value == '':
            continue
        if value == CLEAR:
            if not kind['correction']:
                errors.append(f'{lab}: a box can only be emptied in a correction.')
            elif f['name'] in schema['no_clear']:
                errors.append(f'{lab} cannot be emptied.')
            else:
                fields[f['name']] = CLEAR
            continue
        ty = f['type']
        if ty == 'text':
            if len(value) > lim['text']: errors.append(f'{lab}: too long.')
            if re.search(r'[\r\n]', value): errors.append(f'{lab}: one line only.')
        elif ty == 'textarea':
            if len(value) > lim['textarea']: errors.append(f'{lab}: too long.')
        elif ty in ('url', 'year', 'minutes', 'detail', 'filmmaker_id', 'coordinate', 'land_new_id'):
            if not rx(ty).fullmatch(value):
                errors.append(f'{lab}: not in the right form.')
                continue
            if ty == 'coordinate':
                if abs(float(value)) > (90 if f['name'] == 'lat' else 180):
                    errors.append(f'{lab}: outside the permitted range.')
                    continue
                from decimal import Decimal
                value = format(Decimal(value), 'f')
        elif ty == 'yes':
            if value != 'yes': errors.append(f'{lab}: tick it or leave it.')
        elif ty == 'filmmaker_ids':
            items = split_list(value)
            if any(not rx('filmmaker_id').search(x) for x in items): errors.append(f'{lab}: choose filmmakers from the list.')
            value = '; '.join(items)
        elif ty == 'select':
            if value not in L[f['list']]: errors.append(f'{lab}: choose one of the words offered.')
        elif ty in ('multi', 'lands'):
            items = split_list(value)
            bad = [x for x in items if (x not in L[f['list']] if ty == 'multi' else not rx('land_entry').search(x))]
            if bad: errors.append(f'{lab}: not in the list: {", ".join(bad)}.')
            value = '; '.join(items)
        else:
            errors.append(f'{lab}: unknown kind of box.')
        if value != '':
            fields[f['name']] = value
    has = lambda n: n in fields and fields[n] != CLEAR
    if not fields.get('evidence_url'):
        src = next((n for n in kind.get('evidence_default', []) if has(n)), None)
        if src:
            fields['evidence_url'] = fields[src]
    for f in kind['fields']:
        lab = f.get('label', f['name'])
        if f.get('required') and f['name'] not in fields:
            errors.append(f'{lab}: needed.')
        if f.get('with') and any(has(w) for w in f['with']) and not has(f['name']):
            errors.append(f'{lab}: needed with what you entered.')
        if f.get('within') and has(f['name']) and has(f['within']) and fields[f['name']] not in split_list(fields[f['within']]):
            errors.append(f'{lab}: must be one of the themes chosen.')
    if kind['correction'] and not str(e.get('note') or '').strip() and not any(n not in ('evidence_url', 'credit_of', 'request_review') for n in fields):
        errors.append('Nothing was changed.')

    if e.get('kind') == 'remove' and rx('filmmaker_id').search(target) and fields.get('credit_of'):
        errors.append('Whose credit: only for a film.')
    if len(str(e.get('note') or '')) > lim['note']:
        errors.append('The note is too long.')
    return errors, fields

def csv_lists(atlas):
    """The words of every list the forms offer, read from atlas/master/lists (and, for image_kind, a suggestion list,
    from the films table). Nothing is kept anywhere else: the page gets these from the Worker, which gets them here."""
    import collections, glob
    d = os.path.join(atlas, 'master', 'lists')
    def col(name, c):
        with open(os.path.join(d, name), encoding='utf-8-sig', newline='') as fh:
            return [r[c].strip() for r in csv.DictReader(fh) if (r.get(c) or '').strip()]
    def rows(name):
        with open(os.path.join(d, name), encoding='utf-8-sig', newline='') as fh:
            return list(csv.DictReader(fh))
    roles = col('credit-roles.csv', 'value')
    countries = [[r['code'], r['name']] for r in rows('countries.csv') if r.get('code')]
    langs = [[r['label'], (r.get('also_credited_as') or '').strip()] for r in rows('languages.csv') if r.get('label')]
    kinds = collections.Counter()
    for f in glob.glob(os.path.join(atlas, 'master', 'films-*.csv')):
        with open(f, encoding='utf-8', newline='') as fh:
            kinds.update((r.get('image_kind') or '').strip() for r in csv.DictReader(fh))
    return {
        'entity': col('entities.csv', 'value'), 'affiliation_basis': col('affiliation-bases.csv', 'value'),
        'country_basis': col('country-bases.csv', 'value'), 'credit': roles,
        'directing_credit': [r for r in roles if r.startswith(('Director', 'Co-director', 'Collective direction', 'Segment director'))],
        'form': col('forms.csv', 'value'), 'length': col('lengths.csv', 'value'), 'theme': col('themes.csv', 'theme'),
        'language': [l for l, _ in langs], 'language_also': {l: a for l, a in langs if a},
        'country_code': [c for c, _ in countries], 'country_name': {c: n for c, n in countries},
        'image_kind': [k for k, n in kinds.most_common() if k and n >= 50 and '(' not in k],
    }


def load_schema(path, A):
    """schema.json (how the forms are drawn) with the lists of the CSV folder laid in. Stops if a box names a column the
    CSV files do not have, or a list nobody provides: the form description must follow the data, never lead it."""
    schema = json.load(open(path, encoding='utf-8'))
    data = csv_lists(A.atlas)
    clash = set(data) & set(schema.get('lists', {}))
    if clash:
        raise SystemExit(f'schema.json keeps its own copy of a list the CSV folder has: {", ".join(sorted(clash))}')
    schema['lists'] = {**schema.get('lists', {}), **data}
    real = set(A.S.QCOLS) | set(A.LANDS.COLS) | set(schema.get('virtual', []))
    bad = sorted({f'{k}.{f["name"]}' for k, v in schema['kinds'].items() for f in v['fields'] if f['name'] not in real})
    bad += sorted({f'{k}.{f["name"]} (list {f.get("list") or f.get("suggest")})' for k, v in schema['kinds'].items() for f in v['fields']
                   if (f.get('list') or f.get('suggest')) and (f.get('list') or f.get('suggest')) not in schema['lists']})
    bad += sorted({f'work list {w["key"]}: {c}' for w in schema.get('worklists', []) for c in w.get('empty', []) + w.get('nonempty', []) + w.get('show', [])
                   if c not in real})
    if bad:
        raise SystemExit('schema.json names what the CSV files do not have: ' + '; '.join(bad))
    schema['csv_lists'] = data
    return schema


REMOVED_REASON = 'someone of this name was once taken off the atlas'   # kept in the private Queue note only


def hold_reasons(schema, fields):
    """holdReasons in validate.js: why an entry is filed as held for John."""
    H, out = schema['hold'], []
    if fields.get(H['minor_field']) == 'yes':
        out.append('the person may be under 18')
    if fields.get('affiliation_basis') in H['bases']:
        out.append('the source speaks of heritage or descent')
    elif any(re.search(H['words'], fields.get(n) or '', re.I) for n in H['word_fields'] if isinstance(fields.get(n), str)):
        out.append('the wording speaks of descent, heritage or roots')
    return out

# ------------------------------------------------------------------ the atlas (through the repository's own tools)
class Atlas:
    def __init__(self, repo, tools):
        self.repo, self.tools = os.path.abspath(repo), os.path.abspath(tools)
        self.atlas = os.path.join(self.repo, 'atlas')
        sys.path.insert(0, os.path.join(self.tools, 'atlas'))
        import schema as S, ids as IDS, lands as LANDS, atlasio  # noqa: E402  (the site repository's tools)
        self.S, self.IDS, self.LANDS, self.io = S, IDS, LANDS, atlasio
        self.reload()

    def reload(self):
        S = self.S
        self.resolve = self.IDS.load(self.atlas).resolve
        self.makers = {}
        for f in sorted(os.listdir(os.path.join(self.atlas, 'master'))):
            if re.match(r'^filmmakers(-[a-z]{1,2}-[a-z]{1,2})?\.csv$', f):
                with open(os.path.join(self.atlas, 'master', f), encoding='utf-8', newline='') as fh:
                    for r in csv.DictReader(fh):
                        self.makers[r['filmmaker_id']] = r
        self.credits = {}          # film_id -> [filmmaker_id]
        self.titles = {}           # filmmaker_id -> {folded title}
        for r in S.master_film_rows(self.atlas):
            if r.get('film_id'):
                self.credits.setdefault(r['film_id'], []).append(r['filmmaker_id'])
            self.titles.setdefault(r['filmmaker_id'], set()).add(S.fold(r.get('title') or ''))
        self.removed = set()           # names of people once taken off the atlas (history-removed*.csv), not back on
        h = os.path.join(self.atlas, 'history')
        for f in sorted(os.listdir(h)) if os.path.isdir(h) else []:
            if f.startswith('history-removed') and f.endswith('.csv'):
                with open(os.path.join(h, f), encoding='utf-8', newline='') as fh:
                    for r in csv.DictReader(fh):
                        if (r.get('name') or '').strip():
                            self.removed.update(S.fold(n) for n in [r['name'], *re.split(r'[;|]', r.get('aliases') or '')] if n.strip())
        self.names = {}
        for mid, r in self.makers.items():
            for n in [r['name']] + re.split(r'[;|]', r.get('aliases') or ''):
                if n.strip():
                    self.names[S.fold(n)] = mid

        # Read the film table once. Reconstructed credit rows may contain per-credit exceptions.
        self.films = {}
        if S.master_layout(self.atlas) == 'split':
            root = os.path.join(self.atlas, 'master')
            for f in S.table_files(root, 'films'):
                for row in self.io.read(os.path.join(root, f)):
                    self.films[row['film_id']] = row
        else:
            for row in S.master_film_rows(self.atlas):
                if row.get('film_id'):
                    self.films.setdefault(row['film_id'], row)
        self.outcomes = {}
        self.reserved = {}
        # Index existing work once, including rows committed before a lost acknowledgement.
        files = [os.path.join(d, f) for d, f in S.queue_files(self.atlas)]
        files += [self.LANDS.proposals_path(self.atlas)] + self.LANDS.history_paths(self.atlas)
        for path in files:
            if not os.path.isfile(path):
                continue
            with open(path, encoding='utf-8-sig', newline='') as fh:
                for row in csv.DictReader(fh):
                    status = row.get('queue_status') or row.get('land_status')
                    marks = ENTRY_MARK.findall(row.get('review_note') or '')
                    if marks:
                        self.outcomes[marks[-1]] = status
                    if status == 'accepted':
                        self.reserved.update(self.keys(row))

    def keys(self, row):
        action = row.get('queue_action') or row.get('land_action')
        target = self.resolve(row.get('queue_target') or row.get('land_id') or '')
        if action == 'add filmmaker':
            return {('person', self.S.fold(name)): True for name in
                    [row['name'], *re.split(r'[;|]', row.get('aliases') or '')] if self.S.fold(name)}
        if action == 'add film':
            return {('film', target or row.get('filmmaker_id'), self.S.fold(row['title'])): True}
        if action in ('correct', 'correct land'):
            if action == 'correct land':
                cols = self.LANDS.EDITABLE
            else:
                cols = self.S.MAKER_COLS if target in self.makers else self.S.FILM_FACT_COLS + self.S.CREDIT_COLS
            return {(target, row.get('filmmaker_id') if col in self.S.CREDIT_COLS else '', col): row[col]
                    for col in cols if col not in ('filmmaker_id', 'film_id') and row.get(col)}
        return {}

    def queue_file(self, base, name):
        """The open Queue file of its kind (proposals or leads) whose name range takes this name."""
        q = os.path.join(self.atlas, 'queue')
        files = self.io.files_of(q, base)
        if not files:
            raise SystemExit(f'No {base} file in atlas/queue.')
        k = self.io.key(name or '')
        for lo, hi in self.io.ranges(q, base):
            f = self.io.name_of(base, lo, hi)
            if lo <= k <= hi and f in files:
                return os.path.join(q, f)
        return os.path.join(q, files[0])

    def check_errors(self):
        p = subprocess.run([sys.executable, os.path.join(self.tools, 'atlas', 'check.py'), self.atlas],
                           cwd=self.repo, capture_output=True, text=True)
        lines = (p.stdout + p.stderr).splitlines()
        if not any(re.search(r'\| \d+ errors \|', l) for l in lines):
            raise SystemExit('The Queue check did not run:\n' + '\n'.join(lines[-20:]))
        return {l[6:] for l in lines if l.startswith('ERROR ')}

    def trial_merge(self):
        """(ok, message): the merge and the master check, as the publish run does them, on a throwaway copy."""
        with tempfile.TemporaryDirectory() as tmp:
            copy = os.path.join(tmp, 'atlas')
            shutil.copytree(self.atlas, copy)
            m = subprocess.run([sys.executable, os.path.join(self.tools, 'atlas', 'merge.py'), copy],
                               cwd=tmp, capture_output=True, text=True)
            out = (m.stdout + m.stderr).strip()
            if m.returncode or re.search(r'^not merged', out, re.M):
                return False, out[-1500:]
            c = subprocess.run([sys.executable, os.path.join(self.tools, 'atlas', 'check.py'), copy, '--published-only'],
                               cwd=tmp, capture_output=True, text=True)
            if c.returncode:
                return False, '\n'.join(l for l in c.stdout.splitlines() if l.startswith('ERROR'))[-1500:]
        return True, ''

def append_rows(path, rows, cols):
    """Append rows with csv.DictWriter, leaving every existing byte as it is, then prove the file still parses and every
    earlier record is unchanged (atlas/queue/README.md, "Mandatory CSV syntax and integrity checks")."""
    with open(path, encoding='utf-8', newline='') as fh:
        before = fh.read()
    head = next(csv.reader(io.StringIO(before, newline='')))
    if head != cols:
        raise SystemExit(f'{os.path.basename(path)}: the header is not the expected columns; stopping.')
    nl = '\r\n' if '\r\n' in before[:5000] else '\n'
    buf = io.StringIO(newline='')
    w = csv.DictWriter(buf, fieldnames=cols, extrasaction='raise', lineterminator=nl)
    for r in rows:
        w.writerow({c: r.get(c, '') for c in cols})
    after = before + ('' if before.endswith(('\n', '\r')) else nl) + buf.getvalue()
    old = list(csv.reader(io.StringIO(before, newline=''), strict=True))
    new = list(csv.reader(io.StringIO(after, newline=''), strict=True))
    if new[:len(old)] != old or len(new) != len(old) + len(rows) or any(len(x) != len(cols) for x in new):
        raise SystemExit(f'{os.path.basename(path)}: appending would change earlier records; stopping.')
    with open(path, 'w', encoding='utf-8', newline='') as fh:
        fh.write(after)
    return before


def build_rows(A, schema, e, fields, today):
    """(rows, held reasons) for one entry, or raise ValueError(reason). Held rows are written as "needs more" with a
    "For John:" note (the Queue's way of keeping a case for him); every other row is written as the kind's status."""
    S, res = A.S, A.resolve
    kind = schema['kinds'][e['kind']]
    sid, who, role = e['id'], e['entered_by']['name'].strip(), e.get('role')
    if not who:
        raise ValueError('The entry has no name of who entered it.')
    if kind['owners_only'] and role != 'owner':
        raise ValueError('Only an owner of the atlas can do this.')
    note = str(e.get('note') or '').strip()
    for_john = (fields.get('for_john') or '').strip()
    target = (res(e.get('target') or '') if kind['target'] != 'land' else e.get('target')) if e.get('target') else ''
    held = hold_reasons(schema, fields)
    H = schema['hold']
    if fields.get(H['review_field']) == 'yes':
        held.append('the researcher requested review')
    if role != 'owner':
        if any(n in fields for n in H['editor_review'].get(e['kind'], [])):
            held.append('an identity, territorial or credit change needs independent review')
        if schema['clear'] in fields.values():
            held.append('clearing established information needs independent review')
    names = {S.fold(n) for n in [fields.get('name', ''), *re.split(r'[;|]', fields.get('aliases') or '')] if n.strip()}
    if e['kind'] in ('lead', 'add_filmmaker', 'correct_filmmaker') and (names & A.removed) - A.names.keys():
        held.append(REMOVED_REASON)
    if kind['correction'] and not [n for n in fields if n not in ('evidence_url', 'for_john', 'request_review', 'credit_of', 'may_be_minor')]:
        held.append('it asks a question and changes nothing')
    status = 'needs more' if held else kind['status']
    mark = f'[entry {sid}]'
    if held:
        review = (f'For John: held on entry, because {"; ".join(held)}.' + (f' {for_john}' if for_john else '')
                  + f' Entered by {who} (atlas {role}) through the entry area, {today}.' + (f' {note}' if note else '') + f' {mark}')
    elif kind['status'] == 'new':
        review = (f'Entered by {who} (atlas {role}) through the entry area, {today}; waits for a page that names their people.'
                  + (f' For John: {for_john}' if for_john else '') + (f' {note}' if note else '') + f' {mark}')
    else:
        review = (f'Accepted on entry by {who} (atlas {role}) through the entry area, {today}.'
                  + (f' For John: {for_john}' if for_john else '') + (f' {note}' if note else '') + f' {mark}')
    if kind['file'] == 'lands':
        cols = {k: v for k, v in fields.items() if k in A.LANDS.COLS}
        land = fields['land_id'] if e['kind'] == 'add_land' else target
        return [{'lid': '', 'land_action': kind['action'], 'land_status': status, 'proposed_by': who, 'proposed_on': today,
                 'evidence_url': fields.get('evidence_url', ''), 'review_note': review, **cols, 'land_id': land}], held
    base = {'queue_action': kind['action'], 'queue_target': target, 'queue_status': status, 'proposed_by': who,
            'proposed_on': today, 'review_note': review}
    cols = {k: v for k, v in fields.items() if k in S.QCOLS}
    tmp_mid = f'Q{sid[1:9]}-E{sid.split("-")[-1]}'
    if e['kind'] == 'lead':
        if S.fold(fields['name']) in A.names:
            mid = A.names[S.fold(fields['name'])]
            raise ValueError(f'{A.makers[mid]["name"]} is already on the atlas ({mid}).')
        return [{**base, **cols, 'queue_target': '', 'filmmaker_id': '', 'film_id': ''}], held
    if e['kind'] == 'add_filmmaker':
        dup = names & set(A.names)
        if dup:
            mid = A.names[sorted(dup)[0]]
            raise ValueError(f'A filmmaker of this name is already on the atlas ({A.makers[mid]["name"]}, {mid}): '
                             'add the film to them instead.')
        return [{**base, **cols, 'queue_target': '', 'filmmaker_id': tmp_mid, 'film_id': f'{tmp_mid}-F1'}], held
    if e['kind'] == 'add_film':
        if target not in A.makers:
            raise ValueError(f'{e["target"]} is not a filmmaker on the atlas.')
        if S.fold(fields['title']) in A.titles.get(target, set()):
            raise ValueError(f'{A.makers[target]["name"]} already has a film with this title.')
        return [{**base, **cols, 'filmmaker_id': target, 'film_id': f'{tmp_mid}-F1'}], held
    if e['kind'] == 'correct_filmmaker':
        if target not in A.makers:
            raise ValueError(f'{e["target"]} is not a filmmaker on the atlas.')
        if fields.get('source_2_url') and fields['source_2_url'] != schema['clear']:
            def page(value):
                return (value or '').strip().split('#')[0].rstrip('/')
            if any(page(fields['source_2_url']) == page(fields.get(n, A.makers[target].get(n)))
                   for n in ('source_1_url', 'source_3_url')):
                raise ValueError('The second source must be a different page from the sources already cited.')
        return [{**base, **cols, 'filmmaker_id': target}], held
    if e['kind'] in ('correct_film', 'correct_media'):
        if target not in A.credits:
            raise ValueError(f'{e["target"]} is not a film on the atlas.')
        return [{**base, **cols, 'filmmaker_id': ''}], held
    if e['kind'] == 'correct_credit':
        if target not in A.credits:
            raise ValueError(f'{e["target"]} is not a film on the atlas.')
        who_credit = res(fields['credit_of'])
        if who_credit not in A.credits[target]:
            raise ValueError(f'{fields["credit_of"]} has no credit on {target}.')
        cods = split_list(fields.get('co_directed_with'))
        if fields.get('co_directed_with') != schema['clear'] and who_credit in [res(c) for c in cods]:
            raise ValueError('A filmmaker cannot be their own co-director.')
        return [{**base, **cols, 'filmmaker_id': who_credit}], held
    if e['kind'] == 'remove':
        why = (f'Taken off on entry by {who} (atlas owner) through the entry area, {today}: {fields["reason"]}'
               + (f' For John: {for_john}' if for_john else '') + f' {mark}')
        row = {**base, 'review_note': why}
        if target in A.makers:
            return [{**row, 'filmmaker_id': target}], held
        if target in A.credits:
            whose = [res(fields['credit_of'])] if fields.get('credit_of') else sorted(set(A.credits[target]))
            bad = [m for m in whose if m not in A.credits[target]]
            if bad:
                raise ValueError(f'{", ".join(bad)} has no credit on {target}.')
            return [{**row, 'filmmaker_id': m} for m in whose], held
        raise ValueError(f'{e["target"]} is not on the atlas.')
    raise ValueError('Unknown kind of entry.')


def land_problems(A, rows, kind):
    table, pairs = A.LANDS.read_with_pending(A.atlas), A.LANDS.read_pairs(A.atlas)
    out = []
    for r in rows:
        if 'land_action' in r or r.get('queue_status') != 'accepted':
            continue                     # lands-table rows; rows held for John or left as leads are not accepted
        pub = None if kind == 'add_filmmaker' else A.makers.get(r.get('filmmaker_id') or r.get('queue_target'))
        out += [A.LANDS.link_message(t, bad) for t, bad in A.LANDS.unnamed_links(r, pub, table, pairs)]
    return out


def build_worklists(A, schema):
    """The work lists from the master: for each list in schema.json, [record id, title or name] of the records with that
    gap. Only records the beta publishes leave this repository: a filmmaker whose status is one of the map statuses
    (schema.ON_MAP, the test build.py applies), and a film with at least one such filmmaker's credit. Returns
    {meta, lists, hashes}; a list's hash is the sha-256 of its JSON."""
    import hashlib
    on_map = set(A.S.ON_MAP)
    makers = {i: r for i, r in A.makers.items() if r.get('status') in on_map}
    films = {i: r for i, r in A.films.items() if any(m in makers for m in A.credits.get(i, []))}
    def sources(r):                                      # the three source columns (more_sources not counted)
        return sum(1 for i in (1, 2, 3) if (r.get(f'source_{i}_url') or '').strip())
    lists = {}
    for w in schema.get('worklists', []):
        pool = films if w['of'] == 'film' else makers
        hit = []
        for i, r in pool.items():
            ok = True
            if 'empty' in w:
                ok = all(not (r.get(c) or '').strip() for c in w['empty'])
            if ok and 'nonempty' in w:
                ok = any((r.get(c) or '').strip() for c in w['nonempty'])
            if ok and 'sources_at_most' in w:
                ok = sources(r) <= w['sources_at_most']
            if ok:
                hit.append([i, ((r.get('title') if w['of'] == 'film' else r.get('name')) or i).strip()])
        # not A to Z (everyone would start at the same odd titles): a filmmaker's films stay together, so one
        # filmography page answers several tasks, and the filmmakers come in an order fixed by their ids
        first = (lambda i: sorted(m for m in A.credits.get(i, []) if m in makers)[0]) if w['of'] == 'film' else (lambda i: i)
        mix = lambda i: hashlib.sha256(i.encode()).hexdigest()
        lists[w['key']] = sorted(hit, key=lambda x: (mix(first(x[0])), A.S.fold(x[1]), x[0]))
    meta = {'built': datetime.date.today().isoformat(), 'totals': {'film': len(films), 'filmmaker': len(makers)},
            'counts': {k: len(v) for k, v in lists.items()},
            # what each list is, for the Worker (which holds no description of the data of its own)
            'defs': [{'key': w['key'], 'kind': w['kind'], 'of': w['of'], 'task': w['task'], 'field': w['field']} for w in schema.get('worklists', [])]}
    h = lambda o: hashlib.sha256(json.dumps(o, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    hashes = {k: h(v) for k, v in lists.items()}
    hashes['meta'] = h({k: v for k, v in meta.items() if k != 'built'})
    return {'meta': meta, 'lists': lists, 'hashes': hashes}


def send_worklists(base, wl):
    """Send only the lists whose hash differs from the one the Worker holds (and the counts when they changed)."""
    have = api(base, 'GET', '/worklists/hash').get('hashes', {})
    changed = {k: v for k, v in wl['lists'].items() if have.get(f'worklist:{k}') != wl['hashes'][k]}
    if not changed and have.get('worklists:meta') == wl['hashes']['meta']:
        return 0
    api(base, 'PUT', '/worklists', {'meta': wl['meta'], 'lists': changed,
                                    'hashes': {**{k: wl['hashes'][k] for k in changed}, 'meta': wl['hashes']['meta']}})
    return len(changed)


def build_records(A, schema):
    """The records as the master CSVs hold them, cut into small parts the Worker can read one at a time:
       m:NN  filmmakers DIR-NNxx: {id: {row: the filmmakers-*.csv row, films: [[film_id, title, year, credit], ...]}}
       f:NN  films FILM-NNxx:     {id: {row: the films-*.csv row, credits: [the credits-*.csv row + the filmmaker's name]}}
       l:N   lands:               {id: {row: the lands.csv row}}
    Empty cells are left out. Only what the beta publishes leaves this repository (the same test as the work lists):
    filmmakers whose status is a map status, and films with at least one such filmmaker's credit. Returns
    {meta, shards, hashes}; a part's hash is the sha-256 of its JSON."""
    import hashlib
    S = A.S
    on_map = set(S.ON_MAP)
    makers = {i: r for i, r in A.makers.items() if r.get('status') in on_map}
    num = lambda i: int(re.search(r'(\d+)$', i).group(1))
    slim = lambda r, cols: {c: r[c] for c in cols if (r.get(c) or '').strip()}
    shards = {}
    credit_rows = [r for r in S.master_film_rows(A.atlas) if r.get('film_id') and r['filmmaker_id'] in makers]
    by_maker, by_film = {}, {}
    for r in credit_rows:
        by_maker.setdefault(r['filmmaker_id'], []).append([r['film_id'], r.get('title') or '', r.get('year') or '', r.get('credit') or ''])
        c = slim(r, ['filmmaker_id'] + [x for x in S.CREDIT_COLS if x != 'film_id'])
        c['name'] = makers[r['filmmaker_id']].get('name') or ''
        by_film.setdefault(r['film_id'], []).append(c)
    for i, r in makers.items():
        shards.setdefault(f'm:{num(i) // 100:02d}', {})[i] = {'row': slim(r, S.MAKER_COLS), 'films': by_maker.get(i, [])}
    for i in by_film:
        row = slim(A.films[i], ['film_id'] + S.FILM_FACT_COLS)
        shards.setdefault(f'f:{num(i) // 100:02d}', {})[i] = {'row': row, 'credits': by_film[i]}
    lands = A.LANDS.read(A.atlas)
    for i, r in (lands.items() if isinstance(lands, dict) else ((x['land_id'], x) for x in lands)):
        shards.setdefault(f'l:{sum(map(ord, i)) % 12}', {})[i] = {'row': slim(r, A.LANDS.COLS)}
    h = lambda o: hashlib.sha256(json.dumps(o, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    meta = {'built': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
            'counts': {'filmmaker': len(makers), 'film': len(by_film), 'land': sum(len(v) for k, v in shards.items() if k[0] == 'l')},
            'lists': schema.get('csv_lists') or csv_lists(A.atlas), 'owner_columns': schema.get('owner_columns', [])}
    meta['editor_fields'] = {k: [f['name'] for f in v['fields'] if not f.get('owners_only')]
                             for k, v in schema['kinds'].items() if not v['owners_only']}
    # IDs and decisions only. Never send private Queue notes, names or reasons.
    meta['decisions'] = {sid: status for sid, status in A.outcomes.items() if status in ('merged', 'rejected')}
    return {'meta': meta, 'shards': shards, 'hashes': {k: h(v) for k, v in shards.items()}}


def send_records(base, rec):
    """Send the parts whose hash differs from the one the Worker holds, a few at a time, then the list of every part's
    name (the Worker drops any it holds that is not on it), the time the CSVs were read, and with them the lists."""
    inventory = api(base, 'GET', '/records/hash')
    have = inventory.get('hashes', {})
    changed = [k for k in sorted(rec['shards']) if have.get(f'rec:{k}') != rec['hashes'][k]]
    batch, size = [], 0
    def flush():
        nonlocal batch, size
        if batch:
            api(base, 'PUT', '/records', {'shards': {k: rec['shards'][k] for k in batch}, 'hashes': {k: rec['hashes'][k] for k in batch}})
        batch, size = [], 0
    for k in changed:
        n = len(json.dumps(rec['shards'][k], ensure_ascii=False))
        if batch and (len(batch) >= 20 or size + n > 2_500_000):
            flush()
        batch.append(k); size += n
    flush()
    decisions = rec['meta'].get('decisions', {})
    meta = dict(rec['meta'], decisions={i: decisions[i] for i in inventory.get('waiting', []) if i in decisions})
    api(base, 'PUT', '/records', {'meta': meta, 'keep': sorted(rec['shards'])})
    # Older deployments close the task immediately on an applied receipt. They
    # have no waiting list and cannot reconcile a provisional receipt later.
    return len(changed), 'waiting' in inventory


def confirm_merged(base, sid):
    report(base, sid, 'applied', 'Merged into the Atlas.')


def git(repo, *args, env=None, check=True):
    p = subprocess.run(['git', '-C', repo, *args], capture_output=True, text=True, env=env)
    if check and p.returncode:
        raise SystemExit(f'git {" ".join(args)}: {p.stderr.strip()[:500]}')
    return p.stdout.strip()


def commit_as_john(repo, paths, message):
    """Commit as John Kennedy, author and committer, with his address as this repository's history has it
    (AGENTS.md); no other name and no trailer."""
    email = git(repo, 'log', '-1', '--format=%ae', '--author=John Kennedy')
    if not email:
        raise SystemExit('No earlier commit by John Kennedy to take his address from; nothing committed.')
    env = dict(os.environ, GIT_AUTHOR_NAME='John Kennedy', GIT_AUTHOR_EMAIL=email,
               GIT_COMMITTER_NAME='John Kennedy', GIT_COMMITTER_EMAIL=email)
    git(repo, 'add', '--', *paths)
    git(repo, '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', message, env=env)
    for _ in range(3):
        if subprocess.run(['git', '-C', repo, 'push', '-q', 'origin', 'HEAD:main'], capture_output=True).returncode == 0:
            return git(repo, 'rev-parse', 'HEAD')
        if subprocess.run(['git', '-C', repo, 'pull', '-q', '--rebase', 'origin', 'main'], capture_output=True, env=env).returncode:
            git(repo, 'rebase', '--abort', check=False)
            break
    raise SystemExit('The commit could not be pushed; nothing is reported as applied, and the next run tries again.')

# ------------------------------------------------------------------ the two steps
def step_entries(a):
    pending = api(a.api, 'GET', '/pending')
    state = {'entries': pending.get('entries', []), 'pushes': pending.get('pushes', []), 'outcome': {}, 'commit': ''}
    entries = state['entries']
    A = Atlas(a.repo, a.tools)
    schema = load_schema(a.schema, A)
    wl = build_worklists(A, schema)
    sent = send_worklists(a.api, wl)
    print(f'worklists ({sent} sent): ' + ', '.join(f'{k} {n}' for k, n in wl['meta']['counts'].items()))
    rec = build_records(A, schema)
    parts_sent, reconciles = send_records(a.api, rec)
    print(f'records ({parts_sent} parts sent of {len(rec["shards"])}): ' + ', '.join(f'{k} {n}' for k, n in rec['meta']['counts'].items()))
    print('receipts:', 'Queue and merge' if reconciles else 'after merge')
    awaiting = sum(status == 'accepted' for status in A.outcomes.values())
    state['needs_publish'] = bool(awaiting)
    if not entries:
        if awaiting and os.environ.get('GITHUB_OUTPUT'):
            with open(os.environ['GITHUB_OUTPUT'], 'a') as fh:
                print('applied=' + str(awaiting), file=fh)
        json.dump(state, open(a.state, 'w'))
        print('entries: none pending')
        return
    today = datetime.date.today().isoformat()
    baseline = A.check_errors()
    ok, msg = A.trial_merge()
    if not ok:
        print('The Queue as it stands does not merge; no entry is written this run:\n' + msg)
        for e in entries:
            state['outcome'][e['id']] = 'waiting'
        json.dump(state, open(a.state, 'w'))
        return
    written, refused = [], {}          # written: [(entry, path, bytes before)]
    for e in entries:
        sid = e['id']
        if sid in A.outcomes:
            state['outcome'][sid] = 'already'
            continue
        errs, fields = validate(schema, e)
        if errs:
            refused[sid] = 'Not written: ' + ' '.join(errs)
            continue
        try:
            rows, held = build_rows(A, schema, e, fields, today)
        except ValueError as x:
            refused[sid] = f'Not written: {x}'
            continue
        lp = land_problems(A, rows, e['kind'])
        if lp and e.get('role') != 'owner':
            refused[sid] = 'Not written: ' + ' '.join(lp)
            continue
        kind = schema['kinds'][e['kind']]
        if kind['file'] == 'lands':
            path, cols = A.LANDS.proposals_path(A.atlas), A.LANDS.PCOLS
        else:
            path = A.queue_file(kind['file'], rows[0].get('name') or (A.makers.get(rows[0].get('filmmaker_id'), {}).get('name')))
            cols = A.S.QCOLS
        keys = {k: v for row in rows if (row.get('queue_status') or row.get('land_status')) == 'accepted'
                for k, v in A.keys(row).items()}
        if any(k in A.reserved and (k[0] in ('person', 'film') or A.reserved[k] != v) for k, v in keys.items()):
            refused[sid] = 'Another submission already adds this record or changes the same field. Check the record before resubmitting.'
            continue
        before = append_rows(path, rows, cols)
        new = A.check_errors() - baseline
        if new:
            open(path, 'w', encoding='utf-8', newline='').write(before)
            refused[sid] = 'Not written: the Queue check refused it: ' + ' | '.join(sorted(new))
            continue
        A.reserved.update(keys)
        written.append((e, path, before, rows, lp + [f'HELD:{h}' for h in held]))
    if written:
        ok, msg = A.trial_merge()
        if not ok:
            # find the entries that stop the merge: undo all, then add them back one at a time
            for e, path, before, rows, lp in reversed(written):
                open(path, 'w', encoding='utf-8', newline='').write(before)
            kept = []
            for e, path, before, rows, lp in written:
                b = append_rows(path, rows, A.LANDS.PCOLS if path == A.LANDS.proposals_path(A.atlas) else A.S.QCOLS)
                good, why = A.trial_merge()
                if good:
                    kept.append((e, path, b, rows, lp))
                else:
                    open(path, 'w', encoding='utf-8', newline='').write(b)
                    refused[e['id']] = 'Not written: the merge would refuse it: ' + why
            written = kept
    if written:
        lines = [f'{e["id"]}: {schema["kinds"][e["kind"]]["label"]}' + (f' ({e["target"]})' if e.get('target') else '')
                 for e, *_ in written]
        n_held = sum(1 for *_, notes in written if any(n.startswith('HELD:') for n in notes))
        n_lead = sum(1 for e, *_, notes in written if schema['kinds'][e['kind']]['status'] == 'new' and not any(n.startswith('HELD:') for n in notes))
        n_acc = len(written) - n_held - n_lead
        parts = [f'{n} {w}' for n, w in ((n_acc, 'accepted on entry'), (n_lead, 'filed as a lead' if n_lead == 1 else 'filed as leads'), (n_held, 'held for John')) if n]
        msg = f'Queue: {", ".join(parts)} (entry area)\n\n' + '\n'.join(lines)
        state['commit'] = commit_as_john(A.repo, sorted({os.path.relpath(p, A.repo) for _, p, *_ in written}), msg)
    for e, path, before, rows, notes in written:
        held = [n[5:] for n in notes if n.startswith('HELD:')]
        lp = [n for n in notes if not n.startswith('HELD:')]
        n = f'{len(rows)} row{"s" if len(rows) > 1 else ""}'
        if held:
            state['outcome'][e['id']] = 'held'
            # the entrant is never told that someone was once taken off the atlas: then the message says only that it is held
            told = '' if REMOVED_REASON in held else f' Why: {"; ".join(held)}.'
            report(a.api, e['id'], 'held', f'{schema["hold"]["why"]}{told}', state['commit'])
        elif schema['kinds'][e['kind']]['status'] == 'new':
            state['outcome'][e['id']] = 'applied'
            report(a.api, e['id'], 'applied', f'Written to the Queue as a lead ({n}); it stays off the atlas until a page '
                   'names their people.', state['commit'])
        else:
            state['outcome'][e['id']] = 'applied'
            if reconciles:
                report(a.api, e['id'], 'applied', f'Accepted into the Queue ({n}). Waiting for merge.'
                       + (' Land link noted for review: ' + ' '.join(lp) if lp else ''), state['commit'])
    for e in entries:
        sid = e['id']
        if state['outcome'].get(sid) == 'already':
            status = A.outcomes[sid]
            if status == 'needs more':
                state['outcome'][sid] = 'held'
                report(a.api, sid, 'held', schema['hold']['why'])
            elif status == 'rejected':
                state['outcome'][sid] = 'refused'
                report(a.api, sid, 'refused', 'The reviewer declined this submission.')
            elif status == 'merged':
                confirm_merged(a.api, sid)
            elif status == 'accepted':
                if reconciles:
                    report(a.api, sid, 'applied', 'Already in the Queue.')
            elif status == 'new':
                report(a.api, sid, 'applied', 'Saved as a suggestion for review.')
            else:
                state['outcome'][sid] = 'held'
                report(a.api, sid, 'held', schema['hold']['why'])
        elif sid in refused:
            state['outcome'][sid] = 'refused'
            report(a.api, sid, 'refused', refused[sid])
    applied = awaiting + (n_acc if written else 0)
    state['needs_publish'] = bool(applied)
    json.dump(state, open(a.state, 'w'))
    held = sum(1 for v in state['outcome'].values() if v == 'held')
    print(f'entries: {applied} applied, {held} held for John, {len(refused)} refused')
    if os.environ.get('GITHUB_OUTPUT'):
        open(os.environ['GITHUB_OUTPUT'], 'a').write(f'applied={applied}\n')


def step_records(a):
    A = Atlas(a.repo, a.tools)
    schema = load_schema(a.schema, A)
    wl = build_worklists(A, schema)
    print(f'worklists ({send_worklists(a.api, wl)} sent)')
    rec = build_records(A, schema)
    parts_sent, reconciles = send_records(a.api, rec)
    print(f'records ({parts_sent} parts sent of {len(rec["shards"])}): ' + ', '.join(f'{k} {n}' for k, n in rec['meta']['counts'].items()))

    if not reconciles:
        # Only acknowledge entries whose IDs are in merged history, after the
        # refreshed records were delivered. A failed publish leaves them pending.
        # A retry also handles this in step_entries without appending any rows.
        for entry in api(a.api, 'GET', '/pending').get('entries', []):
            sid = entry['id']
            if A.outcomes.get(sid) == 'merged':
                confirm_merged(a.api, sid)


def step_push(a):
    schema = json.load(open(a.schema, encoding='utf-8')) if a.schema else None
    state = json.load(open(a.state, encoding='utf-8'))
    pushes = state.get('pushes', [])
    if not pushes:
        print('push: none pending')
        return
    unsettled = [i for i, o in state.get('outcome', {}).items() if o not in ('applied', 'refused', 'already', 'held')]
    unsettled += [e['id'] for e in state.get('entries', []) if e['id'] not in state.get('outcome', {})]
    if unsettled:
        print('push: held; entries of this pull are not settled yet: ' + ', '.join(unsettled))
        return
    applied = state.get('needs_publish', any(o == 'applied' for o in state.get('outcome', {}).values()))
    if applied and a.publish != 'ok':
        for p in pushes:
            report(a.api, p['id'], 'refused', 'Nothing was sent: the beta did not finish updating with the entries of '
                   'this run. Look at the beta, then ask again.')
        print('push: refused, the publish run did not finish')
        return
    P = (schema or {}).get('push') or {'date_label': '(entry area)', 'fixed_line': (
        'Requested by atlas owner: promote current beta/ to published root using tools/promote_beta.py; '
        'preserve beta and private research Queue.')}
    path = os.path.join(a.site, '.github', 'atlas', 'promote-request.txt')
    for p in pushes[:1]:                      # the Worker keeps one waiting at a time
        if p.get('role') != 'owner':
            report(a.api, p['id'], 'refused', 'Only an owner of the atlas can push the beta to the main site.')
            continue
        today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
        text = open(path, encoding='utf-8', newline='').read() if os.path.exists(path) else ''
        add = ('' if text == '' or text.endswith('\n') else '\n') + f'{today} {P["date_label"]}\n{P["fixed_line"]}\n'
        with open(path, 'a', encoding='utf-8', newline='') as fh:
            fh.write(add)
        sha = commit_as_john(os.path.abspath(a.site), ['.github/atlas/promote-request.txt'],
                             f'Promotion request {today} (entry area)')
        report(a.api, p['id'], 'applied', 'Sent: the main site is copied from the beta by the promotion run, '
               'usually within a few minutes.', sha)
        print('push: sent', sha[:8])
    for p in pushes[1:]:
        report(a.api, p['id'], 'refused', 'Only one push is sent at a time; this one came while another was waiting.')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('step', choices=['entries', 'records', 'push'])
    ap.add_argument('--repo', default='.')
    ap.add_argument('--tools')
    ap.add_argument('--schema')
    ap.add_argument('--api', required=True)
    ap.add_argument('--state')
    ap.add_argument('--site')
    ap.add_argument('--publish', default='none', choices=['ok', 'failed', 'none'])
    a = ap.parse_args()
    if a.step != 'records' and not a.state:
        ap.error(f'{a.step} needs --state')
    if a.step == 'entries':
        if not a.tools or not a.schema:
            ap.error('entries needs --tools and --schema')
        step_entries(a)
    elif a.step == 'records':
        if not a.tools or not a.schema:
            ap.error('records needs --tools and --schema')
        step_records(a)
    else:
        if not a.site:
            ap.error('push needs --site')
        step_push(a)


if __name__ == '__main__':
    main()
