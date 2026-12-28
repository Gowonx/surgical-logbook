// Goals: the numbers a department sets, and the ones a person sets for themselves.
// A goal is a line of stitches. Each case that counts is sewn as soon as it is logged and joined by thread to the one before.
let goals = [], goalForm = null; // a goal: { id, what, n, when: 'week' | 'month' | 'date', by, from }
const GOAL_MAX = 50;

// What a goal can count. A procedure by name is saved as "p:" and its name.
const role = (c, min, max = min) => c.kind === 'procedure' && c.role >= min && c.role <= max;
const COUNTS = {
  any: ['Any case', () => true],
  clerked: ['Clerkship', (c) => c.kind === 'clerked'],
  procedure: ['Any procedure', (c) => c.kind === 'procedure'],
  emd: ['Clerked at EMD', (c) => c.kind === 'clerked' && c.setting === 'EMD'],
  ward: ['Clerked in clinic or wards', (c) => c.kind === 'clerked' && ['Ward', 'Outpatient clinic'].includes(c.setting)],
  majorAssist: ['Major procedures assisted', (c) => c.size === 'Major' && role(c, 2)],
  majorSeen: ['Major procedures observed', (c) => c.size === 'Major' && role(c, 1)],
  minorDone: ['Minor procedures done', (c) => c.size === 'Minor' && role(c, 3, 5)],
  minorAssist: ['Minor procedures assisted', (c) => c.size === 'Minor' && role(c, 2)],
  minorSeen: ['Minor procedures observed', (c) => c.size === 'Minor' && role(c, 1)],
};
const goalName = (what) => (what.startsWith('p:') ? what.slice(2) : COUNTS[what][0]);
const goalHit = (what) => (what.startsWith('p:') ? (c) => c.kind === 'procedure' && c.proc === what.slice(2) : COUNTS[what][1]);
const isClerking = (what) => ['clerked', 'emd', 'ward'].includes(what);

// Department goals, from the printed logbook of Kairuki University: orthopaedics, traumatology and neurosurgery rotation.
const DEPARTMENTS = [{
  hospital: /kairuki|hkmu/i, firms: ['ortho', 'neuro'], name: 'Orthopaedics and neurosurgery',
  goals: [['Clerking', 'emd', 5], ['Clerking', 'ward', 5], ['Major procedures', 'majorAssist', 5], ['Major procedures', 'majorSeen', 10], ['Minor procedures', 'minorDone', 2], ['Minor procedures', 'minorAssist', 5], ['Minor procedures', 'minorSeen', 10]],
}];
const department = () => (me.level === 'student' && DEPARTMENTS.find((d) => d.hospital.test(me.hospital) && d.firms.includes(specOf(me.rotation)))) || null;

function cleanGoal(g) {
  const isDay = (v) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
  if (!g || typeof g.what !== 'string' || !(g.what.startsWith('p:') ? g.what.length > 2 : Object.hasOwn(COUNTS, g.what)) || !['week', 'month', 'date'].includes(g.when) || (g.when === 'date' && !(isDay(g.by) && isDay(g.from)))) return null;
  return { id: /^[\w-]{1,64}$/.test(g.id) ? g.id : uid(), what: g.what.slice(0, 122), n: Math.min(GOAL_MAX, Math.max(1, Math.round(+g.n) || 1)), when: g.when, by: g.when === 'date' ? g.by : '', from: g.when === 'date' ? g.from : '' };
}
const cleanGoals = (list) => (Array.isArray(list) ? list.slice(0, 30).map(cleanGoal).filter(Boolean) : []);

const daysAgo = (n) => { const d = new Date(); return day(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n)); };
const monday = () => daysAgo((new Date().getDay() + 6) % 7);
const tally = (g, list) => ({ ...g, name: goalName(g.what), cl: isClerking(g.what), done: list.length, week: list.filter((c) => c.date >= daysAgo(6)).length });
function deptGoals() {
  const d = department(), mine = d ? cases.filter((c) => d.firms.includes(specOf(c.rotation))) : [];
  return d ? d.goals.map(([set, what, n]) => tally({ set, what, n, note: '' }, mine.filter(goalHit(what)))) : [];
}
const ownGoals = () => goals.map((g) => {
  const from = g.when === 'week' ? monday() : g.when === 'month' ? `${day().slice(0, 8)}01` : g.from, over = g.when === 'date' && g.by < day(), by = g.by.slice(0, 4) === day().slice(0, 4) ? nice(g.by || day()).slice(0, -5) : nice(g.by || day());
  return { ...tally(g, cases.filter((c) => c.date >= from && (!g.by || c.date <= g.by) && goalHit(g.what)(c))), over, note: g.when === 'date' ? `${over ? 'ended' : 'by'} ${by}` : `each ${g.when}` };
});

/* ---------- drawing ---------- */
// Long goals run on to more rows, 15 stitches to a row.
function sew(done, n, cl) {
  const PER = 15, sewn = Math.min(done, n), cols = Math.min(n, PER), rows = Math.ceil(n / PER), w = cols * 22, h = rows * 22 - 4, at = (i) => [9 + (i % PER) * 22, 9 + Math.floor(i / PER) * 22];
  const thread = [...Array(rows)].map((_, r) => { const a = r * PER, b = Math.min(sewn, a + PER) - 1; return b > a ? `<path class="join" d="M${at(a).join(' ')}H${at(b)[0]}"/>` : ''; }).join('');
  return `<svg class="sew ${cl ? 'cl' : 'op'}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${thread}${[...Array(n)].map((_, i) => { const [x, y] = at(i); return i < sewn ? cross(x, y, '', 5.2) : `<circle cx="${x}" cy="${y}" r="2.2"/>`; }).join('')}</svg>`;
}
// Personal goals open to be changed. Department goals do not.
function goalRow(g, week) {
  const full = g.done >= g.n, small = [week && (g.week ? `${g.week} this week` : 'None this week'), g.note].filter(Boolean).join(' · ');
  const body = `<span class="line"><b>${esc(g.name)}</b><span class="${full ? 'full' : ''}">${full ? 'Done ✓' : `${g.done} of ${g.n}`}</span></span>${sew(g.done, g.n, g.cl)}${small ? `<span class="mute">${small}</span>` : ''}`;
  return g.id && !week ? `<button class="goal" data-goal="${esc(g.id)}">${body}</button>` : `<div class="goal">${body}</div>`;
}
// The last seven days: a stitch for each case, joined across days in a row, and a needle hole for a day without one.
function weekView() {
  const days = [...Array(7)].map((_, i) => { const k = daysAgo(6 - i), d = new Date(`${k}T12:00`); return { t: i === 6 ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'short' }), list: sorted().filter((c) => c.date === k).reverse() }; });
  const total = days.reduce((a, d) => a + d.list.length, 0), tall = Math.max(1, ...days.map((d) => Math.min(3, Math.ceil(d.list.length / 3)))), base = tall * 15 - 4, x = (i) => 22 + i * 50;
  const marks = days.map((d, i) => {
    const n = Math.min(9, d.list.length), join = i && n && days[i - 1].list.length ? `<path class="join" d="M${x(i - 1)} ${base}H${x(i)}"/>` : '';
    return join + (n ? d.list.slice(0, 9).map((c, k) => { const row = Math.floor(k / 3), inRow = Math.min(3, n - row * 3); return cross(x(i) + (k % 3 - (inRow - 1) / 2) * 14.5, base - row * 15, c.kind === 'procedure' ? 'op' : 'cl', 5); }).join('') : `<circle cx="${x(i)}" cy="${base}" r="2.2"/>`) + `<text class="${i === 6 ? 'now' : ''}" x="${x(i)}" y="${base + 29}">${d.t}</text>`;
  }).join('');
  return `<div class="gh"><h2>Your week</h2><span>${count(total)}</span></div><svg class="week" viewBox="0 0 346 ${base + 35}" role="img" aria-label="${days.map((d) => `${d.t}: ${d.list.length}`).join(', ')}">${marks}</svg>`;
}
// On Home: the three goals nearest to done. Interns also have the procedures every intern must complete.
function homeGoals() {
  const dept = deptGoals(), mine = ownGoals().filter((g) => !g.over), must = me.level === 'intern' ? needs(cases).map((n) => ({ name: n.name, n: n.need, done: n.done, note: '', here: n.group === FIELDS.find((f) => f.key === specOf(me.rotation))?.name, week: cases.filter((c) => c.list === 'intern' && c.group === n.group && c.proc === n.name && c.role >= n.from && c.date >= daysAgo(6)).length })) : [];
  const all = [...dept, ...must, ...mine], full = (g) => g.done >= g.n;
  if (!all.length) return `<div class="head"><h2>Your goals</h2></div><p class="mute">Choose what you want to do more of, and watch it fill up stitch by stitch.</p><button class="wide" data-goal="new">Set a goal</button>`;
  // A goal someone set for themselves always gets a place beside the required ones.
  const near = (list) => [...list].sort((a, b) => full(a) - full(b) || !!b.week - !!a.week || !!b.here - !!a.here || b.done / b.n - a.done / a.n), set = near([...dept, ...must]), own = near(mine), keep = set.length ? own.slice(0, 1) : own.slice(0, 3);
  const top = [...set.slice(0, 3 - keep.length), ...keep];
  return `<div class="head"><h2>${keep.length || !set.length ? 'Your goals' : dept.length ? 'Department goals' : 'Required cases'}</h2><button class="link" data-go="progress">${all.length > top.length ? `See all ${all.length}` : 'Open'}</button></div>${top.map((g) => goalRow(g, true)).join('')}`;
}
// On Progress: the department's goals in full, then the person's own.
function deptView() {
  const d = department(), list = deptGoals();
  if (!d) return '';
  return `<h2>Department goals</h2><p class="sum"><b>${list.reduce((a, g) => a + Math.min(g.done, g.n), 0)}</b> of ${list.reduce((a, g) => a + g.n, 0)} cases</p><p class="mute">${d.name}, from the Kairuki logbook. A case counts as soon as you log it.</p>${[...new Set(list.map((g) => g.set))].map((s) => `<h3 class="cap">${s}</h3>${list.filter((g) => g.set === s).map((g) => goalRow(g)).join('')}`).join('')}`;
}
function ownView() {
  const list = ownGoals(), met = list.filter((g) => g.done >= g.n).length;
  return `<section class="own"><div class="gh"><h2>Your ${department() || me.level === 'intern' ? 'own ' : ''}goals</h2>${list.length ? `<span>${met} of ${list.length} done</span>` : ''}</div>${list.map((g) => goalRow(g)).join('') || '<p class="mute">Choose what to count, how many, and by when.</p>'}<button class="wide" data-goal="new">Set a goal</button></section>`;
}

/* ---------- setting one ---------- */
function goalView() {
  const f = goalForm, opt = (v, t) => `<option value="${esc(v)}" ${v === f.what ? 'selected' : ''}>${esc(t)}</option>`, seen = new Set();
  const names = (list) => list.filter((n) => !seen.has(n) && seen.add(n)).map((n) => opt(`p:${n}`, n)).join('');
  const kinds = Object.keys(COUNTS).map((k) => opt(k, goalName(k))).join(''), group = (t, body) => (body ? `<optgroup label="${esc(t)}">${body}</optgroup>` : '');
  const logged = names([...(f.what.startsWith('p:') ? [f.what.slice(2)] : []), ...favourites(30).map((c) => c.proc)]);
  return `<form id="goalform" novalidate><div data-f="what"><label for="gwhat">What do you want to do more of?</label><select id="gwhat" name="what">${group('Cases', kinds)}${group('Procedures you log', logged)}${pickerParts().parts.map((p) => group(p.title, names(p.groups.flatMap((g) => g.items.map((i) => i.name))))).join('')}</select></div>
    <div data-f="n"><label for="gn">How many?</label><div class="count-in"><button type="button" data-more="-1" aria-label="One fewer">−</button><input id="gn" name="n" type="number" inputmode="numeric" min="1" max="${GOAL_MAX}" value="${f.n}"><button type="button" data-more="1" aria-label="One more">+</button></div></div><div id="gsew">${sew(0, f.n)}</div>
    <div data-f="when" role="radiogroup" aria-label="By when?"><span class="lab" aria-hidden="true">By when?</span>${chips('when', [['week', 'Each week'], ['month', 'Each month'], ['date', 'By a date']], f.when, 'chips words')}</div>
    <div data-f="by" ${f.when === 'date' ? '' : 'hidden'}><label for="gby">Date</label><input id="gby" name="by" type="date" min="${day()}" value="${esc(f.by)}"><p class="tip">Cases count from ${f.from && f.from !== day() ? nice(f.from) : 'today'}.</p></div>
    <button class="main wide">Save goal</button>${f.id ? '<button type="button" class="link wide danger" data-do="dropgoal">Remove goal</button>' : ''}</form>`;
}
function openGoal(id) {
  const g = goals.find((x) => x.id === id);
  goalForm = g ? { ...g } : { id: '', what: me.level === 'student' ? 'clerked' : 'procedure', n: 5, when: 'month', by: '', from: '' };
  go('goal');
}
async function keepGoals(next) {
  try { await Store.set('goals', next); } catch (x) { failed(x); return false; }
  goals = next; return true;
}
async function saveGoal() {
  const f = goalForm, e = {};
  if (!(Number.isInteger(+f.n) && f.n >= 1 && f.n <= GOAL_MAX)) e.n = `Choose a number from 1 to ${GOAL_MAX}.`;
  if (f.when === 'date' && !f.by) e.by = 'Choose a date.'; else if (f.when === 'date' && f.by < day()) e.by = 'Choose today or a later date.';
  if (!f.id && goals.length >= 30) e.what = 'You have 30 goals. Remove one first.';
  if (!mark($('goalform'), e)) return;
  const g = cleanGoal({ ...f, id: f.id || uid(), from: f.from || day() });
  if (await keepGoals(f.id ? goals.map((x) => (x.id === f.id ? g : x)) : goals.concat(g))) { goalForm = null; go('progress'); toast('Goal saved'); }
}
async function dropGoal() {
  const was = goals;
  if (await keepGoals(goals.filter((g) => g.id !== goalForm.id))) { goalForm = null; go('progress'); toast('Goal removed', 'Undo', async () => { if (await keepGoals(was)) show(false); }); }
}
function goalInput(t) {
  goalForm[t.name] = t.name === 'n' ? +t.value : t.value;
  t.closest('[data-f]')?.querySelector('.err')?.remove();
  if (t.name === 'when') document.querySelector('[data-f=by]').hidden = t.value !== 'date';
  if (t.name === 'n' && goalForm.n >= 1 && goalForm.n <= GOAL_MAX) $('gsew').innerHTML = sew(0, Math.round(goalForm.n));
}
