// Log a list: a whole theatre list, clinic or ward round on one page, typed row by row or pasted from a spreadsheet.
// Only a wide window has it. The rows are kept on this device until they are saved as cases, each one checked by the same rules as the form.
let batch = null; // { kind, date, setting, hospital, rotation, rows: { procedure: [], clerked: [] } }
DESK.theatre = batchView;
AFTER.theatre = (fresh) => { fitCells(); if (fresh && hovers.matches) setTimeout(() => firstGap()?.focus({ preventScroll: true })); };
const ROW = { proc: '', group: '', list: '', size: '', role: '', dx: '', ind: '', age: '', sex: '', urgency: '', sup: '', date: '', setting: '', raw: '', was: '', own: null }, MOST_ROWS = 300;
const begun = (r) => !!(r.proc || r.raw || r.dx.trim() || r.ind.trim() || r.role || r.age || r.sex || r.urgency || Object.keys(cleanOwn(r.own)).length);
// The list as it stands. Anything odd in what was kept is put right here.
function theList() {
  const b = batch && typeof batch === 'object' ? batch : {}, rows = (l) => (Array.isArray(l) ? l.slice(0, MOST_ROWS).map((r) => Object.fromEntries(Object.entries(ROW).map(([k, v]) => [k, k === 'own' ? cleanOwn(r?.own) : k === 'role' ? (+r?.[k] >= 1 && +r[k] <= 5 ? +r[k] : '') : typeof r?.[k] === 'string' ? r[k] : v]))) : []);
  if (!b.ok) {
    batch = { ok: true, kind: b.kind === 'clerked' ? 'clerked' : 'procedure', date: isDate(b.date) ? b.date : day(), setting: SETTINGS.includes(b.setting) ? b.setting : 'Theatre', hospital: String(b.hospital || me.hospital), rotation: String(b.rotation || me.rotation), rows: { procedure: rows(b.rows?.procedure), clerked: rows(b.rows?.clerked) } };
    if (!Object.values(batch.rows).some((l) => l.some(begun))) Object.assign(batch, { date: day(), hospital: me.hospital, rotation: me.rotation });
  }
  const l = batch.rows[batch.kind]; while (l.length && !begun(l[l.length - 1])) l.pop();
  const need = Math.max(8, l.length + 3); while (l.length < need) l.push({ ...ROW });
  return l;
}
let batchTimer;
function keepBatch() { clearTimeout(batchTimer); batchTimer = setTimeout(() => Store.set('batch', { ...batch, ok: false }).catch(() => {}), 300); }

/* ---------- the page ---------- */
const CELLS = { proc: 'Procedure', dx: 'Diagnosis', ind: 'Indication', role: 'Your part', patient: 'Patient', type: 'Type', sup: 'Supervisor', date: 'Date', setting: 'Setting' };
const CELL_OF = { age: 'patient', sex: 'patient', urgency: 'type', size: 'type' };
const ownCols = () => ['date', 'setting'].filter((k) => batch.rows[batch.kind].some((r) => r[k])); // shown when rows have a date or a setting of their own
// A column for each part the logbook asks for, and for each field the person added.
const cellOn = (c) => ({ patient: asks('age') || asks('sex'), type: asks('urgency') || asks('size') }[c] ?? asks(c));
const cellsNow = () => [...ownCols(), ...(batch.kind === 'procedure' ? ['proc', 'dx', 'ind', 'role', 'patient', 'type', 'sup'] : ['dx', 'patient', 'sup'])].filter(cellOn).flatMap((c) => (c === 'sup' ? [] : c)).concat(ownOf(batch.kind).map((d) => `own-${d.id}`), asks('sup') ? 'sup' : []);
const cellName = (c) => CELLS[c] || esc(nameOf(c)), fieldAt = (c) => (c.startsWith('own-') ? ownOf(batch.kind).find((d) => `own-${d.id}` === c) : null);
const rowCase = (r) => ({ ...r, own: { ...r.own }, kind: batch.kind, date: r.date || batch.date, setting: asks('setting') ? r.setting || batch.setting : '', hospital: batch.hospital, rotation: batch.rotation, notes: '' });
const sharedLeft = () => { const e = problems({ ...rowCase(ROW) }); return Object.fromEntries(['date', 'setting', 'hospital', 'rotation'].filter((k) => e[k]).map((k) => [k, e[k]])); };
// What a row still needs. The date, place and firm at the top are checked on their own.
function rowLeft(r) { const e = problems(rowCase(r)); if (!r.date) delete e.date; if (!r.setting) delete e.setting; delete e.hospital; delete e.rotation; return e; }
const ready = (r) => begun(r) && !Object.keys(rowLeft(r)).length;
const pickCell = (k, i, r, options, blank) => `<select data-k="${k}" aria-label="${blank}, row ${i + 1}" class="${r[k] ? '' : 'un'}"><option value="">${blank}</option>${options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(r[k]) === String(v) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
const textCell = (k, i, r, more = '') => `<textarea rows="1" data-k="${k}" aria-label="${cellName(k)}, row ${i + 1}" spellcheck="${k !== 'proc' && k !== 'sup'}" autocomplete="off" maxlength="${{ proc: 120, sup: 80 }[k] || 200}" ${more}>${esc(k === 'proc' ? r.proc || r.raw : r[k])}</textarea>`;
function cellHtml(c, r, i) {
  const d = fieldAt(c);
  if (d) { const v = ownValue(r, d); return ['choice', 'yesno'].includes(d.type) ? `<select data-k="${c}" aria-label="${esc(d.name)}, row ${i + 1}" class="${v ? '' : 'un'}"><option value="">${esc(d.name)}</option>${(d.type === 'yesno' ? ['Yes', 'No'] : d.options).map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<textarea rows="1" data-k="${c}" aria-label="${esc(d.name)}, row ${i + 1}" autocomplete="off" maxlength="${d.type === 'number' ? 12 : 300}" ${d.type === 'number' ? 'inputmode="decimal"' : ''}>${esc(v)}</textarea>`; }
  if (c === 'proc') return `${textCell('proc', i, r, 'role="combobox" aria-expanded="false" aria-controls="sug" aria-autocomplete="list"')}${r.was ? `<small>Written as “${esc(r.was)}”</small>` : ''}`;
  if (c === 'role') return `<label class="stepcell">${stepsOf(+r.role)}${pickCell('role', i, r, ROLES.map((x, n) => [n + 1, x[0]]), 'Your part')}</label>`;
  if (c === 'patient') return `<div class="pair2">${asks('age') ? pickCell('age', i, r, AGES.map((a) => [a, SHORT[a] || a]), 'Age') : ''}${asks('sex') ? pickCell('sex', i, r, ['Male', 'Female'], 'Sex') : ''}</div>`;
  if (c === 'type') return `<div class="pair2">${asks('urgency') ? pickCell('urgency', i, r, ['Elective', 'Emergency'], 'Urgency') : ''}${asks('size') ? pickCell('size', i, r, ['Major', 'Minor'], 'Size') : ''}</div>`;
  if (c === 'date') return `<input type="date" data-k="date" aria-label="Date, row ${i + 1}" max="${day()}" class="${begun(r) ? '' : 'un'}" value="${esc(r.date || batch.date)}">`;
  if (c === 'setting') return pickCell('setting', i, { setting: r.setting || (begun(r) ? batch.setting : '') }, SETTINGS, 'Setting');
  return textCell(c, i, r);
}
const rowHead = (r, i) => (ready(r) ? `<svg class="sewnx ${batch.kind === 'procedure' ? 'op' : 'cl'}" viewBox="0 0 12 12" role="img" aria-label="Row ${i + 1}, ready">${cross(6, 6)}</svg>` : `<span>${i + 1}</span>`);
const gapsOf = (r) => { const on = begun(r) ? Object.keys(rowLeft(r)) : []; return new Set(on.map((k) => CELL_OF[k] || k)); };
function rowHtml(r, i) {
  const gaps = gapsOf(r);
  return `<tr data-r="${i}"><td class="no">${rowHead(r, i)}${begun(r) ? `<button data-batch="drop" tabindex="-1" aria-label="Remove row ${i + 1}" data-tip="Remove this row">×</button>` : ''}</td>${cellsNow().map((c) => `<td data-c="${c}" class="${gaps.has(c) ? 'miss' : ''}">${cellHtml(c, r, i)}</td>`).join('')}</tr>`;
}
// A field exactly as wide as what is written in it, in every browser: a hidden copy of the text holds it open.
const grown = (v, more) => `<span class="fit"><i aria-hidden="true">${esc(v)}</i><input size="1" ${more} value="${esc(v)}"></span>`;
function batchView() {
  const rows = theList(), b = batch, left = sharedLeft(), share = (k, t, html) => `<label class="${left[k] ? 'miss' : ''}"><span>${t}</span>${html}</label>`, sups = often(sorted().map((c) => c.sup)).slice(0, 40), cols = cellsNow();
  return `<section class="sheet lst"><div class="lhead"><div role="radiogroup" aria-label="What is on the list?">${chips('bkind', [['procedure', 'Procedures'], ['clerked', 'Clerkships']], b.kind, 'chips words')}</div>
      <div class="same" id="same">${share('date', 'Date', `<input type="date" data-s="date" max="${day()}" value="${esc(b.date)}">`)}${asks('setting') ? share('setting', 'Setting', `<select data-s="setting">${SETTINGS.map((s) => `<option ${s === b.setting ? 'selected' : ''}>${s}</option>`).join('')}</select>`) : ''}${share('hospital', 'Hospital', grown(b.hospital, 'data-s="hospital" maxlength="100"'))}${share('rotation', 'Firm', grown(b.rotation, 'data-s="rotation" maxlength="80"'))}<span class="mute">The same for every row${ownCols().includes('date') ? ' without a date of its own' : ''}</span></div></div>
    <div class="gridbox"><table class="grid ${b.kind} ${cols.length > 7 ? 'more' : ''}" ${cols.length > 8 ? `style="min-width:${1070 + (cols.length - 8) * 130}px"` : ''}><thead><tr><th class="no"></th>${cols.map((c) => `<th data-h="${c}" scope="col">${cellName(c)}</th>`).join('')}</tr></thead><tbody id="rows">${rows.map(rowHtml).join('')}</tbody></table></div>
    <div class="paste">${icon('copy')}<p><b>Have them in Excel or a theatre list?</b> Copy the rows and paste them here. You choose what each column is, and names and hospital numbers stay out.</p><button data-batch="paste">Paste rows</button></div>
    <div id="sug" role="listbox" aria-label="Procedures" hidden></div>
    <div class="lfoot" id="lfoot">${footHtml()}</div></section>`;
}
function footHtml() {
  const l = batch.rows[batch.kind].filter(begun), n = l.filter(ready).length, part = l.length - n, shared = Object.values(sharedLeft()), ok = n && !shared.length, other = batch.rows[batch.kind === 'procedure' ? 'clerked' : 'procedure'].filter(begun).length;
  return `<span role="status">${shared.length ? shared[0] : l.length ? `<b class="${part ? '' : 'ready'}">${n ? `${count(n)} ready` : 'None ready yet'}</b>${part ? `, ${part} to finish` : ''}` : 'Write one case on each row'}${other ? `. ${other} ${batch.kind === 'procedure' ? (other === 1 ? 'clerkship' : 'clerkships') : other === 1 ? 'procedure' : 'procedures'} on the other list` : ''}</span><span class="push"></span>${l.length ? '<button data-batch="empty">Clear the list</button>' : ''}<button class="amber" data-batch="save" ${ok ? '' : 'disabled'}>${n ? `Save ${count(n)}` : 'Save'}${kbd(`${CMD}↵`)}</button>`;
}

/* ---------- typing in it ---------- */
const rowAt = (el) => { const i = +el.closest('[data-r]').dataset.r; return [batch.rows[batch.kind][i], i]; };
const GROWS = window.CSS?.supports?.('field-sizing', 'content');
function fitCells(one) { if (GROWS) return; (one ? [one] : document.querySelectorAll('.grid textarea')).forEach((t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }); }
const firstGap = () => document.querySelector('.grid td.miss :is(textarea,select,input)') || [...document.querySelectorAll('.grid tbody tr')].find((tr) => !begun(batch.rows[batch.kind][tr.dataset.r]))?.querySelector('textarea,select,input');
// After a change: the mark in front of the row, the cells still missing, the count below, and always three empty rows at the end.
function rowChanged(tr) {
  const i = +tr.dataset.r, l = batch.rows[batch.kind], r = l[i], gaps = gapsOf(r), here = tr.contains(document.activeElement), sewnYet = !!tr.querySelector('.sewnx');
  tr.querySelector('.no').innerHTML = `${rowHead(r, i)}${begun(r) ? `<button data-batch="drop" tabindex="-1" aria-label="Remove row ${i + 1}" data-tip="Remove this row">×</button>` : ''}`;
  if (!sewnYet) sewDown(tr.querySelectorAll('.sewnx path'));
  tr.querySelectorAll('[data-c]').forEach((td) => td.classList.toggle('miss', gaps.has(td.dataset.c)));
  tr.classList.toggle('now', here);
  const last = l.reduce((a, x, n) => (begun(x) ? n : a), -1), had = l.length; while (l.length < last + 4 && l.length < MOST_ROWS) l.push({ ...ROW });
  if (l.length > had) $('rows').insertAdjacentHTML('beforeend', l.slice(had).map((x, n) => rowHtml(x, had + n)).join(''));
  $('lfoot').innerHTML = footHtml(); keepBatch(); document.querySelector('.grid').classList.remove('told');
}
// The supervisor of the row above is written into a row when it is begun. It can be changed or emptied like any other cell.
function begin(r, i, tr) { if (begun(r)) return; tr.querySelector('[data-k=date]')?.classList.remove('un'); const st = tr.querySelector('[data-k=setting]'); if (st && !r.setting) { st.value = batch.setting; st.classList.remove('un'); } if (r.sup) return; const up = batch.rows[batch.kind].slice(0, i).reverse().find(begun); if (up?.sup) { r.sup = up.sup; const t = tr.querySelector('[data-k=sup]'); if (t) { t.value = r.sup; fitCells(t); } } }
function setCell(el) {
  const [r, i] = rowAt(el), tr = el.closest('tr'), k = el.dataset.k, v = el.value; if (k !== 'sup' && v) begin(r, i, tr);
  if (k.startsWith('own-')) { r.own = { ...r.own, [k.slice(4)]: v }; if (!v) delete r.own[k.slice(4)]; } else if (k === 'proc') { if (v.trim() !== r.proc) Object.assign(r, { proc: '', group: '', list: '', raw: v, was: '' }); } else r[k] = k === 'role' ? +v || '' : v;
  if (el.tagName === 'SELECT') { el.classList.toggle('un', !v); if (k === 'role') el.previousElementSibling.outerHTML = stepsOf(+v); } else fitCells(el);
  rowChanged(tr);
}
function setProc(tr, hit) {
  const i = +tr.dataset.r, r = batch.rows[batch.kind][i], was = r.size; begin(r, i, tr);
  Object.assign(r, hit.c ? { proc: hit.c.proc, group: hit.c.group, list: hit.c.list, size: hit.c.size } : procAt(hit.at, hit.name), { raw: '', was: '' }); if (!r.size) r.size = was;
  const t = tr.querySelector('[data-k=proc]'), s = tr.querySelector('[data-k=size]'); t.value = r.proc; t.parentElement.querySelector('small')?.remove(); fitCells(t); if (s) { s.value = r.size; s.classList.toggle('un', !r.size); }
  shutSug(); rowChanged(tr);
}
// The cell above or below in the same column.
function goRow(el, by) { const next = document.querySelector(`.grid tr[data-r="${+el.closest('tr').dataset.r + by}"] [data-k="${el.dataset.k}"]`), at = next?.offsetParent ? next : next?.closest('tr').querySelector('textarea'); if (at) { at.focus(); at.select?.(); } }

/* ---------- choosing a procedure ---------- */
function procPool() {
  const { parts: own, rest } = pickerParts(), seen = new Set(), out = [], add = (p, g) => { if (!seen.has(p.name)) { seen.add(p.name); out.push({ name: p.name, at: p.at, g }); } };
  own.forEach((s) => s.groups.forEach((g) => g.items.forEach((p) => add(p, `${g.name} ${s.title}`)))); rest.forEach((f) => LISTS[f.key].groups.forEach((g, gi) => g.items.forEach((p, i) => add({ name: p.name, at: `${f.key}.${gi}.${i}` }, `${g.name} ${f.name}`))));
  skills().forEach((x) => { if (!seen.has(x.c.proc)) { seen.add(x.c.proc); out.push({ name: x.c.proc, at: 'own', g: 'Your own' }); } });
  const done = new Map(); skills().forEach((x) => { const d = done.get(x.c.proc); if (!d) done.set(x.c.proc, { c: x.c, n: x.n }); else d.n += x.n; });
  return out.map((p, i) => ({ ...p, i, n: done.get(p.name)?.n || 0, c: done.get(p.name)?.c }));
}
function procHits(typed, pool = procPool()) {
  const words = plain(typed).split(' ').filter(Boolean), rank = (a, b) => b.n - a.n || a.i - b.i; if (!words.length) return pool.filter((p) => p.n).sort(rank).slice(0, 6);
  const fits = (t) => { const w = plain(t).split(' '); return words.every((x) => w.some((y) => y.startsWith(x))); }, short = SAID[plain(typed)];
  const said = short ? pool.filter((p) => p.name === short) : [], hit = pool.filter((p) => !said.includes(p) && fits(p.name)).sort(rank), more = pool.filter((p) => !fits(p.name) && fits(`${p.name} ${p.g}`)).sort(rank), all = said.concat(hit, more);
  if (all.length) return all.slice(0, 8);
  // Nothing has every word, so the ones that share the most are shown.
  const long = words.filter((w) => w.length > 3), shared = (p) => { const w = plain(p.name).split(' '); return long.filter((x) => w.some((y) => y.slice(0, 5) === x.slice(0, 5))).length; };
  return pool.map((p) => ({ ...p, s: shared(p) })).filter((p) => p.s).sort((a, b) => b.s - a.s || rank(a, b)).slice(0, 6);
}
let sugs = [], sugAt = -1, sugFor = null;
function openSug(t, typed = t.value.trim()) {
  const [r] = rowAt(t), list = procHits(typed === r.proc ? '' : typed), same = list.some((p) => p.name.toLowerCase() === typed.toLowerCase()); sugFor = t; sugs = list.slice(); if (typed && typed !== r.proc && !same) sugs.push({ name: typed, at: 'own', add: true });
  const box = $('sug'); if (!sugs.length) return shutSug();
  box.innerHTML = `${typed && typed !== r.proc ? '' : '<p>Your most used</p>'}${sugs.map((p, i) => `<button type="button" role="option" tabindex="-1" id="sug${i}" data-sug="${i}">${p.add ? `Add “${esc(p.name)}” as your own` : `<b>${esc(p.name)}</b>${p.n ? `<i>${p.n} logged</i>` : ''}`}</button>`).join('')}`;
  const c = t.closest('td').getBoundingClientRect(), s = box.parentElement.getBoundingClientRect(); box.hidden = false; box.style.left = `${c.left - s.left}px`; box.style.top = `${c.bottom - s.top}px`; t.setAttribute('aria-expanded', 'true');
  const b = box.getBoundingClientRect(), foot = $('lfoot').getBoundingClientRect().top; if (b.bottom > foot && c.top - b.height > 0) box.style.top = `${c.top - s.top - b.height}px`;
  sugTo(typed && typed !== r.proc ? 0 : -1);
}
function sugTo(i) { sugAt = i < 0 ? -1 : (i + sugs.length) % sugs.length; document.querySelectorAll('[data-sug]').forEach((b, n) => b.setAttribute('aria-selected', n === sugAt)); if (sugAt >= 0) sugFor?.setAttribute('aria-activedescendant', `sug${sugAt}`); else sugFor?.removeAttribute('aria-activedescendant'); $(`sug${sugAt}`)?.scrollIntoView({ block: 'nearest' }); }
function shutSug() { const box = $('sug'); if (box) box.hidden = true; sugFor?.setAttribute('aria-expanded', 'false'); sugFor?.removeAttribute('aria-activedescendant'); sugFor = null; sugAt = -1; }
const sugOpen = () => !!sugFor && !$('sug')?.hidden;

/* ---------- pasting rows ---------- */
// What the words in a pasted cell mean. Anything not understood is left for the person to choose.
const SAID = { orif: 'Open reduction and internal fixation', 'vp shunt': 'CSF shunt insertion', vps: 'CSF shunt insertion', 'ventriculoperitoneal shunt': 'CSF shunt insertion', etv: 'Endoscopic third ventriculostomy', acdf: 'Anterior cervical discectomy and fusion', thr: 'Total hip replacement', 'c section': 'Caesarean section', 'c s': 'Caesarean section', cs: 'Caesarean section', lscs: 'Caesarean section', 'i and d': 'Incision and drainage of abscess', 'i d': 'Incision and drainage of abscess', tah: 'Total abdominal hysterectomy', turp: 'Transurethral resection of prostate', btl: 'Tubal ligation', 'ex lap': 'Exploratory laparotomy', 'ex fix': 'External fixation', 'lap chole': 'Laparoscopic cholecystectomy', appendectomy: 'Appendicectomy', 'inguinal hernia repair': 'Repair of inguinal hernia', herniorrhaphy: 'Repair of inguinal hernia', 'chest tube': 'Insertion of chest tube' };
function sayProc(text, pool) {
  const t = String(text).trim(), p = plain(t); if (!p) return null;
  const same = pool.find((x) => plain(x.name) === p) || (SAID[p] && pool.find((x) => x.name === SAID[p])); if (same) return { hit: same, was: plain(same.name) === p ? '' : t };
  const words = p.split(' '), has = (a, b) => a.every((x) => b.some((y) => y === x || (x.length > 4 && y.startsWith(x)))), near = pool.filter((x) => { const w = plain(x.name).split(' ').filter((y) => !['and', 'of', 'the', 'for', 'or'].includes(y)); return w.length > 1 && has(w, words); }).sort((a, b) => b.name.length - a.name.length);
  if (near.length) return { hit: near[0], was: t };
  const wider = words.length > 1 ? pool.filter((x) => has(words, plain(x.name).split(' '))) : []; return wider.length === 1 ? { hit: wider[0], was: t } : null;
}
const MONTH_NO = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, mei: 5, ago: 8, okt: 10, des: 12 };
function sayDate(text, monthFirst) {
  const t = String(text).trim().toLowerCase(), year = (y) => (!y ? 0 : y.length === 2 ? 2000 + +y : +y), made = (y, m, d) => { const now = new Date(); if (!y) { y = now.getFullYear(); if (new Date(y, m - 1, d) > now) y--; } const x = new Date(y, m - 1, d); return y > 1990 && x.getMonth() === m - 1 && x.getDate() === +d ? day(x) : ''; }; let m;
  if ((m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return made(+m[1], +m[2], +m[3]);
  if ((m = t.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?(?:\s|$)/))) return monthFirst ? made(year(m[3]), +m[1], +m[2]) : made(year(m[3]), +m[2], +m[1]);
  if ((m = t.match(/(?:^|\s)(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3})[a-z]*[\s,-]*(\d{4}|\d{2})?$/)) && MONTH_NO[m[2]]) return made(year(m[3]), MONTH_NO[m[2]], +m[1]);
  if ((m = t.match(/^([a-z]{3})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?$/)) && MONTH_NO[m[1]]) return made(year(m[3]), MONTH_NO[m[1]], +m[2]);
  if (/^\d{5}$/.test(t) && +t > 40000 && +t < 60000) { const x = new Date(1899, 11, 30 + +t); return day(x); } // the number a spreadsheet keeps for a date
  return '';
}
const isMonthFirst = (values) => values.some((v) => { const m = String(v).trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]/); return m && +m[1] <= 12 && +m[2] > 12; }) && !values.some((v) => { const m = String(v).trim().match(/^(\d{1,2})[-/.]/); return m && +m[1] > 12; });
function sayAge(text) {
  const t = String(text).trim().toLowerCase().replace(/[‐-―]/g, '-'), group = (y) => (y < 0 || y > 120 ? '' : AGES[y < 1 ? 0 : y < 5 ? 1 : y < 18 ? 2 : y < 40 ? 3 : y < 65 ? 4 : 5]), same = AGES.find((a) => a.toLowerCase().replace('–', '-') === t); if (same) return same;
  let m; if ((m = t.match(/^(\d{1,3})\s*\/\s*(12|52|7|365)\b/))) return group(+m[1] / +m[2]);
  if ((m = t.match(/^(\d{1,3}(?:\.\d+)?)\s*(d|days?|w|wks?|weeks?|m|mo|mos|mths?|months?|y|yrs?|years?|yo|y\/o|miaka|miezi)?(?=[^a-z]|$|[mf]\b)/))) { const u = m[2] || 'y'; return group(/^(d)/.test(u) ? m[1] / 365 : /^w/.test(u) ? m[1] / 52 : /^(m|mo.*|mths?|months?|miezi)$/.test(u) ? m[1] / 12 : +m[1]); }
  return /newborn|neonate/.test(t) ? AGES[0] : '';
}
const saySex = (text) => { const t = plain(text); return /(^| )(f|female|ke|woman|girl|mwanamke|she)( |$)/.test(t) ? 'Female' : /(^| )(m|male|me|man|boy|mwanaume|he)( |$)/.test(t) ? 'Male' : ''; };
const bothIn = (text) => { const m = String(text).trim().match(/^(.*?)[\s/,;-]*\b(male|female|m|f|me|ke)\b\.?$/i) || String(text).trim().match(/^(\d+\s*(?:y|yrs?|years?|m|mo|months?|d|days?|w|weeks?)?)\s*[/,-]?\s*(m|f)$/i); if (m && sayAge(m[1])) return [sayAge(m[1]), saySex(m[2])]; const r = String(text).trim().match(/^(male|female|m|f|me|ke)\b[\s/,;-]*(.+)$/i); return r && sayAge(r[2]) ? [sayAge(r[2]), saySex(r[1])] : null; };
const sayUrgency = (text) => { const t = plain(text); return /^(em|emer|urgent)/.test(t) ? 'Emergency' : /^(el|elect|plan|routine|cold)/.test(t) ? 'Elective' : ''; };
const saySize = (text) => { const t = plain(text); return /major/.test(t) ? 'Major' : /minor/.test(t) ? 'Minor' : ''; };
const sayRole = (text) => { const t = plain(text); return /^[1-5]$/.test(t) ? +t : /observ|watch/.test(t) ? 1 : /assist/.test(t) ? 2 : /indirect/.test(t) ? 4 : /direct/.test(t) ? 3 : /independ|alone|unsupervis|solo/.test(t) ? 5 : ''; };
const saySetting = (text) => { const t = plain(text); return /theatre|^o[rt]( |$)|operating/.test(t) ? 'Theatre' : /^emd|emergency|casualty/.test(t) ? 'EMD' : /clinic|opd|outpatient/.test(t) ? 'Outpatient clinic' : /ward|icu|hdu/.test(t) ? 'Ward' : ''; };
// What a column can be, and the headings that say so. The first that fits is taken.
const COLUMN = { proc: 'Procedure', dx: 'Diagnosis', ind: 'Indication', role: 'Your part', age: 'Age', sex: 'Sex', both: 'Age and sex', urgency: 'Urgency', size: 'Major or minor', sup: 'Supervisor', date: 'Date', setting: 'Setting' };
const HEADS = [['date', /^(date|day$|tarehe|dos$)|date of (surgery|operation|procedure|op)/], ['proc', /procedure|operation|surgery|^op( |$)|upasuaji/], ['sup', /supervisor|surgeon|consultant|specialist|operator/], ['dx', /diagnos|^dx$|^ddx$|condition/], ['ind', /indication|reason/], ['both', /age.*(sex|gender)|(sex|gender).*age/], ['', /name|patient$|jina|phone|mobile|contact|hosp|mrn|file|reg|^ip|^op no|number|^no$|^s n|^sn$|^id$| id$|serial/], ['age', /^(age|umri)/], ['sex', /^(sex|gender|jinsia)/], ['role', /role|your part|my part|participation|^level$/], ['urgency', /urgency|elective|emergency|priority/], ['size', /major|minor|^size$|category/], ['setting', /^(setting|place|location)$/]];
const headOf = (text) => { const t = plain(text); return t && t.length < 40 ? HEADS.find(([, r]) => r.test(t))?.[0] : undefined; };
function readTable(text) {
  const clean1 = text.replace(/\r\n?/g, '\n').replace(/\n+$/, ''), lines = clean1.split('\n'), cut = clean1.includes('\t') ? '\t' : ['|', ';'].find((d) => lines.length > 1 && lines.filter((l) => l.trim()).every((l) => l.split(d).length > 2 && l.split(d).length === lines[0].split(d).length)) || '\t';
  const rows = [[]]; let cell = '', quoted = false; const end = () => { rows[rows.length - 1].push(cell.replace(/\s+/g, ' ').trim()); cell = ''; };
  for (let i = 0; i < clean1.length; i++) { const ch = clean1[i]; if (quoted) { if (ch === '"') { if (clean1[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch; } else if (ch === '"' && !cell) quoted = true; else if (ch === cut) end(); else if (ch === '\n') { end(); rows.push([]); } else cell += ch; } end();
  const full = rows.filter((r) => r.some(Boolean)), wide1 = Math.max(0, ...full.map((r) => r.length)), keep = [...Array(wide1)].map((_, c) => c).filter((c) => full.some((r) => r[c]));
  return full.map((r) => keep.map((c) => r[c] || ''));
}
// Reads each column by its heading, or else by what is in it. What looks like a name or a number is left out.
function guessColumns(rows, head, pool) {
  const body = head ? rows.slice(1) : rows, used = new Set(), names = [...new Set(cases.map((c) => plain(c.sup)).filter(Boolean))];
  return rows[0].map((_, c) => {
    const v = body.map((r) => r[c]).filter(Boolean), most = (fn) => v.length && v.filter(fn).length / v.length >= .6, take = (k) => (k && !used.has(k) ? (used.add(k), k) : ''), mine = head && ownOf(batch.kind).find((d) => plain(d.name) === plain(rows[0][c])), h = head ? headOf(rows[0][c]) : undefined; if (mine) return take(`own-${mine.id}`); if (h !== undefined) return take(h && asks(h) ? h : '');
    if (!v.length || most((x) => /\d{4,}/.test(x.replace(/[\s/-]/g, '')) && !sayDate(x)) || v.every((x, i) => +x === +v[0] + i && v.length > 1)) return '';
    if (most((x) => sayDate(x) && !/^\d{5}$/.test(x))) return take('date'); if (most((x) => bothIn(x))) return take('both'); if (most((x) => ['Male', 'Female'].includes(saySex(x)) && x.length < 8)) return take('sex'); if (most((x) => sayAge(x) && x.length < 12)) return take('age');
    if (most((x) => sayUrgency(x) && x.length < 12)) return take('urgency'); if (most((x) => saySize(x) && x.length < 8)) return take('size'); if (most((x) => /^(observed|assisted|direct|indirect|independent)/i.test(x))) return take('role');
    if (most((x) => /^(dr|prof|mr|mrs|ms|miss)\.?\s/i.test(x) || names.includes(plain(x)))) return take('sup'); if (most((x) => sayProc(x, pool))) return take('proc'); return '';
  });
}
// A pasted answer to a field of the person's own: one of its choices, or the words as they are.
const sayAnswer = (d, text) => { const t = String(text || '').trim(), p = plain(t); return !t ? '' : d.type === 'yesno' ? (/^(y|yes|ndiyo|true|1)$/.test(p) ? 'Yes' : /^(n|no|hapana|false|0)$/.test(p) ? 'No' : '') : d.type === 'choice' ? d.options.find((o) => plain(o) === p) || d.options.find((o) => p.length > 2 && plain(o).startsWith(p)) || '' : d.type === 'number' ? (t.match(/\d+([.,]\d+)?/) || [''])[0] : t.slice(0, 300); };
let pasted = null; // { rows, head, as: [what each column is] }
function startPaste(text) {
  const rows = readTable(text); if (!rows.length) return toast('There were no rows to paste.');
  const pool = procPool(), head = rows.length > 1 && (rows[0].filter((x) => headOf(x) !== undefined).length >= Math.min(2, rows[0].length)) && !rows[0].some((x) => sayDate(x) || /^\d+$/.test(x) || (rows[0].length === 1 && sayProc(x, pool)));
  pasted = { rows: rows.slice(0, MOST_ROWS + 1), head, pool, as: guessColumns(rows, head, pool), cut: rows.length > MOST_ROWS + 1 };
  if (rows[0].length === 1 && !pasted.as[0]) pasted.as[0] = batch.kind === 'procedure' ? 'proc' : 'dx';
  if (!$('match')) document.body.insertAdjacentHTML('beforeend', '<dialog id="match" aria-labelledby="matchTitle"></dialog>');
  drawMatch(); $('match').showModal();
}
function drawMatch() {
  const { rows, head, as, cut } = pasted, body = head ? rows.slice(1) : rows, can = Object.entries(COLUMN).filter(([k]) => (batch.kind === 'procedure' || !['proc', 'ind', 'role', 'urgency', 'size'].includes(k)) && (k === 'both' ? asks('age') && asks('sex') : asks(k))).concat(ownOf(batch.kind).map((d) => [`own-${d.id}`, esc(d.name)])), n = body.length;
  $('match').innerHTML = `<h2 id="matchTitle">What is in each column?</h2><p class="mute">Only the columns you name are read. The rest, such as names and hospital numbers, are not kept anywhere.</p>
    <div class="mcols">${rows[0].map((_, c) => `<section class="${as[c] ? 'inc' : 'out'}"><select data-col="${c}" aria-label="Column ${c + 1}${head ? `, ${esc(rows[0][c])}` : ''}"><option value="">Leave out</option>${can.map(([k, t]) => `<option value="${k}" ${as[c] === k ? 'selected' : ''}>${t}</option>`).join('')}</select>${head ? `<b>${esc(rows[0][c]) || '&nbsp;'}</b>` : ''}${body.slice(0, 4).map((r) => `<p>${esc(r[c]) || '&nbsp;'}</p>`).join('')}</section>`).join('')}</div>
    <div class="macts"><label class="tk1"><input type="checkbox" id="mhead" ${head ? 'checked' : ''}>The first row is headings</label><span class="push"></span><button data-batch="nomatch">Cancel</button><button class="amber" data-batch="addrows" autofocus ${as.some(Boolean) && n ? '' : 'disabled'}>Add ${n} ${n === 1 ? 'row' : 'rows'}</button></div>${cut ? `<p class="mute">Only the first ${MOST_ROWS} rows are read at once.</p>` : ''}`;
}
const twin = (r) => cases.some((c) => c.kind === batch.kind && c.date === (r.date || batch.date) && c.age === r.age && c.sex === r.sex && plain(c.dx) === plain(r.dx) && (c.kind === 'clerked' || c.proc === r.proc));
function addPasted() {
  const { rows, head, as, pool } = pasted, body = head ? rows.slice(1) : rows, at = (k) => as.indexOf(k), monthFirst = at('date') >= 0 && isMonthFirst(body.map((r) => r[at('date')])), l = batch.rows[batch.kind], before = l.map((r) => ({ ...r })), text = (v) => String(v || '').slice(0, 200);
  const made = body.map((x) => {
    const v = (k) => (at(k) >= 0 ? x[at(k)] : ''), r = { ...ROW, dx: text(v('dx')), ind: text(v('ind')), sup: text(v('sup')).slice(0, 80), role: sayRole(v('role')), age: sayAge(v('age')), sex: saySex(v('sex')), urgency: sayUrgency(v('urgency')), date: v('date') ? sayDate(v('date'), monthFirst) : '', setting: saySetting(v('setting')) };
    const both = v('both') && bothIn(v('both')); if (both) [r.age, r.sex] = both; else if (v('both')) { r.age = sayAge(v('both')); r.sex = saySex(v('both')); }
    if (v('proc') && batch.kind === 'procedure') { const p = sayProc(v('proc'), pool); if (p) { Object.assign(r, p.hit.c ? { proc: p.hit.c.proc, group: p.hit.c.group, list: p.hit.c.list, size: p.hit.c.size } : procAt(p.hit.at, p.hit.name)); r.was = p.was.slice(0, 120); } else r.raw = v('proc').slice(0, 120); }
    r.own = {}; ownOf(batch.kind).forEach((d) => { const x = sayAnswer(d, v(`own-${d.id}`)); if (x) r.own[d.id] = x; });
    r.size = saySize(v('size')) || r.size; return r;
  }).filter(begun), fresh = made.filter((r) => !twin(r)), old = made.length - fresh.length;
  // The window is closed first, because closing it puts the cursor back in a row that may be gone afterwards.
  pasted = null; $('match').close(); $('match').innerHTML = ''; batch.rows[batch.kind] = l.filter(begun).concat(fresh).slice(0, MOST_ROWS); keepBatch(); soon(() => comeIn([...document.querySelectorAll('#rows tr')].slice(before.filter(begun).length).slice(0, fresh.length))); show(false); firstGap()?.focus({ preventScroll: true });
  const n = (x) => `${x} ${x === 1 ? 'row' : 'rows'}`; toast(`${fresh.length ? `${n(fresh.length)} added` : 'Nothing new'}${old ? `. ${n(old)} ${old === 1 ? 'is' : 'are'} already in your logbook` : ''}`, fresh.length ? 'Undo' : '', () => { batch.rows[batch.kind] = before; keepBatch(); show(false); });
}

/* ---------- saving ---------- */
// Nothing can be saved yet: what is missing is said, and its cells are marked until something is typed.
function notReady(all) {
  const shared = Object.entries(sharedLeft())[0], i = all.findIndex(begun);
  if (shared) { toast(shared[1]); return document.querySelector(`[data-s="${shared[0]}"]`)?.focus(); }
  if (i < 0) { toast('Write a case on the first row.'); return firstGap()?.focus(); }
  const need = Object.keys(rowLeft(all[i])).map((k) => (ASKED[k] || nameOf(k)).toLowerCase()), some = need.slice(0, 4);
  document.querySelector('.grid').classList.add('told'); firstGap()?.focus(); shutSug();
  toast(`Row ${i + 1} still needs: ${some.join(', ')}${need.length > some.length ? ` and ${need.length - some.length} more` : ''}.`);
}
// Which row a row was before those in gone were taken out.
const rowPast = (gone) => (x, after) => { let r = +x.dataset.r; if (after) [...gone].sort((a, b) => a - b).forEach((g) => { if (g <= r) r++; }); return r; };
async function saveList() {
  const k = batch.kind, all = batch.rows[k], go1 = all.filter(ready), now = Date.now(); if (!go1.length || Object.keys(sharedLeft()).length) return notReady(all);
  let made; try { made = go1.map((r, i) => { const c = rowCase(r); ['dx', 'ind', 'sup', 'hospital', 'rotation'].forEach((x) => { c[x] = String(c[x]).replace(/\s+/g, ' ').trim(); }); return clean({ ...c, id: uid(), made: now + i, sign: null, sub: null }); }); } catch (x) { return failed(x); }
  const had = new Set(earned().map((x) => x.id)); try { await Store.put(made); } catch (x) { return failed(x); }
  // Each row that is saved has an x in front of it. That is the stitch that goes to the chart.
  const rows = batch.rows[k]; go1.forEach((r, i) => { const x = document.querySelector(`#rows tr[data-r="${rows.indexOf(r)}"] .sewnx`); if (x) { x.dataset.chart = 'sown'; x.dataset.sewn = caseNo(made[i]); } });
  cases = cases.concat(made); batch.rows[k] = all.filter((r) => begun(r) && !ready(r)); const left = batch.rows[k].length; clearTimeout(batchTimer); await Store.set('batch', { ...batch, ok: false }).catch(() => {});
  navigator.storage?.persist?.().catch(() => {}); heatKind = k;
  if (left) shuffle('#rows tr', rowPast(go1.map((r) => rows.indexOf(r))), () => show(false)); else go('home');
  const undo = async () => { try { await Store.del(made.map((c) => c.id)); } catch (x) { return failed(x); } const ids = new Set(made.map((c) => c.id)); cases = cases.filter((c) => !ids.has(c.id)); batch.rows[k] = go1.concat(batch.rows[k].filter(begun)); keepBatch(); if (location.hash === '#theatre') show(false); else go('theatre'); };
  const say = () => toast(`${count(made.length)} saved${left ? `. ${left} still to finish` : ''}`, 'Undo', undo); say(); if (!left && earned().some((x) => !had.has(x.id))) setTimeout(() => tellBadge(had), 9200);
}
const BATCH = {
  save: saveList, addrows: addPasted, nomatch() { $('match').close(); $('match').innerHTML = ''; pasted = null; },
  drop(b) { const [, i] = rowAt(b), l = batch.rows[batch.kind], was = l[i]; l.splice(i, 1); keepBatch(); shuffle('#rows tr', rowPast([i]), () => show(false)); toast('Row removed', 'Undo', () => { batch.rows[batch.kind].splice(i, 0, was); keepBatch(); shuffle('#rows tr', (x, after) => +x.dataset.r - (after && +x.dataset.r > i ? 1 : after && +x.dataset.r === i ? .5 : 0), () => show(false)); }); },
  empty() { const k = batch.kind, was = batch.rows[k]; batch.rows[k] = []; keepBatch(); show(false); firstGap()?.focus({ preventScroll: true }); toast('List cleared', 'Undo', () => { batch.rows[k] = was; keepBatch(); show(false); }); },
  async paste() { let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) { return toast(hovers.matches ? `Copy the rows, click in the table and press ${CMD}V.` : 'Copy the rows, then tap a cell in the table, hold and choose Paste.'); } if (t.trim()) startPaste(t); else toast('Copy the rows first, then press Paste rows.'); },
};

/* ---------- the pointer and the keys ---------- */
document.addEventListener('click', (e) => {
  if (!wide()) return; const b = e.target.closest('button');
  if (b?.dataset.batch) { e.stopImmediatePropagation(); BATCH[b.dataset.batch](b); } else if (b?.dataset.sug) { e.stopImmediatePropagation(); const tr = sugFor.closest('tr'); setProc(tr, sugs[b.dataset.sug]); tr.querySelector('[data-k=dx]').focus(); }
}, true);
document.addEventListener('mousedown', (e) => { if (e.target.closest?.('#sug')) e.preventDefault(); });
document.addEventListener('input', (e) => {
  const t = e.target; if (!wide() || (!t.closest?.('.lst') && !t.closest?.('#match'))) return; e.stopImmediatePropagation();
  if (t.name === 'bkind') { batch.kind = t.value; batch.setting = t.value === 'procedure' ? 'Theatre' : batch.setting === 'Theatre' ? 'EMD' : batch.setting; keepBatch(); show(false); document.querySelector('[name=bkind]:checked').focus({ preventScroll: true }); }
  else if (t.dataset.s) { batch[t.dataset.s] = t.value; if (t.previousElementSibling?.tagName === 'I') t.previousElementSibling.textContent = t.value; t.closest('label').classList.toggle('miss', !!sharedLeft()[t.dataset.s]); $('lfoot').innerHTML = footHtml(); keepBatch(); }
  else if (t.dataset.k) { setCell(t); if (t.dataset.k === 'proc') openSug(t); }
  else if (t.id === 'mhead') { pasted.head = t.checked; drawMatch(); $('mhead').focus(); }
  else if (t.dataset.col) { const c = +t.dataset.col; if (t.value) pasted.as = pasted.as.map((x) => (x === t.value ? '' : x)); pasted.as[c] = t.value; drawMatch(); document.querySelector(`[data-col="${c}"]`).focus(); }
}, true);
document.addEventListener('focusin', (e) => { const t = e.target; if (!t.closest?.('.grid')) return; document.querySelectorAll('.grid tr.now').forEach((x) => x.classList.remove('now')); t.closest('tr')?.classList.add('now'); if (t.dataset.k === 'proc') { if (!t.value.trim() || t.value.trim() !== rowAt(t)[0].proc) openSug(t); } });
document.addEventListener('focusout', (e) => {
  const t = e.target; if (!t.closest?.('.grid') || t.dataset.k !== 'proc') return; const typed = t.value.trim(), tr = t.closest('tr'), [r] = rowAt(t);
  const same = typed && typed !== r.proc && procHits(typed).find((p) => p.name.toLowerCase() === typed.toLowerCase()); if (same && document.contains(t)) setProc(tr, same); shutSug();
});
document.addEventListener('keydown', (e) => {
  if (!wide() || lastDesk !== 'theatre' || document.querySelector('dialog[open]')) return; const t = e.target, k = e.key, move = { ArrowDown: 1, ArrowUp: -1 }[k], cmd = e.metaKey || e.ctrlKey;
  if (cmd && k === 'Enter') { e.preventDefault(); return saveList(); }
  if (!t.closest?.('.grid') || !t.dataset.k) return;
  if (cmd && k.toLowerCase() === 'd') { const [, i] = rowAt(t), up = document.querySelector(`.grid tr[data-r="${i - 1}"] [data-k="${t.dataset.k}"]`); e.preventDefault(); if (!up) return; if (t.dataset.k === 'proc') { const r = batch.rows[batch.kind][i - 1]; if (r.proc) setProc(t.closest('tr'), { c: r }); } else { t.value = up.value; setCell(t); } return; }
  if (cmd || e.altKey) return;
  if (sugOpen() && t === sugFor) {
    if (move) { e.preventDefault(); return sugTo(sugAt < 0 && move < 0 ? sugs.length - 1 : sugAt + move); }
    if (k === 'Escape') { e.preventDefault(); return shutSug(); }
    if ((k === 'Enter' || (k === 'Tab' && !e.shiftKey && t.value.trim())) && sugAt >= 0) { e.preventDefault(); const tr = t.closest('tr'); setProc(tr, sugs[sugAt]); return tr.querySelector('[data-k=dx]').focus(); }
  }
  if (k === 'Enter' && t.tagName !== 'SELECT') { e.preventDefault(); return goRow(t, e.shiftKey ? -1 : 1); }
  if (move && t.tagName === 'TEXTAREA' && t.clientHeight < 40) { e.preventDefault(); goRow(t, move); }
}, true);
document.addEventListener('paste', (e) => {
  if (!wide() || lastDesk !== 'theatre' || document.querySelector('dialog[open]') || e.target.closest?.('#same')) return;
  const text = e.clipboardData?.getData('text/plain') || ''; if (!/\t/.test(text.trim()) && !/\S\s*\n\s*\S/.test(text)) return; // a single value goes into the cell as usual
  e.preventDefault(); shutSug(); startPaste(text);
});
addEventListener('resize', () => { if (lastDesk === 'theatre') { shutSug(); fitCells(); } });
