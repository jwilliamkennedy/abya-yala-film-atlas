"""The name beside a land id in a lands cell follows the lands table; the ids never change.

Run: python3 -m unittest discover -s tools/atlas -p 'test_lands_relabel.py' -v
"""
import unittest
import lands as LANDS

T = {'LAND-1': {'name': 'Tekohá'}, 'NAME-2': {'name': 'Miskitu (Miskito)'}, 'LAND-3': {'name': ''}}


class Relabel(unittest.TestCase):
    def test_renamed_land(self):
        self.assertEqual(LANDS.relabel('Tekoha [LAND-1]; Miskito [NAME-2]', T), 'Tekohá [LAND-1]; Miskitu (Miskito) [NAME-2]')

    def test_ids_and_order_kept(self):
        cell = 'Miskito [NAME-2]; Tekoha [LAND-1]'
        self.assertEqual(LANDS.land_ids(LANDS.relabel(cell, T)), LANDS.land_ids(cell))

    def test_unchanged_cell_is_returned_as_it_was(self):
        cell = 'Tekohá [LAND-1];Miskitu (Miskito) [NAME-2]'       # already right: not even its spacing is touched
        self.assertIs(LANDS.relabel(cell, T), cell)

    def test_unknown_id_blank_name_and_no_bracket_are_left(self):
        cell = 'Somewhere [LAND-9]; Old name [LAND-3]; a note with no id'
        self.assertEqual(LANDS.relabel(cell, T), cell)

    def test_normal_form(self):
        d = 'Tekohá [LAND-1]'                                # decomposed accent: replaced by the table's form
        self.assertEqual(LANDS.relabel(d, T), 'Tekohá [LAND-1]')


if __name__ == '__main__':
    unittest.main()
