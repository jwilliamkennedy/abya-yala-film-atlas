"""One-off: move the atlas to the DIR-NNNN / FILM-NNNN identifiers (13 Dec 2026) and write the alias table
<atlas>/master/ids.csv. See tools/atlas/ids.py. Running it again on a migrated atlas only resolves former ids left in
open Queue rows.

usage: python3 tools/atlas/migrate_ids.py <atlas folder>"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ids

if __name__ == '__main__':
    for k, v in ids.migrate(sys.argv[1]).items():
        print(f'{k}: {v}')
