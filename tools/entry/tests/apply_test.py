"""Test of the apply step against a scratch copy of the research repository (its origin is a local bare repository;
nothing is pushed anywhere else). A small local server stands in for the Worker and for the Actions OIDC endpoint.

usage: python3 tests/apply_test.py <scratch research repo> <scratch site clone> <site tools dir>"""
import json, os, re, shutil, subprocess, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
APPLY = os.path.join(HERE, '..', 'entry_apply.py')
SCHEMA = os.path.join(HERE, '..', '..', '..', 'beta', 'entry', 'schema.json')
REPO, SITE, TOOLS = map(os.path.abspath, sys.argv[1:4])
BANNED = re.compile(r'claude|anthropic|chatgpt|openai|copilot|gemini|assistant|generated with|co-authored', re.I)

STATE = {'entries': [], 'pushes': [], 'results': {}, 'token_calls': 0, 'worklists': None, 'records': {}, 'record_hashes': {}, 'record_puts': [], 'records_meta': None}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body):
        b = json.dumps(body).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path.startswith('/token'):
            assert self.headers.get('Authorization') == 'Bearer request-token'
            assert 'audience=http%3A%2F%2F127.0.0.1' in self.path, self.path
            STATE['token_calls'] += 1
            return self.send(200, {'value': 'oidc-token'})
        assert self.headers.get('Authorization') == 'Bearer oidc-token'
        if self.path == '/worklists/hash':
            W = STATE['worklists'] or {}
            return self.send(200, {'hashes': {**{f'worklist:{k}': v for k, v in W.get('hashes', {}).items() if k != 'meta'},
                                              **({'worklists:meta': W['hashes']['meta']} if W.get('hashes', {}).get('meta') else {})}})
        if self.path == '/records/hash' and STATE.get('old_worker'):
            return self.send(401, {'error': 'Sign in again.'})
        if self.path == '/records/hash':
            return self.send(200, {'hashes': {f'rec:{k}': v for k, v in STATE['record_hashes'].items()}})
        if self.path == '/pending':
            pend = lambda xs: [x for x in xs if x['id'] not in STATE['results']]
            return self.send(200, {'entries': pend(STATE['entries']), 'pushes': pend(STATE['pushes'])})
        self.send(404, {'error': 'no'})
    def do_POST(self):
        assert self.headers.get('Authorization') == 'Bearer oidc-token'
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if self.path == '/result':
            STATE['results'][body['id']] = body
            return self.send(200, {'ok': True})
        self.send(404, {'error': 'no'})
    def do_PUT(self):
        assert self.headers.get('Authorization') == 'Bearer oidc-token'
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if self.path == '/worklists':
            W = STATE['worklists'] or {'lists': {}, 'hashes': {}}
            W['lists'].update(body['lists']); W['hashes'].update(body['hashes']); W['meta'] = body['meta']
            STATE['worklists'] = W; STATE['worklist_puts'] = STATE.get('worklist_puts', 0) + 1
            STATE['last_put_lists'] = len(body['lists'])
            return self.send(200, {'ok': True})
        if self.path == '/records':
            assert len(body.get('shards', {})) <= 20 and self.headers['Content-Length'] and int(self.headers['Content-Length']) < 8 * 1024 * 1024
            STATE['records'].update(body.get('shards', {})); STATE['record_hashes'].update(body.get('hashes', {}))
            STATE['record_puts'].append(len(body.get('shards', {})))
            if 'meta' in body:
                STATE['records_meta'] = body['meta']
                for k in [k for k in STATE['records'] if k not in body['keep']]:
                    del STATE['records'][k]; del STATE['record_hashes'][k]
            return self.send(200, {'ok': True})
        self.send(404, {'error': 'no'})

srv = ThreadingHTTPServer(('127.0.0.1', 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
API = f'http://127.0.0.1:{srv.server_port}'
ENV = dict(os.environ, ACTIONS_ID_TOKEN_REQUEST_URL=f'{API}/token?api-version=2.0', ACTIONS_ID_TOKEN_REQUEST_TOKEN='request-token')
ENV.pop('GITHUB_OUTPUT', None)

def run(*args):
    p = subprocess.run([sys.executable, APPLY, *args], capture_output=True, text=True, env=ENV)
    print(p.stdout.strip()); print(p.stderr.strip()[-2000:]) if p.returncode else None
    return p

def git(repo, *a):
    return subprocess.run(['git', '-C', repo, *a], capture_output=True, text=True, check=True).stdout.strip()

results = []
def check(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

def entry(i, kind, target, fields, who='Student Editor', role='editor', note=''):
    return {'id': f'S20261220010{i:03d}-a1b2c3d{i}', 'kind': kind, 'target': target, 'fields': fields, 'note': note,
            'entered_by': {'name': who}, 'role': role, 'entered_at': f'2026-12-20T01:0{i}:00Z'}

E = [
    entry(1, 'add_filmmaker', '', {
        'name': 'Testa Example-Person', 'entity': 'Person', 'nation': 'Example Nation', 'affiliation_basis': 'Own words',
        'source_1_url': 'https://example.org/testa/bio', 'source_1_quote': 'I am an Example Nation filmmaker.',
        'source_1_detail': 'Filmmaker biography | A | 2026-12-20', 'title': 'An Example Short', 'year': '2024',
        'credit': 'Director', 'film_source': 'https://example.org/festival/an-example-short', 'form': 'Documentary',
        'length': 'Short', 'themes': ['Linguistic Preservation'], 'primary_theme': 'Linguistic Preservation',
        'theme_source': 'https://example.org/festival/an-example-short'}, who='Atlas Owner', role='owner'),
    entry(2, 'add_film', 'DIR-0058', {'title': 'An Example Feature For Testing', 'year': '2025', 'credit': 'Director',
                                      'film_source': 'https://example.org/films/example-feature'}),
    entry(3, 'correct_filmmaker', 'DIR-0058', {'community': 'Cree / Métis (test correction)',
                                               'evidence_url': 'https://example.org/agj/bio'}),
    entry(4, 'correct_film', 'FILM-0061', {'year': '2016', 'evidence_url': 'https://example.org/fire-song'}),
    entry(5, 'remove', 'FILM-1810', {'credit_of': 'DIR-0058', 'reason': 'Test removal: duplicate credit.'},
          who='Atlas Owner', role='owner'),
    # refused: a theme not in the list
    entry(6, 'add_film', 'DIR-0058', {'title': 'Bad Themes', 'credit': 'Director', 'film_source': 'https://example.org/x',
                                      'themes': ['Not A Theme']}),
    # refused: a duplicate of a published filmmaker
    entry(7, 'add_filmmaker', '', {
        'name': 'Adam Garnet Jones', 'entity': 'Person', 'nation': 'Cree', 'affiliation_basis': 'Own words',
        'source_1_url': 'https://example.org/a', 'source_1_quote': 'Cree filmmaker.', 'source_1_detail': 'Biography | A | 2026-12-20',
        'title': 'Another', 'credit': 'Director', 'film_source': 'https://example.org/b'}, who='Atlas Owner', role='owner'),
    # refused by the Queue check itself: a land id that is not in lands.csv
    entry(8, 'correct_filmmaker', 'DIR-0058', {'lands': 'Nowhere Land [LAND-99999999]',
                                               'evidence_url': 'https://example.org/c'}, who='Atlas Owner', role='owner'),
    # refused: an editor taking a record off
    entry(9, 'remove', 'DIR-0058', {'reason': 'Should not work.'}),
    entry(10, 'lead', '', {'name': 'Lead Example-Person', 'title': 'A Lead Film', 'evidence_url': 'https://example.org/programme'}),
    entry(11, 'correct_credit', 'FILM-0061', {'credit_of': 'DIR-0058', 'credit_note': 'Credited as writer and director (test).',
                                             'evidence_url': 'https://example.org/fire-song/credits'}),
    entry(12, 'correct_media', 'FILM-3867', {'watch_1_note': 'Free to stream (test).', 'evidence_url': 'https://example.org/watch'}),
    entry(13, 'correct_land', 'LAND-35833', {'people': 'Cree (test)', 'evidence_url': 'https://example.org/cree'}, who='Atlas Owner', role='owner'),
    entry(14, 'add_land', '', {'land_id': 'LAND-ICA-TESTPLACE', 'name': 'Test Place', 'kind': 'Land', 'place': 'Test Place, Somewhere',
                               'lat': '45.5', 'lon': '-73.5', 'location_source': 'https://example.org/gazetteer'}, who='Atlas Owner', role='owner'),
    # held for John: heritage wording; a possible minor
    entry(15, 'add_filmmaker', '', {
        'name': 'Heritage Example-Person', 'entity': 'Person', 'nation': 'Example Nation', 'affiliation_basis': 'Biography or programme',
        'source_1_url': 'https://example.org/h', 'source_1_quote': 'She is of Example Nation descent.', 'source_1_detail': 'Programme | B | 2026-12-20',
        'title': 'Heritage Film', 'credit': 'Director', 'film_source': 'https://example.org/h/film'}, who='Atlas Owner', role='owner'),
    entry(16, 'lead', '', {'name': 'Young Example-Person', 'evidence_url': 'https://example.org/school', 'may_be_minor': 'yes',
                           'for_john': 'The page says the maker is in school.'}),
    # refused: lands are for owners only
    entry(17, 'correct_land', 'LAND-35833', {'people': 'No', 'evidence_url': 'https://example.org/x'}),
]
# 21 Dec 2026: every writable column of the CSV files can be corrected (numbered from 19; 18 is added below)
E2 = [
    entry(19, 'correct_filmmaker', 'DIR-0058', {'country_codes': ['CAN', 'USA'], 'country_basis': 'Home community or residence',
          'country_source': 'https://example.org/agj/where', 'source_3_url': 'https://example.org/agj/third',
          'source_3_quote': 'A third page names him as a Cree and Métis filmmaker.', 'source_3_detail': 'Festival biography | B | 2026-12-21',
          'evidence_url': 'https://example.org/agj/where'}),
    entry(20, 'correct_film', 'FILM-0061', {'medium': 'Feature drama (test)', 'language_note': 'Some Cree is spoken (test).',
                                            'evidence_url': 'https://example.org/fire-song/about'}),
    entry(21, 'correct_media', 'FILM-3867', {'watch_2_label': 'Watch (test)', 'watch_2_url': 'https://example.org/watch/2',
                                             'watch_2_note': 'Rental (test).', 'evidence_url': 'https://example.org/watch/2'}),
    entry(22, 'correct_land', 'LAND-35833', {'name_note': 'A note on the name (test).', 'location_note': 'A note on the point (test).',
                                             'evidence_url': 'https://example.org/cree/2'}, who='Atlas Owner', role='owner'),
    # refused: a working note is an owner's to change
    entry(23, 'correct_filmmaker', 'DIR-0058', {'maker_notes': 'No.', 'evidence_url': 'https://example.org/n'}),
    entry(24, 'correct_filmmaker', 'DIR-0058', {'maker_notes': 'A working note (test).', 'evidence_url': 'https://example.org/n'},
          who='Atlas Owner', role='owner'),
    entry(25, 'correct_credit', 'FILM-0061', {'credit_of': 'DIR-0058', 'film_notes': 'A working note on the credit (test).',
                                             'evidence_url': 'https://example.org/n2'}, who='Atlas Owner', role='owner'),
    # refused: an address with no real host
    entry(26, 'correct_film', 'FILM-0061', {'year': '2014', 'evidence_url': 'https://.www.test.com'}),
    # refused: a new filmmaker is an owner's to add (a student suggests a lead)
    entry(27, 'add_filmmaker', '', {
        'name': 'Student Example-Person', 'entity': 'Person', 'nation': 'Example Nation', 'affiliation_basis': 'Own words',
        'source_1_url': 'https://example.org/s/bio', 'source_1_quote': 'I am an Example Nation filmmaker.', 'source_1_detail': 'Biography | A | 2026-12-21',
        'title': 'A Student Film', 'credit': 'Director', 'film_source': 'https://example.org/s/film'}),
    # refused: the Worker stores whatever has the shape of an entry; this step is the judge of what it says
    entry(28, 'no_such_kind', 'FILM-0061', {'year': '2014'}),
    entry(29, 'correct_film', 'FILM-0061', {'no_such_box': 'x', 'evidence_url': 'https://example.org/z'}),
    entry(30, 'correct_film', 'FILM-0061', {'form': 'Not A Form', 'evidence_url': 'https://example.org/z'}),
]
# held, and the entrant is not told why: a name once taken off the atlas (read from the scratch history at run time)
import csv as _csv, glob as _glob, unicodedata as _u
_f = lambda t: ''.join(c for c in _u.normalize('NFKD', t or '').casefold() if c.isalnum())
_pub = set()
for _p in _glob.glob(os.path.join(REPO, 'atlas', 'master', 'filmmakers-*.csv')):
    _pub |= {_f(r['name']) for r in _csv.DictReader(open(_p, encoding='utf-8'))}
REMOVED_NAME = next(r['name'] for _p in sorted(_glob.glob(os.path.join(REPO, 'atlas', 'history', 'history-removed-*.csv')))
                    for r in _csv.DictReader(open(_p, encoding='utf-8')) if (r.get('name') or '').strip() and _f(r['name']) not in _pub)
E.append(entry(18, 'lead', '', {'name': REMOVED_NAME, 'evidence_url': 'https://example.org/again'}))
E += E2
_CREDITS = [r for _p in _glob.glob(os.path.join(REPO, 'atlas', 'master', 'credits-*.csv')) for r in _csv.DictReader(open(_p, encoding='utf-8'))]
STATE['entries'] = E
STATE['pushes'] = [{'id': 'P20261220010000-0a0b0c0d', 'kind': 'push', 'requested_by': {'name': 'Atlas Owner'}, 'role': 'owner',
                    'requested_at': '2026-12-20T01:10:00Z'}]

head0 = git(REPO, 'rev-parse', 'HEAD')
site0 = git(SITE, 'rev-parse', 'HEAD')
tmp = tempfile.mkdtemp()
st = os.path.join(tmp, 'state.json')

print('--- run 1: entries')
p = run('entries', '--repo', REPO, '--tools', TOOLS, '--schema', SCHEMA, '--api', API, '--state', st)
check('entries step exits cleanly', p.returncode == 0, p.stderr[-500:])
R = STATE['results']
for i in (1, 2, 3, 4, 5, 10, 11, 12, 13, 14, 19, 20, 21, 22, 24, 25):
    rid = E[i - 1]['id']
    check(f'entry {i} ({E[i-1]["kind"]}) applied', R.get(rid, {}).get('status') == 'applied', json.dumps(R.get(rid))[:300])
for i in (15, 16, 18):
    rid = E[i - 1]['id']
    check(f'entry {i} held for John', R.get(rid, {}).get('status') == 'held', json.dumps(R.get(rid))[:300])
    print('     message:', R.get(rid, {}).get('message', '')[:220])
for i, why in ((6, 'not in the list'), (7, 'already on the atlas'), (8, 'Queue check refused'), (9, 'owner'), (17, 'owner'),
               (23, 'only an owner'), (26, 'not in the right form'), (27, 'owner'), (28, 'Unknown kind'), (29, 'Unknown box'), (30, 'one of the words offered')):
    rid = E[i - 1]['id']
    check(f'entry {i} refused ({why})', R.get(rid, {}).get('status') == 'refused' and why in R[rid]['message'], json.dumps(R.get(rid))[:400])
    print('     message:', R.get(rid, {}).get('message', '')[:220])

head1 = git(REPO, 'rev-parse', 'HEAD')
check('one new commit', git(REPO, 'rev-list', '--count', f'{head0}..{head1}') == '1')
check('the commit was pushed to the (local) origin', git(os.path.join(os.path.dirname(SITE), 'research-remote.git'), 'rev-parse', 'main') == head1)
an, cn, msg = git(REPO, 'log', '-1', '--format=%an'), git(REPO, 'log', '-1', '--format=%cn'), git(REPO, 'log', '-1', '--format=%B')
check('author is John Kennedy', an == 'John Kennedy', an)
check('committer is John Kennedy', cn == 'John Kennedy', cn)
diff = git(REPO, 'show', '--format=', head1)
check('no tool or assistant named in the commit message', not BANNED.search(msg), msg)
check('no tool or assistant named in the added rows', not BANNED.search('\n'.join(l for l in diff.splitlines() if l.startswith('+'))))
check('no trailer in the commit message', not re.search(r'^(co-authored-by|signed-off-by|claude-session|generated)', msg, re.I | re.M))
check('a hold for someone once taken off tells the entrant only that it is held',
      R[E[17]['id']]['message'] == json.load(open(SCHEMA))['hold']['why'], R[E[17]['id']]['message'])
check('no message sent back mentions anyone taken off', not any(re.search(r'taken off|removed', r.get('message', ''), re.I) for r in R.values()))
check('the real reason stays in the Queue row (private)', any(E[17]['id'] in l and 'once taken off the atlas' in l for l in git(REPO, 'show', '--format=', 'HEAD').splitlines()))
changed = git(REPO, 'show', '--name-only', '--format=', head1).split()
check('only Queue files changed (proposals, leads, lands proposals)', all(re.match(r'atlas/queue/(proposals|leads)[a-z-]*\.csv$|atlas/queue/lands-proposals\.csv$', f) for f in changed), changed)
added = [l for l in diff.splitlines() if l.startswith('+') and not l.startswith('+++')]
check('one row per written entry (19)', len(added) == 19, len(added))
check('the commit message says what happened', re.match(r'Queue: 15 accepted on entry, 1 filed as a lead, 3 held for John \(entry area\)', msg), msg.splitlines()[0])
held_rows = [l for l in added if 'For John: held on entry' in l]
check('held rows are "needs more" with a For John note', len(held_rows) == 3 and all(',needs more,' in l for l in held_rows))
check('the lead is written as a new lead', any(',lead,,new,Student Editor,' in l for l in added))
check('the land rows are accepted in lands-proposals.csv', sum(1 for l in added if (',correct land,accepted,' in l or ',add land,accepted,' in l)) == 3)
for i in (6, 7, 8, 9, 17):
    check(f'refused entry {i} left nothing in the Queue', E[i - 1]['id'] not in diff)
check('every other row is accepted with the entrant as proposed_by',
      all(re.search(r',(accepted|needs more|new),(Student Editor|Atlas Owner),', l) for l in added))

c = subprocess.run([sys.executable, os.path.join(TOOLS, 'atlas', 'check.py'), os.path.join(REPO, 'atlas')], capture_output=True, text=True)
summary = [l for l in c.stdout.splitlines() if '| ' in l and 'errors' in l]
check("the repository's own check passes after the entries", c.returncode == 0 and ' 0 errors ' in (summary or [''])[0], summary)
print('     check:', summary[0] if summary else c.stdout[-300:])

with tempfile.TemporaryDirectory() as t2:
    shutil.copytree(os.path.join(REPO, 'atlas'), os.path.join(t2, 'atlas'))
    m = subprocess.run([sys.executable, os.path.join(TOOLS, 'atlas', 'merge.py'), os.path.join(t2, 'atlas')], capture_output=True, text=True)
    last = m.stdout.strip().splitlines()[-1] if m.stdout.strip() else m.stderr[-300:]
    check('the publish merge takes them (on a copy)', m.returncode == 0 and "'added': 2, 'corrected': 9, 'removed': 1, 'lands': 3" in last, last)
    print('     merge:', last)

W = STATE['worklists'] or {}
check('worklists sent: [id, title or name] pairs only', W.get('lists') and all(len(x) == 2 and re.fullmatch(r'(DIR|FILM)-\d{4,}', x[0]) and isinstance(x[1], str)
      for v in W['lists'].values() for x in v) and set(W['meta']) == {'built', 'totals', 'counts', 'defs'}
      and {'key': 'film_no_language', 'kind': 'correct_film', 'of': 'film', 'task': 'Add the languages'} in W['meta']['defs'])
_fl = [x[0] for x in W['lists']['film_no_language']]
_first = lambda f: sorted(r['filmmaker_id'] for r in _CREDITS if r['film_id'] == f)[0]
check("a work list keeps a filmmaker's films together, and does not run A to Z", _first(_fl[0]) == _first(_fl[1]) or _first(_fl[1]) == _first(_fl[2]) or _first(_fl[2]) == _first(_fl[3]),
      [x[1] for x in W['lists']['film_no_language'][:5]])
print('     worklists:', W.get('meta', {}).get('counts'))

# the records as the CSV files hold them, for the entry area's record sheets
RC, RM = STATE['records'], STATE['records_meta'] or {}
check('records sent in parts, a few at a time, then the time the CSV files were read', len(RC) > 60 and max(STATE['record_puts']) <= 20 and STATE['record_puts'][-1] == 0
      and re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', RM.get('built', '')), (len(RC), STATE['record_puts'][-3:], RM))
# nothing about the data is kept twice: the lists are read from the CSV folder and travel with the records
_schema = json.load(open(SCHEMA, encoding='utf-8'))
_lists = {os.path.basename(f) for f in _glob.glob(os.path.join(REPO, 'atlas', 'master', 'lists', '*.csv'))}
check('schema.json holds no copy of a CSV list: only the form\'s own three', set(_schema['lists']) == {'authority', 'land_kind', 'land_shown'}, sorted(_schema['lists']))
check('the lists sent are the CSV folder\'s own words', RM.get('lists', {}).get('theme') == [r['theme'] for r in _csv.DictReader(open(os.path.join(REPO, 'atlas', 'master', 'lists', 'themes.csv'), encoding='utf-8-sig')) if r['theme'].strip()]
      and RM['lists']['entity'] == [r['value'] for r in _csv.DictReader(open(os.path.join(REPO, 'atlas', 'master', 'lists', 'entities.csv'), encoding='utf-8-sig')) if r['value'].strip()]
      and RM['lists']['country_name'].get('CAN') == 'Canada' and len(RM['lists']['language']) > 30, str(RM.get('lists'))[:200])
check('the columns only an owner is sent are named with the records', RM.get('owner_columns') == _schema['owner_columns'])
sys.path.insert(0, os.path.join(HERE, '..')); sys.path.insert(0, os.path.join(TOOLS, 'atlas'))
import entry_apply as _EA
_A = _EA.Atlas(REPO, TOOLS)
def _stops(change):
    d = json.load(open(SCHEMA, encoding='utf-8')); change(d)
    f = os.path.join(tempfile.mkdtemp(), 's.json'); json.dump(d, open(f, 'w'))
    try: _EA.load_schema(f, _A); return ''
    except SystemExit as x: return str(x)
check('a box named for a column the CSV files do not have stops the run', 'correct_film.no_such_column' in _stops(lambda d: d['kinds']['correct_film']['fields'].append({'name': 'no_such_column', 'type': 'text', 'label': 'X', 'group': 'The film'})))
check('a box that asks for a list nobody provides stops the run', 'list no_such_list' in _stops(lambda d: d['kinds']['correct_film']['fields'][3].update({'list': 'no_such_list'})))
check('a copy of a CSV list in schema.json stops the run', 'its own copy of a list' in _stops(lambda d: d['lists'].update({'theme': ['Youth']})))
check('every column people write is reachable from a form (or is one the tools fill in)', not (set(_A.S.MAKER_COLS + _A.S.FILM_COLS) - {f['name'] for v in _schema['kinds'].values() for f in v['fields']}
      - {'filmmaker_id', 'film_id', 'status', 'review_status', 'maker_evidence', 'audit_note', 'open_questions', 'more_sources', 'language_codes', 'film_checked',
         'image_original', 'image_basis', 'image_rights', 'image_checked'}),
      sorted(set(_A.S.MAKER_COLS + _A.S.FILM_COLS) - {f['name'] for v in _schema['kinds'].values() for f in v['fields']}))
check('every part is small enough for one database row', max(len(json.dumps(v, ensure_ascii=False)) for v in RC.values()) < 1_000_000)
_m, _f2 = RC['m:00']['DIR-0058'], RC['f:00']['FILM-0061']
check('a filmmaker is sent as the CSV row and their films', _m['row']['name'] == 'Adam Garnet Jones' and 'source_1_url' in _m['row'] and ['FILM-0061', 'Fire Song', '2015', 'Director'] in _m['films'], str(_m)[:300])
check('a film is sent as the CSV row and its credits, with the filmmaker named', _f2['row']['title'] == 'Fire Song' and _f2['row']['year'] == '2015'
      and _f2['credits'][0]['filmmaker_id'] == 'DIR-0058' and _f2['credits'][0]['name'] == 'Adam Garnet Jones', str(_f2)[:300])
check('empty cells are left out', all(v != '' for part in RC.values() for rec in part.values() for v in rec['row'].values()))
_ids = {i for k, part in RC.items() if k[0] == 'm' for i in part}
check('only filmmakers the beta publishes are sent', _ids == {r['filmmaker_id'] for _p in _glob.glob(os.path.join(REPO, 'atlas', 'master', 'filmmakers-*.csv'))
      for r in _csv.DictReader(open(_p, encoding='utf-8')) if r['status'] in ('Map Ready', 'Discovery · credit supported', 'Discovery · directing credit sourced')})
check('a land is sent as its row', any('LAND-35833' in part and part['LAND-35833']['row']['name'] for k, part in RC.items() if k[0] == 'l'))
check('the records were read before this run wrote anything (the corrections are not in them)', _f2['row'].get('medium') != 'Feature drama (test)')
_puts = len(STATE['record_puts'])

print('--- run 1: push')
p = run('push', '--state', st, '--site', SITE, '--schema', SCHEMA, '--api', API, '--publish', 'ok')
check('push step exits cleanly', p.returncode == 0, p.stderr[-400:])
check('push reported applied', R.get('P20261220010000-0a0b0c0d', {}).get('status') == 'applied')
sd = git(SITE, 'show', '--format=', 'HEAD')
plus = [l[1:] for l in sd.splitlines() if l.startswith('+') and not l.startswith('+++')]
minus = [l for l in sd.splitlines() if l.startswith('-') and not l.startswith('---')]
import datetime
today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
fixed = json.load(open(SCHEMA))['push']['fixed_line']
check('the push adds exactly the date line and the fixed line, and nothing else',
      plus == [f'{today} (entry area)', fixed] and not minus and git(SITE, 'show', '--name-only', '--format=', 'HEAD') == '.github/atlas/promote-request.txt', plus)
print('     added:', plus)
check('site commit author and committer are John Kennedy', git(SITE, 'log', '-1', '--format=%an|%cn') == 'John Kennedy|John Kennedy')
check('site commit message names no tool', not BANNED.search(git(SITE, 'log', '-1', '--format=%B')))
check('site commit pushed to the (local) origin', git(os.path.join(os.path.dirname(SITE), 'site-remote.git'), 'rev-parse', 'HEAD') == git(SITE, 'rev-parse', 'HEAD'))

print('--- run 2: the same entries again (results lost) are not written twice')
lost = {E[0]['id']: R.pop(E[0]['id'])}
p = run('entries', '--repo', REPO, '--tools', TOOLS, '--schema', SCHEMA, '--api', API, '--state', st)
check('no second commit', git(REPO, 'rev-parse', 'HEAD') == head1)
check('unchanged work lists are not sent again (hash)', STATE.get('worklist_puts') == 1, STATE.get('worklist_puts'))
check('unchanged records are not sent again: only the time is', STATE['record_puts'][_puts:] == [0], STATE['record_puts'][_puts:])

print('--- records step: after a merge, only the parts that changed are sent')
_puts = len(STATE['record_puts'])
m = subprocess.run([sys.executable, os.path.join(TOOLS, 'atlas', 'merge.py'), os.path.join(REPO, 'atlas')], capture_output=True, text=True)
p = run('records', '--repo', REPO, '--tools', TOOLS, '--schema', SCHEMA, '--api', API)
check('records step exits cleanly', m.returncode == 0 and p.returncode == 0, (m.stderr + p.stderr)[-400:])
_new = STATE['record_puts'][_puts:]
check('a handful of parts sent, not all', 0 < sum(_new) < 12, _new)
_f3, _m3 = STATE['records']['f:00']['FILM-0061'], STATE['records']['m:00']['DIR-0058']
check('the film row now carries the corrections', _f3['row'].get('medium') == 'Feature drama (test)' and _f3['row'].get('language_note') == 'Some Cree is spoken (test).' and _f3['row']['year'] == '2016', str(_f3['row'])[:300])
check('the credit row carries its note', any(c.get('film_notes') == 'A working note on the credit (test).' and 'writer and director' in c.get('credit_note', '') for c in _f3['credits']))
check('the filmmaker row carries countries, third source and note', _m3['row'].get('country_codes') == 'CAN; USA' and _m3['row'].get('source_3_url') == 'https://example.org/agj/third'
      and _m3['row'].get('maker_notes') == 'A working note (test).' and _m3['row'].get('country_basis') == 'Home community or residence', str(_m3['row'])[:500])
_w = next(rec for part in STATE['records'].values() for i, rec in part.items() if i == 'FILM-3867')
check('the second watch link is in the film row', _w['row'].get('watch_2_url') == 'https://example.org/watch/2' and _w['row'].get('watch_1_note') == 'Free to stream (test).', str(_w['row'])[-300:])
git(REPO, 'checkout', '-q', '--', 'atlas'); git(REPO, 'clean', '-qfd', 'atlas')

print('--- a Worker from before 21 Dec 2026 (it answers 401 to the records address): the run goes on without records')
STATE['old_worker'] = True; _puts = len(STATE['record_puts'])
p = run('records', '--repo', REPO, '--tools', TOOLS, '--schema', SCHEMA, '--api', API)
check('the records step exits cleanly and sends nothing', p.returncode == 0 and 'does not take records yet' in p.stdout and len(STATE['record_puts']) == _puts, p.stderr[-300:])
STATE['old_worker'] = False
check('reported as already applied', R.get(E[0]['id'], {}).get('message') == 'Already in the Queue.')

print('--- run 3: an editor\'s push is refused; a push waits while an entry is unsettled; a failed publish stops it')
STATE['entries'] = []
STATE['pushes'] = [{'id': 'P20261220020000-1a1b1c1d', 'kind': 'push', 'requested_by': {'name': 'Student Editor'}, 'role': 'editor',
                    'requested_at': '2026-12-20T02:00:00Z'}]
before = git(SITE, 'rev-parse', 'HEAD')
json.dump({'entries': [], 'pushes': STATE['pushes'], 'outcome': {}}, open(st, 'w'))
run('push', '--state', st, '--site', SITE, '--schema', SCHEMA, '--api', API, '--publish', 'none')
check("an editor's push is refused and nothing is written", R.get('P20261220020000-1a1b1c1d', {}).get('status') == 'refused' and git(SITE, 'rev-parse', 'HEAD') == before)
owner_push = {'id': 'P20261220030000-2a2b2c2d', 'kind': 'push', 'requested_by': {'name': 'Atlas Owner'}, 'role': 'owner', 'requested_at': '2026-12-20T03:00:00Z'}
json.dump({'entries': [E[0]], 'pushes': [owner_push], 'outcome': {E[0]['id']: 'waiting'}}, open(st, 'w'))
run('push', '--state', st, '--site', SITE, '--schema', SCHEMA, '--api', API, '--publish', 'none')
check('a push is held while an entry of the same pull is unsettled', owner_push['id'] not in R and git(SITE, 'rev-parse', 'HEAD') == before)
json.dump({'entries': [E[0]], 'pushes': [owner_push], 'outcome': {E[0]['id']: 'applied'}}, open(st, 'w'))
run('push', '--state', st, '--site', SITE, '--schema', SCHEMA, '--api', API, '--publish', 'failed')
check('a push is refused when the publish run failed', R.get(owner_push['id'], {}).get('status') == 'refused' and git(SITE, 'rev-parse', 'HEAD') == before)
check('OIDC token requested for every call', STATE['token_calls'] >= len(R))

srv.shutdown()
n = sum(ok for _, ok in results)
print(f'\n{n}/{len(results)} passed')
sys.exit(0 if n == len(results) else 1)
