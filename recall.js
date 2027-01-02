// What the logbook remembers for a person who is too busy to. It knows which case was the first of its kind and which was the first one done yourself,
// what was done on this day in another year, and what a finished post came to. Everything here is counted from the saved cases, and it is said once, in
// one plain line, where it is of use. Nothing is invented, nobody is cheered on, and nothing stands in the way of the next case.
let told = {}, closedAt = 0, tied = false; // what has been shown and need not be shown again (Store key "told"); the finished post that is open; whether the last signature was just given
const tell = (k, v) => { told = { ...told, [k]: v }; Store.set('told', told).catch(() => {}); };

/* ---------- each operation, case by case ---------- */
// For every procedure: where it stands among the others of its kind, and whether something changed with it. Worked out once, until the cases change.
let known = { of: null, n: -1, map: null };
function opFacts() {
  if (known.of === cases && known.n === cases.length) return known.map;
  const by = new Map(), map = new Map();
  orderly(cases).forEach((c) => { const k = skillKey(c); if (!k) return; if (!by.has(k)) by.set(k, []); by.get(k).push(c); });
  by.forEach((list, key) => { let most = 0; list.forEach((c, at) => { map.set(c.id, { key, list, at, turn: !at ? 'first' : c.role >= 3 && most < 3 ? 'self' : c.role === 5 && most < 5 ? 'alone' : '' }); most = Math.max(most, c.role); }); });
  known = { of: cases, n: cases.length, map }; return map;
}
const TURN = { self: 'first done yourself', alone: 'first done independently' };
// The first one in the logbook is not always the first one in a life. It is called "your first" for students and interns, and for a resident whose logbook
// goes back to the start of the training, in the resident's own specialty. For everyone else it is the first one logged, which is always true.
const fromStart = (f) => ['student', 'intern'].includes(me.level) || (!target?.before && +me.year > 0 && f.list[0].list === specOf(me.field) && orderly(cases)[0].date <= addDays(day(), 90 - 365 * (me.year - 1)));
const turnSay = (f) => (fromStart(f) ? `your ${TURN[f.turn]}` : { self: 'first logged as done yourself', alone: 'first logged as independent' }[f.turn]), upper = (s) => s[0].toUpperCase() + s.slice(1);
// What came before the first one done yourself.
function leadUp(f) { const l = f.list.slice(0, f.at), helped = l.filter((c) => c.role === 2).length, saw = l.length - helped; return helped ? `after ${helped} assisted` : `after ${saw} observed`; }
// On the page of a case: its place on the thread of its operation. Opens that operation, case by case.
function nthLine(c) {
  const f = opFacts().get(c.id), n = f?.list.length; if (!n || n < 2) return '';
  const say = f.turn === 'self' ? `${upper(turnSay(f))}, ${leadUp(f)}` : f.turn === 'alone' ? upper(turnSay(f)) : f.turn && fromStart(f) ? `Your first of ${n}` : `Number ${f.at + 1} of your ${n}`;
  // As many of its neighbours as fit in a short row: those before it are sewn, those after it are paler.
  const MOST = 19, from = Math.max(0, Math.min(n - MOST, f.at - Math.floor(MOST / 2))), row = f.list.slice(from, from + MOST), x = (i) => 8 + i * 10 + (i > f.at - from ? 5 : i < f.at - from ? 0 : 2.5), w = x(row.length - 1) + 7;
  return `<button class="nth ${TURN[f.turn] ? 'turned' : ''}" data-thread="${esc(f.key)}"><svg viewBox="0 0 ${w} 18" width="${w}" height="18" aria-hidden="true">${row.map((_, i) => { const me1 = i + from - f.at; return cross(x(i), 9, !me1 ? 'this' : me1 > 0 ? 'later' : 'was', me1 ? 2.7 : 5.2); }).join('')}</svg><span>${say.replace(/ (\S+)$/, ` <span>$1${icon('next')}</span>`)}</span></button>`;
}
// What the message says after saving a new case. A first one is only worth a word once there is something to compare it with.
function savedWords(c) {
  if (cases.length === 1) return ['Your first case is saved'];
  const f = opFacts().get(c.id); if (!f) return null;
  if (TURN[f.turn]) return [`Saved. ${c.proc}: ${turnSay(f)}`, 'See all', () => openThread(f.key)];
  return f.turn === 'first' && cases.length > 10 ? [`Saved. ${c.proc}: ${fromStart(f) ? 'your first one' : 'the first one logged'}`] : null;
}
function openThread(key) { angle = 'role'; single = true; oneKey = key; allProcs = false; openCase = null; go('progress'); }

/* ---------- one line on Home, on the right day ---------- */
const yearsAgo = (n) => (n === 1 ? 'A year ago today' : `${n} years ago today`);
const recallRow = (title, say, label, attr) => `<button class="draft recall" ${attr}><span><b>${title}</b><span>${say}</span></span><i>${label}</i></button>`;
// A case of this very day in an earlier year, but only a first one that something grew from. So it comes up now and then, and not every week.
function onThisDay() {
  const now = day(), y = +now.slice(0, 4), then = cases.filter((c) => c.date.slice(5) === now.slice(5) && c.date < now); if (!then.length) return '';
  const first = orderly(cases)[0], ago = (c) => yearsAgo(y - +c.date.slice(0, 4));
  if (first.date.slice(5) === now.slice(5)) return recallRow(`${ago(first)} you logged your first case`, `${esc(first.kind === 'procedure' ? first.proc : first.dx)}. ${cases.length - 1} more since.`, 'See it', `data-open="${esc(first.id)}"`);
  const worth = then.map((c) => { const f = opFacts().get(c.id); if (!f) return null; const since = f.list.slice(f.at + 1), own = doneSelf(since); return { c, f, since: since.length, own, score: since.length < 3 ? 0 : { self: 2, first: 1 }[f.turn] || 0 }; }).filter((x) => x?.score).sort((a, b) => b.score - a.score || b.since - a.since)[0];
  if (!worth) return '';
  const { c, f, since, own } = worth, did = !fromStart(f) ? (f.turn === 'self' ? 'you first logged one done yourself' : 'you logged your first one') : f.turn === 'self' ? 'you did one yourself for the first time' : `you ${c.role === 1 ? 'observed' : c.role === 2 ? 'assisted in' : 'did'} your first one`;
  return recallRow(esc(c.proc), `${ago(c)} ${did}. ${since} more since${own && c.role < 3 ? `, ${own} done yourself` : ''}.`, 'See them', `data-thread="${esc(f.key)}"`);
}
// In the first three weeks of January: the year that has just ended, until it has been opened once.
function yearDone() {
  const y = thisYear() - 1, list = cases.filter((c) => c.date.startsWith(`${y}`)), own = doneSelf(list.filter((c) => c.kind === 'procedure')); if (day().slice(5) > '01-21' || list.length < 5 || told.year === y) return '';
  return recallRow(`Your ${y} is complete`, `${count(list.length)}${own ? `, ${own} done yourself` : ''}`, 'Look back', `data-year="${y}"`);
}
// An unfinished case comes first: then this line waits for another visit.
const recallNote = () => (cases.length && !openForms().length ? onThisDay() || yearDone() : '');

/* ---------- a finished post ---------- */
const sameText = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const postCases = (p) => orderly(cases).filter((c) => sameText(c.rotation, p.rotation) && sameText(c.hospital, p.hospital) && (!p.start || c.date >= p.start) && (!p.end || c.date <= p.end));
const openPost = (i) => { closedAt = i; go('closed'); };
// Two edges of cloth brought together, with a stitch for each case, so the more was done there the longer the seam. s is how far along it is sewn, from 0
// to 1, and a is where the seam begins.
const SEAM = { get w() { return wide() ? 640 : 360; }, h: 92, gap: 25 };
function seamPath(s, a) {
  const { w, h } = SEAM, N = 48, gap = Math.min(SEAM.gap, (w - 2 * a) * .16), L = w - 2 * a, half = (u) => gap * Math.sin(Math.PI * u) ** .7 * Math.min(1, Math.max(0, (u - s) / .2)), at = (u, up) => `${(a + u * L).toFixed(1)} ${(h / 2 + up * half(u)).toFixed(2)}`;
  const us = [...Array(N + 1)].map((_, i) => i / N); return `M${us.map((u) => at(u, -1)).join('L')}L${us.reverse().map((u) => at(u, 1)).join('L')}Z`;
}
function seamOf(n) {
  const each = Math.ceil(n / (SEAM.w / 12)), k = Math.ceil(n / each), { w, h } = SEAM, step = Math.min(19, (w - 32) / k), r = Math.min(5.4, step * .3), x0 = (w - (k - 1) * step) / 2, a = Math.round(Math.min(x0 - step * .5, w / 2 - 44));
  return { each, svg: `<svg class="seamed" data-a="${a}" viewBox="0 0 ${w} ${h}" style="--w:${+(r * .46).toFixed(1)}" aria-hidden="true"><path class="slit" d="${seamPath(1, a)}"/><path class="edge" d="M${a} ${h / 2}H${w - a}"/>${[...Array(k)].map((_, i) => cross(+(x0 + i * step).toFixed(1), h / 2, 'op', +r.toFixed(1))).join('')}</svg>` };
}
// Drawn closed. When the post was closed a moment ago it is sewn once from left to right (moments.js decides whether anything may move).
function sewShut() {
  const svg = document.querySelector('.seamed'), slit = svg?.querySelector('.slit'), marks = [...(svg?.querySelectorAll('.op') || [])]; if (!slit) return;
  const { w } = SEAM, a = +svg.dataset.a, when = marks.map((m) => (parseFloat(m.getAttribute('d').slice(1)) - a) / (w - 2 * a)), TIME = 820, start = performance.now(); marks.forEach((m) => { m.style.opacity = 0; }); slit.setAttribute('d', seamPath(-.2, a));
  const end = () => { slit.setAttribute('d', seamPath(1, a)); marks.forEach((m) => { m.style.opacity = ''; }); };
  const turn = (now) => {
    const t = Math.min(1, Math.max(0, now - start - 180) / TIME), s = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; if (!svg.isConnected || document.hidden || t >= 1) return end();
    slit.setAttribute('d', seamPath(s * 1.2 - .2, a)); marks.forEach((m, i) => { if (m.style.opacity && when[i] <= s) { m.style.opacity = ''; m.setAttribute('pathLength', 1); m.classList.add('sewing'); setTimeout(() => m.classList.remove('sewing'), 400); } }); requestAnimationFrame(turn);
  };
  requestAnimationFrame(turn);
}
// Who a person worked with most there.
function mostWith(list) { const m = new Map(); list.forEach((c) => { const n = c.sup.trim(), k = noTitle(n); if (n) m.set(k, { n, t: (m.get(k)?.t || 0) + 1 }); }); return [...m.values()].sort((a, b) => b.t - a.t)[0]; }
function closedView() {
  const p = posts[closedAt]; if (!p) return views.post();
  const list = postCases(p), ops = list.filter((c) => c.kind === 'procedure'), own = doneSelf(ops), kinds = new Set(ops.map((c) => c.proc)).size, open = new Set(unsigned().map((c) => c.id)), left = list.filter((c) => open.has(c.id)).length, with1 = asks('sup') && mostWith(list), place = p.hospital.match(/\(([^()]+)\)$/)?.[1] || p.hospital, back = `<button class="link back" data-go="post">${icon('back')}Your post</button>`;
  const when = p.start || p.end ? `${p.start ? nice(p.start) : 'Start not set'} to ${p.end ? nice(p.end) : 'end not set'}` : '', top = `${back}<h2 class="what">${esc(p.rotation)}</h2><p class="mute">${esc(place)}${when ? `. ${when}` : ''}.</p>`;
  if (!list.length) return `${top}<p>No cases were logged in this post.</p>`;
  const { each, svg } = seamOf(list.length), last = list[list.length - 1], name = (c) => esc(c.kind === 'procedure' ? c.proc : c.dx), sub = (c) => (c.kind === 'procedure' ? ROLES[c.role - 1][0] : 'Clerkship');
  return `${top}<figure class="closing">${svg}</figure>${each > 1 ? `<p class="mute small">One stitch is ${each} cases.</p>` : ''}
    <div class="facts"><p><b>${list.length}</b><span>${list.length === 1 ? 'case' : 'cases'}</span></p>${own ? `<p><b>${own}</b><span>done yourself</span></p>` : ''}${kinds ? `<p><b>${kinds}</b><span>${kinds === 1 ? 'kind' : 'kinds'} of procedure</span></p>` : ''}${with1 && with1.t > 1 ? `<p><b>${with1.t}</b><span>with ${esc(with1.n)}</span></p>` : ''}</div>
    ${left ? `<div class="note"><p><b>${left === list.length ? (left === 1 ? 'It is not signed.' : 'None of them are signed.') : `${count(left)} ${left === 1 ? 'is' : 'are'} not signed.`}</b> It is easier to ask while people there still know you.</p><button data-closing="sign">Get ${left === 1 ? 'it' : 'them'} signed</button></div>` : ''}
    ${list.length > 1 ? `<div class="head"><h2>First and last</h2></div><div class="thread">${entry(list[0], name(list[0]), sub(list[0]))}${entry(last, name(last), sub(last))}</div>` : ''}
    <div class="stack"><button class="wide" data-closing="pdf">Export this post as PDF</button><button class="wide" data-closing="share">Share it as a picture</button></div>`;
}
function closingDo(what) {
  const p = posts[closedAt], list = postCases(p), open = new Set(unsigned().map((c) => c.id));
  if (what === 'sign') { const ids = list.filter((c) => open.has(c.id)).map((c) => c.id); startSign(); signing.ids = new Set(ids); signing.back = 'closed'; if (location.hash === '#sign') show(); }
  else if (what === 'pdf') { rangeKind = 'dates'; range = { from: p.start || list[0].date, to: p.end || list[list.length - 1].date }; go('export'); }
  else { cameFrom = 'profile'; recap = { span: 'post', title: '', hide: new Set(), from: 'closed' }; go('recap'); }
}
Object.assign(PAGE_VIEWS, { closed: closedView }); Object.assign(PAGES, { closed: 'Earlier post' });

/* ---------- the last signature ---------- */
// A reef knot: two loops through each other, each strand over, under and over the other one. s is how much slack is left in it.
function knotPaths(s) {
  const b = 17 + 17 * s, a = 14.5 + 7 * s, i = 4.1 + 2.4 * s, far = 900, top = (k, y) => `M${-k * far} ${y * i}H${-k * (b + 9)}C${-k * (b - 2)} ${y * i} ${-k * 6} ${y * i * 1.1} 0 ${y * (a + i) / 2}S${k * (b - 12)} ${y * a} ${k * (b - 5)} ${y * a}`;
  const strand = (k) => `${top(k, -1)}C${k * (b + 7)} ${-a} ${k * (b + 7)} ${a} ${k * (b - 5)} ${a}C${k * (b - 12)} ${a} ${k * 6} ${a * .92} 0 ${(a + i) / 2}S${-k * (b - 2)} ${i} ${-k * (b + 9)} ${i}H${-k * (b + 24)}`;
  const mid = (y) => `M-7 ${y * ((a + i) / 2 - (a - i) * .3)}C-3 ${y * ((a + i) / 2 - (a - i) * .13)} 3 ${y * ((a + i) / 2 + (a - i) * .13)} 7 ${y * ((a + i) / 2 + (a - i) * .3)}`;
  return [strand(1), strand(-1), mid(-1), mid(1)].map((d) => d.replace(/-?\d+\.\d+/g, (v) => (+v).toFixed(1)));
}
const knotSvg = () => { const [l, r, u, d] = knotPaths(0), two = (k, x, c) => `<path class="under" data-k="${k}" d="${x}"/><path class="${c}" data-k="${k}" d="${x}"/>`; return `<svg class="knot" viewBox="-60 -23 120 46" aria-hidden="true">${two(0, l, 'l')}${two(1, r, 'r')}${two(2, u, 'l')}${two(3, d, 'l')}</svg>`; };
// Loose first, then pulled tight. The wait is longer when a page is still turning back over it.
function pullTight(wait = 260) {
  const svg = document.querySelector('.knot'), all = [...(svg?.querySelectorAll('[data-k]') || [])], start = performance.now(); if (!all.length) return;
  const set = (s) => { const p = knotPaths(s); all.forEach((x) => x.setAttribute('d', p[x.dataset.k])); };
  const turn = (now) => { const t = Math.min(1, Math.max(0, now - start - wait) / 560); if (!svg.isConnected || document.hidden || t >= 1) return set(0); set((1 - t) ** 3); requestAnimationFrame(turn); };
  set(1); requestAnimationFrame(turn);
}
const tiedOff = () => tied && cases.length > 0 && !unsigned().length;
const tiedWords = () => { const by = new Set(cases.map((c) => noTitle(c.sign?.name || (verified(c) && c.sub.by) || '')).filter(Boolean)).size; return `<div><p class="sum">Every case is signed</p><p class="pace">${count(cases.length)}, by ${by === 1 ? 'one supervisor' : `${by} supervisors`}.</p></div>`; };

/* ---------- small things ---------- */
// After midnight a case was most likely done the day before. The form says so, and one tap puts it right.
const smallHours = () => new Date().getHours() < 5;
const lateNote = (f) => (!f.id && !f.dateSet && f.date === day() && smallHours() ? `<p class="tip late">It is past midnight. <button type="button" class="inline" data-late="1">Use yesterday, ${nice(daysAgo(1)).slice(0, -5)}</button></p>` : '');
// A search that finds nothing because the operation has not been logged yet.
function notYet() {
  if (filter.kind || filter.proc || search.trim().length < 3) return null;
  const all = searchFor(search); if (!all.length || all.some((x) => x.month || x.dept)) return null;
  const fits = (name) => { const t = ` ${spelt(name)} `; return all.every((x) => x.say.some((w) => hasWord(t, w))); }, lists = [...new Set([specOf(me.rotation), specOf(me.field), 'general', ...Object.keys(LISTS)])].filter((k) => LISTS[k]);
  for (const list of lists) { const groups = LISTS[list].groups; for (let g = 0; g < groups.length; g++) { const i = groups[g].items.findIndex((p) => fits(p.name)); if (i >= 0) return { at: `${list}.${g}.${i}`, name: groups[g].items[i].name }; } }
  return null;
}
const emptyList = (all) => { const p = notYet(); return p ? `<p><b>${esc(p.name)}</b> is not in your logbook yet.</p><button data-begin="${p.at}" data-name="${esc(p.name)}">Log your first one</button>` : all; };

document.addEventListener('click', (e) => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.thread) openThread(d.thread);
  else if (d.year) { tell('year', +d.year); recap = { span: 'year', title: '', hide: new Set(), from: 'home' }; go('recap'); }
  else if (d.past) openPost(+d.past);
  else if (d.closing) closingDo(d.closing);
  else if (d.late) { form.date = daysAgo(1); form.dateSet = true; const t = document.querySelector('#case [name=date]'); t.value = form.date; e.target.closest('.late').remove(); t.focus({ preventScroll: true }); keepDraft(); countLeft(); dateWords(); }
  else if (d.begin) { const was = form; search = ''; openCase = null; backTo({ ...blank(), ...procAt(d.begin, d.name) }); putAside(was); }
});
// A tab that is left in the background says that a case in it was not finished.
document.addEventListener('visibilitychange', () => { document.title = document.hidden && wide() && form && begunForm(form) ? 'Unfinished case · STITCH' : 'STITCH'; });
