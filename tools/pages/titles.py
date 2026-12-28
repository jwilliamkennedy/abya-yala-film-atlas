"""A film's title in its two languages: split_title('Kiviaq / The Fjord') -> ('Kiviaq', 'The Fjord').
The words are never altered, and a title is divided only where it is certain that it holds two titles:
 1. " / " between them, as the atlas writes a title and its translation (works.py reads it the same way);
 2. a last part in brackets, or one after " | ", that is in another language or another script than the first.
A bracket that describes ("season 2", "working title") or whose language cannot be told leaves the title whole."""
import re, unicodedata

DESCRIBES = re.compile(r'\b(seasons?|episodes?|series|segments?|parts?|temporada|cap[ií]tulo|cortometraje|short|silent|pilot|television|tv|project|proyecto|'
                       r'in progress|working title|title not given|remix|version|versión|excerpts?|trailer|animation|video|film|minute|inspired by|dot \d)\b', re.I)
WORDS = {
 'en': 'the of and in my our we you your to from with her his their who what where when not into until through as is are us it me she he they am '
       'water river mother father sister brother daughter hair fish going coming home return song dream land house road dog spirit heart stories listen warrior dance '
       'canoe whale ghost ghosts sun moon bear fox rebel raven years daughters women men people journey voice night day light sea being bowhead mittens trade treaty '
       'making big little white red black urban together echoes question parrot remedy eternity guilt soul rumble beyond natural color canoes makers boys searchers ambush',
 'es': 'el la los las un una y del de en que mi mis tu su sus nuestro nuestra nuestros nuestras por para con yo soy se al somos vamos lo nos es '
       'tierra agua mujer hombre casa camino niños sanar volver hermano fuerza vida abuelo abuelos raíz caminante hijos piel energía premonición ombligo curación espíritu premonición '
       'morí visitando cosmovisión ahuehuete soñemos guiadora autoridad cubrirse aprender regreso',
 'pt': 'o a os as um uma e do da dos das de em que meu minha nosso nossa nossos nossas para com não se ser nós '
       'terra água mulher mulheres casa caminho sobre festa fértil espíritos',
 'fr': 'le la les un une et du des de en que mon ma mes notre nos votre pour avec je nous vous dans sur est qui son au '
       'terre eau femme maison chemin voyage vent fleur sales trésor allumer authentique éthéré ici sans',
}
WORDS = {k: set(v.split()) for k, v in WORDS.items()}
USUAL = set("abcdefghijklmnopqrstuvwxyzáéíóúüñàâãçèêëîïôõùûœæ")

def _words(t): return re.findall(r"[^\W\d_]+", t.lower().replace('’', "'"))
def _scripts(t):
    s = set()
    for c in t:
        if c.isalpha():
            n = unicodedata.name(c, '')
            s.add('latin' if n.startswith(('LATIN', 'MODIFIER')) else n.split(' ')[0])
    return s
def _languages(t):
    """the languages a title's common words belong to (those with the most of them); empty when none is known"""
    w = _words(t); n = {k: sum(x in v for x in w) for k, v in WORDS.items()}; top = max(n.values())
    return {k for k, v in n.items() if v == top} if top else set()
def _own_spelling(t):
    """letters or marks that English, Spanish, Portuguese and French do not use"""
    return any(c.isalpha() and c not in USUAL for c in t.lower()) or bool(re.search(r"\w['’ʼ]\w+['’ʼ]|\w['’ʼ](?:\s|$)", t))
def _two(a, b):
    sa, sb = _scripts(a), _scripts(b)
    if not sa or not sb: return False
    if (sa == {'latin'}) != (sb == {'latin'}): return True
    la, lb = _languages(a), _languages(b)
    if la and lb: return not (la & lb)
    return bool(lb) or bool(la and _own_spelling(b) and ' / ' not in b)

def split_title(title):
    t = str(title or '').strip()
    m = re.fullmatch(r'(.*\S) \((.+)\)', t)
    if m and m.group(2).count('(') == m.group(2).count(')'):
        a, b = m.group(1), m.group(2)
        # the bracket is the last one, opened once: "Behind the Scenes (Part 1) (《…》)"
        while ') (' in b: x, b = b.split(') (', 1); a = f'{a} ({x})'
        if not DESCRIBES.search(b) and _two(a, b): return a, b
        if re.search(r'\s/\s', b): return t, ''
    if ' / ' in t and not re.search(r'episode| — ', t, re.I):
        a, b = t.split(' / ', 1)
        if len(a) > 1 and len(b) > 1 and not (_languages(a) == _languages(b) == {'en'}): return a, b
    if ' | ' in t and not re.search(r': | – |\(', t):
        a, b = t.split(' | ', 1)
        if _two(a, b): return a, b
    return t, ''

if __name__ == '__main__':
    import sys, json
    seen = sorted({f['title'] for r in json.load(open(sys.argv[1])) for f in r['films']})
    for x in seen:
        a, b = split_title(x)
        if b: print(f'{a}  ||  {b}')
        elif re.search(r' \(.*\)$| / | \| ', x): print(f'WHOLE  {x}')
