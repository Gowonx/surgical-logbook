// The minimum workload: cases a resident needs before an exam, and what a student logs in one rotation.
// It is drawn on the calendar as a dashed line. Cases still to do are holes below it, and extra cases are sewn above it.

/* ---------- the exam target ---------- */
// { n, before, from, by, scope: 'neuro' | 'any', auto, off }. "before" is cases done before the person used this app.
// COSECSA neurosurgery, as given by Doc on 28 and 29 Dec 2026: 200 cases in two years of surgery, then 500 in four years of neurosurgery.
let target = null, targetForm = null;
const isDate = (v) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
const TARGET_MAX = 5000;
function cleanTarget(t) {
  if (!t || typeof t !== 'object') return null;
  if (t.off) return { off: true };
  const whole = (v, low) => Math.min(TARGET_MAX, Math.max(low, Math.round(+v) || low));
  if (!isDate(t.from) || !isDate(t.by) || t.by <= t.from) return null;
  return { n: whole(t.n, 1), before: whole(t.before, 0), from: t.from, by: t.by, scope: t.scope === 'neuro' ? 'neuro' : 'any', auto: !!t.auto };
}
// What a neurosurgery resident starts with. Exams are in December, so a training year is taken as a calendar year.
function presetTarget() {
  if (me?.level !== 'resident' || specOf(me.field) !== 'neuro' || !me.year) return null;
  const y = +me.year, now = new Date().getFullYear(), first = y <= 2, start = now - (first ? y - 1 : y - 3);
  return { n: first ? 200 : 500, before: 0, from: `${start}-01-01`, by: `${start + (first ? 1 : 3)}-12-31`, scope: first ? 'any' : 'neuro', auto: true };
}
// Made once and then kept, so it does not move when a new year begins. "was" is the person's post before a change to it:
// a new year of residency moves an untouched target, and going from general surgery to neurosurgery starts the next one.
async function syncTarget(was) {
  if (target?.off) return;
  const next = presetTarget(), stage = (p) => (p.level === 'resident' && specOf(p.field) === 'neuro' && p.year ? (+p.year <= 2 ? 1 : 2) : 0);
  if (was ? !((target?.auto && (was.year !== me.year || was.field !== me.field || was.level !== me.level)) || (next && stage(was) !== stage(me))) : target || !next) return;
  await Store.set('target', next); target = next;
}
const hasTarget = () => !!target && !target.off && me?.level === 'resident';
// Assisted and performed cases count, major or minor. Watching does not, and nor does everyday bedside work.
const counts = (c) => c.kind === 'procedure' && c.role >= 2 && c.group !== 'Everyday bedside procedures' && (target.scope !== 'neuro' || specialty(c) === 'neuro');
const monthNo = (d) => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1;
function targetNow() {
  const today = day(), list = cases.filter((c) => counts(c) && c.date >= target.from && c.date <= target.by), done = target.before + list.length, left = Math.max(0, target.n - done);
  const span = monthNo(target.by) - monthNo(target.from) + 1, months = Math.max(0, monthNo(target.by) - Math.max(monthNo(today), monthNo(target.from)) + 1);
  return { list, done, left, span, months, month: Math.ceil(target.n / span), pace: months ? Math.ceil(left / months) : 0 };
}
const monthName = (d) => `${FULL[d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
function paceText() {
  const t = targetNow();
  if (!t.left) return t.done > target.n ? `Minimum reached, with ${t.done - target.n} more.` : 'Minimum reached.';
  if (target.by < day()) return `${t.left} short on the exam date.`;
  return `${t.left} to go. ${t.months === 1 ? 'This is the last month.' : `About <b>${t.pace}</b> a month until ${monthName(target.by)}.`}`;
}
function examView() {
  if (!hasTarget()) return '';
  const t = targetNow(), each = Math.max(1, Math.ceil(target.n / 20)), n = Math.ceil(target.n / each), sewn = t.done >= target.n ? n : Math.floor(t.done / each), full = t.done >= target.n;
  return `<div class="goal"><span class="line"><b>${target.scope === 'neuro' ? 'Neurosurgery cases' : 'Cases assisted or performed'}</b><span class="${full ? 'full' : ''}">${full ? `${t.done} of ${target.n} ✓` : `${t.done} of ${target.n}`}</span></span>${sew(sewn, n)}<span class="mute">${each > 1 ? `One stitch is ${each} cases` : ''}${target.before ? `${each > 1 ? ' · ' : ''}${target.before} from before` : ''}</span></div>`;
}
// An exam number that STITCH filled in says where it comes from.
const ruleNote = () => (hasTarget() && target.auto ? `<p class="mute rule1">${target.n} in ${{ 2: 'two', 4: 'four' }[+target.by.slice(0, 4) - +target.from.slice(0, 4) + 1] || 'these'} years is the COSECSA number. Change it if your programme asks for another.</p>` : '');
const homeExam = () => (hasTarget() ? `<div class="head"><h2>Towards your exam</h2><button class="link" data-do="target">Change</button></div>${examView()}${!target.before && +me.year > 1 ? '<button class="link early" data-do="target">Add cases you did before using this app</button>' : ''}` : '');
function targetSection() {
  if (me.level !== 'resident') return '';
  if (!hasTarget()) return '<section class="own"><h2>Exam target</h2><p class="mute">The cases you need before your exam, spread over the months you have.</p><button class="wide" data-do="target">Set an exam target</button></section>';
  return `<section class="own"><div class="head"><h2>Towards your exam</h2><button class="link" data-do="target">Change</button></div>${examView()}${ruleNote()}<p class="mute">${paceText()} Assisted and performed cases count, major or minor. Observed cases do not.</p></section>`;
}

/* ---------- changing it ---------- */
function openTarget() {
  const y = new Date().getFullYear();
  targetForm = target && !target.off ? { ...target } : presetTarget() || { n: 200, before: 0, from: `${y}-01-01`, by: `${y + 1}-12-31`, scope: 'any' };
  go('target');
}
function targetView() {
  const f = targetForm, num = (k, t, tip) => `<div data-f="${k}"><label for="t${k}">${t}</label><input id="t${k}" name="${k}" type="number" inputmode="numeric" min="0" max="${TARGET_MAX}" value="${f[k]}">${tip ? `<p class="tip">${tip}</p>` : ''}</div>`, date = (k, t) => `<div data-f="${k}"><label for="t${k}">${t}</label><input id="t${k}" name="${k}" type="date" value="${esc(f[k])}"></div>`;
  return `<form id="targetform" class="plain" novalidate>${num('n', 'Cases you need')}${num('before', 'Done before you used this app', 'Count only those you assisted or performed.')}${date('from', 'Counting from')}${date('by', 'Exam date')}
    ${specOf(me.field) === 'neuro' ? `<div data-f="scope" role="radiogroup" aria-label="Which cases count?"><span class="lab" aria-hidden="true">Which cases count?</span>${chips('scope', [['neuro', 'Neurosurgery only'], ['any', 'All']], f.scope, 'chips words')}</div>` : ''}
    <p class="split" role="status">${splitText()}</p><button class="main wide">Save target</button>${target && !target.off ? '<button type="button" class="link wide danger" data-do="droptarget">Remove target</button>' : ''}</form>`;
}
function splitText() {
  const f = targetForm;
  if (!(isDate(f.from) && isDate(f.by) && f.by > f.from && +f.n > 0)) return '';
  const span = monthNo(f.by) - monthNo(f.from) + 1;
  return `That is a minimum of <b>${Math.ceil(f.n / span)}</b> a month${span >= 12 ? `, or <b>${Math.round(f.n / span * 12)}</b> a year` : ''}.`;
}
function targetInput(t) {
  targetForm[t.name] = t.type === 'number' ? (t.value === '' ? NaN : +t.value) : t.value;
  t.closest('[data-f]').querySelector('.err')?.remove();
  document.querySelector('.split').innerHTML = splitText();
}
async function saveTarget() {
  const f = targetForm, e = {}, whole = (v, low) => Number.isInteger(v) && v >= low && v <= TARGET_MAX;
  if (!whole(f.n, 1)) e.n = `Enter a number from 1 to ${TARGET_MAX}.`;
  if (!whole(f.before, 0)) e.before = 'Enter a number, or 0.';
  if (!isDate(f.from)) e.from = 'Enter a date.';
  if (!isDate(f.by)) e.by = 'Enter the exam date.'; else if (!e.from && f.by <= f.from) e.by = 'The exam has to be after the start.';
  if (!mark($('targetform'), e)) return;
  if (await keepTarget({ ...f, auto: false })) { targetForm = null; go(cameFrom); toast('Exam target saved'); }
}
async function keepTarget(t) {
  const next = cleanTarget(t);
  try { await Store.set('target', next); } catch (x) { failed(x); return false; }
  target = next; return true;
}
async function dropTarget() {
  const was = target;
  if (await keepTarget({ off: true })) { targetForm = null; go(cameFrom); toast('Exam target removed', 'Undo', async () => { if (await keepTarget(was)) show(false); }); }
}

/* ---------- a student's rotation ---------- */
const ROTATION = 4; // weeks, unless the person sets another length
// Where this rotation began: the start date of the post, or of an earlier post that belongs to the same rotation, or else its first case.
function rotationFrom() {
  let from = me.start;
  for (const p of posts) { if (!from || p.level !== 'student' || !sameRotation(p.rotation)) break; from = p.start || from; }
  return from || cases.filter((c) => sameRotation(c.rotation)).reduce((a, c) => (c.date < a ? c.date : a), day());
}
const sameRotation = (firm) => department().firms.includes(firmKey(firm));
const rotationCases = () => { const from = me.start ? rotationFrom() : ''; return cases.filter((c) => sameRotation(c.rotation) && c.date >= from); };

/* ---------- the calendar with a minimum line ---------- */
// Columns are { label, full, list, min, ahead }. Holes stop at the minimum, and extra cases start again above the line.
// With no minimum there is no line, and a few holes show where stitches will go.
const EXTRA = 8; // rows above the line before the rest is written as a number
const opens = (c) => (c.zoom ? `data-zoom="${c.zoom}" aria-description="Shows its ${c.zoom.length === 7 ? 'weeks' : 'days'}"` : '');
function lineCloth(cols, min, across, step, r, kind) {
  const each = Math.max(1, Math.ceil(min / (across * 10))), m = Math.ceil(min / each), line = Math.ceil(m / across), over = (c) => Math.max(0, Math.ceil(c.list.length / each) - m);
  const up = Math.min(EXTRA, Math.max(min ? 1 : 3, ...cols.map((c) => Math.ceil(over(c) / across)))), more = cols.some((c) => over(c) > EXTRA * across), w = (across - 1) * step + r * 2 + 4, edge = r + 2, gap = min ? 7 : 0, tall = (line + up) * step + gap + (more ? 14 : 0), lineY = tall - line * step - gap / 2;
  const say = (c) => `${c.full}: ${kindCount(c.list.length, kind)}${c.min ? `, minimum ${c.min}` : ''}`;
  const bars = cols.map((c, k) => {
    const n = Math.ceil(c.list.length / each), holes = min ? (c.min ? m : 0) : across * 3, shown = Math.min(n, m + EXTRA * across);
    const at = (i) => { const j = i < m ? i : i - m, row = Math.floor(j / across); return [edge + (j % across) * step, tall - row * step - step / 2 - (i < m ? 0 : line * step + gap)]; };
    return `<button ${opens(c)} data-month="${esc(say(c))}" aria-label="${esc(say(c))}"><svg viewBox="0 0 ${w} ${tall}"${stands('heat', shared(c.list, each, shown))} aria-hidden="true">${[...Array(Math.max(shown, holes))].map((_, i) => { const [x, y] = at(i); return i < shown ? cross(x, y, kind === 'procedure' ? 'op' : 'cl', r) : `<circle cx="${x}" cy="${y}" r="1.5"/>`; }).join('')}${n > shown ? `<text x="${w / 2}" y="10">+${(n - shown) * each}</text>` : ''}${k || !min ? '' : `<path class="min" d="M${-w} ${lineY}H${w * cols.length * 9}"/>`}</svg>${c.label}<b class="${c.min && c.list.length >= c.min ? 'met' : ''}">${c.ahead ? '–' : c.list.length}</b></button>`;
  }).join('');
  return { bars, each };
}
function yearCols(back, kind) {
  const now = new Date(), y = now.getFullYear() - back, t = targetNow();
  return { y, t, cols: MON.map((name, i) => { const k = `${y}-${String(i + 1).padStart(2, '0')}`; return { zoom: !back && i > now.getMonth() ? '' : k, label: name[0], full: `${FULL[i]} ${y}`, list: cases.filter((c) => c.date.startsWith(k) && (kind === 'procedure' ? counts(c) : c.kind === kind)), min: kind === 'procedure' && k >= target.from.slice(0, 7) && k <= target.by.slice(0, 7) ? t.month : 0, ahead: !back && i > now.getMonth() }; }) };
}
function rotationCols(kind) {
  const weeks = department().weeks || ROTATION, from = rotationFrom(), list = rotationCases().filter((c) => c.kind === kind), d = department(), at = (n) => { const x = new Date(`${from}T12:00`); x.setDate(x.getDate() + n); return day(x); };
  const past = Math.max(0, Math.floor((new Date(`${day()}T12:00`) - new Date(`${from}T12:00`)) / 864e5 / 7 + 0.01)), all = Math.max(weeks, past + 1), first = Math.max(0, Math.min(all - 6, past - 4)), last = Math.min(all, first + 6), min = Math.ceil(once(d.goals.map((g) => ({ what: g[1], n: g[2] }))).filter((g) => isClerking(g.what) === (kind === 'clerked')).reduce((a, g) => a + g.n, 0) / weeks);
  return { min, past, cols: [...Array(last - first)].map((_, i) => { const w = first + i; return { zoom: w > past ? '' : `w${w}`, label: all > 4 ? `Wk ${w + 1}` : `Week ${w + 1}`, full: `Week ${w + 1}`, list: list.filter((c) => c.date >= at(w * 7) && c.date < at(w * 7 + 7)), min: w < weeks ? min : 0, ahead: w > past }; }) };
}
