"""The two halves of the public data (split_file.py): together the whole, and the first without what waits."""
import copy, json, pathlib, sys, tempfile, unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import public_rows, split_file  # noqa: E402

DATA = {
    'ATLAS_THEMES_1103': {'families': {'Land': ['Water']}, 'films': {'FILM-1': [['Water'], 'Water', 'Documentary', 'S', 'https://a.org/t']}},
    'ATLAS_FLAT': {'records': [{'id': 'DIR-1', 'name': 'A', 'sources': [{'url': 'https://a.org'}, {'url': 'https://b.org', 'type': 'Affiliation'}], 'films': [
        {'id': 'FILM-1', 'title': 'One', 'sourceURL': 'https://a.org/1', 'themeSource': 'https://a.org/t', 'themes': [{'term': 'Water', 'family': 'Land'}], 'primaryTheme': 'Water', 'weaveForm': 'Documentary', 'weaveLength': 'S'},
        {'id': 'FILM-2', 'title': 'Two', 'themeSource': 'https://a.org/own', 'themes': [{'term': 'Other', 'family': 'Else'}]}]},
        {'id': 'DIR-2', 'name': 'B', 'films': []}]},
    'ATLAS_FACETS': {'films': {}, 'titleIndex': {'one|': 'FILM-1'}},
}
MEDIA = {'FILM-1': {'title': 'One', 'image': 'https://i.org/1.jpg', 'sourceURL': 'https://i.org', 'publisher': 'P', 'kind': 'Still'}}


class Split(unittest.TestCase):
    def test_the_halves_make_the_whole(self):
        with tempfile.TemporaryDirectory() as d:
            site = pathlib.Path(d)
            text = ''.join(f'window.{k}={split_file.dumps(v)};\n' for k, v in DATA.items())
            text += 'window.ATLAS_PROFILE_MEDIA={};\nObject.assign(window.ATLAS_PROFILE_MEDIA,' + split_file.dumps(MEDIA) + ');\n'
            (site / 'atlas-data.js').write_text(text, encoding='utf-8')
            split_file.run(d, '--reset')
            whole = split_file.even(copy.deepcopy(public_rows.baked_globals(d)))
            self.assertEqual(split_file.run(d, '--check'), 1)
            split_file.run(d)
            self.assertEqual(split_file.run(d, '--check'), 0)
            first = (site / 'atlas-data.js').read_text(encoding='utf-8')
            for gone in ('https://a.org/1', 'https://a.org/t', 'https://a.org/own', 'publisher', 'titleIndex', '"https://a.org"'):
                self.assertNotIn(gone, first)
            self.assertIn('window.ATLAS_UNCITED=["DIR-2"];', first)
            g = public_rows.baked_globals(d)
            g.pop('ATLAS_UNCITED')
            self.assertEqual(g.pop('ATLAS_BUILD'), split_file.detail(d)['of'])
            self.assertEqual(split_file.even(g), whole)
            split_file.run(d)  # a second run changes nothing
            self.assertEqual((site / 'atlas-data.js').read_text(encoding='utf-8'), first)


if __name__ == '__main__':
    unittest.main()
