"""The land history: closed lands proposals leave the Queue file for append-only volumes in atlas/history/.

Run: python3 -m unittest discover -s tools/atlas -p 'test_lands_history.py' -v
"""
import collections, csv, hashlib, os, shutil, tempfile, unittest
import lands as LANDS
import structure


def row(i, status, **cells):
    r = {c: '' for c in LANDS.PCOLS}
    r.update(land_action='correct land', land_status=status, proposed_by='Agent', proposed_on='2026-12-15',
             evidence_url='https://example.org/', review_note=f'row {i}', land_id='LAND-1', **cells)
    return r


def land(i, name):
    r = {c: '' for c in LANDS.COLS}
    r.update(land_id=f'LAND-{i}', name=name, kind='People', shown='yes')
    return r


def write(p, cols, rows):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=cols, lineterminator='\n')
        w.writeheader(); w.writerows(rows)


def bag(rows):
    return collections.Counter(tuple(r[c] for c in LANDS.PCOLS) for r in rows)


def sha(p):
    with open(p, "rb") as fh:
        return hashlib.sha256(fh.read()).hexdigest()


class LandHistory(unittest.TestCase):
    def setUp(self):
        self.atlas = tempfile.mkdtemp()
        write(LANDS.path(self.atlas), LANDS.COLS, [land(1, 'Old name'), land(2, 'Other')])
        self.rows = ([row(i, 'merged', name=f'n{i}') for i in range(40)] + [row(100, 'new', aliases='A')]
                     + [row(101, 'needs more')] + [row(102, 'rejected')] + [row(103, 'accepted', aliases='B; C')])
        write(LANDS.proposals_path(self.atlas), LANDS.PCOLS, self.rows)

    def tearDown(self):
        shutil.rmtree(self.atlas)

    def everything(self):
        return LANDS._read(LANDS.proposals_path(self.atlas), LANDS.PCOLS) + LANDS.read_history(self.atlas)

    def test_round_trip_keeps_every_row(self):
        before = bag(self.rows)
        moved = LANDS.archive_closed(self.atlas)
        self.assertEqual(moved, 41)
        self.assertEqual(bag(self.everything()), before)
        open_rows = LANDS._read(LANDS.proposals_path(self.atlas), LANDS.PCOLS)
        self.assertEqual({r['land_status'] for r in open_rows}, {'new', 'needs more', 'accepted'})
        self.assertTrue(all(r['land_status'] in LANDS.CLOSED for r in LANDS.read_history(self.atlas)))

    def test_second_run_moves_nothing_and_changes_no_file(self):
        LANDS.archive_closed(self.atlas)
        files = [LANDS.proposals_path(self.atlas)] + LANDS.history_paths(self.atlas)
        hashes = [sha(p) for p in files]
        self.assertEqual(LANDS.archive_closed(self.atlas), 0)
        self.assertEqual([sha(p) for p in files], hashes)

    def test_volumes_split_and_closed_volumes_are_not_rewritten(self):
        LANDS.archive_closed(self.atlas, limit=600)
        vols = LANDS.history_paths(self.atlas)
        self.assertGreater(len(vols), 1)
        first = sha(vols[0])
        with open(LANDS.proposals_path(self.atlas), 'a', encoding='utf-8', newline='') as fh:
            csv.DictWriter(fh, fieldnames=LANDS.PCOLS, lineterminator='\n').writerow(row(200, 'rejected'))
        LANDS.archive_closed(self.atlas, limit=600)
        self.assertEqual(sha(vols[0]), first)
        self.assertEqual(bag(self.everything()), bag(self.rows + [row(200, 'rejected')]))

    def test_merge_applies_then_archives(self):
        n = LANDS.merge(self.atlas, '2026-12-15')
        self.assertEqual(n, 1)
        self.assertEqual(LANDS.read(self.atlas)['LAND-1']['aliases'], 'B; C')
        open_rows = LANDS._read(LANDS.proposals_path(self.atlas), LANDS.PCOLS)
        self.assertEqual(sorted(r['land_status'] for r in open_rows), ['needs more', 'new'])
        self.assertEqual(len(self.everything()), len(self.rows))

    def test_check_reads_both_layouts_alike(self):
        before = LANDS.check(self.atlas)
        LANDS.archive_closed(self.atlas)
        self.assertEqual(LANDS.check(self.atlas), before)

    def test_history_volumes_are_not_read_as_queue_history(self):
        import schema
        self.assertIsNone(schema.HISTORY_FILE.match('lands-history-01.csv'))
        self.assertTrue(structure.PATTERNS['atlas/history'].match('lands-history-01.csv'))
        self.assertFalse(structure.PATTERNS['atlas/history'].match('lands-history-1.csv'))


if __name__ == '__main__':
    unittest.main()
