#!/usr/bin/env python3
"""Clicking through, nothing should jump (1 January 2027). It walks as a reader would, by clicking: the home, "Index" in the top bar,
   each word of the Index's menu (Filmmakers, Languages, Topics, Timeline), one topic, back, one decade, Watch, About, Data Ethics,
   Resources, Saved. At each step it writes down where the words stand and how they are set (x, y, width, size, weight, colour, face) for
   every item of the top bar and of its menu, the word "Index", each word of the section's menu, the page's title and the first line of
   text under the head. Then, for each pair of steps that follow one another, it prints what changed among the things that must not:
   the top bar; the word "Index" and its menu inside the Index; the section's menu inside About. More than 1 px of movement, or any
   change of size, weight, face or number of lines, is a jump. It also prints what moved in the top 300 px while a page was loading.
   Widths 1460, 1280 and 390, in English and French. It ends with 1 when it found a jump.
   usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ SHOTS=/a/folder python3 tools/qa/click-through.py
   SHOTS is optional: one picture of the top 300 px at each step.  ONLY=fr-390 runs one of the six."""
import asyncio, json, os, re, sys, time
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
SHOTS, ONLY = os.environ.get('SHOTS', ''), os.environ.get('ONLY', '')
RUNS = [(lang, w, h) for w, h in ((1460, 900), (1280, 720), (390, 844)) for lang in ('en', 'fr')]

# the steps: a name, then how the reader gets there
WALK = [('home', None),
        ('Films', ('bar', 'indexes')),
        ('Filmmakers', ('menu', 'filmmakers')),
        ('Languages', ('menu', 'languages')),
        ('Topics', ('menu', 'themes')),
        ('Timeline', ('menu', 'timeline')),
        ('Topics again', ('menu', 'themes')),
        ('one topic', ('link', r'themes/[^/]+\.html$', 'water')),
        ('back to Topics', ('back',)),
        ('Languages again', ('menu', 'languages')),          # from Topics the word may open another page than it does from Films
        ('Timeline again', ('menu', 'timeline')),
        ('one decade', ('link', r'timeline/\d{4}s\.html$', '1990s')),
        ('Watch', ('bar', 'watch')),
        ('About', ('bar', 'about')),
        ('Data Ethics', ('menu', 'data')),
        ('Resources', ('menu', 'resources')),
        ('Saved', ('bar', 'screening'))]

# what moves in the top 300 px while a page loads (the browser's own record of layout shifts)
EARLY = """window.__moved=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries()){if(e.hadRecentInput)continue;for(const s of e.sources||[]){
 const p=s.previousRect,c=s.currentRect,n=s.node,dx=c.x-p.x,dy=c.y-p.y,el=n&&n.nodeType===1?n:n&&n.parentElement;
 if(!el||!p.width||!c.width||Math.min(p.y,c.y)>300||(Math.abs(dx)<1&&Math.abs(dy)<1))continue;
 window.__moved.push({n:el?el.tagName.toLowerCase()+(el.id?'#'+el.id:'')+(typeof el.className==='string'&&el.className.trim()?'.'+el.className.trim().split(/\\s+/).join('.'):''):'?',
  t:el?(el.textContent||'').trim().slice(0,24):'',dx:+dx.toFixed(1),dy:+dy.toFixed(1)})}}}).observe({type:'layout-shift',buffered:true})}catch(e){}"""

HELP = """
const home=document.querySelector('#atlas-home'),R=home&&home.shadowRoot?home.shadowRoot:document,
 bar=R.querySelector(R===document?'#atlas-rail':'.bar'),
 seen=e=>{if(!e||!e.getClientRects().length||(e.checkVisibility&&!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})))return false;const b=e.getBoundingClientRect();return b.width>2&&b.height>2},
 key=a=>{const h=a.getAttribute('href')||'';if(/menu=collection/.test(h))return 'playlist';if(/menu=find/.test(h))return 'search';
  const m=/#([\\w-]+)$/.exec(h);if(m)return m[1];const f=h.split('?')[0].replace(/\\/$/,'').split('/').pop();return !f||f==='.'||f==='..'?'atlas':f.replace(/\\.html$/,'')},
 opener=()=>bar&&[...bar.querySelectorAll('.menu,details>summary')].find(seen),
 popup=()=>R===document?bar&&bar.querySelector('details>div'):R.querySelector('#pages'),
 section=()=>[...document.querySelectorAll('main nav.ix-tabs,main nav.index-band,main nav.section-tabs,main nav.about-tabs')].find(seen);
"""
FIND_BAR = "k=>{" + HELP + "return [...(bar?bar.querySelectorAll('a'):[]),...(popup()?popup().querySelectorAll('a'):[])].filter(a=>key(a)===k).find(seen)||null}"
OPENER = "()=>{" + HELP + "return opener()||null}"
FIND_MENU = "k=>{" + HELP + "const n=section();return n&&[...n.querySelectorAll('a:not(.index-name)')].filter(a=>key(a)===k).find(seen)||null}"
FIND_LINK = """([re,like])=>{const all=[...document.querySelectorAll('main a[href]')].filter(a=>new RegExp(re).test(a.getAttribute('href'))&&a.getClientRects().length);
 return all.find(a=>a.getAttribute('href').includes(like))||all[0]||null}"""
MEASURE = "more=>{" + HELP + """
 const rec=(e,box)=>{const s=getComputedStyle(e),r=document.createRange();r.selectNodeContents(e);let b=r.getBoundingClientRect();
   const tops=new Set([...r.getClientRects()].filter(q=>q.width>1).map(q=>Math.round(q.top)));
   if(box||!b.width)b=(box&&e.querySelector('svg')||e).getBoundingClientRect();
   return {t:box?'':(e.textContent||'').replace(/\\s+/g,' ').trim().slice(0,40),icon:!!box,x:+b.x.toFixed(1),y:+b.y.toFixed(1),w:+b.width.toFixed(1),h:+b.height.toFixed(1),
    size:+(parseFloat(s.fontSize)*(e.currentCSSZoom||1)).toFixed(2),weight:s.fontWeight,colour:s.color,face:s.fontFamily.split(',')[0].replace(/["']/g,'').trim(),
    lines:Math.max(1,tops.size),cur:(e.closest('a,button')||e).getAttribute('aria-current')||''}},
  o={},put=(k,e,box)=>{if(seen(e))o[k]=rec(e,box)};
 if(more){const p=popup();if(p)for(const a of p.querySelectorAll('a'))put('top menu: '+key(a),a);return o}
 if(bar){put('top bar: name',bar.querySelector('.wordmark span,.mast-title span'));
  for(const a of bar.querySelectorAll(R===document?':scope>.rail-item':'nav>a'))put('top bar: '+key(a),a.querySelector('.full')||a);
  put('top bar: search',bar.querySelector('.search,.mast-search'),1);put('top bar: language',bar.querySelector('.lang span,.mast-language span'));
  put('top bar: moon',bar.querySelector('.mast-moon'),1);put('top bar: menu',opener(),1)}
 const n=section(),index=n&&!n.matches('.about-tabs'),word=[...document.querySelectorAll('main .ix-top h1,main .index-name')].find(seen);
 if(word)put('Index: the word Index',word);
 if(n)for(const a of n.querySelectorAll('a:not(.index-name)'))put((index?'Index: ':'About: ')+key(a),a);
 const h1=[...document.querySelectorAll('main h1')].find(e=>seen(e)&&!e.closest('noscript'));let foot=0;
 if(h1)o.title=rec(h1);
 for(const e of [n,word,h1])if(seen(e))foot=Math.max(foot,e.getBoundingClientRect().bottom);
 if(!foot&&bar)foot=bar.getBoundingClientRect().bottom;
 const main=document.querySelector('main');
 if(main){const w=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);let t;
  while(t=w.nextNode()){const p=t.parentElement;if(!t.nodeValue.trim()||!p||p.closest('nav,h1,script,style,noscript,template,select,[hidden],.visually-hidden,.ix-top')||!seen(p))continue;
   const r=document.createRange();r.selectNodeContents(t);const q=[...r.getClientRects()].find(q=>q.width>1&&q.height>1);if(!q||q.top<foot-2)continue;
   const s=getComputedStyle(p);o.text={t:t.nodeValue.replace(/\\s+/g,' ').trim().slice(0,40),x:+q.x.toFixed(1),y:+q.y.toFixed(1),w:+q.width.toFixed(1),
    size:+(parseFloat(s.fontSize)*(p.currentCSSZoom||1)).toFixed(2),weight:s.fontWeight,colour:s.color,face:s.fontFamily.split(',')[0].replace(/["']/g,'').trim(),lines:1,cur:''};break}}
 return o}"""

FIXED = ('top bar: ', 'top menu: ', 'Index: ', 'About: ')   # the things that must not change from one step to the next


def differences(a, b):
    """What changed between two steps, as (size of the jump in px, item, words). Colour is not a jump; it is returned apart,
       and only for a word that is the page in hand on both pages or on neither."""
    jumps, colours = [], []
    for group in FIXED:
        ka, kb = [k for k in a if k.startswith(group)], [k for k in b if k.startswith(group)]
        if not ka or not kb: continue                       # the group is not on both pages (leaving the Index, entering About)
        for k in dict.fromkeys(ka + kb):
            x, y = a.get(k), b.get(k)
            if not x or not y:
                jumps.append((999, k, 'is gone' if x else 'is new')); continue
            said, big = [], 0
            icon = x.get('icon') or y.get('icon')           # a drawing: its box, not its type
            for f in ('x', 'y', 'w') + (('h',) if icon else ()):
                d = y[f] - x[f]
                if abs(d) > 1: said.append(f"{ {'w': 'width', 'h': 'height'}.get(f, f)} {x[f]:g}→{y[f]:g} ({d:+.1f})"); big = max(big, abs(d))
            if not icon and abs(y['size'] - x['size']) > .01: said.append(f"size {x['size']:g}→{y['size']:g}"); big = max(big, abs(y['size'] - x['size']))
            for f in () if icon else ('weight', 'face', 'lines'):
                if x[f] != y[f]: said.append(f"{f} {x[f]}→{y[f]}"); big = max(big, .5)
            if said: jumps.append((big, k, ', '.join(said) + (f" [{x['t']}]" if x['t'] else '')))
            if not icon and x['colour'] != y['colour'] and x['cur'] == y['cur']: colours.append((k, f"{x['colour']}→{y['colour']}"))
    return jumps, colours


async def walk(b, lang, w, h, out):
    label = f'{lang}-{w}'
    c = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce')
    await c.route('**/*', lambda r: r.continue_() if r.request.url.startswith((BASE, 'data:', 'blob:')) else r.abort())
    await c.add_init_script("try{localStorage.setItem('atlas-ui-lang','%s')}catch(e){};%s" % (lang, EARLY))
    g = await c.new_page(); g.set_default_timeout(60000); steps = []

    async def el(js, arg=None):
        return (await g.evaluate_handle(js, arg)).as_element()

    async def settle():
        await g.wait_for_load_state('load')
        if await g.evaluate("!!document.querySelector('#atlas-home')"):
            await g.wait_for_function("document.documentElement.dataset.atlasHome==='ready'&&!document.querySelector('#atlas-early')")
        if await g.evaluate("!!document.querySelector('#ix-app')"):
            try: await g.wait_for_selector('.ix-row,.ix-card', timeout=30000)
            except Exception: pass
        await g.evaluate('document.fonts.ready'); await g.mouse.move(2, h - 2)
        moved = await g.evaluate('(()=>{const m=window.__moved||[];window.__moved=[];return m})()')
        scrolled = await g.evaluate('Math.round(scrollY)')
        if scrolled: await g.evaluate('scrollTo(0,0)')
        last = None
        for _ in range(12):                                  # until two readings agree
            await g.wait_for_timeout(220); now = await g.evaluate(MEASURE, False)
            if now == last: break
            last = now
        moved += await g.evaluate('(()=>{const m=window.__moved||[];window.__moved=[];return m})()')
        return now, moved, scrolled

    async def top_menu():
        """Open the bar's menu, read its words, close it."""
        try:
            o = await el(OPENER)
            if not o: return {}
            await o.click(); await g.wait_for_timeout(200); items = await g.evaluate(MEASURE, True)
            await (await el(OPENER)).click(); await g.wait_for_timeout(120); await g.mouse.move(2, h - 2)
            return items
        except Exception as e:
            return {'top menu: could not be opened': {'t': str(e)[:40], 'x': 0, 'y': 0, 'w': 0, 'h': 0, 'size': 0, 'weight': '', 'colour': '', 'face': '', 'lines': 1, 'cur': ''}}

    for n, (name, how) in enumerate(WALK, 1):
        before = g.url
        try:
            if how is None:
                await g.goto(BASE + 'index.html')
            elif how[0] == 'back':
                await g.go_back(wait_until='load')
            else:
                if how[0] == 'bar':
                    a = await el(FIND_BAR, how[1])
                    if not a:                                # a phone, or Saved: the word is in the bar's menu
                        await (await el(OPENER)).click(); await g.wait_for_timeout(200); a = await el(FIND_BAR, how[1])
                elif how[0] == 'menu': a = await el(FIND_MENU, how[1])
                else: a = await el(FIND_LINK, [how[1], how[2]])
                assert a, 'no such word to click'
                await a.click(); await g.wait_for_url(lambda u: u != before, wait_until='load', timeout=30000)
            items, moved, scrolled = await settle()
            items.update(await top_menu())
        except Exception as e:
            out.append(f'{label}: the walk stopped at step {n}, {name}: {str(e).splitlines()[0][:160]}'); break
        steps.append({'name': name, 'url': g.url[len(BASE):] or './', 'items': items, 'moved': moved, 'scrolled': scrolled})
        if SHOTS:
            await g.screenshot(path=f"{SHOTS}/{label}-{n:02d}-{name.replace(' ', '-').lower()}.png", clip={'x': 0, 'y': 0, 'width': w, 'height': 300})
    await c.close()
    return label, steps


def report(label, steps, out, every, tints, loading):
    out.append(f'\n== {label}')
    for n, s in enumerate(steps, 1):
        t, x = s['items'].get('title'), s['items'].get('text')
        out.append(f"{n:2d} {s['name']:<15} {s['url']:<28} title " + (f"{t['size']:g}px {t['weight']} {t['face']} at {t['x']:g},{t['y']:g}" + (f" on {t['lines']} lines" if t['lines'] > 1 else '') + f" [{t['t']}]" if t else 'none')
                   + ' | first text ' + (f"{x['size']:g}px at {x['x']:g},{x['y']:g} [{x['t'][:28]}]" if x else 'none') + (f" | opened {s['scrolled']}px down" if s['scrolled'] and not s['name'].startswith('back') else ''))
    for a, b in zip(steps, steps[1:]):
        pair = f"{a['name']} → {b['name']}"
        jumps, colours = differences(a['items'], b['items'])
        if not jumps: out.append(f'{pair}: nothing jumped')
        for big, k, said in sorted(jumps, key=lambda j: -j[0]):
            out.append(f'{pair}: {k}: {said}'); every.append((big, pair, k, said, label))
        for k, said in colours: tints.append((pair, k, said, label))
    for s in steps:
        for m in s['moved']: loading.append((abs(m['dx']) + abs(m['dy']), f"{m['n'][:50]} [{m['t']}]", f"{m['dx']:+g},{m['dy']:+g}", s['name'], label))


async def main():
    start, out, every, tints, loading = time.time(), [], [], [], []
    runs = [r for r in RUNS if not ONLY or ONLY == f'{r[0]}-{r[1]}']
    if SHOTS: os.makedirs(SHOTS, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        three = asyncio.Semaphore(3)
        async def one(r):
            async with three: return await walk(b, *r, out)
        done = await asyncio.gather(*(one(r) for r in runs))
        await b.close()
    stopped = list(out)
    for label, steps in done: report(label, steps, out, every, tints, loading)
    # the same jump in several windows is said once, with the largest reading
    seen = {}
    for big, pair, k, said, label in every:
        e = seen.setdefault((pair, k), [0, '', '', []]); e[3].append(label)
        if big > e[0]: e[0], e[1], e[2] = big, said, label
    out.append(f'\n== Jumps, largest first ({len(seen)} over {len(done)} walks of {len(WALK)} steps)')
    for (pair, k), (big, said, label, where) in sorted(seen.items(), key=lambda i: -i[1][0]):
        out.append(f"{pair} | {k} | {said} | {label}" + (f" (also {', '.join(x for x in where if x != label)})" if len(where) > 1 else ''))
    out.append('\n== Colour changed (not counted as a jump)'); said = {}
    for pair, k, c, label in tints: said.setdefault((pair, k.split(': ')[0], c), []).append(label)
    for (pair, group, c), where in said.items(): out.append(f"{pair} | {group} | {c} | {', '.join(dict.fromkeys(where))}")
    out.append('\n== Moved in the top 300 px while a page was loading, largest first'); said = {}
    for big, what, by, step, label in loading:
        e = said.setdefault(what, [0, '', [], []])
        if big > e[0]: e[0], e[1] = big, by
        e[2].append(step); e[3].append(label)
    for what, (big, by, where, labels) in sorted(said.items(), key=lambda i: -i[1][0]):
        out.append(f"{what} | {by} | on {', '.join(dict.fromkeys(where))} | {', '.join(dict.fromkeys(labels))}")
    print('\n'.join(out)); print(f'\nclick-through: {len(seen)} jumps, {time.time() - start:.0f} s')
    sys.exit(1 if seen or stopped else 0)

asyncio.run(main())
