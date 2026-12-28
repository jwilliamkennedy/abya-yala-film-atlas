"""The last word on `?v=`: every page asks for its styles and scripts by what is in them.

A stamp typed by hand is forgotten the day the file changes, and a reader's browser then keeps the old one. This reads
every page of the beta and writes the first eight letters of each file's own hash after `?v=`. The entry area keeps
its own. Run last: the split and the early film both write files that the pages ask for.
usage: python3 tools/pages/stamp.py beta
"""
import hashlib, pathlib, re, sys
root = pathlib.Path(sys.argv[1]).resolve()
TAG = re.compile(r'((?:src|href)=")([^"?:]+\.(?:js|css))\?v=[^"]*(")')
seen = {}
def ver(path):
    if path not in seen:
        seen[path] = hashlib.sha256(path.read_bytes()).hexdigest()[:8] if path.is_file() else None
    return seen[path]
pages = changed = 0
for page in root.rglob('*.html'):
    if 'entry' in page.relative_to(root).parts[:1]: continue
    text = page.read_text(encoding='utf-8'); pages += 1
    def put(m):
        v = ver((page.parent / m[2]).resolve())
        return f'{m[1]}{m[2]}?v={v}{m[3]}' if v else m[0]
    new = TAG.sub(put, text)
    if new != text: page.write_text(new, encoding='utf-8'); changed += 1
missing = [str(p.relative_to(root)) for p, v in seen.items() if v is None]
print(f'stamps: {pages} pages read, {changed} changed, {len(seen)} files' + (f'; NOT FOUND {missing}' if missing else ''))
sys.exit(1 if missing else 0)
