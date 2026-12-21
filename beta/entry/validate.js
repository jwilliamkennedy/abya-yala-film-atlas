// Check the form locally. The Worker enforces roles. Python validates again before the Queue check.
// validateEntry(schema, body, role) -> {ok, errors: [plain sentences], entry: {kind, target, fields, note}}

const TOP_KEYS = ['kind', 'target', 'fields', 'note'];

export function splitList(value) {
  const parts = Array.isArray(value) ? value : String(value ?? '').split(';');
  const out = [];
  for (const p of parts) {
    const t = String(p ?? '').trim();
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}

function labelOf(f) { return f.label || f.name; }

export function validateEntry(schema, body, role) {
  const errors = [];
  const fail = (m) => { errors.push(m); };
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {ok: false, errors: ['The entry is empty.'], entry: null};
  }
  for (const k of Object.keys(body)) {
    if (k === 'publish') fail('Entries go to the beta only; the main site is changed by the separate push.');
    else if (!TOP_KEYS.includes(k)) fail(`Unknown part of the entry: ${k}.`);
  }
  const kind = schema.kinds[body.kind];
  if (!kind) return {ok: false, errors: errors.concat(['Choose what kind of entry this is.']), entry: null};
  if (kind.owners_only && role !== 'owner') fail('Only an owner of the atlas can do this.');

  const P = schema.patterns;
  const re = (name) => new RegExp(P[name]);
  const target = String(body.target ?? '').trim();
  if (kind.target === null && target) fail('This kind of entry has no record to aim at.');
  if (kind.target === 'filmmaker' && !re('filmmaker_id').test(target)) fail('Choose the filmmaker this is about.');
  if (kind.target === 'film' && !re('film_id').test(target)) fail('Choose the film this is about.');
  if (kind.target === 'any' && !re('filmmaker_id').test(target) && !re('film_id').test(target)) fail('Choose the filmmaker or film this is about.');
  if (kind.target === 'land' && !re('land_id').test(target)) fail('Choose the land this is about.');

  const given = body.fields ?? {};
  if (typeof given !== 'object' || Array.isArray(given)) fail('The entry has no fields.');
  const byName = Object.fromEntries(kind.fields.map((f) => [f.name, f]));
  for (const k of Object.keys(given || {})) if (!byName[k]) fail(`Unknown box: ${k}.`);

  const L = schema.lists, lim = schema.limits, CLEAR = schema.clear;
  const fields = {};
  for (const f of kind.fields) {
    const raw = given?.[f.name];
    if (raw === undefined || raw === null) continue;
    if (f.owners_only && role !== 'owner') { fail(`${labelOf(f)}: only an owner of the atlas can change this.`); continue; }
    if (typeof raw !== 'string' && !(f.type === 'multi' && Array.isArray(raw)) && !(f.type === 'lands' && Array.isArray(raw))) {
      fail(`${labelOf(f)}: not text.`); continue;
    }
    let value = Array.isArray(raw) ? raw : raw.trim();
    if (!Array.isArray(value) && value === '') continue;
    if (!Array.isArray(value) && value === CLEAR) {
      if (!kind.correction) fail(`${labelOf(f)}: a box can only be emptied in a correction.`);
      else if (schema.no_clear.includes(f.name)) fail(`${labelOf(f)} cannot be emptied.`);
      else fields[f.name] = CLEAR;
      continue;
    }
    switch (f.type) {
      case 'text':
        if (value.length > lim.text) fail(`${labelOf(f)}: too long.`);
        if (/[\r\n]/.test(value)) fail(`${labelOf(f)}: one line only.`);
        break;
      case 'textarea':
        if (value.length > lim.textarea) fail(`${labelOf(f)}: too long.`);
        break;
      case 'url':
        if (!re('url').test(value)) fail(`${labelOf(f)}: give the full web address of the page, starting with https://.`);
        break;
      case 'year':
        if (!re('year').test(value)) fail(`${labelOf(f)}: four digits, for example 2019.`);
        break;
      case 'minutes':
        if (!re('minutes').test(value)) fail(`${labelOf(f)}: a whole number of minutes.`);
        break;
      case 'detail':
        if (!re('detail').test(value)) fail(`${labelOf(f)}: say what kind of page it is and choose A, B, C or D.`);
        break;
      case 'filmmaker_id':
        if (!re('filmmaker_id').test(value)) fail(`${labelOf(f)}: choose a filmmaker from the list.`);
        break;
      case 'filmmaker_ids': {
        const items = splitList(value);
        if (items.some((x) => !re('filmmaker_id').test(x))) fail(`${labelOf(f)}: choose filmmakers from the list.`);
        value = items.join('; ');
        break;
      }
      case 'coordinate':
        if (!re('coordinate').test(value) || Math.abs(Number(value)) > 180) fail(`${labelOf(f)}: a number such as -90.5521.`);
        break;
      case 'land_new_id':
        if (!re('land_new_id').test(value)) fail(`${labelOf(f)}: LAND-ICA- then capital letters, for example LAND-ICA-SUMPANGO.`);
        break;
      case 'yes':
        if (value !== 'yes') fail(`${labelOf(f)}: tick it or leave it.`);
        break;
      case 'select':
        if (!L[f.list].includes(value)) fail(`${labelOf(f)}: choose one of the words offered.`);
        break;
      case 'multi': {
        const items = splitList(value);
        const bad = items.filter((x) => !L[f.list].includes(x));
        if (bad.length) fail(`${labelOf(f)}: not in the list: ${bad.join(', ')}.`);
        value = items.join('; ');
        break;
      }
      case 'lands': {
        const items = splitList(value);
        const bad = items.filter((x) => !re('land_entry').test(x));
        if (bad.length) fail(`${labelOf(f)}: choose lands from the list (${bad.join(', ')}).`);
        value = items.join('; ');
        break;
      }
      default:
        fail(`${labelOf(f)}: unknown kind of box.`);
    }
    if (value !== '') fields[f.name] = value;
  }

  const has = (n) => fields[n] !== undefined && fields[n] !== CLEAR;
  if (!fields.evidence_url) {
    const from = (kind.evidence_default || []).find((n) => has(n));
    if (from) fields.evidence_url = fields[from];
  }
  for (const f of kind.fields) {
    if (f.required && fields[f.name] === undefined) fail(`${labelOf(f)}: needed.`);
    if (f.with && f.with.some(has) && !has(f.name)) fail(`${labelOf(f)}: needed with what you entered.`);
    if (f.within && has(f.name) && has(f.within) && !splitList(fields[f.within]).includes(fields[f.name])) {
      fail(`${labelOf(f)}: must be one of the themes chosen.`);
    }
  }
  if (kind.correction && !Object.keys(fields).some((n) => !['credit_of', 'request_review', 'evidence_url'].includes(n))) fail('Nothing was changed.');
  if (fields.lat !== undefined && fields.lat !== CLEAR && Math.abs(Number(fields.lat)) > 90) fail('Latitude: between -90 and 90.');
  if (body.kind === 'remove' && re('filmmaker_id').test(target) && fields.credit_of) {
    fail('Whose credit: only for a film.');
  }
  const note = String(body.note ?? '').trim();
  if (note.length > lim.note) fail('The note is too long.');

  return {ok: errors.length === 0, errors, entry: {kind: body.kind, target, fields, note}};
}

// Why an entry would be held for John rather than accepted (shown by the page before sending; the apply step decides,
// and also holds an entry about someone once taken off the atlas).
export function holdReasons(schema, entry, role) {
  const H = schema.hold, f = entry.fields || {}, out = [];
  if (f[H.review_field] === 'yes') out.push('you requested review');
  if (role === 'editor') {
    if ((H.editor_review[entry.kind] || []).some((name) => f[name])) out.push('this change needs independent review');
    if (Object.values(f).includes(schema.clear)) out.push('you are clearing existing information');
  }
  if (schema.kinds[entry.kind]?.correction && f.for_john &&
      Object.keys(f).every((k) => ['for_john', 'evidence_url', 'request_review', 'credit_of'].includes(k))) out.push('you submitted a question');
  if (f[H.minor_field] === 'yes') out.push('the person may be under 18');
  if (H.bases.includes(f.affiliation_basis)) out.push('the source speaks of heritage or descent');
  else {
    const words = new RegExp(H.words, 'i');
    if (H.word_fields.some((n) => typeof f[n] === 'string' && words.test(f[n]))) out.push('the wording speaks of descent, heritage or roots');
  }
  return out;
}
