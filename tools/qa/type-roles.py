#!/usr/bin/env python3
"""Every size of type, by role (1 January 2027). It changes nothing and asserts nothing: it prints the facts.
For each kind of page, and the home in five states, at 1460, 1280 and 390 px wide, it walks every visible piece of text
(the home's is inside #atlas-home's shadow root; form fields and words drawn by ::before/::after count too) and records the
element's role (tag and first class, and its nearest named container), the size as drawn (the computed font-size times any
CSS zoom, as on the home's frame), the face, weight, style and colour, and the rule that sets the size.
It prints 1. one table, role -> the sizes it takes across pages; 2. the same kind of thing at different sizes on different
pages; 3. everything under 14 px; 4. every size that is a stray fraction.

usage, from the repository, with the built beta served (about 3 minutes):
  ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/type-roles.py > type-roles.txt
  --save raw.json keeps every record; --load raw.json prints the tables again from a saved run, without a browser."""
import asyncio, json, os, re, sys, time
from collections import defaultdict

BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
WIDTHS = ((1460, 900), (1280, 720), (390, 844))
HOME = ['', '?menu=collection', '?land=LAND-36681', '?menu=find', '?themes=%5B%22Water%22%5D']
PAGES = HOME + ['indexes.html', 'languages.html', 'themes.html', 'themes/water.html', 'timeline.html', 'timeline/1990s.html',
                'watch.html', 'screening.html', 'about.html', 'data.html', 'resources.html', 'corrections.html', 'map-sources.html',
                'film/FILM-0227.html', 'maker/DIR-0292.html', 'maker/index.html']
NAMES = {'': 'home', '?menu=collection': 'home:playlist', '?land=LAND-36681': 'home:land', '?menu=find': 'home:search',
         '?themes=%5B%22Water%22%5D': 'home:topic'}
SCALE = 'tonight: page title 44 (30 under 901 px) · section menu 20 (13.5 to 16 on a phone) · top bar 16 · text 18 · small 15 · least 14'

# The kind of thing a piece of text is, from its path (itself, then its ancestors, each as tag#id.class.class). First match wins.
KINDS = [
    ('sign', r'^(?!)'),   # a piece of text with no letter or digit (× − + → · / ,), or the initial that stands for a missing still
    ('foot', r'(^| < )footer\b'),
    ('top bar', r'\.atlas-mast\b'),
    ('name on the globe', r' < div\.labels\b'),
    ('page title', r'^(\w+ < )*h1\b|^(\w+ < )*h2\.view-name\b|^h2 < div\.drawerTop\b|^a\.index-name\b'),
    ('section menu', r' < nav[#\w-]*\.(ix-tabs|about-tabs|section-tabs)\b|^button[#\w-]* < div\.tabs < main'),
    ('form', r' < form\b'),
    ('filter menu', r'^(input|select)\b|\.ix-select\b|\.ix-q\b|\.facet-bar\b|(^| < )button\.filter\b|\.ix-views\b|\.ix-filtertoggle\b'
                    r'| < div\.seg\b| < nav[#\w-]*\.(ix-az|az)\b| < div\.tabs\b| < div\.ix-head\b'),
    ('count', r'^(\w+ < )?(p\.ix-count|a\.count|span\.total|span\.n|span\.count|span\.at|span\.v)\b|^small < button < li < ul < section\.places'
              r'|^span < p\.view-facts|^p\.codes\b|^small < (summary|h2)\b|^span#tl-n\b|^b < \w+ < nav\.bars'),
    ('caption', r'(^| < )figcaption\b|^p\.credit\b| < div\.tl-stills\b|^p\.strip-key\b'),
    ('title in a list', r'^(\w+ < )*a\.ix-t\b|^span < (button|a) < div\.(reel|results)\b|^a < p\.t\b|^a < span < li < ol < section\.also|^a < p\.ft\b'
                        r'|^cite < a\.film-link|^a\.t < span < li|^a < li[\w.#-]* < ul\.dir\b|^span\.nm\b'),
    ('line in a list', r'\.ix-(m|n|by|blank)\b|^(\w+ < )*small < (\w+ < )?(button|a) < div\.(reel|results)\b|(^| < )p\.by < div\.(q-text|meta)\b|^small < p\.(t|ft)\b'
                       r'| < ol\.films\b| < ol\.tl\b| < ul\.dir\b| < li < ol < section\.also|^span\.(by|yr)\b'),
    ('button', r'^(\w+ < )?button\b|^a[\w.-]*\.btn\b|^a[\w.#-]* < \w+\.[\w.-]*(actions|cta)\b|^a\.watch'),
    ('line under a title', r'(^| < )span\.(maker|meta)\b|p\.view-facts\b|ul\.people\b|^(\w+ < )*(dt|dd)\b|p\.crumb\b|p\.who\b|p\.lands\b|p\.lede|p\.eyebrow\b'
                           r'|(^| < )p\.by < div\.now-(row|cap)\b|p\.themes < div\.told|div\.themes < article'),
    ('heading', r'^(\w+ < )*h[2-6]\b|^(\w+ < )*summary\b'),
    ('text', r''),
]
CHECKED = [k for k, _ in KINDS if k not in ('sign', 'name on the globe', 'form')]

WALK = r"""()=>{
 const out={},where=new Map(),LETTER=/[\p{L}\p{N}]/u,SIZED=new Set(['H1','H2','H3','H4','H5','H6','SMALL','BUTTON','INPUT','SELECT','TEXTAREA','SUB','SUP','CODE','PRE','KBD','OPTION','BIG']);
 const par=e=>e.parentElement||(e.getRootNode()&&e.getRootNode().host)||null;
 const nm=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.classList.length?'.'+[...e.classList].join('.'):'');
 const path=e=>{const p=[];for(;e&&e!==document.body&&e!==document.documentElement;e=par(e))p.push(nm(e));return p.join(' < ')};
 // the rules that set a font-size, in the order the page gives them
 const sets=new Map();let order=0;
 const spec=s=>{s=s.replace(/:where\((?:[^()]|\([^()]*\))*\)/g,'').replace(/::[\w-]+/g,' x');
  return (s.match(/#[\w-]+/g)||[]).length*1e4+(s.match(/\.[\w-]+|\[[^\]]*\]|:(?!is\(|not\(|has\()[\w-]+/g)||[]).length*100+(s.replace(/[#.][\w-]+|\[[^\]]*\]|:[\w-]+/g,' ').match(/(^|[\s>+~(,])[a-zA-Z][\w-]*/g)||[]).length};
 const split=s=>{const o=[];let d=0,c='';for(const ch of s){if(ch==='('||ch==='[')d++;if(ch===')'||ch===']')d--;if(ch===','&&!d){o.push(c.trim());c=''}else c+=ch}o.push(c.trim());return o};
 const gather=(root,rules,file,media)=>{for(const r of rules){
   if(r.type===1){const v=r.style.getPropertyValue('font-size')||(r.style.getPropertyValue('font')&&'font: '+r.style.getPropertyValue('font'));if(v)sets.get(root).push({parts:split(r.selectorText),sel:r.selectorText,v,imp:r.style.getPropertyPriority('font-size')?1:0,file,media,order:order++});
    if(r.cssRules&&r.cssRules.length)gather(root,r.cssRules,file,media)}
   else if(r.type===3){try{gather(root,r.styleSheet.cssRules,r.href.split('/').pop().split('?')[0],media)}catch(e){}}
   else if(r.type===4){let on=true;try{on=matchMedia(r.conditionText).matches}catch(e){}if(on)gather(root,r.cssRules,file,(media?media+' and ':'')+r.conditionText)}
   else if(r.cssRules)gather(root,r.cssRules,file,media)}};
 const rulesOf=root=>{if(sets.has(root))return sets.get(root);sets.set(root,[]);
  for(const s of [...root.styleSheets,...(root.adoptedStyleSheets||[])]){let rules;try{rules=s.cssRules}catch(e){continue}
   gather(root,rules,s.href?s.href.split('/').pop().split('?')[0]:(root===document?'the page\'s own <style>':'the home\'s own style'),'')}
  return sets.get(root)};
 const source=e=>{for(let x=e;x&&x!==document.documentElement;x=par(x)){
   if(where.has(x))return where.get(x);
   let best=null;for(const r of rulesOf(x.getRootNode())){let s=-1;for(const p of r.parts){try{if(x.matches(p))s=Math.max(s,spec(p))}catch(e){}}
    if(s>=0&&(!best||r.imp>best.imp||(r.imp===best.imp&&(s>best.s||(s===best.s&&r.order>best.order)))))best={...r,s}}
   if(x.style&&x.style.fontSize&&!(best&&best.imp))return 'style="" on '+nm(x).slice(0,40)+' {'+x.style.fontSize+'}';
   if(best&&/^(inherit|1em|100%|font: inherit)$/.test(best.v))continue;
   if(best){const t=best.file+': '+best.sel.replace(/\s+/g,' ').slice(0,110)+' {'+best.v+(best.imp?' !important':'')+'}'+(best.media?' @media '+best.media:'');where.set(x,t);return t}
   if(SIZED.has(x.tagName))return 'no rule: the browser\'s own size for <'+x.tagName.toLowerCase()+'>'}
  return 'inherited from the page'};
 const clipped=e=>{for(let x=e,i=0;x&&i<4;x=x.parentElement,i++){const c=getComputedStyle(x);
   if(c.position==='absolute'&&(c.clip!=='auto'||c.clipPath.startsWith('inset(50%'))&&x.offsetWidth<=2)return true}return false};
 const add=(e,text,box,pseudo)=>{if(box.width<2||box.height<2||box.right<=0||box.left>=innerWidth)return;
  const c=getComputedStyle(e,pseudo||null),z=e.currentCSSZoom||1,set=parseFloat(c.fontSize),px=Math.round(set*z*100)/100;
  const p=path(e),sign=LETTER.test(text)?0:1,k=[p,pseudo||'',sign,px,c.fontFamily.split(',')[0].replace(/"/g,''),c.fontWeight,c.fontStyle,c.textTransform==='uppercase'?1:0,c.color].join('|');
  if(out[k]){out[k].n++;return}
  out[k]={path:p+(pseudo||''),px,set:Math.round(set*100)/100,zoom:Math.round(z*1000)/1000,face:c.fontFamily.split(',')[0].replace(/"/g,''),weight:c.fontWeight,style:c.fontStyle,
   caps:c.textTransform==='uppercase'?1:0,colour:c.color,sign,n:1,text:text.trim().replace(/\s+/g,' ').slice(0,36),y:Math.round(box.top+scrollY),where:pseudo?'':source(e)}};
 const seen=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})&&!clipped(e);
 const walk=root=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const e=n.parentElement;if(!e||!n.data.trim()||e.closest('script,style,noscript,template,option,svg title,svg desc')||!seen(e))continue;
   const r=document.createRange();r.selectNodeContents(n);add(e,n.data,r.getBoundingClientRect())}
  for(const e of root.querySelectorAll('*')){
   if(e.shadowRoot){walk(e.shadowRoot);continue}
   if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)){if(/^(hidden|checkbox|radio|range|file|color)$/.test(e.type)||!seen(e))continue;
    const t=e.tagName==='SELECT'?(e.selectedOptions[0]||{}).textContent||'':e.value||e.placeholder||'';if(t.trim())add(e,t,e.getBoundingClientRect());continue}
   for(const ps of ['::before','::after']){const c=getComputedStyle(e,ps).content;
    if(c&&c!=='none'&&c!=='normal'&&c[0]==='"'&&LETTER.test(c)&&seen(e))add(e,c.slice(1,-1),e.getBoundingClientRect(),ps)}}};
 walk(document.body);return Object.values(out)}"""


async def collect():
    from playwright.async_api import async_playwright
    rows, origin = [], BASE.split('/beta')[0]
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for w, h in WIDTHS:
            c = await browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce', has_touch=w < 600, is_mobile=w < 600)
            await c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
            g = await c.new_page(); g.set_default_timeout(90000)
            for u in PAGES:
                await g.goto('about:blank'); await g.goto(BASE + (u if u.endswith('.html') else 'index.html' + u), wait_until='load')
                if u in HOME:
                    await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
                elif u == 'indexes.html':
                    await g.wait_for_selector('.ix-row,.ix-card')
                await g.evaluate('document.fonts.ready'); await g.wait_for_timeout(700)
                for r in await g.evaluate(WALK):
                    r.update(page=NAMES.get(u, u[:-5] if u.endswith('.html') else u), width=w); rows.append(r)
                print(f'  read {w} {NAMES.get(u, u)}', file=sys.stderr, flush=True)
            await c.close()
        await browser.close()
    return rows


def role(path):
    """tag and first class, and the nearest ancestor with a name of its own: a class, an id that is a word, or a landmark tag.
    A plain heading, button or caption on the way is kept, so that a link inside a title reads  a < h1 < article."""
    parts = path.split(' < ')
    short = lambda s, ids=False: re.sub(r'[A-Z]{3,4}-\d+', '*', re.match(r'[\w-]+(?:\.[\w-]+)?', re.sub(r'#[^.: ]+', '', s)).group(0)
                                       + (re.search(r'#[A-Za-z-]+$', s).group(0) if ids and '.' not in s and re.search(r'#[A-Za-z-]+$', s) else ''))
    me, between = short(parts[0]) + ('::' + parts[0].rsplit('::', 1)[1] if '::' in parts[0] else ''), ''
    for a in parts[1:]:
        if '.' in a or re.search(r'#[A-Za-z-]+$', a) or re.match(r'(main|nav|header|footer|aside|article|section|figure|form|dl|table)\b', a):
            return me + between + ' < ' + short(a, True)
        if not between and re.match(r'(h[1-6]|button|summary|figcaption|label|small)\b', a): between = ' < ' + short(a)
    return me + between + ' < page'


def kind(r):
    if r.get('sign') or re.search(r'(^| < )(span|div)\.(initial|noimg)\b', r['path']): return 'sign'
    path = re.sub(r'#[^. <:]+(?=\.)', '', r['path'])   # an id beside a class is left out: the class names the thing
    return next(k for k, rx in KINDS if re.search(rx.replace(r'\w+ < ', r'[\w.#:-]+ < '), path))


def num(x):
    return ('%.2f' % x).rstrip('0').rstrip('.')


def pages(ps):
    ps = sorted(set(ps), key=lambda s: (not s.startswith('home'), s))
    return ', '.join(ps) if len(ps) <= 7 else ', '.join(ps[:6]) + f' and {len(ps) - 6} more'


def face(rs):
    return ', '.join(sorted({f"{r['face']} {r['weight']}" + (' italic' if r['style'] == 'italic' else '') + (' CAPS' if r['caps'] else '') for r in rs}))


def report(rows):
    out = []
    say = out.append
    widths = [w for w, _ in WIDTHS]
    for r in rows:
        r['role'], r['kind'] = role(r['path']), kind(r)
    per = lambda rs, fmt=num: '   '.join(f'{w}: ' + ' / '.join(fmt(x) for x in sorted({r['px'] for r in rs if r['width'] == w}, reverse=True))
                                        for w in widths if any(r['width'] == w for r in rs))
    seen_pages = sorted({r['page'] for r in rows})
    say(f'TYPE BY ROLE   {BASE}   {len(seen_pages)} pages and states   windows ' + ', '.join(f'{w}×{h}' for w, h in WIDTHS) + f'   {len(rows)} records')
    say(SCALE)
    zoom = {w: sorted({r['zoom'] for r in rows if r['width'] == w and r['zoom'] != 1}) for w in widths}
    say('Sizes are as drawn, in CSS px: the computed font-size times any CSS zoom. The home draws its frame through a zoom: '
        + '; '.join(f'{w}: ×{" ×".join(map(str, z))}' if z else f'{w}: none' for w, z in zoom.items()) + '. Its top bar is outside the frame.')
    say('"←" gives the rule that sets the size, as the page reads it: file, selector, {declared value}. Find the line with grep.')

    # 1. role -> sizes
    say('\n\n1. ROLE -> THE SIZES IT TAKES ACROSS PAGES\n')
    by = defaultdict(list)
    for r in rows: by[(r['kind'], r['role'])].append(r)
    say(f'{"kind":<20}{"role < nearest named container":<46}{"1460":<18}{"1280":<18}{"390":<18}face and weight; colours; pages; a sample  ←  the rule')
    order = {k: i for i, (k, _) in enumerate(KINDS)}
    for (k, ro), rs in sorted(by.items(), key=lambda kv: (order[kv[0][0]], -max(r['px'] for r in kv[1]), kv[0][1])):
        cols = [' / '.join(num(x) for x in sorted({r['px'] for r in rs if r['width'] == w}, reverse=True)) or '–' for w in widths]
        colours = ' '.join(sorted({'#%02x%02x%02x' % tuple(int(float(v)) for v in re.findall(r'[\d.]+', r['colour'])[:3]) for r in rs}))
        big = max(rs, key=lambda r: (r['width'], r['n']))
        where = sorted({r['where'] for r in rs if r['where']}, key=lambda s: -sum(1 for r in rs if r['where'] == s))
        say(f'{k:<20}{ro[:45]:<46}{cols[0][:17]:<18}{cols[1][:17]:<18}{cols[2][:17]:<18}{face(rs)}; {colours}; {pages(r["page"] for r in rs)}; "{big["text"]}"  ←  '
            + (where[0] + (f' (and {len(where) - 1} more)' if len(where) > 1 else '') if where else 'CSS content'))

    # 2. the same kind of thing at different sizes
    say('\n\n2. THE SAME KIND OF THING AT DIFFERENT SIZES ON DIFFERENT PAGES\n')
    for k in CHECKED:
        for i, w in enumerate(widths):
            sizes = sorted({r['px'] for r in rows if r['kind'] == k and r['width'] == w}, reverse=True)
            say(f'{k if not i else "":<20}{w:<6}{len(sizes):>2} size{"s" if len(sizes) != 1 else " "}   ' + ' / '.join(num(x) for x in sizes))
    say('\nEach size, the pages it is on, the roles that carry it and the rule that sets it:')
    for k in CHECKED:
        ks = [r for r in rows if r['kind'] == k]
        say(f'\n{k.upper()}')
        for w in widths:
            sizes = defaultdict(list)
            for r in ks:
                if r['width'] == w: sizes[r['px']].append(r)
            say(f'  {w}: {len(sizes)} size{"s" if len(sizes) != 1 else ", one everywhere"}')
            for px, rs in sorted(sizes.items(), reverse=True):
                say(f'    {num(px):>6}  {pages(r["page"] for r in rs)}   [{face(rs)}]')
                roles = defaultdict(list)
                for r in rs: roles[(r['role'], r['where'])].append(r)
                for (ro, wh), rr in sorted(roles.items(), key=lambda kv: (-len({r['page'] for r in kv[1]}), kv[0]))[:5]:
                    z = f' (set {num(rr[0]["set"])} × {rr[0]["zoom"]})' if rr[0]['zoom'] != 1 else ''
                    say(f'            {ro}  "{rr[0]["text"]}"{z}  ←  {wh or "CSS content"}')
                if len(roles) > 5: say(f'            and {len(roles) - 5} more (table 1)')

    # 3. under 14
    say('\n\n3. UNDER 14 PX AS DRAWN (signs apart)\n')
    small = defaultdict(list)
    for r in rows:
        if r['px'] < 13.995 and r['kind'] != 'sign': small[(r['kind'], r['role'], r['caps'])].append(r)
    if not small: say('  nothing')
    for (k, ro, caps), rs in sorted(small.items(), key=lambda kv: (min(r['px'] for r in kv[1]), kv[0])):
        say(f'  {per(rs):<46}  {"CAPS " if caps else ""}{ro}  [{k}]  {pages(r["page"] for r in rs)}  "{rs[0]["text"]}"  ←  {rs[0]["where"] or "CSS content"}')

    # 4. stray fractions
    say('\n\n4. STRAY FRACTIONS (a size drawn that is neither a whole number nor a half)\n')
    stray = lambda x: abs(x * 2 - round(x * 2)) > 0.011
    say('  a. Set whole, drawn as a fraction by the home frame\'s zoom')
    for w in widths:
        got = [r for r in rows if r['width'] == w and r['zoom'] != 1 and stray(r['px']) and not stray(r['set'])]
        if got: say(f'    {w}: {len({r["role"] for r in got})} roles on the home, for example ' + ', '.join(
            f'{num(s)} drawn {num(p)}' for s, p in sorted({(r["set"], r["px"]) for r in got}, reverse=True)[:8]))
    say('  b. Set as a fraction (an em, a percentage, a vw, a clamp that lands between, or the browser\'s own size)')
    got = defaultdict(list)
    for r in rows:
        if stray(r['px']) and r['kind'] != 'sign' and (r['zoom'] == 1 or stray(r['set'])): got[(r['kind'], r['role'], r['where'])].append(r)
    for (k, ro, wh), rs in sorted(got.items(), key=lambda kv: (order[kv[0][0]], kv[0][1])):
        say(f'    {per(rs):<46}  {ro}  [{k}]  {pages(r["page"] for r in rs)}  "{rs[0]["text"]}"  ←  {wh or "CSS content"}')
    return '\n'.join(out)


def main():
    a, t = sys.argv[1:], time.time()
    if '--load' in a:
        rows = json.load(open(a[a.index('--load') + 1]))
    else:
        rows = asyncio.run(collect())
        if '--save' in a: json.dump(rows, open(a[a.index('--save') + 1], 'w'))
    print(report(rows))
    print(f'{round(time.time() - t)} s', file=sys.stderr)


main()
