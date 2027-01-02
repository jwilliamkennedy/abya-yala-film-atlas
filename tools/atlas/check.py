"""Check the atlas (master + Queue CSV files). Used by build.py before anything is written, and by the research repo's Queue check on every commit.

usage: python3 tools/atlas/check.py <atlas folder>
The master is read through atlasio.load in either layout of its films (one row per credit, or separate films and
credits tables; schema.master_layout); a malformed films or credits table stops the check with its message.
Errors stop the build; notes are printed for review. Rules:
  Published  filmmaker_id on every row; film_id unique; a filmmaker's columns agree on all of their rows;
             status is one of the map statuses; entity, form, length, themes, languages and country codes come from the
             Lists sheet; links start with http; new filmmakers have a source; new films have a title and a source.
  Queue      queue_action and queue_status from the lists; every add or correct row has an evidence link and a proposer;
             a correct or remove row names an existing ID in queue_target; nothing in Queue reuses a Published film_id
             unless it corrects or removes it; "[clear]" (empty this cell) only in a correct row, never on
             filmmaker_id, film_id, name or title. A correct row aimed at a co-directed film may leave filmmaker_id
             blank when it changes only film facts (schema.FILM_FACT_COLS); a credit change names the filmmaker_id.
  Notes      co-directed films whose credit rows disagree on a film fact; language_codes that differ from the list.
  Lands      every land id is in atlas/master/lands.csv. A new or changed land link whose land the row's own words
             (nation, community, aliases, source quotes) do not name, and whose pair is not marked same-people in
             atlas/master/lists/land-pairs.csv, is listed (LANDS) for independent review; on an accepted row whose pair
             was reviewed as not the same people it is an error (John, 13 Dec 2026; lands.check_links).
  Wikipedia  a new or accepted row whose people, credit, country, language, theme or image page cites only Wikipedia is an
             error (R-066); what Published still rests on it alone is listed (WIKIPEDIA).
  Ids        once atlas/master/ids.csv exists (tools/atlas/ids.py): every Published filmmaker_id is DIR-NNNN and every
             film_id FILM-NNNN (or blank on a filmmaker-only row), and co_directed_with holds no replaced id. Queue rows
             may carry replaced ids (they are read as the current ones) or temporary or blank ids on new rows (the merge
             numbers them). Once ids.csv has the state column: every state is one of schema.ID_STATES, alias rows
             point at an id with its own row, every Published id is "active" and every "active" id is published
             (ids.check_states)."""
import re, sys, collections, unicodedata
sys.path.insert(0, __import__('os').path.dirname(__file__))
from schema import *
import ids as IDS
import lands as LANDS


def lists_of(wb):
    wl = wb['Lists']
    return {c[0].value: [x.value for x in c[1:] if x.value is not None] for c in wl.iter_cols()}

def language_lookup(wb):
    """language -> glottocode, paired row by row (a language without a code has a blank cell, which lists_of drops)."""
    rows = list(wb['Lists'].iter_rows(values_only=True))
    h = list(rows[0])
    i, j = h.index('language'), h.index('glottocode')
    return {r[i]: (r[j] if j < len(r) else None) or '' for r in rows[1:] if i < len(r) and r[i]}

def v(x):
    if x is None:
        return ''
    if isinstance(x, float) and x.is_integer():
        x = int(x)
    return str(x).strip()

# R-063: nobody's age, birth date or school is recorded anywhere. The note names the cell and never repeats what it holds.
PERSONAL = re.compile(
    r"\baged? (?:of )?\d{1,2}\b|\b\d{1,2}[- ]years?[- ]old\b|\b\d{1,2} años de edad|\b\d{1,2} anos de idade|\bâgée? de \d{1,2} ans"
    r"|\bborn (?:(?:on|in|around|circa) )*(?:\d{1,2} )?(?:[A-Z][a-z]+ )?(?:\d{1,2},? )?(?:19|20)\d\d"
    r"|\bnacid[oa] (?:en|el)[^.;]{0,30}(?:19|20)\d\d|\bnée? (?:en|le)[^.;]{0,25}(?:19|20)\d\d|\bnascid[oa] em[^.;]{0,25}(?:19|20)\d\d"
    r"|\bbirth ?date\b[^.;]{0,20}\d|\bdate of birth\b[^.;]{0,20}\d|\b\d{1,2}th[- ]grader?\b"
    r"|\b(?:high|middle|elementary)[- ]school (?:student|senior|junior|nominee|pupil)", re.I)
# Film titles, synopses and links are not statements about a person's age.
NOT_PERSONAL = {'title', 'film_title', 'themes', 'languages', 'queue_target'}

def personal_notes(rows, sheet, notes):
    hits = collections.defaultdict(set)
    for r in rows:
        who = v(r.get('film_id')) or v(r.get('filmmaker_id')) or v(r.get('queue_id')) or f"row {r.get('_row')}"
        for k, x in r.items():
            if k.startswith('_') or k in NOT_PERSONAL or k.endswith('url') or not isinstance(x, str):
                continue
            if PERSONAL.search(x):
                hits[k].add(v(r.get('filmmaker_id')) if k.startswith(('source_', 'maker_')) and v(r.get('filmmaker_id')) else who)
    for k in sorted(hits):
        ids = sorted(hits[k])
        notes.append(f'PERSONAL {sheet}: {k} may state an age, a birth date or a school (R-063) on {len(ids)}: {", ".join(ids[:25])}')

# R-066 (John, 25 Dec 2026: a "no only wikipedia rule"): no claim rests on Wikipedia, or a copy of it, alone.
WIKI = re.compile(r'(?:^|[/.@\s])(?:wikipedia\.org|wikidata\.org|wikiwand\.com|dbpedia\.org|alchetron\.com|everybodywiki\.com|kiddle\.co)', re.I)
WIKI_CELLS = ('film_source', 'country_source', 'language_source', 'theme_source', 'image_page')
# A cell can also name Wikipedia as its ground in words, with no link ("Edmonton, Alberta (Wikipedia)").
WIKI_WORD = re.compile(r'\b(?:wikipedia|wikidata)\b', re.I)
WIKI_WORD_CELLS = ('affiliation_basis', 'country_basis', 'language_note', 'credit_note', 'image_basis')

def only_wikipedia(r, cells=WIKI_CELLS):
    """The claims on this row that cite Wikipedia and nothing else: 'people' for the identity sources, else the cell's name."""
    out = []
    people = [u for u in [v(r.get(f'source_{i}_url')) for i in (1, 2, 3)]
              + [l.split('|')[0].strip() for l in v(r.get('more_sources')).splitlines()] if u and u != '[clear]']
    if people and all(WIKI.search(u) for u in people):
        out.append('people')
    for c in cells:
        links = [u for u in re.split(r';\s+|\s+\|\s+', v(r.get(c))) if u]
        if links and all(WIKI.search(u) for u in links):
            out.append(c)
    return out

def wikipedia_notes(rows, notes):
    """What Published still rests on Wikipedia alone, one line per claim."""
    found = collections.defaultdict(dict)
    for r in rows:
        for c in only_wikipedia(r):
            key = v(r.get('filmmaker_id')) if c in ('people', 'country_source') else v(r.get('film_id')) or v(r.get('filmmaker_id'))
            found[c][key] = 1
        for c in WIKI_WORD_CELLS:
            if WIKI_WORD.search(v(r.get(c))):
                found[c + ' names Wikipedia'][v(r.get('filmmaker_id')) if c.endswith('_basis') and c != 'image_basis' else v(r.get('film_id'))] = 1
        first = v(r.get('source_1_url'))
        if WIKI.search(first) and 'people' not in only_wikipedia(r, ()):
            found['first source, with another behind it'][v(r.get('filmmaker_id'))] = 1
    for c, ids in sorted(found.items()):
        notes.append(f'WIKIPEDIA Published: {c} on {len(ids)}: {", ".join(list(ids)[:40])}')

def check_rows(rows, L, sheet, statuses, errors, notes):
    personal_notes(rows, sheet, notes)
    langs, themes, countries = set(L.get('language', [])), set(L.get('theme', [])), set(L.get('country code', []))
    forms, lengths, entities = set(L.get('form', [])), set(L.get('length', [])), set(L.get('entity', []))
    by_maker = collections.defaultdict(list)
    for r in rows:
        where = f"{sheet} row {r['_row']}"
        if not v(r.get('filmmaker_id')):
            directors = r.get('_target_directors') or []
            if sheet == 'Queue' and len(directors) > 1:
                # A correct row aimed at a co-directed film may leave filmmaker_id blank: its film facts go to every
                # director's credit row. A change to one director's credit needs that director's filmmaker_id.
                credit = [c for c in CREDIT_COLS if v(r.get(c)) and not (c == 'film_id' and v(r.get(c)) == v(r.get('queue_target')))]
                if v(r.get('queue_action')) == 'correct' and not credit:
                    continue
                errors.append(
                    f"{where}: filmmaker_id is empty for co-directed film "
                    f"{v(r.get('queue_target'))}; "
                    + (f"{', '.join(credit)} belong to one director's credit: name the filmmaker_id ({', '.join(directors)})"
                       if credit else f"name the filmmaker_id ({', '.join(directors)})")
                )
            else:
                errors.append(f'{where}: filmmaker_id is empty')
            continue
        by_maker[v(r['filmmaker_id'])].append(r)
        if statuses and v(r.get('status')) not in statuses:
            errors.append(f"{where}: status \"{v(r.get('status'))}\" is not one of {statuses}")
        if v(r.get('entity')) and v(r.get('entity')) not in entities:
            errors.append(f"{where}: entity \"{v(r.get('entity'))}\" (use Person, Collective or Collaborator (Non-Indigenous))")
        for c in split_list(r.get('country_codes')):
            if c not in countries:
                errors.append(f'{where}: country code "{c}" is not in the country list (atlas/master/lists/countries.csv)')
        for l in split_list(r.get('languages')):
            if l not in langs:
                errors.append(f'{where}: language "{l}" is not in the language list (atlas/master/lists/languages.csv; add it there first)')
        for t in split_list(r.get('themes')):
            if t not in themes:
                errors.append(f'{where}: theme "{t}" is not one of the themes (atlas/master/lists/themes.csv)')
        genres = split_list(r.get('form'))   # one to four genres, the film's main one first (2 Jan 2027)
        for g in genres:
            if g not in forms:
                errors.append(f'{where}: genre "{g}" is not in the list (atlas/master/lists/forms.csv)')
        if len(genres) > 4 or len(set(genres)) < len(genres):
            errors.append(f'{where}: form takes one to four genres, each once')
        if v(r.get('length')) and v(r.get('length')) not in lengths:
            errors.append(f"{where}: length \"{v(r.get('length'))}\" is not in the list")
        for c in ('source_1_url', 'source_2_url', 'source_3_url', 'film_source', 'image_url', 'image_page', 'watch_1_url', 'watch_2_url', 'language_source', 'theme_source', 'evidence_url'):
            for u in ([x for x in v(r.get(c)).split('; ') if x] if c == 'language_source' else ([v(r.get(c))] if v(r.get(c)) else [])):
                if not re.match(r'(https?://|assets/)', u):
                    errors.append(f'{where}: {c} "{u[:60]}" is not a link')
        for c, lst in (('credit', 'credit role'), ('affiliation_basis', 'affiliation basis'), ('country_basis', 'country basis'), ('review_status', 'review status')):
            cats = L.get(lst)
            val = v(r.get(c))
            if cats and val and val.split(' — ')[0] not in cats:
                errors.append(f'{where}: {c} "{val[:50]}" must start with one of the {lst} values (atlas/master/lists/) (then optionally " — " and detail)')
        y = r.get('year')
        if v(y) and not re.fullmatch(r'\d{4}', v(y)):
            notes.append(f'{where}: year "{v(y)}" is not a four-digit year')
        new_film = sheet == 'Queue' and v(r.get('film_id')) and v(r.get('queue_action')) in ('add filmmaker', 'add film')
        if new_film and not v(r.get('title')):
            errors.append(f'{where}: new film has no title')
        if new_film and not v(r.get('film_source')):
            errors.append(f'{where}: new film has no film_source (the page that credits the director)')
    for mid, rs in by_maker.items():
        # A Queue correct/remove row is a PATCH, not a second filmmaker
        # biography. In particular, a sparse film correction has only its
        # filmmaker_id set, and its blank maker fields mean "leave unchanged".
        # Compare actual filmmaker records strictly, including blank values.
        full = [r for r in rs if sheet != 'Queue'
                or v(r.get('queue_action')) not in ('correct', 'remove')]
        for c in MAKER_COLS:
            vals = {v(r.get(c)) for r in full}
            if len(vals) > 1:
                errors.append(
                    f"{sheet}: filmmaker {mid} has different {c} on rows "
                    f"{', '.join(str(r['_row']) for r in full)} — make them agree"
                )

        # Multiple corrections to the filmmaker itself may touch different
        # fields. Empty cells are not modifications, but two *nonempty*
        # proposed values for the same field must not contradict one another.
        patches = [r for r in rs if sheet == 'Queue'
                   and v(r.get('queue_action')) == 'correct'
                   and v(r.get('queue_target')) == mid]
        for c in MAKER_COLS:
            values = {v(r.get(c)) for r in patches if v(r.get(c))}
            if len(values) > 1:
                errors.append(
                    f"{sheet}: filmmaker {mid} has conflicting corrections "
                    f"to {c} on rows {', '.join(str(r['_row']) for r in patches)}"
                )

        if full:
            # A lead may lack an affiliation source; a proposed new
            # filmmaker may not. Film corrections do not introduce a maker.
            newcomers = [r for r in full if v(r.get('queue_action')) == 'add filmmaker']
            missing = next((r for r in newcomers if not v(r.get('source_1_url'))), None)
            if sheet == 'Queue' and missing:
                errors.append(
                    f"{sheet} row {missing['_row']}: new filmmaker {mid} "
                    f"has no source_1_url (the page that names their people)"
                )
            elif not v(full[0].get('source_1_url')):
                notes.append(f'{sheet}: {mid} has no source listed')
    return by_maker

def work_title(value):
    """Conservative title comparison: punctuation, case and diacritics only."""
    return ''.join(c for c in unicodedata.normalize('NFKD', v(value)).casefold()
                   if c.isalnum())


def compatible_titles(a, b):
    a, b = work_title(a), work_title(b)
    return not a or not b or a == b


def film_conflict(a, b):
    out = []
    if not compatible_titles(a.get('title'), b.get('title')):
        out.append('different titles')
    if v(a.get('year')) and v(b.get('year')) and v(a.get('year')) != v(b.get('year')):
        out.append('different years')
    return ' and '.join(out)


def relation_notes(rows):
    """Existing discrepancies are a repair ledger, not a reason to stop every build."""
    notes = []
    works = collections.defaultdict(list)
    makers = {}
    for r in rows:
        makers[v(r.get('filmmaker_id'))] = r
        if v(r.get('film_id')):
            works[v(r['film_id'])].append(r)
    for fid, rs in works.items():
        for i, a in enumerate(rs):
            for b in rs[i+1:]:
                reason = film_conflict(a, b)
                if reason:
                    notes.append(f'RELATION film {fid}: {reason}: {v(a.get("title"))} [{v(a.get("filmmaker_id"))}] / {v(b.get("title"))} [{v(b.get("filmmaker_id"))}]')
    for mid, r in makers.items():
        entity = v(r.get('entity'))
        if entity == 'Collaborator (Non-Indigenous)':
            continue  # nation/lands may describe a collaboration, not personal identity
        if 'not an identity claim' in v(r.get('affiliation_basis')).lower():
            notes.append(f'RELATION filmmaker {mid}: collaboration evidence cannot establish personal affiliation')
        if not v(r.get('source_1_quote')):
            notes.append(f'RELATION filmmaker {mid}: missing identity quotation')
    return notes


def check_new_relations(rows, published, errors):
    """Guard new transactions, including simultaneous proposals, before merge."""
    works = collections.defaultdict(list)
    for p in published:
        if v(p.get('film_id')):
            works[v(p['film_id'])].append(p)
    for r in rows:
        if v(r.get('queue_status')) not in ('new', 'accepted'):
            continue
        action = v(r.get('queue_action'))
        if action not in ('add filmmaker', 'add film', 'lead'):
            continue
        if action == 'lead' and v(r.get('queue_status')) != 'accepted':
            continue
        fid, mid = v(r.get('film_id')), v(r.get('filmmaker_id'))
        where = f"Queue row {r['_row']}"
        if v(r.get('title')) and not fid:
            errors.append(f'{where}: named work has no film_id')
        if fid:
            for other in works[fid]:
                reason = film_conflict(r, other)
                if reason:
                    errors.append(f'{where}: film_id {fid} has {reason}; compare {v(other.get("title"))!r} ({v(other.get("filmmaker_id"))}) and assign separate IDs or reconcile the shared work')
                    if v(other.get('queue_action')) in ('add filmmaker', 'add film', 'lead'):
                        errors.append(f"Queue row {other['_row']}: film_id {fid} conflicts with row {r['_row']}")
                elif mid == v(other.get('filmmaker_id')):
                    errors.append(f'{where}: duplicate filmmaker/film credit {mid} / {fid}')
                else:
                    links = set(split_list(r.get('co_directed_with'))) | set(split_list(other.get('co_directed_with')))
                    named = {mid, v(other.get('filmmaker_id')), v(r.get('name')), v(other.get('name'))} - {''}
                    same_source = v(r.get('film_source')) and v(r.get('film_source')) == v(other.get('film_source'))
                    if not same_source and not links.intersection(named):
                        errors.append(f'{where}: shared film_id {fid} needs a common credit source or explicit co-director reference')
            works[fid].append(r)
        if action == 'add filmmaker':
            if v(r.get('entity')) != 'Collaborator (Non-Indigenous)':
                if not v(r.get('source_1_quote')):
                    errors.append(f'{where}: Indigenous filmmaker needs a person-specific identity quotation')
                if 'not an identity claim' in v(r.get('affiliation_basis')).lower():
                    errors.append(f'{where}: collaboration evidence is not an Indigenous identity claim; review entity classification')
    check_corrected_relations(rows, published, errors)


FILM_KEYS = ('film_id', 'title', 'year', 'co_directed_with', 'film_source')


def check_corrected_relations(rows, published, errors):
    """Corrections can move a credit to another film_id or retitle a shared work. Build the graph as it would be after
    every pending film correction, and stop only the conflicts the corrections create (legacy discrepancies stay notes).
    A co-director left behind on the old ID by a move is also an error: co-directors move together."""
    before = {}
    for p in published:
        if v(p.get('film_id')):
            before[(v(p.get('filmmaker_id')), v(p['film_id']))] = p
    after = dict(before)
    moved = []
    for r in rows:
        if v(r.get('queue_status')) not in ('new', 'accepted') or v(r.get('queue_action')) != 'correct':
            continue
        key = (v(r.get('filmmaker_id')), v(r.get('queue_target')))
        if key not in before or not any(v(r.get(k)) for k in FILM_KEYS):
            continue
        if key not in after:
            errors.append(f"Queue row {r['_row']}: correction target {key} was already moved by another correction")
            continue
        res = dict(after.pop(key))
        for k in FILM_KEYS:
            if v(r.get(k)):
                res[k] = r.get(k)
        new = (key[0], v(res.get('film_id')))
        if new in after:
            errors.append(f"Queue row {r['_row']}: correction would duplicate credit {new}")
            after[key] = before[key]
            continue
        after[new] = res
        moved.append((r, key, new))

    def conflicts(state, key):
        out = {}
        for (om, of), o in state.items():
            if of == key[1] and om != key[0]:
                reason = film_conflict(state[key], o)
                if reason:
                    out[om] = (reason, o)
        return out

    for r, old, new in moved:
        where = f"Queue row {r['_row']}"
        if new not in after:
            continue
        was = conflicts(before, old) if old[1] == new[1] else {}
        for om, (reason, o) in conflicts(after, new).items():
            if set(reason.split(' and ')) - set(was.get(om, ('',))[0].split(' and ')):
                errors.append(f'{where}: after this correction film_id {new[1]} has {reason}: compare {v(o.get("title"))!r} ({om})')
        if old[1] != new[1]:
            for co in split_list(before[old].get('co_directed_with')):
                if (co, old[1]) in after and (co, new[1]) not in after:
                    errors.append(f'{where}: moves {old[0]} from {old[1]} to {new[1]} but co-director {co} stays on {old[1]}; move co-directors together')


def check_ids(rows, table, errors, notes):
    """The master's ids follow the scheme (DIR-NNNN, FILM-NNNN) once it is in force. co_directed_with may also name a
    co-director who is not published (a name, or the id of a lead), but never an id that has been replaced."""
    other = set()
    for r in rows:
        where = f"Published row {r['_row']}"
        mid, fid = v(r.get('filmmaker_id')), v(r.get('film_id'))
        if mid and not IDS.is_canonical(mid, 'filmmaker'):
            errors.append(f'{where}: filmmaker_id "{mid}" is not a DIR-NNNN id' + (f' (it was replaced by {table.resolve(mid)})' if table.is_former(mid) else ''))
        if fid and not IDS.is_canonical(fid, 'film'):
            errors.append(f'{where}: film_id "{fid}" is not a FILM-NNNN id' + (f' (it was replaced by {table.resolve(fid)})' if table.is_former(fid) else ''))
        for t in split_list(r.get('co_directed_with')):
            if table.is_former(t):
                errors.append(f'{where}: co_directed_with names {t}, which was replaced by {table.resolve(t)}')
            elif not IDS.is_canonical(t, 'filmmaker'):
                other.add(t)
    if other:
        notes.append(f'Published: co_directed_with names {len(other)} co-directors who are not published (names or ids of unpublished records)')

def film_fact_notes(rows, look):
    """Facts kept on every credit row of a film that should agree (notes for now: the copies are being reconciled), and
    language_codes that differ from the language list (the merge rewrites them)."""
    notes, works = [], collections.defaultdict(list)
    for r in rows:
        if v(r.get('film_id')):
            works[v(r['film_id'])].append(r)
    differ = collections.Counter()
    films = []
    for fid, rs in works.items():
        cols = [c for c in FILM_FACT_COLS if len({v(r.get(c)) for r in rs}) > 1]
        if len(rs) > 1 and cols:
            differ.update(cols)
            films.append(fid)
    if films:
        notes.append(f'Published: {len(films)} co-directed films have different film facts on their directors\' rows '
                     f'({", ".join(f"{c} {n}" for c, n in differ.most_common())}); one correct row aimed at the film_id, '
                     f'with filmmaker_id blank, sets them on every row: {", ".join(sorted(films)[:30])}' + (' …' if len(films) > 30 else ''))
    bad = [v(r.get('film_id')) for r in rows if v(r.get('language_codes')) != SEP.join((look.get(l) or '—') for l in split_list(r.get('languages')))]
    if bad:
        notes.append(f'Published: language_codes differs from the language list on {len(bad)} rows (the next merge rewrites it): {", ".join(bad[:20])}')
    return notes

def check_published(rows, wb, table=None):
    errors, notes = [], []
    L = lists_of(wb)
    notes += film_fact_notes(rows, language_lookup(wb))
    wikipedia_notes(rows, notes)
    check_rows(rows, L, 'Published', L.get('status (Published)', ON_MAP), errors, notes)
    if table is not None:
        check_ids(rows, table, errors, notes)
        IDS.check_states(rows, table, errors, notes)   # every id's recorded state (atlas/master/ids.csv)
    # the same film_id on several filmmakers' rows is a co-directed film; twice for one filmmaker is a duplicate
    ids = collections.Counter((v(r.get('filmmaker_id')), v(r.get('film_id'))) for r in rows if v(r.get('film_id')))
    for (mid, fid), n in ids.items():
        if n > 1:
            errors.append(f'Published: film_id {fid} appears {n} times for filmmaker {mid}')
    return errors, relation_notes(rows) + notes

def clear_cells(rows, errors):
    """A correct row's "[clear]" cell empties that cell in Published. Checked here, then read as blank by the rest of
    the check (the merge applies it)."""
    for r in rows:
        cols = [c for c, x in r.items() if isinstance(c, str) and not c.startswith('_') and v(x) == IDS.CLEAR]
        for c in cols:
            if v(r.get('queue_action')) != 'correct':
                errors.append(f"Queue row {r['_row']}: \"{IDS.CLEAR}\" in {c} is only for a correct row")
            elif c in IDS.NO_CLEAR or c in ('queue_action', 'queue_target', 'queue_status', 'proposed_by', 'proposed_on', 'evidence_url', 'review_note', 'qid'):
                errors.append(f"Queue row {r['_row']}: {c} cannot be cleared")
            r[c] = ''
        if cols:
            r['_clear'] = cols

def provisional_ids(rows):
    """New rows may leave their ids blank (the merge numbers them): a blank filmmaker_id on an add filmmaker or lead
    row stands for "the new filmmaker of this name", a blank film_id on a titled new credit for a film of its own."""
    for r in rows:
        a = v(r.get('queue_action'))
        if a in ('add filmmaker', 'lead') and not v(r.get('filmmaker_id')) and v(r.get('name')):
            r['filmmaker_id'] = 'new filmmaker: ' + v(r['name'])
        if a in ('add filmmaker', 'add film', 'lead') and not v(r.get('film_id')) and v(r.get('title')):
            r['film_id'] = f"new film: row {r['_row']}"

def check_queue(rows, wb, published_rows, table=None):
    errors, notes = [], []
    L = lists_of(wb)
    rows = [r for r in rows if v(r.get('queue_status')) not in ('merged', 'removed', 'rejected')]  # history rows are not re-checked
    pub_makers = {v(r.get('filmmaker_id')) for r in published_rows}
    pub_films = {v(r.get('film_id')) for r in published_rows if v(r.get('film_id'))}
    film_directors = collections.defaultdict(set)
    for p in published_rows:
        if v(p.get('film_id')) and v(p.get('filmmaker_id')):
            film_directors[v(p['film_id'])].add(v(p['filmmaker_id']))

    valid_rows = []
    for r in rows:
        where = f"Queue row {r['_row']}"
        a, s = v(r.get('queue_action')), v(r.get('queue_status'))
        # Malformed CSV continuations can land in action/status columns.
        # Flag the root error once; inspecting their shifted fields as if
        # they were real data produces dozens of false diagnoses.
        if a not in QUEUE_ACTIONS or s not in QUEUE_STATUSES:
            errors.append(
                f'{where}: malformed Queue action/status ({a!r}, {s!r}); '
                'inspect CSV quoting and column alignment'
            )
            continue
        r['_queue'] = True
        r['_target_directors'] = sorted(film_directors.get(v(r.get('queue_target')), ()))
        valid_rows.append(r)
    clear_cells(valid_rows, errors)
    if table is not None:
        provisional_ids(valid_rows)

    check_rows(valid_rows, L, 'Queue', None, errors, notes)
    for r in valid_rows:
        where = f"Queue row {r['_row']}"
        a, s = v(r.get('queue_action')), v(r.get('queue_status'))
        if a in ('add filmmaker', 'add film', 'correct') and not v(r.get('evidence_url')):
            errors.append(f'{where}: {a} needs an evidence_url')
        # R-066: nothing new goes on with Wikipedia as its only source (a lead may still start from it).
        if a in ('add filmmaker', 'add film', 'correct') and s in ('new', 'accepted'):
            for c in only_wikipedia(r):
                if c == 'people' and a == 'correct':
                    continue   # a correction may fill one slot beside sources the row does not repeat; Published is checked whole
                errors.append(f'{where}: {"the filmmaker\'s people rest" if c == "people" else c + " rests"} on Wikipedia alone (R-066): cite another page')
            for c in ('affiliation_basis', 'country_basis'):
                if WIKI_WORD.search(v(r.get(c))):
                    errors.append(f'{where}: {c} names Wikipedia as its ground (R-066): name the page that says it')
        if a != 'lead' and not v(r.get('proposed_by')):
            errors.append(f'{where}: proposed_by is empty')
        t = v(r.get('queue_target'))
        if a in ('correct', 'remove') and t not in pub_makers and t not in pub_films:
            errors.append(f'{where}: {a} needs queue_target = an existing filmmaker_id or film_id (got "{t}")')
        if a == 'add filmmaker' and v(r.get('filmmaker_id')) in pub_makers:
            errors.append(f'{where}: filmmaker_id {v(r.get("filmmaker_id"))} already exists in Published — use add film or correct')
        if a == 'add film' and v(r.get('filmmaker_id')) not in pub_makers:
            notes.append(f'{where}: add film for a filmmaker who is not published yet ({v(r.get("filmmaker_id"))})')
        if a in ('add filmmaker', 'add film') and v(r.get('film_id')) in pub_films and not v(r.get('co_directed_with')) \
                and not v(r.get('credit')).startswith(('Producer', 'Writer', 'Crew', 'Other role')):   # not a director of it (R-065)
            errors.append(f'{where}: film_id {v(r.get("film_id"))} already exists in Published — use correct, or list the co-directors in co_directed_with')
    check_new_relations(valid_rows, published_rows, errors)
    return errors, notes

if __name__ == '__main__':
    import build, atlasio
    wb = atlasio.load(sys.argv[1])
    pub = build.read_sheet(wb['Published'], PUBLISHED_COLS)
    q = build.read_sheet(wb['Queue'], QUEUE_COLS)
    table = IDS.load(sys.argv[1]) if IDS.active(sys.argv[1]) else None
    e1, n1 = check_published(pub, wb, table)
    import os, merge
    fp_file = atlasio.fp_path(sys.argv[1])
    if os.path.exists(fp_file):
        fp = merge.fingerprint(wb['Published'])
        if fp != open(fp_file).read().strip() and merge.legacy_fingerprint(sys.argv[1], wb['Published']) != open(fp_file).read().strip():
            e1.append('Published was changed outside the merge step. Proposals go in the Queue; only tools/atlas/merge.py changes Published.')
    e2, n2 = check_queue(q, wb, pub, table)
    # the Atlas Lands table: every land id in a lands cell must be in it; the table and its proposals are well formed
    e3, n3 = LANDS.check(sys.argv[1], [(f"Published {r['filmmaker_id']}", r.get('lands')) for r in pub])
    e4, n4 = LANDS.check(None, [(f"Queue row {r['_row']}", r.get('lands')) for r in q if v(r.get('queue_status')) in ('new', 'needs more', 'accepted')],
                         table=LANDS.read(sys.argv[1]))
    # land links: a new or changed link names the person's own people or community (John, 13 Dec 2026)
    e5, n5 = LANDS.check_links(q, pub, LANDS.read_with_pending(sys.argv[1]), LANDS.read_pairs(sys.argv[1]),
                               table.resolve if table is not None else (lambda x: v(x)))
    e1, n1, e2, n2 = e1 + e3, n1 + n3, e2 + e4 + e5, n2 + n4 + n5
    for e in e1 + e2:
        print('ERROR', e)
    print(f'{len(pub)} Published rows ({"films and credits tables" if master_layout(sys.argv[1]) == "split" else "one row per credit"}), '
          f'{len(q)} Queue rows | {len(e1) + len(e2)} errors | {len(n1) + len(n2)} notes')
    relation = [n for n in n1 + n2 if n.startswith(('RELATION ', 'LANDS '))]
    for n in relation + [n for n in n1 + n2 if not n.startswith(('RELATION ', 'LANDS '))][:40]:
        print('note', n)
    sys.exit(1 if e1 or (e2 and '--published-only' not in sys.argv) else 0)
