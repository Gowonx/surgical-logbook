// Details of an operation, after the logbook an MSc fellow keeps: approach, parts done, time, blood loss, complications.
// All optional. Each procedure asks only for what suits it. First draft of the choices, for Doc to correct.
const BRAIN = ['Frontal', 'Temporal', 'Parietal', 'Occipital'], REGION = ['Cervical', 'Thoracic', 'Thoracolumbar', 'Lumbosacral'], ENTRY = ['Frontal (Kocher)', 'Parietal (Keen)', 'Occipital (Frazier)'];
const APPROACH = {
  'Burr holes for chronic subdural haematoma': ['Approach', ['One burr hole', 'Two burr holes', 'Mini-craniotomy']],
  'Removal of intracranial haematoma': ['Approach', ['Trauma flap', 'Frontal', 'Temporal', 'Parietal', 'Posterior fossa']],
  'Depressed skull fracture, simple': ['Site', BRAIN], 'Depressed skull fracture, compound': ['Site', BRAIN],
  'ICP catheter insertion': ['Entry point', ENTRY], 'CSF shunt insertion': ['Entry point', ENTRY], 'Ventricular tap': ['Entry point', ['Anterior fontanelle', ...ENTRY]],
  'Craniotomy for tumour, supratentorial': ['Approach', ['Pterional', 'Frontal', 'Bifrontal', 'Interhemispheric', 'Temporal', 'Parieto-occipital']],
  'Craniotomy for tumour, posterior fossa': ['Approach', ['Midline suboccipital', 'Retrosigmoid', 'Far lateral']],
  'Transsphenoidal pituitary surgery': ['Technique', ['Endoscopic', 'Microscopic']],
  'Aneurysm repair': ['Approach', ['Pterional', 'Supraorbital', 'Interhemispheric', 'Far lateral', 'Endovascular']],
  'Anterior cervical discectomy and fusion': ['Level', ['C3/4', 'C4/5', 'C5/6', 'C6/7', 'More than one']],
  'Lumbar discectomy': ['Technique', ['Open', 'Microscopic', 'Endoscopic']],
  'Spinal stabilisation, internal': ['Region', REGION], 'Removal of spinal tumour': ['Region', REGION], 'Myelomeningocele repair': ['Region', ['Thoracic', 'Thoracolumbar', 'Lumbosacral']],
  'Encephalocele repair': ['Site', ['Occipital', 'Frontal', 'Parietal']], 'Carpal tunnel decompression': ['Technique', ['Open', 'Endoscopic']], 'Tracheostomy': ['Technique', ['Open', 'Percutaneous']],
  'Repair of inguinal hernia': ['Technique', ['Mesh', 'Tissue repair']], 'Appendicectomy': ['Incision', ['Gridiron', 'Lanz', 'Midline']], 'Exploratory laparotomy': ['Incision', ['Upper midline', 'Lower midline', 'Full midline']],
  'Insertion of chest tube': ['Side', ['Right', 'Left']], 'Central venous catheter insertion': ['Site', ['Internal jugular', 'Subclavian', 'Femoral']], 'Lumbar puncture': ['Level', ['L3/4', 'L4/5', 'L5/S1']],
};
const PARTS = ['Opening', 'Main step', 'Closing'], LOSS = ['Under 100', '100–500', '500–1000', 'Over 1000'], COMP = ['None', 'Minor', 'Major'];
const hm = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const partsOf = (c) => (Array.isArray(c.parts) ? PARTS.filter((p) => c.parts.includes(p)) : []);
const partText = (c) => { const p = partsOf(c); return p.length === 3 ? 'Skin to skin' : p.join(', '); };
const NO_DETAILS = { approach: '', parts: [], mins: 0, loss: '', comp: '' };
// Only what belongs to this case is kept: an approach from its own list, and parts for major operations.
function cleanDetails(c, out) {
  const d = {}, big = out.size === 'Major';
  if (APPROACH[out.proc]?.[1].includes(c.approach)) d.approach = c.approach;
  if (big && out.role > 1 && partsOf(c).length) d.parts = partsOf(c);
  if (+c.mins > 0) d.mins = Math.min(1440, Math.round(+c.mins));
  if (LOSS.includes(c.loss)) d.loss = c.loss;
  if (COMP.includes(c.comp)) d.comp = c.comp;
  return d;
}
// The same rows on the case page, on the page a supervisor signs, and in the PDF.
const builtRows = (c) => (c.kind !== 'procedure' ? [] : [asks('approach') && [APPROACH[c.proc]?.[0] || 'Approach', c.approach], asks('parts') && ['Parts done', partText(c)], asks('mins') && ['Time', c.mins && hm(c.mins)], asks('loss') && ['Blood loss', c.loss && `${c.loss} ml`], asks('comp') && ['Complication', c.comp]].filter((r) => r && r[1]));
// With the answers to the fields the person added.
const detailRows = (c) => [...builtRows(c), ...ownRows(c)];

/* ---------- in the case form: an open section right under the procedure ---------- */
const detLine = (t, body, tip = '') => `<div class="r det" role="group" aria-label="${t}"><span class="lab" aria-hidden="true">${t}</span><div>${body}${tip ? `<p class="tip">${tip}</p>` : ''}</div></div>`;
const detPick = (k, list, on) => `<div class="chips words">${list.map((x) => `<label><input type="checkbox" data-det="${k}" value="${x}" ${on.includes(x) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>`;
// Tapping a chosen answer again clears it, because every one of these can be left out.
function opsCard(f) {
  const op = f.kind === 'procedure', on = (k) => op && f.proc && asks(k), a = on('approach') && APPROACH[f.proc], own = ownFields(f), must = ownOf(f.kind).some((d) => d.need);
  const body = `${a ? detLine(a[0], detPick('approach', a[1], [f.approach])) : ''}${on('mins') ? detLine('Time', `<div class="mins val"><button type="button" data-min="-1" aria-label="Less time">−</button><b id="mins" role="status">${f.mins ? hm(f.mins) : 'Not set'}</b><button type="button" data-min="1" aria-label="More time">+</button></div>`) : ''}${on('loss') ? detLine('Blood loss', detPick('loss', LOSS, [f.loss]), 'Estimated, in ml') : ''}${on('comp') ? detLine('Complication', detPick('comp', COMP, [f.comp])) : ''}${own}`;
  return body ? `<div id="ops">${card(body, `${op ? 'Operation details' : 'More about the case'}${must ? '' : ' (optional)'}`)}</div>` : '';
}
// The parts done depend on the size and the role, so they are asked below those two, and nothing above moves when they change.
const partsRow = (f) => `<div id="partsrow">${f.proc && asks('parts') && f.size === 'Major' && +f.role !== 1 ? detLine('You did', detPick('parts', PARTS, partsOf(f)), 'Optional') : ''}</div>`;
function redrawParts() { const o = $('partsrow'); if (o) o.outerHTML = partsRow(form); }
function detInput(t) {
  const k = t.dataset.det;
  if (k === 'parts') form.parts = PARTS.filter((p) => document.querySelector(`[data-det=parts][value="${p}"]`).checked);
  else { form[k] = t.checked ? t.value : ''; document.querySelectorAll(`[data-det="${k}"]`).forEach((x) => { x.checked = x === t && t.checked; }); }
  keepDraft();
}
// Steps of 15 minutes, and of 30 from three hours. The first tap starts at an hour.
function detTime(by) {
  const m = form.mins || 0;
  form.mins = by > 0 ? (m ? Math.min(1440, m + (m >= 180 ? 30 : 15)) : 60) : Math.max(0, m - (m > 180 ? 30 : 15));
  $('mins').textContent = form.mins ? hm(form.mins) : 'Not set'; keepDraft();
}
