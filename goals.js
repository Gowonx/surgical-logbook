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
  major: ['Major procedures', (c) => c.kind === 'procedure' && c.size === 'Major'],
  minor: ['Minor procedures', (c) => c.kind === 'procedure' && c.size === 'Minor'],
  minorSeen: ['Minor procedures observed', (c) => c.size === 'Minor' && role(c, 1)],
  exam: ['Cases that count for the exam', (c) => (target ? counts(c) : role(c, 2, 5))],
};
const goalName = (what) => (what.startsWith('p:') ? what.slice(2) : COUNTS[what][0]);
const goalHit = (what) => (what.startsWith('p:') ? (c) => c.kind === 'procedure' && c.proc === what.slice(2) : COUNTS[what][1]);
const isClerking = (what) => ['clerked', 'emd', 'ward'].includes(what);

// Department goals, from the printed logbook of Kairuki University: orthopaedics, traumatology and neurosurgery rotation.
const DEPARTMENTS = [{
  hospital: /kairuki|hkmu/i, firms: ['ortho', 'neuro'], name: 'Orthopaedics and neurosurgery',
  goals: [['Clerking', 'emd', 5], ['Clerking', 'ward', 5], ['Major procedures', 'majorAssist', 5], ['Major procedures', 'majorSeen', 10], ['Minor procedures', 'minorDone', 2], ['Minor procedures', 'minorAssist', 5], ['Minor procedures', 'minorSeen', 10]],
}];
// Everywhere else, the usual number for one rotation in a surgical specialty, as given by Doc on 28 Dec 2026.
const USUAL = [['Clerking', 'clerked', 15], ['Procedures', 'minor', 15], ['Procedures', 'major', 15]];
function usualNumbers() {
  const firm = me.level === 'student' && specOf(me.rotation), f = firm && FIELDS.find((x) => x.key === firm);
  if (!f) return null;
  return DEPARTMENTS.find((d) => d.hospital.test(me.hospital) && d.firms.includes(firm)) || (f.place === 'Surgery' ? { firms: [firm], name: f.name, goals: USUAL, usual: true } : null);
}
// The rotation a student is in: { firms, name, goals: [[heading, what, minimum, maximum]], weeks, usual, by }. Numbers set in volumes.js come before the usual ones.
function department() {
  if (me.level !== 'student') return null;
  const base = usualNumbers(), firms = base?.firms || [firmKey(me.rotation)], v = setNumbers(firms);
  if (!v) return base;
  return { firms, name: base?.name || FIELDS.find((x) => x.key === firms[0])?.name || me.rotation, weeks: v.weeks, by: v.by, goals: v.rows.map((r) => [base?.goals.find((g) => g[1] === r.what)?.[0] || (isClerking(r.what) ? 'Clerking' : r.what === 'any' ? 'Cases' : 'Procedures'), r.what, r.n, r.max]) };
}

const isCount = (what) => typeof what === 'string' && (what.startsWith('p:') ? what.length > 2 : Object.hasOwn(COUNTS, what));
function cleanGoal(g) {
  const isDay = (v) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
  if (!g || !isCount(g.what) || !['week', 'month', 'date'].includes(g.when) || (g.when === 'date' && !(isDay(g.by) && isDay(g.from)))) return null;
  return { id: typeof g.id === 'string' && /^[\w-]{1,64}$/.test(g.id) ? g.id : uid(), what: g.what.slice(0, 122), n: Math.min(GOAL_MAX, Math.max(1, Math.round(+g.n) || 1)), when: g.when, by: g.when === 'date' ? g.by : '', from: g.when === 'date' ? g.from : '' };
}
const cleanGoals = (list) => (Array.isArray(list) ? list.slice(0, 30).map(cleanGoal).filter(Boolean) : []);

const daysAgo = (n) => { const d = new Date(); return day(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n)); };
const monday = () => daysAgo((new Date().getDay() + 6) % 7);
// fresh: the case that was just saved counts for it, so its stitch is sewn while you watch.
const tally = (g, list) => ({ ...g, fresh: !!sewnNow && list.includes(sewnNow), name: goalName(g.what), cl: isClerking(g.what), done: list.length, week: list.filter((c) => c.date >= daysAgo(6)).length });
function deptGoals() {
  const d = department(), mine = d ? rotationCases() : [];
  return d ? d.goals.map(([set, what, n, max]) => tally({ set, what, n, max: max || 0, note: '' }, mine.filter(goalHit(what)))) : [];
}
const ownGoals = () => goals.map((g) => {
  const from = g.when === 'week' ? monday() : g.when === 'month' ? `${day().slice(0, 8)}01` : g.from, over = g.when === 'date' && g.by < day(), by = g.by.slice(0, 4) === day().slice(0, 4) ? nice(g.by || day()).slice(0, -5) : nice(g.by || day());
  return { ...tally(g, cases.filter((c) => c.date >= from && (!g.by || c.date <= g.by) && goalHit(g.what)(c))), over, note: g.when === 'date' ? `${over ? 'ended' : 'by'} ${by}` : `each ${g.when}` };
});

/* ---------- drawing ---------- */
// Long goals run on to more rows, 15 stitches to a row. Past the minimum, "min", the holes are dots.
function sew(done, n, cl, min = n, fresh = false) {
  // Up to 20 lie on one line, a little closer from 16. More than that is shared out over lines of the same length, so that none is left over.
  const one = n > 15 && n <= 20, rows = n <= 20 ? 1 : Math.ceil(n / 15), PER = Math.ceil(n / rows), S = one ? 17.8 : 22, sewn = Math.min(done, n), cols = Math.min(n, PER), w = +(cols * S).toFixed(1), h = rows * 22 - 4, at = (i) => [+(9 + (i % PER) * S).toFixed(1), 9 + Math.floor(i / PER) * 22];
  const last = fresh ? sewn - 1 : -1, thread = [...Array(rows)].map((_, r) => { const a = r * PER, b = Math.min(sewn, a + PER) - 1, e = b === last ? b - 1 : b; return (e > a ? `<path class="join" d="M${at(a).join(' ')}H${at(e)[0]}"/>` : '') + (e < b && b > a ? `<path class="join fresh" pathLength="1" d="M${at(e).join(' ')}H${at(b)[0]}"/>` : ''); }).join('');
  return `<svg class="sew ${cl ? 'cl' : 'op'}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${thread}${[...Array(n)].map((_, i) => { const [x, y] = at(i); return i < sewn ? (i === last ? cross(x, y, 'fresh', one ? 4.8 : 5.2).replace('<path', '<path pathLength="1"') : cross(x, y, '', one ? 4.8 : 5.2)) : `<circle cx="${x}" cy="${y}" r="${i < min ? 2.2 : 1}"/>`; }).join('')}</svg>`;
}
// Personal goals open to be changed. Department goals do not.
function goalRow(g, week) {
  const full = g.done >= g.n, line = longSew(g), small = [week && (g.week ? `${g.week} this week` : 'None this week'), g.note, volNote(g), line.each > 1 && `One stitch is ${line.each} cases`].filter(Boolean).join(' · ').replace(/^[a-z]/, (l) => l.toUpperCase());
  const body = `<span class="line"><b>${esc(g.name)}</b><span class="${full ? 'full' : ''}">${full ? 'Done ✓' : `${g.done} of ${g.n}`}</span></span>${line.svg}${small ? `<span class="mute">${small}</span>` : ''}`;
  return g.id && !week ? `<button class="goal" data-goal="${esc(g.id)}">${body}</button>` : `<div class="goal">${body}</div>`;
}
const mustHit = (n) => (c) => c.list === 'intern' && c.group === n.group && c.proc === n.name && c.role >= n.from;
// On Home: the three goals nearest to done. Interns also have the procedures every intern must complete.
function homeGoals() {
  const dept = deptGoals(), mine = ownGoals().filter((g) => !g.over), must = me.level === 'intern' ? needs(cases).map((n) => ({ name: n.name, n: n.need, done: n.done, note: '', fresh: !!sewnNow && mustHit(n)(sewnNow), here: n.group === FIELDS.find((f) => f.key === specOf(me.rotation))?.name, week: cases.filter((c) => mustHit(n)(c) && c.date >= daysAgo(6)).length })) : [];
  const all = [...dept, ...must, ...mine], full = (g) => g.done >= g.n;
  if (!all.length && hasTarget()) return '';
  if (!all.length) return `<div class="head"><h2>Your goals</h2></div><p class="mute">Choose what you want to do more of, and watch it fill up stitch by stitch.</p><button class="wide" data-goal="new">Set a goal</button>`;
  // A goal someone set for themselves always gets a place beside the required ones.
  const near = (list) => [...list].sort((a, b) => full(a) - full(b) || !!b.week - !!a.week || !!b.here - !!a.here || b.done / b.n - a.done / a.n), set = near([...dept, ...must]), own = near(mine), keep = set.length ? own.slice(0, 1) : own.slice(0, 3);
  const top = [...set.slice(0, 3 - keep.length), ...keep];
  return `<div class="head"><h2>${keep.length || !set.length ? 'Your goals' : dept.length ? deptTitle(department()) : 'Required cases'}</h2><button class="link" data-go="profile">${all.length > top.length ? `See all ${all.length}` : 'Open'}</button></div>${top.map((g) => goalRow(g, true)).join('')}`;
}
// On Progress: the department's goals in full, then the person's own.
const deptTitle = (d) => (d.usual || d.by ? 'Rotation goals' : 'Department goals');
function deptView() {
  const d = department(), list = deptGoals(), sum = once(list);
  if (!d) return me.level === 'student' ? '<section class="own"><h2>Rotation goals</h2><p class="mute">How many cases you need in this rotation.</p><button class="wide" data-vol="open">Set the numbers</button></section>' : '';
  return `<div class="head"><h2>${deptTitle(d)}</h2>${d.by === 'inst' ? '' : '<button class="link" data-vol="open">Change numbers</button>'}</div><p class="sum"><b>${sum.reduce((a, g) => a + Math.min(g.done, g.n), 0)}</b> of ${sum.reduce((a, g) => a + g.n, 0)} cases</p><p class="mute">${esc(d.name)}, ${d.by ? `your own numbers for ${d.weeks} ${d.weeks === 1 ? 'week' : 'weeks'}` : d.usual ? 'the usual number for one rotation' : 'from the Kairuki logbook'}. A case counts as soon as you log it.</p>${[...new Set(list.map((g) => g.set))].map((s) => `<h3 class="cap">${s}</h3>${list.filter((g) => g.set === s).map((g) => goalRow(g)).join('')}`).join('')}`;
}
function ownView() {
  const list = ownGoals(), met = list.filter((g) => g.done >= g.n).length;
  return `<section class="own"><div class="gh"><h2>Your ${department() || me.level === 'intern' ? 'own ' : ''}goals</h2>${list.length ? `<span>${met} of ${list.length} done</span>` : ''}</div>${list.map((g) => goalRow(g)).join('') || '<p class="mute">Choose what to count, how many, and by when.</p>'}<button class="wide" data-goal="new">Set a goal</button></section>`;
}

/* ---------- setting one ---------- */
// Everything a goal can count, as the options of a list.
function goalOptions(now) {
  const opt = (v, t) => `<option value="${esc(v)}" ${v === now ? 'selected' : ''}>${esc(t)}</option>`, seen = new Set();
  const names = (list) => list.filter((n) => !seen.has(n) && seen.add(n)).map((n) => opt(`p:${n}`, n)).join('');
  const kinds = Object.keys(COUNTS).filter((k) => k !== 'exam' || hasTarget() || now === k).map((k) => opt(k, goalName(k))).join(''), group = (t, body) => (body ? `<optgroup label="${esc(t)}">${body}</optgroup>` : '');
  const logged = names([...(now.startsWith('p:') ? [now.slice(2)] : []), ...favourites(30).map((c) => c.proc)]);
  return `${group('Cases', kinds)}${group('Procedures you log', logged)}${pickerParts().parts.map((p) => group(p.title, names(p.groups.flatMap((g) => g.items.map((i) => i.name))))).join('')}`;
}
function goalView() {
  const f = goalForm;
  return `<form id="goalform" novalidate><div data-f="what"><label for="gwhat">What do you want to do more of?</label><select id="gwhat" name="what">${goalOptions(f.what)}</select></div>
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
  if (await keepGoals(f.id ? goals.map((x) => (x.id === f.id ? g : x)) : goals.concat(g))) { goalForm = null; go(cameFrom); toast('Goal saved'); }
}
async function dropGoal() {
  const was = goals;
  if (await keepGoals(goals.filter((g) => g.id !== goalForm.id))) { goalForm = null; go(cameFrom); toast('Goal removed', 'Undo', async () => { if (await keepGoals(was)) show(false); }); }
}
function goalInput(t) {
  goalForm[t.name] = t.name === 'n' ? +t.value : t.value;
  t.closest('[data-f]')?.querySelector('.err')?.remove();
  if (t.name === 'when') document.querySelector('[data-f=by]').hidden = t.value !== 'date';
  if (t.name === 'n' && goalForm.n >= 1 && goalForm.n <= GOAL_MAX) $('gsew').innerHTML = sew(0, Math.round(goalForm.n));
}
