"""When each film first appeared on the atlas: beta/data/first-seen.json, read by the map for its "New" marks and
its What's new card (beta/assets/atlas-new.js).

Run by tools/rebuild_pages.sh right after build.py, in the site repository's checkout. A film id the ledger does not
know yet is entered under today's date (UTC). A film whose id changed (for example when co-directed records are merged
into one film) keeps the date of the film it replaced: an unknown id whose title was already on the beta at HEAD (the
version being replaced) takes the date of that earlier film. Films that leave the atlas stay in the ledger, so a film
that returns keeps its first date.

Seeded on 7 Dec 2026 from the history of beta/atlas-data.js (every commit since 8 Nov 2026). Films already on the
first recorded beta carry 2026-11-08, the earliest date in that history, though some were on the atlas from its launch
on 1 Nov 2026.

usage: python3 tools/atlas/first_seen.py [beta folder, default beta]"""
import datetime, json, pathlib, re, subprocess, sys, unicodedata

LEDGER = 'data/first-seen.json'


def flat_films(text):
    i = text.find('window.ATLAS_FLAT=')
    if i < 0:
        return []
    obj, _ = json.JSONDecoder().raw_decode(text, i + len('window.ATLAS_FLAT='))
    return [f for r in obj.get('records', []) for f in r.get('films', []) if f.get('id')]


def norm(s):
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def main(beta='beta'):
    root = pathlib.Path(beta)
    path = root / LEDGER
    ledger = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'dates': {}}
    dates = ledger.setdefault('dates', {})
    known = {fid: day for day, ids in dates.items() for fid in ids}
    films = flat_films((root / 'atlas-data.js').read_text(encoding='utf-8'))
    # titles on the beta being replaced, with the date of the film that carried each
    before = {}
    try:
        old = subprocess.run(['git', 'show', 'HEAD:' + (root / 'atlas-data.js').as_posix()], capture_output=True, check=True).stdout.decode('utf-8', 'replace')
        for f in flat_films(old):
            day, key = known.get(f['id']), norm(f.get('title'))
            if day and key and (key not in before or day < before[key]):
                before[key] = day
    except (subprocess.CalledProcessError, FileNotFoundError, ValueError):
        pass
    today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    added = carried = 0
    for f in films:
        if f['id'] in known:
            continue
        day = before.get(norm(f.get('title'))) or today
        carried += day != today
        added += day == today
        known[f['id']] = day
        dates.setdefault(day, []).append(f['id'])
    for day in dates:
        dates[day] = sorted(set(dates[day]))
    ledger['dates'] = dict(sorted(dates.items()))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(ledger, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'  first seen: {added} new today, {carried} carried from an earlier id, {len(known)} in the ledger')


if __name__ == '__main__':
    main(*(sys.argv[1:2] or ['beta']))
