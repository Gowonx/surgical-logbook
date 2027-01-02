// Test accounts, one for each cadre, for whoever holds the code. Nobody else sees them.
// Each is a logbook in a storage of its own, so nothing done in one can reach the real logbook on this phone.
const APP_VERSION = 49; // the number in sw.js, shown at the foot of Profile
const MASTER = 'aab3212c7dd0b5a8690433b705b01b1261ff7d209cbb9f65a54189ee4dc489cb'; // SHA-256 of the code, never the code
const ago = (n) => { const d = new Date(); return day(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n)); };
// People, hospitals' staff and cases are all made up. "span" is how many days the cases cover and "n" how many there are.
const TESTERS = {
  student: { name: 'Medical student', n: 37, span: 24, clerk: .42, up: [1, 2.1], mix: 'gensurg', me: () => ({ level: 'student', rotation: 'General surgery', hospital: 'Muhimbili National Hospital (MNH)', start: ago(24) }), goals: [['p:Appendicectomy', 5, 'date'], ['emd', 3, 'week']] },
  intern: { name: 'Intern', n: 150, span: 150, clerk: .22, up: [1.7, 3.6], mix: 'intern', me: () => ({ level: 'intern', rotation: 'General surgery', hospital: 'Muhimbili National Hospital (MNH)', start: ago(80) }), past: () => [{ level: 'intern', rotation: 'Orthopaedics and trauma', hospital: 'Muhimbili Orthopaedic Institute (MOI)', start: ago(160), end: ago(80) }], goals: [['p:Insertion of chest tube', 8, 'date'], ['clerked', 3, 'week'], ['p:Appendicectomy', 4, 'month']] },
  registrar: { name: 'Registrar or GP', n: 170, span: 170, clerk: .3, up: [3.2, 4.8], mix: 'emergency', me: () => ({ level: 'registrar', rotation: 'Emergency medicine', hospital: 'Amana Regional Referral Hospital', start: ago(170) }), goals: [['p:Endotracheal intubation', 10, 'date'], ['clerked', 4, 'week'], ['p:Insertion of chest tube', 3, 'month']] },
  resident1: { name: 'Resident, year 1', sub: 'Neurosurgery, now in general surgery', n: 125, span: 330, clerk: .08, up: [1.4, 3.1], mix: 'gensurg', me: () => ({ level: 'resident', year: '1', field: 'Neurosurgery', rotation: 'General surgery', hospital: 'Muhimbili National Hospital (MNH)', start: ago(330) }), goals: [['p:Exploratory laparotomy', 6, 'date'], ['majorAssist', 3, 'week']] },
  resident4: { name: 'Resident, year 4', sub: 'Neurosurgery', n: 255, span: 690, clerk: .05, up: [1.6, 4.3], mix: 'neuro', me: () => ({ level: 'resident', year: '4', field: 'Neurosurgery', rotation: 'Neurosurgery', hospital: 'Muhimbili Orthopaedic Institute (MOI)', start: ago(690) }), goals: [['p:Craniotomy for tumour, supratentorial', 5, 'date'], ['p:CSF shunt insertion', 3, 'month']] },
  ortho: { name: 'Resident, year 2', sub: 'Orthopaedics', n: 210, span: 420, clerk: .08, up: [1.5, 3.7], mix: 'ortho', me: () => ({ level: 'resident', year: '2', field: 'Orthopaedics and trauma', rotation: 'Orthopaedics and trauma', hospital: 'Muhimbili Orthopaedic Institute (MOI)', start: ago(420) }), goals: [['p:Open reduction and internal fixation', 12, 'date'], ['major', 4, 'week'], ['p:External fixation', 3, 'month']] },
  fellow: { name: 'Fellow', sub: 'Neurosurgery', n: 130, span: 170, clerk: .04, up: [3, 4.7], mix: 'neuro', me: () => ({ level: 'fellow', field: 'Neurosurgery', rotation: 'Neurosurgery', hospital: 'Muhimbili Orthopaedic Institute (MOI)', start: ago(170) }), goals: [['p:Aneurysm repair', 4, 'date'], ['major', 5, 'week'], ['p:Lumbar discectomy', 3, 'month']] },
  specialist: { name: 'Specialist', sub: 'General surgery', n: 180, span: 170, clerk: .1, up: [4.6, 5.2], mix: 'gensurg', me: () => ({ level: 'specialist', field: 'General surgery', rotation: 'General surgery', hospital: 'Bugando Medical Centre', start: ago(170) }), goals: [['major', 15, 'month'], ['p:Thyroidectomy', 6, 'date'], ['clerked', 2, 'week']] },
  fresh: { name: 'New user', sub: 'Empty, starts with the first screens' },
};
// One line for each kind of case: how often | how hard, in steps of role | procedure | diagnosis / diagnosis | indication | ages | E for emergency
const MIX = {
  neuro: `15|0|Burr holes for chronic subdural haematoma|Chronic subdural haematoma / Bilateral chronic subdural haematoma|Headache and confusion|45|E
11|.9|Removal of intracranial haematoma|Extradural haematoma / Acute subdural haematoma|Falling GCS after a road traffic crash|34|E
6|.3|Depressed skull fracture, simple|Depressed frontal skull fracture|Cosmetic deformity and mass effect|23|E
7|.5|Depressed skull fracture, compound|Open depressed parietal fracture|Open wound with dural tear|23|E
4|0|ICP catheter insertion|Severe traumatic brain injury|GCS 7 with swelling on CT|34|E
14|.3|CSF shunt insertion|Congenital hydrocephalus / Post-meningitic hydrocephalus / Hydrocephalus with a posterior fossa tumour|Enlarging head / Vomiting and drowsiness|001|L
4|1.4|Endoscopic third ventriculostomy|Aqueduct stenosis|Obstructive hydrocephalus|012|L
6|1.9|Craniotomy for tumour, supratentorial|Left frontal meningioma / Right temporal glioma / Parasagittal meningioma|Seizures / Progressive weakness|445|L
2|2.6|Craniotomy for tumour, posterior fossa|Medulloblastoma / Cerebellar astrocytoma|Ataxia and vomiting|12|L
2|3|Transsphenoidal pituitary surgery|Pituitary macroadenoma|Failing vision|34|L
4|1.6|Anterior cervical discectomy and fusion|Cervical disc prolapse, C5/6|Myelopathy|44|L
9|.9|Lumbar discectomy|Lumbar disc prolapse, L4/5 / Lumbar disc prolapse, L5/S1|Leg pain despite six weeks of treatment|34|L
8|1.3|Spinal stabilisation, internal|Burst fracture of L1 / Fracture dislocation, T12/L1|Unstable fracture|33|E
2|2.4|Removal of spinal tumour|Thoracic meningioma / Cervical schwannoma|Progressive leg weakness|45|L
7|1|Myelomeningocele repair|Lumbosacral myelomeningocele|Open defect in a newborn|0|E
2|1.5|Encephalocele repair|Occipital encephalocele|Skin-covered sac, growing|0|L
2|3.2|Aneurysm repair|Ruptured anterior communicating artery aneurysm|Subarachnoid haemorrhage|45|E
2|.2|Carpal tunnel decompression|Carpal tunnel syndrome|Night pain and numbness|44|L
4|-.2|Tracheostomy|Severe traumatic brain injury|Prolonged ventilation|34|L`,
  ortho: `12|-.3|Wound debridement and closure|Open tibial fracture, Gustilo II / Crush injury of the foot|Contaminated wound|33|E
8|-.4|Cast application|Distal radius fracture / Closed tibial fracture|Stable fracture|23|E
5|0|Skeletal traction|Femoral shaft fracture|Waiting for fixation|34|E
7|.2|Dislocation reduction, closed|Posterior hip dislocation / Anterior shoulder dislocation|Acute dislocation|33|E
10|.6|External fixation|Open tibial fracture, Gustilo IIIB / Open book pelvic injury|Soft tissue damage|33|E
16|1.1|Open reduction and internal fixation|Femoral shaft fracture / Bimalleolar ankle fracture / Both-bone forearm fracture|Displaced fracture|34|L
3|.8|Fasciotomy|Compartment syndrome of the leg|Pain on passive stretch|33|E
4|.4|Tendon repair|Cut extensor tendons of the hand|Loss of finger extension|33|E
4|.7|Skin graft or flap|Skin loss over the leg|Granulating wound|33|L
4|.6|Amputation|Diabetic foot gangrene / Mangled limb|Limb that cannot be saved|54|E
4|.9|Sequestrectomy|Chronic osteomyelitis of the tibia|Discharging sinus|12|L
4|1.4|Hemiarthroplasty|Fracture of the neck of femur|Displaced fracture in an older patient|55|L
2|2.3|Total hip replacement|Osteoarthritis of the hip / Avascular necrosis of the hip|Pain at rest|45|L
4|.3|Clubfoot correction|Congenital clubfoot|Deformity since birth|00|L`,
  gensurg: `16|.1|Appendicectomy|Acute appendicitis / Perforated appendicitis|Right iliac fossa pain|233|E
12|.1|Repair of inguinal hernia|Right inguinal hernia / Left inguinoscrotal hernia|Symptomatic hernia|1345|L
9|.8|Exploratory laparotomy|Bowel obstruction / Perforated typhoid ileitis / Blunt abdominal trauma|Peritonitis|334|E
4|.8|Repair of perforated peptic ulcer|Perforated duodenal ulcer|Air under the diaphragm|34|E
4|1.2|Small bowel resection and anastomosis|Strangulated hernia with gangrenous bowel|Bowel that is not viable|45|E
4|.8|Colostomy fashioning|Sigmoid volvulus / Obstructing rectal tumour|Large bowel obstruction|45|E
4|1.1|Open cholecystectomy|Symptomatic gallstones|Recurrent biliary colic|44|L
5|1.2|Mastectomy|Carcinoma of the breast|Operable tumour after biopsy|45|L|f
5|1.4|Thyroidectomy|Multinodular goitre|Pressure symptoms|34|L|f
6|-.2|Excision of breast lump|Fibroadenoma|Growing lump|23|L|f
7|-.3|Excision of lump|Lipoma of the back / Sebaceous cyst of the scalp|Growing lump|34|L
9|-.3|Incision and drainage of abscess|Gluteal abscess / Axillary abscess|Fluctuant swelling|134|E
8|-.1|Insertion of chest tube|Haemothorax / Tension pneumothorax|Breathlessness after trauma|33|E
8|-.3|Wound debridement|Necrotic wound of the leg / Burn wound|Dead tissue|345|E
5|0|Haemorrhoidectomy|Third degree haemorrhoids|Bleeding|44|L
4|-.4|Proctoscopy|Rectal bleeding|To find the source|44|L
4|0|Lymph node biopsy|Cervical lymphadenopathy|Suspected lymphoma or tuberculosis|23|L`,
  intern: `9|-.4|Suturing of wound|Scalp laceration / Hand laceration|Bleeding wound|233|E
8|-.3|Surgical toilet|Contaminated leg wound / Dog bite|Dirty wound|233|E
7|-.1|Incision and drainage of abscess|Breast abscess / Gluteal abscess|Fluctuant swelling|33|E
7|-.4|Male urethral catheterisation|Acute urinary retention|Painful full bladder|55|E|m
3|.3|Suprapubic catheterisation|Urethral stricture|Failed urethral catheter|45|E|m
6|.4|Insertion of chest tube|Haemothorax / Pleural effusion|Breathlessness|34|E
9|.8|Appendicectomy|Acute appendicitis|Right iliac fossa pain|233|E
7|.8|Repair of inguinal hernia|Right inguinal hernia|Symptomatic hernia|145|L
4|0|Excision of lump|Lipoma of the shoulder|Growing lump|34|L
3|1.4|Exploratory laparotomy|Bowel obstruction / Perforated ulcer|Peritonitis|34|E
3|.4|Hydrocelectomy|Hydrocele|Large swelling|45|L|m
3|.6|Haemorrhoidectomy|Third degree haemorrhoids|Bleeding|44|L
5|0|Surgical toilet and debridement|Open tibial fracture|Contaminated wound|33|E
5|-.2|Plaster of Paris, lower limb|Closed tibial fracture|Stable fracture|23|E
5|-.2|Plaster of Paris, upper limb|Distal radius fracture|Stable fracture|12|E
4|1.5|Internal fixation of fracture|Femoral shaft fracture|Displaced fracture|33|L
2|1.1|Burr holes for intracranial haematoma|Chronic subdural haematoma|Confusion|55|E`,
  emergency: `10|.1|Endotracheal intubation|Severe head injury / Status epilepticus|Airway at risk|34|E
9|-.3|Suturing of wound|Facial laceration / Forearm laceration|Bleeding wound|233|E
8|0|Reduction of dislocation|Anterior shoulder dislocation|Acute dislocation|33|E
7|.1|Reduction of fracture|Distal radius fracture|Displaced fracture|25|E
9|-.2|Bedside ultrasound (FAST)|Blunt abdominal trauma|To look for free fluid|33|E
6|.2|Insertion of chest tube|Haemothorax / Pneumothorax|Breathlessness after trauma|33|E
6|0|Cardiopulmonary resuscitation|Cardiac arrest|No pulse|45|E
4|.2|Central venous catheter insertion|Septic shock|Need for vasopressors|45|E
4|0|Lumbar puncture|Suspected meningitis|Fever and neck stiffness|13|E
6|-.2|Incision and drainage of abscess|Axillary abscess|Fluctuant swelling|33|E
4|-.3|Foreign body removal|Fish bone in the throat / Bead in the nose|Pain|11|E
4|.1|Procedural sedation|Hip dislocation|Reduction in EMD|33|E`,
};
const CLERK = {
  neuro: ['Severe traumatic brain injury', 'Cauda equina syndrome', 'New seizures with a frontal mass', 'Hydrocephalus'], ortho: ['Open femoral fracture', 'Septic arthritis of the knee', 'Hip fracture', 'Acute osteomyelitis'],
  gensurg: ['Acute appendicitis', 'Strangulated inguinal hernia', 'Bowel obstruction', 'Breast lump', 'Acute pancreatitis', 'Obstructive jaundice', 'Diabetic foot ulcer', 'Upper gastrointestinal bleeding'],
  intern: ['Acute appendicitis', 'Burns, 20 percent', 'Bowel obstruction', 'Urinary retention', 'Cellulitis of the leg'], emergency: ['Road traffic crash with multiple injuries', 'Stroke', 'Diabetic ketoacidosis', 'Severe asthma', 'Severe malaria', 'Snake bite'],
};
const STAFF = [['Dr Baobab', 'Consultant'], ['Dr Kilima', 'Specialist'], ['Prof Twiga', 'Professor'], ['Dr Bahari', 'Consultant']];

/* ---------- which logbook is open ---------- */
const HELD = 'logbook-accounts'; // { now: the test account that is open, or '' for the real logbook }. It exists only once the code has been entered.
const held = () => { try { const v = JSON.parse(localStorage.getItem(HELD)); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
const tester = Object.hasOwn(TESTERS, held()?.now || '') ? held().now : '';
if (tester) Store.name += `-test-${tester}`;
const hold = (now) => { try { localStorage.setItem(HELD, JSON.stringify({ now })); return true; } catch (e) { toast('This browser is blocking storage.'); return false; } };
async function openAccount(k) {
  clearTimeout(draftTimer);
  if (form && me) await Store.set('draft', form).catch(() => {}); // what was being typed waits in its own logbook
  if (hold(k)) { history.replaceState(null, '', '#home'); location.reload(); }
}

/* ---------- filling a test account ---------- */
function testCases(t, who) {
  let s = 11; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647), pickOne = (a) => a[Math.floor(rnd() * a.length)], some = (x) => pickOne(x.split(' / '));
  const at = new Map(); [t.mix, 'general', 'gensurg', 'ortho'].forEach((k) => LISTS[k].groups.forEach((g) => g.items.forEach((i) => { if (!at.has(i.name)) at.set(i.name, { list: k, group: g.name, size: i.size }); })));
  const lines = MIX[t.mix].split('\n').map((l) => l.split('|')).filter((l) => at.has(l[2])), sum = lines.reduce((a, l) => a + +l[0], 0), line = () => { let r = rnd() * sum; return lines.find((l) => (r -= l[0]) < 0) || lines[0]; };
  const posts0 = t.past?.() || [], out = [];
  for (let i = 0; i < t.n; i++) {
    // The last nine cases fall in the last week, so that the first page is never empty.
    const old = t.n - 9, back = i < old ? Math.min(t.span, Math.floor(t.span * (1 - (i + rnd()) / old) ** 1.15)) : Math.floor(rnd() * 7), date = ago(back), post = posts0.find((p) => date < p.end) || who, sup = rnd() < .93 ? pickOne(STAFF)[0] : '';
    const base = { id: uid(), made: Date.now() - back * 864e5 - t.n + i, date, hospital: post.hospital, rotation: post.rotation, sup, notes: '', example: true };
    if (rnd() < t.clerk) { out.push({ ...base, kind: 'clerked', dx: pickOne(CLERK[t.mix]), age: pickOne(AGES.slice(1)), sex: pickOne(['Male', 'Female']), setting: pickOne(['EMD', 'EMD', 'Ward', 'Ward', 'Outpatient clinic']) }); continue; }
    const [, hard, proc, dx, ind, ages, urgent, sex] = line(), p = at.get(proc), role = Math.round(t.up[0] + (t.up[1] - t.up[0]) * (i / t.n) - hard * .8 + (rnd() - .5) * 1.5);
    out.push({ ...base, kind: 'procedure', proc, ...p, dx: some(dx), ind: some(ind), age: AGES[+pickOne([...ages])], sex: sex ? (sex === 'f' ? 'Female' : 'Male') : rnd() < .6 ? 'Male' : 'Female', urgency: (rnd() < .88) === (urgent === 'E') ? 'Emergency' : 'Elective', setting: p.size === 'Major' ? 'Theatre' : pickOne(['Theatre', 'EMD', 'Ward']), role: Math.min(5, Math.max(1, role)), notes: rnd() < .12 ? pickOne(['Good teaching on positioning.', 'Bleeding controlled early. Watch the next one again.', 'Ask to do the closure next time.', 'Read about complications.']) : '' });
  }
  // Older cases are mostly signed, a fortnight at a time, by the supervisor each one names.
  const signed = new Map();
  out.forEach((c) => {
    const days = Math.round((new Date(`${ago(0)}T12:00`) - new Date(`${c.date}T12:00`)) / 864e5), man = STAFF.find((x) => x[0] === c.sup), k = `${c.sup}|${Math.floor(days / 14)}`;
    if (!man || days < Math.min(10, t.span / 3) || rnd() < .15) return;
    if (!signed.has(k)) { let x = 60; const y = () => 40 + Math.floor(rnd() * 140); signed.set(k, { id: uid(), name: man[0], post: man[1], at: 0, ink: `M${x} ${y()}${[...Array(16)].map(() => `L${(x += 12 + Math.floor(rnd() * 20))} ${y()}`).join('')}` }); }
    const sign = signed.get(k); sign.at = Math.max(sign.at, new Date(`${c.date}T15:00`).getTime()); c.sign = sign;
  });
  return withLater(withDetails(out)).map(clean);
}
// How the patients did after a month, except the last few, who are still to be asked about, and what the supervisors want to see next.
function withLater(list) {
  let q = 9; const r = () => ((q = (q * 48271) % 2147483647) / 2147483647), ops = list.filter((c) => c.kind === 'procedure'), due = ops.filter((c) => c.size === 'Major' && c.role >= 2 && c.date <= ago(30)), wait = new Set(due.filter((c) => c.date > ago(70)).slice(-6));
  const next = new Map(); [...ops].reverse().forEach((c) => { if (c.sign && c.role < 5 && c.role > 1 && next.size < 2 && !next.has(c.proc) && !ops.some((x) => x.proc === c.proc && x.made > c.sign.at)) next.set(c.proc, c); });
  return list.map((c) => {
    const out = { ...c }; if (next.get(c.proc) === c) out.sign = { ...c.sign, next: Math.min(5, c.role + 1) };
    if (!due.includes(c) || wait.has(c) || c.after) return out; const x = r(), bad = c.urgency === 'Emergency' ? .17 : .08;
    return { ...out, after: { at: c.date, how: x < bad * .35 ? 'died' : x < bad + .05 ? 'problem' : x > .95 ? 'lost' : 'well', what: [pickWhat(r())] } };
  });
}
const pickWhat = (x) => WHATS[Math.floor(x * 4)];
// Time falls as someone does more of a procedure, so that Technique has something to show.
function withDetails(list) {
  let q = 5; const r = () => ((q = (q * 48271) % 2147483647) / 2147483647), usual = { 'Burr holes for chronic subdural haematoma': 75, 'CSF shunt insertion': 95, 'ICP catheter insertion': 35, 'Carpal tunnel decompression': 40, Tracheostomy: 40, Appendicectomy: 60, 'Repair of inguinal hernia': 65, 'Exploratory laparotomy': 130 }, seen = {};
  orderly(list.filter((c) => c.kind === 'procedure')).forEach((c) => {
    if (r() < .12) return;
    const i = seen[c.proc] = (seen[c.proc] || 0) + 1, a = APPROACH[c.proc], big = c.size === 'Major', z = r();
    if (a) c.approach = a[1][Math.floor(r() ** 2 * a[1].length)];
    if (big && c.role > 1) c.parts = c.role === 2 ? (r() < .5 ? ['Closing'] : ['Opening', 'Closing']) : c.role === 3 && r() < .5 ? ['Opening', 'Main step'] : [...PARTS];
    c.mins = Math.max(5, five((usual[c.proc] || (big ? 150 : 25)) * (1 + .75 * Math.exp(-i / 10)) * (.82 + r() * .4)));
    c.loss = big ? LOSS[Math.floor(r() ** 2.2 * 4)] : LOSS[0];
    c.comp = z < .02 ? 'Major' : z < .09 ? 'Minor' : 'None';
  });
  return list;
}
// Runs before the logbook is read. An account that has been opened before is left as it is.
async function fillTester() {
  const t = TESTERS[tester];
  const filled = await Store.get('filled');
  if (!t?.me || filled === 4) return;
  // Accounts filled before version 26 get the operation details and keep everything else.
  if (filled) {
    const l = await Store.cases(), bare1 = l.filter((c) => c.example && !c.mins); if (filled < 2) await Store.put(withDetails(bare1).map(clean));
    await Store.put(withLater((await Store.cases()).filter((c) => c.example).sort((a, b) => a.made - b.made)).map(clean)); await firstReview(l); return Store.set('filled', 4);
  }
  const who = tidyPost({ name: `Test ${t.name.split(',')[0].toLowerCase()}`, ...t.me() });
  const made = testCases(t, who); await Store.put(made); await firstReview(made);
  await Store.set('posts', (t.past?.() || []).map((p) => ({ ...tidyPost({ ...p, name: who.name }), end: p.end })));
  await Store.set('goals', t.goals.map(([what, n, when]) => cleanGoal({ what, n, when, from: ago(75), by: ago(-30) })));
  await Store.set('me', who); await Store.set('filled', 4);
}
// A review meeting held three months ago, for the accounts that go back far enough. It agreed on two things that were still rare then.
async function firstReview(list) {
  const at = ago(96), old = list.filter((c) => c.example && c.date <= at), by = old.filter((c) => c.sign).pop()?.sign, ops = list.filter((c) => c.example && c.kind === 'procedure' && c.date > at); if (old.length < 30 || !by || (await Store.get('reviews'))?.length) return;
  const top = Object.entries(ops.reduce((a, c) => ({ ...a, [c.proc]: (a[c.proc] || 0) + 1 }), {})).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]), lines = top.length > 2 ? [{ what: `p:${top[0][0]}`, n: Math.max(3, top[0][1] - 1) }, { what: `p:${top[2][0]}`, n: top[2][1] + 2 }] : [];
  const since = ago(187), span = old.filter((c) => c.date > since);
  await Store.set('reviews', [cleanReview({ made: Date.now() - 96 * 864e5, date: at, who: by.name, post: by.post, since, sum: sumOf(span), lines: [...lines.map((l) => ({ ...l, from: at, by: ago(5) })), { text: 'Present one case at the Friday meeting' }], next: ago(5), sign: { ...by, id: uid(), at: new Date(`${at}T15:00`).getTime() }, example: true })]);
}
const dropTesters = () => Promise.all(Object.keys(TESTERS).map((k) => new Promise((ok) => { const r = indexedDB.deleteDatabase(`surgical-logbook-test-${k}`); r.onsuccess = r.onerror = r.onblocked = ok; })));

/* ---------- on screen ---------- */
function openSwitch() {
  const row = (k, name, sub) => `<button class="acc" data-acc="to|${k}" ${k === tester ? 'aria-current="true"' : ''}><span><b>${esc(name)}</b>${sub ? `<span class="mute">${esc(sub)}</span>` : ''}</span>${k === tester ? icon('tick') : ''}</button>`;
  $('switch').innerHTML = `<div class="head"><h2 id="switchTitle">Switch account</h2><button class="link" data-acc="close">Close</button></div>
    ${row('', 'My logbook', tester ? 'Your real cases' : me?.name || '')}<h3 class="cap">Test accounts</h3>${Object.entries(TESTERS).map(([k, t]) => row(k, t.name, t.sub)).join('')}
    <div class="accmore">${me ? '<button class="link" data-acc="settings">Profile and settings</button>' : ''}${tester ? '<button class="link" data-acc="again">Fill this test account afresh</button>' : ''}<button class="link" data-acc="off">Hide test accounts</button></div>`;
  if (!$('switch').open) $('switch').showModal();
  $('switch').scrollTop = 0;
}
let taps = 0;
const versionLine = () => `<button class="ver" data-acc="tap">STITCH, version ${APP_VERSION}</button>`;
// Five taps on the version line, or the address ending in #test, which also works before a logbook has been started.
function askCode() {
  if (held()) return openSwitch();
  $('switch').innerHTML = `<div class="head"><h2 id="switchTitle">Test accounts</h2><button class="link" data-acc="close">Close</button></div><form id="masterform" class="card" novalidate><div data-f="mcode"><label for="mcode">Code</label><input id="mcode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20"></div><button class="wide">Continue</button></form>`;
  if (!$('switch').open) $('switch').showModal();
  $('mcode').focus();
}
async function accClick(b) {
  const [what, k] = b.dataset.acc.split('|');
  if (what === 'tap') { if (++taps < 5 || held()) return; taps = 0; return askCode(); }
  if (what === 'close') return $('switch').close();
  if (!held()) return;
  if (what === 'open') return openSwitch();
  if (what === 'again' && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to erase its cases and refill it'; return; }
  $('switch').close();
  if (what === 'to' && k !== tester) return openAccount(k);
  if (what === 'settings') { openCase = null; return go('profile'); }
  if (what === 'again') { clearTimeout(draftTimer); try { await Store.wipe(); } catch (e) { return failed(e); } history.replaceState(null, '', '#home'); location.reload(); }
  if (what === 'off') { clearTimeout(draftTimer); if (form && me) await Store.set('draft', form).catch(() => {}); localStorage.removeItem(HELD); history.replaceState(null, '', '#home'); location.reload(); }
}
async function unlock() {
  const code = $('mcode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))].map((x) => x.toString(16).padStart(2, '0')).join('');
  if (sum !== MASTER) return mark($('masterform'), { mcode: 'That code is not right.' });
  $('switch').close();
  if (hold('')) { show(false); openSwitch(); }
}
