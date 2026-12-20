"""Page test: the entry page in headless Chrome against the local server (tests/page_server.mjs), with a faked Google
sign-in whose token the real Worker code checks. Every request off this machine is refused.

usage: python3 tests/page_test.py <site clone> <worklists.json>"""
import json, os, re, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SITE, WL = sys.argv[1], sys.argv[2]
SHOTS = os.path.join(ROOT, 'shots')
AXE = os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js')
results = []

def check(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

GSI_STUB = """window.google={accounts:{id:{
 initialize(o){window.__gcb=o.callback},
 renderButton(el){const b=document.createElement('button');b.type='button';b.id='fake-google';b.textContent='Sign in with Google';
  b.onclick=async()=>{const ttl=window.__ttl||3600;window.__ttl=0;const t=await (await fetch('/test/token?ttl='+ttl+'&email='+encodeURIComponent(window.__email||'student.one@example.org'))).text();window.__gcb({credential:t})};el.append(b)},
 prompt(){window.__prompts=(window.__prompts||0)+1;fetch('/test/token?email='+encodeURIComponent(window.__email||'student.one@example.org')).then(r=>r.text()).then(t=>window.__gcb({credential:t}))},
 disableAutoSelect(){}}}};"""

def serve(port, mode=''):
    p = subprocess.Popen(['node', os.path.join(HERE, 'page_server.mjs'), SITE, WL, str(port)] + ([mode] if mode else []),
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for _ in range(100):
        try:
            urllib.request.urlopen(f'http://127.0.0.1:{port}/beta/entry/', timeout=1); return p
        except Exception:
            time.sleep(0.2)
    raise SystemExit('server did not start: ' + (p.stdout.read() if p.poll() is not None else ''))

def page_for(browser, port, w, h, email='student.one@example.org', ttl=0):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, reduced_motion='reduce')
    off = []
    def route(r):
        u = r.request.url
        if u.startswith('https://accounts.google.com/gsi/client'):
            return r.fulfill(status=200, content_type='text/javascript', body=GSI_STUB)
        if u.startswith(f'http://127.0.0.1:{port}/'):
            return r.continue_()
        off.append(u); return r.abort()
    ctx.route('**/*', route)
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.add_init_script(f'window.__email={json.dumps(email)};window.__ttl={int(ttl)}')
    return ctx, pg, errors, off

srv0 = serve(8791, 'unconnected')
srv = serve(8790)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--disable-background-networking', '--disable-component-update', '--disable-sync'])

        # not connected: one plain line and nothing else
        ctx, pg, errs, off = page_for(b, 8791, 1440, 900)
        pg.goto('http://127.0.0.1:8791/beta/entry/'); pg.wait_for_timeout(500)
        vis = pg.evaluate("[...document.querySelectorAll('main *')].filter(e=>e.offsetParent!==null).map(e=>e.textContent.trim()).filter(Boolean)")
        check('unconnected: only "Sign-in is not connected yet."', vis == ['Sign-in is not connected yet.'], vis)
        check('unconnected: Google is not even loaded', not any('accounts.google.com' in u for u in off) and pg.evaluate('!window.google'))
        check('the page carries robots noindex', 'noindex' in pg.get_attribute('meta[name=robots]', 'content'))
        ctx.close()

        # an editor signs in; Tasks is the opening view
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900)
        pg.goto('http://127.0.0.1:8790/beta/entry/')
        pg.click('#fake-google')
        pg.wait_for_selector('#task-table tbody tr')
        check('signed in: the bar names the person and role', 'Ana Student · Editor' in pg.inner_text('#who'))
        menu = pg.eval_on_selector_all('#menu button', 'bs=>bs.map(b=>b.textContent)')
        check('editor menu: no owner items', menu == ['Tasks', 'Add', 'Correct', 'Entries'], menu)
        check('Tasks is the opening view', pg.is_visible('#view-tasks') and pg.get_attribute('#menu button[data-key=tasks]', 'aria-current') == 'page')
        check('the table has a caption and column headers with scope', pg.eval_on_selector('#task-table', "t=>!!t.caption && [...t.tHead.rows[0].cells].every(c=>c.scope==='col')"))
        check('one h1 in the view, h2 for the panels', pg.eval_on_selector_all('#view-tasks h1', 'x=>x.length') == 1 and pg.eval_on_selector_all('#view-tasks h2', 'x=>x.length') >= 2)
        pg.wait_for_selector('#work-lists li button')
        n0 = pg.eval_on_selector_all('#task-table tbody tr', 'x=>x.length')
        pg.click('button[aria-label="Take 10: Films with no language"]')
        pg.wait_for_function(f"document.querySelectorAll('#task-table tbody tr').length >= {n0 and 10}")
        mine = pg.eval_on_selector_all('#task-table tbody tr', "rs=>rs.filter(r=>r.cells[0].textContent.startsWith('Add the languages')).length")
        check('ten new tasks in my name', mine == 10, mine)
        check('"Take 10" puts ten tasks in my name and shows Mine', pg.get_attribute('#task-filter [data-view=mine]', 'aria-pressed') == 'true')
        # sorting by keyboard
        pg.focus('#task-table th button[data-sort=record]'); pg.keyboard.press('Enter')
        check('sorting by keyboard sets aria-sort', pg.get_attribute('#task-table th:nth-child(2)', 'aria-sort') == 'ascending')
        recs = [r for r in pg.eval_on_selector_all('#task-table tbody tr td:nth-child(2)', 'x=>x.map(td=>td.firstChild.textContent.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""))') if r != 'no record']
        check('rows sorted by record', recs == sorted(recs), recs[:4])
        # someone else's task cannot be taken: no Take button on Ben's rows
        pg.click('#task-filter [data-view=all]')
        bens = pg.eval_on_selector_all('#task-table tbody tr', "rs=>rs.filter(r=>r.cells[2].textContent==='Ben Student').map(r=>[...r.querySelectorAll('button')].map(b=>b.textContent))")
        check("another person's tasks offer no Take it", bens and all('Take it' not in x for x in bens), bens)
        # take a plain open task, add a note
        row = pg.locator('#task-table tbody tr', has_text='Check the Morelia 2026 line-up')
        check('a plain open task offers Take it', row.locator('button', has_text='Take it').count() == 1)
        upd = pg.eval_on_selector_all('#task-table td.c-updated', 'x=>x.map(td=>td.innerText)')
        check('dates read "Today" and the like, never a raw date', upd and all(not re.search(r'\\d{4}-\\d{2}-\\d{2}', u) for u in upd) and any('Today' in u for u in upd), upd[:3])
        check('dates carry <time datetime> and the full date and who in the title', pg.eval_on_selector('#task-table td.c-updated time', "t=>!!t.getAttribute('datetime') && / by /.test(t.title)"))
        recs_text = pg.eval_on_selector_all('#task-table td.c-record', 'x=>x.map(td=>td.innerText)')
        check('a film row shows the filmmaker after the title', any(' · ' in r and 'Film' in r for r in recs_text), recs_text[:3])
        heavy = pg.eval_on_selector_all('#task-table tbody tr', "rs=>rs.map(r=>r.querySelectorAll('.row-actions .outline').length)")
        check('one outlined main action per row at most; the others are text buttons', heavy and max(heavy) <= 1, heavy)
        # axe-core
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE)
            res = pg.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})")
            v = [(x['id'], len(x['nodes'])) for x in res['violations']]
            check('axe-core (WCAG 2.2 A/AA rules): no violations on the Tasks view', not v, v)
        pg.screenshot(path=os.path.join(SHOTS, 'entry-laptop.png'))

        # open the form from a task: the field is in focus
        pg.click('#task-filter [data-view=mine]')
        first = pg.locator('#task-table tbody tr').first
        first.locator('button', has_text='Open the form').click()
        pg.wait_for_selector('#entry-form:not([hidden]) #f-languages-0', timeout=60000)
        foc = pg.evaluate("document.activeElement && document.activeElement.closest('[data-field]')?.dataset.field")
        check('Open the form: the correction opens with Languages in focus', foc == 'languages', foc)
        pg.fill('[aria-label="Filter: Languages spoken in the film"]', 'English')
        pg.locator('#f-languages-0').evaluate('x=>x')  # list is ready
        pg.locator('.field[data-field=languages] label', has_text='English').first.click()
        pg.fill('#f-language_source', 'https://example.org/credits')
        pg.fill('#f-evidence_url', 'https://example.org/credits')
        pg.click('#send')
        pg.wait_for_selector('#view-tasks:not([hidden])')
        pg.wait_for_function("[...document.querySelectorAll('#task-table tbody tr')].some(r=>r.cells[3].textContent==='Sent')")
        check('the task moves to Sent when its entry is sent', True)

        # find a film, open a correction with its values filled, send it, see it in the list
        pg.click('#menu button[data-key=correct]')
        pg.click('#kind-choice button[data-kind=correct_film]')
        pg.fill('#find-input', 'Fire Song')
        pg.click('#find-results button:has-text("Fire Song (2015)")')
        pg.wait_for_selector('#f-title')
        vals = pg.evaluate("({t:document.querySelector('#f-title').value,y:document.querySelector('#f-year').value,form:document.querySelector('#f-form').value})")
        check('correction opens with the present values filled', vals['t'] == 'Fire Song' and vals['y'] == '2015', vals)
        pg.fill('#f-year', '2016')
        pg.click('#send')
        errs_box = pg.inner_text('#form-errors') if pg.is_visible('#form-errors') else ''
        check('a correction without its source page is stopped on the page', 'Page that shows the correction: needed' in errs_box, errs_box)
        pg.fill('#f-evidence_url', 'https://example.org/fire-song')
        pg.click('#send')
        pg.wait_for_function("document.querySelector('#flash').textContent.startsWith('Sent')")
        pg.click('#menu button[data-key=entries]')
        pg.wait_for_selector('#entries-table tbody tr td')
        rows = pg.eval_on_selector_all('#entries-table tbody tr', 'rs=>rs.map(r=>[...r.cells].map(c=>c.innerText.split("\\n")[0]))')
        check('the entry is in the list, waiting', any(r[0] == 'Correct a film' and r[1] == 'Fire Song' and r[3] == 'Waiting' for r in rows), rows)
        check('no page errors', not errs, errs)
        check('nothing was requested off this machine (Google is stubbed)', not off, off[:3])
        ctx.close()

        # duplicate warning on Add a filmmaker; held-for-John notice
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900)
        pg.goto('http://127.0.0.1:8790/beta/entry/'); pg.click('#fake-google'); pg.wait_for_selector('#menu')
        pg.click('#menu button[data-key=add]'); pg.click('#kind-choice button[data-kind=add_filmmaker]')
        pg.fill('#f-name', 'Adam Garnet Jones'); pg.dispatch_event('#f-name', 'input'); pg.wait_for_timeout(300)
        check('a duplicate is visible before sending', 'Already on the atlas: Adam Garnet Jones' in pg.inner_text('.field[data-field=name]'))
        pg.fill('#f-source_1_quote', 'Her mother is of Example descent.'); pg.dispatch_event('#f-source_1_quote', 'input')
        check('descent wording shows the held-for-John notice', 'held for John' in pg.inner_text('#hold-notice'))
        ctx.close()

        # an owner: push with confirmation; phone screenshot of Tasks
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900, 'owner@example.org')
        pg.goto('http://127.0.0.1:8790/beta/entry/'); pg.click('#fake-google'); pg.wait_for_selector('#task-table tbody tr')
        menu = pg.eval_on_selector_all('#menu button', 'bs=>bs.map(b=>b.textContent)')
        check('owner menu', menu == ['Tasks', 'Add', 'Correct', 'Lands', 'Take off', 'Entries', 'Administrators', 'Push the beta to the main site'], menu)
        pg.click('#menu button[data-key=push]')
        pg.click('#push-ask')
        check('push shows one plain sentence and asks to confirm', pg.is_visible('#push-confirm') and 'copies the beta' in pg.inner_text('#push-sentence'))
        pg.click('#push-yes')
        pg.wait_for_function("document.querySelector('#push-last').textContent.includes('waiting to be sent')")
        check('the page shows when the push was asked for and that it waits', 'Atlas Owner' in pg.inner_text('#push-last') and pg.is_disabled('#push-ask'))
        ctx.close()

        # the sign-in runs out: the page asks Google again quietly and repeats the request once; nothing typed is lost
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900, 'student.two@example.org', ttl=4)
        pg.goto('http://127.0.0.1:8790/beta/entry/'); pg.click('#fake-google'); pg.wait_for_selector('#task-table tbody tr')
        pg.click('#menu button[data-key=correct]'); pg.click('#kind-choice button[data-kind=correct_film]')
        pg.fill('#find-input', 'Fire Song'); pg.click('#find-results button:has-text("Fire Song (2015)")'); pg.wait_for_selector('#f-title')
        pg.fill('#f-runtime_min', '99'); pg.fill('#f-evidence_url', 'https://example.org/fire-song-length')
        pg.wait_for_timeout(5000)
        pg.click('#send')
        pg.wait_for_function("document.querySelector('#flash').textContent.startsWith('Sent')", timeout=20000)
        check('an expired sign-in is renewed quietly and the entry goes through', pg.evaluate('window.__prompts') == 1 and not pg.is_visible('#signin'))
        ctx.close()

        ctx, pg, errs, off = page_for(b, 8790, 390, 844, 'student.two@example.org')
        pg.goto('http://127.0.0.1:8790/beta/entry/'); pg.click('#fake-google'); pg.wait_for_selector('#task-table tbody tr')
        pg.wait_for_selector('#work-lists li button')
        geo = pg.evaluate("""(()=>{const r=document.querySelector('#task-table tbody tr');const t=r.querySelector('.c-task').getBoundingClientRect(),
          s=r.querySelector('.c-status').getBoundingClientRect();return {tt:t.top,st:s.top,tl:t.left,sl:s.left}})()""")
        check('phone: status sits on the first line beside the task', abs(geo['tt'] - geo['st']) < 4 and geo['sl'] > geo['tl'], geo)
        check('phone: no "choose a column heading" hint; the Sort by menu instead', not pg.is_visible('.sort-hint') and pg.is_visible('#task-sort'))
        small = pg.evaluate("[...document.querySelectorAll('#task-table tbody button, #task-table tbody select, .seg button, #menu button, #work-lists button')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<44).map(b=>b.textContent)")
        check('phone: touch targets are at least 44 px', not small, small)
        sw = pg.evaluate('document.documentElement.scrollWidth')
        check('phone: no sideways scrolling', sw <= 390, sw)
        check('phone: rows are labelled cards', pg.evaluate("getComputedStyle(document.querySelector('#task-table tbody tr')).display") == 'grid'
              and pg.evaluate("getComputedStyle(document.querySelector('#task-table td.c-record'),'::before').content").strip('"') == 'Record')
        pg.screenshot(path=os.path.join(SHOTS, 'entry-phone.png'))
        ctx.close()
        b.close()
finally:
    srv.terminate(); srv0.terminate()
n = sum(ok for _, ok in results)
print(f'\n{n}/{len(results)} passed')
sys.exit(0 if n == len(results) else 1)
