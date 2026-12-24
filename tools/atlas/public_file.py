"""Last step of the rebuild: take out of beta/atlas-data.js what no visitor's page shows (John, 23 Dec 2026).

The build and the filmmaker pages read the full records; this runs after them. What leaves the public file: the quotes the
sources were checked against and the grade, type and date of each check; how each still was matched and its rights note;
how each land link was matched; the country and language sources; review marks. What stays: names, films, credits, themes,
languages, forms, lengths, stills with their credit and page, watch links, and every source address a page links to.
The full record is the master in the private research repository.

usage: python3 tools/atlas/public_file.py beta [--check]
--check changes nothing and exits 1 if the file still carries any of it. Running it twice changes nothing."""
import json, pathlib, re, sys

MAKER = {'evidence', 'auditStatus', 'countryBasis', 'countrySource', 'metadata', 'issues', 'filmCount'}
SOURCE = {'evidence', 'authority', 'checkedOn', 'type'}
FILM = {'checkedOn', 'review', 'creditNote', 'languageNote', 'languageSource'}
MEDIA = {'matchBasis', 'checkedOn', 'rightsStatus', 'originalImage'}
EDGE = {'method', 'match', 'checkedOn', 'supplement', 'repairedOn', 'publisher'}
# flat.html leaves out a source whose type says "discovery", so that one word stays on those sources
DISCOVERY = re.compile('discovery', re.I)
# beta/territory-fixes.js links Native Hawaiian filmmakers to Hawaiʻi when a source of theirs names the affiliation. The
# source it would choose keeps one word, "Affiliation", in place of its quote and type.
HAWAII = re.compile(r"\b(?:native\s+hawaiian|k[aā]naka[\s-]+(?:maoli|hawaiian|[ʻ‘’']?[oō]iwi))\b", re.I)
IDENTITY = re.compile(r'affiliation|biograph|identity|profile|artist|program|festival', re.I)
GONE = {'ATLAS_VERIFICATION', 'ATLAS_CARD_VERIFICATION'}   # credit checks; the pages read a missing table as empty


def drop(d, keys):
    n = 0
    for k in keys & d.keys():
        del d[k]
        n += 1
    return n


def slim(name, v):
    """Takes the fields out of one table, in place. Returns how many cells went."""
    n = 0
    if name == 'ATLAS_FLAT':
        for r in v.get('records', []):
            n += sum(1 for k in ('metadata', 'issues') if r.get(k) not in (None, [], {}))
            n += drop(r, MAKER - {'metadata', 'issues'})
            r['issues'], r['metadata'] = [], {}   # read as a list and an object by flat.html
            srcs = r.get('sources') or []
            named = None
            if any(HAWAII.search(r.get(k) or '') for k in ('nation', 'community')):
                urls = [s for s in srcs if re.match(r'https?://', s.get('url') or '')]
                named = (next((s for s in urls if s.get('type') == 'Affiliation' or HAWAII.search(s.get('evidence') or '')), None)
                         or next((s for s in urls if IDENTITY.search(s.get('type') or '')), None))
            for s in srcs:
                if s is named and s.get('type') != 'Affiliation':
                    s['type'], n = 'Affiliation', n + 1
                keep = s is named or DISCOVERY.search(s.get('type') or '')
                n += drop(s, SOURCE - ({'type'} if keep else set()))
            for f in r.get('films') or []:
                n += drop(f, FILM)
                for t in f.get('themes') or []:
                    if isinstance(t, dict):
                        n += drop(t, {'source'})
    elif name == 'ATLAS_PROFILE_MEDIA':
        for m in v.values():
            n += drop(m, MEDIA)
    elif name == 'ATLAS_LAND_CROSSINDEX':
        for e in v.get('edges', []):
            n += drop(e, EDGE)
        for b in v.get('biographies') or []:
            n += drop(b, {'checkedOn', 'relation'})
    return n


LINE = re.compile(r'^(window\.(\w+)=|(?:window\.)?Object\.assign\(window\.([\w.]+),)(.*?)(\);|;)$', re.S)


def run(site, check=False):
    path = pathlib.Path(site) / 'atlas-data.js'
    before, out, cells = path.read_text(encoding='utf-8'), [], 0
    for line in before.split('\n'):
        m = LINE.match(line)
        name = m and (m[2] or m[3]).split('.')[0]
        if not m or not m[4].startswith(('{', '[')):
            out.append(line)
            continue
        if name in GONE:
            cells += 1
            continue
        v = json.loads(m[4])
        n = slim(name, v)
        cells += n
        out.append(m[1] + json.dumps(v, ensure_ascii=False, separators=(',', ':')) + m[5] if n else line)
    if check:
        print(f'public file: {cells} cells no page shows' if cells else 'public file: nothing but what the pages show')
        return 1 if cells else 0
    text = '\n'.join(out)
    path.write_text(text, encoding='utf-8')
    print(f'public file: {cells} cells taken out; {len(before.encode()) / 1e6:.1f} MB before, {len(text.encode()) / 1e6:.1f} MB now')
    return 0


if __name__ == '__main__':
    sys.exit(run(sys.argv[1], '--check' in sys.argv))
