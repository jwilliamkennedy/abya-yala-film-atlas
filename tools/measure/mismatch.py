"""List the watch links whose video title shares no real word with the film's title (27 Dec 2026). Changes no record; a person reads the list.
A film's title is read whole, so a title in two languages ("Mëjk / Fuerte", "Sikumi (On the Ice)") is matched by either.
Most doubtful first: a running time that disagrees counts against a link; the filmmaker's name in the video's title or channel, a word
spelled almost the same, a title in another script, or a note that names the video's own title counts for it.
usage: python3 tools/measure/mismatch.py tools/measure/data/videos.json beta/watch-data.js out.txt"""
import difflib, json, pathlib, re, sys, unicodedata

# words that say nothing about which film it is, in the languages the titles use
PLAIN = set('''the and for with from that this you your our his her their are was not into about
los las del una uno por para con que como desde entre sus les des une dans pour sur avec dos das uma nos nas der die das und
film films movie video videos short shorts full complete completo completa pelicula peliculas cortometraje largometraje documental documentary
documentario documentaire curta metragem longa filme cinema official oficial trailer teaser episode episodio part parte capitulo chapter season
temporada music musical clip director directed subtitles subtitulos subtitulado legendado english spanish espanol portugues french version
youtube vimeo nfb onf'''.split())

def fold(s):
    s = unicodedata.normalize('NFD', re.sub(r"['’‘ʻʼ`´]", '', s or ''))
    return ''.join(c for c in s if not unicodedata.combining(c)).lower()

def words(s):
    """Every word of a text, folded; numbers count (a film can be called 1491)."""
    return re.findall(r'[^\W_]+', fold(s))

def real(s):
    """The words that can tell one film from another; when a title has none ("The Film"), all of its words."""
    w = words(s)
    return {x for x in w if x not in PLAIN and (len(x) > 2 or not x.isascii())} or set(w)

def latin(s):
    letters = [c for c in s if c.isalpha()]
    return not letters or sum('LATIN' in unicodedata.name(c, '') for c in letters) * 2 >= len(letters)

def doubt(film, link, video):
    """None when a word is shared, else (points, reasons): the more points, the more doubtful."""
    title, shown = film['t'], video['t']
    a, b = real(title), real(shown)
    if a & b or fold(title).replace(' ', '') in fold(shown).replace(' ', ''):
        return None
    points, why = 10, []
    seconds, minutes = video.get('d'), film.get('min')
    if seconds and minutes:
        off = abs(seconds / 60 - minutes)
        if off > max(2, minutes * .25):
            points += 4; why.append(f'runs {seconds / 60:.0f} min, the film {minutes} min')
        elif minutes >= 3:
            points -= 3; why.append('the running times agree')
    names = {w for m in film.get('makers', []) for w in words(m['name']) if len(w) > 3}
    if names & set(words(shown + ' ' + (video.get('a') or ''))):
        points -= 4; why.append('the filmmaker is named')
    if any(len(x) > 3 and difflib.SequenceMatcher(None, x, y).ratio() >= .75 for x in a for y in b):
        points -= 3; why.append('a word is spelled almost the same')
    if latin(title) != latin(shown):
        points -= 2; why.append('the titles are in different scripts')
    note = (link.get('note') or '') + ' ' + (link.get('label') or '')
    if len(b & real(note)) >= min(2, len(b)):
        points -= 3; why.append('the note gives this title')
    return points, why

def block(path, name='window.ATLAS_WATCH'):
    s = pathlib.Path(path).read_text(encoding='utf-8')
    return json.JSONDecoder().raw_decode(s[s.index(name + '=') + len(name) + 1:])[0]

def main(videos, watch, out):
    V = json.loads(pathlib.Path(videos).read_text(encoding='utf-8'))
    rows, read, unread = [], 0, 0
    for f in block(watch)['films']:
        for l in f['links']:
            v = V.get(l['url'])
            if v is None:
                continue          # not a video host that gives titles
            if not (v.get('t') or '').strip():
                unread += 1
                continue
            read += 1
            d = doubt(f, l, v)
            if d:
                rows.append((-d[0], f['t'].lower(), f, l, v, d[1]))
    rows.sort(key=lambda r: r[:2])
    text = [f'{len(rows)} of {read} video titles share no real word with the film\'s title. Most doubtful first.'
            + (f' {unread} title{"" if unread == 1 else "s"} could not be read.' if unread else ''), '']
    for n, (p, _, f, l, v, why) in enumerate(rows, 1):
        text += [f'{n}. {f["fid"]}  {f["t"]}' + (f' ({f["y"]})' if f.get('y') else '') + ' · ' + ', '.join(m['name'] for m in f['makers']),
                 f'   video: {v["t"]}' + (f'  [{v["a"]}]' if v.get('a') else ''), f'   {l["url"]}'] + ([f'   {"; ".join(why)}'] if why else []) + ['']
    pathlib.Path(out).write_text('\n'.join(text), encoding='utf-8')
    print(text[0])

if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
