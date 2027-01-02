// The Progress screen: an overview with one finding from each angle, and a page for each angle.
// Everything here is worked out from the saved cases. Each view returns a teal part, starting with one sentence (.sum), and what goes below it.
let angle = '', single = false, allProcs = false, angleGroup = '', monthBack = 0, oneKey = '', techKey = '';
// How wide the charts are drawn. On a phone that is the width of the page, so that their words keep their size. desk.js sets other widths, and 0 to go back.
const CHART = { at: 0, big: false, get w() { return this.at || Math.max(288, Math.min(460, document.documentElement.clientWidth - 32)); }, set w(v) { this.at = v; } };
const ANGLES = { body: ['Body', bodyView], role: ['Your part', roleView], pace: ['Pace', paceView], range: ['Range', rangeView], technique: ['Technique', techView], month: ['Month', monthView], patients: ['Patients', patientsView] };
const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const addDays = (d, n) => { const x = new Date(`${d}T12:00`); x.setDate(x.getDate() + n); return day(x); };
const between = (a, b) => Math.round((new Date(`${b}T12:00`) - new Date(`${a}T12:00`)) / 864e5);
const opsNow = () => cases.filter((c) => c.kind === 'procedure');
const cloth = (sum, sub, body) => `<section class="cloth vis"><p class="sum">${sum}</p>${sub ? `<p class="pace">${sub}</p>` : ''}${body}</section>`;
const firstCase = '<button class="main wide" data-go="log">Log a case</button>';
const orderly = (l) => [...l].sort((a, b) => a.date.localeCompare(b.date) || a.made - b.made);
const doneSelf = (l) => l.filter((c) => c.role >= 3).length;
const share = (n, of) => (of ? Math.round(n / of * 100) : 0);
const entry = (k, title, sub) => `<button class="case" data-open="${esc(k.id)}"><span class="when"><b>${+k.date.slice(8)}</b><span> ${MON[k.date.slice(5, 7) - 1]}</span></span><span class="entry ${k.kind === 'procedure' ? '' : 'cl'}">${caseMark(k)}<b>${title}</b><span class="mute">${sub}</span></span></button>`;

/* ---------- Role: from watching to working alone ---------- */
const STEP = ['Observed', 'Assisted', 'Direct', 'Indirect', 'Independent'];
function stepCols() {
  const ops = opsNow(), first = ops.reduce((a, c) => (c.date < a ? c.date : a), day()), now = new Date();
  if (between(first, day()) < 70) { const n = Math.max(4, Math.floor(between(first, day()) / 7) + 1), start = addDays(day(), -7 * n + 1); return [...Array(n)].map((_, i) => { const a = addDays(start, i * 7), b = addDays(a, 6); return { label: i === n - 1 ? 'Now' : `${+a.slice(8)} ${MON[a.slice(5, 7) - 1]}`, full: `Week from ${nice(a)}`, list: ops.filter((c) => c.date >= a && c.date <= b) }; }); }
  return [...Array(12)].map((_, i) => { const k = day(new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)).slice(0, 7); return { label: CHART.big ? MON[k.slice(5) - 1] : MON[k.slice(5) - 1][0], full: `${FULL[k.slice(5) - 1]} ${k.slice(0, 4)}`, list: ops.filter((c) => c.date.startsWith(k)) }; });
}
function stepsView() {
  const ops = opsNow(), cols = stepCols(), W = CHART.w, L = CHART.big ? 92 : 76, RH = CHART.big ? 46 : 38, H = RH * 5 + 24, cw = (W - L) / cols.length, x = (i) => L + cw * (i + .5), y = (r) => RH * (5 - r) + RH / 2;
  const cell = (c, r) => c.list.filter((k) => k.role === r).length, most = Math.max(1, ...cols.flatMap((c) => [1, 2, 3, 4, 5].map((r) => cell(c, r)))), big = Math.min(CHART.big ? 13 : 8.6, cw / 2 - 2.5);
  const own = (l) => l.filter((c) => c.role >= 3).length, half = Math.floor(cols.length / 2), recent = cols.slice(cols.length > 6 ? -3 : -Math.ceil(cols.length / 2)).flatMap((c) => c.list), early = cols.slice(0, cols.length > 6 ? 3 : half).flatMap((c) => c.list), pc = (l) => Math.round(own(l) / l.length * 100), weeks = cols.length < 12 || cols[0].full.startsWith('Week');
  const sum = !ops.length ? 'No procedures yet' : recent.length >= 8 && early.length >= 8 ? `You did <b>${pc(recent)}%</b> of your procedures yourself` : own(ops) ? `You did <b>${own(ops)}</b> of ${pl(ops.length, 'procedure')} yourself` : `You assisted in <b>${ops.filter((c) => c.role === 2).length}</b> of ${pl(ops.length, 'procedure')}`;
  const sub = !ops.length ? 'Each one you log is sewn at the step you took part in.' : recent.length >= 8 && early.length >= 8 ? (weeks ? `In the last ${Math.ceil(cols.length / 2)} weeks. It was ${pc(early)}% before that.` : `In the last 3 months. A year ago it was ${pc(early)}%.`) : own(ops) ? 'The rest you observed or assisted.' : 'None done yourself yet.';
  // The thread runs through your average step, only between months that have cases.
  const mean = cols.map((c, i) => (c.list.length ? [x(i), y(c.list.reduce((a, k) => a + k.role, 0) / c.list.length)] : null)).filter(Boolean);
  const svg = `<svg class="steps"${stands('part', cols.flatMap((c) => [1, 2, 3, 4, 5].map((r) => c.list.filter((k) => k.role === r)).filter((l) => l.length)))} viewBox="0 0 ${W} ${H}" role="img" aria-label="Your part in each ${weeks ? 'week' : 'month'}">${STEP.map((s, i) => `<text x="0" y="${y(i + 1) + 4.5}">${s}</text>`).join('')}${cols.map((c, i) => [1, 2, 3, 4, 5].map((r) => { const n = cell(c, r); return n ? cross(x(i), y(r), 'op', 2.6 + (big - 2.6) * Math.sqrt(n / most)) : `<circle cx="${x(i)}" cy="${y(r)}" r="1.3"/>`; }).join('')).join('')}${mean.length > 1 ? `<path class="over" d="M${mean.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}"/>` : ''}${cols.map((c, i) => `<text class="mid" x="${x(i)}" y="${H - 3}">${c.label}</text><rect data-say="${esc(`${c.full}: ${pl(c.list.length, 'procedure')}${c.list.length ? `, ${own(c.list)} done yourself` : ''}`)}" x="${x(i) - cw / 2}" y="0" width="${cw}" height="${H}"/>`).join('')}</svg>`;
  const list = skills(), show = allProcs ? list : list.slice(0, 5);
  const row = (p) => { const at = [1, 2, 3, 4, 5].map((r) => cases.filter((c) => skillKey(c) === p.k && c.role === r).length), px = (r) => 8 + (r - 1) * 24, on = at.map((n, i) => (n ? i + 1 : 0)).filter(Boolean), a = on[0], b = on[on.length - 1]; return `<button class="skill climb" data-one="${esc(p.k)}"><span><b>${esc(p.c.proc)}</b><span class="mute">${ROLES[b - 1][0]}${at[b - 1] < p.n ? `, ${at[b - 1]} of ${p.n}` : `, ${p.n === 1 ? 'once' : `all ${p.n}`}`}</span></span><svg class="sew op" viewBox="0 0 112 18" width="112" height="18" aria-hidden="true">${b > a ? `<path class="join" d="M${px(a)} 9H${px(b)}"/>` : ''}${at.map((n, i) => (n ? cross(px(i + 1), 9, '', 5.2) : `<circle cx="${px(i + 1)}" cy="9" r="2.2"/>`)).join('')}</svg></button>`; };
  return cloth(sum, sub, `${svg}<div class="legend"><span><svg viewBox="0 0 12 12">${cross(6, 6, 'op')}</svg>Bigger stitch, more cases</span><span><svg viewBox="0 0 16 12" style="width:18px"><path class="over" d="M0 9L16 3"/></svg>Your average step</span></div>`)
    + (list.length ? `<div class="head"><h2>How far you have got</h2></div><p class="mute small">Five steps, from observed to independent.</p>${show.map(row).join('')}${list.length > 5 ? `<button class="link" data-all="1">${allProcs ? 'Show fewer' : `See all ${list.length}`}</button>` : ''}` : firstCase);
}
// Two stretches of the same length, side by side: the first and the latest.
function roleView() {
  if (single && skills().length) return `${oneView()}<button class="link" data-skill="${esc((skills().find((x) => x.k === oneKey) || skills()[0]).k)}">See these cases</button>`;
  return stepsView() + thenPart();
}
function thenPart() {
  const ops = orderly(opsNow()), first = ops[0]?.date || day(), total = between(first, day()) + 1, len = total >= 180 ? 90 : Math.floor(total / 2), a1 = addDays(first, len - 1), b0 = addDays(day(), 1 - len), A = ops.filter((c) => c.date <= a1), B = ops.filter((c) => c.date >= b0);
  const span = len === 90 ? '3 months' : len >= 14 ? `${Math.round(len / 7)} weeks` : `${len} days`, short = (d) => `${MON[d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const early = A.length < 4 || B.length < 4 || len < 7;
  if (early) return '';
  const kinds = (l) => new Set(l.map((c) => c.proc)).size, major = (l) => l.filter((c) => c.size === 'Major').length, row = (t, p, q) => `<div class="tn"><span>${p}</span><b>${t}</b><span class="nowv">${q}</span></div>`, when = (p, q) => (short(p) === short(q) ? `${+p.slice(8)}–${+q.slice(8)} ${MON[q.slice(5, 7) - 1]}` : len === 90 ? `${short(p).slice(0, 3)}–${short(q)}` : `${+p.slice(8)} ${MON[p.slice(5, 7) - 1]}–${+q.slice(8)} ${MON[q.slice(5, 7) - 1]}`);
  const watched = !doneSelf(A) && !doneSelf(B), hands = (l) => share(watched ? l.filter((c) => c.role === 2).length : doneSelf(l), l.length);
  return `<div class="head"><h2>Then and now</h2></div><p class="mute small">Your first ${span} beside your last ${span}.</p><div class="tns"><div class="tn"><span class="mute">${when(first, a1)}</span><b></b><span class="mute">${when(b0, day())}</span></div>${row(watched ? 'Assisted' : 'Done yourself', `${hands(A)}%`, `${hands(B)}%`)}${row('Procedures', A.length, B.length)}${row('Major', `${share(major(A), A.length)}%`, `${share(major(B), B.length)}%`)}${row('Different procedures', kinds(A), kinds(B))}</div>`;
}

/* ---------- One procedure, case by case ---------- */
function oneView() {
  const list = skills();
  if (!list.length) return cloth('No procedures yet', 'Each procedure gets a line of its own, from your first one onwards.', '') + firstCase;
  const p = list.find((x) => x.k === oneKey) || list[0], l = orderly(cases.filter((c) => skillKey(c) === p.k)), RH = CHART.big ? 46 : 38, room = CHART.w - 84, GAP = Math.max(21, Math.min(CHART.big ? 60 : 48, room / l.length)), W = Math.max(room, l.length * GAP), H = RH * 5 + 24, x = (i) => (i + .5) * GAP, y = (r) => RH * (5 - r) + RH / 2, best = p.best, at = l.findIndex((c) => c.role === best);
  const how = ['', 'observed', 'assisted', 'under direct supervision', 'under indirect supervision', 'independently'], turns = [1, 2, 3, 4, 5].map((r) => l.findIndex((c) => c.role === r)).filter((i, k, a) => i >= 0 && l.slice(0, i).every((c) => c.role < l[i].role)).reverse();
  const svg = `<svg class="steps line1"${stands('one', l.map((c) => [c]))} viewBox="0 0 ${W} ${H}" style="width:${W}px" role="img" aria-label="Your part in each ${esc(p.c.proc)}">${[1, 2, 3, 4, 5].map((r) => `<path class="rule" d="M0 ${y(r)}H${W}"/>`).join('')}${l.length > 1 ? `<path class="over" d="M${l.map((c, i) => `${x(i)} ${y(c.role)}`).join('L')}"/>` : ''}${l.map((c, i) => cross(x(i), y(c.role), 'op', 6)).join('')}${l.map((c, i) => (i === 0 || (i + 1) % 5 === 0 ? `<text class="mid" x="${x(i)}" y="${H - 3}">${i + 1}</text>` : '')).join('')}${l.map((c, i) => `<rect data-say="${esc(`Number ${i + 1}, ${nice(c.date)}: ${ROLES[c.role - 1][0].toLowerCase()}`)}" x="${x(i) - GAP / 2}" y="0" width="${GAP}" height="${H}"/>`).join('')}</svg>`;
  return cloth(`<b>${l.length}</b> ${l.length === 1 ? 'case' : 'cases'} of ${esc(p.c.proc[0].toLowerCase() === p.c.proc[0] || /^[A-Z]{2}/.test(p.c.proc) ? p.c.proc : p.c.proc[0].toLowerCase() + p.c.proc.slice(1))}`, l.length > 1 && at > 0 ? best === 5 ? `You first worked independently at number ${at + 1}.` : `You reached ${ROLES[best - 1][0].toLowerCase()} at number ${at + 1}.` : `Highest step so far: ${ROLES[best - 1][0].toLowerCase()}.`, `<div class="onewrap"><svg class="steps names" viewBox="0 0 76 ${H}" aria-hidden="true">${STEP.map((s, i) => `<text x="0" y="${y(i + 1) + 4.5}">${s}</text>`).join('')}</svg><div class="slide" id="slide" tabindex="0" role="group" aria-label="Cases in order">${svg}</div></div>`)
    + `<div class="head"><h2>Turning points</h2></div><div class="thread">${turns.map((i) => entry(l[i], i ? `First ${how[l[i].role]}` : `Your first, ${how[l[i].role]}`, `Number ${i + 1}, ${l[i].date.slice(0, 4)}`)).join('')}</div><div class="head"><h2>Choose another</h2></div>${(allProcs ? list : list.filter((q) => q !== p).slice(0, 5)).map((q) => `<button class="skill pick1" data-one="${esc(q.k)}"><b>${esc(q.c.proc)}</b><span>${q.n}</span></button>`).join('')}${list.length > 6 ? `<button class="link" data-all="1">${allProcs ? 'Show fewer' : `See all ${list.length}`}</button>` : ''}`;
}

/* ---------- Pace: where you stand on the way to the number you need ---------- */
// Cases past a goal's number are saved but do not count, so this agrees with the goals list.
function rotationCounted() {
  const mine = [...rotationCases()].sort((a, b) => a.date.localeCompare(b.date));
  return once(deptGoals()).flatMap((g) => mine.filter(goalHit(g.what)).slice(0, g.n));
}
function course() {
  if (hasTarget()) return { n: target.n, from: target.from, by: target.by, before: target.before, list: cases.filter((c) => counts(c) && c.date >= target.from && c.date <= target.by), end: 'Exam', unit: 'month' };
  if (department()) { const from = rotationFrom(); return { n: once(deptGoals()).reduce((a, g) => a + g.n, 0), from, by: addDays(from, (department().weeks || ROTATION) * 7 - 1), before: 0, list: rotationCounted(), end: 'End of rotation', unit: 'week' }; }
  return null;
}
function roadView() {
  const c = course(), today = day(), list = [...(c ? c.list : cases)].sort((a, b) => a.date.localeCompare(b.date)), from = c ? c.from : list[0]?.date || today, before = c?.before || 0, done = before + list.length;
  let by = c ? c.by : today; if (between(from, by) < 14) by = addDays(from, 14);
  const at = today > by ? by : today, span = between(from, by), gone = Math.max(1, between(from, at)), W = CHART.w, H = CHART.big ? 340 : 236, T = 26, B = 24, R = 8;
  const should = c ? Math.round(c.n * Math.min(1, gone / span)) : 0, off = done - should;
  // The pace of the last three months, or of a shorter time if that is all there is.
  const back = Math.min(gone, c?.unit === 'week' ? 14 : 91), recent = list.filter((k) => k.date > addDays(at, -back)).length, perDay = recent / back, left = c ? Math.max(0, c.n - done) : 0, need = perDay ? Math.ceil(left / perDay) : Infinity, enough = list.length >= 10, reach = enough && c && left ? (need <= span - gone ? { d: gone + need, v: c.n } : { d: span, v: done + Math.round(perDay * (span - gone)) }) : null;
  const top = Math.max(c?.n || 0, done, 10) * 1.03, x = (d) => R + d / span * (W - R * 2), y = (v) => H - B - v / top * (H - B - T), f = (v) => v.toFixed(1);
  paceAt = { c, done, gone, span, from, x, y, W, perDay, reach };
  let v = before; const pts = [[0, v]]; list.forEach((k) => pts.push([Math.max(0, between(from, k.date)), ++v])); pts.push([gone, v]);
  const each = Math.max(1, [1, 5, 10, 25, 50, 100, 250].find((e) => top / e <= 21) || 500), marks = pts.filter(([, n], i) => n && n % each === 0 && pts[i - 1]?.[1] !== n);
  const month = (d) => `${FULL[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`, when = (d) => (c.unit === 'week' ? nice(d).slice(0, -5) : month(d));
  const sum = !list.length ? 'Your road starts with the first case' : !c ? `<b>${done}</b> cases since ${nice(from)}` : done >= c.n ? `<b>${done}</b> cases, minimum reached` : off >= 0 ? `<b>${off}</b> ${off === 1 ? 'case' : 'cases'} ahead of the minimum` : `<b>${-off}</b> ${off === -1 ? 'case' : 'cases'} behind the minimum`;
  const sub = !c || !left ? '' : reach ? (reach.v >= c.n ? `At your pace you reach ${c.n} ${c.unit === 'week' ? 'on' : 'in'} ${when(addDays(from, reach.d))}.` : `At your pace you will have about ${reach.v} of ${c.n} by ${when(c.by)}.`) : `${c.n} by ${when(c.by)}. Your own pace shows after 10 cases.`;
  const holes = reach ? [...Array(Math.max(1, Math.round((x(reach.d) - x(gone)) / 11)))].map((_, i, a) => { const t = (i + 1) / a.length; return `<circle cx="${f(x(gone + (reach.d - gone) * t))}" cy="${f(y(done + (reach.v - done) * t))}" r="1.9"/>`; }).join('') : '';
  const years = c?.unit === 'month' ? [...Array(+by.slice(0, 4) - +from.slice(0, 4) + 1)].map((_, i) => { const yr = +from.slice(0, 4) + i, a = Math.max(0, between(from, `${yr}-01-01`)), b = Math.min(span, between(from, `${yr}-12-31`)); return b - a > 60 ? `<text class="mid" x="${f(x((a + b) / 2))}" y="${H - 5}">${yr}</text>${a ? `<path class="tick" d="M${f(x(a))} ${H - B}v6"/>` : ''}` : ''; }).join('') : `<text x="${R}" y="${H - 5}">${nice(from).slice(0, -5)}</text><text class="end" x="${W - R}" y="${H - 5}">${c || by !== today ? nice(by).slice(0, -5) : 'Today'}</text>`;
  const nx = x(gone), nameLeft = nx > `${done} today`.length * (CHART.big ? 8.6 : 7.2) + 12, low = !!c && off < 0, svg = `<svg class="road"${stands('pace', marks.map(([, m]) => list.slice(Math.max(0, m - before - each), Math.max(0, m - before))))} viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(sum.replace(/<[^>]+>/g, ''))}">${c ? `<path class="min" d="M${x(0)} ${f(y(0))}L${x(span)} ${f(y(c.n))}"/><text class="end gold" x="${W - R}" y="${f(y(c.n) - 10)}">${c.end}, ${c.n}</text>` : ''}<path class="base" d="M${R} ${H - B}H${W - R}"/>${holes}${list.length ? `<path class="run" d="M${pts.map(([d, n]) => `${f(x(d))} ${f(y(n))}`).join('L')}"/>` : ''}${marks.map(([d, n]) => cross(+f(x(d)), +f(y(n)), 'op', 4.6)).join('')}${list.length ? `<circle class="now" cx="${f(nx)}" cy="${f(y(done))}" r="4.5"/><text class="${low ? (nx < W - 90 ? '' : 'end') : nameLeft ? 'end' : ''} strong" x="${f(low ? (nx < W - 90 ? nx + 9 : W - R) : nameLeft ? nx - 10 : nx + 11)}" y="${f(low ? Math.min(H - B - 6, y(done) + (nx < W - 90 ? 18 : 36)) : Math.max(14, y(done) - 8))}">${done} today</text>` : ''}${years}</svg>`;
  const pace = c && list.length ? `<div class="facts"><p><b>${c.unit === 'week' ? (perDay * 7).toFixed(0) : (perDay * 30.4).toFixed(0)}</b><span>a ${c.unit}, your pace now</span></p><p><b>${left ? Math.ceil(left / Math.max(1, (span - gone) / (c.unit === 'week' ? 7 : 30.4))) : 0}</b><span>a ${c.unit} needed from here</span></p></div>` : '';
  // The cases worth remembering along the way.
  const miles = [], mark = (k, t) => k && miles.push({ k, t }), ops = list.filter((k) => k.kind === 'procedure');
  mark(list[0], 'First case'); mark(ops.find((k) => k.role === 3), 'First done yourself'); mark(ops.find((k) => k.role === 5), 'First independent'); [50, 100, 250, 500].forEach((n) => mark(list[n - 1 - before], `Case ${n}`));
  miles.sort((a, b) => b.k.date.localeCompare(a.k.date));
  return cloth(sum, sub, svg + `<div class="legend">${list.length ? `<span><svg viewBox="0 0 12 12">${cross(6, 6, 'op')}</svg>${each > 1 ? `Every ${each} cases` : 'One case'}</span>` : ''}${c ? '<span><svg viewBox="0 0 18 12" style="width:20px"><path class="min" d="M0 6H18"/></svg>Minimum</span>' : ''}${holes ? '<span><svg viewBox="0 0 18 12" style="width:20px"><circle cx="3" cy="6" r="2"/><circle cx="10" cy="6" r="2"/><circle cx="17" cy="6" r="2"/></svg>Your pace</span>' : ''}</div>`)
    + pace + (miles.length ? `<div class="head"><h2>Along the way</h2></div><div class="thread">${miles.map(({ k, t }) => `<button class="case" data-open="${esc(k.id)}"><span class="when"><b>${+k.date.slice(8)}</b><span> ${MON[k.date.slice(5, 7) - 1]}</span></span><span class="entry ${k.kind === 'procedure' ? '' : 'cl'}">${caseMark(k)}<b>${t}</b><span class="mute">${esc(k.kind === 'procedure' ? k.proc : k.dx)}, ${k.date.slice(0, 4)}</span></span></button>`).join('')}</div>` : firstCase);
}
function paceView() {
  return roadView() + (me.level === 'resident' ? `<button class="link early" data-do="target">${hasTarget() ? 'Change exam target' : 'Set an exam target'}</button>` : me.level === 'student' && department()?.by !== 'inst' ? '<button class="link early" data-vol="open">Change numbers</button>' : '');
}

/* ---------- Range: what you have done, and what you have never done ---------- */
function rangeView() {
  const key = me.level === 'intern' ? 'intern' : specOf(me.field) || specOf(me.rotation) || 'general', L0 = LISTS[key], mine = FIELDS.find((f) => f.key === specOf(me.rotation))?.name;
  const of = (p) => cases.filter((c) => c.kind === 'procedure' && c.proc === p.name), groups = L0.groups.map((g) => ({ name: g.name, items: g.items.map((p) => { const l = of(p), best = Math.max(0, ...l.map((c) => c.role)); return { name: p.name, n: l.length, best, last: l.reduce((a, c) => (c.date > a ? c.date : a), '') }; }) }));
  if (me.level === 'intern') groups.sort((a, b) => (b.name === mine) - (a.name === mine));
  const all = groups.flatMap((g) => g.items), hands = all.filter((p) => p.best >= 2).length, seen = all.filter((p) => p.best === 1).length;
  const g = groups.find((x) => x.name === angleGroup) || (me.level === 'intern' ? groups[0] : [...groups].sort((a, b) => b.items.some((p) => p.n) - a.items.some((p) => p.n) || b.items.filter((p) => !p.n).length - a.items.filter((p) => !p.n).length)[0]), half = (x, y, r, cls = 'op') => `<path class="${cls}" d="M${x - r} ${y + r}l${2 * r} ${-2 * r}"/>`, mark = (p, x, y, r, cls) => (p.best >= 2 ? cross(x, y, cls, r) : p.best ? half(x, y, r, cls) : `<circle cx="${x}" cy="${y}" r="${cls ? 1.7 : 2.2}"/>`);
  const PER = 7, line = (k) => { const h = Math.ceil(k.items.length / PER) * 21; return `<button data-group="${esc(k.name)}" aria-pressed="${k === g}"><span>${esc(k.name)}</span><svg${stands('range', k.items.filter((p) => p.best >= 2).map(of))} viewBox="0 0 ${PER * 21} ${h}" width="${PER * 21}" height="${h}" aria-hidden="true">${k.items.map((p, i) => mark(p, 10.5 + (i % PER) * 21, 10.5 + Math.floor(i / PER) * 21, 5.6, 'op')).join('')}</svg></button>`; };
  const ago = (d) => { const n = between(d, day()); return n < 1 ? 'today' : n < 14 ? `${pl(n, 'day')} ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : `${Math.round(n / 30.4)} months ago`; };
  const rusty = all.filter((p) => p.best >= 2 && between(p.last, day()) >= 60).sort((a, b) => a.last.localeCompare(b.last)).slice(0, 3);
  return cloth(`<b>${hands}</b> of ${all.length} ${key === 'intern' ? 'internship' : L0.label.toLowerCase()} procedures`, `Assisted or done at least once.${seen ? ` You have only observed ${seen} more.` : ''}`, `<div class="range">${groups.map(line).join('')}</div><div class="legend"><span><svg viewBox="0 0 12 12">${cross(6, 6, 'op')}</svg>Assisted or done</span><span><svg viewBox="0 0 12 12">${half(6, 6, 4)}</svg>Observed</span><span><svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="2.4"/></svg>Never</span></div>`)
    + `<div class="head"><h2 id="grp">${esc(g.name)}</h2></div><div class="items">${g.items.map((p) => `<p class="${p.n ? '' : 'none'}"><svg class="sew op" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">${mark(p, 9, 9, 5.2, '')}</svg><span>${esc(p.name)}</span><span class="mute">${p.n ? `${p.n}` : 'never'}</span></p>`).join('')}</div>`
    + (rusty.length ? `<div class="head"><h2>Longest since your last one</h2></div><div class="items">${rusty.map((p) => `<p><span>${esc(p.name)}</span><span class="mute">${ago(p.last)}</span></p>`).join('')}</div>` : '');
}

/* ---------- Technique: time, approaches and the parts you did (from details.js) ---------- */
const middle = (a) => { const s = [...a].sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const five = (m) => Math.round(m / 5) * 5;
function techView() {
  const ops = opsNow(), told = ops.filter((c) => c.mins || c.approach || c.parts || c.comp), list = skills().map((p) => ({ ...p, l: orderly(told.filter((c) => skillKey(c) === p.k)) })).filter((p) => p.l.length).sort((a, b) => b.l.length - a.l.length);
  if (!list.length) return cloth('Nothing to show yet', 'Add the approach, time or parts you did when you log a procedure, and they are compared here.', '') + (cases.length ? '' : firstCase);
  const p = list.find((x) => x.k === techKey) || list[0], timed = p.l.filter((c) => c.mins), n = timed.length, name = p.c.proc;
  const W = CHART.w, L = 40, H = CHART.big ? 320 : 190, B = 24, T = 14, top = Math.max(60, Math.ceil(Math.max(0, ...timed.map((c) => c.mins)) / 60) * 60), stepM = top > 360 ? 120 : top > 120 ? 60 : 30, x = (i) => L + 10 + (n > 1 ? i / (n - 1) : .5) * (W - L - 20), y = (m) => T + (1 - m / top) * (H - T - B);
  const run = timed.map((c, i) => middle(timed.slice(Math.max(0, i - 4), i + 1).map((k) => k.mins))), first = n >= 10 ? five(middle(timed.slice(0, 5).map((c) => c.mins))) : 0, last = n >= 10 ? five(middle(timed.slice(-5).map((c) => c.mins))) : 0, r = n > 30 ? 3.6 : 5;
  const svg = n ? `<svg class="steps"${stands('time', timed.map((c) => [c]))} viewBox="0 0 ${W} ${H}" role="img" aria-label="Operating time, case by case">${[...Array(top / stepM + 1)].map((_, i) => `<path class="rule" d="M${L} ${y(i * stepM)}H${W}"/><text x="0" y="${y(i * stepM) + 4.5}">${stepM < 60 ? `${i * stepM} m` : `${i * stepM / 60} h`}</text>`).join('')}${timed.map((c, i) => cross(+x(i).toFixed(1), +y(c.mins).toFixed(1), 'op', r)).join('')}${n > 4 ? `<path class="over" d="M${run.map((m, i) => (i < 2 ? '' : `${x(i).toFixed(1)} ${y(m).toFixed(1)}`)).filter(Boolean).join('L')}"/>` : ''}<text class="mid" x="${x(0)}" y="${H - 3}">1</text>${n > 1 ? `<text class="mid" x="${x(n - 1)}" y="${H - 3}">${n}</text>` : ''}${timed.map((c, i) => `<rect data-say="${esc(`${nice(c.date)}: ${hm(c.mins)}${c.approach ? `, ${c.approach.toLowerCase()}` : ''}`)}" x="${x(i) - Math.max(4, (W - L) / n / 2)}" y="0" width="${Math.max(8, (W - L) / n)}" height="${H}"/>`).join('')}</svg><div class="legend"><span><svg viewBox="0 0 12 12">${cross(6, 6, 'op')}</svg>One case</span>${n > 4 ? '<span><svg viewBox="0 0 16 12" style="width:18px"><path class="over" d="M0 9L16 3"/></svg>Typical of the last five</span>' : ''}</div>` : '';
  const a = APPROACH[name], row = (t, c, of) => `<div class="goal"><span class="line"><b>${esc(t)}</b><span>${c || 'none yet'}</span></span>${sew(c ? Math.max(1, Math.round(c / of * 15)) : 0, 15)}</div>`, withA = p.l.filter((c) => c.approach), withP = p.l.filter((c) => c.parts), comp = told.filter((c) => c.comp), bad = (k) => comp.filter((c) => c.comp === k).length, hours = Math.round(told.reduce((s, c) => s + (c.mins || 0), 0) / 60);
  return cloth(first ? (last === first ? `<b>${hm(last)}</b>, the same as at first` : `<b>${hm(last)}</b> now, <b>${hm(first)}</b> at first`) : `<b>${n}</b> timed ${n === 1 ? 'operation' : 'operations'}`, `${esc(name)}.${first ? ' Typical time of your last five and first five.' : ''}`, svg)
    + (a && withA.length ? `<div class="head"><h2>${{ Approach: 'Approaches', Technique: 'Techniques', Site: 'Sites', Region: 'Regions', Level: 'Levels', 'Entry point': 'Entry points', Incision: 'Incisions', Side: 'Sides' }[a[0]]}</h2></div>${a[1].map((t) => row(t, withA.filter((c) => c.approach === t).length, withA.length)).join('')}` : '')
    + (withP.length ? `<div class="head"><h2>Parts you did</h2></div><p class="mute small">Out of ${withP.length}. You did ${withP.filter((c) => c.parts.length === 3).length} from skin to skin.</p>${PARTS.map((t) => row(t, withP.filter((c) => c.parts.includes(t)).length, withP.length)).join('')}` : '')
    + (list.length > 1 ? `<div class="head"><h2>Choose another</h2></div>${list.filter((q) => q !== p).slice(0, allProcs ? 99 : 4).map((q) => `<button class="skill pick1" data-tech="${esc(q.k)}"><b>${esc(q.c.proc)}</b><span>${q.l.length}</span></button>`).join('')}${list.length > 5 ? `<button class="link" data-all="1">${allProcs ? 'Show fewer' : `See all ${list.length}`}</button>` : ''}` : '')
    + `<div class="head"><h2>All your operations</h2></div><div class="facts below"><p><b>${hours} hours</b><span>operating, where you noted the time</span></p>${comp.length ? `<p><b>${bad('Minor') + bad('Major')} of ${comp.length}</b><span>had a complication${bad('Major') ? `, ${bad('Major')} major` : ''}</span></p>` : ''}</div>`;
}

/* ---------- Month: a page for each month ---------- */
function monthView() {
  const now = new Date(), all = orderly(cases), key = (b) => day(new Date(now.getFullYear(), now.getMonth() - b, 1)).slice(0, 7), oldest = all[0]?.date.slice(0, 7) || key(0);
  while (monthBack > 0 && key(monthBack) < oldest) monthBack--;
  const k = key(monthBack), y = +k.slice(0, 4), m = +k.slice(5), list = all.filter((c) => c.date.startsWith(k)), last = key(monthBack + 1), half = !monthBack && now.getDate() < new Date(y, m, 0).getDate() && now.getDate() < new Date(y, m - 1, 0).getDate(), was = all.filter((c) => c.date.startsWith(last) && (!half || +c.date.slice(8) <= now.getDate())).length, than = `${half ? `by ${now.getDate()} ` : ''}${FULL[(m + 10) % 12]}`, days = new Date(y, m, 0).getDate(), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const rows = Math.ceil((lead + days) / 7), CW = CHART.w / 7, RH = CHART.big ? 60 : 44, H = rows * RH + 20, diff = list.length - was, name = FULL[m - 1];
  // Each day holds its cases, up to four stitches. More than that is written as a number.
  const spot = { 1: [[0, 0]], 2: [[-7.5, 0], [7.5, 0]], 3: [[-7.5, -6], [7.5, -6], [0, 7]], 4: [[-7.5, -7], [7.5, -7], [-7.5, 7], [7.5, 7]] };
  const cells = [...Array(days)].map((_, i) => { const at = lead + i, x = (at % 7 + .5) * CW, yy = 20 + Math.floor(at / 7) * RH + RH / 2 - 5, d = `${k}-${String(i + 1).padStart(2, '0')}`, l = list.filter((c) => c.date === d), n = Math.min(4, l.length); return `${l.length ? spot[n].map(([a, b], j) => cross(x + a, yy + b, l[j].kind === 'procedure' ? 'op' : 'cl', l.length === 1 ? 7 : 4.8)).join('') : `<text class="mid faint" x="${x}" y="${yy + 4}">${i + 1}</text>`}${l.length > 4 ? `<text class="gold" x="${x + 14}" y="${yy - 5}">${l.length}</text>` : ''}<rect data-say="${esc(`${nice(d)}: ${pl(l.length, 'case')}`)}" x="${at % 7 * CW}" y="${yy - RH / 2 + 2}" width="${CW}" height="${RH}"/>`; }).join('');
  const seen = new Map(), news = [];
  all.filter((c) => c.kind === 'procedure').forEach((c) => { const best = seen.get(c.proc) || 0; if (c.date.startsWith(k)) { if (!best) news.push([c, esc(c.proc), `New to you. ${ROLES[c.role - 1][0]}`]); else if (c.role > best) news.push([c, esc(c.proc), `First time ${['', 'observed', 'assisting', 'under direct supervision', 'under indirect supervision', 'independently'][c.role]}`]); } seen.set(c.proc, Math.max(best, c.role)); });
  const sum = list.length ? `<b>${list.length}</b> ${list.length === 1 ? 'case' : 'cases'}${was ? (diff ? `, ${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than ${than}` : `, the same as ${than}`) : ''}` : 'No cases';
  const ops = list.filter((c) => c.kind === 'procedure'), top = Object.entries(ops.reduce((a, c) => ({ ...a, [c.proc]: (a[c.proc] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0];
  return `<section class="cloth vis" id="monthpage"><div class="turn"><button data-turn="1" aria-label="Earlier month" ${key(monthBack + 1) < oldest ? 'disabled' : ''}>${icon('back')}</button><b>${name} ${y}</b><button data-turn="-1" aria-label="Later month" ${monthBack ? '' : 'disabled'}>${icon('next')}</button></div><p class="sum">${sum}</p><svg class="steps"${stands('month', [...Array(days)].flatMap((_, i) => { const l = list.filter((c) => +c.date.slice(8) === i + 1); return l.slice(0, 4).map((c, j) => (j === 3 ? l.slice(3) : [c])); }))} viewBox="0 0 ${CHART.w} ${H}" role="img" aria-label="Cases on each day of ${name}">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => `<text class="mid" x="${(i + .5) * CW}" y="11">${d}</text>`).join('')}${cells}</svg>${list.some((c) => c.kind === 'clerked') ? `<div class="legend"><span><svg viewBox="0 0 12 12">${cross(6, 6, 'op')}</svg>Procedure</span><span><svg viewBox="0 0 12 12">${cross(6, 6, 'cl')}</svg>Clerkship</span></div>` : ''}</section>`
    + (ops.length ? `<div class="facts"><p><b>${doneSelf(ops)} of ${ops.length}</b><span>procedures done yourself</span></p><p><b>${top[1]} ${top[1] === 1 ? 'time' : 'times'}</b><span>${top[1] === 1 ? 'was the most for any procedure' : esc(top[0])}</span></p></div>` : '')
    + (news.length ? `<div class="head"><h2>New this month</h2></div><div class="thread">${news.reverse().slice(0, 6).map((n) => entry(...n)).join('')}</div>` : ops.length ? '<div class="head"><h2>New this month</h2></div><p class="mute">Nothing for the first time this month.</p>' : cases.length ? '' : firstCase);
}

/* ---------- Patients: who they were, and how they came ---------- */
function patientsView() {
  const all = cases.length, n = cases.filter((c) => c.age && c.sex).length, apart = !n && all > 0; // a logbook can leave out the age or the sex
  const ages = [...AGES].reverse(), of = (a, s) => cases.filter((c) => c.age === a && c.sex === s).length, most = Math.max(1, ...AGES.flatMap((a) => [of(a, 'Male'), of(a, 'Female')])), PER = CHART.big ? Math.floor((CHART.w - 76) / 36) : 7, S = 18, each = Math.max(1, Math.ceil(most / (CHART.big ? PER * 2 : 21))), MID = 76, half = CHART.w / 2, L = half - MID / 2, R = half + MID / 2;
  let y = 26; const body = ages.map((a) => { const m = of(a, 'Male'), f = of(a, 'Female'), lines = Math.max(1, Math.ceil(Math.max(m, f) / each / PER)), top = y + 7; y += lines * S + 14; const side = (c, dir) => (c ? [...Array(Math.ceil(c / each))].map((_, j) => cross(dir < 0 ? L - 9 - (j % PER) * S : R + 9 + (j % PER) * S, top + Math.floor(j / PER) * S + S / 2, 'op', 5.4)).join('') : `<circle cx="${dir < 0 ? L - 9 : R + 9}" cy="${top + S / 2}" r="1.5"/>`); return `${side(m, -1)}${side(f, 1)}<text class="mid" x="${half}" y="${top + lines * S / 2 + 4.5}">${SHORT[a] || a}</text><rect data-say="${esc(`${a}: ${m} male, ${f} female`)}" x="0" y="${top - 7}" width="${CHART.w}" height="${lines * S + 14}"/>`; }).join('');
  const kids = cases.filter((c) => AGES.indexOf(c.age) < 3).length, none = AGES.filter((a) => !cases.some((c) => c.age === a));
  const line = (t, c, tot) => { const q = c ? Math.max(1, Math.round(c / tot * 15)) : 0; return `<div class="goal"><span class="line"><b>${t}</b><span>${c}</span></span>${sew(q, 15)}</div>`; }, ops = opsNow();
  return cloth(apart ? `<b>${all}</b> ${all === 1 ? 'patient' : 'patients'}` : n ? `<b>${kids}</b> of ${n} patients were children` : 'No patients yet', apart ? 'Your logbook does not ask for both their age and sex.' : !n ? 'Their ages and sex are sewn here as you log. No names are ever kept.' : none.length ? (none.length < 3 ? `None yet aged ${none.map((a) => a.toLowerCase()).join(' or ')}.` : '') : 'Every age group is represented.', `<svg class="steps"${stands('people', ages.flatMap((a) => ['Male', 'Female'].flatMap((s) => { const l = cases.filter((c) => c.age === a && c.sex === s); return shared(l, each, Math.ceil(l.length / each)); })))} viewBox="0 0 ${CHART.w} ${y + 4}" role="img" aria-label="Patients by age and sex"><text class="end strong" x="${L}" y="13">Male</text><text class="mid" x="${half}" y="13">Age</text><text class="strong" x="${R}" y="13">Female</text>${body}</svg>${n ? `<div class="legend"><span><svg viewBox="0 0 12 12">${cross(6, 6, 'op')}</svg>${each > 1 ? `About ${each} patients` : 'One patient'}</span></div>` : ''}`)
    + (all ? `${ops.some((c) => c.urgency) ? `<div class="head"><h2>How they came</h2></div>${line('Emergency', ops.filter((c) => c.urgency === 'Emergency').length, ops.length)}${line('Elective', ops.filter((c) => c.urgency === 'Elective').length, ops.length)}` : ''}${!cases.some((c) => c.setting) ? '' : `<div class="head"><h2>Where you saw them</h2></div>${['Theatre', 'EMD', 'Ward', 'Outpatient clinic'].map((s) => line(SHORT[s] || s, cases.filter((c) => c.setting === s).length, all)).join('')}<p class="mute small">A full row would be all of your cases.</p>`}${afterSection()}` : firstCase);
}

/* ---------- small pictures beside each finding ---------- */
const parts = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };
const mini = (body) => `<svg class="mini" viewBox="0 0 76 36" width="76" height="36" aria-hidden="true">${body}</svg>`;
const PIC = {
  body: () => bodyMini(),
  role() { const cols = stepCols(), w = 68 / cols.length, pts = cols.map((c, i) => (c.list.length ? [4 + w * (i + .5), 33 - (c.list.reduce((a, k) => a + k.role, 0) / c.list.length - 1) * 7.5] : null)).filter(Boolean); return mini([1, 3, 5].map((r) => `<path class="rule" d="M2 ${33 - (r - 1) * 7.5}H74"/>`).join('') + (pts.length > 1 ? `<path class="t" d="M${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}"/>` : '') + (pts.length ? cross(...pts[pts.length - 1].map((v) => +v.toFixed(1)), 'op', 4) : '')); },
  pace() { const c = course(), l = orderly(c ? c.list : cases), from = c ? c.from : l[0]?.date || day(), end = c ? c.by : day(), span = Math.max(1, between(from, end)), b = c?.before || 0, top = Math.max(c?.n || 0, b + l.length, 1), P = (d, v) => `${(3 + Math.min(span, Math.max(0, d)) / span * 70).toFixed(1)} ${(33 - v / top * 29).toFixed(1)}`, pts = [P(0, b), ...l.map((k, i) => P(between(from, k.date), b + i + 1))]; return mini(`${c ? `<path class="m" d="M3 33L73 ${33 - c.n / top * 29}"/>` : '<path class="rule" d="M2 33H74"/>'}${l.length ? `<path class="t" d="M${pts.join('L')}"/>${cross(...pts[pts.length - 1].split(' ').map(Number), 'op', 4)}` : ''}`); },
  range() { const [a, b] = (parts(rangeView()).querySelector('.sum').textContent.match(/\d+/g) || [0, 1]).map(Number), q = a ? Math.max(1, Math.round(a / b * 12)) : 0; return mini([...Array(12)].map((_, i) => { const x = 8 + (i % 6) * 12, y = 11 + Math.floor(i / 6) * 14; return i < q ? cross(x, y, 'op', 3.8) : `<circle cx="${x}" cy="${y}" r="1.8"/>`; }).join('')); },
  technique() { const l = parts(techView()).querySelector('.steps .over'), ops = opsNow().filter((c) => c.mins); if (!ops.length) return mini([...Array(5)].map((_, i) => `<circle cx="${10 + i * 14}" cy="18" r="1.8"/>`).join('')); return mini((l ? `<g transform="translate(-6 2) scale(${(80.5 / CHART.w).toFixed(3)} .17)"><path class="t" style="stroke-width:10" d="${l.getAttribute('d')}"/></g>` : '') + (l ? '' : ops.slice(0, 5).map((_, i) => cross(10 + i * 14, 18, 'op', 3.8)).join(''))); },
  month() { const k = day().slice(0, 7), n = [0, 0, 0, 0, 0]; cases.forEach((c) => { if (c.date.startsWith(k)) n[Math.min(4, Math.floor((c.date.slice(8) - 1) / 7))]++; }); const each = Math.max(1, Math.ceil(Math.max(...n) / 3)); return mini(n.map((v, i) => { const x = 10 + i * 14, q = Math.ceil(v / each); return q ? [...Array(q)].map((_, j) => cross(x, 30 - j * 11, 'op', 3.8)).join('') : `<circle cx="${x}" cy="30" r="1.8"/>`; }).join('')); },
  patients() { const n = AGES.map((a) => cases.filter((c) => c.age === a).length), top = Math.max(1, ...n); return mini(n.map((v, i) => { const x = 8 + i * 12, q = v ? Math.max(1, Math.round(v / top * 3)) : 0; return q ? [...Array(q)].map((_, j) => cross(x, 30 - j * 11, 'op', 3.8)).join('') : `<circle cx="${x}" cy="30" r="1.8"/>`; }).join('')); },
};

function smallCloth() {
  const c = course(), done = (c?.before || 0) + (c ? c.list.length : cases.length), n = c ? Math.max(c.n, done) : Math.max(100, Math.ceil(done / 100) * 100), across = CHART.big ? (n > 200 ? Math.max(40, Math.floor(CHART.w / 220) * 10) : n > 60 ? 40 : 15) : n > 200 ? 40 : n > 60 ? 25 : 15, rows = Math.ceil(n / across), S = CHART.big ? Math.min(30, CHART.w / across) : 358 / across, whole = CHART.big ? across * S : 358, tile = across % 10 ? 5 : 10, mid = (tile - 1) / 2, R = Math.floor(tile / 2);
  const shade = (i, j) => { const d = Math.floor(Math.abs(i % tile - mid) + Math.abs((rows - 1 - j) % tile - mid)); return d === R || d === R - 1 ? 'w' : d < R ? 'a' : 'd'; };
  const sewn = orderly(c ? c.list : cases), had = c?.before || 0;
  const svg = `<svg class="weave small"${stands('cloth', [...Array(Math.min(n, done))].map((_, k) => (k < had ? [] : [sewn[k - had]])))} viewBox="0 0 ${whole} ${(rows * S).toFixed(1)}" style="--w:${(S * .16).toFixed(2)};--wide:${whole}px" aria-hidden="true">${[...Array(n)].map((_, k) => { const i = k % across, j = rows - 1 - Math.floor(k / across), x = +((i + .5) * S).toFixed(1), y = +((j + .5) * S).toFixed(1); return k < done ? cross(x, y, shade(i, j), +(S * .32).toFixed(1)) : `<circle cx="${x}" cy="${y}" r="${Math.min(1.3, S * .11).toFixed(1)}"/>`; }).join('')}</svg>`;
  return { svg, sum: c ? `<b>${done}</b> of ${c.n} cases ${c.unit === 'month' ? 'for your exam' : 'this rotation'}` : `<b>${done}</b> ${done === 1 ? 'case' : 'cases'} so far` };
}

/* ---------- the screen ---------- */
const strip = () => `<div class="angles" id="angles" role="group" aria-label="Look at your progress by">${[['', 'Overview'], ...Object.entries(ANGLES).map(([k, a]) => [k, a[0]])].map(([k, t]) => `<button data-angle="${k}" aria-pressed="${k === angle}">${t}</button>`).join('')}</div>`;
function overview() {
  const c = smallCloth(), rows = Object.entries(ANGLES).map(([k, [name, view]]) => { const p = parts(view()); p.querySelector('.hint')?.remove(); const sum = p.querySelector('.sum').innerHTML, sub = p.querySelector('.pace')?.textContent || ''; return `<button class="angle-row" data-angle="${k}"><span><span class="mute">${k === 'month' ? FULL[new Date().getMonth()] : name}</span><span class="says">${sum}</span>${sub ? `<span class="mute">${esc(sub)}</span>` : ''}</span>${PIC[k]()}</button>`; }).join('');
  return `<section class="cloth vis">${strip()}<p class="sum">${c.sum}</p>${c.svg}<p class="each">One stitch is one case.</p></section>${cases.length ? badgeRow() : firstCase}<div class="looks">${rows}</div>`;
}
function progressView() {
  if (!angle) { monthBack = 0; single = false; return overview(); }
  return ANGLES[angle][1]().replace(/<section class="cloth vis"[^>]*>/, (m) => m + strip());
}
// After drawing: the chosen angle's name is in sight, and a long row of cases starts at the latest one.
function progressDrawn() {
  const s = $('angles'), b = s?.querySelector('[aria-pressed=true]'), l = $('slide');
  if (b) { s.scrollLeft = b.offsetLeft - s.offsetLeft - 60; stripEnds(s); }
  if (l) l.scrollLeft = l.scrollWidth;
  pullDrawn();
  bodyDrawn();
}
// The row of names fades out only at an end that has more behind it.
function stripEnds(s) {
  const room = s.scrollWidth - s.clientWidth, x = s.scrollLeft; s.className = `angles ${room < 4 ? 'all' : x > room - 4 ? 'last' : x > 4 ? 'mid' : ''}`;
}
document.addEventListener('scroll', (e) => { if (e.target.id === 'angles') stripEnds(e.target); }, { capture: true, passive: true });
const inPlace = (focus) => { const y = scrollY; show(false); scrollTo(0, y); if (focus) document.querySelector(focus)?.focus({ preventScroll: true }); };
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'), d = b?.dataset || {}, say = e.target.closest('[data-say]');
  if (say) toast(say.dataset.say);
  else if ('angle' in d) { angle = d.angle; bodyPick = bodyUntil = ''; single = false; allProcs = false; monthBack = 0; show(); }
  else if (d.one) { single = true; oneKey = d.one; allProcs = false; show(); }
  else if (d.tech) { techKey = d.tech; allProcs = false; show(); }
  else if (d.all) { allProcs = !allProcs; inPlace('[data-all]'); }
  else if (d.group) { angleGroup = d.group; inPlace('[data-group][aria-pressed=true]'); }
  else if (d.turn) { monthBack = Math.max(0, monthBack + +d.turn); inPlace(`[data-turn="${d.turn}"]`); }
});
// The month page also turns with a swipe.
let swipeFrom = null;
document.addEventListener('touchstart', (e) => { swipeFrom = e.target.closest('#monthpage') && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener('touchend', (e) => { if (!swipeFrom) return; const dx = e.changedTouches[0].clientX - swipeFrom[0], dy = e.changedTouches[0].clientY - swipeFrom[1]; swipeFrom = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) document.querySelector(`[data-turn="${dx > 0 ? 1 : -1}"]:not(:disabled)`)?.click(); }, { passive: true });

// Interns: the numbers every intern must complete.
function requiredView() {
  if (me.level !== 'intern') return '';
  const mine = FIELDS.find((f) => f.key === specOf(me.rotation))?.name, ns = needs(cases).sort((a, b) => (b.group === mine) - (a.group === mine)), met = ns.filter((n) => n.done >= n.need).length;
  return `<p class="mute">${met} of ${ns.length} procedures complete. Each stitch is one case, and the holes are still to do.</p>
    ${[...new Set(ns.map((n) => n.group))].map((g, i) => { const of = ns.filter((n) => n.group === g); return `<details class="card needs"><summary><span>${g}</span><span class="val">${of.reduce((a, n) => a + Math.min(n.done, n.need), 0)} of ${of.reduce((a, n) => a + n.need, 0)}</span></summary>${of.map(needRow).join('')}</details>`; }).join('')}
    <p class="small mute">Numbers come from Tanzania's 2018 internship regulations. Assisting counts from level 2, and the lines and biopsies listed as observed in the regulations count from level 1. Everything else counts from level 3. Extra cases of one procedure do not count towards another.</p>`;
}
