"""Write the lists of entry/schema.json from the atlas's own list files, keeping its kinds as they are.

usage: python3 tools/make_schema.py <research repository>/atlas/master/lists entry/schema.json

The kinds (what each entry asks for) are written by hand in schema.json. The lists (themes, forms, languages, entities,
bases, credit roles, countries) are copied here from the master's list files, so the page, the Worker and the apply
step offer exactly the words the Queue check accepts. Run it again after a list changes."""
import csv, json, sys, os


def col(path, name):
    with open(path, encoding='utf-8-sig', newline='') as fh:
        return [r[name].strip() for r in csv.DictReader(fh) if (r.get(name) or '').strip()]


def image_kinds(lists_dir):
    """Suggestions only (image_kind has no list file): the words the master's films use most."""
    import collections, glob
    c = collections.Counter()
    for f in glob.glob(os.path.join(lists_dir, '..', 'films-*.csv')):
        with open(f, encoding='utf-8', newline='') as fh:
            c.update((r.get('image_kind') or '').strip() for r in csv.DictReader(fh))
    return [k for k, n in c.most_common() if k and n >= 50 and '(' not in k]


def lists_from(d):
    p = lambda f: os.path.join(d, f)
    roles = col(p('credit-roles.csv'), 'value')
    directing = [r for r in roles if r in ('Director', 'Co-director', 'Collective direction', 'Director and writer',
                                           'Director and producer', 'Director, writer and producer', 'Segment director')]
    with open(p('countries.csv'), encoding='utf-8-sig', newline='') as fh:
        countries = [[r['code'], r['name']] for r in csv.DictReader(fh) if r.get('code')]
    with open(p('languages.csv'), encoding='utf-8-sig', newline='') as fh:
        langs = [[r['label'], (r.get('also_credited_as') or '').strip()] for r in csv.DictReader(fh) if r.get('label')]
    return {
        'entity': col(p('entities.csv'), 'value'),
        'affiliation_basis': col(p('affiliation-bases.csv'), 'value'),
        'country_basis': col(p('country-bases.csv'), 'value'),
        'credit': roles,
        'directing_credit': directing,
        'form': col(p('forms.csv'), 'value'),
        'length': col(p('lengths.csv'), 'value'),
        'theme': col(p('themes.csv'), 'theme'),
        'language': [l for l, _ in langs],
        'language_also': {l: a for l, a in langs if a},
        'country_code': [c for c, _ in countries],
        'country_name': {c: n for c, n in countries},
        'authority': ['A', 'B', 'C', 'D'],
        'land_kind': ['Land', 'People', 'Language'],      # tools/atlas/lands.py KINDS (no list file)
        'land_shown': ['yes', 'held'],                    # tools/atlas/lands.py SHOWN (no list file)
        'image_kind': image_kinds(d),
    }


def main(lists_dir, schema_path):
    with open(schema_path, encoding='utf-8') as fh:
        schema = json.load(fh)
    schema['lists'] = lists_from(lists_dir)
    with open(schema_path, 'w', encoding='utf-8') as fh:
        json.dump(schema, fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    print('lists:', ', '.join(f'{k} {len(v)}' for k, v in schema['lists'].items()))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
