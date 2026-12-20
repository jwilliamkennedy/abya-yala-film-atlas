"""Regression: keep every sparse archived correction without an unsplittable file."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import atlasio


class ArchiveSplitTests(unittest.TestCase):
    def test_named_and_sparse_partition(self):
        self.assertEqual(atlasio.history_key({'name': 'Álvarez', 'qid': 'Q000101'}), 'al')
        rows = [{'name': '', 'qid': f'Q{i:06d}', 'evidence_url': 'x' * 200}
                for i in range(1, 1001)]
        self.assertGreater(len({atlasio.history_key(row) for row in rows}), 500)
        with tempfile.TemporaryDirectory() as folder, patch.object(atlasio, 'LIMIT', 10000):
            files = atlasio.write_split(folder, 'history-merged',
                                        ['qid', 'name', 'evidence_url'], rows,
                                        atlasio.history_key)
            restored = [row for file in files for row in atlasio.read(Path(folder) / file)]
            self.assertEqual(sorted(restored, key=lambda r: r['qid']), rows)
            self.assertTrue(all((Path(folder) / file).stat().st_size <= 10000 for file in files))


class HistoryLayoutTests(unittest.TestCase):
    """The Queue's history is in atlas/history/ (atlas/queue/ until 14 Dec 2026). Rows and qids are what they were."""
    HIST = 'qid,queue_action,queue_status,name\nQ000001,lead,merged,Ana\nQ000003,correct,rejected,Bea\n'
    OPEN = 'qid,queue_action,queue_status,name\nQ000003,correct,new,Cora\n,lead,new,Dina\n'

    def atlas(self, folder, history_in):
        import os
        from schema import MAKER_COLS, FILM_COLS
        for d in ('master', 'queue', history_in):
            os.makedirs(os.path.join(folder, d), exist_ok=True)
        files = {'master/filmmakers.csv': ','.join(MAKER_COLS) + '\n' + 'DIR-0001,Eva' + ',' * (len(MAKER_COLS) - 2) + '\n',
                 'master/films.csv': ','.join(['row', 'filmmaker_id'] + FILM_COLS) + '\n1,DIR-0001,FILM-0001'
                                     + ',' * (len(FILM_COLS) - 1) + '\n',
                 'master/lists.csv': 'statuses\nMap Ready\n',
                 f'{history_in}/history-merged.csv': self.HIST, 'queue/proposals.csv': self.OPEN}
        for name, body in files.items():
            Path(folder, name).write_text(body, encoding='utf-8')

    def qids(self, folder):
        return {r['name']: r['qid'] for r in atlasio.sheet_dicts(atlasio.load(folder)['Queue'], atlasio.text)}

    def test_qids_as_when_history_was_in_the_queue(self):
        import auto_accept
        with tempfile.TemporaryDirectory() as folder:
            self.atlas(folder, 'history')
            # history is read first, as it was in atlas/queue/: the repeated Q000003 is renumbered on the open row
            self.assertEqual(self.qids(folder), {'Ana': 'Q000001', 'Bea': 'Q000003', 'Cora': 'Q000004', 'Dina': 'Q000005'})
            self.assertEqual(sorted(auto_accept.pending_ids(folder).values()), ['Q000005'])

    def test_save_writes_history_to_atlas_history(self):
        import os
        with tempfile.TemporaryDirectory() as folder:
            self.atlas(folder, 'history')
            before = self.qids(folder)
            atlasio.save(atlasio.load(folder), folder)
            self.assertEqual(sorted(os.listdir(Path(folder, 'queue'))), ['leads.csv', 'proposals.csv'])
            self.assertEqual(sorted(os.listdir(Path(folder, 'history'))), ['history-merged.csv', 'history-rejected.csv'])
            self.assertEqual(self.qids(folder), before)

    def test_history_left_in_the_queue_stops(self):
        import auto_accept
        with tempfile.TemporaryDirectory() as folder:
            self.atlas(folder, 'queue')
            with self.assertRaises(SystemExit):
                atlasio.load(folder)
            with self.assertRaises(SystemExit):
                auto_accept.pending_ids(folder)

    def test_missing_history_stops_the_load(self):
        import os
        with tempfile.TemporaryDirectory() as folder:
            self.atlas(folder, 'history')
            os.remove(Path(folder, 'history', 'history-merged.csv')); os.rmdir(Path(folder, 'history'))
            with self.assertRaises(SystemExit):
                atlasio.load(folder)

if __name__ == '__main__':
    unittest.main()
