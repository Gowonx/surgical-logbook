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

let cases = [], me = null, lastBackup = null, form = null, search = '', shown = 50, filter = { kind: '', spec: '', proc: '' }, groupBy = 'month', theme = '', posts = [], heat = '', allSkills = false, range = { from: '', to: '' };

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
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', cases: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>', plus: '<path d="M12 4v16M4 12h16"/>',
  progress: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M16 3.5A9 9 0 0 1 20.5 8H16z"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  knife: '<path d="M4 20l9-9M13 11l5-7c2 3 1 7-2 10z"/>', clip: '<path d="M6 5h12v16H6zM9 3h6v4H9zM9 12h6M9 16h4"/>',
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
const group = (name, title, body) => `<fieldset data-f="${name}"><legend>${title}</legend>${body}</fieldset>`;
const text = (name, title, value, more = '') => `<div class="f" data-f="${name}"><label for="${name}">${title}</label><input id="${name}" name="${name}" value="${esc(value)}" autocomplete="off" ${more}></div>`;
const PRIVATE = 'Do not enter names, phone numbers or hospital numbers.';
const looksPrivate = (s) => /\d{5,}/.test(String(s).replace(/[\s/-]/g, ''));

const levelText = (p) => LEVELS[p.level] + (p.year ? `, year ${p.year}` : '');
function postFields(p) {
  return `${group('level', 'You are', chips('level', Object.entries(LEVELS), p.level))}
    ${group('year', 'Year of residency', chips('year', ['1', '2', '3', '4', '5'], p.year))}
    ${text('hospital', 'Hospital', p.hospital, 'maxlength="100" list="hospitals"')}<datalist id="hospitals">${[...new Set([...cases.map((c) => c.hospital), ...HOSPITALS])].filter(Boolean).map((h) => `<option value="${esc(h)}">`).join('')}</datalist>
    ${text('rotation', 'Rotation or firm', p.rotation, 'maxlength="80" list="rotations"')}<datalist id="rotations">${[...new Set([...cases.map((c) => c.rotation), 'Orthopaedics and trauma', 'Neurosurgery', 'General surgery'])].filter(Boolean).map((h) => `<option value="${esc(h)}">`).join('')}</datalist>
    ${text('start', 'Start date of this rotation (optional)', p.start, 'type="date"')}`;
}

/* ---------- views ---------- */
const views = {
  welcome() {
    return `<h2>Set up your current post</h2>
    ${phone && !installed && !inClaude ? `<div class="note"><p><b>Add this app to your Home Screen first.</b> ${ios ? 'In Safari, tap Share, then Add to Home Screen, and open it from there. Entries made in Safari do not move across, and Safari can delete them after a week without use.' : 'In your browser menu, tap Add to Home screen or Install app. It then opens like any other app, even offline.'}</p></div>` : ''}
    <form id="setup" novalidate>
    ${text('name', 'Your name, as it should appear on the PDF', '', 'maxlength="80"')}
    ${postFields({ level: '', year: '', hospital: '', rotation: '', start: '' })}
    <div class="note"><p><b>Your entries stay on this device.</b> There is no account and nothing is uploaded. If you lose the phone or clear the browser's data, your entries go too, so save a backup file regularly.</p></div>
    <button class="main wide">Start my logbook</button></form>
    <details><summary>I have a backup file</summary><label for="restore">Choose your backup file</label><input type="file" id="restore" accept=".json,application/json"></details>`;
  },

  home() {
    const n = weekDays(), total = n.reduce((a, d) => a + d.n, 0), last = sorted().slice(0, 3), half = form && !form.id && (form.proc || form.dx);
    const next = me.level === 'intern' ? needs(cases).filter((x) => x.done && x.done < x.need).sort((a, b) => (a.need - a.done) - (b.need - b.done)).slice(0, 3) : [];
    return `${exampleNote()}
      <button class="log" data-go="log">${icon('plus')}<span>${half ? 'Finish the case you started' : 'Log a case'}</span></button>
      <section class="week"><p><b class="big">${total}</b> ${total === 1 ? 'case' : 'cases'} this week</p>
      <div class="days">${n.map((d) => `<div class="${d.n ? 'on' : ''}${d.today ? ' today' : ''}"><i>${d.n || ''}</i><span aria-hidden="true">${d.name[0]}</span><span class="sr">${d.name}: ${d.n}</span></div>`).join('')}</div></section>
      ${backupNote()}
      ${last.length ? `<div class="head"><h2>Latest cases</h2><button class="link" data-go="cases">See all</button></div>${last.map(caseRow).join('')}`
        : `<h2>Your latest cases will show here</h2><p>The first one takes about a minute. After that, the app remembers your hospital, supervisors and most-used procedures.</p>${inClaude ? '<button data-do="examples">Fill with example cases</button>' : ''}`}
      ${next.length ? `<div class="head"><h2>Closest to complete</h2><button class="link" data-go="progress">See all</button></div>${next.map(needBar).join('')}` : ''}`;
  },

  post() {
    return `<button class="link" data-go="more">Back</button><h2>Your current post</h2><form id="setup" novalidate>
      ${text('name', 'Name on the PDF', me.name, 'maxlength="80"')}${postFields(me)}
      <button class="main wide" value="save">Save changes</button>
      <div class="note" style="margin-top:20px"><p><b>Moving to a new rotation or hospital?</b> Change the details above, then start a new post. Your current one moves to the list below. Cases you have logged keep the hospital and rotation they were logged with.</p><button value="new">Start as a new post</button></div></form>
      ${posts.length ? `<h2>Earlier posts</h2>${posts.map((p, i) => `<div class="past"><span><b>${esc(p.rotation)}, ${esc(p.hospital)}</b><span class="mute">${esc(levelText(p))}${p.start || p.end ? `. ${p.start ? nice(p.start) : 'Start not set'} to ${p.end ? nice(p.end) : 'end not set'}` : ''}</span></span><button class="link danger" data-unpost="${i}" aria-label="Remove ${esc(p.rotation)}">Remove</button></div>`).join('')}` : ''}`;
  },

  cases() {
    if (!cases.length) return '<h2>No cases yet</h2><p>Cases you log are listed here, grouped by month or by rotation.</p><button class="main" data-go="log">Log a case</button>';
    const has = new Set(cases.map(specialty));
    const flip = (k, v, t) => `<button class="tog" data-filter="${k}" data-v="${v}" aria-pressed="${filter[k] === v}">${t}</button>`;
    return `${exampleNote()}<div class="f"><label class="sr" for="search">Search cases</label><input id="search" type="search" value="${esc(search)}" placeholder="Search cases" autocomplete="off"></div>
      <div class="chips" role="group" aria-label="Filter cases">${flip('kind', 'clerked', 'Clerkship')}${flip('kind', 'procedure', 'Procedure')}${['ortho', 'neuro'].filter((k) => has.has(k)).map((k) => flip('spec', k, LISTS[k].label)).join('')}${filter.proc ? `<button class="tog" data-do="noproc" aria-pressed="true">${esc(filter.proc.split('|')[2])} ✕</button>` : ''}</div>
      <div class="seg" role="group" aria-label="Group cases">${[['month', 'By month'], ['rotation', 'By rotation']].map(([k, t]) => `<button data-by="${k}" aria-pressed="${groupBy === k}">${t}</button>`).join('')}</div>
      <div id="list">${caseList()}</div>`;
  },

  log() {
    const f = form, op = f.kind === 'procedure', favs = f.id ? [] : favourites(4);
    const sups = [...new Set(sorted().map((c) => c.sup).filter(Boolean))].slice(0, 30);
    return `<div class="head top"><h2>${f.id ? 'Edit case' : 'Log a case'}</h2><button class="link" ${f.id ? 'data-do="clearform">Cancel' : 'data-go="home">Close'}</button></div><form id="case" novalidate>
    ${group('kind', 'What are you logging?', chips('kind', [['clerked', 'Clerkship'], ['procedure', 'Procedure']], f.kind, 'chips segc'))}
    ${op ? `<div class="f" data-f="proc"><label for="proc">Procedure</label>${favs.length ? `<p class="small mute">Your most used</p><div class="chips fav">${favs.map((c, i) => `<button type="button" class="tog" data-fav="${i}" aria-pressed="${f.proc === c.proc && f.list === c.list && f.group === c.group}">${esc(c.proc)}</button>`).join('')}</div>` : ''}<button type="button" class="pick" id="proc">${f.proc && !favs.some((c) => c.proc === f.proc && c.list === f.list && c.group === f.group) ? esc(f.proc) : favs.length ? 'Choose another procedure' : 'Choose a procedure'}</button></div>
    ${group('role', 'Your role', chips('role', ROLES.map((r, i) => [i + 1, `${i + 1}. ${r[1]}`]), f.role, 'chips roles'))}` : ''}
    ${text('dx', 'Diagnosis', f.dx, `maxlength="200" aria-describedby="priv"`)}
    ${op ? text('ind', 'Indication', f.ind, 'maxlength="200"') : ''}
    <p class="small mute" id="priv">${PRIVATE}</p>
    ${group('age', 'Patient age', chips('age', AGES, f.age))}
    ${group('sex', 'Patient sex', chips('sex', ['Male', 'Female'], f.sex, 'chips segc'))}
    ${op ? group('urgency', 'Urgency', chips('urgency', ['Elective', 'Emergency'], f.urgency, 'chips segc')) + group('size', 'Size of procedure', chips('size', ['Major', 'Minor'], f.size, 'chips segc')) : ''}
    ${group('setting', 'Setting', chips('setting', SETTINGS, f.setting))}
    <div class="two">${text('date', 'Date', f.date, `type="date" max="${day()}"`)}${text('sup', 'Supervisor (optional)', f.sup, 'list="sups" maxlength="80"')}
    </div>
    <datalist id="sups">${sups.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
    <div class="f" data-f="notes"><label for="notes">Reflection (optional)</label><textarea id="notes" name="notes" maxlength="2000" placeholder="What did you learn? What would you do differently?">${esc(f.notes)}</textarea></div>
    <details ${f.hospital && f.rotation ? '' : 'open'}><summary>${f.hospital && f.rotation ? `Change hospital or rotation (${esc(f.hospital)}, ${esc(f.rotation)})` : 'Hospital and rotation'}</summary><div class="two" style="padding-top:8px">${text('hospital', 'Hospital', f.hospital, 'maxlength="100"')}${text('rotation', 'Rotation or firm', f.rotation, 'maxlength="80"')}</div></details>
    ${f.id ? '' : '<button type="button" class="link" data-do="clearform">Clear form</button>'}
    <div class="save"><span id="togo" role="status"></span><button class="main" id="saveit">${f.id ? 'Save changes' : 'Save case'}</button></div></form>`;
  },

  case(id) {
    const c = cases.find((x) => x.id === id);
    if (!c) return views.cases();
    const rows = [['Date', nice(c.date)], c.kind === 'procedure' && ['Role', `${c.role}. ${ROLES[c.role - 1][1]}`], ['Diagnosis', c.dx], ['Indication', c.ind], ['Patient', `${c.age}, ${c.sex.toLowerCase()}`],
      c.kind === 'procedure' && ['Type', `${c.size}, ${c.urgency.toLowerCase()}`], ['Setting', c.setting], ['Hospital', c.hospital], ['Rotation', c.rotation], ['Supervisor', c.sup], ['Reflection', c.notes]].filter((r) => r && r[1]);
    return `<button class="link" data-go="cases">Back to cases</button><h2>${esc(c.kind === 'procedure' ? c.proc : 'Clerkship')}</h2>
      <dl>${rows.map((r) => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
      <div class="row"><button class="main" data-edit="${esc(c.id)}">Edit</button><button data-copy="${esc(c.id)}">Log another for this patient</button><button class="danger" data-del="${esc(c.id)}">Delete</button></div>`;
  },

  progress() {
    const ops = cases.filter((c) => c.kind === 'procedure');
    if (!cases.length) return '<h2>Your progress</h2><p>Your charts appear here once you have logged a case.</p><button class="main" data-go="log">Log a case</button>';
    const now = new Date(), months = [...Array(12)].map((_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1); return { key: day(d).slice(0, 7), m: MON[d.getMonth()], n: 0 }; });
    cases.forEach((c) => { const m = months.find((x) => x.key === c.date.slice(0, 7)); if (m) m.n++; });
    const bars = (rows) => { const max = Math.max(1, ...rows.map((r) => r[1])); return rows.map(([t, n, col]) => `<div class="bar"><span>${esc(t)}</span><b>${n}</b><i style="background:none"><u style="width:${n / max * 100}%${col ? `;background:var(${col})` : ''}"></u></i></div>`).join(''); };
    let need = '', rings = '';
    if (me.level === 'intern') {
      const ns = needs(cases), met = ns.filter((n) => n.done >= n.need).length;
      rings = `<div class="rings">${[...new Set(ns.map((n) => n.group))].map((g) => {
        const of = ns.filter((n) => n.group === g), need = of.reduce((a, n) => a + n.need, 0), done = of.reduce((a, n) => a + Math.min(n.done, n.need), 0);
        return ring(g, done, need);
      }).join('')}</div><p class="small mute">Rings fill as you reach the required numbers. Extra cases of one procedure do not count towards another.</p>`;
      const none = ns.filter((n) => !cases.some((c) => c.list === 'intern' && c.proc === n.name));
      need = `<p class="small mute" style="margin-top:16px">${met} of ${ns.length} procedures are complete. Numbers come from Tanzania's 2018 internship regulations. Assisting counts from level 2. Everything else counts from level 3.</p>
        ${none.length ? `<details class="none"><summary>Not started yet: ${none.length} ${none.length === 1 ? 'procedure' : 'procedures'}</summary>${[...new Set(none.map((n) => n.group))].map((g) => `<h3>${g}</h3><ul>${none.filter((n) => n.group === g).map((n) => `<li><span>${n.name}</span><span>0 of ${n.need}</span></li>`).join('')}</ul>`).join('')}</details>` : ''}`;
    }
    const kinds = cases.length - ops.length, stat = (n, t) => `<div><b class="big">${n}</b><span>${t}</span></div>`;
    return `${rings}<div class="stats">${stat(ops.length, ops.length === 1 ? 'procedure' : 'procedures')}${stat(kinds, kinds === 1 ? 'clerkship' : 'clerkships')}${stat(months[11].n, `this month, ${months[10].n} last month`)}</div>
      <h2>Your year, week by week</h2>
      <div class="chips" role="group" aria-label="Show in the year view">${[['', 'All'], ['clerked', 'Clerkship'], ['procedure', 'Procedure']].map(([k, t]) => `<button class="tog" data-heat="${k}" aria-pressed="${heat === k}">${t}</button>`).join('')}</div>
      <div id="heat">${heatmap()}</div>
      ${ops.length ? `<h2>Your procedures</h2><div id="skills">${skillCards()}</div>` : ''}${need}
      ${ops.length ? `<h2>Procedures by your role</h2>${bars(ROLES.map((r, i) => [`${i + 1}. ${r[1]}`, ops.filter((c) => c.role === i + 1).length, `--l${i + 1}`]))}` : ''}`;
  },

  more() {
    return `<h2>PDF for your supervisor</h2><p>The PDF holds your totals, your case list and a space for your supervisor to comment and sign.</p>
      <div class="two">${text('from', 'From (optional)', range.from, 'type="date"')}${text('to', 'To (optional)', range.to, 'type="date"')}</div>
      <div class="chips" style="margin-bottom:16px">${[['all', 'All cases'], ['month', 'This month'], ...(me.start && me.start <= day() ? [['post', 'This post']] : [])].map(([k, t]) => `<button class="tog" data-range="${k}">${t}</button>`).join('')}</div>
      <button class="main" data-do="pdf">Create PDF</button>
      <h2>Backup</h2><p>${lastBackup ? `Last backup: ${nice(day(new Date(lastBackup)))}.` : 'You have not saved a backup yet.'} Keep the file somewhere other than this phone, such as your email or cloud drive.</p>
      <button data-do="backup">Save backup file</button>
      <div class="f" style="margin-top:20px"><label for="restore">Restore from a backup file</label><input type="file" id="restore" accept=".json,application/json"><p class="small mute">Restoring adds to what is here. It does not delete anything.</p></div>
      <h2>Your current post</h2><p>${esc(me.name)}<br>${esc(levelText(me))}<br>${esc(me.rotation)}, ${esc(me.hospital)}${me.start ? `<br>Since ${nice(me.start)}` : ''}</p><button data-go="post">Edit or start a new post</button>
      <h2>Appearance</h2>${group('theme', 'Colours', chips('theme', [['', 'Same as phone'], ['light', 'Light'], ['dark', 'Dark, for night calls']], theme))}
      <h2>Privacy</h2><p>Your entries stay on this device. The app has no accounts, no tracking and no server that receives your cases. Anyone who can unlock this phone can read them. PDFs and backup files hold your cases too, so share them with care. ${PRIVATE}</p>
      <details><summary>Delete everything on this device</summary><p>This removes every case and your details. It cannot be undone, so save a backup first.</p><div class="f"><label for="sure">Type DELETE to confirm</label><input id="sure" autocomplete="off"></div><button class="danger" data-do="wipe">Delete everything</button></details>`;
  },
};

const caseRow = (c) => `<button class="case" data-open="${esc(c.id)}"><span class="dot ${c.kind}" aria-hidden="true">${icon(c.kind === 'procedure' ? 'knife' : 'clip')}</span><span><b>${esc(c.kind === 'procedure' ? c.proc : c.dx)}</b>${c.kind === 'procedure' ? esc(c.dx) : 'Clerkship'}<span class="mute">${nice(c.date)}, ${c.kind === 'procedure' ? ROLES[c.role - 1][0].toLowerCase() : esc(c.setting.toLowerCase())}</span></span></button>`;
const needBar = (n) => `<div class="bar"><span>${n.name}</span><b>${n.done} of ${n.need}${n.done >= n.need ? ', done' : ''}</b><i><u class="${n.done >= n.need ? 'full' : ''}" style="width:${Math.min(100, n.done / n.need * 100)}%"></u></i></div>`;
const exampleNote = () => (cases.some((c) => c.example) ? '<div class="note"><p>This logbook contains example cases.</p><button data-do="noexamples">Remove example cases</button></div>' : '');
const backupNote = () => (backupDue() ? `<div class="note"><p><b>Save a backup.</b> ${lastBackup ? `Your last one was on ${nice(day(new Date(lastBackup)))}.` : 'You have not saved one yet.'} Your entries exist only on this device.</p><button data-do="backup">Save backup file</button></div>` : '');

// Which specialty a case belongs to: from its procedure list, or else from the rotation it was logged under.
function specialty(c) {
  if (c.list === 'ortho' || c.group === 'Orthopaedics and trauma') return 'ortho';
  if (c.list === 'neuro' || c.group === 'Neurosurgery') return 'neuro';
  if (c.list) return '';
  return /neuro/i.test(c.rotation) ? 'neuro' : /ortho|trauma/i.test(c.rotation) ? 'ortho' : '';
}
function weekDays() {
  const now = new Date(), back = (now.getDay() + 6) % 7;
  return ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((name, i) => {
    const key = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back + i));
    return { name, today: i === back, n: cases.filter((c) => c.date === key).length };
  });
}
// The procedures this person logs most, newest first where counts are equal.
function favourites(n) {
  const m = new Map();
  sorted().forEach((c) => { if (c.kind !== 'procedure') return; const k = `${c.list}|${c.group}|${c.proc}`; if (!m.has(k)) m.set(k, { c, n: 0 }); m.get(k).n++; });
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, n).map((x) => x.c);
}
const skillKey = (c) => (c.kind === 'procedure' ? `${c.list}|${c.group}|${c.proc}` : '');
function skillCards() {
  const m = new Map(), ns = me.level === 'intern' ? needs(cases) : [];
  sorted().forEach((c) => {
    if (c.kind !== 'procedure') return;
    const k = skillKey(c);
    if (!m.has(k)) m.set(k, { k, c, n: 0, best: 0, notes: 0 });
    const x = m.get(k); x.n++; x.best = Math.max(x.best, c.role); if (c.notes) x.notes++;
  });
  const all = [...m.values()].sort((a, b) => b.n - a.n);
  return all.slice(0, allSkills ? all.length : 6).map((x) => {
    const need = x.c.list === 'intern' && ns.find((n) => n.name === x.c.proc), r = 22, len = 2 * Math.PI * r, part = need ? Math.min(1, need.done / need.need) : 0;
    const dial = `<svg class="dial" viewBox="0 0 52 52" aria-hidden="true">${need ? `<circle class="track" cx="26" cy="26" r="${r}"/>${part ? `<circle class="${part === 1 ? 'full' : ''}" cx="26" cy="26" r="${r}" stroke-dasharray="${len * part} ${len}" transform="rotate(-90 26 26)"/>` : ''}` : `<circle class="disc" cx="26" cy="26" r="24"/>`}<text x="26" y="32">${need ? need.done : x.n}</text></svg>`;
    return `<button class="skill" data-skill="${esc(x.k)}">${dial}<span><b>${esc(x.c.proc)}</b>${need ? `${need.done} of ${need.need} required` : `${x.n} logged`}
      <span class="steps" aria-hidden="true">${ROLES.map((_, i) => `<i class="${i < x.best ? 'on' : ''}"></i>`).join('')}</span>
      <span class="mute">Highest role: ${ROLES[x.best - 1][0].toLowerCase()}</span><span class="mute">${need ? `${x.n} logged, ` : ''}${x.notes} ${x.notes === 1 ? 'reflection' : 'reflections'}, last on ${nice(x.c.date)}</span></span></button>`;
  }).join('') + (all.length > 6 && !allSkills ? `<p></p><button data-do="allskills">Show all ${all.length} procedures</button>` : '');
}
// 52 weeks in four rows of thirteen, oldest first. The last cell is this week.
const STEPS = [[10, '--l5', '10 or more'], [6, '--l4', '6–9'], [3, '--l2', '3–5'], [1, '--l1', '1–2']];
function heatmap() {
  const now = new Date(), monday = (now.getDay() + 6) % 7;
  const weeks = [...Array(52)].map((_, i) => { const at = (d) => day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - monday - (51 - i) * 7 + d)); return { from: at(0), to: at(6), n: 0 }; });
  cases.forEach((c) => { if (heat && c.kind !== heat) return; const w = weeks.find((x) => c.date >= x.from && c.date <= x.to); if (w) w.n++; });
  const best = weeks.reduce((a, w) => (w.n > a.n ? w : a)), tint = (n) => (STEPS.find((s) => n >= s[0]) || [0, '--soft'])[1], say = (w) => `Week of ${nice(w.from)}: ${w.n} ${w.n === 1 ? 'case' : 'cases'}`;
  return `<div class="heat">${[0, 1, 2, 3].map((q) => `<span class="mute">${MON[weeks[q * 13].from.slice(5, 7) - 1]}</span>${weeks.slice(q * 13, q * 13 + 13).map((w) => `<button data-week="${say(w)}" aria-label="${say(w)}" title="${say(w)}" style="background:var(${tint(w.n)})"></button>`).join('')}`).join('')}</div>
    <div class="key">${[[0, '--soft', 'None'], ...[...STEPS].reverse()].map((s) => `<span><i style="background:var(${s[1]})"></i>${s[2]}</span>`).join('')}</div>
    <p id="wk" role="status">${best.n ? `Busiest: ${say(best).replace('Week', 'week')}. Tap a week to see its count.` : 'Nothing logged in the past year.'}</p>`;
}
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function caseList() {
  const q = search.trim().toLowerCase();
  const hit = sorted().filter((c) => (!filter.kind || c.kind === filter.kind) && (!filter.spec || specialty(c) === filter.spec) && (!filter.proc || skillKey(c) === filter.proc)
    && (!q || [c.proc, c.dx, c.sup, c.group, c.hospital, c.rotation, c.notes, nice(c.date), c.kind === 'clerked' ? 'clerkship' : 'procedure'].join(' ').toLowerCase().includes(q)));
  if (!hit.length) return '<p>No cases match. Try another search, or turn off a filter.</p>';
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
    return `<div class="gh"><h2>${esc(g.name)}</h2><span>${g.list.length} ${g.list.length === 1 ? 'case' : 'cases'}</span></div>${some.map(caseRow).join('')}`;
  }).join('') + (hit.length > shown ? '<p></p><button data-do="more">Show more</button>' : '');
}
const backupDue = () => { const real = cases.filter((c) => !c.example); return real.length >= 5 && real.some((c) => c.made > (lastBackup || 0)) && Date.now() - (lastBackup || 0) > 7 * 864e5; };

let openCase = null;
function show(focus = true) {
  const at = location.hash.slice(1).replace('export', 'more');
  const v = !me ? 'welcome' : ['cases', 'log', 'progress', 'more', 'post'].includes(at) ? at : 'home';
  if (v !== 'cases') openCase = null;
  if (v === 'log' && !form) form = blank();
  $('nav').hidden = !me;
  document.querySelectorAll('#nav a').forEach((a) => (a.hash === '#' + (v === 'post' ? 'more' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('who').innerHTML = me ? `<button class="post" data-go="post" aria-label="Your current post: ${esc(me.hospital)}, ${esc(levelText(me))}. Edit"><span>${esc(me.hospital)}</span><span>${esc(levelText(me))}</span></button>` : 'For interns, orthopaedic and neurosurgery residents';
  $('main').innerHTML = openCase ? views.case(openCase) : views[v]();
  document.body.classList.toggle('logging', v === 'log' && !!me);
  countLeft();
  if (focus) { scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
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
const ring = (name, done, need) => { const p = Math.floor(done / need * 100), r = 42, len = 2 * Math.PI * r; return `<div class="ring"><svg viewBox="0 0 100 100" role="img" aria-label="${name}: ${done} of ${need} required cases"><circle class="track" cx="50" cy="50" r="${r}"/>${done ? `<circle class="${done >= need ? 'full' : ''}" cx="50" cy="50" r="${r}" stroke-dasharray="${len * done / need} ${len}" transform="rotate(-90 50 50)"/>` : ''}<text x="50" y="57">${p}%</text></svg><b>${name}</b><span class="mute">${done} of ${need} cases</span></div>`; };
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
  const n = Object.keys(problems(form)).length;
  $('togo').textContent = n ? `${n} ${n === 1 ? 'field' : 'fields'} to go` : 'Ready to save';
  $('saveit').classList.toggle('wait', n > 0);
}

async function saveCase() {
  const f = form;
  ['dx', 'ind', 'sup', 'hospital', 'rotation', 'notes'].forEach((k) => { f[k] = String(f[k] || '').trim(); });
  if (!f.id && !f.dateSet) f.date = day();
  if (!mark($('case'), problems(f))) return;
  const old = cases.find((c) => c.id === f.id);
  const c = clean({ ...f, id: f.id || uid(), made: old ? old.made : Date.now() });
  try { await Store.put(c); } catch (x) { return failed(x); }
  cases = cases.filter((x) => x.id !== c.id).concat(c);
  await dropDraft();
  if (!old && navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  search = '';
  go(old ? 'cases' : 'home');
  toast(old ? 'Changes saved' : 'Case saved');
}

// A person's details and current post. Older saved details have no year or start date, and that is fine.
function tidyPost(p) {
  const s = (v, n) => String(v || '').trim().slice(0, n), date = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : ''), level = LEVELS[p.level] ? p.level : 'intern';
  return { level, year: level !== 'intern' && /^[1-5]$/.test(p.year) ? String(p.year) : '', name: s(p.name, 80), hospital: s(p.hospital, 100), rotation: s(p.rotation, 80), start: date(p.start) };
}

// Keeps only known fields and valid values. Used on save and on restore.
function clean(c) {
  const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), one = (v, a) => (a.includes(v) ? v : a[0]);
  const op = c.kind !== 'clerked';
  if (!c || typeof c.id !== 'string' || !/^[\w-]{1,64}$/.test(c.id) || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(c.date)) throw new Error('Not a logbook case');
  const out = { id: c.id, made: +c.made || Date.now(), kind: op ? 'procedure' : 'clerked', date: c.date, dx: s(c.dx, 200), age: one(c.age, AGES), sex: one(c.sex, ['Male', 'Female']), setting: one(c.setting, SETTINGS), hospital: s(c.hospital, 100), rotation: s(c.rotation, 80), sup: s(c.sup, 80), notes: s(c.notes, 2000) };
  if (op) Object.assign(out, { proc: s(c.proc, 120), group: s(c.group, 60) || 'Other', list: LISTS[c.list] ? c.list : '', size: one(c.size, ['Major', 'Minor']), role: Math.min(5, Math.max(1, Math.round(+c.role) || 1)), ind: s(c.ind, 200), urgency: one(c.urgency, ['Elective', 'Emergency']) });
  if (c.example) out.example = true;
  return out;
}

/* ---------- procedure picker ---------- */
let pickList;
function openPicker() {
  pickList = form.list || me.level;
  const d = $('picker');
  d.innerHTML = `<div class="ph"><div class="top"><h2 id="pickTitle">Choose a procedure</h2><button class="link" data-do="closepick">Close</button></div>
    ${chips('plist', Object.entries(LISTS).map(([k, l]) => [k, l.label]), pickList)}
    <input id="psearch" type="search" aria-label="Search procedures" placeholder="Search, or type your own" autocomplete="off" maxlength="120"></div><div class="pb" id="popts"></div>`;
  drawPicker();
  d.showModal();
}
function drawPicker() {
  const typed = $('psearch').value.trim(), q = typed.toLowerCase();
  const own = [...new Set(cases.filter((c) => c.group === 'Other').map((c) => c.proc))];
  const gs = LISTS[pickList].groups.map((g, gi) => [g.name, g.items.map((p, i) => [p.name, `${gi}.${i}`])]).concat([['Your own', own.map((n) => [n, 'own'])]])
    .map(([n, items]) => [n, items.filter((p) => !q || (p[0] + ' ' + n).toLowerCase().includes(q))]).filter((g) => g[1].length);
  $('popts').innerHTML = gs.map(([n, items]) => `<h3>${n}</h3>${items.map((p) => `<button class="opt" data-pick="${p[1]}" data-name="${esc(p[0])}">${esc(p[0])}</button>`).join('')}`).join('')
    + (typed ? `<h3>Not in the list?</h3><button class="opt" data-pick="own" data-name="${esc(typed)}">Add “${esc(typed)}” as your own</button>` : '');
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

const resetPdf = () => { const b = document.querySelector('[data-do=pdf]'); b.blob = null; b.textContent = 'Create PDF'; };

const actions = {
  async pdf(b) {
    range = { from: $('from').value, to: $('to').value };
    if (range.from && range.to && range.from > range.to) return toast('The From date is after the To date.');
    const list = cases.filter((c) => (!range.from || c.date >= range.from) && (!range.to || c.date <= range.to));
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
  noproc() { filter.proc = ''; show(false); },
  allskills() { allSkills = true; $('skills').innerHTML = skillCards(); },
  closepick() { $('picker').close(); },
  async wipe() {
    if ($('sure').value.trim() !== 'DELETE') return toast('Type DELETE in the box first.');
    try { clearTimeout(draftTimer); await Store.wipe(); cases = []; posts = []; me = form = lastBackup = null; theme = ''; groupBy = 'month'; try { localStorage.removeItem('logbook-theme'); } catch (x) { /* nothing stored */ } applyTheme(); go('home'); show(); toast('Everything was deleted'); } catch (e) { failed(e); }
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
    out.push(clean({ id: uid(), made: d.getTime(), kind: i % 8 === 5 ? 'clerked' : 'procedure', date: day(d), dx: `Example: ${dx[me.level].toLowerCase()}`, ind: 'Example indication', age: pickOne(AGES, i * 5 + 3), sex: pickOne(['Male', 'Male', 'Female'], i), setting: pickOne(['Theatre', 'Casualty', 'Theatre', 'Ward'], i), hospital: me.hospital, rotation: me.rotation, sup: pickOne(['Dr Example A', 'Dr Example B', ''], i), notes: '', proc: p.name, group: p.group, list: me.level, size: p.size, role: Math.min(5, Math.max(1, 5 - Math.floor(i / 14) - (i % 3 === 0 ? 1 : 0))), urgency: pickOne(['Emergency', 'Elective'], i), example: true }));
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
  else if (d.fav) { useProc(favourites(4)[d.fav]); document.querySelector(`[data-fav="${d.fav}"]`)?.focus({ preventScroll: true }); }
  else if (d.filter) { filter[d.filter] = filter[d.filter] === d.v ? '' : d.v; shown = 50; document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', filter[x.dataset.filter] === x.dataset.v)); $('list').innerHTML = caseList(); }
  else if (d.skill) { filter = { kind: '', spec: '', proc: d.skill }; search = ''; openCase = null; go('cases'); }
  else if (d.week) { $('wk').textContent = d.week; }
  else if ('heat' in d) { heat = d.heat; document.querySelectorAll('[data-heat]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.heat === heat)); $('heat').innerHTML = heatmap(); }
  else if (d.range) { range = { from: d.range === 'month' ? day().slice(0, 8) + '01' : d.range === 'post' ? me.start : '', to: d.range === 'all' ? '' : day() }; $('from').value = range.from; $('to').value = range.to; resetPdf(); }
  else if (d.unpost) { const was = posts; posts = posts.filter((_, i) => i !== +d.unpost); try { await Store.set('posts', posts); show(false); toast('Post removed. Its cases are still here.', 'Undo', async () => { posts = was; await Store.set('posts', posts); show(false); }); } catch (x) { posts = was; failed(x); } }
  else if (d.by) { groupBy = d.by; Store.set('groupBy', groupBy).catch(() => {}); document.querySelectorAll('[data-by]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.by === groupBy)); $('list').innerHTML = caseList(); }
  else if (d.edit) { form = { ...blank(), ...cases.find((c) => c.id === d.edit), dateSet: true }; keepDraft(); go('log'); }
  else if (d.copy) { const c = cases.find((x) => x.id === d.copy); form = { ...blank(), ...c, id: '', made: 0, example: false, kind: 'procedure', proc: '', group: '', list: '', size: '', role: '', ind: '', notes: '', urgency: c.urgency || '', dateSet: true }; keepDraft(); go('log'); }
  else if (d.del) {
    const c = cases.find((x) => x.id === d.del);
    try { await Store.del(c.id); } catch (x) { return failed(x); }
    cases = cases.filter((x) => x !== c); openCase = null; show();
    toast('Case deleted', 'Undo', async () => { try { await Store.put(c); cases.push(c); show(); } catch (x) { failed(x); } });
  } else if (d.do) actions[d.do](b);
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.id === 'case') return saveCase();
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
  if (t.id === 'search') { search = t.value; shown = 50; $('list').innerHTML = caseList(); return; }
  if (t.id === 'psearch') return drawPicker();
  if (t.name === 'plist') { pickList = t.value; return drawPicker(); }
  if (t.id === 'from' || t.id === 'to') { range[t.id] = t.value; resetPdf(); return; }
  if (t.id === 'restore') { if (t.files[0]) restore(t.files[0]); return; }
  if (!t.closest('#case')) return;
  form[t.name] = t.name === 'role' ? +t.value : t.value;
  if (t.name === 'date') form.dateSet = true;
  t.closest('[data-f]')?.querySelector('.err')?.remove();
  keepDraft(); countLeft();
  if (t.name === 'kind') { show(false); document.querySelector('[name=kind]:checked').focus(); }
});
$('nav').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { openCase = null; filter.proc = ''; if (a.hash === location.hash) show(); } });
addEventListener('hashchange', () => { show(); });

(async () => {
  try {
    await Store.open();
    [cases, me, lastBackup, form, theme, groupBy, posts] = await Promise.all([Store.cases(), Store.get('me'), Store.get('backup'), Store.get('draft'), Store.get('theme'), Store.get('groupBy'), Store.get('posts')]);
    posts = posts || [];
    theme = theme || ''; groupBy = groupBy || 'month'; applyTheme();
    me = me || null; form = form || null;
    if (form && !form.id && !form.dateSet) form.date = day();
    show(false);
  } catch (e) {
    console.error(e);
    $('main').innerHTML = '<h2>This browser cannot keep a logbook</h2><p>The app needs to store entries on your device, and this browser is blocking that. Turn off private browsing, or open the app in another browser.</p>';
  }
  if (!inClaude && navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => toast('A new version is ready', 'Update', () => location.reload()), { once: true });
  if (!inClaude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
