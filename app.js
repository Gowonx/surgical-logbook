const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = (s) => { const [y, m, d] = s.split('-'); return `${+d} ${MON[m - 1]} ${y}`; };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''));
const inClaude = !!window.claude; // running as a private preview
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const phone = /iPhone|iPad|Android/i.test(navigator.userAgent);
const ios = /iPhone|iPad/i.test(navigator.userAgent);

let cases = [], me = null, lastBackup = null, form = null, search = '', shown = 50, filter = { kind: '', proc: '' }, groupBy = 'month', theme = '', posts = [], range = { from: '', to: '' };

/* ---------- counting ---------- */
function needs(list) {
  const out = [];
  LISTS.intern.groups.forEach((g) => g.items.forEach((p) => {
    if (!p.need) return;
    const from = p.from || g.from;
    out.push({ group: g.name, name: p.name, need: p.need, from, done: list.filter((c) => c.list === 'intern' && c.proc === p.name && c.role >= from).length });
  }));
  return out;
}
const sorted = () => [...cases].sort((a, b) => b.date.localeCompare(a.date) || b.made - a.made);

/* ---------- small pieces ---------- */
const ICONS = {
  tick: '<path d="M5 12.5l5 5L19.5 7"/>', next: '<path class="go" d="M9 5l7 7-7 7"/>', back: '<path d="M15 5l-7 7 7 7"/>', swap: '<path d="M8 10l4-4 4 4M8 14l4 4 4-4"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
function applyTheme() {
  if (theme) document.documentElement.dataset.theme = theme;
  else if (!inClaude) delete document.documentElement.dataset.theme;
}
let toastTimer;
function toast(text, label, fn) {
  const t = $('toast');
  t.textContent = '';
  t.append(Object.assign(document.createElement('span'), { textContent: text }));
  if (label) t.append(Object.assign(document.createElement('button'), { textContent: label, onclick: () => { t.className = ''; fn(); } }));
  t.className = 'on';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, label ? 9000 : 4500);
}
const failed = (e) => { console.error(e); toast('That could not be saved on this device. Please try again.'); };
const chips = (name, options, value, cls = 'chips') => `<div class="${cls}">${options.map((o, i) => {
  const [v, t] = Array.isArray(o) ? o : [o, o];
  return `<label><input type="radio" name="${name}" id="${name}-${i}" value="${esc(v)}" ${String(v) === String(value) ? 'checked' : ''}><span>${esc(t)}</span></label>`;
}).join('')}</div>`;
// A ruled block of rows, like a page of a paper logbook: the label sits left of the margin line, the entry right of it.
const card = (body, title = '', cls = '') => `${title ? `<h3 class="cap">${title}</h3>` : ''}<div class="card ${cls}">${body}</div>`;
const field = (name, title, value, more = '') => `<div class="r" data-f="${name}"><label for="${name}">${title}</label><input id="${name}" name="${name}" value="${esc(value)}" autocomplete="off" ${more}></div>`;
// Long answers wrap instead of scrolling out of sight.
const area = (name, title, value, more = '') => `<div class="r" data-f="${name}"><label for="${name}">${title}</label><textarea id="${name}" name="${name}" rows="1" ${more}>${esc(value)}</textarea></div>`;
// Plain words to tap. The chosen one turns bold.
const choice = (name, title, options, value) => `<div class="r" data-f="${name}" role="radiogroup" aria-label="${title}"><span class="lab" aria-hidden="true">${title}</span>${chips(name, options, value, 'chips words')}</div>`;
// Choices that have an order sit on a line of thread, and the chosen one is a stitch.
const scale = (name, title, options, value, tip = '') => `<div class="scale" data-f="${name}" role="radiogroup" aria-label="${title}"><span class="lab" aria-hidden="true">${title}</span>${chips(name, options, value, 'chips pts').replace('<div', `<div style="--n:${options.length}"`)}${tip}</div>`;
const SHORT = { 'Direct supervision': 'Direct', 'Indirect supervision': 'Indirect', '65 and over': '65+', 'Outpatient clinic': 'Clinic' };
// EMD was called Casualty until 27 Dec 2026, so older cases, drafts and backups still say that.
const renamed = (c) => (c && c.setting === 'Casualty' ? { ...c, setting: 'EMD' } : c);
const roleTip = (n) => (+n === 3 || +n === 4 ? ROLES[n - 1][1] : '');
const fact = (title, value) => `<div class="r"><span class="lab">${title}</span><span class="val">${value}</span></div>`;
const link = (title, value, attr) => `<button class="r" ${attr}><span class="lab">${title}</span>${value ? `<span class="val">${value}</span>` : ''}${icon('next')}</button>`;
const seg = (label, attr, options, now) => `<div class="seg" role="group" aria-label="${label}">${options.map(([k, t]) => `<button ${attr}="${k}" aria-pressed="${now === k}">${t}</button>`).join('')}</div>`;
const KINDS = [['', 'All'], ['clerked', 'Clerkship'], ['procedure', 'Procedure']];
const PRIVATE = 'Do not enter names, phone numbers or hospital numbers.';
const looksPrivate = (s) => /\d{5,}/.test(String(s).replace(/[\s/-]/g, ''));

const levelText = (p) => LEVELS[p.level] + (p.year ? `, year ${p.year}` : '');
function postFields(p) {
  const list = (id, a) => `<datalist id="${id}">${[...new Set(a)].filter(Boolean).map((h) => `<option value="${esc(h)}">`).join('')}</datalist>`;
  return card(choice('level', 'You are', Object.entries(LEVELS), p.level)
      + choice('year', 'Year of residency', ['1', '2', '3', '4', '5'], p.year).replace('<div', `<div ${p.level && p.level !== 'intern' ? '' : 'hidden'}`))
    + card(field('hospital', 'Hospital', p.hospital, 'maxlength="100" list="hospitals" placeholder="Start typing"')
      + field('rotation', 'Rotation or firm', p.rotation, 'maxlength="80" list="rotations" placeholder="Such as Neurosurgery"')
      + field('start', 'Start date', p.start, 'type="date"'))
    + list('hospitals', [...cases.map((c) => c.hospital), ...HOSPITALS]) + list('rotations', [...cases.map((c) => c.rotation), 'Orthopaedics and trauma', 'Neurosurgery', 'General surgery']);
}

/* ---------- views ---------- */
const views = {
  welcome() {
    return `<form id="setup" novalidate><div class="cover"><div class="plate"><h1>Surgical logbook</h1><div data-f="name"><label for="name">This logbook belongs to</label><input id="name" name="name" maxlength="80" autocomplete="name" placeholder="Your name" value="${esc(places[0]?.name || '')}"></div></div></div>
    ${phone && !installed && !inClaude ? `<div class="note"><p><b>Add this app to your Home Screen first.</b> ${ios ? 'In Safari, tap Share, then Add to Home Screen, and open it from there. Entries made in Safari do not move across, and Safari can delete them after a week without use.' : 'In your browser menu, tap Add to Home screen or Install app. It then opens like any other app, even offline.'}</p></div>` : ''}
    ${postFields({ level: places[0]?.grade === 'intern' ? 'intern' : '', year: '', hospital: '', rotation: '', start: '' })}
    <p class="under"><b>Your entries stay on this device.</b> There is no account and nothing is uploaded. If you lose the phone or clear the browser's data, your entries go too, so save a backup file regularly.</p>
    <button class="main wide">Open my logbook</button></form>${SRV && !places.length ? '<button class="link wide" data-go="hub">I am a supervisor or have a code from my institution</button>' : ''}
    <details class="card"><summary>I have a backup file</summary><div class="in"><label for="restore">Choose your backup file</label><input type="file" id="restore" accept=".json,application/json"></div></details>`;
  },

  home() {
    const last = sorted().slice(0, 3), half = form && !form.id && (form.proc || form.dx);
    return `<section class="cloth">${yearCloth()}</section>${exampleNote()}${homeNote()}
      ${half ? card(link('Finish the case you started', '', 'data-go="log"'), '', 'draft') : ''}
      ${backupNote()}
      ${cases.length ? nearly() : ''}
      ${last.length ? `<div class="head"><h2>Latest cases</h2><button class="link" data-go="cases">See all</button></div>${caseRows(last, true)}`
        : `<h2>Your latest cases will show here</h2><p class="mute">The first one takes about a minute. After that, the app remembers your hospital, supervisors and most-used procedures.</p><button class="main wide" data-go="log">Log a case</button>${inClaude ? '<p></p><button data-do="examples">Fill with example cases</button>' : ''}`}`;
  },

  post() {
    return `<form id="setup" novalidate>
      ${card(field('name', 'Name on the PDF', me.name, 'maxlength="80"'))}${postFields(me)}
      <button class="main wide" value="save">Save changes</button>
      <h2>Moving on?</h2><p class="mute">For a new rotation or hospital, change the details above, then start a new post. Cases you have logged keep the hospital and rotation they were logged with.</p><button class="wide" value="new">Start as a new post</button></form>
      ${posts.length ? card(posts.map((p, i) => `<div class="r past"><span><b>${esc(p.rotation)}, ${esc(p.hospital)}</b><span class="mute">${esc(levelText(p))}${p.start || p.end ? `. ${p.start ? nice(p.start) : 'Start not set'} to ${p.end ? nice(p.end) : 'end not set'}` : ''}</span></span><button class="link danger" data-unpost="${i}" aria-label="Remove ${esc(p.rotation)}">Remove</button></div>`).join(''), 'Earlier posts') : ''}`;
  },

  cases() {
    if (!cases.length) return '<h2>No cases yet</h2><p class="mute">Cases you log are listed here, grouped by month or by rotation.</p><button class="main wide" data-go="log">Log a case</button>';
    const other = groupBy === 'month' ? 'rotation' : 'month';
    return `${exampleNote()}<label class="sr" for="search">Search cases</label><input id="search" type="search" value="${esc(search)}" placeholder="Search a department, diagnosis…" autocomplete="off">
      <div class="show"><div role="group" aria-label="Show">${KINDS.map(([k, t]) => `<button data-filter="kind" data-v="${k}" aria-pressed="${filter.kind === k}">${t}</button>`).join('')}</div>
      <button data-by="${other}" aria-label="Grouped by ${groupBy}. Group by ${other}">By ${groupBy}${icon('swap')}</button></div>
      ${filter.proc ? `<button class="only" data-do="noproc">${esc(filter.proc.split('|')[2])}<b>Show all</b></button>` : ''}
      ${unsigned().length ? `<button class="only tosign" data-do="sign">Supervisor sign-off<b>${unsigned().length} to sign</b></button>` : ''}
      <div id="list">${caseList()}</div>`;
  },

  sign() { return signView(); },

  log() {
    const f = form, op = f.kind === 'procedure', brief = (a) => a.map((x) => [x, SHORT[x] || x]);
    const sups = [...new Set(sorted().map((c) => c.sup).filter(Boolean))].slice(0, 30), placed = f.hospital && f.rotation;
    return `<form id="case" novalidate>
    <div data-f="kind" role="radiogroup" aria-label="What are you logging?">${chips('kind', [['clerked', 'Clerkship'], ['procedure', 'Procedure']], f.kind, 'chips words')}</div>
    ${card(`${op ? `<div data-f="proc"><button type="button" class="r" id="proc"><span class="lab">Procedure</span><span class="val ${f.proc ? 'set' : ''}">${f.proc ? esc(f.proc) : 'Choose'}</span>${icon('next')}</button></div>` : ''}
      ${area('dx', 'Diagnosis', f.dx, 'maxlength="200" aria-describedby="priv"')}${op ? area('ind', 'Indication', f.ind, 'maxlength="200"') : ''}<p class="tip" id="priv">No names, phone numbers or hospital numbers.</p>`, op ? 'The procedure' : 'The case')}
    ${op ? card(scale('role', 'Role', ROLES.map((x, i) => [i + 1, SHORT[x[0]] || x[0]]), f.role, `<p class="tip" id="roletip">${roleTip(f.role)}</p>`) + choice('urgency', 'Urgency', ['Elective', 'Emergency'], f.urgency) + choice('size', 'Size', ['Major', 'Minor'], f.size), 'Your part') : ''}
    ${card(scale('age', 'Age', brief(AGES), f.age) + choice('sex', 'Sex', ['Male', 'Female'], f.sex), 'The patient')}
    ${card(`${choice('setting', 'Setting', brief(['Theatre', 'EMD', 'Ward', 'Outpatient clinic']), f.setting)}${field('date', 'Date', f.date, `type="date" max="${day()}"`)}${field('sup', 'Supervisor', f.sup, 'list="sups" maxlength="80" placeholder="Optional"')}
      <details class="place" ${placed ? '' : 'open'}><summary>${placed ? `<span>${esc(f.hospital)}, ${esc(f.rotation)}</span><b>Change</b>` : '<span>Hospital and rotation</span>'}</summary>${field('hospital', 'Hospital', f.hospital, 'maxlength="100"')}${field('rotation', 'Rotation', f.rotation, 'maxlength="80"')}</details>`, 'When and where')}
    <datalist id="sups">${sups.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
    ${card(area('notes', 'Notes (optional)', f.notes, 'maxlength="2000"'))}
    <button class="amber wide" id="saveit">${f.id ? 'Save changes' : 'Save case'}</button>
    ${f.id ? '' : '<button type="button" class="link wide" data-do="askclear">Clear form</button>'}
    <div class="count"><div id="seam" aria-hidden="true"></div><span id="togo" role="status"></span></div></form>`;
  },

  case(id) {
    const c = cases.find((x) => x.id === id);
    if (!c) return views.cases();
    const op = c.kind === 'procedure', rows = (a) => a.filter((r) => r && r[1]).map(([t, v]) => fact(t, esc(v))).join('');
    return `<button class="link back" data-go="cases">${icon('back')}Cases</button><h2 class="what">${esc(op ? c.proc : 'Clerkship')}</h2>
      ${card(rows([['Diagnosis', c.dx], ['Indication', c.ind], ['Patient', `${c.age}, ${c.sex.toLowerCase()}`]]))}
      ${card(rows([['Date', nice(c.date)], op && ['Role', `${c.role}. ${ROLES[c.role - 1][0]}`], op && ['Type', `${c.size}, ${c.urgency.toLowerCase()}`], ['Setting', c.setting], ['Supervisor', c.sup], ['Hospital', c.hospital], ['Rotation', c.rotation]]))}
      ${c.notes ? card(`<p class="in">${esc(c.notes)}</p>`, 'Notes') : ''}
      ${c.sign ? card(`${inkSvg(c.sign.ink, `role="img" aria-label="Signature of ${esc(c.sign.name)}"`)}<p class="signer"><b>${esc(c.sign.name)}</b><span class="mute">${esc(c.sign.post)}${c.sign.post ? '. ' : ''}Signed on ${signedOn(c.sign)}</span></p><button class="link" data-unsign="${esc(c.id)}">Remove signature</button>`, 'Signed off', 'signed') : ''}
      ${subCard(c)}<div class="stack">${signButtons(c)}<button class="main wide" data-edit="${esc(c.id)}">Edit</button><button class="wide" data-copy="${esc(c.id)}">Log another for this patient</button><button class="link wide danger" data-del="${esc(c.id)}">Delete</button></div>`;
  },

  progress() {
    const ops = cases.filter((c) => c.kind === 'procedure'), list = skills();
    if (!cases.length) return '<h2>Nothing to chart yet</h2><p class="mute">Your charts appear here once you have logged a case.</p><button class="main wide" data-go="log">Log a case</button>';
    const now = new Date(), month = (back) => { const k = day(new Date(now.getFullYear(), now.getMonth() - back, 1)).slice(0, 7); return cases.filter((c) => c.date.startsWith(k)).length; };
    const many = (n, one) => `<b>${n}</b> ${one}${n === 1 ? '' : 's'}`;
    let need = '';
    if (me.level === 'intern') {
      const ns = needs(cases), met = ns.filter((n) => n.done >= n.need).length;
      need = `<h2>Required cases</h2><p class="mute">${met} of ${ns.length} procedures complete. Each stitch is one case, and the dots are still to do.</p>
        ${[...new Set(ns.map((n) => n.group))].map((g, i) => { const of = ns.filter((n) => n.group === g); return `<details class="card needs" ${i ? '' : 'open'}><summary><span>${g}</span><span class="val">${of.reduce((a, n) => a + Math.min(n.done, n.need), 0)} of ${of.reduce((a, n) => a + n.need, 0)}</span></summary>${of.map(needRow).join('')}</details>`; }).join('')}
        <p class="small mute">Numbers come from Tanzania's 2018 internship regulations. Assisting counts from level 2. Everything else counts from level 3. Extra cases of one procedure do not count towards another.</p>`;
    }
    const other = list.filter((x) => !x.need), max = Math.max(1, ...ROLES.map((_, i) => ops.filter((c) => c.role === i + 1).length));
    return `<p class="sum">${many(ops.length, 'procedure')} and ${many(cases.length - ops.length, 'clerkship')}<br><b>${month(0)}</b> this month, <b>${month(1)}</b> last month</p>${need}
      ${other.length ? `<h2>${me.level === 'intern' ? 'Other procedures' : 'Your procedures'}</h2><p class="mute">Each stitch is one case, up to 20.</p>${card(other.map(skillRow).join(''))}` : ''}
      ${ops.length ? `<h2>Your role</h2>${ROLES.map((r, i) => { const n = ops.filter((c) => c.role === i + 1).length; return `<div class="bar"><span>${i + 1}. ${r[0]}</span><b>${n}</b><i><u style="width:${n / max * 100}%;background:var(--l${i + 1})"></u></i></div>`; }).join('')}` : ''}`;
  },

  reports() {
    return `<p class="mute">A PDF with your totals, your case list, the signatures you have collected, and a space for a final comment and signature.</p>
      <div class="chips sort">${[['all', 'All cases'], ['month', 'This month'], ...(me.start && me.start <= day() ? [['post', 'This post']] : [])].map(([k, t]) => `<button class="tog" data-range="${k}">${t}</button>`).join('')}</div>
      ${card(field('from', 'From', range.from, 'type="date"') + field('to', 'To', range.to, 'type="date"') + `<div class="r"><span class="lab">Cases</span><span class="val" id="many">${inRange().length}</span></div><div class="r"><span class="lab">Signed</span><span class="val" id="manysigned">${inRange().filter((c) => c.sign || verified(c)).length}</span></div>`)}
      <p class="under">Leave the dates empty to include everything.</p>
      <button class="main wide" data-do="pdf">Create PDF</button>`;
  },

  account() {
    return `${card(fact('Name', esc(me.name)) + fact('Level', esc(levelText(me))) + fact('Hospital', esc(me.hospital)) + fact('Rotation', esc(me.rotation)) + (me.start ? fact('Since', nice(me.start)) : '') + link('Edit or start a new post', '', 'data-go="post"'), 'Current post')}${hubLink()}
      ${card(fact('Last backup', lastBackup ? nice(day(new Date(lastBackup))) : 'None yet') + link('Save backup file', '', 'data-do="backup"') + '<div class="r tall"><label for="restore">Restore from a backup file</label><input type="file" id="restore" accept=".json,application/json"></div>', 'Backup')}
      <p class="under">Keep the file somewhere other than this phone, such as your email or cloud drive. Restoring adds to what is here and deletes nothing.</p>
      <h3 class="cap">Colours</h3><div role="radiogroup" aria-label="Colours">${chips('theme', [['', 'As phone'], ['light', 'Light'], ['dark', 'Dark']], theme)}</div>
      <h3 class="cap">Privacy</h3><p class="under">Your entries stay on this device. ${SRV ? 'Only a case you send for verified sign-off goes to your institution’s records, without your notes. There is no tracking.' : 'The app has no accounts, no tracking and no server that receives your cases.'} Anyone who can unlock this phone can read them. PDFs and backup files hold your cases and signatures too, so share them with care. ${PRIVATE}</p>
      <details class="card" id="danger"><summary>Delete everything on this device</summary><div class="in"><p>This removes every case and your details. It cannot be undone, so save a backup first.</p><label for="sure">Type DELETE to confirm</label><input id="sure" autocomplete="off"><p></p><button class="danger" data-do="wipe">Delete everything</button></div></details>`;
  },
};
const inRange = () => cases.filter((c) => (!range.from || c.date >= range.from) && (!range.to || c.date <= range.to));

// The date sits in the margin, as in a paper logbook.
// A row is one stitch on the thread. A procedure shows its diagnosis and your role below it. A clerkship is already titled by its diagnosis. The day is written once for all the cases that share it.
const caseRow = (c, before, month = true) => { const same = before && before.date === c.date; return `<button class="case" data-open="${esc(c.id)}"><span class="when ${same ? 'sr' : ''}"><b>${+c.date.slice(8)}</b><span class="${month ? '' : 'sr'}"> ${MON[c.date.slice(5, 7) - 1]}</span></span><span class="entry">${caseMark(c)}<b>${esc(c.kind === 'procedure' ? c.proc : c.dx)}</b><span class="mute">${c.kind === 'procedure' ? `${esc(c.dx)} · ${ROLES[c.role - 1][0]}` : 'Clerkship'}</span></span></button>`; };
const caseRows = (list, month) => `<div class="thread">${list.map((c, i) => caseRow(c, list[i - 1], month)).join('')}</div>`;
const exampleNote = () => (cases.some((c) => c.example) ? '<div class="note"><p>This logbook contains example cases.</p><button data-do="noexamples">Remove example cases</button></div>' : '');
const backupNote = () => (backupDue() ? `<div class="note"><p><b>Save a backup.</b> ${lastBackup ? `Your last one was on ${nice(day(new Date(lastBackup)))}.` : 'You have not saved one yet.'} Your entries exist only on this device.</p><button data-do="backup">Save backup file</button></div>` : '');

// Which specialty a case belongs to: from its procedure list, or else from the rotation it was logged under.
function specialty(c) {
  if (c.list === 'ortho' || c.group === 'Orthopaedics and trauma') return 'ortho';
  if (c.list === 'neuro' || c.group === 'Neurosurgery') return 'neuro';
  if (c.list) return '';
  return /neuro/i.test(c.rotation) ? 'neuro' : /ortho|trauma/i.test(c.rotation) ? 'ortho' : '';
}
// The procedures this person logs most, newest first where counts are equal.
function favourites(n) {
  const m = new Map();
  sorted().forEach((c) => { if (c.kind !== 'procedure') return; const k = `${c.list}|${c.group}|${c.proc}`; if (!m.has(k)) m.set(k, { c, n: 0 }); m.get(k).n++; });
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, n).map((x) => x.c);
}
const skillKey = (c) => (c.kind === 'procedure' ? `${c.list}|${c.group}|${c.proc}` : '');
// A line of sutures: a cross for each case done, a dot for each still needed, in fives so they are easy to count.
const cross = (x, y, cls = '', r = 4) => `<path class="${cls}" d="M${x - r} ${y - r}l${2 * r} ${2 * r}m0-${2 * r}l-${2 * r} ${2 * r}"/>`;
const seam = (done, of) => stitches([...Array(Math.max(done, of))].map((_, i) => i < done), of && done >= of);
function stitches(sewn, full) {
  const n = sewn.length, at = (i) => 8 + i * 15 + Math.floor(i / 5) * 6, w = at(n - 1) + 8;
  return `<svg class="seam ${full ? 'full' : ''}" viewBox="0 0 ${w} 16" width="${w}" height="16" aria-hidden="true"><path class="cut" d="M0 8h${w}"/>${sewn.map((yes, i) => (yes ? cross(at(i), 8, '', 5) : `<circle cx="${at(i)}" cy="8" r="1.8"/>`)).join('')}</svg>`;
}

// One entry per procedure logged, most logged first.
function skills() {
  const m = new Map(), ns = me.level === 'intern' ? needs(cases) : [];
  sorted().forEach((c) => {
    if (c.kind !== 'procedure') return;
    const k = skillKey(c);
    if (!m.has(k)) m.set(k, { k, c, n: 0, best: 0, notes: 0, need: c.list === 'intern' && ns.find((n) => n.name === c.proc) });
    const x = m.get(k); x.n++; x.best = Math.max(x.best, c.role); if (c.notes) x.notes++;
  });
  return [...m.values()].sort((a, b) => b.n - a.n);
}
const needRow = (n) => {
  const known = cases.some((c) => c.list === 'intern' && c.proc === n.name), body = `<span class="line"><b>${n.name}</b><span>${n.done} of ${n.need}</span></span>${seam(Math.min(n.done, n.need), n.need)}`;
  return known ? `<button class="skill" data-skill="${esc(`intern|${n.group}|${n.name}`)}">${body}</button>` : `<div class="skill">${body}</div>`;
};
const skillRow = (x) => `<button class="skill" data-skill="${esc(x.k)}"><span class="line"><b>${esc(x.c.proc)}</b><span>${x.n}</span></span>${seam(Math.min(x.n, 20), 0)}<span class="mute">Highest role: ${ROLES[x.best - 1][0].toLowerCase()}. Last on ${nice(x.c.date)}${x.notes ? `. ${x.notes} with notes` : ''}</span></button>`;
// On Home: interns see what is closest to complete. Residents have no required numbers, so they see what they do most.
function nearly() {
  const intern = me.level === 'intern', left = (n) => (n.done >= n.need ? 2 : n.done ? 0 : 1);
  const rows = intern ? needs(cases).filter((n) => n.done < n.need).sort((a, b) => left(a) - left(b) || (a.need - a.done) - (b.need - b.done)).slice(0, 4).map(needRow) : skills().slice(0, 4).map(skillRow);
  return rows.length ? `<div class="head"><h2>${intern ? 'Closest to complete' : 'Most logged'}</h2><button class="link" data-go="progress">See all</button></div>${card(rows.join(''))}` : '';
}

// The past twelve months, embroidered: one cross-stitch for each case, or for every few cases in a busy year.
function yearCloth() {
  const now = new Date(), ROWS = 7, week = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7));
  const months = [...Array(12)].map((_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1), mine = cases.filter((c) => c.date.startsWith(day(d).slice(0, 7))), ops = mine.filter((c) => c.kind === 'procedure').length;
    return { m: d.getMonth(), y: d.getFullYear(), n: mine.length, ops };
  });
  const each = Math.max(1, Math.ceil(Math.max(...months.map((x) => x.n)) / (ROWS * 2))), total = months.reduce((a, x) => a + x.n, 0), thisWeek = cases.filter((c) => c.date >= week).length;
  const say = (x) => `${FULL[x.m]} ${x.y}: ${x.ops} ${x.ops === 1 ? 'procedure' : 'procedures'}, ${x.n - x.ops} ${x.n - x.ops === 1 ? 'clerkship' : 'clerkships'}`;
  const bars = months.map((x, i) => {
    const all = Math.ceil(x.n / each), ops = Math.min(all, x.ops === x.n ? all : Math.round(x.ops / each));
    return `<button data-month="${say(x)}" aria-label="${say(x)}" aria-pressed="${i === 11}"><svg viewBox="0 0 26 ${ROWS * 12}" aria-hidden="true">${[...Array(ROWS * 2)].map((_, k) => {
      const cx = 7 + (k % 2) * 12, cy = (ROWS - Math.floor(k / 2)) * 12 - 6;
      return k < all ? cross(cx, cy, k < ops ? 'op' : 'cl') : `<circle cx="${cx}" cy="${cy}" r="1"/>`;
    }).join('')}</svg>${MON[x.m]}</button>`;
  }).join('');
  return `<p class="sum"><b>${thisWeek}</b> this week, <b>${total}</b> in twelve months</p><div class="year">${bars}</div>
    <div class="legend"><span><svg viewBox="0 0 12 12" aria-hidden="true">${cross(6, 6, 'op')}</svg>Procedure</span><span><svg viewBox="0 0 12 12" aria-hidden="true">${cross(6, 6, 'cl')}</svg>Clerkship</span><span>One stitch is ${each === 1 ? 'one case' : `about ${each} cases`}</span></div>
    <p id="wk" role="status">${say(months[11])}</p>`;
}
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const DEPTS = { neuro: ['neurosurgery', 'neurosurgical'], ortho: ['orthopaedics', 'orthopedics', 'orthopaedic surgery'] };
function caseList() {
  // A department's name finds all of its cases, and not everything logged at a hospital with that word in its name.
  const q = search.trim().toLowerCase(), dept = q.length < 4 ? '' : Object.keys(DEPTS).find((k) => DEPTS[k].some((n) => n.startsWith(q))) || '';
  const hit = sorted().filter((c) => (!filter.kind || c.kind === filter.kind) && (!filter.proc || skillKey(c) === filter.proc)
    && (!q || (dept ? specialty(c) === dept : c.hospital.toLowerCase().includes(q)) || [c.proc, c.dx, c.sup, c.group, c.rotation, c.notes, c.setting, c.setting === 'EMD' ? 'casualty' : '', nice(c.date), c.kind === 'clerked' ? 'clerkship' : 'procedure'].join(' ').toLowerCase().includes(q)));
  if (!hit.length) return '<p class="mute">No cases match.</p>';
  const groups = new Map();
  hit.forEach((c) => {
    const name = groupBy === 'month' ? `${FULL[c.date.slice(5, 7) - 1]} ${c.date.slice(0, 4)}` : (c.rotation || 'No rotation').trim(), k = name.toLowerCase();
    if (!groups.has(k)) groups.set(k, { name, list: [] });
    groups.get(k).list.push(c);
  });
  let left = shown;
  return [...groups.values()].map((g) => {
    if (left <= 0) return '';
    const some = g.list.slice(0, left); left -= some.length;
    return `<div class="gh"><h2 class="cap">${esc(g.name)}</h2><span>${g.list.length}<span class="sr"> ${g.list.length === 1 ? 'case' : 'cases'}</span></span></div>${caseRows(some, groupBy !== 'month')}`;
  }).join('') + (hit.length > shown ? '<button class="wide" data-do="more">Show more</button>' : '');
}
const backupDue = () => { const real = cases.filter((c) => !c.example); return real.length >= 5 && real.some((c) => c.made > (lastBackup || 0)) && Date.now() - (lastBackup || 0) > 7 * 864e5; };

let openCase = null;
function show(focus = true) {
  const at = location.hash.slice(1).replace('export', 'reports').replace('more', 'account');
  if (SRV && at.startsWith('scan-')) { history.replaceState(null, '', '#inbox'); return claim(at); }
  const open = SRV && (['hub', 'inbox', 'people', 'verify'].includes(at) || (me && at === 'send')) ? at : '';
  if (at !== 'inbox') review = null; if (at !== 'people') openPerson = null; if (at !== 'hub') hub.info = null; if (at !== 'verify') receipt = null;
  const v = open || (!me ? (places.length && at !== 'start' ? 'hub' : 'welcome') : ['cases', 'log', 'progress', 'reports', 'account', 'post', 'sign'].includes(at) ? at : 'home');
  if (v !== 'cases') openCase = null;
  if (v === 'log' && !form) form = blank();
  if (v !== 'sign') signing = null; else if (!signing) signing = { step: 1, ids: new Set() };
  $('nav').hidden = !me;
  document.querySelectorAll('#nav a').forEach((a) => (a.hash === '#' + (v === 'sign' || v === 'send' ? 'cases' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.body.className = v === 'welcome' ? 'setup' : !me ? `solo ${v}` : v === 'log' ? 'logging' : v;
  $('title').textContent = { home: 'Home', cases: 'Cases', progress: 'Progress', reports: 'Reports', account: 'Account', post: 'Your post', sign: 'Sign-off', hub: 'Institution', inbox: 'Sign off', people: 'People', send: 'Sign-off', verify: 'Check a sign-off', log: form && `${form.id ? 'Edit' : 'New'} ${form.kind === 'procedure' ? 'procedure' : 'clerkship'}` }[v] || '';
  const place = me && (me.hospital.match(/\(([^()]+)\)$/)?.[1] || me.hospital);
  $('who').innerHTML = !me ? '' : v === 'log' ? `<button class="patch" ${form.id ? 'data-do="clearform">Cancel' : 'data-go="home">Close'}</button>`
    : `<button class="patch" data-go="account" aria-label="Your account: ${esc(me.hospital)}, ${esc(levelText(me))}"><b>${esc(place)}</b><span>${me.level === 'intern' ? 'Intern' : LISTS[me.level].label + (me.year ? `, year ${me.year}` : '')}</span></button>`;
  $('main').innerHTML = openCase ? views.case(openCase) : (views[v] || iViews[v])();
  countLeft(); grow(); tickCount();
  if (focus) { loadFor(v); scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
}
function go(v) { if (location.hash === '#' + v) show(); else location.hash = v; }

/* ---------- the case form ---------- */
function blank() {
  const last = [...cases].sort((a, b) => b.made - a.made)[0] || {};
  return { id: '', kind: 'procedure', proc: '', group: '', list: '', size: '', role: '', dx: '', ind: '', age: '', sex: '', urgency: '', setting: '', date: day(), dateSet: false, sup: '', hospital: me.hospital || last.hospital || '', rotation: me.rotation || last.rotation || '', notes: '' };
}
let draftTimer;
function useProc(c) {
  // The setting is carried over from last time. The role is always chosen afresh.
  Object.assign(form, { proc: c.proc, group: c.group, list: c.list, size: c.size, setting: form.setting || c.setting });
  keepDraft();
  const y = scrollY; show(false); scrollTo(0, y);
}
// Text boxes grow with what is typed.
function grow() { document.querySelectorAll('#case textarea').forEach((t) => { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = `${t.scrollHeight}px`; }); }
function keepDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(() => Store.set('draft', form).catch(() => {}), 250); }
function dropDraft() { clearTimeout(draftTimer); form = null; return Store.set('draft', null).catch(() => {}); }

function mark(root, errors) {
  root.querySelectorAll('.err').forEach((e) => e.remove());
  let first;
  Object.entries(errors).forEach(([k, msg]) => {
    const box = root.querySelector(`[data-f="${k}"]`);
    if (!box) return;
    box.append(Object.assign(document.createElement('p'), { className: 'err', textContent: msg }));
    first = first || box;
    const d = box.closest('details'); if (d) d.open = true;
  });
  if (first) { first.scrollIntoView({ block: 'center' }); first.querySelector('input,button,textarea')?.focus({ preventScroll: true }); }
  return !first;
}

// What still has to be filled in or fixed, by field.
function problems(f) {
  const e = {}, op = f.kind === 'procedure', has = (k) => String(f[k] || '').trim();
  if (op && !f.proc) e.proc = 'Choose a procedure.';
  if (op && !f.role) e.role = 'Choose your role.';
  if (!has('dx')) e.dx = 'Enter the diagnosis.';
  if (op && !has('ind')) e.ind = 'Enter the indication.';
  if (!f.age) e.age = 'Choose an age group.';
  if (!f.sex) e.sex = 'Choose the patient’s sex.';
  if (op && !f.urgency) e.urgency = 'Choose elective or emergency.';
  if (op && !f.size) e.size = 'Choose major or minor.';
  if (!f.setting) e.setting = 'Choose the setting.';
  if (!/^\d{4}-\d\d-\d\d$/.test(f.date)) e.date = 'Enter the date.'; else if (f.date > day()) e.date = 'The date cannot be in the future.';
  if (!has('hospital')) e.hospital = 'Enter the hospital.';
  if (!has('rotation')) e.rotation = 'Enter your rotation or firm.';
  ['dx', 'ind', 'notes'].forEach((k) => { if ((op || k !== 'ind') && looksPrivate(f[k])) e[k] = 'This looks like a phone or hospital number. Please remove it.'; });
  return e;
}
function countLeft() {
  if (!$('togo')) return;
  // One stitch for each field, in the order they appear, so a gap in the line points to the field that is missing.
  // The date, place and notes start out fine, so they only take a spot when they need fixing.
  const left = problems(form), n = Object.keys(left).length;
  const order = (form.kind === 'procedure' ? ['proc', 'dx', 'ind', 'role', 'urgency', 'size', 'age', 'sex', 'setting'] : ['dx', 'age', 'sex', 'setting']).concat(['date', 'hospital', 'rotation', 'notes'].filter((k) => left[k]));
  $('togo').textContent = n ? `${n} ${n === 1 ? 'field' : 'fields'} to go` : 'Ready to save';
  $('seam').innerHTML = stitches(order.map((k) => !left[k]));
}

async function saveCase(sure) {
  const f = form;
  ['dx', 'ind', 'sup', 'hospital', 'rotation', 'notes'].forEach((k) => { f[k] = String(f[k] || '').trim(); });
  ['dx', 'ind'].forEach((k) => { f[k] = f[k].replace(/\s*\n\s*/g, ' '); });
  if (!f.id && !f.dateSet) f.date = day();
  if (!mark($('case'), problems(f))) return;
  const old = cases.find((c) => c.id === f.id);
  const c = clean({ ...f, id: f.id || uid(), made: old ? old.made : Date.now(), sign: null, sub: null });
  // A signature covers the case as it was signed. If that changes, the signature goes.
  if (old && sameCase(old, c)) { if (old.sign) c.sign = old.sign; if (old.sub) c.sub = old.sub; }
  else if (old) {
    if (old.sub?.state === 'returned') c.sub = old.sub;
    if (sure !== true && (old.sign || verified(old) || old.sub?.state === 'waiting')) {
      $('unsignText').textContent = old.sub?.state === 'waiting' ? `${old.sub.by} has this case and has not signed it yet. If you save these changes, it is taken back and you will need to send it again.` : 'A supervisor signed this case as it was. If you save these changes, it will need to be signed again.';
      return $('unsign').showModal();
    }
    withdraw(old);
  }
  try { await Store.put(c); } catch (x) { return failed(x); }
  cases = cases.filter((x) => x.id !== c.id).concat(c);
  await dropDraft();
  if (!old && navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  search = '';
  go(old ? 'cases' : 'home');
  toast((old?.sign && !c.sign) || (verified(old || {}) && !c.sub) ? 'Changes saved. This case needs signing again.' : old ? 'Changes saved' : 'Case saved');
}

// A person's details and current post. Older saved details have no year or start date, and that is fine.
function tidyPost(p) {
  const s = (v, n) => String(v || '').trim().slice(0, n), date = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : ''), level = LEVELS[p.level] ? p.level : 'intern';
  return { level, year: level !== 'intern' && /^[1-5]$/.test(p.year) ? String(p.year) : '', name: s(p.name, 80), hospital: s(p.hospital, 100), rotation: s(p.rotation, 80), start: date(p.start) };
}

// Keeps only known fields and valid values. Used on save and on restore.
function clean(c) {
  c = renamed(c);
  const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), one = (v, a) => (a.includes(v) ? v : a[0]);
  const op = c.kind !== 'clerked';
  if (!c || typeof c.id !== 'string' || !/^[\w-]{1,64}$/.test(c.id) || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(c.date)) throw new Error('Not a logbook case');
  const out = { id: c.id, made: +c.made || Date.now(), kind: op ? 'procedure' : 'clerked', date: c.date, dx: s(c.dx, 200), age: one(c.age, AGES), sex: one(c.sex, ['Male', 'Female']), setting: one(c.setting, SETTINGS), hospital: s(c.hospital, 100), rotation: s(c.rotation, 80), sup: s(c.sup, 80), notes: s(c.notes, 2000) };
  if (op) Object.assign(out, { proc: s(c.proc, 120), group: s(c.group, 60) || 'Other', list: LISTS[c.list] ? c.list : '', size: one(c.size, ['Major', 'Minor']), role: Math.min(5, Math.max(1, Math.round(+c.role) || 1)), ind: s(c.ind, 200), urgency: one(c.urgency, ['Elective', 'Emergency']) });
  if (c.example) out.example = true;
  const sign = cleanSign(c.sign); if (sign) out.sign = sign;
  const sent = cleanSub(c.sub); if (sent) out.sub = sent;
  return out;
}

/* ---------- procedure picker ---------- */
let pickList;
function openPicker() {
  pickList = form.list || me.level;
  const d = $('picker');
  d.innerHTML = `<div class="ph"><div class="top"><h2 id="pickTitle">Choose a procedure</h2><button class="patch" data-do="closepick">Close</button></div>
    ${chips('plist', Object.entries(LISTS).map(([k, l]) => [k, l.label]), pickList, 'chips tabs2')}
    <input id="psearch" type="search" aria-label="Search procedures" placeholder="Search, or type your own" autocomplete="off" maxlength="120"></div><div class="pb" id="popts"></div>`;
  drawPicker();
  d.showModal();
}
function drawPicker() {
  const typed = $('psearch').value.trim(), q = typed.toLowerCase();
  const own = [...new Set(cases.filter((c) => c.group === 'Other').map((c) => c.proc))];
  const gs = LISTS[pickList].groups.map((g, gi) => [g.name, g.items.map((p, i) => [p.name, `${gi}.${i}`])]).concat([['Your own', own.map((n) => [n, 'own'])]])
    .map(([n, items]) => [n, items.filter((p) => !q || (p[0] + ' ' + n).toLowerCase().includes(q))]).filter((g) => g[1].length);
  const favs = q ? [] : favourites(4), row = (attr, name) => `<button class="r" ${attr}><span class="lab">${esc(name)}</span></button>`;
  $('popts').innerHTML = (favs.length ? card(favs.map((c, i) => row(`data-fav="${i}"`, c.proc)).join(''), 'Your most used') : '') + gs.map(([n, items]) => card(items.map((p) => `<button class="r" data-pick="${p[1]}" data-name="${esc(p[0])}"><span class="lab">${esc(p[0])}</span>${form.proc === p[0] ? icon('tick') : ''}</button>`).join(''), n)).join('')
    + (typed ? card(`<button class="r" data-pick="own" data-name="${esc(typed)}"><span class="lab">Add “${esc(typed)}” as your own</span></button>`, 'Not in the list?') : '');
}
function pick(b) {
  form.proc = b.dataset.name;
  if (b.dataset.pick === 'own') {
    const before = cases.find((c) => c.group === 'Other' && c.proc === form.proc);
    Object.assign(form, { group: 'Other', list: '', size: before ? before.size : '' });
  } else {
    const [g, i] = b.dataset.pick.split('.'), grp = LISTS[pickList].groups[g];
    Object.assign(form, { group: grp.name, list: pickList, size: grp.items[i].size });
  }
  $('picker').close();
  keepDraft();
  const y = scrollY; show(false); scrollTo(0, y); $('proc').focus({ preventScroll: true });
}

/* ---------- files ---------- */
async function deliver(blob, filename) {
  if (inClaude) {
    const d = await window.claude.use('downloads');
    if (!d) { toast('Saving files is not available in this preview.'); return false; }
    await d.save({ filename, data: blob });
    return true;
  }
  const file = new File([blob], filename, { type: blob.type });
  if (phone && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

const resetPdf = () => { const b = document.querySelector('[data-do=pdf]'); b.blob = null; b.textContent = 'Create PDF'; $('many').textContent = inRange().length; $('manysigned').textContent = inRange().filter((c) => c.sign || verified(c)).length; };

const actions = {
  async pdf(b) {
    range = { from: $('from').value, to: $('to').value };
    if (range.from && range.to && range.from > range.to) return toast('The From date is after the To date.');
    const list = inRange();
    if (!list.length) return toast('There are no cases in that period.');
    if (b.blob) { try { if (await deliver(b.blob, b.file)) toast('PDF ready'); } catch (e) { console.error(e); toast('The PDF was not saved.'); } return; }
    b.disabled = true; b.textContent = 'Creating PDF…';
    try {
      const blob = await makePdf(list, me, range.from, range.to);
      // Phones only open the share sheet straight after a tap, so saving is a second tap.
      b.blob = blob; b.file = `logbook-${day()}.pdf`; b.textContent = 'Save or share PDF';
      toast('Your PDF is ready to save or share.');
    } catch (e) { console.error(e); b.textContent = 'Create PDF'; toast('The PDF could not be created. Please try again.'); }
    b.disabled = false;
  },
  async backup() {
    const data = { app: 'surgical-logbook', version: 1, saved: new Date().toISOString(), profile: me, posts, cases };
    try {
      if (!(await deliver(new Blob([JSON.stringify(data)], { type: 'application/json' }), `logbook-backup-${day()}.json`))) return;
      lastBackup = Date.now(); await Store.set('backup', lastBackup); show(false); toast('Backup file created');
    } catch (e) { console.error(e); toast('The backup was not saved.'); }
  },
  more() { shown += 50; $('list').innerHTML = caseList(); },
  async clearform() { const was = form; await dropDraft(); if (was.id) return go('cases'); show(); toast('Form cleared', 'Undo', () => { form = was; keepDraft(); go('log'); }); },
  askclear() { $('confirm').showModal(); },
  keep() { $('confirm').close(); },
  async clear() { $('confirm').close(); await actions.clearform(); },
  sign() { startSign(); },
  signnext() { signing.step = 2; guessSigner(); show(); },
  signback() { if (signing.single) { openCase = [...signing.ids][0]; go('cases'); } else { signing.step = 1; show(); } },
  inkclear() { signing.ink = ''; drawInk(); },
  keepsign() { $('unsign').close(); },
  async unsignsave() { $('unsign').close(); await saveCase(true); },
  noproc() { filter.proc = ''; show(false); },
  closepick() { $('picker').close(); },
  async wipe() {
    if ($('sure').value.trim() !== 'DELETE') return toast('Type DELETE in the box first.');
    try { clearTimeout(draftTimer); await Store.wipe(); cases = []; posts = []; session = null; places = []; inbox = staff = null; me = form = lastBackup = null; theme = ''; groupBy = 'month'; try { localStorage.removeItem('logbook-theme'); } catch (x) { /* nothing stored */ } applyTheme(); go('home'); show(); toast('Everything was deleted'); } catch (e) { failed(e); }
  },
  async examples() { const x = examples(); try { await Store.put(x); cases = cases.concat(x); show(); } catch (e) { failed(e); } },
  async noexamples() { const x = cases.filter((c) => c.example); try { await Store.del(x.map((c) => c.id)); cases = cases.filter((c) => !c.example); show(); } catch (e) { failed(e); } },
};

async function restore(file) {
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'surgical-logbook' || !Array.isArray(d.cases)) throw new Error('Not a backup');
    const add = d.cases.map(clean), have = new Set(cases.map((c) => c.id)), fresh = add.filter((c) => !have.has(c.id));
    await Store.put(fresh);
    cases = cases.concat(fresh);
    if (!me && d.profile && LEVELS[d.profile.level]) {
      me = tidyPost(d.profile);
      if (Array.isArray(d.posts) && !posts.length) { posts = d.posts.slice(0, 50).map((p) => ({ ...tidyPost(p), end: tidyPost({ start: p.end }).start })); await Store.set('posts', posts); }
      await Store.set('me', me);
    }
    go('cases'); show();
    toast(`${fresh.length} ${fresh.length === 1 ? 'case' : 'cases'} restored`);
  } catch (e) { console.error(e); toast('That is not a logbook backup file. Nothing was changed.'); }
}

// Made-up cases for the preview only.
function examples() {
  const pickOne = (a, i) => a[i % a.length], out = [], dx = { intern: 'Open tibial fracture', ortho: 'Femoral shaft fracture', neuro: 'Traumatic brain injury' };
  const items = LISTS[me.level].groups.flatMap((g) => g.items.map((p) => ({ ...p, group: g.name })));
  for (let i = 0; i < 64; i++) {
    const p = items[(i * 5) % Math.min(items.length, 13)], d = new Date();
    d.setDate(d.getDate() - Math.round(i * 4.7));
    out.push(clean({ id: uid(), made: d.getTime(), kind: i % 8 === 5 ? 'clerked' : 'procedure', date: day(d), dx: `Example: ${dx[me.level].toLowerCase()}`, ind: 'Example indication', age: pickOne(AGES, i * 5 + 3), sex: pickOne(['Male', 'Male', 'Female'], i), setting: pickOne(['Theatre', 'EMD', 'Theatre', 'Ward'], i), hospital: me.hospital, rotation: me.rotation, sup: pickOne(['Dr Example A', 'Dr Example B', ''], i), notes: '', proc: p.name, group: p.group, list: me.level, size: p.size, role: Math.min(5, Math.max(1, 5 - Math.floor(i / 14) - (i % 3 === 0 ? 1 : 0))), urgency: pickOne(['Emergency', 'Elective'], i), example: true }));
  }
  return out;
}

/* ---------- events ---------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'proc') openPicker();
  else if (d.pick) pick(b);
  else if (d.go) { openCase = null; go(d.go); }
  else if (d.open) { openCase = d.open; go('cases'); }
  else if (d.fav) { $('picker').close(); useProc(favourites(4)[d.fav]); $('proc').focus({ preventScroll: true }); }
  else if (d.filter) { filter[d.filter] = filter[d.filter] === d.v ? '' : d.v; shown = 50; document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', filter[x.dataset.filter] === x.dataset.v)); $('list').innerHTML = caseList(); }
  else if (d.skill) { filter = { kind: '', proc: d.skill }; search = ''; openCase = null; go('cases'); }
  else if (d.month) { $('wk').textContent = d.month; document.querySelectorAll('[data-month]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }
  else if (d.range) { range = { from: d.range === 'month' ? day().slice(0, 8) + '01' : d.range === 'post' ? me.start : '', to: d.range === 'all' ? '' : day() }; $('from').value = range.from; $('to').value = range.to; resetPdf(); }
  else if (d.unpost) { const was = posts; posts = posts.filter((_, i) => i !== +d.unpost); try { await Store.set('posts', posts); show(false); toast('Post removed. Its cases are still here.', 'Undo', async () => { posts = was; await Store.set('posts', posts); show(false); }); } catch (x) { posts = was; failed(x); } }
  else if (d.by) { groupBy = d.by; Store.set('groupBy', groupBy).catch(() => {}); show(false); document.querySelector('[data-by]').focus({ preventScroll: true }); }
  else if (d.sign) startSign([d.sign]);
  else if (d.unsign) removeSign(d.unsign);
  else if (d.leave) { signing.name = $('sname').value; signing.post = $('spost').value; signing.ids.delete(d.leave); signing.ink = ''; const y = scrollY; show(false); scrollTo(0, y); }
  else if (d.tickall) { const t = [...document.querySelectorAll(`[data-g="${d.tickall}"]`)], on = !t.every((x) => x.checked); t.forEach((x) => { x.checked = on; signing.ids[on ? 'add' : 'delete'](x.dataset.tick); }); tickCount(); }
  else if (d.edit) { form = { ...blank(), ...cases.find((c) => c.id === d.edit), dateSet: true }; keepDraft(); go('log'); }
  else if (d.copy) { const c = cases.find((x) => x.id === d.copy); form = { ...blank(), ...c, id: '', made: 0, example: false, sign: null, sub: null, kind: 'procedure', proc: '', group: '', list: '', size: '', role: '', ind: '', notes: '', urgency: c.urgency || '', dateSet: true }; keepDraft(); go('log'); }
  else if (d.del) {
    const c = cases.find((x) => x.id === d.del);
    try { await Store.del(c.id); } catch (x) { return failed(x); }
    if (pending(c)) { withdraw(c); delete c.sub; }
    cases = cases.filter((x) => x !== c); openCase = null; show();
    toast('Case deleted', 'Undo', async () => { try { await Store.put(c); cases.push(c); show(); } catch (x) { failed(x); } });
  } else if (d.do) (actions[d.do] || iActions[d.do])(b);
});
// Opening a folded part of the form lets its text box take its full height.
document.addEventListener('toggle', (e) => { if (e.target.open && e.target.closest('#case')) grow(); }, true);
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.id === 'case') return saveCase();
  if (e.target.id === 'signform') return saveSign();
  if (iForms[e.target.id]) return busy(e.target, () => iForms[e.target.id](e.target, e.submitter?.value === 'yes'));
  const v = Object.fromEntries(new FormData(e.target)), er = {};
  if (!v.level) er.level = 'Choose one.';
  ['name', 'hospital', 'rotation'].forEach((k) => { v[k] = (v[k] || '').trim(); if (!v[k]) er[k] = 'Please fill this in.'; });
  const fresh = !!me && e.submitter?.value === 'new', next = tidyPost(v);
  if (fresh && next.hospital === me.hospital && next.rotation === me.rotation && next.level === me.level && next.year === (me.year || '')) er.rotation = 'Change the level, year, hospital or rotation first.';
  if (!mark(e.target, er)) return;
  const first = !me, past = fresh ? [{ ...tidyPost(me), end: next.start || day() }, ...posts] : posts;
  try { if (fresh) await Store.set('posts', past); await Store.set('me', next); } catch (x) { return failed(x); }
  me = next; posts = past;
  if (form && !form.id) Object.assign(form, { hospital: me.hospital, rotation: me.rotation });
  if (first) { go('home'); show(); } else { show(); toast(fresh ? 'New post started' : 'Changes saved'); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.name === 'theme') { theme = t.value; applyTheme(); Store.set('theme', theme).catch(failed); try { localStorage.setItem('logbook-theme', theme); } catch (x) { /* the saved copy above is enough */ } return; }
  if (t.dataset.tick) { signing.ids[t.checked ? 'add' : 'delete'](t.dataset.tick); return tickCount(); }
  if (t.id === 'search') { search = t.value; shown = 50; $('list').innerHTML = caseList(); return; }
  if (t.id === 'psearch') return drawPicker();
  if (t.name === 'plist') { pickList = t.value; return drawPicker(); }
  if (t.id === 'from' || t.id === 'to') { range[t.id] = t.value; resetPdf(); return; }
  if (t.id === 'restore') { if (t.files[0]) restore(t.files[0]); return; }
  if (t.name === 'level') { document.querySelector('[data-f=year]').hidden = t.value === 'intern'; }
  if (!t.closest('#case')) { t.closest('[data-f]')?.querySelector('.err')?.remove(); return; }
  form[t.name] = t.name === 'role' ? +t.value : t.value;
  if (t.name === 'date') form.dateSet = true;
  t.closest('[data-f]')?.querySelector('.err')?.remove();
  if (t.name === 'role') $('roletip').textContent = roleTip(t.value);
  if (t.tagName === 'TEXTAREA') grow();
  keepDraft(); countLeft();
  if (t.name === 'kind') { show(false); document.querySelector('[name=kind]:checked').focus(); }
});
$('nav').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { openCase = null; filter.proc = ''; if (a.hash === location.hash) show(); } });
addEventListener('hashchange', () => { show(); });

(async () => {
  try {
    await Store.open();
    [cases, me, lastBackup, form, theme, groupBy, posts, session, places] = await Promise.all([Store.cases(), Store.get('me'), Store.get('backup'), Store.get('draft'), Store.get('theme'), Store.get('groupBy'), Store.get('posts'), Store.get('session'), Store.get('places')]);
    session = (SRV && session) || null; places = (session && places) || [];
    posts = posts || [];
    cases = cases.map(renamed); form = renamed(form);
    theme = theme || ''; groupBy = groupBy || 'month'; applyTheme();
    me = me || null; form = form || null;
    if (form && !form.id && !form.dateSet) form.date = day();
    show(false); loadFor((location.hash.slice(1) || 'home'));
  } catch (e) {
    console.error(e);
    $('main').innerHTML = '<h2>This browser cannot keep a logbook</h2><p>The app needs to store entries on your device, and this browser is blocking that. Turn off private browsing, or open the app in another browser.</p>';
  }
  if (!inClaude && navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => toast('A new version is ready', 'Update', () => location.reload()), { once: true });
  if (!inClaude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
