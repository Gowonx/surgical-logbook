// The logbook's own format: which parts a case has, the fields a person adds, and what goes on paper.
// The date, hospital, firm, procedure, diagnosis and the person's own part are always there, because the charts count them.
// A part that is switched off is hidden everywhere. What was written in it stays in the case and comes back with the part.
const PIECES = [
  ['The case', [['ind', 'Indication'], ['urgency', 'Elective or emergency'], ['size', 'Major or minor']]],
  ['Operation details', [['approach', 'Approach', 'Or the site, level or technique'], ['parts', 'Parts you did', 'Opening, main step, closing'], ['mins', 'Time'], ['loss', 'Blood loss'], ['comp', 'Complication']]],
  ['The patient', [['age', 'Age'], ['sex', 'Sex']]],
  ['Place, supervisor and notes', [['setting', 'Setting', 'Theatre, ward or clinic'], ['sup', 'Supervisor and signatures'], ['notes', 'Notes', 'Never part of what a supervisor signs']]],
];
const ANSWERS = { choice: 'A choice', yesno: 'Yes or no', number: 'A number', text: 'Words' }, ASKED_ON = { procedure: 'Procedures', clerked: 'Clerkships', both: 'Both' }, OWN_MOST = 12, CHOICES_MOST = 12;
const IDEAS = [
  { name: 'Anaesthesia', type: 'choice', options: ['General', 'Spinal', 'Regional block', 'Local', 'Sedation'], on: 'procedure' }, { name: 'ASA grade', type: 'choice', options: ['I', 'II', 'III', 'IV', 'V'], on: 'procedure' },
  { name: 'Implant', type: 'text', on: 'procedure' }, { name: 'Outcome', type: 'choice', options: ['Discharged', 'Still in hospital', 'Referred', 'Died'], on: 'both' }, { name: 'What I learned', type: 'text', on: 'both' },
];
// What can be left off the paper. Notes are private, so they are the only part that has to be switched on.
const PRINTS = [
  ['Pages', [['totals', 'Totals by procedure'], ['needs', 'Required numbers'], ['procs', 'Every procedure'], ['clerks', 'Every clerkship'], ['review', 'Space for a supervisor’s comment']]],
  ['In each case', [['patient', 'Patient’s age and sex'], ['ind', 'Indication'], ['details', 'Type and operation details'], ['own', 'Your own fields'], ['place', 'Setting and hospital'], ['sup', 'Supervisors and signatures'], ['notes', 'Your notes']]],
];

/* ---------- what is kept ---------- */
const OWN_ID = /^[a-z0-9-]{1,40}$/i, tidyLine = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
function cleanField(d) {
  if (!d || typeof d !== 'object' || !OWN_ID.test(d.id) || !tidyLine(d.name, 40) || !Object.hasOwn(ANSWERS, d.type)) return null;
  const options = d.type === 'choice' && Array.isArray(d.options) ? [...new Set(d.options.map((o) => tidyLine(o, 40)).filter(Boolean))].slice(0, CHOICES_MOST) : [];
  return { id: d.id, name: tidyLine(d.name, 40), type: d.type, options, unit: d.type === 'number' ? tidyLine(d.unit, 12) : '', on: Object.hasOwn(ASKED_ON, d.on) ? d.on : 'procedure', need: d.need === true, gone: d.gone === true };
}
function cleanFormat(f) {
  const keys = PIECES.flatMap((g) => g[1].map((p) => p[0])), seen = new Set(), prints = PRINTS.flatMap((g) => g[1].map((p) => p[0]));
  return { off: keys.filter((k) => Array.isArray(f?.off) && f.off.includes(k)), own: (Array.isArray(f?.own) ? f.own : []).map(cleanField).filter((d) => d && !seen.has(d.id) && seen.add(d.id)).slice(0, 60), print: Object.fromEntries(prints.filter((k) => typeof f?.print?.[k] === 'boolean').map((k) => [k, f.print[k]])) };
}
// The answers to a person's own fields, as they are kept in a case: { field id: text }.
const cleanOwn = (v) => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k, x]) => OWN_ID.test(k) && typeof x === 'string' && x.trim()).slice(0, 60).map(([k, x]) => [k, x.trim().slice(0, 300)])) : {});
const STANDARD = cleanFormat(null);
let format = STANDARD, editing = null, seeAll = false; // the person's own; the institution whose format is being changed; true while a case someone sent is drawn
// Who trains in an institution logs the way it asks: with its format, or with the standard if it has not set one. A private logbook has the person's own.
const ruling = () => (SRV && (trains().find((p) => p.format) || trains()[0])) || null;
const inForce = () => { const p = editing || ruling(); return p ? p.format || STANDARD : format; };
const asks = (k) => seeAll || !inForce().off.includes(k);
// Fields that are only needed to name answers already given: those of a private logbook stay readable after joining an institution.
const knownFields = () => { const own = inForce().own; return own.concat(format.own.filter((d) => !own.some((x) => x.id === d.id))); };
const ownOf = (kind) => inForce().own.filter((d) => !d.gone && (d.on === 'both' || d.on === kind));
const sayOwn = (d, v) => (v ? `${v}${d.unit ? ` ${d.unit}` : ''}` : '');
const ownRows = (c) => (c.own ? knownFields().filter((d) => c.own[d.id]).map((d) => [d.name, sayOwn(d, c.own[d.id])]) : []);
const sameOwn = (a, b) => [...new Set([...Object.keys(a.own || {}), ...Object.keys(b.own || {})])].every((k) => (a.own?.[k] || '') === (b.own?.[k] || ''));

/* ---------- a case in words, without the parts that are switched off or empty ---------- */
let onSheet = false; // true while something is drawn for paper, where the person's choices for printing count as well
const shows = (k, sheet = k) => asks(k) && (!onSheet || printed(sheet));
const asLine = (a) => { const t = a.filter(Boolean).join(', '); return t && t[0].toUpperCase() + t.slice(1); };
const whoText = (c) => asLine([shows('age', 'patient') && c.age, shows('sex', 'patient') && c.sex && c.sex.toLowerCase()]);
const typeText = (c) => (c.kind === 'procedure' ? asLine([shows('size', 'details') && c.size, shows('urgency', 'details') && c.urgency && c.urgency.toLowerCase()]) : '');
const placeText = (c) => [asks('setting') && c.setting, c.hospital, c.rotation].filter(Boolean).join(', ');
const nameOf = (k) => knownFields().find((d) => `own-${d.id}` === k)?.name || '';

/* ---------- the fields in the form ---------- */
const ownValue = (f, d) => String(f.own?.[d.id] || '');
// Two kinds of trouble: an answer that has to be there, and one that could point to a patient.
function ownProblems(f, e) {
  ownOf(f.kind).forEach((d) => {
    const v = ownValue(f, d).trim(), k = `own-${d.id}`;
    if (!v) { if (d.need) e[k] = ['text', 'number'].includes(d.type) ? 'Please fill this in.' : 'Choose one.'; } else if (d.type === 'number' && !/^\d+([.,]\d+)?$/.test(v)) e[k] = 'Enter a number.'; else if (['text', 'number'].includes(d.type) && looksPrivate(v)) e[k] = 'This looks like a phone or hospital number. Please remove it.';
  });
}
function ownField(d, f) {
  const k = `own-${d.id}`, name = esc(d.name), v = ownValue(f, d), more = d.need ? '' : 'placeholder="Optional"';
  if (d.type === 'text') return `<div class="r" data-f="${k}"><label for="${k}">${name}</label><textarea id="${k}" rows="1" data-own="${d.id}" maxlength="300" ${more}>${esc(v)}</textarea></div>`;
  if (d.type === 'number') return `<div class="r" data-f="${k}"><label for="${k}">${name}${d.unit ? `, ${esc(d.unit)}` : ''}</label><input id="${k}" data-own="${d.id}" inputmode="decimal" maxlength="12" autocomplete="off" ${more} value="${esc(v)}"></div>`;
  const list = d.type === 'yesno' ? ['Yes', 'No'] : [...d.options, ...(v && !d.options.includes(v) ? [v] : [])];
  return `<div class="r det" role="group" aria-label="${name}" data-f="${k}"><span class="lab" aria-hidden="true">${name}</span><div><div class="chips words">${list.map((x) => `<label><input type="checkbox" data-det="${k}" data-own="${d.id}" value="${esc(x)}" ${x === v ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div></div></div>`;
}
const ownFields = (f) => ownOf(f.kind).map((d) => ownField(d, f)).join('');
// Tapping a chosen answer again clears it.
function ownInput(t) {
  const box = t.type === 'checkbox', v = box && !t.checked ? '' : t.value;
  form.own = { ...form.own, [t.dataset.own]: v }; if (!v) delete form.own[t.dataset.own];
  if (box) document.querySelectorAll(`#case [data-own="${t.dataset.own}"]`).forEach((x) => { x.checked = x === t && t.checked; });
  t.closest('[data-f]').querySelector('.err')?.remove(); if (t.tagName === 'TEXTAREA') grow();
  keepDraft(); countLeft();
}

const shortNames = (a) => a.map((x) => [x, SHORT[x] || x]);
const typeFields = (f) => (asks('urgency') ? choice('urgency', 'Urgency', ['Elective', 'Emergency'], f.urgency) : '') + (asks('size') ? choice('size', 'Size', ['Major', 'Minor'], f.size) : '');
const patientCard = (f, age, title = '') => (asks('age') || asks('sex') ? card((asks('age') ? scale('age', age, shortNames(AGES), f.age) : '') + (asks('sex') ? choice('sex', 'Sex', ['Male', 'Female'], f.sex) : ''), title) : '');
const whereFields = (f) => `${asks('setting') ? choice('setting', 'Setting', shortNames(['Theatre', 'EMD', 'Ward', 'Outpatient clinic']), f.setting) : ''}${field('date', 'Date', f.date, `type="date" max="${!f.id && f.kind === 'procedure' ? addDays(day(), LAID_AHEAD) : day()}"`)}${!f.id && f.kind === 'procedure' ? `<p class="tip" id="laytip" role="status" ${planned(f) ? '' : 'hidden'}></p>` : ''}${lateNote(f)}${asks('sup') ? field('sup', 'Supervisor', f.sup, 'list="sups" maxlength="80" placeholder="Optional"') : ''}`;
// Answers to fields that belong to the other kind of case are left out when a case is saved.
const ownFor = (f) => Object.fromEntries(Object.entries(f.own || {}).filter(([k]) => { const d = knownFields().find((x) => x.id === k); return !d || d.gone || d.on === 'both' || d.on === f.kind; }));

/* ---------- the page: what is asked ---------- */
let fieldForm = null, tryKind = 'procedure'; // the field being written; the kind of case shown beside the choices
const openFormat = () => (editing ? editing.format || STANDARD : format);
async function keepFormat(next) {
  if (editing) {
    const { off, own } = cleanFormat(next);
    try { await rpc('set_format', { person: editing.person, format: { off, own } }); await loadPlaces(); } catch (x) { problem(x); return false; }
    editing = runs(); return true;
  }
  const was = format; format = cleanFormat(next);
  try { await Store.set('format', format); } catch (x) { format = was; failed(x); return false; }
  bookPages.was = null; return true;
}
const onoff = (attr, k, name, sub, on) => `<label class="onoff"><span><b>${name}</b>${sub ? `<span class="mute">${sub}</span>` : ''}</span><input type="checkbox" ${attr}="${k}" ${on ? 'checked' : ''}><i></i></label>`;
const fieldSays = (d) => `${ANSWERS[d.type]}${d.on === 'both' ? '' : d.on === 'procedure' ? ', on procedures' : ', on clerkships'}${d.need ? ', must be filled in' : ''}`;
function formatSays(f = inForce()) { const own = f.own.filter((d) => !d.gone).length; return [f.off.length && `${f.off.length} off`, own && `${own} added`].filter(Boolean).join(', ') || 'Standard'; }
// What an institution asks for, for the people who train there. Only its coordinator can change it.
function ruledView(p) {
  const f = p.format || STANDARD, own = f.own.filter((d) => !d.gone), names = PIECES.flatMap((g) => g[1]).filter(([k]) => f.off.includes(k)).map(([, n]) => n);
  return `${toProfile()}<h2>${esc(p.institution)}</h2><p class="mute lede">Your institution decides what a case asks for and what is printed, so that every logbook there is the same.</p>${f.off.length || own.length ? card((own.length ? fact('Added', own.map((d) => esc(d.name)).join('<br>')) : '') + (names.length ? fact('Left out', names.join('<br>')) : '')) : '<p>It uses the standard format of this app.</p>'}${p.coordinator ? '<button class="main wide" data-do="placeformat">Change the format</button>' : ''}`;
}
function formatView() {
  if (!editing && ruling()) return ruledView(ruling());
  const f = openFormat(), own = f.own.filter((d) => !d.gone), ideas = IDEAS.filter((d) => !own.some((x) => x.name.toLowerCase() === d.name.toLowerCase()));
  const group = ([title, list]) => `<h3 class="cap">${title}</h3><div class="switches">${list.filter(([k]) => !editing || k !== 'sup').map(([k, name, sub]) => onoff('data-asks', k, name, sub, !f.off.includes(k))).join('')}</div>`;
  const mine = `<h3 class="cap">${editing ? 'Added fields' : 'Your own fields'}</h3>${own.length ? `<div class="rows plainrows">${own.map((d) => `<button class="row" data-field="${d.id}"><span><b>${esc(d.name)}</b><span class="mute">${fieldSays(d)}</span></span>${icon('next')}</button>`).join('')}</div>` : ''}${own.length < OWN_MOST ? `<button class="wide" data-field="new">Add a field</button>${ideas.length ? `<p class="ideas"><span class="mute">Or start from</span>${ideas.map((d) => `<button data-field="idea-${IDEAS.indexOf(d)}">${d.name}</button>`).join('')}</p>` : ''}` : ''}`;
  return `${editing ? `<button class="link back" data-go="people">${icon('back')}People</button>` : toProfile()}<p class="mute lede">${editing ? `Every trainee of ${esc(editing.institution)} logs cases this way. Switch off what you do not need, and add what you want them to record. The date, place, procedure, diagnosis, their part and the supervisor always stay.` : 'Switch off what you do not need, and add what you want to keep track of. The date, place, procedure, diagnosis and your part always stay, because your charts count them.'}</p><div class="fsets"><div>${group(PIECES[0])}${group(PIECES[1])}</div><div>${mine}${group(PIECES[2])}${group(PIECES[3])}</div></div>${f.off.length ? '<button class="link wide" data-field="reset">Switch everything on</button>' : ''}`;
}
// The form as it will look, drawn from the real one. It cannot be used, only seen.
function formSample() {
  const who = me; me = me || { name: '', level: 'resident', year: '', field: '', hospital: editing.institution, rotation: editing.rotations[0]?.name || '' }; // a coordinator may not keep a logbook
  try { return drawSample(); } finally { me = who; }
}
function drawSample() {
  const was = form, p = favourites(1)[0], own = pickerParts().parts[0]?.groups[0]?.items[0];
  form = { ...blank(), kind: tryKind, ...(tryKind === 'procedure' && { proc: p?.proc || own?.name || '', size: 'Major', role: 3 }) };
  const t = parts(views.log()); form = was;
  t.querySelectorAll('.count,#saveit,[data-do],[data-f=kind],datalist,details').forEach((x) => x.remove()); t.querySelectorAll('[name]').forEach((x) => x.removeAttribute('name'));
  const box = document.createElement('div'); box.append(t); return box.innerHTML.replace('<form ', '<div ').replace('</form>', '</div>');
}
const deskFormat = () => `<section class="sheet book formatting"><div class="leaf">${formatView()}</div><aside class="leaf one"><div class="stay"><div class="sayas"><h2>${editing ? 'How they will log it' : 'How you will log it'}</h2>${chips('trykind', [['procedure', 'Procedure'], ['clerked', 'Clerkship']], tryKind, 'chips words')}</div><div id="sample" inert aria-hidden="true">${formSample()}</div></div></aside></section>`;
const redrawSample = () => { if ($('sample')) { $('sample').innerHTML = formSample(); grow(); } };

/* ---------- the page: one field ---------- */
function openField(id) {
  const d = id.startsWith('idea-') ? IDEAS[id.slice(5)] : openFormat().own.find((x) => x.id === id);
  fieldForm = { id: '', name: '', type: 'choice', options: [], unit: '', on: 'procedure', need: false, ...d, text: (d?.options || []).join('\n') }; go('field');
}
const usedIn = (id) => cases.filter((c) => c.own?.[id]).length;
function fieldView() {
  const f = fieldForm, n = f.id && !editing ? usedIn(f.id) : 0;
  return `<form id="fieldform" novalidate><div data-f="fname"><label for="fname">What is it called?</label><input id="fname" name="name" maxlength="40" value="${esc(f.name)}" autocomplete="off" placeholder="Such as Anaesthesia"></div>
    ${n || (editing && f.id) ? `<p class="tip kept">${ANSWERS[f.type]}. The kind of answer stays, because ${n ? `${count(n)} ${n === 1 ? 'has' : 'have'} one` : 'cases may already have one'}.</p>` : `<div data-f="type" role="radiogroup" aria-label="What kind of answer?"><span class="lab" aria-hidden="true">What kind of answer?</span>${chips('type', Object.entries(ANSWERS), f.type, 'chips words')}</div>`}
    <div data-f="ftext" ${f.type === 'choice' ? '' : 'hidden'}><label for="ftext1">The choices, one on each line</label><textarea id="ftext1" name="text" rows="${Math.max(4, f.text.split('\n').length + 1)}" maxlength="500">${esc(f.text)}</textarea></div>
    <div data-f="unit" ${f.type === 'number' ? '' : 'hidden'}><label for="funit">Unit, if it has one</label><input id="funit" name="unit" maxlength="12" value="${esc(f.unit)}" autocomplete="off" placeholder="Such as ml or mmHg"></div>
    <div data-f="on" role="radiogroup" aria-label="Which cases ask for it?"><span class="lab" aria-hidden="true">Which cases ask for it?</span>${chips('on', Object.entries(ASKED_ON), f.on, 'chips words')}</div>
    <label class="onoff"><span><b>It must be filled in</b><span class="mute">A case cannot be saved without it</span></span><input type="checkbox" name="need" ${f.need ? 'checked' : ''}><i></i></label>
    <button class="main wide">${f.id ? 'Save field' : 'Add field'}</button>${f.id ? `<button type="button" class="link wide danger" data-field="drop">Remove field</button>${n ? `<p class="tip">${count(n)} ${n === 1 ? 'keeps its' : 'keep their'} answer.</p>` : ''}` : ''}</form>`;
}
// Nothing that could point to a patient may be asked for.
const POINTS = /\b(patient'?s? name|full name|surname|first name|name of (the )?patient|jina|phone|mobile|telephone|simu|address|mrn|nida|date of birth|dob|(hospital|file|folder|registration|reg|admission|ip|id|card) ?(no|number|num))\b|^name$/i;
async function saveField() {
  const f = fieldForm, e = {}, name = tidyLine(f.name, 40), options = f.text.split('\n').map((x) => tidyLine(x, 40)).filter(Boolean), now = openFormat(), taken = now.own.filter((d) => !d.gone && d.id !== f.id);
  if (!name) e.fname = 'Give it a name.'; else if (POINTS.test(name.replace(/’/g, "'"))) e.fname = 'This could point to a patient. Names, contacts and hospital numbers stay out of the logbook.'; else if (taken.some((d) => d.name.toLowerCase() === name.toLowerCase())) e.fname = 'You already have a field with this name.'; else if (!f.id && taken.length >= OWN_MOST) e.fname = `You have ${OWN_MOST} fields. Remove one first.`;
  if (f.type === 'choice' && new Set(options).size < 2) e.ftext = 'Write at least two choices.'; else if (f.type === 'choice' && options.length > CHOICES_MOST) e.ftext = `Use ${CHOICES_MOST} choices or fewer.`;
  if (!mark($('fieldform'), e)) return;
  const d = cleanField({ ...f, name, options, id: f.id || uid() });
  if (await keepFormat({ ...now, own: f.id ? now.own.map((x) => (x.id === d.id ? d : x)) : now.own.concat(d) })) { fieldForm = null; go('format'); toast(f.id ? 'Field saved' : 'Field added'); }
}
// A field that has answers is only put away, so that the cases keep them. One without answers is gone.
async function dropField() {
  const was = openFormat(), id = fieldForm.id, own = editing || usedIn(id) ? was.own.map((d) => (d.id === id ? { ...d, gone: true } : d)) : was.own.filter((d) => d.id !== id);
  if (await keepFormat({ ...was, own })) { fieldForm = null; go('format'); toast('Field removed', 'Undo', async () => { if (await keepFormat(was)) show(false); }); }
}

/* ---------- what goes on paper ---------- */
const printable = (k) => ({ needs: me.level === 'intern', patient: asks('age') || asks('sex'), ind: asks('ind'), own: knownFields().some((d) => !d.gone || usedIn(d.id)), sup: asks('sup'), review: asks('sup'), notes: asks('notes') }[k] ?? true);
const fixedPrint = () => inForce() !== format; // an institution decides what its logbooks print
const printed = (k) => printable(k) && (fixedPrint() ? k !== 'notes' : format.print[k] ?? k !== 'notes');
function printSays() { const all = PRINTS.flatMap((g) => g[1]).filter(([k]) => printable(k) && k !== 'notes'), n = all.filter(([k]) => !printed(k)).length; return n ? `${n} left out` : printed('notes') ? 'Everything' : 'Everything but your notes'; }
const printChoices = () => PRINTS.map(([title, list]) => `<h3 class="cap">${title}</h3><div class="switches">${list.filter(([k]) => printable(k)).map(([k, name]) => onoff('data-prints', k, name, '', printed(k))).join('')}</div>`).join('');

/* ---------- what is tapped and typed ---------- */
Object.assign(PAGE_VIEWS, { format: formatView, field: fieldView }); Object.assign(PAGES, { format: 'Logbook format', field: 'Your field' });
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-field]'); if (!b) return; e.stopImmediatePropagation(); const d = b.dataset.field;
  if (d === 'drop') dropField(); else if (d === 'reset') { const was = openFormat(); keepFormat({ ...was, off: [] }).then((ok) => { if (ok) { show(false); toast('Everything is on', 'Undo', async () => { if (await keepFormat(was)) show(false); }); } }); } else openField(d);
}, true);
document.addEventListener('input', async (e) => {
  const t = e.target, k = t.dataset.asks || t.dataset.prints;
  if (t.dataset.asks) {
    e.stopImmediatePropagation(); const f = openFormat(), signed = signedCount(cases);
    if (!await keepFormat({ ...f, off: t.checked ? f.off.filter((x) => x !== k) : [...f.off, k] })) { t.checked = !t.checked; return; }
    redrawSample(); if (k === 'sup' && !t.checked && signed) toast(`${count(signed)} stay signed. The signatures are only hidden.`);
  } else if (t.dataset.prints) {
    e.stopImmediatePropagation(); if (!await keepFormat({ ...format, print: { ...format.print, [k]: t.checked } })) { t.checked = !t.checked; return; }
    resetPdf(); if ($('printsays')) $('printsays').textContent = printSays(); paperDrawn?.(k);
  } else if (t.name === 'trykind') { e.stopImmediatePropagation(); tryKind = t.value; redrawSample(); }
  else if (t.closest?.('#fieldform')) {
    e.stopImmediatePropagation(); fieldForm[t.name] = t.type === 'checkbox' ? t.checked : t.value; t.closest('[data-f]')?.querySelector('.err')?.remove();
    if (t.name === 'type') { document.querySelector('[data-f=ftext]').hidden = t.value !== 'choice'; document.querySelector('[data-f=unit]').hidden = t.value !== 'number'; }
  }
}, true);
document.addEventListener('submit', (e) => { if (e.target.id !== 'fieldform') return; e.preventDefault(); e.stopImmediatePropagation(); saveField(); }, true);
