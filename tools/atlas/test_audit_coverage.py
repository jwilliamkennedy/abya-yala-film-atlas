"""Tests for the audit coverage report (audit_coverage.py) and the audit/ and archive/ layout rule (structure.py).

Run: python3 -m unittest discover -s tools/atlas -p 'test_audit_coverage.py' -v
With ATLAS_RESEARCH=<research repository root>, also checks the 12 Dec 2026 naming audit against its own script.
"""
import contextlib
import csv
import io
import os
import re
import tempfile
import unittest
import unicodedata

import audit_coverage as ac
import structure


def write_csv(path, cols, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=cols, lineterminator='\n')
        w.writeheader()
        w.writerows(rows)


SRC = '[{"name":"X","url":"https://example.org/","publisher":"X","date":"undated","accessed_on":"2026-12-12","quote":"X"}]'
ROSTER = [
    {'record_id': 'LAND-1', 'owner': 'N01', 'record_type': 'people', 'label_as_shown': 'Diné', 'region': 'North'},
    {'record_id': 'LAND-2', 'owner': 'N01', 'record_type': 'people', 'label_as_shown': 'Stó:lō', 'region': 'North'},
    {'record_id': 'LAND-3', 'owner': 'N02', 'record_type': 'community', 'label_as_shown': 'Wemotaci', 'region': 'South'},
    {'record_id': 'LAND-4', 'owner': 'N02', 'record_type': 'people', 'label_as_shown': 'Maya', 'region': 'South'},
]


def row(rid, result, on='2026-12-12', sources=SRC, cols=ac.LEDGER, **kw):
    ref = next(r for r in ROSTER if r['record_id'] == rid)
    out = {c: '' for c in cols}
    out.update({k: ref[k] for k in ('record_id', 'record_type', 'label_as_shown', 'region')})
    out.update(examined_on=on, result=result, sources=sources)
    out.update(kw)
    return out


class Coverage(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.d = self.tmp.name
        write_csv(os.path.join(self.d, 'roster.csv'), list(ROSTER[0]), ROSTER)

    def tearDown(self):
        self.tmp.cleanup()

    def ledger(self, name, rows, cols=ac.LEDGER):
        write_csv(os.path.join(self.d, name), cols, rows)

    def test_counts_and_remaining(self):
        self.ledger('ledger/N01.csv', [row('LAND-1', 'verified'), row('LAND-2', 'correction proposed')])
        self.ledger('ledger/N02.csv', [row('LAND-3', 'unresolved', sources='')])
        text, errors, status = ac.report(self.d)
        self.assertEqual(errors, [])
        self.assertIn('| N01 | North | 2 | 2 | 1 | 1 | 0 | 0 | 100.0% |', text)
        self.assertIn('| N02 | South | 2 | 1 | 0 | 0 | 1 | 1 | 50.0% |', text)
        self.assertIn('| **TOTAL** | All records in the roster | 4 | 3 | 1 | 1 | 1 | 1 | 75.0% |', text)
        self.assertEqual({s['record_id']: s['latest_result'] for s in status},
                         {'LAND-1': 'verified', 'LAND-2': 'correction proposed', 'LAND-3': 'unresolved',
                          'LAND-4': 'not examined'})

    def test_missing_ledger_is_listed_not_counted(self):
        self.ledger('ledger/N01.csv', [row('LAND-1', 'verified')])
        text, errors, _ = ac.report(self.d)
        self.assertEqual(errors, [])
        self.assertIn('Missing ledger files: N02.', text)

    def test_errors(self):
        self.ledger('ledger/N01.csv', [row('LAND-1', 'verified'), row('LAND-1', 'verified'),       # duplicate
                                       row('LAND-2', 'ok'),                                        # bad result
                                       row('LAND-3', 'verified')])                                # wrong owner
        self.ledger('ledger/N02.csv', [row('LAND-4', 'verified', sources=''),                      # no sources
                                       row('LAND-3', 'verified', on='12/12/2026')])                # bad date
        _, errors, status = ac.report(self.d)
        joined = '\n'.join(errors)
        for words in ('LAND-1 has more than one row', "result 'ok'", 'LAND-3 belongs to N02',
                      'verified with no sources', "examined_on '12/12/2026'"):
            self.assertIn(words, joined)
        self.assertEqual(ac.main([self.d]), 1)

    def test_not_in_roster_and_bad_header(self):
        bad = row('LAND-1', 'verified')
        bad['record_id'] = 'LAND-9'
        self.ledger('ledger/N01.csv', [bad])
        self.ledger('ledger/N02.csv', [{'record_id': 'LAND-3'}], cols=['record_id'])
        _, errors, _ = ac.report(self.d)
        self.assertTrue(any('LAND-9 is not in the roster' in e for e in errors))
        self.assertTrue(any('N02.csv: header is not the ledger format' in e for e in errors))

    def test_short_header_only_in_a_recheck(self):
        short = ac.LEDGER_SHORT
        self.ledger('ledger/N01.csv', [row('LAND-1', 'verified', cols=short)], cols=short)
        _, errors, _ = ac.report(self.d)
        self.assertTrue(any('N01.csv: header is not the ledger format' in e for e in errors))

    def test_label_must_match_roster_in_the_pass(self):
        self.ledger('ledger/N01.csv', [row('LAND-1', 'verified', label_as_shown='Navajo')])
        _, errors, _ = ac.report(self.d)
        self.assertTrue(any('label_as_shown' in e for e in errors))

    def test_recheck_section_latest_status(self):
        self.ledger('ledger/N01.csv', [row('LAND-1', 'unresolved'), row('LAND-2', 'correction proposed')])
        self.ledger('ledger/N02.csv', [row('LAND-3', 'unresolved', sources='')])
        short = ac.LEDGER_SHORT
        nfd = unicodedata.normalize('NFD', 'Stó:lō') + '\xa0'
        self.ledger('ledger-2026-12-14/a1.csv', [row('LAND-1', 'verified', on='2026-12-14', cols=short),
                                                 row('LAND-2', 'correction proposed', on='2026-12-14', cols=short,
                                                     label_as_shown=nfd)], cols=short)
        self.ledger('ledger-2026-12-14/a2.csv', [row('LAND-4', 'unresolved', on='2026-12-14', sources='', cols=short,
                                                     record_type='land')], cols=short)
        text, errors, status = ac.report(self.d)
        self.assertEqual(errors, [])
        self.assertIn('3 records re-examined, from 2 ledgers: a1 2, a2 1.', text)
        self.assertIn('| unresolved | 1 | 0 | 0 |', text)                # LAND-1: unresolved -> verified
        self.assertIn('| not examined | 0 | 0 | 1 |', text)              # LAND-4
        self.assertIn('Not in this re-check: 1 records (earlier status: unresolved 1).', text)
        self.assertIn("LAND-4 record_type 'people' in the roster, 'land' here", text)
        self.assertNotIn('LAND-2 label_as_shown', text)                  # Unicode form and a trailing space only
        # the pass's own count is unchanged by the re-check
        self.assertIn('| **TOTAL** | All records in the roster | 4 | 3 | 0 | 1 | 2 | 1 | 75.0% |', text)
        latest = {s['record_id']: (s['pass_result'], s['latest_result'], s['latest_ledger']) for s in status}
        self.assertEqual(latest['LAND-1'], ('unresolved', 'verified', 'ledger-2026-12-14/a1.csv'))
        self.assertEqual(latest['LAND-3'], ('unresolved', 'unresolved', 'ledger/N02.csv'))
        self.assertEqual(latest['LAND-4'], ('not examined', 'unresolved', 'ledger-2026-12-14/a2.csv'))
        self.assertIn('| **TOTAL** | 4 | 4 | 1 | 1 | 2 | 0 | 100.0% |', text)

    def test_duplicate_across_recheck_files_is_an_error(self):
        short = ac.LEDGER_SHORT
        self.ledger('ledger-2026-12-14/a1.csv', [row('LAND-1', 'verified', cols=short)], cols=short)
        self.ledger('ledger-2026-12-14/a2.csv', [row('LAND-1', 'unresolved', cols=short)], cols=short)
        _, errors, _ = ac.report(self.d)
        self.assertTrue(any('LAND-1 has more than one row' in e for e in errors))

    def test_write_is_repeatable(self):
        self.ledger('ledger/N01.csv', [row('LAND-1', 'verified')])
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(ac.main([self.d, '--write']), 0)
            with open(os.path.join(self.d, 'coverage.md'), encoding='utf-8') as f:
                first = f.read()
            ac.main([self.d, '--write'])
        with open(os.path.join(self.d, 'coverage.md'), encoding='utf-8') as f:
            self.assertEqual(first, f.read())
        with open(os.path.join(self.d, 'status.csv'), encoding='utf-8') as f:
            self.assertEqual(len(list(csv.DictReader(f))), 4)


@unittest.skipUnless(os.environ.get('ATLAS_RESEARCH'), 'set ATLAS_RESEARCH to the research repository root')
class NamingAudit(unittest.TestCase):
    """The 12 Dec 2026 naming audit: the pass's counts equal those of its own script (archive/.../coverage.py)."""
    def test_same_counts_as_the_pass_script(self):
        import importlib.util
        import sys
        sys.dont_write_bytecode = True          # nothing is written into archive/
        folder = os.path.join(os.environ['ATLAS_RESEARCH'], 'archive', 'nomenclature-audit-2026-12-12')
        spec = importlib.util.spec_from_file_location('old_coverage', os.path.join(folder, 'coverage.py'))
        old = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(old)
        old_text, old_errors = old.report()
        text, errors, _ = ac.report(folder)
        self.assertEqual((old_errors, errors), ([], []))
        pick = lambda t: re.findall(r'^\| (N\d\d|\*\*TOTAL\*\*) \|.*?\| ([\d |.%]+)\|$', t, re.M)
        ours = pick(text.split('## Re-check')[0])
        self.assertEqual(len(ours), 21)
        self.assertEqual(pick(old_text), ours)


class Layout(unittest.TestCase):
    def run_structure(self, root):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            with self.assertRaises(SystemExit) as e:
                structure.main(root)
        return e.exception.code, out.getvalue()

    def make_root(self):
        tmp = tempfile.TemporaryDirectory()
        for d in ('atlas/legacy', 'atlas/history', '.github/workflows', '.github/atlas'):
            os.makedirs(os.path.join(tmp.name, d))
        return tmp

    def test_audit_and_archive_allowed(self):
        with self.make_root() as root:
            self.assertEqual(self.run_structure(root)[0], 0)                       # neither folder present
            os.makedirs(os.path.join(root, 'audit', 'identity-2026-12-20', 'ledger'))
            open(os.path.join(root, 'audit', 'README.md'), 'w').close()
            os.makedirs(os.path.join(root, 'archive', 'id-csv-20261213', '01'))
            open(os.path.join(root, 'archive', 'id-csv-20261213', 'index.csv'), 'w').close()
            open(os.path.join(root, 'archive', 'loose-notes.txt'), 'w').close()
            code, out = self.run_structure(root)
            self.assertEqual((code, out.strip()), (0, 'structure: 0 errors'))

    def test_loose_file_in_audit_is_an_error(self):
        with self.make_root() as root:
            os.makedirs(os.path.join(root, 'audit'))
            open(os.path.join(root, 'audit', 'ledger.csv'), 'w').close()
            code, out = self.run_structure(root)
            self.assertEqual(code, 1)
            self.assertIn('audit/ledger.csv is not a pass folder', out)

    def test_other_top_level_folder_still_refused(self):
        with self.make_root() as root:
            os.makedirs(os.path.join(root, 'audits'))
            code, out = self.run_structure(root)
            self.assertEqual(code, 1)
            self.assertIn('./audits is outside the agreed layout', out)


if __name__ == '__main__':
    unittest.main()
