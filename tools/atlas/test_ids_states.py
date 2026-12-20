"""Every id's recorded state in atlas/master/ids.csv (Task 2, item E).

Run: python3 -m unittest discover -s tools/atlas -p 'test_ids_states.py' -v
"""
import csv
import os
import tempfile
import unittest

import ids as IDS
import id_states
from schema import ID_STATES


def row(former, current, kind='filmmaker', state='', basis='', on='2026-12-13'):
    return {'former_id': former, 'current_id': current, 'kind': kind, 'assigned_on': on, 'state': state,
            'state_basis': basis}


def legacy(former, current, kind='filmmaker'):
    return {'former_id': former, 'current_id': current, 'kind': kind, 'assigned_on': '2026-12-13'}


def pub(mid, fid='', co=''):
    return {'filmmaker_id': mid, 'film_id': fid, 'co_directed_with': co}


def register():
    return IDS.Table([
        row('Q20261108-01', 'DIR-0001', state='former'),
        row('Q20261108-01-F1', 'FILM-0001', 'film', state='former'),
        row('DIR-0001', 'DIR-0001', state='active'),
        row('FILM-0001', 'FILM-0001', 'film', state='active'),
        row('DIR-0002', 'DIR-0002', state='removed', basis='removed from Published (Q000010)'),
        row('DIR-0003', 'DIR-0001', state='confirmed duplicate', basis='removed as "Duplicate of DIR-0001" (Q000011)'),
        row('QW-abc', 'QW-abc', state='unpublished collaborator', basis='named in co_directed_with of FILM-0001/DIR-0001'),
        row('DIR-0009', 'DIR-0009', state='unresolved', basis='lead closed without publication'),
    ])


class VocabularyTest(unittest.TestCase):
    def test_six_states(self):
        self.assertEqual(ID_STATES, ('active', 'former', 'removed', 'unpublished collaborator', 'unresolved',
                                     'confirmed duplicate'))
        self.assertEqual(IDS.STATES, ID_STATES)


class LegacyLayoutTest(unittest.TestCase):
    """A file without the state column (before item E) works as before."""
    def setUp(self):
        self.t = IDS.Table([legacy('Q1-01', 'DIR-0001'), legacy('NEW-x', 'DIR-0002')])

    def test_states_are_derived_and_not_checked(self):
        self.assertFalse(self.t.has_states)
        self.assertEqual(self.t.state_of('Q1-01'), 'former')
        errors, notes = [], []
        IDS.check_states([pub('DIR-0005')], self.t, errors, notes)
        self.assertEqual((errors, notes), ([], []))
        self.assertEqual(self.t.sync([pub('DIR-0005')]), {})

    def test_save_keeps_the_four_columns(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, 'ids.csv')
            self.t.save(p)
            with open(p, encoding='utf-8') as fh:
                self.assertEqual(fh.readline().strip(), 'former_id,current_id,kind,assigned_on')

    def test_load_detects_the_layout(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, 'master'))
            p = os.path.join(d, 'master', 'ids.csv')
            with open(p, 'w', encoding='utf-8', newline='') as fh:
                w = csv.DictWriter(fh, fieldnames=IDS.COLS)
                w.writeheader()
                w.writerow(legacy('Q1-01', 'DIR-0001'))
            self.assertFalse(IDS.load(d).has_states)
            register().save(p)
            t = IDS.load(d)
            self.assertTrue(t.has_states)
            self.assertEqual(t.state_of('QW-abc'), 'unpublished collaborator')


class RegisterTest(unittest.TestCase):
    def setUp(self):
        self.t = register()

    def test_only_alias_rows_resolve(self):
        self.assertEqual(self.t.resolve('Q20261108-01'), 'DIR-0001')
        self.assertEqual(self.t.resolve('DIR-0003'), 'DIR-0001')          # a confirmed duplicate resolves
        for i in ('DIR-0001', 'DIR-0002', 'QW-abc', 'DIR-0009'):
            self.assertFalse(self.t.is_former(i), i)
            self.assertEqual(self.t.resolve(i), i)
        self.assertEqual(self.t.mapping(), {'Q20261108-01': 'DIR-0001', 'Q20261108-01-F1': 'FILM-0001',
                                            'DIR-0003': 'DIR-0001'})
        self.assertEqual(len(self.t), 3)                                    # former ids only, as before
        self.assertEqual(self.t.resolve_list('QW-abc; Q20261108-01'), 'QW-abc; DIR-0001')

    def test_state_of(self):
        self.assertEqual(self.t.state_of('DIR-0002'), 'removed')
        self.assertEqual(self.t.state_of(' DIR-0003 '), 'confirmed duplicate')
        self.assertEqual(self.t.state_of('DIR-0099'), '')

    def test_numbers_are_never_reused(self):
        self.assertEqual(self.t.mint('filmmaker'), 'DIR-0010')              # past the unresolved DIR-0009
        self.assertEqual(self.t.mint('film'), 'FILM-0002')

    def test_record_numbers_an_unpublished_collaborator(self):
        self.t.record('QW-abc', 'DIR-0010', 'filmmaker', on='2026-12-20')
        r = self.t.reg['QW-abc']
        self.assertEqual((r['current_id'], r['state']), ('DIR-0010', 'former'))
        self.assertIn('earlier unpublished collaborator', r['state_basis'])
        self.assertEqual(self.t.resolve('QW-abc'), 'DIR-0010')
        self.assertEqual(sum(1 for x in self.t.rows if x['former_id'] == 'QW-abc'), 1)

    def test_record_never_renumbers_a_dir_or_film_id(self):
        with self.assertRaises(ValueError):
            self.t.record('DIR-0001', 'DIR-0010', 'filmmaker')
        with self.assertRaises(ValueError):
            self.t.record('DIR-0002', 'DIR-0010', 'filmmaker')            # removed ids are not reused either
        with self.assertRaises(ValueError):
            self.t.record('Q20261108-01', 'DIR-0010', 'filmmaker')        # already resolves elsewhere

    def test_save_and_load_round_trip(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, 'master'))
            p = os.path.join(d, 'master', 'ids.csv')
            self.t.save(p)
            with open(p, encoding='utf-8') as fh:
                self.assertEqual(fh.readline().strip(), 'former_id,current_id,kind,assigned_on,state,state_basis')
            t2 = IDS.load(d)
            self.assertEqual([dict(r) for r in t2.rows], [dict(r) for r in self.t.rows])

    def test_ids_data_js_holds_only_aliases(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, 'master'))
            self.t.save(os.path.join(d, 'master', 'ids.csv'))
            out = os.path.join(d, 'ids-data.js')
            self.assertEqual(IDS.write_js(d, out), 3)
            self.assertEqual(IDS.read_js(out), self.t.mapping())


class SyncTest(unittest.TestCase):
    """The merge keeps the states in step with Published."""
    def test_new_removed_named_and_restored(self):
        t = register()
        rows = [pub('DIR-0002', 'FILM-0005', co='DIR-0001'),   # DIR-0002 published again; FILM-0005 is new
                pub('DIR-0011')]                               # a new filmmaker with no film yet
        changed = t.sync(rows, on='2026-12-20')                # DIR-0001 and FILM-0001 have left Published
        self.assertEqual(changed['DIR-0002'], ('removed', 'active'))
        self.assertEqual(changed['FILM-0005'], ('', 'active'))
        self.assertEqual(changed['DIR-0011'], ('', 'active'))
        self.assertEqual(changed['DIR-0001'], ('active', 'unpublished collaborator'))   # still named as co-director
        self.assertEqual(changed['FILM-0001'], ('active', 'removed'))
        self.assertEqual(t.state_of('DIR-0003'), 'confirmed duplicate')              # alias rows are left alone
        self.assertEqual(t.state_of('QW-abc'), 'unpublished collaborator')
        errors, notes = [], []
        IDS.check_states(rows, t, errors, notes)
        self.assertEqual(errors, [])
        self.assertTrue(notes[0].startswith('Ids: '))

    def test_sync_is_idempotent(self):
        t = register()
        rows = [pub('DIR-0001', 'FILM-0001')]
        self.assertEqual(t.sync(rows), {})
        n = len(t.rows)
        t.sync(rows)
        self.assertEqual(len(t.rows), n)


class CheckStatesTest(unittest.TestCase):
    def errors(self, t, rows):
        e, n = [], []
        IDS.check_states(rows, t, e, n)
        return e

    def test_register_passes(self):
        self.assertEqual(self.errors(register(), [pub('DIR-0001', 'FILM-0001')]), [])

    def test_published_id_without_an_active_row(self):
        e = self.errors(register(), [pub('DIR-0001', 'FILM-0001'), pub('DIR-0002'), pub('DIR-0012')])
        self.assertTrue(any('DIR-0002 is recorded as "removed"' in x for x in e), e)
        self.assertTrue(any('DIR-0012 is not recorded' in x for x in e), e)

    def test_active_id_not_published(self):
        e = self.errors(register(), [pub('DIR-0001')])
        self.assertTrue(any('FILM-0001 is recorded as "active" but is not in Published' in x for x in e), e)

    def test_bad_rows(self):
        t = IDS.Table([
            row('DIR-0001', 'DIR-0001', state='active'),
            row('DIR-0001', 'DIR-0001', state='active'),                   # a second row for one id
            row('X-1', 'X-1', state='gone'),                               # not a state
            row('X-2', 'DIR-0001', state='removed'),                       # alias with a non-alias state
            row('X-3', 'X-3', state='former'),                             # former without its new id
            row('X-4', 'DIR-0077', state='former'),                        # target with no row of its own
            row('X-5', 'X-5', 'person', state='unresolved'),               # unknown kind
        ])
        e = self.errors(t, [pub('DIR-0001')])
        for want in ('a second row', '"gone" is not one of', 'X-2', 'X-3', 'DIR-0077 has no row', 'kind "person"'):
            self.assertTrue(any(want in x for x in e), (want, e))


class DeriveTest(unittest.TestCase):
    """The merge's first run on a 4-column ids.csv derives every state from the atlas (id_states.py)."""
    def q(self, qid, action, status, mid='', fid='', target='', name='', note=''):
        return {'qid': qid, 'queue_action': action, 'queue_status': status, 'filmmaker_id': mid, 'film_id': fid,
                'queue_target': target, 'name': name, 'title': '', 'review_note': note}

    def test_states_from_evidence(self):
        t = IDS.Table([legacy('Q1-01', 'DIR-0001'), legacy('Q1-01-F1', 'FILM-0001', 'film'),
                       legacy('NEW-gone', 'DIR-0004')], None, False)
        published = [pub('DIR-0001', 'FILM-0001', co='QW-abc; Ann Smith'), pub('DIR-0006', 'FILM-0007')]
        queue = [
            self.q('Q000001', 'remove', 'merged', 'DIR-0004', target='DIR-0004', name='Gone Person'),
            self.q('Q000002', 'remove', 'merged', 'DIR-0003', target='DIR-0003', note='Duplicate of DIR-0001 (same person).'),
            self.q('Q000003', 'lead', 'rejected', 'DIR-0005', name='Never Published'),
            self.q('Q000004', 'add filmmaker', 'merged', 'QW-abc', name='Co Director'),
            self.q('Q000005', 'remove', 'removed', 'QW-abc', target='QW-abc', name='Co Director'),
            self.q('Q000006', 'add filmmaker', 'merged', 'LEAD-9', 'FILM-0007', name='Re Added'),
            self.q('Q000007', 'remove', 'merged', 'LEAD-9', target='LEAD-9', name='Re Added'),
            self.q('Q000008', 'add filmmaker', 'merged', 'DIR-0006', 'FILM-0007', name='Re  added'),
            self.q('Q000009', 'correct', 'merged', 'DIR-0001', target='FILM-0001', note='replaces LEAD-9 with DIR-0006'),
            self.q('Q000010', 'remove', 'merged', 'NEW-other', target='NEW-other', name='History only'),
            self.q('Q000011', 'remove', 'removed', 'NEW-traced', target='NEW-traced', name='Traced Person'),
        ]
        added = id_states.derive(t, published, queue, '2026-12-20', traced={'NEW-traced': ('filmmaker', 'Task 1')})
        self.assertTrue(t.has_states)
        want = {'Q1-01': 'former', 'DIR-0001': 'active', 'FILM-0001': 'active', 'DIR-0006': 'active',
                'FILM-0007': 'active', 'DIR-0004': 'removed', 'DIR-0003': 'confirmed duplicate',
                'DIR-0005': 'unresolved', 'QW-abc': 'unpublished collaborator', 'LEAD-9': 'former'}
        self.assertEqual({i: t.state_of(i) for i in want}, want)
        self.assertEqual(t.resolve('DIR-0003'), 'DIR-0001')
        self.assertEqual(t.resolve('LEAD-9'), 'DIR-0006')
        self.assertIn('Q000008', t.reg['LEAD-9']['state_basis'])
        self.assertIn('Q000009', t.reg['LEAD-9']['state_basis'])
        self.assertEqual(t.state_of('NEW-other'), '')            # a History-only temporary id is not registered
        self.assertEqual(t.state_of('Ann Smith'), '')            # a plain name is not an id
        self.assertEqual(t.state_of('NEW-traced'), 'removed')    # a traced code stays registered, from History
        self.assertIn('Q000011', t.reg['NEW-traced']['state_basis'])
        self.assertIn('traced by Task 1', t.reg['NEW-traced']['state_basis'])
        self.assertEqual(t.reg['Q1-01']['current_id'], 'DIR-0001')  # existing rows unchanged
        self.assertEqual(sum(added.values()), len(t.reg) - 3)
        e, n = [], []
        IDS.check_states(published, t, e, n)
        self.assertEqual(e, [])
        self.assertEqual(t.sync(published), {})                  # nothing left for the merge's sync to do

    def test_the_traced_list_is_read(self):
        traced = id_states.traced_codes()
        self.assertEqual(len(traced), 75)
        for i in ('NEW-89862e9a3bdc', 'NEW-c8924ed69b8e', 'SA50-20261014-1a7e9023b596', 'SA50-20261014-5f1ed8bb999a',
                  'LEAD-20261008-002'):
            self.assertIn(i, traced)

if __name__ == '__main__':
    unittest.main()
