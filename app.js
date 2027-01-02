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

let cases = [], me = null, lastBackup = null, form = null, aside = [], search = '', shown = 50, filter = { kind: '', proc: '' }, groupBy = 'month', theme = '', letters = true, posts = [], range = { from: '', to: '' };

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
  ...PICS,
};
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
function applyTheme() {
  if (theme) document.documentElement.dataset.theme = theme;
  else if (!inClaude) delete document.documentElement.dataset.theme;
}
let toastTimer, undoLast = null; // what Ctrl Z takes back, for as long as its message shows
function toast(text, label, fn, ms) {
  const t = $('toast'), run = () => { t.className = ''; undoLast = null; fn(); };
  t.textContent = '';
  t.append(Object.assign(document.createElement('span'), { textContent: text }));
  if (label) t.append(Object.assign(document.createElement('button'), { textContent: label, onclick: run }));
  undoLast = label === 'Undo' ? run : null;
  if (undoLast && wide() && hovers.matches) t.insertAdjacentHTML('beforeend', kbd(`${CMD}Z`));
  t.className = 'on';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; undoLast = null; }, ms || (label ? 9000 : 4500));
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
    return `<section class="cloth">${calendarCloth()}</section>${exampleNote()}${homeNote()}${recallNote()}
      ${draftNote()}${afterNote()}${laidView()}${backupNote()}
      ${cases.length ? `${homeExam()}${homeGoals()}`
        : `<h2>Your goals will show here</h2><p class="mute">The first case takes about a minute. After that, the app remembers your hospital, supervisors and most-used procedures.</p><button class="main wide" data-go="log">Log a case</button>${inClaude ? '<p></p><button data-do="examples">Fill with example cases</button>' : ''}`}`;
  },

  post() {
    return `${toProfile()}<form id="setup" novalidate>
      <input type="hidden" name="name" value="${esc(me.name)}">${postFields(me)}
      <button class="main wide" value="save">Save changes</button>
      <h2>Moving on?</h2><p class="mute">For a new firm or hospital, change the details above, then start a new post. Cases you have logged keep the hospital and firm they were logged with.</p><button class="wide" value="new">Start as a new post</button></form>
      ${posts.length ? card(posts.map((p, i) => `<div class="r past"><button class="closedpost" data-past="${i}"><b>${esc(p.rotation)}, ${esc(p.hospital)}</b><span class="mute">${esc(levelText(p))}${p.start || p.end ? `. ${p.start ? nice(p.start) : 'Start not set'} to ${p.end ? nice(p.end) : 'end not set'}` : ''}</span></button><button class="link danger" data-unpost="${i}" aria-label="Remove ${esc(p.rotation)}">Remove</button></div>`).join(''), 'Earlier posts') : ''}`;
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

  after() { return afterView(); },


  volumes() { return volumesView(); },

  log() {
    const f = form, op = f.kind === 'procedure';
    const sups = [...new Set(sorted().map((c) => c.sup).filter(Boolean))].slice(0, 30), placed = f.hospital && f.rotation;
    return `<form id="case" novalidate>${sayRow(f)}
    <div data-f="kind" role="radiogroup" aria-label="What are you logging?">${chips('kind', [['clerked', 'Clerkship'], ['procedure', 'Procedure']], f.kind, 'chips words')}</div>
    ${card(`${op ? `<div data-f="proc"><button type="button" class="r" id="proc"><span class="lab">Procedure</span><span class="val ${f.proc ? 'set' : ''}">${f.proc ? esc(f.proc) : 'Choose'}</span>${icon('next')}</button></div>` : ''}
      ${area('dx', 'Diagnosis', f.dx, 'maxlength="200" aria-describedby="priv"')}${op && asks('ind') ? area('ind', 'Indication', f.ind, 'maxlength="200"') : ''}<p class="tip" id="priv">No names, phone numbers or hospital numbers.</p>`, op ? 'The procedure' : 'The case')}
    ${opsCard(f)}${op ? card(scale('role', 'Your part', ROLES.map((x, i) => [i + 1, SHORT[x[0]] || x[0]]), f.role, `<p class="tip" id="roletip">${roleTip(f.role)}</p>`).replace('<span class="lab" aria-hidden="true">Your part</span>', '') + typeFields(f) + partsRow(f), 'Your part') : ''}
    ${patientCard(f, 'Age', 'The patient')}
    ${card(`${whereFields(f)}
      <details class="place" ${placed ? '' : 'open'}><summary>${placed ? `<span>${esc(f.hospital)}, ${esc(f.rotation)}</span><b>Change</b>` : '<span>Hospital and firm</span>'}</summary>${field('hospital', 'Hospital', f.hospital, 'maxlength="100"')}${field('rotation', 'Firm', f.rotation, 'maxlength="80"')}</details>`, 'When and where')}
    <datalist id="sups">${sups.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
    ${asks('notes') ? card(area('notes', 'Notes (optional)', f.notes, 'maxlength="2000"')) : ''}
    <button class="amber wide" id="saveit">${saveWord(f)}</button>${laidOff(f)}
    ${f.id ? '' : '<button type="button" class="link wide" data-do="askclear">Clear form</button>'}
    <div class="count"><div id="seam" aria-hidden="true"></div><span id="togo" role="status"></span></div></form>`;
  },

  case(id) {
    const c = cases.find((x) => x.id === id);
    if (!c) return views.cases();
    const op = c.kind === 'procedure', rows = (a) => a.filter((r) => r && r[1]).map(([t, v]) => fact(t, esc(v))).join('');
    return `<button class="link back" data-go="cases">${icon('back')}Cases</button><h2 class="what">${esc(op ? c.proc : 'Clerkship')}</h2>${nthLine(c)}
      ${card(rows([['Diagnosis', c.dx], asks('ind') && ['Indication', c.ind], ['Patient', whoText(c)]]))}
      ${card(rows([['Date', nice(c.date)], op && ['Your part', `${c.role}. ${ROLES[c.role - 1][0]}`], ['Type', typeText(c)], asks('setting') && ['Setting', c.setting], asks('sup') && ['Supervisor', c.sup], ['Hospital', c.hospital], ['Firm', c.rotation]]) + afterRow(c))}
      ${detailRows(c).length ? card(rows(detailRows(c)), op ? 'The operation' : 'More') : ''}${c.notes && asks('notes') ? card(`<p class="in">${esc(c.notes)}</p>`, 'Notes') : ''}
      ${c.sign && asks('sup') ? card(`${inkSvg(c.sign.ink, `role="img" aria-label="Signature of ${esc(c.sign.name)}"`)}<p class="signer"><b>${esc(c.sign.name)}</b><span class="mute">${esc(c.sign.post)}${c.sign.post ? '. ' : ''}Signed on ${signedOn(c.sign)}</span></p><button class="link" data-unsign="${esc(c.id)}">Remove signature</button>`, 'Signed off', 'signed') : ''}
      ${subCard(c)}<div class="stack">${signButtons(c)}<button class="main wide" data-edit="${esc(c.id)}">Edit</button><button class="wide" data-copy="${esc(c.id)}">Log another for this patient</button><button class="wide" data-hand="${esc(c.id)}">Hand to a colleague</button><button class="link wide danger" data-del="${esc(c.id)}">Delete</button></div>`;
  },

  progress() { return progressView(); },

  badges() { return badgesView(); },

  badge() { return badgeView(); },

  recap() { return recapView(); },

  ...PAGE_VIEWS,
};
const inRange = () => cases.filter((c) => (!range.from || c.date >= range.from) && (!range.to || c.date <= range.to));

// The date sits in the margin, as in a paper logbook.
// A row is one stitch on the thread. A procedure shows its diagnosis and your part below it. A clerkship is already titled by its diagnosis. The day is written once for all the cases that share it.
const caseRow = (c, before, month = true) => { const same = before && before.date === c.date; return `<button class="case" data-open="${esc(c.id)}"><span class="when ${same ? 'sr' : ''}"><b>${+c.date.slice(8)}</b><span class="${month ? '' : 'sr'}"> ${MON[c.date.slice(5, 7) - 1]}</span></span><span class="entry ${c.kind === 'procedure' ? '' : 'cl'}"${stands('list', [[c]])}>${caseMark(c)}<b>${esc(c.kind === 'procedure' ? c.proc : c.dx)}</b><span class="mute">${c.kind === 'procedure' ? `${esc(c.dx)} · ${ROLES[c.role - 1][0]}` : 'Clerkship'}</span></span></button>`; };
const caseRows = (list, month) => `<div class="thread">${list.map((c, i) => caseRow(c, list[i - 1], month)).join('')}</div>`;
const exampleNote = () => (!tester && cases.some((c) => c.example) ? '<div class="note"><p>This logbook contains example cases.</p><button data-do="noexamples">Remove example cases</button></div>' : '');
const backupNote = () => (!tester && backupDue() ? `<div class="note"><p><b>Save a backup.</b> ${lastBackup ? `Your last one was on ${nice(day(new Date(lastBackup)))}.` : 'You have not saved one yet.'} Your entries exist only on this device.</p><button data-do="backup">Save backup file</button></div>` : '');

// A case that was started and not saved is one line on Home: its name, what is left, and the way back to it.
// Changes to a saved case that were left open get a line of their own.
function draftNote() {
  return openForms().map((f, i) => {
    const n = Object.keys(problems(f)).length, left = n ? `${n} ${n === 1 ? 'field' : 'fields'} to go` : '';
    return `<button class="draft" data-draft="${i}"><span><b>${esc((f.kind === 'procedure' && f.proc) || f.dx || 'New case')}</b><span>${f.id ? `Changes not saved yet${left && `, ${left}`}` : left ? `Unfinished, ${left}` : 'Complete, not saved yet'}</span></span><i>Finish</i></button>`;
  }).join('');
}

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
// The calendar on Home: one cross-stitch for each case. Everyone can see the last seven days. Beside it, residents with an
// exam target see the year, students see their rotation by week, and everyone else sees the last six months.
let calendar = ''; // what the person chose. Until then: the view with a minimum line if there is one, or else the week
const longView = () => (hasTarget() ? 'year' : me.level === 'student' && department() ? 'rotation' : 'month');
// A month on Home opens into its weeks, and a week into its days. Every month has four weeks of seven days, numbered through the year: January has
// 1 to 4, February 5 to 8, December 45 to 48. The days from the 29th on stand after them, without a number. On a rotation, its own weeks open.
let zoom = ''; // '2026-12' is a month, '2026-12/3' its fourth week, '2026-12/4' the days after it, 'w0' the first week of a rotation, '' the whole chart
function zoomed(id) {
  const two = (n) => String(n).padStart(2, '0');
  if (id[0] === 'w') { const from = addDays(rotationFrom(), id.slice(1) * 7); return { name: `Week ${+id.slice(1) + 1}`, from, to: addDays(from, 6), up: '' }; }
  const [k, w] = id.split('/'), m = +k.slice(5), end = new Date(+k.slice(0, 4), m, 0).getDate();
  if (w === '4') { const rest = end > 29 ? `29–${end}` : '29'; return { name: `${rest} ${MON[m - 1]}`, short: rest, from: `${k}-29`, to: `${k}-${end}`, up: k }; }
  return w ? { name: `Week ${(m - 1) * 4 + +w + 1}`, from: `${k}-${two(w * 7 + 1)}`, to: `${k}-${two(w * 7 + 7)}`, up: k } : { name: FULL[m - 1], from: `${k}-01`, to: `${k}-${end}`, up: '' };
}
// The same cases are counted as in the chart it was opened from, so the numbers add up.
function zoomCols(kind, view) {
  const z = zoomed(zoom), all = (view === 'rotation' ? rotationCases() : cases).filter((c) => (kind === 'procedure' && (view === 'year' || view === 'last' || (view === 'all' && hasTarget())) ? counts(c) : c.kind === kind) && c.date >= z.from && c.date <= z.to);
  const made = (x) => ({ ...x, list: all.filter((c) => c.date >= x.from && c.date <= x.to), min: 0, ahead: x.from > day() }), on = (d) => `${+d.slice(8)} ${FULL[d.slice(5, 7) - 1]}`;
  if (/^\d{4}-\d\d$/.test(zoom)) return [0, 1, 2, 3, 4].slice(0, z.to.slice(8) > '28' ? 5 : 4).map((i) => { const x = zoomed(`${zoom}/${i}`), a = +x.from.slice(8); return made({ ...x, label: x.short || x.name, full: `${x.short ? '' : `${x.name}, `}${x.from < x.to ? `${a} to ` : ''}${on(x.to)}`, zoom: x.from > day() ? '' : `${zoom}/${i}` }); });
  const days = []; for (let d = z.from; d <= z.to; d = addDays(d, 1)) { const name = DAYS[new Date(`${d}T12:00`).getDay()]; days.push(made({ from: d, to: d, label: `${name.slice(0, 3)}<i>${+d.slice(8)}</i>`, full: `${name} ${on(d)}` })); }
  return days;
}
// The way back out, in the place of the choices above the chart.
const zoomBar = (view, more = '') => { const z = zoomed(zoom), up = z.up ? zoomed(z.up).name : { rotation: 'Rotation', month: 'Months', all: allName() }[view] || zoom.slice(0, 4); return `<div class="by out"><button data-zoom="${z.up}" aria-label="Back to ${up}">${icon('back')}${up}</button><b>${z.name}</b>${more}</div>`; };
const zoomsIn = (view) => { if (zoom && (view === 'week' || (zoom[0] === 'w') !== (view === 'rotation'))) zoom = ''; return !!zoom; };
function zoomTo(id) {
  const y = scrollY;
  zoom = id; show(false); scrollTo(0, y); // the stitches move from one chart to the next by themselves (flow.js)
  document.querySelector('.by [data-zoom],.by [aria-pressed=true]')?.focus({ preventScroll: true });
}
function calendarCloth() {
  const now = new Date(), left = unsigned().length, long = longView(), lastYear = hasTarget() && cases.some((c) => counts(c) && c.date.startsWith(String(now.getFullYear() - 1)));
  const view = calendar === 'week' || (!calendar && long === 'month') ? 'week' : calendar === 'last' && lastYear ? 'last' : long, plainView = view === 'week' || view === 'month', deep = zoomsIn(view);
  const kinds = heatKinds(), pages = kinds.map((k) => (deep ? zoomCloth(k, view) : plainView ? plainCloth(view === 'week', k) : view === 'rotation' ? rotationCloth(k) : yearCloth(view === 'last' ? 1 : 0, k))), { head, pace } = plainView ? {} : view === 'rotation' ? rotationHead() : yearHead(view === 'last' ? 1 : 0);
  if (!kinds.includes(heatKind)) heatKind = kinds[0];
  const tabs = [['week', 'Week'], ...(lastYear ? [['last', `${thisYear() - 1}`]] : []), [long, { year: `${thisYear()}`, rotation: 'Rotation', month: 'Months' }[long]]], shape = deep ? (zoom.length === 7 ? 'rotation' : 'span') : { week: 'days', month: 'months', rotation: 'rotation' }[view] || 'year12';
  const name = { procedure: view === 'year' || view === 'last' ? (kinds.length > 1 ? 'Procedures' : 'Procedures assisted or performed') : 'Procedures', clerked: 'Clerkships' }, tag = (k) => `<svg viewBox="0 0 12 12" aria-hidden="true">${cross(6, 6, k === 'procedure' ? 'op' : 'cl')}</svg>${name[k]}`;
  return `<p class="sum">${head || `<b>${cases.length}</b> ${cases.length === 1 ? 'case' : 'cases'}`}${left ? `, <button data-go="cases"><b>${left}</b> not signed</button>` : cases.length && cases.every((c) => c.sign || verified(c)) ? ', all signed' : ''}</p>${pace ? `<p class="pace">${pace}</p>` : ''}
    ${deep ? zoomBar(view, '<span id="side"></span>') : `<div class="by" role="group" aria-label="Show cases by">${tabs.map(([k, t]) => `<button data-cal="${k}" aria-pressed="${view === k}">${t}</button>`).join('')}<span id="side"></span></div>`}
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
function zoomCloth(kind, view) {
  const cols = zoomCols(kind, view), weeks = zoom.length === 7;
  return { ...(weeks ? lineCloth(cols, 0, 4, 18, 5.6, kind) : lineCloth(cols, 0, 2, 20, 6.3, kind)), n: cols.length, side: kindCount(cols.reduce((a, c) => a + c.list.length, 0), kind) };
}
function yearCloth(back, kind) {
  const { t, cols } = yearCols(back, kind), min = kind === 'procedure' ? t.month : 0;
  return { ...lineCloth(cols, min, 2, 13, 4.3, kind), n: 12, side: least(min) || count(cols.reduce((a, c) => a + c.list.length, 0)) };
}
const thisYear = () => new Date().getFullYear();
// Written short, and read out in full.
const outOf = (done, n, when) => `<span aria-hidden="true"><b>${done}</b>/${n}</span><span class="sr">${done} of ${n} ${when}</span>`;
function yearHead(back) {
  const { y, t, cols } = yearCols(back, 'procedure'), done = cols.reduce((a, c) => a + c.list.length, 0), months = cols.filter((c) => c.min).length;
  const when = `in ${y}`;
  return { head: months ? outOf(done, Math.round(target.n / t.span * months), when) : `<b>${done}</b> ${when}`, pace: back ? '' : paceText() };
}
function rotationCloth(kind) {
  const { min, cols } = rotationCols(kind);
  return { ...lineCloth(cols, min, 3, 20, 6.3, kind), n: cols.length, side: least(min) };
}
function rotationHead() {
  const { past } = rotationCols('procedure'), goals = once(deptGoals()), need = goals.reduce((a, g) => a + g.n, 0), done = goals.reduce((a, g) => a + Math.min(g.done, g.n), 0), weeks = (department().weeks || ROTATION) - past;
  return { head: outOf(done, need, 'this rotation'), pace: done >= need ? 'Every rotation goal is done.' : `${need - done} to go${weeks > 1 ? `, with ${weeks} weeks left` : weeks === 1 ? ' in the last week' : ''}.` };
}
// Without a minimum the cloth grows upwards to make room. Past its limit, one stitch stands for a few cases and the page says so.
function plainCloth(weekly, kind) {
  const now = new Date(), [ACROSS, LEAST, MOST, STEP] = weekly ? [2, 3, 8, 20] : [3, 4, 8, 17];
  const cols = [...Array(weekly ? 7 : 6)].map((_, i) => {
    const d = weekly ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i) : new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const list = cases.filter((c) => c.kind === kind && (weekly ? c.date === day(d) : c.date.startsWith(day(d).slice(0, 7)))), n = list.length;
    return { zoom: weekly ? '' : day(d).slice(0, 7), label: weekly ? (i === 6 ? 'Today' : DAYS[d.getDay()].slice(0, 3)) : MON[d.getMonth()], full: weekly ? `${DAYS[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}` : `${FULL[d.getMonth()]} ${d.getFullYear()}`, n, list };
  });
  const top = Math.max(...cols.map((x) => x.n)), each = Math.max(1, Math.ceil(top / (ACROSS * MOST))), rows = Math.max(LEAST, Math.ceil(top / each / ACROSS));
  const say = (x) => `${x.full}: ${kindCount(x.n, kind)}`;
  const w = weekly ? 46 : 52, edge = (w - (ACROSS - 1) * STEP) / 2;
  const bars = cols.map((x) => {
    const all = Math.ceil(x.n / each);
    return `<button ${opens(x)} data-month="${say(x)}" aria-label="${say(x)}"><svg viewBox="0 0 ${w} ${rows * STEP}"${stands('heat', shared(x.list, each, all))} aria-hidden="true">${[...Array(Math.max(all, ACROSS * LEAST))].map((_, k) => {
      const cx = edge + (k % ACROSS) * STEP, cy = (rows - Math.floor(k / ACROSS)) * STEP - STEP / 2;
      return k < all ? cross(cx, cy, kind === 'procedure' ? 'op' : 'cl', weekly ? 6.3 : 5.5) : `<circle cx="${cx}" cy="${cy}" r="1.3"/>`;
    }).join('')}</svg>${x.label}<b>${x.n}</b></button>`;
  }).join('');
  return { bars, each, n: cols.length, side: count(cols.reduce((a, x) => a + x.n, 0)) };
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ---------- search ---------- */
// British and American spellings are brought to one form, in what is typed and in what is searched: haematoma and hematoma, tumour and tumor.
const spelt = (s) => plain(s).replace(/ae|oe/g, 'e').replace(/ou/g, 'o').replace(/z/g, 's');
const deptOf = (q) => (q.length < 4 ? '' : FIELDS.find((f) => [f.name, ...f.also.split(', ')].some((n) => n.toLowerCase().startsWith(q)))?.key || '');
const MONTH_WORD = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/;
// What a search asks for: a list of things that all have to be in a case, in any order. Each can be met in a few ways.
// A short form that surgeons use, such as VP shunt, also finds the procedure by its full name (SAID in batch.js).
function searchFor(text) {
  const q = text.trim().toLowerCase(); if (!q) return [];
  if (deptOf(q)) return [{ dept: deptOf(q), say: [spelt(q)] }];
  const t = q.split(/\s+/), out = [], at = t.findIndex((w, i) => MONTH_WORD.test(w) && FULL.some((m) => m.toLowerCase().startsWith(w)) && (/^\d{1,4}$/.test(t[i + 1]) || /^\d{1,2}$/.test(t[i - 1])));
  // "Dec 2026" and "4 Dec" are dates. On its own, "dec" could be the start of any word.
  if (at >= 0) { const d = /^\d{1,2}$/.test(t[at - 1]) ? +t[at - 1] : 0, y = /^\d{1,4}$/.test(t[at + 1]) ? t[at + 1] : ''; out.push({ month: FULL.findIndex((m) => m.toLowerCase().startsWith(t[at].slice(0, 3))) + 1, d, y }); t.splice(d ? at - 1 : at, 1 + !!d + !!y); }
  for (let i = 0; i < t.length;) {
    let n = Math.min(4, t.length - i), full = []; const key = () => plain(t.slice(i, i + n).join(' '));
    for (; n > 1; n--) if ((full = SAID[key()] ? [SAID[key()]] : i + n === t.length ? [...new Set(Object.keys(SAID).filter((k) => k.startsWith(key())).map((k) => SAID[k]))] : []).length) break;
    if (n === 1) full = SAID[key()] ? [SAID[key()]] : i + 1 === t.length && key().length > 1 ? [...new Set(Object.keys(SAID).filter((k) => k.startsWith(`${key()} `)).map((k) => SAID[k]))] : [];
    const own = t.slice(i, i + n); out.push({ say: full.length ? [spelt(own.join(' ')), ...full.map(spelt)] : own.map(spelt), dept: n === 1 ? deptOf(own[0]) : '' }); i += n;
  }
  return out.filter((x) => x.month || x.say[0]);
}
const caseText = new WeakMap(); // the words of each case, made once
function textOf(c) {
  if (!caseText.has(c)) { const s = spelt([c.proc, c.dx, c.ind, c.sup, c.sign?.name, c.sub?.by, c.group, c.rotation, c.notes, c.setting, c.setting === 'EMD' ? 'casualty' : '', ...Object.values(c.own || {}), nice(c.date), FULL[c.date.slice(5, 7) - 1], c.kind === 'clerked' ? 'clerkship' : 'procedure'].join(' ')); caseText.set(c, [` ${s} `, ` ${spelt(c.hospital)} `]); }
  return caseText.get(c);
}
// One or two letters have to begin a word, and a number has to be a whole one. Anything longer may be inside a word: "dural" finds subdural.
const hasWord = (text, w) => text.includes(/^\d{1,3}$/.test(w) ? ` ${w} ` : w.length < 3 ? ` ${w}` : w);
// The cases that fit the search and the filters. A department's name finds all of its cases, and not everything logged at a hospital with that word in its name.
function caseHits() {
  const all = searchFor(search), q = search.trim().toLowerCase(), name = q.includes(' ') && !deptOf(q) ? spelt(q) : '', fits = (c) => { const [text, place] = textOf(c); return (name && place.includes(name)) || all.every((x) => (x.month ? +c.date.slice(5, 7) === x.month && (!x.d || +c.date.slice(8) === x.d) && (!x.y || c.date.startsWith(x.y) || (!x.d && +x.y === +c.date.slice(8))) : (x.dept ? specialty(c) === x.dept : x.say.some((w) => hasWord(place, w))) || x.say.some((w) => hasWord(text, w)))); };
  return sorted().filter((c) => (!filter.kind || c.kind === filter.kind) && (!filter.proc || skillKey(c) === filter.proc) && fits(c));
}
function caseList() {
  const hit = caseHits();
  if (!hit.length) return emptyList('<p class="mute">No cases match.</p>');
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
  if (location.hash === '#test') { history.replaceState(null, '', '#home'); setTimeout(askCode); }
  const at = location.hash.slice(1).replace(/^(more|account)$/, 'profile').replace(/^reports$/, 'export').replace(/^required$/, 'aim');
  // A case from a colleague, opened by the phone's own camera. Somebody new sets up their logbook first.
  if (at.startsWith('take-')) { history.replaceState(null, '', me ? '#home' : '#'); if (me && readTake(at)) return takeCase(at); if (me) toast('This code is not a case from STITCH.'); else try { sessionStorage.setItem('take', at); } catch (e) { /* it can be scanned again */ } return show(focus); }
  if (SRV && at.startsWith('scan-')) { history.replaceState(null, '', '#inbox'); return claim(at); }
  if (!['format', 'field'].includes(at)) editing = null;
  const open = SRV && (['hub', 'inbox', 'people', 'verify', 'evaluation'].includes(at) || (me && at === 'send') || (at === 'mysign' && signerPlaces().length) || (editing && ['format', 'field'].includes(at))) ? at : '';
  const first = onboarding(at); // the first-run and sign-in screens, or ''
  if (first === null) return;
  if (at !== 'inbox') review = null; if (at !== 'people') openPerson = null; if (at !== 'hub') { hub.info = null; hub.sure = false; } if (at !== 'verify') receipt = null;
  const v = first ? 'onboard' : open || (!me ? 'hub' : ['cases', 'log', 'progress', 'profile', ...Object.keys(PAGES), 'post', 'sign', 'goal', 'target', 'volumes', 'badges', 'badge', 'recap', 'after', ...(wide() ? Object.keys(WEB) : [])].includes(at) ? at : 'home');
  if (v !== 'cases') openCase = null; if (v !== 'after') asked30 = null;
  if (['home', 'progress', 'profile', 'aim', 'goals'].includes(v)) cameFrom = v;
  if (!first) keepBadges();
  if (!first && me) { let t = ''; try { t = sessionStorage.getItem('take'); sessionStorage.removeItem('take'); } catch (e) { /* nothing was handed over */ } if (t) return takeCase(t); }
  if (v === 'log' && !form) form = blank();
  if (v !== 'target') targetForm = null; else if (!targetForm) { history.replaceState(null, '', '#profile'); return show(focus); }
  if (v !== 'volumes') volForm = null; else if (!volForm) { history.replaceState(null, '', '#profile'); return show(focus); }
  if (v !== 'field') fieldForm = null; else if (!fieldForm) { history.replaceState(null, '', '#format'); return show(focus); }
  if (v !== 'goal') goalForm = null; else if (!goalForm) { history.replaceState(null, '', '#profile'); return show(focus); }
  if (v === 'mysign') signing = signing || freshPad('hub'); else if (v !== 'sign' && v !== 'meeting') signing = null; else if (!signing && v === 'sign') signing = { step: 1, ids: new Set() };
  // On a computer, whoever signs for others has that list in the menu, also without a logbook of their own.
  const signs = SRV && session && wide(), menu = { '#inbox': signs && canSign(), '#people': signs && !!runs(), '#hub': signs && !me };
  document.querySelectorAll('#nav .signs').forEach((a) => { a.hidden = !menu[a.hash]; }); document.querySelector('.navn').textContent = inbox?.waiting.length || '';
  $('nav').hidden = (!me && !signs) || !!first;
  document.querySelectorAll('#nav a').forEach((a) => (a.hash === '#' + (v === 'evaluation' ? 'inbox' : editing ? 'people' : ['hub', 'mysign'].includes(v) ? (me ? 'profile' : 'hub') : v === 'sign' || v === 'send' ? 'cases' : ['goal', 'target', 'volumes', 'badges', 'badge', 'recap', 'notices', 'after'].includes(v) && ['home', 'progress'].includes(cameFrom) ? cameFrom : ['goal', 'target', 'volumes', 'badges', 'badge', 'recap', 'post', ...Object.keys(PAGES)].includes(v) ? 'profile' : v === 'after' ? 'home' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (v !== 'home') zoom = ''; if (v !== 'recap') { recapSewn = ''; recapBack(); } if (v !== 'cases') tied = false;
  document.body.className = first ? `ob ob-${first}${cameBack(first) ? ' isback' : ''}` : !me ? `solo ${v}` : v === 'log' ? 'logging' : v === 'cases' && !openCase && (unsigned().length || tiedOff()) ? 'cases tosign' : v;
  document.body.classList.toggle('faces', v === 'sign' && !!signing?.turned && signing.step === 2);
  $('title').textContent = { ...WEB, home: 'Home', cases: 'Cases', progress: 'Progress', profile: 'Profile', ...PAGES, aim: v === 'aim' ? aimTitle() : '', field: fieldForm?.id ? 'Edit field' : 'Add a field', badges: 'Badges', badge: 'Badge', recap: 'Share', after: 'After 30 days', post: 'Your post', sign: 'Sign-off', target: 'Exam target', volumes: 'Your numbers', goal: goalForm?.id ? 'Edit goal' : 'Set a goal', hub: 'Institution', inbox: 'Sign off', people: 'People', mysign: 'Your signature', evaluation: 'Evaluation', send: 'Sign-off', verify: 'Check a sign-off', log: form && `${form.id ? 'Edit' : 'New'} ${form.kind === 'procedure' ? 'procedure' : 'clerkship'}` }[v] || '';
  placeStitch();
  document.documentElement.style.setProperty('--tissue', `url(tissue/${tissueOf(me)}-tile.png)`);
  const place = me && (me.hospital.match(/\(([^()]+)\)$/)?.[1] || me.hospital);
  $('who').innerHTML = !me ? '' : v === 'field' ? '<button class="patch" data-go="format">Cancel</button>' : ['goal', 'target', 'volumes'].includes(v) ? `<button class="patch" data-go="${cameFrom}">Cancel</button>` : v === 'after' ? `<button class="patch" data-go="home">Close</button>` : v === 'profile' && !held() ? bell() : v === 'notices' ? '<button class="patch" data-go="alerts">Settings</button>' : v === 'log' ? `<button class="patch" ${form.id ? 'data-do="clearform">Cancel' : 'data-go="home">Close'}</button>`
    : `${['home', 'cases', 'progress', 'profile'].includes(v) && !openCase ? bell() : ''}<button class="patch mine ${tester ? 'trial' : ''}" ${held() ? 'data-acc="open" aria-haspopup="dialog"' : 'data-go="profile"'} aria-label="Your profile: ${tester ? 'test, ' : ''}${esc(me.hospital)}, ${esc(levelText(me))}"><b>${tester ? 'Test · ' : ''}${esc(place)}</b><span>${me.level === 'registrar' ? 'Registrar or GP' : me.level === 'resident' && me.year ? `Resident, year ${me.year}` : LEVELS[me.level]}</span></button>`;
  $('testbar').hidden = !(held() && !me); $('testname').textContent = tester ? 'Test account: new user' : 'My logbook';
  liftOff();
  $('main').innerHTML = wide() ? deskView(v, first) : first ? screens[first]() : openCase ? views.case(openCase) : (views[v] || iViews[v])();
  countLeft(); grow(); tickCount(); if (v === 'inbox') evCount(); drawBar(); showHeat(heatKind); if (v === 'progress') progressDrawn(); if (v === 'badge') badgeDrawn(); if (v === 'recap') recapDrawn(); threads();
  if (wide()) deskDrawn(v, first);
  if (focus) { loadFor(v); if (!wide() || !deskStays(v)) scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
  land(first ? '' : [v, v === 'progress' && angle + single, openCase, form?.kind].join()); drawnNow();
}
function go(v) { if (location.hash === '#' + v) show(); else location.hash = v; }

/* ---------- the case form ---------- */
function blank() {
  const last = [...cases].sort((a, b) => b.made - a.made)[0] || {};
  return { id: '', kind: 'procedure', proc: '', group: '', list: '', size: '', role: '', dx: '', ind: '', age: '', sex: '', urgency: '', setting: '', date: day(), dateSet: false, sup: '', hospital: me.hospital || last.hospital || '', rotation: me.rotation || last.rotation || '', notes: '', own: {} };
}
let draftTimer;
// One case is written at a time (form). Whatever was being written when another one is opened is put aside with everything in it, and
// Home has a line for each. Nothing that was typed goes away until it is saved, or cleared by the person.
const ASIDE_MOST = 12;
function begunForm(f) {
  if (!f) return false;
  if (f.laid) { const x = laid.find((y) => y.id === f.laid); if (x) return JSON.stringify(laidTidy({ ...f, own: ownFor(f), id: x.id, made: x.made })) !== JSON.stringify(x) || !!f.line; }
  if (!f.id) return !!(f.proc || [f.dx, f.ind, f.notes, f.line].some((v) => String(v || '').trim()));
  const c = cases.find((x) => x.id === f.id); if (!c) return false;
  const now = { ...f, own: ownFor(f) }; return !sameCase(c, now) || String(c.notes || '').trim() !== String(f.notes || '').trim();
}
const openForms = () => [form, ...aside].filter(begunForm);
const keepAside = () => Store.set('aside', aside).catch(() => {});
function startForm(next) {
  if (form && form !== next && begunForm(form)) aside = [form, ...aside.filter((f) => f !== form && !(form.id && f.id === form.id))].slice(0, ASIDE_MOST);
  aside = aside.filter((f) => f !== next); form = next; keepAside(); keepDraft(); lastDesk = '';
}
function backTo(f) { startForm(f); if (location.hash === '#log') show(); else go('log'); }
// "Log a case" is always for a new one. A new case that was begun before is carried on with.
function newCase() { if (!form || form.id || form.laid) startForm(aside.find((f) => !f.id && !f.laid) || blank()); go('log'); }
function editCase(id) {
  const left = openForms().find((f) => f.id === id), again = () => ({ ...blank(), ...cases.find((c) => c.id === id), dateSet: true });
  backTo(left || again());
  if (left) toast('Your unsaved changes are still here', 'Start over', () => { form = null; aside = aside.filter((f) => f !== left); backTo(again()); });
}
const putAside = (f) => { if (f && begunForm(f)) toast('A new case is started', 'Back to the unfinished one', () => backTo(f)); };
function useProc(c) {
  // The setting is carried over from last time. The role is always chosen afresh.
  if (form.proc !== c.proc) form.approach = '';
  Object.assign(form, { proc: c.proc, group: c.group, list: c.list, size: c.size, setting: form.setting || c.setting });
  keepDraft();
  const y = scrollY; show(false); scrollTo(0, y);
}
// Text boxes grow with what is typed.
function grow() { document.querySelectorAll('#case textarea,#gradeform textarea').forEach((t) => { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = `${t.scrollHeight}px`; }); }
function keepDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(() => Store.set('draft', form).catch(() => {}), 250); }
function dropDraft() { clearTimeout(draftTimer); form = null; return Store.set('draft', null).catch(() => {}); }

// A message and its field belong together: a screen reader reads the message with the field, until the field is changed.
function unmark(box) {
  box.querySelector('.err')?.remove();
  [box, ...box.querySelectorAll('[aria-invalid]')].forEach((t) => { if (!t.hasAttribute('aria-invalid')) return; t.removeAttribute('aria-invalid'); const d = (t.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && !x.startsWith('err-')).join(' '); if (d) t.setAttribute('aria-describedby', d); else t.removeAttribute('aria-describedby'); });
}
addEventListener('input', (e) => { const box = e.target.closest?.('[data-f]'); if (box?.matches('[aria-invalid],:has([aria-invalid])')) unmark(box); }, true);
function mark(root, errors) {
  root.querySelectorAll('.err').forEach((e) => e.remove()); root.querySelectorAll('[data-f]').forEach(unmark);
  let first;
  Object.entries(errors).forEach(([k, msg]) => {
    const box = root.querySelector(`[data-f="${k}"]`);
    if (!box) return;
    box.append(Object.assign(document.createElement('p'), { className: 'err', id: `err-${k}`, textContent: msg }));
    const to = box.matches('[role=radiogroup]') ? box : box.querySelector('[role=radiogroup]') || box.querySelector('input:not([type=hidden]),textarea,select');
    if (to) { to.setAttribute('aria-invalid', 'true'); to.setAttribute('aria-describedby', `${to.getAttribute('aria-describedby') || ''} err-${k}`.trim()); }
    first = first || box;
    const d = box.closest('details'); if (d) d.open = true;
  });
  if (first) { first.scrollIntoView({ block: 'center' }); first.querySelector('input,button,textarea')?.focus({ preventScroll: true }); if (root.id === 'case') askHoles(); }
  return !first;
}

// The fields in the order of the form. The date, place and notes start out fine, so they only take a spot when they need fixing.
const fieldOrder = (f, left) => (f.kind === 'procedure' ? ['proc', 'dx', 'ind', 'own', 'role', 'urgency', 'size', 'age', 'sex', 'setting'] : ['dx', 'own', 'age', 'sex', 'setting']).filter(asks).flatMap((k) => (k === 'own' ? ownOf(f.kind).filter((d) => d.need || left[`own-${d.id}`]).map((d) => `own-${d.id}`) : k)).concat(['date', 'hospital', 'rotation', 'notes'].filter((k) => left[k]));
// What still has to be filled in or fixed, by field.
function problems(f, whole) {
  if (planned(f) && !whole) return laidProblems(f);
  const e = {}, op = f.kind === 'procedure', has = (k) => !asks(k) || String(f[k] || '').trim();
  if (op && !f.proc) e.proc = 'Choose a procedure.';
  if (op && !f.role) e.role = 'Choose your part.';
  if (!has('dx')) e.dx = 'Enter the diagnosis.';
  if (op && !has('ind')) e.ind = 'Enter the indication.';
  if (!has('age')) e.age = 'Choose an age group.';
  if (!has('sex')) e.sex = 'Choose the patient’s sex.';
  if (op && !has('urgency')) e.urgency = 'Choose elective or emergency.';
  if (op && !has('size')) e.size = 'Choose major or minor.';
  if (!has('setting')) e.setting = 'Choose the setting.';
  if (!/^\d{4}-\d\d-\d\d$/.test(f.date)) e.date = 'Enter the date.'; else if (f.date > day() && !planned(f)) e.date = 'The date cannot be in the future.';
  if (!has('hospital')) e.hospital = 'Enter the hospital.';
  if (!has('rotation')) e.rotation = 'Enter your firm.';
  ['dx', 'ind', 'notes'].forEach((k) => { if ((op || k !== 'ind') && asks(k) && looksPrivate(f[k])) e[k] = 'This looks like a phone or hospital number. Please remove it.'; });
  ownProblems(f, e);
  return e;
}
function countLeft() {
  if (!$('togo')) return;
  if (wide()) return deskCount();
  // One stitch for each field, in the order they appear, so a gap in the line points to the field that is missing.
  const n = Object.keys(problems(form)).length, left = problems(form, true); laidWords();
  const order = fieldOrder(form, left);
  $('togo').textContent = n ? `${n} ${n === 1 ? 'field' : 'fields'} to go` : planned(form) ? 'Ready to lay out' : 'Ready to save';
  $('seam').innerHTML = stitches(order.map((k) => !left[k])); sewNew($('seam').querySelectorAll('svg>:not(.cut)'), order.map((k) => !left[k]));
}
// The stitch of a field that has just been filled in is sewn, one arm after the other. The ones that were there stay as they are.
let seamWas = null;
function sewNew(marks, sewn) {
  const was = seamWas; seamWas = { id: form.id, kind: form.kind, sewn };
  if (!was || was.id !== form.id || was.kind !== form.kind || was.sewn.length !== sewn.length) return;
  sewn.forEach((yes, i) => { if (yes && !was.sewn[i]) { marks[i].setAttribute('pathLength', 1); marks[i].classList.add('sewing'); } });
}
// The same for a box or a choice that has just been ticked.
document.addEventListener('change', (e) => { const t = e.target; const x = /^(radio|checkbox)$/.test(t.type) && t.checked && t.nextElementSibling; if (x) { x.classList.add('sewing'); setTimeout(() => x.classList.remove('sewing'), 400); } });

async function saveCase(sure) {
  if (sayLeft()) return sayFill();
  const f = form;
  ['dx', 'ind', 'sup', 'hospital', 'rotation', 'notes'].forEach((k) => { f[k] = String(f[k] || '').trim(); });
  ['dx', 'ind'].forEach((k) => { f[k] = f[k].replace(/\s*\n\s*/g, ' '); });
  if (!f.id && !f.dateSet) f.date = day();
  if (planned(f)) return layOut();
  if (!mark($('case'), problems(f))) return;
  const old = cases.find((c) => c.id === f.id);
  const c = clean({ ...f, own: ownFor(f), id: f.id || (f.laid && !cases.some((x) => x.id === f.laid) ? f.laid : uid()), made: old ? old.made : Date.now(), sign: null, sub: null, after: old?.after });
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
  const had = new Set(earned().map((x) => x.id));
  try { await Store.put(c); } catch (x) { return failed(x); }
  cases = cases.filter((x) => x.id !== c.id).concat(c);
  laidDone(f); await dropDraft(); if (old) { aside = aside.filter((f) => f.id !== c.id); keepAside(); }
  if (!old && navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  search = ''; heatKind = c.kind; sewnNow = c;
  go(wide() ? deskSaved(old, c) : old ? 'cases' : 'home');
  if (!old && tellBadge(had)) return;
  const first = !old && savedWords(c); if (first) return toast(...first);
  const said2 = `Case saved${old ? '' : trayHint()}`;
  toast((old?.sign && !c.sign) || (verified(old || {}) && !c.sub) ? 'Changes saved. This case needs signing again.' : old ? 'Changes saved' : c.kind === 'procedure' && c.role === 1 && hasTarget() ? 'Case saved. Observed cases do not count towards your exam.' : said2, ...(old || said2 !== 'Case saved' ? [] : ['Hand to a colleague', () => openHand(c.id)]));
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
  const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), one = (v, a) => (a.includes(v) ? v : ''); // empty when the logbook does not ask for it
  const op = c.kind !== 'clerked';
  if (!c || typeof c.id !== 'string' || !/^[\w-]{1,64}$/.test(c.id) || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(c.date)) throw new Error('Not a logbook case');
  const out = { id: c.id, made: +c.made || Date.now(), kind: op ? 'procedure' : 'clerked', date: c.date, dx: s(c.dx, 200), age: one(c.age, AGES), sex: one(c.sex, ['Male', 'Female']), setting: one(c.setting, SETTINGS), hospital: s(c.hospital, 100), rotation: s(c.rotation, 80), sup: s(c.sup, 80), notes: s(c.notes, 2000) };
  if (op) Object.assign(out, { proc: s(c.proc, 120), group: s(c.group, 60) || 'Other', list: LISTS[c.list] ? c.list : '', size: one(c.size, ['Major', 'Minor']), role: Math.min(5, Math.max(1, Math.round(+c.role) || 1)), ind: s(c.ind, 200), urgency: one(c.urgency, ['Elective', 'Emergency']) });
  if (op) Object.assign(out, cleanDetails(c, out));
  const own = cleanOwn(c.own); if (Object.keys(own).length) out.own = own;
  if (c.example) out.example = true;
  const sign = cleanSign(c.sign); if (sign) out.sign = sign;
  const after = cleanAfter(c.after); if (after && op) out.after = after;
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
  const d = $('picker'); pointed = ''; pointing = false;
  d.innerHTML = `<div class="ph"><div class="top"><h2 id="pickTitle" tabindex="-1" autofocus>Choose a procedure</h2><button class="patch" data-do="closepick">Close</button></div>
    <input id="psearch" type="search" aria-label="Search procedures" placeholder="Search all specialties, or type your own" autocomplete="off" maxlength="120"></div><div class="pb" id="popts"></div>`;
  drawPicker();
  d.showModal();
}
function drawPicker(typed = $('psearch').value.trim()) {
  const words = plain(typed).split(' ').filter(Boolean), { parts, seen, rest } = pickerParts();
  const own = [...new Set(cases.filter((c) => c.group === 'Other').map((c) => c.proc))];
  const count = new Map(me.level === 'intern' ? needs(cases).map((n) => [`${n.group}|${n.name}`, `${Math.min(n.done, n.need)} of ${n.need}`]) : []);
  const row = (attr, name, sub = '', side = '') => `<button class="r" ${attr}><span class="lab">${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side ? `<span class="done">${side}</span>` : ''}${form.proc === name && !side ? icon('tick') : ''}</button>`;
  const item = (p, sub) => row(`data-pick="${p.at}" data-name="${esc(p.name)}"`, p.name, sub, p.at.startsWith('intern.') ? count.get(`${p.g}|${p.name}`) : '');
  const add = typed ? card(row(`data-pick="own" data-name="${esc(typed)}"`, `Add “${typed}” as your own`), 'Not in the list?') : '';
  if (!words.length && pointing && !wide()) { $('popts').innerHTML = pointPage(); return; }
  if (!words.length && pointed) { $('popts').innerHTML = (wide() ? '' : pointRow()) + pointedList({ parts, seen, rest }, item); return; }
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
  $('popts').innerHTML = (wide() ? '' : pointRow()) + (favs.length ? card(favs.map((c, i) => row(`data-fav="${i}"`, c.proc)).join(''), 'Your most used') : '') + parts.slice(0, 1).map(sect).join('')
    + (own.length ? card(own.map((n) => row(`data-pick="own" data-name="${esc(n)}"`, n)).join(''), 'Your own') : '') + parts.slice(1).map(sect).join('')
    + `<section class="part"><h2>Other specialties</h2>${rest.map((f) => `<details data-spec="${f.key}"><summary>${esc(f.name)}</summary></details>`).join('')}</section>`;
}
// A specialty in the list is filled in when it is opened.
document.addEventListener('toggle', (e) => {
  const k = e.target.dataset?.spec;
  if (k && e.target.open && e.target.children.length === 1) e.target.insertAdjacentHTML('beforeend', LISTS[k].groups.map((g, gi) => card(g.items.map((p, i) => `<button class="r" data-pick="${k}.${gi}.${i}" data-name="${esc(p.name)}"><span class="lab">${esc(p.name)}</span></button>`).join(''), g.name)).join(''));
}, true);
// What is saved for a procedure: picked from a list ("neuro.0.3") or typed by the person ("own").
function procAt(at, proc) {
  if (at === 'own') { const before = cases.find((c) => c.group === 'Other' && c.proc === proc); return { proc, group: 'Other', list: '', size: before ? before.size : '' }; }
  let [list, g, i] = at.split('.');
  // For an intern, a procedure with a required number always counts towards it, wherever it was picked from.
  if (me.level === 'intern' && list !== 'intern') {
    const has = LISTS.intern.groups.map((x, n) => [n, x.items.findIndex((p) => p.name === proc)]).filter((x) => x[1] >= 0);
    if (has.length) { const best = has.find((x) => LISTS.intern.groups[x[0]].name === LISTS[list].label) || has[0]; list = 'intern'; [g, i] = best; }
  }
  const grp = LISTS[list].groups[g];
  return { proc, group: grp.name, list, size: grp.items[i].size };
}
function pick(b) {
  Object.assign(form, procAt(b.dataset.pick, b.dataset.name));
  $('picker').close();
  keepDraft();
  const y = scrollY; show(false); scrollTo(0, y); nextField();
}
// Once the procedure is chosen, the cursor waits in the next empty line.
const nextField = () => $(['dx', 'ind'].find((k) => asks(k) && !form[k]) || 'proc').focus({ preventScroll: true });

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

const resetPdf = () => { const b = document.querySelector('[data-do=pdf]'); b.blob = null; b.textContent = 'Create PDF'; $('many').innerHTML = rangeSum(); };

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
      if (wide() && !phone) { b.disabled = false; b.textContent = 'Save PDF'; return actions.pdf(b); } // a computer needs no share sheet
      toast('Your PDF is ready to save or share.');
    } catch (e) { console.error(e); b.textContent = 'Create PDF'; toast('The PDF could not be created. Please try again.'); }
    b.disabled = false;
  },
  async backup() {
    const data = { app: 'surgical-logbook', version: 1, ...(tester && { test: true }), saved: new Date().toISOString(), profile: me, posts, goals, target, volumes, badges: kept, alerts, reviews, format, ...(laid.length && { laid }), cases };
    try {
      if (!(await deliver(new Blob([JSON.stringify(data)], { type: 'application/json' }), `logbook-backup-${day()}.json`))) return;
      lastBackup = Date.now(); savedAs = asNow(); await Store.set('backup', lastBackup); show(false); toast('Backup file created');
    } catch (e) { console.error(e); toast('The backup was not saved.'); }
  },
  invite() { return invite(); },
  more() { shown += 50; $('list').innerHTML = caseList(); },
  async clearform() { const was = form, lost = begunForm(was); await dropDraft(); const undo = () => { if (form && !begunForm(form)) form = null; backTo(was); }; if (was.id) { if (wide()) openCase = was.id; go('cases'); if (lost) toast('Changes dropped', 'Undo', undo); return; } lastDesk = ''; show(); if (lost) toast('Form cleared', 'Undo', undo); },
  askclear() { $('confirm').showModal(); },
  keep() { $('confirm').close(); },
  async clear() { $('confirm').close(); await actions.clearform(); },
  sign() { startSign(); },
  target() { openTarget(); },
  droptarget() { return dropTarget(); },
  dropgoal() { return dropGoal(); },
  totop() { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  signnext() { if (SRV && trains().length) return openSend([...signing.ids], 'sign'); signing.step = 2; signing.chose = true; guessSigner(); show(); },
  signback() { if (signing.back && !signing.chose) go(signing.back); else if (signing.single) { openCase = [...signing.ids][0]; go('cases'); } else { signing.step = 1; show(); } },
  inkclear() { signing.ink = ''; drawInk(); },
  signwait() { $('others').close(); }, signall() { $('others').close(); return saveSign('all'); }, signthese() { $('others').close(); return saveSign('these'); },
  keepsign() { $('unsign').close(); },
  async unsignsave() { $('unsign').close(); await saveCase(true); },
  noproc() { filter.proc = ''; show(false); },
  closepick() { $('picker').close(); },
  async wipe() {
    if ($('sure').value.trim() !== 'DELETE') return toast('Type DELETE in the box first.');
    try { clearTimeout(draftTimer); await Store.wipe(); if (!tester && held()) { await dropTesters(); localStorage.removeItem(HELD); } cases = []; laid = []; posts = []; goals = []; target = null; volumes = {}; kept = cleanKept(); alerts = cleanAlerts(null); reviews = []; format = cleanFormat(null); batch = meet = null; calendar = ''; session = null; places = []; inbox = staff = null; me = form = lastBackup = null; aside = []; ob = {}; theme = ''; letters = true; groupBy = 'month'; try { localStorage.removeItem('logbook-theme'); } catch (x) { /* nothing stored */ } applyTheme(); go('home'); show(); toast('Everything was deleted'); } catch (e) { failed(e); }
  },
  async examples() { const x = examples(); try { await Store.put(x); cases = cases.concat(x); show(); } catch (e) { failed(e); } },
  async noexamples() { const x = cases.filter((c) => c.example); try { await Store.del(x.map((c) => c.id)); cases = cases.filter((c) => !c.example); show(); } catch (e) { failed(e); } },
};

async function readBackup(file) {
  const d = JSON.parse(await file.text());
  if (d.test && !tester) throw new Error('Not a backup of a real logbook');
  if (d.app !== 'surgical-logbook' || !Array.isArray(d.cases)) throw new Error('Not a backup');
  return { ...d, cases: d.cases.map(clean), profile: d.profile && (LEVELS[d.profile.level] || WAS[d.profile.level]) ? tidyPost(d.profile) : null, goals: cleanGoals(d.goals), target: cleanTarget(d.target), volumes: cleanVolumes(d.volumes), badges: cleanKept(d.badges), alerts: d.alerts ? cleanAlerts(d.alerts) : null, reviews: cleanReviews(d.reviews), laid: cleanLaid(d.laid), format: d.format ? cleanFormat(d.format) : null };
}
// Adds what is new and says how many cases that was. Nothing already on the phone is changed.
async function addBackup(d) {
  const have = new Set(cases.map((c) => c.id)), fresh = d.cases.filter((c) => !have.has(c.id));
  await Store.put(fresh);
  cases = cases.concat(fresh);
  const more = d.goals.filter((g) => !goals.some((x) => x.id === g.id));
  if (more.length) { goals = goals.concat(more).slice(0, 30); await Store.set('goals', goals); }
  if (d.reviews.some((r) => !reviews.some((x) => x.id === r.id))) { reviews = reviews.concat(d.reviews.filter((r) => !reviews.some((x) => x.id === r.id))); await Store.set('reviews', reviews); }
  const ahead = d.laid.filter((x) => ![...laid, ...cases].some((y) => y.id === x.id)); // one that was done since is a case with the same id
  if (ahead.length) { laid = laid.concat(ahead).slice(-LAID_MOST); await keepLaid(); }
  // A logbook without a format of its own takes the one in the file. Otherwise only the fields it does not know are added.
  if (d.format && formatSays() === 'Standard' && !Object.keys(format.print).length) await keepFormat(d.format); else if (d.format?.own.some((x) => !format.own.some((y) => y.id === x.id))) await keepFormat({ ...format, own: format.own.concat(d.format.own.filter((x) => !format.own.some((y) => y.id === x.id)).map((x) => ({ ...x, gone: true }))) });
  if (d.target && (!target || target.auto)) { target = d.target; await Store.set('target', target); }
  if (Object.keys(d.volumes).some((k) => !Object.hasOwn(volumes, k))) { volumes = { ...d.volumes, ...volumes }; await Store.set('volumes', volumes); }
  kept = mergeKept(kept, d.badges); await Store.set('badges', kept);
  if (!me && d.alerts) await keepAlerts(d.alerts);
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
// The ring around what is chosen is for people who move with the keyboard. A tap or a click shows none: in a line of text the cursor is enough.
const byTouch = (on) => document.documentElement.classList.toggle('touch', on);
byTouch(matchMedia('(pointer:coarse)').matches);
document.addEventListener('pointerdown', () => byTouch(true), true);
document.addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) byTouch(false); }, true);
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (zoom && e.target.closest('#nav a[href="#home"]')) zoomTo('');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'proc') openPicker();
  else if (d.ob) obClick(d.ob, d.v, b);
  else if (d.place) openPlaces(d.place);
  else if (d.pick) pick(b);
  else if (d.draft) backTo(openForms()[d.draft]);
  else if (d.go === 'log') { openCase = null; newCase(); }
  else if (d.go) { openCase = null; go(d.go); }
  else if (d.open) { openCase = d.open; go('cases'); }
  else if (d.fav) { $('picker').close(); useProc(favourites(4)[d.fav]); nextField(); }
  else if (d.filter) { filter[d.filter] = filter[d.filter] === d.v ? '' : d.v; shown = 50; document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', filter[x.dataset.filter] === x.dataset.v)); shuffle('#list>*', (x) => x.dataset.open || x.textContent, () => { $('list').innerHTML = caseList(); }); }
  else if (d.skill) { filter = { kind: '', proc: d.skill }; search = ''; openCase = null; go('cases'); }
  else if (d.zoom !== undefined) zoomTo(d.zoom);
  else if (d.month) toast(d.month);
  else if (d.heat) showHeat(d.heat, true);
  else if (d.cal) { calendar = ['week', 'last', 'all'].includes(d.cal) ? d.cal : 'long'; Store.set('calendar', calendar).catch(() => {}); show(false); document.querySelector(`[data-cal=${d.cal}]`).focus({ preventScroll: true }); }
  else if (d.min) detTime(+d.min);
  else if (d.acc) accClick(b);
  else if (d.vol) volClick(b);
  else if (d.goal) openGoal(d.goal);
  else if (d.more) { const n = $('gn'); n.value = Math.min(GOAL_MAX, Math.max(1, (Math.round(+n.value) || 0) + +d.more)); goalInput(n); }
  else if (d.signer) signBy(+d.signer);
  else if (d.unpost) { const was = posts; posts = posts.filter((_, i) => i !== +d.unpost); try { await Store.set('posts', posts); show(false); toast('Post removed. Its cases are still here.', 'Undo', async () => { posts = was; await Store.set('posts', posts); show(false); }); } catch (x) { posts = was; failed(x); } }
  else if (d.by) { groupBy = d.by; Store.set('groupBy', groupBy).catch(() => {}); show(false); document.querySelector('[data-by]').focus({ preventScroll: true }); }
  else if (d.sign) startSign([d.sign]);
  else if (d.unsign) removeSign(d.unsign);
  else if (d.leave) { signing.name = $('sname').value; signing.post = $('spost').value; signing.ids.delete(d.leave); const y = scrollY, at = signing, ink = at.ink, again = () => (at.turned ? show(false) : shuffle('.check,.sigline,#signform', (x) => x.id || x.querySelector('[data-leave]')?.dataset.leave, () => { show(false); scrollTo(0, y); })); again(); document.querySelector('.sigline summary')?.focus({ preventScroll: true });
    // Once it is back, a signature drawn without it no longer stands.
    toast('Left out. It stays unsigned.', 'Undo', () => { if (signing !== at || !$('signform')) return; at.name = $('sname').value; at.post = $('spost').value; if (at.ink !== ink) at.ink = ''; at.ids.add(d.leave); again(); }); }
  else if (d.tickall) { const t = [...document.querySelectorAll(`[data-g="${d.tickall}"]`)], on = !t.every((x) => x.checked), was = t.filter((x) => !x.checked); t.forEach((x) => { x.checked = on; signing.ids[on ? 'add' : 'delete'](x.dataset.tick); }); tickCount(); if (on) sewDown(was.map((x) => x.nextElementSibling)); }
  else if (d.edit) editCase(d.edit);
  else if (d.copy) { const c = cases.find((x) => x.id === d.copy), was = form; startForm({ ...blank(), ...c, id: '', made: 0, example: false, sign: null, sub: null, after: null, kind: 'procedure', proc: '', group: '', list: '', size: '', role: '', ind: '', notes: '', own: {}, ...NO_DETAILS, urgency: c.urgency || '', dateSet: true }); go('log'); putAside(was); }
  else if (d.del) {
    const c = cases.find((x) => x.id === d.del);
    try { await Store.del(c.id); } catch (x) { return failed(x); }
    if (pending(c)) { withdraw(c); delete c.sub; }
    cases = cases.filter((x) => x !== c); openCase = null; show();
    toast('Case deleted', 'Undo', async () => { try { await Store.put(c); cases.push(c); show(); } catch (x) { failed(x); } }, 20000);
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
  // A post that is finished is closed in front of you, with what it came to and what is still to be signed there.
  if (location.hash === '#name') go('profile'); else if (fresh && postCases(past[0]).length) { soon(sewShut); openPost(0); } else show();
  toast(fresh ? 'New post started' : 'Changes saved');
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.name === 'every' || t.name === 'time' || t.name.startsWith?.('alert-')) return alertInput(t);
  if (t.name === 'part') return pickRange(t.value);
  if (t.name === 'letters') { letters = t.value !== 'off'; Store.set('letters', letters ? '' : 'off').catch(failed); return; }
  if (t.name === 'theme') { theme = t.value; dyed(applyTheme); Store.set('theme', theme).catch(failed); try { localStorage.setItem('logbook-theme', theme); } catch (x) { /* the saved copy above is enough */ } return; }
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
  if (t.id === 'sayit') return sayInput(t);
  if (!t.closest('#case')) { t.closest('[data-f]')?.querySelector('.err')?.remove(); return; }
  if (t.dataset.own) return ownInput(t);
  if (t.dataset.det) return detInput(t);
  form[t.name] = t.name === 'role' ? +t.value : t.value;
  if (t.name === 'date') form.dateSet = true;
  t.closest('[data-f]')?.querySelector('.err')?.remove();
  if (t.name === 'role') $('roletip').textContent = roleTip(t.value);
  if (t.name === 'role' || t.name === 'size') redrawParts();
  if (t.tagName === 'TEXTAREA') grow();
  keepDraft(); countLeft();
  if (t.name === 'kind') { show(false); document.querySelector('[name=kind]:checked').focus(); }
});
$('nav').addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; openCase = null; filter.proc = ''; angle = ''; if (a.hash === '#log') { e.preventDefault(); newCase(); } else if (a.hash === location.hash) show(); });
addEventListener('hashchange', () => { show(); });
addEventListener('scroll', drawBar, { passive: true }); $('nav').addEventListener('scroll', placeStitch, { passive: true });
// The menu has one stitch, at the page that is open: it floats over the name on a phone, and sits on the thread in a wide window.
function placeStitch() {
  const wide = document.documentElement.classList, a = document.querySelector(`#nav [aria-current]${wide.contains('narrow') ? ':not(.plus)' : ''}`), r = a?.getBoundingClientRect(); if (r && !r.width) return;
  $('nav').style.setProperty('--at', !r ? '-40px' : `${wide.contains('desk') ? r.top + r.height / 2 : r.left + r.width / 2}px`);
}
if (window.ResizeObserver) new ResizeObserver(placeStitch).observe($('nav'));
addEventListener('resize', drawBar);

(async () => {
  try {
    await Store.open();
    if (tester) await fillTester();
    [cases, me, lastBackup, form, theme, groupBy, posts, session, places, ob, goals, calendar, target, volumes, kept, alerts, reviews, batch, meet, format, aside, letters, told, laid, hints] = await Promise.all([Store.cases(), Store.get('me'), Store.get('backup'), Store.get('draft'), Store.get('theme'), Store.get('groupBy'), Store.get('posts'), Store.get('session'), Store.get('places'), Store.get('setup'), Store.get('goals'), Store.get('calendar'), Store.get('target'), Store.get('volumes'), Store.get('badges'), Store.get('alerts'), Store.get('reviews'), Store.get('batch'), Store.get('meeting'), Store.get('format'), Store.get('aside'), Store.get('letters'), Store.get('told'), Store.get('laid'), Store.get('hints')]); hints = hints && typeof hints === 'object' ? hints : {}; letters = letters !== 'off'; told = told || {};
    session = (SRV && session) || null; places = (session && places) || []; ob = ob || {};
    format = cleanFormat(format); posts = posts || []; goals = cleanGoals(goals); calendar = ['week', 'long', 'last', 'all'].includes(calendar) ? calendar : ''; reviews = cleanReviews(reviews); meet = cleanMeet(meet); target = cleanTarget(target); volumes = cleanVolumes(volumes); kept = cleanKept(kept);
    if (!alerts) await Store.set('alerts', cleanAlerts(null)).catch(() => {});
    alerts = cleanAlerts(alerts);
    cases = cases.map(renamed); form = renamed(form); laid = cleanLaid(laid); aside = (Array.isArray(aside) ? aside : []).filter((f) => f && typeof f === 'object').map(renamed);
    theme = theme || ''; groupBy = groupBy || 'month'; applyTheme();
    me = me ? tidyPost(me) : null; posts = posts.map((p) => ({ ...tidyPost(p), end: p.end })); form = form || null;
    await syncTarget().catch((e) => console.error(e));
    if (form && !form.id && !form.dateSet) form.date = day();
    show(false); loadFor((location.hash.slice(1) || 'home'));
  } catch (e) {
    console.error(e);
    $('main').innerHTML = '<h2>This browser cannot keep a logbook</h2><p>The app needs to store entries on your device, and this browser is blocking that. Turn off private browsing, or open the app in another browser.</p>';
  }
  // A new version opens by itself if nothing has been touched yet. Otherwise it asks, so that nothing being typed or signed is lost.
  let touched = false; ['pointerdown', 'keydown'].forEach((t) => addEventListener(t, () => { touched = true; }, { capture: true, once: true }));
  if (!inClaude && navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => (touched || $('switch').open ? toast('A new version is ready', 'Update', () => location.reload()) : location.reload()), { once: true });
  if (!inClaude) navigator.serviceWorker?.addEventListener('controllerchange', () => fetch(`tissue/${tissueOf(me)}-tile.png`).catch(() => {})); // keeps the print for offline use from the first visit
  if (!inClaude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((reg) => {
    // A window left open for days looks for a new version when it is used again.
    let looked = Date.now();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - looked > 36e5) { looked = Date.now(); reg.update().catch(() => {}); } });
  }).catch(() => {});
})();
