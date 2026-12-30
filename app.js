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
  // A procedure that two rotations both ask for, such as a lumbar puncture, counts for the rotation it was logged under.
  const out = [], names = LISTS.intern.groups.flatMap((g) => g.items.map((p) => p.name)), shared = new Set(names.filter((n, i) => names.indexOf(n) !== i));
  LISTS.intern.groups.forEach((g) => g.items.forEach((p) => {
    if (!p.need) return;
    const from = p.from || g.from;
    out.push({ group: g.name, name: p.name, need: p.need, from, done: list.filter((c) => c.list === 'intern' && c.proc === p.name && c.role >= from && (c.group === g.name || !shared.has(p.name))).length });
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
const byName = (k) => (k === 'rotation' ? 'firm' : k); // saved as "rotation", shown as "firm"
const KINDS = [['', 'All'], ['clerked', 'Clerkship'], ['procedure', 'Procedure']];
const PRIVATE = 'Do not enter names, phone numbers or hospital numbers.';
const looksPrivate = (s) => /\d{5,}/.test(String(s).replace(/[\s/-]/g, ''));

const cadre = (p) => (p.field ? `${p.field} ${LEVELS[p.level].toLowerCase()}` : LEVELS[p.level]);
const levelText = (p) => cadre(p) + (p.year ? `, year ${p.year}` : '');
const hide = (html, off) => (off ? html.replace('<div', '<div hidden') : html);
function postFields(p) {
  return card(chooser('level', 'Cadre', p.level, LEVELS[p.level])
      + hide(choice('year', 'Year of residency', ['1', '2', '3', '4', '5', '6'], p.year), p.level !== 'resident')
      + hide(chooser('field', 'Specialty', p.field), !FIELDED.includes(p.level)))
    + card(chooser('hospital', 'Hospital', p.hospital) + chooser('rotation', 'Firm', p.rotation) + field('start', 'Start date', p.start, 'type="date"'));
}
// A row that opens a list to pick from. The answer is kept in a hidden box so the form reads it like any other.
const chooser = (name, title, value, shownAs = value) => `<div data-f="${name}"><input type="hidden" id="${name}" name="${name}" value="${esc(value)}"><button type="button" class="r" data-place="${name}"><span class="lab">${title}</span><span class="val">${esc(shownAs) || 'Choose'}</span>${icon('next')}</button></div>`;

/* ---------- views ---------- */
const views = {
  home() {
    const half = form && !form.id && (form.proc || form.dx);
    return `<section class="cloth">${calendarCloth()}</section>${exampleNote()}${homeNote()}
      ${half ? '<div class="note draft"><p><b>You have an unfinished case.</b></p><button data-go="log">Finish it</button></div>' : ''}
      ${backupNote()}
      ${cases.length ? `${homeExam()}${homeGoals()}`
        : `<h2>Your goals will show here</h2><p class="mute">The first case takes about a minute. After that, the app remembers your hospital, supervisors and most-used procedures.</p><button class="main wide" data-go="log">Log a case</button>${inClaude ? '<p></p><button data-do="examples">Fill with example cases</button>' : ''}`}`;
  },

  post() {
    return `<form id="setup" novalidate>
      ${card(field('name', 'Name on the PDF', me.name, 'maxlength="80"'))}${postFields(me)}
      <button class="main wide" value="save">Save changes</button>
      <h2>Moving on?</h2><p class="mute">For a new firm or hospital, change the details above, then start a new post. Cases you have logged keep the hospital and firm they were logged with.</p><button class="wide" value="new">Start as a new post</button></form>
      ${posts.length ? card(posts.map((p, i) => `<div class="r past"><span><b>${esc(p.rotation)}, ${esc(p.hospital)}</b><span class="mute">${esc(levelText(p))}${p.start || p.end ? `. ${p.start ? nice(p.start) : 'Start not set'} to ${p.end ? nice(p.end) : 'end not set'}` : ''}</span></span><button class="link danger" data-unpost="${i}" aria-label="Remove ${esc(p.rotation)}">Remove</button></div>`).join(''), 'Earlier posts') : ''}`;
  },

  cases() {
    if (!cases.length) return '<h2>No cases yet</h2><p class="mute">Cases you log are listed here, grouped by month or by firm.</p><button class="main wide" data-go="log">Log a case</button>';
    const other = groupBy === 'month' ? 'rotation' : 'month';
    return `${toSign()}${exampleNote()}<label class="sr" for="search">Search cases</label><input id="search" type="search" value="${esc(search)}" placeholder="Search a department, diagnosis…" autocomplete="off">
      <div class="show"><div role="group" aria-label="Show">${KINDS.map(([k, t]) => `<button data-filter="kind" data-v="${k}" aria-pressed="${filter.kind === k}">${t}</button>`).join('')}</div>
      <button data-by="${other}" aria-label="Grouped by ${byName(groupBy)}. Group by ${byName(other)}">By ${byName(groupBy)}${icon('swap')}</button></div>
      ${filter.proc ? `<button class="only" data-do="noproc">${esc(filter.proc.split('|')[2])}<b>Show all</b></button>` : ''}
      <div id="list">${caseList()}</div>`;
  },

  sign() { return signView(); },

  goal() { return goalView(); },

  target() { return targetView(); },

  volumes() { return volumesView(); },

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
      <details class="place" ${placed ? '' : 'open'}><summary>${placed ? `<span>${esc(f.hospital)}, ${esc(f.rotation)}</span><b>Change</b>` : '<span>Hospital and firm</span>'}</summary>${field('hospital', 'Hospital', f.hospital, 'maxlength="100"')}${field('rotation', 'Firm', f.rotation, 'maxlength="80"')}</details>`, 'When and where')}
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
      ${card(rows([['Date', nice(c.date)], op && ['Role', `${c.role}. ${ROLES[c.role - 1][0]}`], op && ['Type', `${c.size}, ${c.urgency.toLowerCase()}`], ['Setting', c.setting], ['Supervisor', c.sup], ['Hospital', c.hospital], ['Firm', c.rotation]]))}
      ${c.notes ? card(`<p class="in">${esc(c.notes)}</p>`, 'Notes') : ''}
      ${c.sign ? card(`${inkSvg(c.sign.ink, `role="img" aria-label="Signature of ${esc(c.sign.name)}"`)}<p class="signer"><b>${esc(c.sign.name)}</b><span class="mute">${esc(c.sign.post)}${c.sign.post ? '. ' : ''}Signed on ${signedOn(c.sign)}</span></p><button class="link" data-unsign="${esc(c.id)}">Remove signature</button>`, 'Signed off', 'signed') : ''}
      ${subCard(c)}<div class="stack">${signButtons(c)}<button class="main wide" data-edit="${esc(c.id)}">Edit</button><button class="wide" data-copy="${esc(c.id)}">Log another for this patient</button><button class="link wide danger" data-del="${esc(c.id)}">Delete</button></div>`;
  },

  progress() {
    const ops = cases.filter((c) => c.kind === 'procedure'), list = skills();
    if (!cases.length) return `${targetSection()}${deptView()}${ownView()}<h2>Nothing to chart yet</h2><p class="mute">Your charts appear here once you have logged a case.</p><button class="main wide" data-go="log">Log a case</button>`;
    const now = new Date(), month = (back) => { const k = day(new Date(now.getFullYear(), now.getMonth() - back, 1)).slice(0, 7); return cases.filter((c) => c.date.startsWith(k)).length; };
    const many = (n, one) => `<b>${n}</b> ${one}${n === 1 ? '' : 's'}`;
    let need = '';
    if (me.level === 'intern') {
      const mine = FIELDS.find((f) => f.key === specOf(me.rotation))?.name, ns = needs(cases).sort((a, b) => (b.group === mine) - (a.group === mine)), met = ns.filter((n) => n.done >= n.need).length;
      need = `<h2>Required cases</h2><p class="mute">${met} of ${ns.length} procedures complete. Each stitch is one case, and the holes are still to do.</p>
        ${[...new Set(ns.map((n) => n.group))].map((g, i) => { const of = ns.filter((n) => n.group === g); return `<details class="card needs" ${i ? '' : 'open'}><summary><span>${g}</span><span class="val">${of.reduce((a, n) => a + Math.min(n.done, n.need), 0)} of ${of.reduce((a, n) => a + n.need, 0)}</span></summary>${of.map(needRow).join('')}</details>`; }).join('')}
        <p class="small mute">Numbers come from Tanzania's 2018 internship regulations. Assisting counts from level 2, and the lines and biopsies listed as observed in the regulations count from level 1. Everything else counts from level 3. Extra cases of one procedure do not count towards another.</p>`;
    }
    const other = list.filter((x) => !x.need), max = Math.max(1, ...ROLES.map((_, i) => ops.filter((c) => c.role === i + 1).length));
    return `<p class="sum">${many(ops.length, 'procedure')} and ${many(cases.length - ops.length, 'clerkship')}<br><b>${month(0)}</b> this month, <b>${month(1)}</b> last month</p>${targetSection()}${deptView()}${need}${ownView()}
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
    return `${card(fact('Name', esc(me.name)) + fact('Cadre', esc(levelText(me))) + fact('Hospital', esc(me.hospital)) + fact('Firm', esc(me.rotation)) + (me.start ? fact('Since', nice(me.start)) : '') + link('Edit or start a new post', '', 'data-go="post"'), 'Current post')}${hubLink()}
      ${card(fact('Last backup', lastBackup ? nice(day(new Date(lastBackup))) : 'None yet') + link('Save backup file', '', 'data-do="backup"') + '<div class="r tall"><label for="restore">Restore from a backup file</label><input type="file" id="restore" accept=".json,application/json"></div>', 'Backup')}
      <p class="under">Keep the file somewhere other than this phone, such as your email or cloud drive. Restoring adds to what is here and deletes nothing.</p>
      <h3 class="cap">Colours</h3><div role="radiogroup" aria-label="Colours">${chips('theme', [['', 'As phone'], ['light', 'Light'], ['dark', 'Dark']], theme)}</div>
      <h3 class="cap">Privacy</h3><p class="under">Your entries stay on this device. ${SRV ? 'Only a case you send for verified sign-off goes to your institution’s records, without your notes. There is no tracking.' : 'The app has no accounts, no tracking and no server that receives your cases.'} Anyone who can unlock this phone can read them. PDFs and backup files hold your cases and signatures too, so share them with care. ${PRIVATE}</p>
      <details class="card" id="danger"><summary>Delete everything on this device</summary><div class="in"><p>This removes every case and your details. It cannot be undone, so save a backup first.</p><label for="sure">Type DELETE to confirm</label><input id="sure" autocomplete="off"><p></p><button class="danger" data-do="wipe">Delete everything</button></div></details>${versionLine()}`;
  },
};
const inRange = () => cases.filter((c) => (!range.from || c.date >= range.from) && (!range.to || c.date <= range.to));

// The date sits in the margin, as in a paper logbook.
// A row is one stitch on the thread. A procedure shows its diagnosis and your role below it. A clerkship is already titled by its diagnosis. The day is written once for all the cases that share it.
const caseRow = (c, before, month = true) => { const same = before && before.date === c.date; return `<button class="case" data-open="${esc(c.id)}"><span class="when ${same ? 'sr' : ''}"><b>${+c.date.slice(8)}</b><span class="${month ? '' : 'sr'}"> ${MON[c.date.slice(5, 7) - 1]}</span></span><span class="entry ${c.kind === 'procedure' ? '' : 'cl'}">${caseMark(c)}<b>${esc(c.kind === 'procedure' ? c.proc : c.dx)}</b><span class="mute">${c.kind === 'procedure' ? `${esc(c.dx)} · ${ROLES[c.role - 1][0]}` : 'Clerkship'}</span></span></button>`; };
const caseRows = (list, month) => `<div class="thread">${list.map((c, i) => caseRow(c, list[i - 1], month)).join('')}</div>`;
const exampleNote = () => (!tester && cases.some((c) => c.example) ? '<div class="note"><p>This logbook contains example cases.</p><button data-do="noexamples">Remove example cases</button></div>' : '');
const backupNote = () => (!tester && backupDue() ? `<div class="note"><p><b>Save a backup.</b> ${lastBackup ? `Your last one was on ${nice(day(new Date(lastBackup)))}.` : 'You have not saved one yet.'} Your entries exist only on this device.</p><button data-do="backup">Save backup file</button></div>` : '');

// Which specialty a case belongs to: from its procedure list, or else from the rotation it was logged under.
function specialty(c) {
  if (c.list === 'intern') return FIELDS.find((f) => f.name === c.group)?.key || '';
  return c.list && c.list !== 'general' ? c.list : specOf(c.rotation);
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
    if (!m.has(k)) m.set(k, { k, c, n: 0, best: 0, notes: 0, need: c.list === 'intern' && ns.find((n) => n.name === c.proc && n.group === c.group) });
    const x = m.get(k); x.n++; x.best = Math.max(x.best, c.role); if (c.notes) x.notes++;
  });
  return [...m.values()].sort((a, b) => b.n - a.n);
}
const needRow = (n) => {
  const known = cases.some((c) => c.list === 'intern' && c.proc === n.name), body = `<span class="line"><b>${n.name}</b><span>${n.done} of ${n.need}</span></span>${sew(n.done, n.need)}`;
  return known ? `<button class="skill" data-skill="${esc(`intern|${n.group}|${n.name}`)}">${body}</button>` : `<div class="skill">${body}</div>`;
};
const skillRow = (x) => `<button class="skill" data-skill="${esc(x.k)}"><span class="line"><b>${esc(x.c.proc)}</b><span>${x.n}</span></span>${seam(Math.min(x.n, 20), 0)}<span class="mute">Highest role: ${ROLES[x.best - 1][0].toLowerCase()}. Last on ${nice(x.c.date)}${x.notes ? `. ${x.notes} with notes` : ''}</span></button>`;
// The calendar on Home: one cross-stitch for each case. Everyone can see the last seven days. Beside it, residents with an
// exam target see the year, students see their rotation by week, and everyone else sees the last six months.
let calendar = ''; // what the person chose. Until then: the view with a minimum line if there is one, or else the week
const longView = () => (hasTarget() ? 'year' : me.level === 'student' && department() ? 'rotation' : 'month');
function calendarCloth() {
  const now = new Date(), left = unsigned().length, long = longView(), lastYear = hasTarget() && cases.some((c) => counts(c) && c.date.startsWith(String(now.getFullYear() - 1)));
  const view = calendar === 'week' || (!calendar && long === 'month') ? 'week' : calendar === 'last' && lastYear ? 'last' : long, plainView = view === 'week' || view === 'month';
  const kinds = heatKinds(), pages = kinds.map((k) => (plainView ? plainCloth(view === 'week', k) : view === 'rotation' ? rotationCloth(k) : yearCloth(view === 'last' ? 1 : 0, k))), { head, pace } = plainView ? {} : view === 'rotation' ? rotationHead() : yearHead(view === 'last' ? 1 : 0);
  if (!kinds.includes(heatKind)) heatKind = kinds[0];
  const tabs = [['week', 'Week'], [long, { year: 'Year', rotation: 'Rotation', month: 'Months' }[long]], ...(lastYear ? [['last', 'Last year']] : [])], shape = { week: 'days', month: 'months', rotation: 'rotation' }[view] || 'year12';
  const name = { procedure: view === 'year' || view === 'last' ? (kinds.length > 1 ? 'Procedures' : 'Procedures assisted or performed') : 'Procedures', clerked: 'Clerkships' }, tag = (k) => `<svg viewBox="0 0 12 12" aria-hidden="true">${cross(6, 6, k === 'procedure' ? 'op' : 'cl')}</svg>${name[k]}`;
  return `<p class="sum">${head || `<b>${cases.length}</b> ${cases.length === 1 ? 'case' : 'cases'}`}${left ? `, <button data-go="cases"><b>${left}</b> not signed</button>` : cases.length && cases.every((c) => c.sign || verified(c)) ? ', all signed' : ''}</p>${pace ? `<p class="pace">${pace}</p>` : ''}
    <div class="by" role="group" aria-label="Show cases by">${tabs.map(([k, t]) => `<button data-cal="${k}" aria-pressed="${view === k}">${t}</button>`).join('')}<span id="side"></span></div>
    <div class="pages" id="pages">${pages.map((x, i) => `<div class="page" role="group" aria-label="${name[kinds[i]]}" data-kind="${kinds[i]}" data-side="${x.side}"><div class="year ${shape}" style="--cols:${x.n}">${x.bars}</div>${x.each > 1 ? `<p class="each">One stitch is about ${x.each} cases</p>` : ''}</div>`).join('')}</div>
    <div class="legend">${kinds.length > 1 ? kinds.map((k) => `<button data-heat="${k}">${tag(k)}</button>`).join('') : `<span>${tag(kinds[0])}</span>`}</div>`;
}
// Procedures and clerkships each have a heatmap of their own. A kind nobody has logged is left out, so there is nothing to swipe to.
let heatKind = 'procedure';
const heatKinds = () => { const k = ['procedure', 'clerked'].filter((x) => cases.some((c) => c.kind === x)); return k.length ? k : ['procedure']; };
const onHeat = () => { const p = $('pages'); return p && p.children[Math.min(p.children.length - 1, Math.max(0, Math.round(p.scrollLeft / (p.clientWidth || 1))))]; };
function drawHeat() {
  const page = onHeat();
  if (!page) return;
  heatKind = page.dataset.kind; $('side').textContent = page.dataset.side;
  document.querySelectorAll('[data-heat]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.heat === heatKind));
}
// Goes to one heatmap: at once when the page is drawn, or sliding when its name is tapped.
function showHeat(kind, slide) {
  const p = $('pages'), i = p ? [...p.children].findIndex((x) => x.dataset.kind === kind) : -1;
  if (i >= 0) p.scrollTo({ left: p.children[i].offsetLeft - p.children[0].offsetLeft, behavior: slide && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'instant' });
  drawHeat();
}
document.addEventListener('scroll', (e) => { if (e.target.id === 'pages') drawHeat(); }, { capture: true, passive: true });

const kindCount = (n, kind) => `${n} ${kind === 'procedure' ? 'procedure' : 'clerkship'}${n === 1 ? '' : 's'}`;
const least = (n) => (n ? `minimum ${n}` : '');
function yearCloth(back, kind) {
  const { t, cols } = yearCols(back, kind), min = kind === 'procedure' ? t.month : 0;
  return { ...lineCloth(cols, min, 2, 13, 4.3, kind), n: 12, side: least(min) || count(cols.reduce((a, c) => a + c.list.length, 0)) };
}
function yearHead(back) {
  const { y, t, cols } = yearCols(back, 'procedure'), done = cols.reduce((a, c) => a + c.list.length, 0), months = cols.filter((c) => c.min).length;
  return { head: `<b>${done}</b>${months ? ` of ${Math.round(target.n / t.span * months)}` : ''} ${back ? `in ${y}` : 'this year'}`, pace: back ? '' : paceText() };
}
function rotationCloth(kind) {
  const { min, cols } = rotationCols(kind);
  return { ...lineCloth(cols, min, 3, 20, 6.3, kind), n: cols.length, side: least(min) };
}
function rotationHead() {
  const { past } = rotationCols('procedure'), goals = once(deptGoals()), need = goals.reduce((a, g) => a + g.n, 0), done = goals.reduce((a, g) => a + Math.min(g.done, g.n), 0), weeks = (department().weeks || ROTATION) - past;
  return { head: `<b>${done}</b> of ${need} this rotation`, pace: done >= need ? 'Every rotation goal is done.' : `${need - done} to go${weeks > 1 ? `, with ${weeks} weeks left` : weeks === 1 ? ' in the last week' : ''}.` };
}
// Without a minimum the cloth grows upwards to make room. Past its limit, one stitch stands for a few cases and the page says so.
function plainCloth(weekly, kind) {
  const now = new Date(), [ACROSS, LEAST, MOST, STEP] = weekly ? [2, 3, 8, 20] : [3, 4, 8, 17];
  const cols = [...Array(weekly ? 7 : 6)].map((_, i) => {
    const d = weekly ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i) : new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const n = cases.filter((c) => c.kind === kind && (weekly ? c.date === day(d) : c.date.startsWith(day(d).slice(0, 7)))).length;
    return { label: weekly ? (i === 6 ? 'Today' : DAYS[d.getDay()].slice(0, 3)) : MON[d.getMonth()], full: weekly ? `${DAYS[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}` : `${FULL[d.getMonth()]} ${d.getFullYear()}`, n };
  });
  const top = Math.max(...cols.map((x) => x.n)), each = Math.max(1, Math.ceil(top / (ACROSS * MOST))), rows = Math.max(LEAST, Math.ceil(top / each / ACROSS));
  const say = (x) => `${x.full}: ${kindCount(x.n, kind)}`;
  const w = weekly ? 46 : 52, edge = (w - (ACROSS - 1) * STEP) / 2;
  const bars = cols.map((x) => {
    const all = Math.ceil(x.n / each);
    return `<button data-month="${say(x)}" aria-label="${say(x)}"><svg viewBox="0 0 ${w} ${rows * STEP}" aria-hidden="true">${[...Array(Math.max(all, ACROSS * LEAST))].map((_, k) => {
      const cx = edge + (k % ACROSS) * STEP, cy = (rows - Math.floor(k / ACROSS)) * STEP - STEP / 2;
      return k < all ? cross(cx, cy, kind === 'procedure' ? 'op' : 'cl', weekly ? 6.3 : 5.5) : `<circle cx="${cx}" cy="${cy}" r="1.3"/>`;
    }).join('')}</svg>${x.label}<b>${x.n}</b></button>`;
  }).join('');
  return { bars, each, n: cols.length, side: count(cols.reduce((a, x) => a + x.n, 0)) };
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function caseList() {
  // A department's name finds all of its cases, and not everything logged at a hospital with that word in its name.
  const q = search.trim().toLowerCase(), dept = q.length < 4 ? '' : FIELDS.find((f) => [f.name, ...f.also.split(', ')].some((n) => n.toLowerCase().startsWith(q)))?.key || '';
  const hit = sorted().filter((c) => (!filter.kind || c.kind === filter.kind) && (!filter.proc || skillKey(c) === filter.proc)
    && (!q || (dept ? specialty(c) === dept : c.hospital.toLowerCase().includes(q)) || [c.proc, c.dx, c.sup, c.group, c.rotation, c.notes, c.setting, c.setting === 'EMD' ? 'casualty' : '', nice(c.date), c.kind === 'clerked' ? 'clerkship' : 'procedure'].join(' ').toLowerCase().includes(q)));
  if (!hit.length) return '<p class="mute">No cases match.</p>';
  const groups = new Map();
  hit.forEach((c) => {
    const name = groupBy === 'month' ? `${FULL[c.date.slice(5, 7) - 1]} ${c.date.slice(0, 4)}` : (c.rotation || 'No firm').trim(), k = name.toLowerCase();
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
  const first = onboarding(at); // the first-run and sign-in screens, or ''
  if (first === null) return;
  if (at !== 'inbox') review = null; if (at !== 'people') openPerson = null; if (at !== 'hub') { hub.info = null; hub.sure = false; } if (at !== 'verify') receipt = null;
  const v = first ? 'onboard' : open || (!me ? 'hub' : ['cases', 'log', 'progress', 'reports', 'account', 'post', 'sign', 'goal', 'target', 'volumes'].includes(at) ? at : 'home');
  if (v !== 'cases') openCase = null;
  if (v === 'log' && !form) form = blank();
  if (v !== 'target') targetForm = null; else if (!targetForm) { history.replaceState(null, '', '#progress'); return show(focus); }
  if (v !== 'volumes') volForm = null; else if (!volForm) { history.replaceState(null, '', '#progress'); return show(focus); }
  if (v !== 'goal') goalForm = null; else if (!goalForm) { history.replaceState(null, '', '#progress'); return show(focus); }
  if (v !== 'sign') signing = null; else if (!signing) signing = { step: 1, ids: new Set() };
  $('nav').hidden = !me || !!first;
  document.querySelectorAll('#nav a').forEach((a) => (a.hash === '#' + (v === 'sign' || v === 'send' ? 'cases' : ['goal', 'target', 'volumes'].includes(v) ? 'progress' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.body.className = first ? `ob ob-${first}` : !me ? `solo ${v}` : v === 'log' ? 'logging' : v === 'cases' && !openCase && unsigned().length ? 'cases tosign' : v;
  $('title').textContent = { home: 'Home', cases: 'Cases', progress: 'Progress', reports: 'Reports', account: 'Account', post: 'Your post', sign: 'Sign-off', target: 'Exam target', volumes: 'Your numbers', goal: goalForm?.id ? 'Edit goal' : 'Set a goal', hub: 'Institution', inbox: 'Sign off', people: 'People', send: 'Sign-off', verify: 'Check a sign-off', log: form && `${form.id ? 'Edit' : 'New'} ${form.kind === 'procedure' ? 'procedure' : 'clerkship'}` }[v] || '';
  const place = me && (me.hospital.match(/\(([^()]+)\)$/)?.[1] || me.hospital);
  $('who').innerHTML = !me ? '' : ['goal', 'target', 'volumes'].includes(v) ? '<button class="patch" data-go="progress">Cancel</button>' : v === 'log' ? `<button class="patch" ${form.id ? 'data-do="clearform">Cancel' : 'data-go="home">Close'}</button>`
    : `<button class="patch ${tester ? 'trial' : ''}" ${held() ? 'data-acc="open" aria-haspopup="dialog"' : 'data-go="account"'} aria-label="Your account: ${tester ? 'test, ' : ''}${esc(me.hospital)}, ${esc(levelText(me))}"><b>${tester ? 'Test · ' : ''}${esc(place)}</b><span>${me.level === 'registrar' ? 'Registrar or GP' : me.level === 'resident' && me.year ? `Resident, year ${me.year}` : LEVELS[me.level]}</span></button>`;
  $('testbar').hidden = !(tester && !me);
  $('main').innerHTML = first ? screens[first]() : openCase ? views.case(openCase) : (views[v] || iViews[v])();
  countLeft(); grow(); tickCount(); drawBar(); showHeat(heatKind);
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
  if (!has('rotation')) e.rotation = 'Enter your firm.';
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
  search = ''; heatKind = c.kind;
  go(old ? 'cases' : 'home');
  toast((old?.sign && !c.sign) || (verified(old || {}) && !c.sub) ? 'Changes saved. This case needs signing again.' : old ? 'Changes saved' : 'Case saved');
}

// A person's details and current post. Older saved details have no year or start date, and that is fine.
const WAS = { ortho: 'Orthopaedics and trauma', neuro: 'Neurosurgery' };
function tidyPost(p) {
  const s = (v, n) => String(v || '').trim().slice(0, n), date = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : '');
  // Until 28 Dec 2026 the only levels were intern, orthopaedic resident and neurosurgery resident.
  const was = WAS[p.level], level = was ? 'resident' : LEVELS[p.level] ? p.level : 'intern';
  return { level, year: level === 'resident' && /^[1-6]$/.test(p.year) ? String(p.year) : '', field: FIELDED.includes(level) ? s(was || p.field || p.rotation, 80) : '', name: s(p.name, 80), hospital: s(p.hospital, 100), rotation: s(p.rotation, 80), start: date(p.start) };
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
// What the picker shows, best match first: the firm the person is in, their own specialty, then general procedures.
// Interns also get the lists every intern must complete, marked with how many are done.
function pickerParts() {
  const firm = specOf(me.rotation), own = specOf(me.field), parts = [], intern = me.level === 'intern', seen = new Set();
  const groups = (list, keep = () => true) => LISTS[list].groups.map((g, gi) => ({ name: g.name, items: g.items.map((p, i) => ({ name: p.name, at: `${list}.${gi}.${i}`, g: g.name })).filter((p) => keep(g) && !seen.has(p.name)) })).filter((g) => g.items.length);
  const add = (title, gs) => { if (!gs.length) return; gs.forEach((g) => g.items.forEach((p) => seen.add(p.name))); parts.push({ title, groups: gs }); };
  const title = (k) => LISTS[k].label;
  if (firm) {
    const must = intern ? groups('intern', (g) => g.name === title(firm)).map((g) => ({ ...g, name: 'Required for interns' })) : [];
    must.forEach((g) => g.items.forEach((p) => seen.add(p.name)));
    add(title(firm), must.concat(groups(firm)));
  }
  if (own && own !== firm) add(title(own), groups(own));
  if (intern) add(firm ? 'Also required for interns' : 'Required for interns', groups('intern', (g) => !firm || g.name !== title(firm)));
  add('General procedures', LISTS[firm || own]?.kind === 'm' ? groups('general').sort((a, b) => /^Wounds/.test(a.name) - /^Wounds/.test(b.name)) : groups('general'));
  return { parts, seen, rest: FIELDS.filter((f) => f.key !== firm && f.key !== own) };
}
function openPicker() {
  const d = $('picker');
  d.innerHTML = `<div class="ph"><div class="top"><h2 id="pickTitle" tabindex="-1" autofocus>Choose a procedure</h2><button class="patch" data-do="closepick">Close</button></div>
    <input id="psearch" type="search" aria-label="Search procedures" placeholder="Search all specialties, or type your own" autocomplete="off" maxlength="120"></div><div class="pb" id="popts"></div>`;
  drawPicker();
  d.showModal();
}
function drawPicker() {
  const typed = $('psearch').value.trim(), words = plain(typed).split(' ').filter(Boolean), { parts, seen, rest } = pickerParts();
  const own = [...new Set(cases.filter((c) => c.group === 'Other').map((c) => c.proc))];
  const count = new Map(me.level === 'intern' ? needs(cases).map((n) => [`${n.group}|${n.name}`, `${Math.min(n.done, n.need)} of ${n.need}`]) : []);
  const row = (attr, name, sub = '', side = '') => `<button class="r" ${attr}><span class="lab">${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side ? `<span class="done">${side}</span>` : ''}${form.proc === name && !side ? icon('tick') : ''}</button>`;
  const item = (p, sub) => row(`data-pick="${p.at}" data-name="${esc(p.name)}"`, p.name, sub, p.at.startsWith('intern.') ? count.get(`${p.g}|${p.name}`) : '');
  const add = typed ? card(row(`data-pick="own" data-name="${esc(typed)}"`, `Add “${typed}” as your own`), 'Not in the list?') : '';
  if (words.length) {
    // A search looks everywhere, with the person's own lists at the top.
    const all = parts.flatMap((s) => s.groups.flatMap((g) => g.items.map((p) => ({ ...p, sub: s.title === g.name ? g.name : p.at.startsWith('intern.') ? p.g : s.title }))));
    rest.forEach((f) => LISTS[f.key].groups.forEach((g, gi) => g.items.forEach((p, i) => { if (!seen.has(p.name)) { seen.add(p.name); all.push({ name: p.name, at: `${f.key}.${gi}.${i}`, g: g.name, sub: f.name }); } })));
    const fits = (t) => { const w = plain(t).split(' '); return words.every((x) => w.some((y) => y.startsWith(x))); };
    const hit = all.filter((p) => fits(p.name)), more = all.filter((p) => !fits(p.name) && fits(`${p.name} ${p.g} ${p.sub}`)), mine = own.filter(fits), top = hit.concat(more);
    $('popts').innerHTML = (mine.length ? card(mine.map((n) => row(`data-pick="own" data-name="${esc(n)}"`, n)).join(''), 'Your own') : '') + (top.length ? card(top.slice(0, 60).map((p) => item(p, p.sub)).join('')) : '') + add;
    return;
  }
  const favs = favourites(4), sect = (s) => `<section class="part"><h2>${esc(s.title)}</h2>${s.groups.map((g) => card(g.items.map((p) => item(p)).join(''), s.groups.length > 1 || g.name === 'Required for interns' ? g.name : '')).join('')}</section>`;
  $('popts').innerHTML = (favs.length ? card(favs.map((c, i) => row(`data-fav="${i}"`, c.proc)).join(''), 'Your most used') : '') + parts.slice(0, 1).map(sect).join('')
    + (own.length ? card(own.map((n) => row(`data-pick="own" data-name="${esc(n)}"`, n)).join(''), 'Your own') : '') + parts.slice(1).map(sect).join('')
    + `<section class="part"><h2>Other specialties</h2>${rest.map((f) => `<details data-spec="${f.key}"><summary>${esc(f.name)}</summary></details>`).join('')}</section>`;
}
// A specialty in the list is filled in when it is opened.
document.addEventListener('toggle', (e) => {
  const k = e.target.dataset?.spec;
  if (k && e.target.open && e.target.children.length === 1) e.target.insertAdjacentHTML('beforeend', LISTS[k].groups.map((g, gi) => card(g.items.map((p, i) => `<button class="r" data-pick="${k}.${gi}.${i}" data-name="${esc(p.name)}"><span class="lab">${esc(p.name)}</span></button>`).join(''), g.name)).join(''));
}, true);
function pick(b) {
  form.proc = b.dataset.name;
  if (b.dataset.pick === 'own') {
    const before = cases.find((c) => c.group === 'Other' && c.proc === form.proc);
    Object.assign(form, { group: 'Other', list: '', size: before ? before.size : '' });
  } else {
    let [list, g, i] = b.dataset.pick.split('.');
    // For an intern, a procedure with a required number always counts towards it, wherever it was picked from.
    if (me.level === 'intern' && list !== 'intern') {
      const at = LISTS.intern.groups.map((x, n) => [n, x.items.findIndex((p) => p.name === form.proc)]).filter((x) => x[1] >= 0);
      if (at.length) { const best = at.find((x) => LISTS.intern.groups[x[0]].name === LISTS[list].label) || at[0]; list = 'intern'; [g, i] = best; }
    }
    const grp = LISTS[list].groups[g];
    Object.assign(form, { group: grp.name, list, size: grp.items[i].size });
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
    const data = { app: 'surgical-logbook', version: 1, ...(tester && { test: true }), saved: new Date().toISOString(), profile: me, posts, goals, target, volumes, cases };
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
  target() { openTarget(); },
  droptarget() { return dropTarget(); },
  dropgoal() { return dropGoal(); },
  totop() { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  signnext() { signing.step = 2; guessSigner(); show(); },
  signback() { if (signing.single) { openCase = [...signing.ids][0]; go('cases'); } else { signing.step = 1; show(); } },
  inkclear() { signing.ink = ''; drawInk(); },
  keepsign() { $('unsign').close(); },
  async unsignsave() { $('unsign').close(); await saveCase(true); },
  noproc() { filter.proc = ''; show(false); },
  closepick() { $('picker').close(); },
  async wipe() {
    if ($('sure').value.trim() !== 'DELETE') return toast('Type DELETE in the box first.');
    try { clearTimeout(draftTimer); await Store.wipe(); if (!tester && held()) { await dropTesters(); localStorage.removeItem(HELD); } cases = []; posts = []; goals = []; target = null; volumes = {}; calendar = ''; session = null; places = []; inbox = staff = null; me = form = lastBackup = null; ob = {}; theme = ''; groupBy = 'month'; try { localStorage.removeItem('logbook-theme'); } catch (x) { /* nothing stored */ } applyTheme(); go('home'); show(); toast('Everything was deleted'); } catch (e) { failed(e); }
  },
  async examples() { const x = examples(); try { await Store.put(x); cases = cases.concat(x); show(); } catch (e) { failed(e); } },
  async noexamples() { const x = cases.filter((c) => c.example); try { await Store.del(x.map((c) => c.id)); cases = cases.filter((c) => !c.example); show(); } catch (e) { failed(e); } },
};

async function readBackup(file) {
  const d = JSON.parse(await file.text());
  if (d.test && !tester) throw new Error('Not a backup of a real logbook');
  if (d.app !== 'surgical-logbook' || !Array.isArray(d.cases)) throw new Error('Not a backup');
  return { ...d, cases: d.cases.map(clean), profile: d.profile && (LEVELS[d.profile.level] || WAS[d.profile.level]) ? tidyPost(d.profile) : null, goals: cleanGoals(d.goals), target: cleanTarget(d.target), volumes: cleanVolumes(d.volumes) };
}
// Adds what is new and says how many cases that was. Nothing already on the phone is changed.
async function addBackup(d) {
  const have = new Set(cases.map((c) => c.id)), fresh = d.cases.filter((c) => !have.has(c.id));
  await Store.put(fresh);
  cases = cases.concat(fresh);
  const more = d.goals.filter((g) => !goals.some((x) => x.id === g.id));
  if (more.length) { goals = goals.concat(more).slice(0, 30); await Store.set('goals', goals); }
  if (d.target && (!target || target.auto)) { target = d.target; await Store.set('target', target); }
  if (Object.keys(d.volumes).some((k) => !Object.hasOwn(volumes, k))) { volumes = { ...d.volumes, ...volumes }; await Store.set('volumes', volumes); }
  if (!me && d.profile) {
    me = d.profile;
    if (Array.isArray(d.posts) && !posts.length) { posts = d.posts.slice(0, 50).map((p) => ({ ...tidyPost(p), end: tidyPost({ start: p.end }).start })); await Store.set('posts', posts); }
    await Store.set('me', me); await syncTarget();
  }
  return `${fresh.length} ${fresh.length === 1 ? 'case' : 'cases'} restored`;
}
async function restore(file) {
  try {
    const done = await addBackup(await readBackup(file));
    go('cases'); show(); toast(done);
  } catch (e) { console.error(e); toast('That is not a logbook backup file. Nothing was changed.'); }
}

// Made-up cases for the preview only.
function examples() {
  const pickOne = (a, i) => a[i % a.length], out = [], list = me.level === 'intern' ? 'intern' : specOf(me.rotation) || specOf(me.field) || 'general';
  const items = LISTS[list].groups.flatMap((g) => g.items.map((p) => ({ ...p, group: g.name })));
  for (let i = 0; i < 64; i++) {
    const p = items[(i * 5) % Math.min(items.length, 13)], d = new Date();
    d.setDate(d.getDate() - Math.round(i * 4.7));
    out.push(clean({ id: uid(), made: d.getTime(), kind: i % 8 === 5 ? 'clerked' : 'procedure', date: day(d), dx: 'Example diagnosis', ind: 'Example indication', age: pickOne(AGES, i * 5 + 3), sex: pickOne(['Male', 'Male', 'Female'], i), setting: pickOne(['Theatre', 'EMD', 'Theatre', 'Ward'], i), hospital: me.hospital, rotation: me.rotation, sup: pickOne(['Dr Example A', 'Dr Example B', ''], i), notes: '', proc: p.name, group: p.group, list, size: p.size, role: Math.min(5, Math.max(1, 5 - Math.floor(i / 14) - (i % 3 === 0 ? 1 : 0))), urgency: pickOne(['Emergency', 'Elective'], i), example: true }));
  }
  return out;
}

/* ---------- events ---------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'proc') openPicker();
  else if (d.ob) obClick(d.ob, d.v, b);
  else if (d.place) openPlaces(d.place);
  else if (d.pick) pick(b);
  else if (d.go) { openCase = null; go(d.go); }
  else if (d.open) { openCase = d.open; go('cases'); }
  else if (d.fav) { $('picker').close(); useProc(favourites(4)[d.fav]); $('proc').focus({ preventScroll: true }); }
  else if (d.filter) { filter[d.filter] = filter[d.filter] === d.v ? '' : d.v; shown = 50; document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', filter[x.dataset.filter] === x.dataset.v)); $('list').innerHTML = caseList(); }
  else if (d.skill) { filter = { kind: '', proc: d.skill }; search = ''; openCase = null; go('cases'); }
  else if (d.month) toast(d.month);
  else if (d.heat) showHeat(d.heat, true);
  else if (d.cal) { calendar = ['week', 'last'].includes(d.cal) ? d.cal : 'long'; Store.set('calendar', calendar).catch(() => {}); show(false); document.querySelector(`[data-cal=${d.cal}]`).focus({ preventScroll: true }); }
  else if (d.acc) accClick(b);
  else if (d.vol) volClick(b);
  else if (d.goal) openGoal(d.goal);
  else if (d.more) { const n = $('gn'); n.value = Math.min(GOAL_MAX, Math.max(1, (Math.round(+n.value) || 0) + +d.more)); goalInput(n); }
  else if (d.signer) signBy(+d.signer);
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
  if (e.target.id === 'goalform') return saveGoal();
  if (e.target.id === 'targetform') return saveTarget();
  if (e.target.id === 'volform') return saveVolumes();
  if (e.target.id === 'masterform') return unlock();
  if (obForms[e.target.id]) return obForms[e.target.id](e.target);
  if (iForms[e.target.id]) return busy(e.target, () => iForms[e.target.id](e.target, e.submitter?.value === 'yes'));
  const v = Object.fromEntries(new FormData(e.target)), er = {};
  if (!v.level) er.level = 'Choose one.';
  ['name', 'hospital', 'rotation'].forEach((k) => { v[k] = (v[k] || '').trim(); if (!v[k]) er[k] = 'Please fill this in.'; });
  if (FIELDED.includes(v.level) && !v.field) er.field = 'Choose your specialty.';
  const fresh = !!me && e.submitter?.value === 'new', next = tidyPost(v);
  if (fresh && next.hospital === me.hospital && next.rotation === me.rotation && next.level === me.level && next.year === me.year && next.field === me.field) er.rotation = 'Change the cadre, year, hospital or firm first.';
  if (!mark(e.target, er)) return;
  const past = fresh ? [{ ...tidyPost(me), end: next.start || day() }, ...posts] : posts;
  try { if (fresh) await Store.set('posts', past); await Store.set('me', next); } catch (x) { return failed(x); }
  const was = me; me = next; posts = past; await syncTarget(was).catch(failed);
  if (form && !form.id) Object.assign(form, { hospital: me.hospital, rotation: me.rotation });
  show(); toast(fresh ? 'New post started' : 'Changes saved');
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.name === 'theme') { theme = t.value; applyTheme(); Store.set('theme', theme).catch(failed); try { localStorage.setItem('logbook-theme', theme); } catch (x) { /* the saved copy above is enough */ } return; }
  if (t.dataset.tick) { signing.ids[t.checked ? 'add' : 'delete'](t.dataset.tick); return tickCount(); }
  if (t.closest('#goalform')) return goalInput(t);
  if (t.closest('#targetform')) return targetInput(t);
  if (t.closest('#volform')) return volInput(t);
  if (t.id === 'search') { search = t.value; shown = 50; $('list').innerHTML = caseList(); return; }
  if (t.id === 'psearch') return drawPicker();
  if (t.dataset.find) return drawFound(t);
  if (t.id === 'from' || t.id === 'to') { range[t.id] = t.value; resetPdf(); return; }
  if (t.id === 'restore') { if (t.files[0]) (me ? restore : openBackup)(t.files[0]); return; }
  if (t.dataset.cells) return drawCode(t);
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
addEventListener('scroll', drawBar, { passive: true });
addEventListener('resize', drawBar);

(async () => {
  try {
    await Store.open();
    if (tester) await fillTester();
    [cases, me, lastBackup, form, theme, groupBy, posts, session, places, ob, goals, calendar, target, volumes] = await Promise.all([Store.cases(), Store.get('me'), Store.get('backup'), Store.get('draft'), Store.get('theme'), Store.get('groupBy'), Store.get('posts'), Store.get('session'), Store.get('places'), Store.get('setup'), Store.get('goals'), Store.get('calendar'), Store.get('target'), Store.get('volumes')]);
    session = (SRV && session) || null; places = (session && places) || []; ob = ob || {};
    posts = posts || []; goals = cleanGoals(goals); calendar = ['week', 'long', 'last'].includes(calendar) ? calendar : ''; target = cleanTarget(target); volumes = cleanVolumes(volumes);
    cases = cases.map(renamed); form = renamed(form);
    theme = theme || ''; groupBy = groupBy || 'month'; applyTheme();
    me = me ? tidyPost(me) : null; posts = posts.map((p) => ({ ...tidyPost(p), end: p.end })); form = form || null;
    await syncTarget().catch((e) => console.error(e));
    if (form && !form.id && !form.dateSet) form.date = day();
    show(false); loadFor((location.hash.slice(1) || 'home'));
  } catch (e) {
    console.error(e);
    $('main').innerHTML = '<h2>This browser cannot keep a logbook</h2><p>The app needs to store entries on your device, and this browser is blocking that. Turn off private browsing, or open the app in another browser.</p>';
  }
  if (!inClaude && navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => toast('A new version is ready', 'Update', () => location.reload()), { once: true });
  if (!inClaude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
