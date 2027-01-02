#!/usr/bin/env python3
"""Watch's shelves: one shelf of short films, one of music videos, rows that end on the page's right margin, the old addresses, the spaces between shelves, and type no smaller than 14 px.
   usage: ATLAS_QA_BASE=http://127.0.0.1:8765/beta/ python3 tools/qa/watch-shelves.py"""
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('ATLAS_QA_BASE', 'http://127.0.0.1:8765/beta/').rstrip('/') + '/'
SIZES = """()=>{const S=['.lede','#now-by','#now-ways','.now-acts .btn','#queue-h','.q-text .t','.q-text .t small','.q-text .by','.seg button','#q','#theme','.shelf h2','.shelf-head .n','.shelf-head .all',
  '.card .t','.card .t small','.card .by','.more-tile','.places button','.places small'],o={};
 for(const s of S){const e=[...document.querySelectorAll(s)].find(e=>e.getClientRects().length);if(e)o[s]=parseFloat(getComputedStyle(e).fontSize);}return o;}"""
SHELVES = """()=>{const r=e=>e.getBoundingClientRect(),t=document.querySelector('#tools'),W=document.documentElement.clientWidth;
 scrollTo(0,r(document.querySelector('#browse')).top+scrollY-r(t).bottom+r(t).top-parseFloat(getComputedStyle(t).top));
 const rows=[...document.querySelectorAll('.shelf')].map(s=>{const cs=[...s.querySelectorAll('.card')],p=r(cs[0].querySelector('.pic')),tr=r(s.querySelector('.track')),seen=cs.filter(c=>r(c).left<tr.right);
  return {title:s.querySelector('h2').textContent,n:+s.querySelector('.n').textContent.replace(/\D/g,''),head:r(s.querySelector('h2')).top,still:p.top,left:p.left,gap:r(cs[1]).left-r(cs[0]).right,right:tr.right,all:r(s.querySelector('.all')).right,
   above:r(s.querySelector('h2')).top-r(s).top,under:r(s).bottom-Math.max(...cs.map(c=>r(c).bottom)),toStill:p.top-r(s.querySelector('h2')).bottom,
   end:Math.max(...seen.map(c=>r(c.querySelector('.meta')).bottom)),over:seen.filter(c=>r(c.querySelector('.t')).bottom>r(c.querySelector('.by')).top+parseFloat(getComputedStyle(c.querySelector('.by')).paddingTop)+1).length,
   two:seen.some(c=>{const t=c.querySelector('.t');return t.clientHeight>=2*parseFloat(getComputedStyle(t).lineHeight)-1})};});
 return {rows,W,H:innerHeight,wide:document.documentElement.scrollWidth,bar:r(t).bottom,edge:r(document.querySelector('.seg')).left};}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-proxy-server'])
        async def page(w, h, tail, **kw):
            c = await b.new_context(viewport={'width': w, 'height': h}, **kw)
            await c.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
            g = await c.new_page(); g.errors = []; g.on('pageerror', lambda e: g.errors.append(str(e)))
            await g.goto(BASE + 'watch.html' + tail, wait_until='load', timeout=90000)
            await g.wait_for_selector('#now-title a', timeout=30000); await g.wait_for_timeout(600)
            return g
        # John's window: one shelf of short films, second on the page, holding every short film
        g = await page(1460, 900, '#FILM-4101')
        want = await g.evaluate("()=>({short:ATLAS_WATCH.films.filter(f=>f.len==='S').length,brief:ATLAS_WATCH.films.filter(f=>f.brief).length,out:ATLAS_WATCH.films.filter(f=>f.brief&&f.len!=='S').length})")
        assert want['out'] == 0, want
        v = await g.evaluate(SHELVES); rows = v['rows']; titles = [r['title'] for r in rows]
        assert titles[1] == 'Short films' and titles.count('Short films') == 1 and 'Under ten minutes' not in titles, titles
        assert rows[1]['n'] == want['short'] > want['brief'] > 0, (rows[1]['n'], want)
        # two whole shelves and the start of a third under the search line; the row starts on the page's left margin and is cut on its right one, where See all ends
        assert rows[0]['head'] >= v['bar'] - 1 and rows[1]['end'] <= v['H'] and rows[2]['still'] < v['H'] - 60, (v['bar'], rows[:3])
        # between the credits of one shelf and the heading of the next: 39.5 px before 1 January 2027; heading to stills: 23
        assert all(20 <= r['above'] + r['under'] <= 30 and 10 <= r['toStill'] <= 18 for r in rows), rows
        assert all(abs(r['left'] - v['edge']) <= 1 and abs(r['right'] - r['all']) <= .5 and r['right'] < v['W'] - 30 and 10 <= r['gap'] <= 14 and not r['over'] for r in rows), rows
        assert any(r['two'] for r in rows) and v['wide'] == v['W']
        sizes = await g.evaluate(SIZES)
        assert len(sizes) == 20 and min(sizes.values()) >= 14, sizes
        print('SHELVES', titles[:4], rows[1]['n'], 'between', round(rows[1]['above'] + rows[0]['under'], 1), 'type from', min(sizes.values()))
        # music videos have a shelf of their own after the feature films; See all opens them through the genre menu
        music = await g.evaluate("()=>ATLAS_WATCH.films.filter(f=>(f.fx||'').split(' · ').includes('Music Video')).length")
        assert titles[2:4] == ['Feature films', 'Music videos'] and rows[3]['n'] == music > 2, (titles, rows[3]['n'], music)
        # the row is cut on the right margin at every laptop width, it still scrolls (wheel and keyboard), and its last card comes whole into view
        for w in (1460, 1280, 1024):
            await g.set_viewport_size({'width': w, 'height': 900}); await g.wait_for_timeout(300)
            e = await g.evaluate("""()=>{const r=e=>e.getBoundingClientRect(),s=document.querySelector('.shelf'),t=s.querySelector('.track');t.scrollLeft=0;
              return {left:r(t).left,h2:r(s.querySelector('h2')).left,right:r(t).right,all:r(s.querySelector('.all')).right,W:document.documentElement.clientWidth}}""")
            assert abs(e['right'] - e['all']) <= .5 and abs(e['left'] - e['h2']) <= .5 and e['W'] - e['right'] > 30, (w, e)
            box = await g.locator('.shelf .track').first.bounding_box(); await g.evaluate("document.activeElement.blur()")
            await g.mouse.move(box['x'] + 300, box['y'] + 60); await g.mouse.wheel(500, 0); await g.wait_for_timeout(700)
            assert await g.evaluate("document.querySelector('.shelf .track').scrollLeft") > 200, w
            await g.locator('.shelf .track > li:last-child button').first.focus(); await g.wait_for_timeout(700)
            end = await g.evaluate("()=>{const r=e=>e.getBoundingClientRect(),t=document.querySelector('.shelf .track');return [r(t.lastElementChild).left-r(t).left,r(t).right-r(t.lastElementChild).right,document.documentElement.scrollWidth-document.documentElement.clientWidth]}")
            assert end[0] > 0 and -.5 <= end[1] <= .5 and end[2] == 0, (w, end)
            print('ROW', w, 'ends at', e['right'], 'See all at', e['all'], 'window', e['W'])
        await g.set_viewport_size({'width': 1460, 'height': 900}); await g.evaluate("document.querySelector('.shelf .track').scrollLeft=0")
        await g.locator('#music-videos .all').click(); await g.wait_for_selector('#az .card')
        assert 'genre=Music+Video' in g.url and await g.locator('#az .card').count() == music and await g.input_value('#genre') == 'Music Video', g.url
        await g.go_back(); await g.wait_for_selector('#shorts .card')
        # See all opens the whole list; the old address still opens its own
        await g.locator('#shorts .all').click(); await g.wait_for_selector('#az .card')
        assert 'len=S' in g.url and await g.locator('#az .card').count() == want['short'] and 'Short films' in await g.inner_text('#pick')
        assert not g.errors, g.errors
        await g.context.close()
        g = await page(1460, 900, '?brief=10&lang=es#FILM-4101'); await g.wait_for_selector('#az .card')
        assert 'brief=10' in g.url and await g.locator('#az .card').count() == want['brief']
        await g.wait_for_function("()=>document.querySelector('#pick').textContent.includes('Menos de diez minutos')", timeout=15000)
        await g.context.close()
        # a phone: the same one shelf, nothing wider than the screen, Browse, A–Z and the whole search line on one line
        g = await page(390, 844, '#FILM-4101', has_touch=True, is_mobile=True)
        v = await g.evaluate(SHELVES); rows = v['rows']
        assert [r['title'] for r in rows].count('Short films') == 1 and v['wide'] == v['W'] and all(r['right'] == v['W'] and not r['over'] for r in rows), v
        assert rows[2]['end'] <= v['H'], rows[:3]
        line = await g.evaluate("""()=>{const r=e=>e.getBoundingClientRect(),q=document.querySelector('#q'),s=document.querySelector('.seg'),c=document.createElement('canvas').getContext('2d'),f=getComputedStyle(q);
          c.font=`${f.fontWeight} ${f.fontSize} ${f.fontFamily}`;return [r(s).top<r(q).bottom&&r(q).top<r(s).bottom,c.measureText(q.placeholder).width<=q.clientWidth,parseFloat(f.fontSize)]}""")
        assert line[0] and line[1] and line[2] >= 16, line
        print('PHONE', len(rows), 'shelves, three whole on the first screen')
        await b.close()
    print('watch-shelves: ok')
asyncio.run(main())
