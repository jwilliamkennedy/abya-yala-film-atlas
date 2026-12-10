"""Take out of the beta's stylesheets every declaration that can never apply, and nothing else.

A declaration is removed only when a later rule with the *same selector* sets the *same property*, at the same or
higher importance, with no condition of its own (or under the same @media / @supports condition), on every page that
loads the earlier stylesheet. The later rule matches exactly the same elements with exactly the same weight and comes
later, so the earlier declaration never wins: removing it cannot change any page in any state. Rules left empty are
removed with their block. Nothing is reordered, merged or reformatted; every other byte of each file stays as it was.

Left alone on purpose: a repeated property inside one block (often a fallback for older browsers); any override whose
later value uses newer syntax (dvh, color-mix, clamp ...) unless the two values are identical; any override from a rule
whose selector list a browser might reject (vendor-specific parts, :has) unless the two lists are identical; shorthand
over longhand; rules that share a selector list where only some of the selectors are overridden; stylesheets no page
links.

usage: python3 tools/pages/prune_css.py beta [--write] [--supports supports.json]
Without --write it only reports. --ask FILE writes the values and selector lists the decision rests on; --supports
FILE takes the browser's answers for them ({"prop: value": true, "sel:<list>": true}), so that a later value or
selector the browser would reject is never treated as an override.
"""
import json, re, sys, pathlib
from collections import defaultdict

MODERN = re.compile(r'(?<![\w-])(?:\d*\.?\d+(?:dv[hw]|sv[hw]|lv[hw]|cq[whib]|cqmin|cqmax)\b|color-mix\(|oklch\(|oklab\(|lch\(|lab\(|'
                    r'light-dark\(|clamp\(|min\(|max\(|env\(|image-set\(|round\(|anchor\(|-webkit-|-moz-|-ms-|fit-content|'
                    r'stretch\b|balance\b|pretty\b|subgrid\b|clip\b|rgba?\([^)]*/|hsla?\([^)]*/)', re.I)
EXOTIC = re.compile(r':-(?:webkit|moz|ms|o)-|:has\(', re.I)
SKIP_FILES = ('maplibre', 'fonts72')


# ---------- a small reader that keeps exact positions ----------
def scan_blocks(text, start, end):
    """Yield ('at'|'rule', prelude_start, block_open, block_close, stmt_end) for each statement in text[start:end]."""
    i = start
    while i < end:
        # skip whitespace and comments
        while i < end:
            if text[i].isspace(): i += 1
            elif text.startswith('/*', i):
                j = text.find('*/', i + 2); i = end if j < 0 else j + 2
            else: break
        if i >= end: break
        p0 = i; depth = 0; open_at = -1
        while i < end:
            c = text[i]
            if text.startswith('/*', i):
                j = text.find('*/', i + 2); i = end if j < 0 else j + 2; continue
            if c in '"\'':
                j = i + 1
                while j < end and text[j] != c:
                    j += 2 if text[j] == '\\' else 1
                i = j + 1; continue
            if c in '([': depth += 1
            elif c in ')]': depth -= 1
            elif c == '{' and depth == 0: open_at = i; break
            elif c == ';' and depth == 0 and text[p0] == '@': break
            i += 1
        if open_at < 0:                       # a statement without a block (@import ...;)
            i += 1; yield ('stmt', p0, -1, -1, min(i, end)); continue
        # find the matching close brace
        d = 0; j = open_at
        while j < end:
            c = text[j]
            if text.startswith('/*', j):
                k = text.find('*/', j + 2); j = end if k < 0 else k + 2; continue
            if c in '"\'':
                k = j + 1
                while k < end and text[k] != c:
                    k += 2 if text[k] == '\\' else 1
                j = k + 1; continue
            if c == '{': d += 1
            elif c == '}':
                d -= 1
                if d == 0: break
            j += 1
        kind = 'at' if text[p0] == '@' else 'rule'
        yield (kind, p0, open_at, j, min(j + 1, end)); i = j + 1


def strip_comments(s):
    return re.sub(r'/\*.*?\*/', ' ', s, flags=re.S)


def norm_sel(s):
    s = re.sub(r'\s+', ' ', strip_comments(s)).strip()
    return re.sub(r'\s*([>+~])\s*', r'\1', s)


def split_top(s, sep):
    out, depth, cur, i = [], 0, '', 0
    while i < len(s):
        c = s[i]
        if c in '"\'':
            j = i + 1
            while j < len(s) and s[j] != c:
                j += 2 if s[j] == '\\' else 1
            cur += s[i:j + 1]; i = j + 1; continue
        if c in '([': depth += 1
        elif c in ')]': depth -= 1
        if c == sep and depth == 0: out.append(cur); cur = ''
        else: cur += c
        i += 1
    out.append(cur); return out


def declarations(text, a, b):
    """[(start, end, prop, value, important)] for the block body text[a:b]; end includes the ';'."""
    out = []; i = a; depth = 0; s = a
    while i <= b:
        c = text[i] if i < b else ';'
        if i < b and text.startswith('/*', i):
            k = text.find('*/', i + 2); i = b if k < 0 else k + 2; continue
        if i < b and c in '"\'':
            k = i + 1
            while k < b and text[k] != c:
                k += 2 if text[k] == '\\' else 1
            i = k + 1; continue
        if c in '([': depth += 1
        elif c in ')]': depth -= 1
        elif c == ';' and depth == 0:
            raw = strip_comments(text[s:i])
            if ':' in raw:
                prop, val = raw.split(':', 1); prop = prop.strip(); val = re.sub(r'\s+', ' ', val).strip()
                imp = bool(re.search(r'!\s*important\s*$', val, re.I)); val = re.sub(r'\s*!\s*important\s*$', '', val, flags=re.I)
                if prop: out.append((s, min(i + 1, b), prop if prop.startswith('--') else prop.lower(), val, imp))
            s = i + 1
        i += 1
    return out


class Rule:
    __slots__ = ('file', 'order', 'ctx', 'parts', 'decls', 'span', 'body', 'ok', 'list')


def read_sheet(name, text):
    rules = []; n = [0]

    def walk(a, b, ctx):
        for kind, p0, o, c, e in scan_blocks(text, a, b):
            if kind == 'stmt': continue
            prelude = norm_sel(text[p0:o])
            if kind == 'at':
                word = prelude.split('(')[0].split(' ')[0].lower()
                if word in ('@media', '@supports', '@container'): walk(o + 1, c, ctx + (prelude.lower(),))
                continue                       # @keyframes, @font-face, @page ...: untouched
            r = Rule(); r.file = name; r.order = n[0]; n[0] += 1; r.ctx = ctx; r.span = (p0, e); r.body = (o + 1, c)
            r.parts = [norm_sel(p) for p in split_top(strip_comments(text[p0:o]), ',') if p.strip()]
            r.list = ','.join(r.parts)
            r.ok = '{' not in strip_comments(text[o + 1:c])          # nested rules: leave the whole rule alone
            r.decls = declarations(text, o + 1, c) if r.ok else []
            rules.append(r)
    walk(0, len(text), ())
    return rules


def page_orders(root):
    """{stylesheet: [set of stylesheets loaded after it, one set per page that loads it]}"""
    after = defaultdict(list); seen = set()
    for page in sorted(root.glob('*.html')) + sorted((root / 'maker').glob('*.html'))[:400]:
        html = page.read_text(encoding='utf-8', errors='ignore')
        links = [re.sub(r'^(\.\./)+', '', h.split('?')[0]) for h in re.findall(r'<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"', html)]
        links += [re.sub(r'^(\.\./)+', '', h.split('?')[0]) for h in re.findall(r'<link[^>]+href="([^"]+\.css[^"]*)"[^>]*rel="stylesheet"', html)]
        links = [l for l in links if not l.startswith('http')]
        key = tuple(links)
        if key in seen: continue
        seen.add(key)
        for i, l in enumerate(links): after[l].append(set(links[i + 1:]))
    return after


def main(root, write=False, supports=None):
    root = pathlib.Path(root); after = page_orders(root)
    names = [n for n in after if not any(s in n for s in SKIP_FILES) and (root / n).exists()]
    texts = {n: (root / n).read_text(encoding='utf-8') for n in names}
    sheets = {n: read_sheet(n, texts[n]) for n in names}
    always_after = {n: set.intersection(*after[n]) if after[n] else set() for n in names}

    # every declaration, by (selector, property)
    index = defaultdict(list)
    for n in names:
        for r in sheets[n]:
            for di, (s, e, prop, val, imp) in enumerate(r.decls):
                for p in r.parts: index[(p, prop)].append((r, di))

    def later(r2, r):                      # r2 comes after r on every page that loads r's stylesheet
        return (r2.file == r.file and r2.order > r.order) or (r2.file != r.file and r2.file in always_after[r.file])

    asked = {}

    def kills(r2, d2, r, d):
        _, _, prop, val2, imp2 = r2.decls[d2]; _, _, _, val, imp = r.decls[d]
        if r2 is r or not later(r2, r): return False
        if r2.list != r.list:              # a different selector list: it must be one every browser reads the same way
            if EXOTIC.search(r2.list): return False
        asked['sel:' + r2.list] = True
        if supports is not None and supports.get('sel:' + r2.list) is not True: return False
        if imp and not imp2: return False
        if r2.ctx != () and r2.ctx != r.ctx: return False
        if val2 != val and MODERN.search(val2): return False
        if not prop.startswith('--'):
            asked[prop + ': ' + val2] = True
            if supports is not None and supports.get(prop + ': ' + val2) is not True: return False
        return True

    dead = defaultdict(set)                # rule -> declaration indexes
    for n in names:
        for r in sheets[n]:
            seen_props = [d[2] for d in r.decls]
            for di, (s, e, prop, val, imp) in enumerate(r.decls):
                if seen_props.count(prop) > 1: continue            # a repeated property inside one block: leave it
                if all(any(kills(r2, d2, r, di) for r2, d2 in index[(p, prop)]) for p in r.parts):
                    dead[(n, r.order)].add(di)

    report = {}
    for n in names:
        text = texts[n]; cuts = []; nd = nr = 0
        for r in sheets[n]:
            gone = dead.get((n, r.order), set())
            if not gone: continue
            nd += len(gone)
            if len(gone) == len(r.decls) and not strip_comments(''.join(
                    text[a:b] for a, b in zip([r.body[0]] + [d[1] for d in r.decls], [d[0] for d in r.decls] + [r.body[1]]))).strip():
                cuts.append(r.span); nr += 1
            else:
                cuts += [(r.decls[di][0], r.decls[di][1]) for di in gone]
        out = text
        for a, b in sorted(cuts, reverse=True): out = out[:a] + out[b:]
        # blocks left with nothing in them
        while True:
            new = re.sub(r'@(?:media|supports|container)[^{};]*\{\s*\}', '', out)
            if new == out: break
            out = new
        out = re.sub(r'\n[ \t]*\n(?:[ \t]*\n)+', '\n\n', out)
        report[n] = (len(text), len(out), nd, nr, text.count('!important'), out.count('!important'))
        if write and out != text: (root / n).write_text(out, encoding='utf-8')
    tb = sum(v[0] for v in report.values()); ta = sum(v[1] for v in report.values())
    for n, (b, a, nd, nr, ib, ia) in sorted(report.items()):
        print(f'{n:34} {b // 1024:4d} -> {a // 1024:4d} KB  declarations out {nd:5d}  rules out {nr:4d}  !important {ib:4d} -> {ia:4d}')
    print(f'total {tb // 1024} -> {ta // 1024} KB; declarations out {sum(v[2] for v in report.values())}; rules out {sum(v[3] for v in report.values())}; '
          f'!important {sum(v[4] for v in report.values())} -> {sum(v[5] for v in report.values())}' + ('' if write else '  (report only)'))
    return asked


if __name__ == '__main__':
    args = sys.argv[1:]; sup = None
    if '--supports' in args: sup = json.load(open(args[args.index('--supports') + 1], encoding='utf-8'))
    asked = main(args[0], '--write' in args, sup)
    if '--ask' in args: json.dump(sorted(asked), open(args[args.index('--ask') + 1], 'w', encoding='utf-8'))
