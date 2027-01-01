from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from bake import page


class PageLoaderTest(unittest.TestCase):
    def test_current_beta_page_preserves_loader_order_and_versions(self):
        # Test the real checked-in shell, not just synthetic script tags.
        root = Path(__file__).resolve().parents[2]
        original = (root / 'beta' / 'index.html').read_text(encoding='utf-8')
        import re
        pattern = r'<script\b[^>]*\bsrc="([^"?]+)(?:\?[^"]*)?"[^>]*></script>'
        def scripts(html):
            return [(m.group(1), m.group(0)) for m in re.finditer(pattern, html)]
        before = scripts(original)
        # The globe page loads land points and names, not the territory shapes.
        required = ('atlas-data.js', 'land-points-data.js', 'territory-fixes.js',
                    'assets/catalogue.js', 'assets/collection-editor.js', 'assets/globe-core.js', 'assets/globe.js')
        for src in required:
            self.assertEqual(sum(name == src for name, _ in before), 1, src)
        names = [name for name, _ in before]
        # The sources and the Watch list are asked for after the first view (24 Dec 2026), never before it.
        self.assertTrue({'atlas-detail.js', 'watch-data.js'}.isdisjoint(names))
        self.assertRegex(original, r"\['atlas-detail\.js\?v=[0-9a-f]{8}','watch-data\.js\?v=[0-9a-f]{8}'\]")
        self.assertLess(names.index('assets/globe-core.js'), names.index('assets/globe.js'))
        with TemporaryDirectory() as folder:
            path = Path(folder) / 'index.html'
            path.write_text(original, encoding='utf-8')
            page(path)
            once = path.read_text(encoding='utf-8')
            self.assertEqual(scripts(once), before, 'Rebuild changed a published script tag or its order')
            self.assertEqual(once, original, 'Current beta shell must be a fixed point of bake.page()')
            page(path)
            self.assertEqual(path.read_text(encoding='utf-8'), once)
