"""The master's films in two layouts: one row per credit, or separate films and credits tables (schema.master_layout).
Both must load as the same Published sheet; save() writes the layout on disk; nothing is lost either way.

Run: python3 -m unittest test_master_layouts (in tools/atlas)
"""
import csv
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import atlasio
import public_rows
from schema import (MAKER_COLS, FILM_COLS, CREDIT_ROW_COLS, CREDIT_FILE_COLS, FILMS_TABLE_COLS, QCOLS, master_layout,
                    master_film_rows)

HERE = os.path.dirname(os.path.abspath(__file__))


def maker(mid, name, lands=''):
    return dict({c: '' for c in MAKER_COLS}, filmmaker_id=mid, name=name, entity='Person', nation='Cree',
                status='Map Ready', lands=lands, source_1_url='https://example.org/' + mid, source_1_quote=name + ' (Cree)')


def credit(row, mid, fid, title='', **kw):
    r = {c: '' for c in CREDIT_ROW_COLS}
    r.update(row=str(row), filmmaker_id=mid, film_id=fid, title=title, **kw)
    return r


MAKERS = [maker('DIR-0001', 'Ana Alpha', 'Cree [NAME-001]'), maker('DIR-0002', 'Ben Beta'), maker('DIR-0003', 'Cy Gamma')]
CREDITS = [
    credit(1, 'DIR-0001', 'FILM-0001', 'River', year='2001', credit='Director', medium='Documentary', runtime_min='12',
           languages='Cree; English', image_url='https://example.org/a.jpg', watch_1_url='https://example.org/w'),
    credit(3, 'DIR-0002', 'FILM-0001', 'River', year='2001', credit='Co-director', medium='Documentary', runtime_min='12',
           languages='Cree; English', image_url='https://example.org/a.jpg', watch_1_url='https://example.org/w',
           co_directed_with='DIR-0001', film_notes='a note, with "quotes"\nand a second line'),
    credit(7, 'DIR-0002', 'FILM-0002', 'Zebra Song', year='2010', credit='Director', runtime_min='2.65'),
    credit(9, 'DIR-0003', ''),                                         # a filmmaker with no film yet
]


def write(path, cols, rows):
    with open(path, 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=cols, lineterminator='\n')
        w.writeheader(); w.writerows(rows)


def make_atlas(root, credits=CREDITS):
    m, q = os.path.join(root, 'master'), os.path.join(root, 'queue')
    os.makedirs(m); os.makedirs(q); os.makedirs(os.path.join(root, 'history'))   # the Queue history (atlas/history/)
    write(os.path.join(m, 'filmmakers.csv'), MAKER_COLS, MAKERS)
    write(os.path.join(m, 'films.csv'), CREDIT_ROW_COLS, credits)
    with open(os.path.join(m, 'lists.csv'), 'w', encoding='utf-8') as fh:
        fh.write('language\nCree\nEnglish\n')
    write(os.path.join(q, 'proposals.csv'), QCOLS, [])
    return root


def published(path):
    return [list(r) for r in atlasio.load(path)['Published'].iter_rows(values_only=True)]


def split(path, archive):
    """What `atlasio.py <atlas> --split <archive>` does."""
    return subprocess.run([sys.executable, os.path.join(HERE, 'atlasio.py'), path, '--split', archive],
                          capture_output=True, text=True)


def blob(path):
    with open(path, 'rb') as fh:
        return fh.read()


def tree(path):
    out = {}
    for root, _, files in os.walk(path):
        for f in files:
            p = os.path.join(root, f)
            out[os.path.relpath(p, path)] = blob(p)
    return out


class LayoutTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.atlas = make_atlas(os.path.join(self.tmp, 'atlas'))

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def test_split_keeps_the_published_sheet_and_every_cell(self):
        before, old_films = published(self.atlas), blob(os.path.join(self.atlas, 'master', 'films.csv'))
        r = split(self.atlas, os.path.join(self.tmp, 'archive'))
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(master_layout(self.atlas), 'split')
        self.assertEqual(published(self.atlas), before)
        # the old file is moved, not deleted
        self.assertEqual(blob(os.path.join(self.tmp, 'archive', 'films.csv')), old_films)
        films = atlasio.read(os.path.join(self.atlas, 'master', 'films.csv'))
        credits = atlasio.read(os.path.join(self.atlas, 'master', 'credits.csv'))
        self.assertEqual(list(films[0]), FILMS_TABLE_COLS)
        self.assertEqual(list(credits[0]), CREDIT_FILE_COLS)
        self.assertEqual([f['film_id'] for f in films], ['FILM-0001', 'FILM-0002'])        # one row per film
        self.assertEqual([(c['row'], c['filmmaker_id'], c['film_id']) for c in credits],
                         [('1', 'DIR-0001', 'FILM-0001'), ('3', 'DIR-0002', 'FILM-0001'), ('7', 'DIR-0002', 'FILM-0002'),
                          ('9', 'DIR-0003', '')])                                               # row numbers kept
        self.assertEqual(master_film_rows(self.atlas), CREDITS)                                 # cell for cell
        self.assertEqual(public_rows.from_master(self.atlas)[1]['film_notes'], CREDITS[1]['film_notes'])

    def test_both_layouts_round_trip_byte_for_byte(self):
        m = os.path.join(self.atlas, 'master')
        old = blob(os.path.join(m, 'films.csv'))
        self.assertEqual(split(self.atlas, os.path.join(self.tmp, 'archive')).returncode, 0)
        after_split = tree(self.atlas)
        atlasio.save(atlasio.load(self.atlas), self.atlas)                  # a save keeps the split layout as it is
        self.assertEqual(tree(self.atlas), after_split)
        mem, rows = atlasio.load(self.atlas), atlasio.row_numbers(self.atlas)
        os.remove(os.path.join(m, 'credits.csv')); os.remove(os.path.join(m, 'films.csv'))
        atlasio.save(mem, self.atlas, layout='credit rows', row_map=rows)
        self.assertEqual(master_layout(self.atlas), 'credit rows')
        self.assertEqual(blob(os.path.join(m, 'films.csv')), old)

    def held_case(self, change):
        rows = [dict(c) for c in CREDITS]
        change(rows)
        shutil.rmtree(self.atlas); make_atlas(self.atlas, rows)
        m = os.path.join(self.atlas, 'master')
        old, before = blob(os.path.join(m, 'films.csv')), published(self.atlas)
        r = split(self.atlas, os.path.join(self.tmp, 'archive'))
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(published(self.atlas), before)
        self.assertEqual(master_film_rows(self.atlas), rows)                    # every credit row, cell for cell
        held = atlasio.read(os.path.join(m, 'credit-facts.csv'))
        mem, nums = atlasio.load(self.atlas), atlasio.row_numbers(self.atlas)
        for f in ('films.csv', 'credits.csv', 'credit-facts.csv'):
            os.remove(os.path.join(m, f))
        atlasio.save(mem, self.atlas, layout='credit rows', row_map=nums)
        self.assertEqual(blob(os.path.join(m, 'films.csv')), old)               # and back, byte for byte
        return r.stdout, held

    def test_facts_that_differ_between_credit_rows_are_held_and_the_film_takes_their_union(self):
        def change(rows):
            rows[1]['medium'] = ''                                             # blank on one row: the union fills it
            rows[0]['runtime_min'] = ''
        out, held = self.held_case(change)
        self.assertIn('FILM-0001', out)
        self.assertEqual(sorted((h['row'], h['field'], h['value']) for h in held), [('1', 'runtime_min', ''), ('3', 'medium', '')])

    def test_two_different_values_are_both_kept(self):
        def change(rows):
            rows[1]['runtime_min'] = '13'
        out, held = self.held_case(change)
        self.assertEqual([(h['row'], h['field'], h['value']) for h in held], [('3', 'runtime_min', '13')])

    def test_a_credit_row_without_a_film_id_keeps_its_film_facts(self):
        def change(rows):
            rows[3]['title'] = 'Untitled work'; rows[3]['year'] = '2024'
        out, held = self.held_case(change)
        self.assertIn('DIR-0003', out)
        self.assertEqual([(h['film_id'], h['field'], h['value']) for h in held], [('', 'title', 'Untitled work'), ('', 'year', '2024')])

    def test_a_save_that_splits_a_film_keeps_both_values(self):
        self.assertEqual(split(self.atlas, os.path.join(self.tmp, 'archive')).returncode, 0)
        wb = atlasio.load(self.atlas)
        ws = wb['Published']
        head = [c.value for c in ws[2]]
        ws.cell(4, head.index('medium') + 1).value = 'Animation'          # one credit row of FILM-0001 only
        expect = [list(r) for r in ws.iter_rows(values_only=True)]
        atlasio.save(wb, self.atlas)
        self.assertEqual(published(self.atlas), expect)
        ws.cell(3, head.index('medium') + 1).value = 'Animation'          # now on both: written once, nothing held
        atlasio.save(wb, self.atlas)
        films = {f['film_id']: f for f in atlasio.read(os.path.join(self.atlas, 'master', 'films.csv'))}
        self.assertEqual(films['FILM-0001']['medium'], 'Animation')
        self.assertEqual(atlasio.read(os.path.join(self.atlas, 'master', 'credit-facts.csv')), [])

    def test_malformed_split_tables_stop_with_a_message(self):
        self.assertEqual(split(self.atlas, os.path.join(self.tmp, 'archive')).returncode, 0)
        m = os.path.join(self.atlas, 'master')
        films = atlasio.read(os.path.join(m, 'films.csv'))
        credits = atlasio.read(os.path.join(m, 'credits.csv'))
        cases = [
            (films + [films[0]], credits, 'listed twice'),
            (films[:1], credits, 'not in the films table'),
            (films + [dict(films[0], film_id='FILM-0099')], credits, 'no credit'),
        ]
        write(os.path.join(m, 'credit-facts.csv'), ['row', 'filmmaker_id', 'film_id', 'field', 'value'],
              [{'row': '99', 'filmmaker_id': 'DIR-0001', 'film_id': '', 'field': 'title', 'value': 'x'}])
        with self.assertRaises(SystemExit) as e:
            master_film_rows(self.atlas)
        self.assertIn('not in the credits table', str(e.exception))
        write(os.path.join(m, 'credit-facts.csv'), ['row', 'filmmaker_id', 'film_id', 'field', 'value'], [])
        for f_rows, c_rows, msg in cases:
            write(os.path.join(m, 'films.csv'), FILMS_TABLE_COLS, f_rows)
            write(os.path.join(m, 'credits.csv'), CREDIT_FILE_COLS, c_rows)
            with self.assertRaises(SystemExit) as e:
                master_film_rows(self.atlas)
            self.assertIn(msg, str(e.exception))

    def test_join_restores_the_films_files_by_name(self):
        # two films files, as the real master has several: --join must write the same names, byte for byte
        m = os.path.join(self.atlas, 'master')
        os.remove(os.path.join(m, 'films.csv'))
        write(os.path.join(m, 'films-a-b.csv'), CREDIT_ROW_COLS, CREDITS[:3])
        write(os.path.join(m, 'films-c-z.csv'), CREDIT_ROW_COLS, CREDITS[3:])
        before = tree(m)
        archive = os.path.join(self.tmp, 'archive')
        self.assertEqual(split(self.atlas, archive).returncode, 0)
        with open(os.path.join(archive, atlasio.FILMS_FILES), encoding='utf-8') as fh:
            self.assertEqual(fh.read().split(), ['films-a-b.csv', 'films-c-z.csv'])
        split_tree = tree(m)
        r = subprocess.run([sys.executable, os.path.join(HERE, 'atlasio.py'), self.atlas, '--join', archive],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(master_layout(self.atlas), 'credit rows')
        self.assertEqual(tree(m), before)                                                   # byte for byte
        kept = tree(os.path.join(archive, 'split-tables'))                                  # moved, not deleted
        self.assertEqual(kept, {f: b for f, b in split_tree.items() if f.startswith(('films', 'credits', 'credit-facts'))})

    def test_split_twice_is_refused(self):
        self.assertEqual(split(self.atlas, os.path.join(self.tmp, 'archive')).returncode, 0)
        r = split(self.atlas, os.path.join(self.tmp, 'archive2'))
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('already', r.stderr)


if __name__ == '__main__':
    unittest.main()
