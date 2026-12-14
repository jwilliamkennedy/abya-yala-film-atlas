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
    """History moves from atlas/queue/ to atlas/history/ (Dec 2026): both layouts give the same rows and qids."""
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

    def queue(self, folder):
        wb = atlasio.load(folder)
        return [r for r in wb['Queue'].iter_rows(min_row=3, values_only=True)]

    def test_same_rows_and_qids_in_both_layouts(self):
        import auto_accept
        with tempfile.TemporaryDirectory() as old, tempfile.TemporaryDirectory() as new:
            self.atlas(old, 'queue')
            self.atlas(new, 'history')
            self.assertEqual(self.queue(old), self.queue(new))
            # the repeated Q000003 is renumbered on the open row (history is read first), the blank one after it
            qids = {r['name']: r['qid'] for r in atlasio.sheet_dicts(atlasio.load(new)['Queue'], atlasio.text)}
            self.assertEqual(qids, {'Ana': 'Q000001', 'Bea': 'Q000003', 'Cora': 'Q000004', 'Dina': 'Q000005'})
            self.assertEqual(auto_accept.pending_ids(old), auto_accept.pending_ids(new))

    def test_save_writes_history_where_it_is_kept(self):
        import os
        with tempfile.TemporaryDirectory() as old, tempfile.TemporaryDirectory() as new:
            self.atlas(old, 'queue')
            self.atlas(new, 'history')
            for folder in (old, new):
                atlasio.save(atlasio.load(folder), folder)
            self.assertEqual(sorted(os.listdir(Path(old, 'queue'))), ['history-merged.csv', 'history-rejected.csv', 'leads.csv', 'proposals.csv'])
            self.assertEqual(sorted(os.listdir(Path(new, 'queue'))), ['leads.csv', 'proposals.csv'])
            self.assertEqual(sorted(os.listdir(Path(new, 'history'))), ['history-merged.csv', 'history-rejected.csv'])
            for f in ('history-merged.csv', 'history-rejected.csv'):
                self.assertEqual(Path(old, 'queue', f).read_bytes(), Path(new, 'history', f).read_bytes())
            self.assertEqual(self.queue(old), self.queue(new))

    def test_history_left_in_the_queue_moves_on_save(self):
        import os
        with tempfile.TemporaryDirectory() as folder:
            self.atlas(folder, 'queue')
            os.makedirs(Path(folder, 'history'))
            before = self.queue(folder)
            atlasio.save(atlasio.load(folder), folder)
            self.assertEqual(sorted(os.listdir(Path(folder, 'queue'))), ['leads.csv', 'proposals.csv'])
            self.assertEqual(sorted(os.listdir(Path(folder, 'history'))), ['history-merged.csv', 'history-rejected.csv'])
            self.assertEqual(self.queue(folder), before)

    def test_a_history_file_in_both_folders_stops(self):
        with tempfile.TemporaryDirectory() as folder:
            self.atlas(folder, 'queue')
            self.atlas(folder, 'history')
            with self.assertRaises(SystemExit):
                atlasio.load(folder)


if __name__ == '__main__':
    unittest.main()
