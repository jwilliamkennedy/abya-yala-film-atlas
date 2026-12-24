"""Page test: the entry page in headless Chrome against the local server (tests/page_server.mjs), with a faked Google
sign-in whose token the real Worker code checks. Every request off this machine is refused.

usage: python3 tests/page_test.py <site clone> <worklists.json> <records.json>
(the two JSON files as entry_apply.py builds them: build_worklists and build_records)"""
import json, os, re, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SITE, WL, REC = sys.argv[1], sys.argv[2], sys.argv[3]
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
    p = subprocess.Popen(['node', os.path.join(HERE, 'page_server.mjs'), SITE, WL, str(port), mode or 'records', REC],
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
srv2 = serve(8792, 'norecords')
U = 'http://127.0.0.1:8790/beta/entry/'
SIGN = "document.querySelector('#fake-google')"
def sign_in(pg, url=U, wait='#task-table tbody tr'):
    pg.goto(url); pg.wait_for_selector('#fake-google'); pg.click('#fake-google'); pg.wait_for_selector(wait)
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

        # Practice uses the actual short task form without Google or the Worker.
        ctx, pg, errs, off = page_for(b, 8790, 390, 844)
        requests = []
        pg.on('request', lambda r: requests.append(r.url))
        pg.goto(U + '?practice=1')
        pg.wait_for_selector('#f-runtime_min')
        pg.fill('#f-runtime_min', '44')
        pg.fill('#f-evidence_url', 'https://example.org/film')
        pg.click('#send')
        check('practice catches a transcription error', pg.is_visible('#form-errors'))
        pg.fill('#f-runtime_min', '43')
        pg.click('#send')
        check('practice checks evidence without a login or a submission',
              pg.is_visible('#practice-result') and not errs and not any('/api/' in u or 'accounts.google.com' in u for u in requests))
        ctx.close()

        # the sign-in view
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900)
        pg.goto(U); pg.wait_for_selector('#fake-google')
        check('sign-in: "For student researchers and administrators", the title, one sentence, the button, the small line', pg.inner_text('#signin .eyebrow').lower() == 'for student researchers and administrators'
              and pg.inner_text('#signin h1') == 'Entry area' and 'never sees a password' in pg.inner_text('#signin .fine'))
        check("the top bar is the site's own, with no page marked as the current one", pg.eval_on_selector('#atlas-rail', "n=>n.parentElement===document.body && !n.querySelector('[aria-current]') && !!n.querySelector('.mast-title')"))
        check('nothing on the page reads "null" or "undefined"', not re.search(r'\bnull\b|\bundefined\b', pg.inner_text('body')))
        pg.screenshot(path=os.path.join(SHOTS, 'signin-laptop.png'))

        # an editor signs in; Tasks is the opening view, from one call
        calls = []
        pg.on('request', lambda r: '/api/' in r.url and calls.append(r.url.split('/api')[1]))
        pg.click('#fake-google'); pg.wait_for_selector('#task-table tbody tr')
        check('signing in takes one call to the Worker', calls == ['/start'], calls)
        check('signed in: the title row names the person and role', 'Signed in as Ana Student · Editor' in pg.inner_text('#who'))
        menu = pg.eval_on_selector_all('#menu button', 'bs=>bs.map(b=>b.textContent)')
        check('editor menu: four items, none of the owner\'s', menu == ['Tasks', 'Records', 'Add', 'Entries'], menu)
        check('Tasks is the opening view, and a student sees their own first', pg.is_visible('#view-tasks') and pg.get_attribute('#menu button[data-key=tasks]', 'aria-current') == 'page'
              and pg.get_attribute('#task-filter [data-view=mine]', 'aria-pressed') == 'true')
        heads = [re.sub(r'\s*[↑↓]$', '', h) for h in pg.eval_on_selector_all('#task-table thead th', 'x=>x.map(t=>t.innerText.trim())')[:5]]
        check('the record comes first in a task row, then what there is to do', [h.lower() for h in heads] == ['record', 'to do', 'who', 'status', 'updated'], heads)
        check('the table has a caption and column headers with scope', pg.eval_on_selector('#task-table', "t=>!!t.caption && [...t.tHead.rows[0].cells].every(c=>c.scope==='col')"))
        check('one h1 on the page; each view has its own h2', pg.eval_on_selector_all('h1', 'x=>x.filter(h=>h.offsetParent).length') == 1 and pg.eval_on_selector_all('#view-tasks h2', 'x=>x.length') == 1)
        hs = pg.eval_on_selector_all('#task-table tbody tr.task', 'rs=>rs.map(r=>Math.round(r.getBoundingClientRect().height))')
        check('every task is one line at laptop width', hs and max(hs) <= 52, hs)
        pg.wait_for_selector('#work-lists li button')
        check('a student can start with the same field as practice', 'Take one film' in pg.inner_text('#my-next'))
        check('a student can take just one task', pg.locator('button[aria-label="Take 1: Films with no language"]').count() == 1)
        pg.click('button[aria-label="Take 10: Films with no language"]')
        pg.wait_for_function("document.querySelectorAll('#task-table tbody tr.task').length >= 10 && document.querySelector('#task-filter [data-view=mine]').getAttribute('aria-pressed') === 'true'")
        mine = pg.eval_on_selector_all('#task-table tbody tr.task', "rs=>rs.filter(r=>r.cells[1].textContent.startsWith('Add the languages')).length")
        check('"Take 10" puts ten tasks in my name and shows Mine', mine == 10, mine)
        # sorting by keyboard
        pg.focus('#task-table th button[data-sort=record]'); pg.keyboard.press('Enter')
        check('sorting by keyboard sets aria-sort', pg.get_attribute('#task-table th:nth-child(1)', 'aria-sort') == 'ascending')
        recs = pg.eval_on_selector_all('#task-table tbody tr.task td:nth-child(1)', 'x=>x.map(td=>td.textContent.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim())')
        check('rows sorted by record', recs == sorted(recs), recs[:4])
        # someone else's task cannot be taken
        pg.click('#task-filter [data-view=all]')
        bens = pg.eval_on_selector_all('#task-table tbody tr.task', "rs=>rs.filter(r=>r.cells[2].textContent==='Ben Student').map(r=>[...r.querySelectorAll('button')].map(b=>b.textContent))")
        check("another person's tasks offer no Take it", bens and all('Take it' not in x for x in bens), bens)
        row = pg.locator('#task-table tbody tr.task', has_text='Check the Morelia 2026 line-up')
        check('a plain open task offers Take it in the row', row.locator('button', has_text='Take it').count() == 1)
        # the rest of a row's actions sit under it, behind "More"
        row.locator('.more-btn').click()
        more = pg.locator('#task-table tbody tr.task-more')
        check('More opens a slim line under the row and says so (aria-expanded)', more.count() == 1 and 'Add a note' in more.inner_text()
              and pg.locator('#task-table tbody tr.task', has_text='Check the Morelia 2026 line-up').locator('.more-btn').get_attribute('aria-expanded') == 'true')
        pg.locator('#task-table tbody tr.task', has_text='Check the Morelia 2026 line-up').locator('.more-btn').click()
        check('and closes it again', pg.locator('#task-table tbody tr.task-more').count() == 0)
        upd = pg.eval_on_selector_all('#task-table td.c-updated', 'x=>x.map(td=>td.innerText)')
        check('dates read "Today" and the like, never a raw date', upd and all(not re.search(r'\\d{4}-\\d{2}-\\d{2}', u) for u in upd) and any('Today' in u for u in upd), upd[:3])
        check('dates carry <time datetime> and the full date and who in the title', pg.eval_on_selector('#task-table td.c-updated time', "t=>!!t.getAttribute('datetime') && / by /.test(t.title)"))
        pg.wait_for_function("[...document.querySelectorAll('#task-table td.c-task')].some(td=>td.textContent.includes(' · '))")
        check('a film row shows the filmmaker after the title', True)
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE)
            res = pg.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})")
            v = [(x['id'], len(x['nodes']), x['nodes'][0]['html'][:120]) for x in res['violations']]
            check('axe-core (WCAG 2.2 A/AA rules): no violations on the Tasks view', not v, v)
        pg.screenshot(path=os.path.join(SHOTS, 'tasks-editor-laptop.png'))

        # a task opens with only its own boxes, the box in focus, and the pages the Atlas already has for the film
        pg.click('#task-filter [data-view=mine]')
        first = pg.locator('#task-table tbody tr.task', has_text='Add the languages').first
        first.locator('button.task-title').click()
        pg.wait_for_selector('#entry-form [data-field=languages] input[type=checkbox]')
        pg.wait_for_function("document.activeElement && document.activeElement.closest('[data-field]')")
        foc = pg.evaluate("document.activeElement.closest('[data-field]').dataset.field")
        url1 = pg.url
        check('a task opens its record with Languages in focus', foc == 'languages' and '#records/FILM-' in url1 and url1.endswith('/correct_film/film_no_language'), (foc, url1))
        boxes = pg.eval_on_selector_all('#form-fields .field', 'x=>x.map(f=>f.dataset.field)')
        check('students can skip a record without submitting it', pg.locator('.task-follow button', has_text='Skip for now').count() == 1)
        check('only the task\'s own boxes are shown, with one note box', boxes == ['languages', 'language_source', 'language_note', 'for_john', 'request_review'], boxes)
        check('the task and the film head the form, with the pages the Atlas already has', pg.inner_text('#record .eyebrow').lower() == 'task · add the languages'
              and 'Pages the Atlas already has' in pg.inner_text('#record') and pg.locator('.known-pages a[target=_blank]').count() >= 1)
        az = pg.eval_on_selector_all('[data-field=languages] .checks label', """x=>{const f=s=>s.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
            const l=x.map(e=>f(e.textContent));return l.length>40 && l.every((v,i)=>i===0||l[i-1].localeCompare(v)<=0)}""")
        check('the languages are in A to Z order, and the form says what to do when one is missing', az and 'not in the list' in pg.inner_text('[data-field=languages]'))
        pg.locator('.field[data-field=languages] label', has_text='English').first.click()
        pg.click('#send')
        check('the page for the languages is asked for once, and is needed', 'Page that gives the languages: needed' in pg.inner_text('#form-errors'), pg.inner_text('#form-errors'))
        pg.fill('#f-language_source', 'https://example.org/credits')
        pg.click('#send')
        pg.wait_for_function(f"location.href !== {json.dumps(url1)} && document.querySelector('#flash').textContent.startsWith('Saved')")
        pg.wait_for_selector('#entry-form [data-field=languages] input[type=checkbox]')
        check('saving a task goes straight on to the next one in hand', pg.url.endswith('/correct_film/film_no_language') and pg.url != url1 and pg.inner_text('#flash').startswith('Saved'), pg.url)
        pg.click('#record .back button'); pg.wait_for_selector('#view-tasks:not([hidden])')
        pg.wait_for_function("[...document.querySelectorAll('#task-table tbody tr.task')].some(r=>r.cells[3].textContent==='Submitted')")
        check('the task moves to Submitted when its entry is saved', True)
        sent = pg.evaluate("(async()=>{const t=JSON.parse(sessionStorage.getItem('atlas-entry')).token;const r=await (await fetch('/api/submissions',{headers:{Authorization:'Bearer '+t}})).json();return r.submissions[0].fields})()")
        check('the entry carries its source: the page given for the languages', sent.get('evidence_url') == 'https://example.org/credits' and sent.get('languages') == 'English', sent)

        # Records: find by name (filmmakers and films together), open the sheet, change it, save it
        pg.click('#menu button[data-key=records]')
        pg.fill('#rec-input', 'adam garnet'); pg.wait_for_selector('#rec-results button')
        kinds = pg.eval_on_selector_all('#rec-results .sub', 'x=>x.map(s=>s.textContent.split(" · ")[0])')
        check('one box finds filmmakers and films alike', 'Filmmaker' in kinds, kinds)
        pg.fill('#rec-input', 'FILM-0061'); pg.wait_for_selector('#rec-results button:has-text("Fire Song")')
        check('a record is found by its id too', True)
        pg.click('#rec-results button:has-text("Fire Song (2015)")')
        pg.wait_for_selector('#f-title')
        vals = pg.evaluate("({t:document.querySelector('#f-title').value,y:document.querySelector('#f-year').value,form:document.querySelector('#f-form').value})")
        check('the sheet opens with the CSV row in its boxes', vals['t'] == 'Fire Song' and vals['y'] == '2015' and vals['form'] == 'Fiction', vals)
        check('the 9 MB public catalogue is not fetched to fill it', pg.evaluate("!window.ATLAS_FLAT"))
        parts = pg.eval_on_selector_all('.seg.sections button', 'x=>x.map(b=>b.textContent)')
        check("a film's sheet has its parts: film, images and watch links, credits (no Take off for an editor)", parts == ['Film', 'Images and where to watch', 'Credits'], parts)
        check('an editor is shown no working-note box', pg.locator('#f-maker_notes, #f-film_notes').count() == 0)
        pg.fill('#f-year', '2016')
        pg.click('#send')
        errs_box = pg.inner_text('#form-errors') if pg.is_visible('#form-errors') else ''
        check('a correction without its source page is stopped on the page', 'Page that shows it: needed' in errs_box, errs_box)
        pg.fill('#f-evidence_url', 'https://.www.test.com')
        pg.click('#send')
        check('an address with no real host is stopped on the page', 'full web address' in pg.inner_text('#form-errors'))
        pg.fill('#f-evidence_url', 'https://example.org/fire-song')
        pg.click('#send')
        pg.wait_for_selector('.saved-note:not(#practice-result)')
        check('saving says what happens next, with a way to Entries', pg.inner_text('#flash').startswith('Saved: Fire Song') and 'Waiting for checks' in pg.inner_text('#flash') and pg.locator('#flash button', has_text='Entries').count() == 1, pg.inner_text('#flash'))
        check('the saved value stays in its box, marked as on its way, with what the CSV still reads', pg.input_value('#f-year') == '2016'
              and 'Current Atlas value: 2015' in pg.inner_text('[data-field=year] .saved-mark'), pg.inner_text('[data-field=year]'))
        check('the record lists what was saved, by whom', 'Year: 2016' in pg.inner_text('.changes') and 'Ana Student' in pg.inner_text('.changes'))
        pg.screenshot(path=os.path.join(SHOTS, 'record-film-saved.png'))
        # a reload keeps the sign-in, the place and the saved value
        calls.clear()
        pg.reload(); pg.wait_for_selector('#f-year')
        check('after a reload: still signed in, same record, the saved value still shown', pg.is_visible('#app') and not pg.is_visible('#signin') and pg.input_value('#f-year') == '2016'
              and pg.inner_text('#rec-title') == 'Fire Song (2015)' and pg.locator('#fake-google').count() <= 1, pg.url)
        check('the reload asked Google for nothing new', pg.evaluate('(window.__prompts||0)') == 0)
        # saving the same boxes again is refused as no change
        pg.fill('#f-evidence_url', 'https://example.org/fire-song'); pg.click('#send')
        check('with nothing changed there is nothing to save', 'Nothing was changed' in pg.inner_text('#form-errors'))
        # the credits part fills from the credit row
        pg.once('dialog', lambda dialog: dialog.dismiss())
        pg.click('.seg.sections button:has-text("Credits")')
        pg.wait_for_function("!location.hash.endsWith('/correct_credit')")
        check('staying on the form preserves an unsaved source', pg.input_value('#f-evidence_url') == 'https://example.org/fire-song')
        pg.once('dialog', lambda dialog: dialog.accept())
        pg.click('.seg.sections button:has-text("Credits")')
        pg.wait_for_function("document.querySelector('#f-credit') && document.querySelector('#f-credit').value === 'Director'")
        check("Credits: the filmmaker's credit row fills the boxes", pg.input_value('#f-credit_of') == 'DIR-0058' and pg.input_value('#f-film_source').startswith('http'))
        # a filmmaker's sheet: the whole row, their films, a way to add one
        pg.goto(U + '#records/DIR-0058'); pg.wait_for_selector('#f-name')
        mk = pg.evaluate("({n:document.querySelector('#f-name').value,e:document.querySelector('#f-entity').value,b:document.querySelector('#f-country_basis').value,s:document.querySelector('#f-source_1_url').value,c:document.querySelector('[data-field=country_codes] .chosen').textContent})")
        check("a filmmaker's sheet carries the row: name, entity, countries, sources", mk['n'] == 'Adam Garnet Jones' and mk['e'] == 'Person' and mk['b'] and mk['s'].startswith('http') and 'Canada' in mk['c'], mk)
        check('an open question on the record can be read on its sheet', 'Open question on this record' in pg.inner_text('#entry-form'))
        pg.click('.seg.sections button:has-text("Films")'); pg.wait_for_selector('.sheet-body .find-results button')
        check("their films are listed from the CSV files, each a way into the film's sheet", 'Fire Song (2015)' in pg.inner_text('.sheet-body'))
        pg.click('.sheet-body .find-results button:has-text("Fire Song")'); pg.wait_for_selector('#f-title')
        check('opening a film from there shows the saved year again', pg.input_value('#f-year') == '2016')
        pg.go_back(); pg.wait_for_selector('.sheet-body .find-results button')
        check('the Back button goes back to where you were', pg.url.endswith('#records/DIR-0058/films'))
        if os.path.exists(AXE):
            pg.goto(U + '#records/FILM-0061'); pg.wait_for_selector('#f-title')
            pg.add_script_tag(path=AXE)
            res = pg.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})")
            v = [(x['id'], len(x['nodes']), x['nodes'][0]['html'][:120]) for x in res['violations']]
            check('axe-core: no violations on a record sheet', not v, v)
        # Entries
        pg.click('#menu button[data-key=entries]')
        pg.wait_for_selector('#entries-table tbody tr td .status')
        rows = pg.eval_on_selector_all('#entries-table tbody tr', 'rs=>rs.map(r=>[...r.cells].map(c=>c.innerText))')
        check('the entry is in the list with what it changed, waiting', any(r[0].startswith('Film corrected') and 'Year: 2016' in r[0] and r[1].startswith('Fire Song') and r[3].startswith('Saved') for r in rows), rows)
        check('nothing on the page reads "null" or "undefined"', not re.search(r'\bnull\b|\bundefined\b', pg.inner_text('body')))
        check('no page errors', not errs, errs)
        check('nothing was requested off this machine (Google is stubbed)', not off, off[:3])
        # an editor cannot reach the owner's views by address, nor the push by the Worker
        pg.goto(U + '#push'); pg.wait_for_timeout(300)
        check('an editor who types the push address lands on Tasks', pg.is_visible('#view-tasks') and not pg.is_visible('#view-push') and not pg.is_visible('#view-admins'))
        text = pg.inner_text('#app')
        check('nowhere does an editor see Push, Administrators or Take off', not re.search(r'Push the beta|Administrators|Take off', text))
        st = pg.evaluate("(async()=>{const t=JSON.parse(sessionStorage.getItem('atlas-entry')).token;const r=await fetch('/api/push',{method:'POST',headers:{Authorization:'Bearer '+t}});return r.status})()")
        check("the Worker refuses an editor's push (403)", st == 403, st)
        ctx.close()

        # another editor opens the same film: only the master value is there
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900, 'student.two@example.org')
        sign_in(pg, U + '#records/FILM-0061', '#f-year')
        check("an editor sees only their own pending changes", pg.input_value('#f-year') == '2015' and pg.locator('[data-field=year] .saved-mark').count() == 0 and 'Ana Student' not in pg.inner_text('#record'))
        ctx.close()

        # A single click opens a real short assignment, and coming back resumes it.
        ctx, pg, errs, off = page_for(b, 8790, 390, 844, 'student.two@example.org')
        sign_in(pg)
        pg.click('button[aria-label="Take 1: Films with no length in minutes"]')
        pg.wait_for_selector('#f-runtime_min')
        first_url = pg.url
        check('one task opens immediately with a citation field', first_url.endswith('/correct_film/film_no_length')
              and pg.is_visible('#f-evidence_url') and pg.is_visible('#f-runtime_min'))
        pg.click('#record .back button')
        pg.locator('#my-next button', has_text='Continue this task').click()
        pg.wait_for_selector('#f-runtime_min')
        check('resume returns to the same record', pg.url == first_url)
        ctx.close()

        # a student adds by suggesting: one short form; a duplicate and a hold are seen before saving
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900)
        sign_in(pg, U, '#menu button')
        pg.click('#menu button[data-key=add]'); pg.wait_for_selector('#kind-choice button')
        kinds = pg.eval_on_selector_all('#kind-choice button', 'x=>x.map(b=>b.textContent)')
        check('a student can suggest someone or add a film; a new filmmaker and a land are an owner\'s', kinds == ['Suggest someone', 'A film for a filmmaker'], kinds)
        # after a record's sheet has been open, the Add form is the only form on the page and shows its own messages
        pg.goto(U + '#records/FILM-0061'); pg.wait_for_selector('#f-title')
        pg.goto(U + '#add/lead'); pg.wait_for_selector('#f-name')
        pg.click('#send')
        check('one form on the page at a time, and its messages are seen', pg.locator('#entry-form').count() == 1 and pg.locator('#send').count() == 1
              and pg.is_visible('#form-errors') and 'Name: needed' in pg.inner_text('#form-errors'), pg.locator('#entry-form').count())
        pg.fill('#f-name', 'Adam Garnet Jones'); pg.dispatch_event('#f-name', 'input')
        pg.wait_for_function("document.querySelector('.field[data-field=name] .dup') && !document.querySelector('.field[data-field=name] .dup').hidden")
        check('a duplicate is visible before saving', 'Already on the atlas: Adam Garnet Jones' in pg.inner_text('.field[data-field=name]'))
        check('nobody is asked for an age (R-063)', pg.locator('#f-may_be_minor').count() == 0 and 'under 18' not in pg.inner_text('#entry-form'))
        pg.once('dialog', lambda dialog: dialog.accept())
        pg.goto(U + '#add/add_filmmaker'); pg.wait_for_selector('#f-name')
        check('the address of an owner\'s form gives a student the first form they may use', pg.locator('#f-entity').count() == 0 and pg.locator('#f-source_1_quote').count() == 0)
        pg.click('#kind-choice button:has-text("A film for a filmmaker")')
        pg.fill('#find-input', 'adam garnet'); pg.click('#find-results button:has-text("Adam Garnet Jones")')
        pg.wait_for_selector('#f-film_source')
        check('adding a film opens on the filmmaker\'s own sheet, with their films named', '#records/DIR-0058/add_film' in pg.url and 'Fire Song' in pg.inner_text('[data-field=title]'))
        vis = pg.eval_on_selector_all('#form-fields .field', "x=>x.filter(f=>!f.closest('details:not([open])')).map(f=>f.dataset.field)")
        check('a new film shows the boxes that are needed; the rest are folded under one line', vis == ['title', 'credit', 'film_source', 'for_john', 'request_review'] and pg.locator('details.more').count() >= 1, vis)
        ctx.close()

        # an owner: the fuller menu, notes, taking off, lands, the push
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900, 'owner@example.org')
        sign_in(pg)
        menu = pg.eval_on_selector_all('#menu button', 'bs=>bs.map(b=>b.textContent)')
        check('owner menu', menu == ['Tasks', 'Records', 'Add', 'Entries', 'Administrators', 'Push the beta to the main site'], menu)
        pg.screenshot(path=os.path.join(SHOTS, 'tasks-owner-laptop.png'))
        pg.goto(U + '#add/add_filmmaker'); pg.wait_for_selector('#f-entity')
        pg.fill('#f-source_1_quote', 'Her mother is of Example descent.'); pg.dispatch_event('#f-source_1_quote', 'input')
        check('an owner adds a filmmaker; descent wording shows the held-for-John notice', 'held for John' in pg.inner_text('#hold-notice'))
        ents = pg.eval_on_selector_all('#f-entity option', 'x=>x.map(o=>o.value).filter(Boolean)')
        check('the menus hold the words of the CSV lists', ents == ['Person', 'Collective', 'Collaborator (Non-Indigenous)'], ents)
        pg.once('dialog', lambda dialog: dialog.accept())
        pg.goto(U + '#records/DIR-0058'); pg.wait_for_selector('#f-maker_notes')
        parts = pg.eval_on_selector_all('.seg.sections button', 'x=>x.map(b=>b.textContent.replace(/\\d+/, "n"))')
        check("an owner's filmmaker sheet: the working note, and Take off", parts == ['Filmmaker', 'Films (n)', 'Add a film', 'Take off'], parts)
        pg.screenshot(path=os.path.join(SHOTS, 'record-filmmaker-owner.png'), full_page=True)
        pg.click('.seg.sections button:has-text("Take off")'); pg.wait_for_selector('#f-reason')
        check('taking a filmmaker off asks only why', pg.locator('#f-credit_of').count() == 0 and pg.inner_text('#send') == 'Take it off')
        pg.goto(U + '#records/LAND-35833'); pg.wait_for_selector('#f-shown')
        check('an owner opens a land from the same place, with its row', pg.input_value('#f-name') != '' and pg.input_value('#f-kind') in ('Land', 'People', 'Language'))
        pg.click('#menu button[data-key=push]')
        pg.click('#push-ask')
        check('push shows one plain sentence and asks to confirm', pg.is_visible('#push-confirm') and 'copies the beta' in pg.inner_text('#push-sentence'))
        pg.click('#push-yes')
        pg.wait_for_function("document.querySelector('#push-last').textContent.includes('waiting to be sent')")
        check('the page shows when the push was asked for and that it waits', 'Atlas Owner' in pg.inner_text('#push-last') and pg.is_disabled('#push-ask'))
        check('no page errors (owner)', not errs, errs)
        ctx.close()

        # the sign-in runs out: the page asks Google again quietly and repeats the request once; nothing typed is lost
        ctx, pg, errs, off = page_for(b, 8790, 1440, 900, 'student.two@example.org', ttl=4)
        sign_in(pg, U + '#records/FILM-0061', '#f-title')
        pg.fill('#f-runtime_min', '99'); pg.fill('#f-evidence_url', 'https://example.org/fire-song-length')
        pg.wait_for_timeout(5000)
        pg.click('#send')
        pg.wait_for_function("document.querySelector('#flash').textContent.startsWith('Saved')", timeout=20000)
        check('an expired sign-in is renewed quietly and the entry goes through', pg.evaluate('window.__prompts') == 1 and not pg.is_visible('#signin'))
        # a kept sign-in that has run out is not used after a reload: the sign-in view comes back
        pg.evaluate("(()=>{const k=JSON.parse(sessionStorage.getItem('atlas-entry'));k.token=k.token.split('.').map((x,i)=>i===1?btoa(JSON.stringify({exp:1})):x).join('.');sessionStorage.setItem('atlas-entry',JSON.stringify(k))})()")
        pg.reload(); pg.wait_for_selector('#fake-google')
        check('a sign-in that ran out before a reload asks to sign in again', pg.is_visible('#signin') and not pg.is_visible('#app'))
        pg.click('#fake-google'); pg.wait_for_selector('#f-title')
        pg.click('#who button')
        check('Sign out forgets the sign-in in this tab', pg.is_visible('#signin') and pg.evaluate("sessionStorage.getItem('atlas-entry')") is None)
        ctx.close()

        # before the first run has sent the records and lists, the page says so plainly and shows nothing made up
        ctx, pg, errs, off = page_for(b, 8792, 1440, 900, 'owner@example.org')
        sign_in(pg, 'http://127.0.0.1:8792/beta/entry/#records/FILM-0061', '#record .reason')
        check('with no records in the Worker yet, the sheet says they have not been read', 'have not been read from the CSV files yet' in pg.inner_text('#record .reason'))
        pg.goto('http://127.0.0.1:8792/beta/entry/#add/lead'); pg.wait_for_selector('#f-name')
        check('and the forms say the lists have not been read', 'have not been read from the CSV files yet' in pg.inner_text('#form-fields .notice'))
        check('the page never fetches the public catalogue', pg.evaluate('!window.ATLAS_FLAT'))
        ctx.close()

        ctx, pg, errs, off = page_for(b, 8790, 390, 844, 'student.two@example.org')
        pg.goto(U); pg.wait_for_selector('#fake-google'); pg.screenshot(path=os.path.join(SHOTS, 'signin-phone.png'))
        pg.click('#fake-google'); pg.wait_for_selector('#task-table tbody tr')
        pg.wait_for_selector('#work-lists li button')
        geo = pg.evaluate("""(()=>{const r=document.querySelector('#task-table tbody tr');const t=r.querySelector('.c-task').getBoundingClientRect(),
          s=r.querySelector('.c-status').getBoundingClientRect();return {tt:t.top,st:s.top,tl:t.left,sl:s.left}})()""")
        check('phone: status sits on the first line beside the task', abs(geo['tt'] - geo['st']) < 4 and geo['sl'] > geo['tl'], geo)
        check('phone: the Sort by menu stands in for the column headings', pg.is_visible('#task-sort'))
        small = pg.evaluate("[...document.querySelectorAll('#task-table tbody button, #task-table tbody select, .seg button, #menu button, #work-lists button, .phone-where button')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<44).map(b=>b.textContent)")
        check('phone: touch targets are at least 44 px', not small, small)
        sw = pg.evaluate('document.documentElement.scrollWidth')
        check('phone: no sideways scrolling', sw <= 390, sw)
        check('phone: rows are labelled cards', pg.evaluate("getComputedStyle(document.querySelector('#task-table tbody tr')).display") == 'grid'
              and pg.evaluate("getComputedStyle(document.querySelector('#task-table td.c-record'),'::before').content").strip('"') == 'To do')
        pg.screenshot(path=os.path.join(SHOTS, 'tasks-phone.png'))
        pg.goto(U + '#records/FILM-0061'); pg.wait_for_selector('#f-title')
        check('phone: a record sheet has no sideways scrolling', pg.evaluate('document.documentElement.scrollWidth') <= 390)
        pg.screenshot(path=os.path.join(SHOTS, 'record-phone.png'))
        ctx.close()
        b.close()
finally:
    srv.terminate(); srv0.terminate(); srv2.terminate()
n = sum(ok for _, ok in results)
print(f'\n{n}/{len(results)} passed')
sys.exit(0 if n == len(results) else 1)
