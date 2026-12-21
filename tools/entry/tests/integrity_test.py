"""Exercise the real Queue check and merge in a temporary repository with no network access."""
import csv
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

T = Path(__file__).resolve().parents[2]
F = T.parent / 'beta/entry/schema.json'
sys.path[:0] = [str(T / 'entry'), str(T / 'atlas')]
import entry_apply as E
import ids
import lands as L
import schema as S


def write(path, cols, rows):
    with path.open('w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)


def base(tmp):
    a = Path(tmp) / 'atlas'
    m = a / 'master'
    q = a / 'queue'
    for f in (m / 'lists', q, a / 'history'):
        f.mkdir(parents=True)
    write(m / 'filmmakers.csv', S.MAKER_COLS, [dict(filmmaker_id='DIR-0001', name='Sample A', entity='Person', status='Map Ready'), dict(filmmaker_id='DIR-0002', name='Sample B', entity='Person', status='Map Ready')])
    write(m / 'films.csv', S.FILMS_TABLE_COLS, [dict(film_id='FILM-0001', title='Sample film', year=2021, languages='English')])
    write(m / 'credits.csv', S.CREDIT_FILE_COLS, [dict(row=i, filmmaker_id=f'DIR-000{i}', film_id='FILM-0001', credit='Co-director') for i in [1, 2]])
    write(m / 'credit-facts.csv', S.CREDIT_FACT_COLS, [dict(row=1, filmmaker_id='DIR-0001', film_id='FILM-0001', field='languages', value='')])
    write(m / 'ids.csv', ids.COLS + ids.STATE_COLS, [dict(former_id=i, current_id=i, kind='film' if i.startswith('F') else 'filmmaker', state='active', assigned_on='2026-12-21') for i in ['DIR-0001', 'DIR-0002', 'FILM-0001']])
    write(m / 'lands.csv', L.COLS, [])
    write(q / 'lands-proposals.csv', L.PCOLS, [])
    for n in ['leads', 'proposals']:
        write(q / (n + '.csv'), S.QCOLS, [])
    for _, fn, c, where in S.LISTS_SHEET:
        if (m / 'lists' / fn).exists():
            continue
        cols = list(dict.fromkeys([x[2] for x in S.LISTS_SHEET if x[1] == fn] + (['kind'] if where else [])))
        vals = {'languages.csv': ['English'], 'entities.csv': ['Person'], 'credit-roles.csv': ['Co-director', 'Director'], 'statuses.csv': ['Map Ready']}.get(fn, [])
        write(m / 'lists' / fn, cols, [{c: v, **({'kind': 'published'} if where else {})} for v in vals])
    return a


class EntryIntegrity(unittest.TestCase):
    def test_batch_and_retry(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, GITHUB_OUTPUT=''):
            a = base(tmp)
            atlas = E.Atlas(tmp, T)
            schema = E.load_schema(F, atlas)
            self.assertFalse(E.build_worklists(atlas, schema)['lists']['film_no_language'])
            record = E.build_records(atlas, schema)['shards']['f:00']['FILM-0001']
            self.assertEqual(record['row']['languages'], 'English')
            source = 'https://example.org/program'
            submissions, expected = [], {}

            def add(result, action, target, role='editor', **fields):
                sid = f'S20261221120000-{len(submissions):08x}'
                submissions.append(dict(id=sid, role=role, entered_by={'name': 'Test'},
                                        target=target, kind=action, fields=fields))
                expected[sid] = result

            for status in ('applied', 'refused'):
                add(status, 'add_film', 'DIR-0001', title='Example', credit='Director', film_source=source)
            for year, status in [('2022', 'applied'), ('2023', 'refused')]:
                add(status, 'correct_film', 'FILM-0001', year=year, evidence_url=source)
            add('refused', 'correct_credit', 'FILM-0001', credit_of='DIR-0001', credit='[clear]', evidence_url=source)
            add('held', 'correct_credit', 'FILM-0001', credit_of='DIR-0001', credit='Director', evidence_url=source)
            add('held', 'correct_filmmaker', 'DIR-0001', community='Example', evidence_url=source)
            add('held', 'correct_filmmaker', 'DIR-0001', source_3_quote='descent', evidence_url=source)
            add('held', 'correct_film', 'FILM-0001', request_review='yes', year='2024', evidence_url=source)
            for lat, result in [('invalid', 'refused'), ('08.5', 'applied')]:
                add(result, 'add_land', '', role='owner', land_id='LAND-ICA-EXAMPLE', name='Example',
                    kind='People', lat=lat, lon='12', location_source=source)

            add('held', 'correct_filmmaker', 'DIR-0002', evidence_url=source)
            submissions[-1]['note'] = 'Private question for review'

            def local(url, method, path, body=None):
                return {'entries': submissions} if path == '/pending' else {}

            cfg = SimpleNamespace(api='offline', repo=tmp, tools=T, schema=F, state=Path(tmp) / 'state')
            with patch.object(E, 'api', local), patch.object(E, 'commit_as_john', return_value='local') as commit, \
                    patch.object(E, 'report') as report:
                for attempt in range(2):
                    report.reset_mock()
                    E.step_entries(cfg)
                    actual = {c.args[1]: c.args[2] for c in report.call_args_list}
                    self.assertEqual(actual, expected, [c.args[2:4] for c in report.call_args_list])
                commit.assert_called_once()

            subprocess.run([sys.executable, str(T / 'atlas/merge.py'), str(a)], check=True)
            published = list(S.master_film_rows(a))
            self.assertEqual(sum(r['title'] == 'Example' for r in published), 1)
            original = [r for r in published if r['film_id'] == 'FILM-0001']
            self.assertEqual([(r['credit'], r['year']) for r in original], [('Co-director', '2022')] * 2)
            (a / 'territories-data.js').write_text('window.ATLAS_TERRITORIES={"features":[]};')
            L.apply_territories(a, L.read(a), {})

            films = next((a / 'master').glob('films*.csv'))
            films.write_text(films.read_text().replace('Sample film', 'Unexpected change'))
            self.assertFalse(E.Atlas(tmp, T).trial_merge()[0])


if __name__ == '__main__':
    unittest.main()
