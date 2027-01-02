// STITCH in a wide window: a laptop, a desktop or a tablet. It is the same logbook as on the phone, lying open.
// The menu is the spine of the book. Every page is a white sheet sewn onto the teal cloth, and a list sits beside what it opens.
// On a phone nothing here runs except wide(), which is false. fitWindow() in index.html decides which layout a window gets.
const wide = () => document.documentElement.classList.contains('desk');
const narrow = () => document.documentElement.classList.contains('narrow');
const hovers = matchMedia('(hover:hover) and (pointer:fine)');
const CMD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl ';
const pageMost = () => (innerWidth >= 2200 ? 1900 : 1500); // a page grows no wider than this, as --most in desk.css
const roomW = () => { const w = document.documentElement.clientWidth - (narrow() ? 84 : 232); return Math.round(Math.min(pageMost(), w - (narrow() ? 68 : 104))); };
const x12 = (kind) => `<svg class="x ${kind === 'procedure' ? 'op' : 'cl'}" viewBox="0 0 12 12" aria-hidden="true">${cross(6, 6)}</svg>`;
const kbd = (k) => `<kbd aria-hidden="true">${k}</kbd>`;
const sewnLogo = '<svg class="small-logo" viewBox="0 0 400 400" aria-hidden="true"><g transform="translate(-56 -49)"><path class="thread" d="M146 226C158 264 206 266 256 272C322 280 368 300 368 346C368 390 318 414 256 414C196 414 150 392 134 346"/><path class="needle" d="M400 226C396 136 332 78 252 78C172 78 116 128 116 196C116 214 120 230 128 242L163 226C158 216 156 207 156 196C156 150 196 118 252 118C318 118 370 150 400 226Z"/></g></svg>';
Object.assign(PICS, { find: '<path d="M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM15.5 15.5L20 20"/>', here: '<path d="M4 5h16v11H4zM9 20h6M12 16v4"/>', keys: '<path d="M3 6.5h18v11H3zM7 10.5h.01M11 10.5h.01M15 10.5h.01M8 14h8"/>', copy: '<path d="M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4"/>' });

/* ---------- the frame around every page ---------- */
let lastDesk = '', phoneNote = '';
function spine() {
  if (!$('spine')) document.body.insertAdjacentHTML('afterbegin', `<aside id="spine"><a class="book" href="#home" aria-label="STITCH, home">${sewnLogo}<b aria-hidden="true">STITCH</b></a><div id="foot"></div></aside>`);
  if (!$('tip')) document.body.insertAdjacentHTML('beforeend', '<div id="tip" aria-hidden="true"></div><dialog id="finder" aria-label="Find or log"></dialog><dialog id="desknews" aria-label="Notifications"></dialog><dialog id="keys" class="ask" aria-labelledby="keysTitle"></dialog><dialog id="askdel" class="ask" aria-labelledby="askdelTitle"></dialog>');
  const real = cases.filter((c) => !c.example).length, due = !tester && backupDue();
  $('foot').innerHTML = me ? `<button data-go="backup" class="${due ? 'owed' : ''}" data-tip="This logbook is kept on this ${DEVICE}. Save a file to back it up or to bring in cases from your phone."><i class="pic">${icon('here')}</i><span class="short">Backup</span><span><b>On this ${DEVICE} only</b><span>${lastBackup ? `Backed up ${nice(day(new Date(lastBackup))).slice(0, -5)}` : real || tester ? 'Not backed up yet' : 'Bring in your cases'}</span></span></button><button class="keysbtn" data-desk="keys"><i class="pic">${icon('keys')}</i><span class="short">Shortcuts</span><span>Keyboard shortcuts</span></button>` : '';
}
function deskWho(v) {
  if (['goal', 'target', 'volumes'].includes(v)) return `<button class="patch" data-go="${cameFrom}">Cancel</button>`;
  if (v === 'field') return '<button class="patch" data-go="format">Cancel</button>';
  if (['theatre', 'after'].includes(v)) return '<button class="patch" data-go="home">Close</button>';
  if (v === 'log') return `<button class="patch" ${form.id ? 'data-do="clearform">Cancel' : 'data-go="home">Close'}</button>`;
  // Only Cases has a search box. On the other pages the / key opens the finder.
  const find = v === 'cases' ? `<div class="findbox">${icon('find')}<label class="sr" for="search">Search your cases</label><input id="search" type="search" value="${esc(search)}" placeholder="Search your cases" autocomplete="off">${letters ? kbd('/') : ''}</div>` : '';
  const place = me.hospital.match(/\(([^()]+)\)$/)?.[1] || me.hospital;
  return `${find}${bell()}<button class="patch ${tester ? 'trial' : ''}" ${held() ? 'data-acc="open" aria-haspopup="dialog"' : 'data-go="profile"'} aria-label="Your profile: ${tester ? 'test, ' : ''}${esc(me.hospital)}, ${esc(levelText(me))}"><b>${tester ? 'Test · ' : ''}${esc(place)}</b><span>${me.level === 'registrar' ? 'Registrar or GP' : me.level === 'resident' && me.year ? `Resident, year ${me.year}` : LEVELS[me.level]}</span></button>`;
}
// Pages only a wide window has, with their titles: the book (book.js), a whole list at once (batch.js) and the review meeting (meeting.js).
// Each of those files adds its page to DESK, and to AFTER what has to be done once the page is drawn.
const WEB = { read: 'Your logbook', theatre: 'Log a list', meeting: 'Review' }, AFTER = {};
const DESK = { home: deskHome, cases: deskCases, log: deskLog, sign: deskSign, progress: deskProgress, badges: deskBadges, badge: deskPicture, recap: deskPicture, format: deskFormat, after: deskAfter };
const COVER = ['profile', 'post', 'goal', 'target', 'volumes', ...Object.keys(PAGE_VIEWS)].filter((v) => v !== 'format');
function deskView(v, first) {
  CHART.w = 0; CHART.big = false;
  if (first) return deskFirst(first);
  if (!me && !DESK[v]) return `<section class="sheet plainpage"><div class="column">${(iViews[v] || views[v])()}</div></section>`;
  if (DESK[v]) return DESK[v](v);
  if (COVER.includes(v)) return deskCover(v);
  return `<section class="sheet plainpage"><div class="column">${(views[v] || iViews[v])()}</div></section>`;
}
// After a page is drawn: the frame, and what needs the page to be there first.
function deskDrawn(v, first) {
  document.body.classList.toggle('covered', !first && !!me && COVER.includes(v));
  if (first) { firstDrawn(first); lastDesk = first; return; }
  spine();
  if (me) $('who').innerHTML = deskWho(v);
  if (v === 'cases') casesDrawn(lastDesk !== 'cases');
  if (v === 'log') logDrawn(lastDesk !== 'log');
  AFTER[v]?.(lastDesk !== v); dateWords();
  hideTip(); lastDesk = v;
}
// A date box shows its numbers in the order the browser is set to, so 05/12 can be read two ways. The date in words stands beside it.
function dateWords() {
  if (wide()) document.querySelectorAll('main input[type=date]').forEach((t) => {
    if (t.closest('.grid')) return; if (!t.nextElementSibling?.matches('.dword')) t.insertAdjacentHTML('afterend', '<span class="dword" aria-hidden="true"></span>');
    t.nextElementSibling.textContent = isDate(t.value) ? nice(t.value) : '';
  });
}
['input', 'change'].forEach((kind) => addEventListener(kind, (e) => { if (e.target.type === 'date') { dateWords(); setTimeout(dateWords); } }, true));
const deskStays = (v) => v === 'cases' && lastDesk === 'cases';
let fitTimer;
addEventListener('resize', () => {
  const was = [wide(), narrow()].join(), w = document.documentElement.clientWidth; fitWindow();
  // Drawings are made for the width of the window, so they are drawn again once it has settled.
  clearTimeout(fitTimer);
  if (was !== [wide(), narrow()].join()) return redraw();
  if (wide() && w !== redraw.w) fitTimer = setTimeout(() => { if (['home', 'progress', 'read', 'meeting'].includes(lastDesk)) redraw(); }, 160);
});
function redraw() { redraw.w = document.documentElement.clientWidth; if (!wide()) { lastDesk = ''; $('spine')?.remove(); document.body.classList.remove('covered'); } const y = scrollY; show(false); scrollTo(0, y); }

/* ---------- a line of words beside whatever the pointer is on ---------- */
function hideTip() { $('tip')?.classList.remove('on'); }
function showTip(el) {
  const t = $('tip'), text = el.dataset.tip || el.dataset.say || el.dataset.month; if (!t || !text) return;
  t.textContent = text; t.classList.add('on');
  const r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, x = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)), up = r.top - h - 8;
  t.style.left = `${x}px`; t.style.top = `${up > 6 ? up : Math.min(innerHeight - h - 8, r.bottom + 8)}px`;
}
const TIPS = '[data-tip],[data-say],[data-month]';
document.addEventListener('pointerover', (e) => { if (!wide() || e.pointerType === 'touch') return; const el = !pulling() && e.target.closest?.(TIPS); if (el) showTip(el); else hideTip(); });
document.addEventListener('focusin', (e) => { if (wide() && e.target.matches?.(':focus-visible') && e.target.matches(TIPS)) showTip(e.target); else hideTip(); });
addEventListener('scroll', hideTip, { passive: true, capture: true });

/* ---------- Home ---------- */
const lastYearToo = () => hasTarget() && cases.some((c) => counts(c) && c.date.startsWith(String(new Date().getFullYear() - 1)));
// The whole training in one chart: to a resident's exam date if there is one, or else every month since the first case.
const allName = () => (hasTarget() ? 'Training' : 'All');
const allFrom = () => { const first = cases.reduce((a, c) => (c.date < a ? c.date : a), day()), start = hasTarget() && target.from < first ? target.from : first; return start.slice(0, 7); };
const allToo = () => monthNo(hasTarget() && target.by > day() ? target.by : day()) - monthNo(`${allFrom()}-01`) >= 12;
const deskCal = () => { const long = longView(); return calendar === 'all' && allToo() ? 'all' : calendar === 'week' ? 'week' : calendar === 'last' && lastYearToo() ? 'last' : long; };
// The columns of the calendar, each with the days it covers, so that a click can open exactly those cases.
function calCols(view, kind) {
  const now = new Date();
  if (zoom) return { min: 0, cols: zoomCols(kind, view) };
  if (view === 'year' || view === 'last') { const { y, t, cols } = yearCols(view === 'last' ? 1 : 0, kind); return { min: kind === 'procedure' ? t.month : 0, cols: cols.map((c, i) => ({ ...c, label: MON[i], from: `${y}-${String(i + 1).padStart(2, '0')}-01`, to: `${y}-${String(i + 1).padStart(2, '0')}-31` })) }; }
  if (view === 'rotation') { const { min, cols } = rotationCols(kind), from = rotationFrom(); return { min, cols: cols.map((c) => { const w = +c.full.replace(/\D/g, '') - 1; return { ...c, label: `Week ${w + 1}`, from: addDays(from, w * 7), to: addDays(from, w * 7 + 6) }; }) }; }
  const made = (from, to, label, full) => ({ label, full, from, to, min: 0, list: cases.filter((c) => c.kind === kind && c.date >= from && c.date <= to) });
  if (view === 'week') return { min: 0, cols: [...Array(7)].map((_, i) => { const d = daysAgo(6 - i), w = new Date(`${d}T12:00`); return made(d, d, i === 6 ? 'Today' : DAYS[w.getDay()].slice(0, 3), `${DAYS[w.getDay()]} ${nice(d).slice(0, -5)}`); }) };
  return { min: 0, cols: [...Array(12)].map((_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1), k = day(d).slice(0, 7); return { ...made(`${k}-01`, `${k}-31`, MON[d.getMonth()], `${FULL[d.getMonth()]} ${d.getFullYear()}`), zoom: k }; }) };
}
const calTabs = (view) => { const long = longView(), tabs = [['week', 'Week'], ...(lastYearToo() ? [['last', `${thisYear() - 1}`]] : []), [long, { year: `${thisYear()}`, rotation: 'Rotation', month: '12 months' }[long]], ...(allToo() ? [['all', allName()]] : [])]; return `<div class="by" role="group" aria-label="Show cases by">${tabs.map(([k, t]) => `<button data-cal="${k}" aria-pressed="${view === k}">${t}</button>`).join('')}</div>`; };
const calSum = (head, pace) => { const left = unsigned().length; return `<div><p class="sum">${head || `<b>${cases.length}</b> ${cases.length === 1 ? 'case' : 'cases'}`}${left ? `, <button data-desk="unsigned"><b>${left}</b> not signed</button>` : cases.length && asks('sup') && cases.every((c) => c.sign || verified(c)) ? ', all signed' : ''}</p>${pace ? `<p class="pace">${pace}</p>` : ''}</div>`; };
function wholeHead() {
  if (hasTarget()) { const t = targetNow(); return { head: outOf(t.done, target.n, 'before your exam'), pace: paceText() }; }
  const first = cases.reduce((a, c) => (c.date < a ? c.date : a), day());
  return { head: '', pace: `Since ${monthName(first)}.` };
}
// Every month from the start to the exam. Procedures grow up from the line of months, with holes up to the minimum, and clerkships hang below it.
// Under them the thread runs through each post to today, and dotted from there to the exam.
function wholeCalendar() {
  const goal = hasTarget(), t = goal && targetNow(), W = roomW(), now = day().slice(0, 7), two = heatKinds(), lone = two.length === 1 && two[0] === 'clerked', end = goal && target.by.slice(0, 7) > now ? target.by.slice(0, 7) : now;
  let from = monthNo(`${allFrom()}-01`); const to = monthNo(`${end}-01`); from = Math.max(from, to - Math.floor(W / 7) + 1);
  const key = (n) => `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}`, by = { op: new Map(), cl: new Map() };
  cases.forEach((c) => { const op = c.kind === 'procedure'; if (op && goal && !counts(c)) return; const m = by[op ? 'op' : 'cl'], k = c.date.slice(0, 7); if (!m.has(k)) m.set(k, []); m.get(k).push(c); });
  const cols = [...Array(to - from + 1)].map((_, i) => { const k = key(from + i); const of = { op: by.op.get(k) || [], cl: by.cl.get(k) || [] }; return { k, of, op: of.op.length, cl: of.cl.length, min: goal && k >= target.from.slice(0, 7) && k <= target.by.slice(0, 7) ? t.month : 0 }; });
  const cw = W / cols.length, TALL = Math.min(270, Math.max(150, innerHeight * .25)), most = (k) => Math.max(0, ...cols.map((c) => c[k])), line = goal ? t.month : 0;
  // The largest stitch with which the tallest month still fits. If none does, one stitch stands for a few cases.
  let each = 0, across, step, up, down, gap;
  do {
    each = each ? [2, 3, 5, 10, 20, 50, 100].find((e) => e > each) || each * 2 : 1;
    for (across = 1; across <= 6; across++) {
      step = Math.min(14, (cw - 2) / across); if (step < 6 && across > 1) { across = 7; break; }
      const m = Math.ceil(line / each / across); gap = line ? 6 : 0; up = Math.max(lone ? 0 : 3, m + Math.ceil(Math.max(0, ...cols.map((c) => Math.ceil(c.op / each) - Math.ceil(line / each))) / across)); down = Math.ceil(most('cl') / each / across);
      if ((up + down) * step + gap <= TALL) break;
    }
  } while (across > 6);
  const r = Math.min(4.6, step * .33), m = Math.ceil(line / each), rows = Math.ceil(m / across), H = up * step + gap, D = down * step, w = across * step, f = (v) => +v.toFixed(1), pc = (i) => `${(i / cols.length * 100).toFixed(2)}%`;
  const sewn = (c, k) => { const n = Math.ceil(c[k] / each), holes = k === 'op' && c.min ? m : 0; let out = ''; for (let i = 0; i < Math.max(n, holes); i++) { const over = k === 'op' && line && i >= rows * across, x = f((i % across + .5) * step), y = Math.floor(i / across) * step + step / 2 + (over ? gap : 0); out += i < n ? cross(x, f(k === 'op' ? H - y : y), k, f(r)) : `<circle cx="${x}" cy="${f(H - y)}" r="1.2"/>`; } return out; };
  const say = (c) => `${monthName(`${c.k}-01`)}: ${[lone && !c.op ? '' : `${kindCount(c.op, 'procedure')}${c.min ? `, minimum ${c.min}` : ''}`, c.cl && kindCount(c.cl, 'clerked')].filter(Boolean).join(', ') || 'no cases'}`, short = cw < 13;
  const bar = (c) => { const ahead = c.k > now, n = lone ? c.cl : c.op, body = `${lone ? '' : `<svg viewBox="0 0 ${f(w)} ${f(H)}"${stands('heat', shared(c.of.op, each, Math.ceil(c.op / each)))} aria-hidden="true">${sewn(c, 'op')}</svg>`}<span>${short ? '' : cw > 42 ? MON[c.k.slice(5) - 1] : MON[c.k.slice(5) - 1][0]}</span>${cw < 15 ? '' : `<b class="${c.min && n >= c.min ? 'met' : ''}">${ahead || (!n && !c.min) ? '' : n}</b>`}${down ? `<svg viewBox="0 0 ${f(w)} ${f(D)}"${stands('heat', shared(c.of.cl, each, Math.ceil(c.cl / each)))} aria-hidden="true">${sewn(c, 'cl')}</svg>` : ''}`; return ahead ? `<span class="mo" data-tip="${esc(say(c).replace(/0 procedures, /, ''))}">${body}</span>` : `<button class="mo" data-zoom="${c.k}" aria-description="Shows its weeks" data-month="${esc(say(c))}" aria-label="${esc(say(c))}">${body}</button>`; };
  // The years along the top, and the line the stitches have to reach.
  const years = []; cols.forEach((c, i) => { const y = c.k.slice(0, 4); if (!years.length || years[years.length - 1].y !== y) years.push({ y, i, n: 0 }); years[years.length - 1].n++; });
  const a = cols.findIndex((c) => c.min), z = cols.length - [...cols].reverse().findIndex((c) => c.min);
  const tag = (k, name, more) => `<span>${x12(k)}<b>${name}</b>${more}</span>`, sum = (k) => cols.reduce((s, c) => s + c[k], 0), { head, pace } = wholeHead();
  return `<div class="calhead">${calSum(head, pace)}${calTabs('all')}</div>
    <figure class="heat whole" style="--w:${f(w)}px;--top:${f(H)}px"><figcaption>${lone ? '' : tag('procedure', 'Procedures', line ? `minimum ${line} a month` : sum('op'))}${down ? tag('clerked', 'Clerkships', sum('cl')) : ''}${each > 1 ? `<span>One stitch is ${each} cases</span>` : ''}</figcaption>
    <div class="yrs" aria-hidden="true">${years.map((y) => `<span style="left:${pc(y.i)}">${y.n * cw > 34 ? y.y : ''}</span>`).join('')}</div>
    <div class="year" style="--cols:${cols.length}">${cols.map(bar).join('')}${line ? `<i class="least" style="left:${pc(a)};width:${pc(z - a)};top:${f(H - rows * step - gap / 2)}px"></i>` : ''}</div>${tape(cols, cw, W, goal)}</figure>`;
}
// The thread under the months: each post by name, today, and the exam.
function tape(cols, cw, W, goal) {
  const first = `${cols[0].k}-01`, x = (d) => { const i = monthNo(d) - monthNo(first), days = new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate(); return Math.min(W, Math.max(0, (i + (+d.slice(8) - .5) / days) * cw)); }, y = 12, now = x(day()), f = (v) => +v.toFixed(1);
  const place = (p) => `${p.rotation}, ${p.hospital.match(/\(([^()]+)\)$/)?.[1] || p.hospital}`, runs = [...posts.filter((p) => p.start || p.end).map((p) => ({ a: p.start || first, b: p.end || day(), t: place(p) })), { a: me.start && me.start <= day() ? me.start : posts.length ? '' : first, b: day(), t: place(me) }].filter((p) => p.a && p.b >= first).map((p) => ({ ...p, a: x(p.a < first ? first : p.a), b: x(p.b > day() ? day() : p.b) })).sort((p, q) => p.a - q.a);
  const exam = goal && target.by > day(), last = `Exam, ${goal ? monthName(target.by) : ''}`, wide1 = (t) => t.length * 6.9, free = exam ? W - wide1(last) - 24 : W; let used = -99, out = '';
  const nowText = now + 22 < free ? [now, now > 40 && now + 22 > free ? 'end' : 'mid'] : null, stop = nowText ? now - 24 : Math.min(free, now);
  runs.forEach((p, i) => { const room = Math.min(stop, runs[i + 1]?.a - 10 || stop) - Math.max(p.a, used); out += `<path class="post" d="M${f(p.a)} ${y}H${f(p.b)}"/>${i ? `<path class="post" d="M${f(p.a)} ${y - 5}v10"/>` : ''}`; const fits = Math.floor(room / 6.9), t = p.t.length <= fits ? p.t : p.t.split(',')[0].length <= fits ? p.t.split(',')[0] : ''; if (t && p.a >= used) { out += `<text x="${f(p.a)}" y="${y + 22}">${esc(t)}</text>`; used = p.a + wide1(t) + 10; } });
  return `<svg class="tape" viewBox="0 0 ${W} 40" aria-hidden="true">${out}${exam ? `<path class="post ahead" d="M${f(now + 10)} ${y}H${W - 12}"/><circle cx="${W - 6}" cy="${y}" r="4.5"/><text class="end" x="${W}" y="${y + 22}">${last}</text>` : ''}${nowText ? `<text class="mid" x="${f(Math.min(W - 18, Math.max(18, now)))}" y="${y + 22}">Today</text>` : ''}${cross(f(Math.min(W - 6, now)), y, 'op', 5)}</svg>`;
}
function deskCalendar() {
  const view = deskCal(), deep = zoomsIn(view);
  if (view === 'all' && !deep) return wholeCalendar();
  const long = longView(), kinds = heatKinds(), sets = kinds.map((k) => calCols(view, k)), W = roomW(), GAP = 60, TALL = Math.min(240, Math.max(150, innerHeight * .235));
  const { head, pace } = view === 'rotation' ? rotationHead() : view === 'year' || view === 'last' ? yearHead(view === 'last' ? 1 : 0) : view === 'all' ? wholeHead() : {};
  // The largest stitch with which every column still fits, side by side and no taller than the page can spare.
  const colW = (a, step) => Math.max(34, a * step + 13), stack = sets.length > 1 && W < 860, fit = (some) => {
    let step = 24, across;
    for (; step >= 9; step -= .5) {
      const rows = Math.floor(TALL / step);
      across = some.map(({ cols, min }) => { const top = Math.max(min, 1, ...cols.map((c) => c.list.length)); let a = 1; while (a < 12 && Math.ceil(min / a) + Math.max(min ? 1 : 3, Math.ceil((top - min) / a)) > rows) a++; return top <= 3 && !min && sets.length > 1 ? 1 : Math.max(a, sets.length > 1 || view === 'week' ? 2 : 3); });
      if (some.reduce((s, x, i) => s + x.cols.length * colW(across[i], step), 0) + GAP * (some.length - 1) <= W) break;
    }
    return across.map((x) => ({ step, across: x }));
  }, sizes = stack ? sets.flatMap((x) => fit([x])) : fit(sets);
  const z = deep && zoomed(zoom);
  const chart = ({ cols, min }, i) => {
    const kind = kinds[i], { step, across } = sizes[i], r = step * .34, { bars, each } = lineCloth(cols, min, across, step, r, kind), w = (across - 1) * step + r * 2 + 4, sum = cols.reduce((a, c) => a + c.list.length, 0); let k = 0;
    return `<figure class="heat" style="flex:${(cols.length * colW(across, step)).toFixed(0)} 1 0"><figcaption>${x12(kind)}<b>${kind === 'procedure' ? 'Procedures' : 'Clerkships'}</b><span>${min ? `minimum ${min}` : sum}${each > 1 ? `, one stitch is ${each} cases` : ''}</span></figcaption><div class="year" style="--cols:${cols.length};--w:${w.toFixed(1)}px">${bars.replace(/<button /g, () => { const c = cols[k++]; return `<button data-from="${c.from}" data-to="${c.to}" data-kind="${kind}" data-label="${esc(c.full)}" `; })}</div></figure>`;
  };
  return `<div class="calhead">${calSum(head, pace)}
    ${deep ? zoomBar(view, `<button data-from="${z.from}" data-to="${z.to}" data-kind="" data-label="${z.name}${z.up || zoom[0] === 'w' ? '' : ` ${zoom.slice(0, 4)}`}">See the cases</button>`) : calTabs(view)}</div><div class="heats ${stack ? 'piled' : ''}">${sets.map(chart).join('')}</div>`;
}
// The three goals nearest to done, from the ones this person has to reach.
const closest = (list, n) => [...list].sort((a, b) => (a.done >= a.n) - (b.done >= b.n) || !!b.here - !!a.here || !!b.week - !!a.week || b.done / b.n - a.done / a.n).slice(0, n);
const mustList = () => needs(cases).map((n) => ({ name: n.name, n: n.need, done: n.done, note: '', fresh: !!sewnNow && mustHit(n)(sewnNow), here: n.group === FIELDS.find((f) => f.key === specOf(me.rotation))?.name, week: cases.filter((c) => mustHit(n)(c) && c.date >= daysAgo(6)).length }));
const ownRow = (g) => goalRow(g, true).replace('<div class="goal">', `<button class="goal" data-goal="${esc(g.id)}">`).replace(/<\/div>$/, '</button>');
const headLine = (title, link = '') => `<div class="head"><h2>${title}</h2>${link}</div>`;
function deskHome() {
  if (!cases.length) return `<section class="top">${deskCalendar()}</section><section class="sheet"><div class="three begin">
    <section><h2>Log your first case</h2><p class="mute">It takes about a minute. After that, STITCH remembers your hospital, supervisors and most-used procedures.</p><button class="amber" data-go="log">Log a case</button></section>
    <section><h2>Already on your phone?</h2><p class="mute">This ${DEVICE} keeps a logbook of its own. Save a backup file on your phone, then open it here to bring your cases over.</p><button data-go="backup">Bring in my cases</button></section>
    <section><h2>Set a goal</h2><p class="mute">Choose what you want to do more of, and watch it fill up stitch by stitch.</p><button data-goal="new">Set a goal</button></section></div></section>`;
  const left = unsigned(), mine = ownGoals().filter((g) => !g.over), dept = deptGoals(), must = me.level === 'intern' ? mustList() : [], need = dept.length ? dept : must, cols = [];
  if (hasTarget()) cols.push(`${headLine('Towards your exam', '<button class="link" data-do="target">Change</button>')}${examView()}${ruleNote()}${!target.before && +me.year > 1 ? '<button class="link early" data-do="target">Add cases you did before using STITCH</button>' : ''}`);
  else if (need.length) cols.push(`${headLine(dept.length ? deptTitle(department()) : 'Required cases', `<button class="link" data-go="aim">See all ${need.length}</button>`)}${closest(need, 4).map((g) => goalRow(g, true)).join('')}`);
  cols.push(`${headLine('Your goals', mine.length ? `<button class="link" data-goal="new">Set a goal</button>` : '')}${closest(mine, 4).map(ownRow).join('') || '<p class="mute">Choose what you want to do more of, and watch it fill up stitch by stitch.</p><button data-goal="new">Set a goal</button>'}`);
  if (left.length) { const rows = bySupervisor(left); cols.push(`${headLine('Waiting for a signature')}<div class="waiting">${rows.slice(0, 5).map(supRow).join('')}</div><button class="amber" data-do="sign">Get signatures</button>`); }
  if (cols.length < 3) cols.push(`${headLine('Latest', '<button class="link" data-go="cases">See all</button>')}${caseRows(sorted().slice(0, 5), true)}`);
  return `<section class="top">${deskCalendar()}</section><section class="sheet">${exampleNote()}${homeNote()}${recallNote()}${draftNote()}${afterNote()}${laidView()}${backupNote()}<div class="three">${cols.map((c) => `<section>${c}</section>`).join('')}</div></section>`;
}
// A page that stands on its own: how a patient did.
function deskAfter() { const [top, rest] = split(afterView(), 'section.cloth'); return `<section class="top ask30"><div class="column">${parts(top).firstElementChild.innerHTML}</div></section><section class="sheet plainpage"><div class="column">${rest}</div></section>`; }
const supRow = ([k, g], i, all) => `<button class="sup" data-signfor="${i}" data-tip="Check and sign ${count(g.length)}"><span>${k ? esc(g[0].sup) : 'No supervisor'}</span>${waitLine(g, all)}<b>${g.length}</b></button>`;

/* ---------- Cases: the list on the left page, the chosen case on the right ---------- */
const NOF = { firm: '', sup: '', sign: '', when: '', from: '', to: '', label: '' };
let only = { ...NOF }, arrange = '', ticked = new Set(), leafAfter = '', leafOpen = false;
const ARRANGE = {
  month: ['month', (c) => `${FULL[c.date.slice(5, 7) - 1]} ${c.date.slice(0, 4)}`], rotation: ['firm', (c) => (c.rotation || 'No firm').trim()], proc: ['procedure', (c) => (c.kind === 'procedure' ? c.proc : 'Clerkships')],
  role: ['role', (c) => (c.kind === 'procedure' ? ROLES[c.role - 1][0] : 'Clerkships')], sup: ['supervisor', (c) => c.sup.trim() || 'No supervisor named'], sign: ['signature', (c) => (c.sign || verified(c) ? 'Signed' : pending(c) ? 'Waiting for sign-off' : 'Not signed')],
};
// A heading puts the list in the order of its column, and a second click turns it round. Groups are by date, so any other order has none.
let sortBy = { k: 'month', up: false };
const SORTS = { month: ['date', (c) => c.date, 'oldest first', 'newest first'], proc: ['name', (c) => (c.kind === 'procedure' ? c.proc : c.dx).toLowerCase(), 'A to Z', 'Z to A'], role: ['your part', (c) => (c.kind === 'procedure' ? c.role : 0), 'observed first', 'independent first'], sup: ['supervisor', (c) => c.sup.trim().toLowerCase() || '\uffff', 'A to Z', 'Z to A'], sign: ['signature', (c) => +(signState(c) === 'yes'), 'not signed first', 'signed first'] };
function ordered(hits) {
  const { k, up } = sortBy, v = SORTS[k][1]; if (k === 'month') return up ? hits.reverse() : hits;
  return hits.map((c, i) => [v(c), i, c]).sort((a, b) => (up ? 1 : -1) * (typeof a[0] === 'string' ? a[0].localeCompare(b[0]) : a[0] - b[0]) || a[1] - b[1]).map((x) => x[2]);
}
const arranged = () => (sortBy.k !== 'month' ? 'none' : ['sup', 'sign'].includes(arrange) && !asks('sup') ? '' : arrange) || groupBy;
const signState = (c) => (c.sign || verified(c) ? 'yes' : 'no');
function span(k) {
  const t = new Date(), month = (n) => { const a = new Date(t.getFullYear(), t.getMonth() - n, 1); return [day(a), day(new Date(a.getFullYear(), a.getMonth() + 1, 0))]; }, y = t.getFullYear();
  return { m0: month(0), m1: month(1), y0: [`${y}-01-01`, `${y}-12-31`], y1: [`${y - 1}-01-01`, `${y - 1}-12-31`], post: [me.start, '9999'], own: [only.from, only.to] }[k] || ['', '9999'];
}
function deskHits() {
  const [from, to] = span(only.when);
  return ordered(caseHits().filter((c) => c.date >= from && c.date <= to && (!only.firm || c.rotation.trim() === only.firm) && (!only.sup || !asks('sup') || c.sup.trim().toLowerCase() === only.sup) && (!only.sign || !asks('sup') || signState(c) === only.sign)));
}
const filtered = () => !!(filter.kind || filter.proc || search.trim() || Object.values(only).some(Boolean));
const inLeaf = (hits) => hits.find((c) => c.id === openCase) || hits.find((c) => c.id === leafAfter) || (openCase && cases.find((c) => c.id === openCase)) || hits[0];
// A word in a sentence that opens a list to pick from.
const word = (name, label, options, value) => { const now = options.find(([k]) => k === value) || options[0]; return `<label class="wd ${value && value !== options[0][0] ? 'on' : ''}"><span aria-hidden="true">${esc(now[1])}</span><select data-only="${name}" aria-label="${label}">${options.map(([k, t]) => `<option value="${esc(k)}" ${k === now[0] ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`; };
const often = (list) => { const m = new Map(); list.forEach((x) => { const k = x.trim(); if (k) { const l = k.toLowerCase(); m.set(l, { t: m.get(l)?.t || k, n: (m.get(l)?.n || 0) + 1 }); } }); return [...m].sort((a, b) => b[1].n - a[1].n); };
function sieve(hits) {
  const firms = often(cases.map((c) => c.rotation)), sups = often(cases.map((c) => c.sup)), y = new Date().getFullYear();
  const when = [['', 'Any time'], ['m0', 'This month'], ['m1', 'Last month'], ['y0', `${y}`], ...(cases.some((c) => c.date < `${y}`) ? [['y1', String(y - 1)]] : []), ...(me.start ? [['post', 'This post']] : []), ...(only.when === 'own' ? [['own', only.label]] : [])];
  return `<span class="many"><b>${count(hits.length)}</b>${filtered() ? '<button class="gone" data-desk="nofilter" aria-label="Show all cases" data-tip="Show all cases"><i></i></button>' : ''}</span>${word('kind', 'Kind of case', [['', 'Every kind'], ['procedure', 'Procedures'], ['clerked', 'Clerkships']], filter.kind)}${firms.length > 1 ? word('firm', 'Firm', [['', 'Any firm'], ...firms.map(([, x]) => [x.t, x.t])], only.firm) : ''}${sups.length && asks('sup') ? word('sup', 'Supervisor', [['', 'Any supervisor'], ...sups.map(([k, x]) => [k, x.t])], only.sup) : ''}${asks('sup') ? word('sign', 'Signature', [['', 'Signed or not'], ['no', 'Not signed'], ['yes', 'Signed']], only.sign) : ''}${word('when', 'Date', when, only.when)}${filter.proc ? `<button class="gone" data-desk="noproc" aria-label="Stop showing only ${esc(filter.proc.split('|')[2])}">${esc(filter.proc.split('|')[2])}<i></i></button>` : ''}<span class="by2">${word('arrange', 'Group by', Object.entries(ARRANGE).filter(([k]) => asks('sup') || !['sup', 'sign'].includes(k)).map(([k, [t]]) => [k, `By ${t}`]).concat([['none', 'No groups']]), arranged())}</span>`;
}
const stepsOf = (r) => `<svg class="sew op" viewBox="0 0 78 14" width="78" height="14" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => (i === r ? cross(7 + (i - 1) * 16, 7, '', 4.6) : `<circle cx="${7 + (i - 1) * 16}" cy="7" r="1.7"/>`)).join('')}</svg>`;
function tableRow(c, before, on) {
  const op = c.kind === 'procedure', by = arranged(), same = before && before.date === c.date && by === 'month', name = op ? c.proc : c.dx;
  return `<tr class="${on ? 'on' : ''} ${ticked.has(c.id) ? 'has' : ''}" data-row="${esc(c.id)}"><td class="tk"><label><input type="checkbox" data-tk="${esc(c.id)}" aria-label="Tick ${esc(name)}, ${nice(c.date)}" ${ticked.has(c.id) ? 'checked' : ''}><i></i></label></td>
    <td class="dt"><span class="${same ? 'sr' : ''}"><b>${+c.date.slice(8)}</b> ${MON[c.date.slice(5, 7) - 1]}${by === 'month' ? '' : `<small>${c.date.slice(0, 4)}</small>`}</span></td>
    <td class="nm ${op ? '' : 'cl'}"><button data-leaf="${esc(c.id)}" aria-pressed="${!!on}">${esc(name)}</button><span class="mute">${op ? esc(c.dx) : 'Clerkship'}</span></td>
    <td class="rl">${op ? `${stepsOf(c.role).replace('<svg', `<svg${stands('row', [[c]])}`)}<span class="mute">${ROLES[c.role - 1][0]}</span>` : ''}</td>${!asks('sup') ? '' : `<td class="sv">${c.sup ? esc(c.sup) : '<span class="mute">None named</span>'}</td><td class="sg">${caseMark(c) || '<span class="sr">Not signed</span>'}</td>`}</tr>`;
}
const colsNow = () => (asks('sup') ? (innerWidth > 1080 ? 6 : 5) : 4);
function tableRows(hits, on) {
  if (!hits.length) return `<tbody><tr class="none"><td colspan="${colsNow()}">${emptyList('<p><b>No cases match.</b></p>')}<button data-desk="nofilter">Show all cases</button></td></tr></tbody>`;
  const groups = new Map(), by = arranged(), key = ARRANGE[by]?.[1];
  if (!key) return `<tbody>${hits.slice(0, shown).map((c) => tableRow(c, null, c.id === on)).join('')}</tbody>`;
  hits.forEach((c) => { const name = key(c), k = name.toLowerCase(); if (!groups.has(k)) groups.set(k, { name, list: [] }); groups.get(k).list.push(c); });
  let set = [...groups.values()], left = shown;
  if (by === 'role') set.sort((a, b) => (b.list[0].role || 0) - (a.list[0].role || 0)); else if (by === 'sign') set.sort((a, b) => signState(a.list[0]).localeCompare(signState(b.list[0]))); else if (by !== 'month') set.sort((a, b) => b.list.length - a.list.length);
  return set.map((g) => { if (left <= 0) return ''; const some = g.list.slice(0, left); left -= some.length; return `<tbody><tr class="gr"><th colspan="${colsNow()}" scope="rowgroup"><span><b>${esc(g.name)}</b>${g.list.length}</span></th></tr>${some.map((c, i) => tableRow(c, some[i - 1], c.id === on)).join('')}</tbody>`; }).join('');
}
const sortUp = (k) => (sortBy.k === k ? !sortBy.up : !['month', 'role'].includes(k)); // what a click on this heading does next
const headCell = (k, t, cls) => `<th class="${cls}" scope="col" ${sortBy.k === k ? `aria-sort="${sortBy.up ? 'ascending' : 'descending'}"` : ''}><button data-sort="${k}" data-tip="Sort by ${SORTS[k][0]}, ${SORTS[k][sortUp(k) ? 2 : 3]}">${t}${sortBy.k === k ? `<i aria-hidden="true">${sortBy.up ? '↑' : '↓'}</i>` : ''}</button></th>`;
const tableHead = () => `<thead><tr><th class="tk"><label><input type="checkbox" id="tkall" aria-label="Tick every case in the list"><i></i></label></th>${headCell('month', 'Date', 'dt')}${headCell('proc', 'Case', 'nm')}${headCell('role', 'Your part', 'rl')}${asks('sup') ? headCell('sup', 'Supervisor', 'sv') + headCell('sign', 'Signed', 'sg') : ''}</tr></thead>`;
// The right page: one case, as it is written in the logbook.
function caseLeaf(c) {
  if (!c) return '<p class="mute empty">Choose a case to read it here.</p>';
  const op = c.kind === 'procedure', rows = (a) => a.filter((r) => r && r[1]).map(([t, v]) => fact(t, v)).join(''), it = esc(c.id);
  return `<div class="lh"><p class="mute">${op ? 'Procedure' : 'Clerkship'}, ${nice(c.date)}</p><button class="shut" data-desk="closeleaf" aria-label="Close">Close</button></div><h2 class="what">${esc(op ? c.proc : c.dx)}</h2>${nthLine(c)}
    ${op ? `<div class="part5">${[1, 2, 3, 4, 5].map((i) => `<span class="${i === c.role ? 'on' : ''}">${STEP[i - 1]}</span>`).join('')}</div>` : ''}
    ${card(rows([op && ['Diagnosis', esc(c.dx)], asks('ind') && ['Indication', esc(c.ind)], ['Patient', whoText(c)], ['Type', typeText(c)], ...detailRows(c).map(([t, v]) => [esc(t), esc(v)]), asks('setting') && ['Setting', c.setting], asks('sup') && ['Supervisor', esc(c.sup)], ['Hospital', esc(c.hospital)], ['Firm', esc(c.rotation)]]) + afterRow(c))}
    ${c.notes && asks('notes') ? card(`<p class="in">${esc(c.notes)}</p>`, 'Notes') : ''}
    ${c.sign && asks('sup') ? card(`${inkSvg(c.sign.ink, `role="img" aria-label="Signature of ${esc(c.sign.name)}"`)}<p class="signer"><b>${esc(c.sign.name)}</b><span class="mute">${esc(c.sign.post)}${c.sign.post ? '. ' : ''}Signed on ${signedOn(c.sign)}</span></p><button class="link" data-unsign="${it}">Remove signature</button>`, 'Signed off', 'signed') : ''}${subCard(c)}
    <div class="acts2">${signButtons(c).replace(/ wide/g, '').replace('Get this case signed', 'Get it signed')}<button data-edit="${it}" ${hovers.matches ? 'data-tip="E"' : ''}>Edit</button><button class="link" data-copy="${it}">Log another for this patient</button><button class="link" data-hand="${it}">Hand to a colleague</button><button class="link danger" data-del="${it}">Delete</button></div>`;
}
function deskCases() {
  if (!cases.length) return `<section class="sheet"><div class="three begin"><section><h2>No cases yet</h2><p class="mute">Cases you log are listed here, with who signed them.</p><button class="amber" data-go="log">Log a case</button></section><section><h2>Already on your phone?</h2><p class="mute">Save a backup file there and open it here to bring your cases over.</p><button data-go="backup">Bring in my cases</button></section></div></section>`;
  const left = unsigned(), who = bySupervisor(left), hits = deskHits(), c = inLeaf(hits), most = roomW() > 1000 ? 5 : 3;
  // What still needs a signature, by the person who has to give it.
  const strip = left.length ? `<section class="top due"><p class="num"><b>${left.length}</b><span>${left.length === 1 ? 'case' : 'cases'} not<br>signed yet</span></p><div class="whos">${who.slice(0, most).map(supRow).join('')}${who.length > most ? `<button class="sup more" data-do="sign"><span>${who.length - most} more</span></button>` : ''}</div><button class="amber" data-do="sign">Get signatures</button></section>` : tiedOff() ? `<section class="top due" id="tied">${knotSvg()}${tiedWords()}</section>` : '';
  return `${strip}<section class="sheet book ${leafOpen ? 'reading' : ''}"><div class="leaf list">${exampleNote()}<div class="sieve" id="sieve">${sieve(hits)}</div><table class="log">${tableHead()}<tbody hidden></tbody></table></div><aside class="leaf one" aria-label="The chosen case"><div id="leaf" tabindex="-1">${caseLeaf(c)}</div></aside></section><div id="tickbar" hidden></div>`;
}
let onRow = '';
function drawRows(hits = deskHits()) {
  const t = document.querySelector('table.log'), c = inLeaf(hits); onRow = c?.id || '';
  t.querySelectorAll('tbody').forEach((x) => x.remove()); t.insertAdjacentHTML('beforeend', tableRows(hits, onRow)); drawTicks();
  return c;
}
// After a filter or the search changes: the rows, the sentence above them and the case beside them, without drawing the page again.
function redrawCases(focus) {
  shown = 60; document.querySelector('table.log thead').outerHTML = tableHead(); const hits = deskHits(), c = drawRows(hits); $('sieve').innerHTML = sieve(hits); $('leaf').innerHTML = caseLeaf(c);
  if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
  const top = document.querySelector('.sheet.book').getBoundingClientRect().top; if (top < 0) scrollBy(0, top);
}
// The same, with every row that stays gliding to its new place. Not while typing in the search: there the list has to keep up with the fingers.
const rowsGlide = (draw) => shuffle('table.log tbody tr', (x) => x.dataset.row || x.textContent, draw);
const reorderCases = (focus) => rowsGlide(() => redrawCases(focus));
function casesDrawn(fresh) {
  if (!$('leaf')) return;
  ticked = new Set([...ticked].filter((id) => cases.some((c) => c.id === id)));
  if (fresh) { ticked.clear(); shown = 60; if (openCase) { const i = deskHits().findIndex((c) => c.id === openCase); if (i < 0) { filter = { kind: '', proc: '' }; only = { ...NOF }; search = ''; $('sieve').innerHTML = sieve(deskHits()); if ($('search')) $('search').value = ''; } shown = Math.max(60, deskHits().findIndex((c) => c.id === openCase) + 20); } }
  drawRows(); leafAfter = '';
  if (fresh && openCase) setTimeout(() => document.querySelector('tr.on')?.scrollIntoView({ block: 'center' }));
}
function readCase(id, near) {
  const c = cases.find((x) => x.id === id); if (!c) return;
  openCase = onRow = id; leafOpen = true; document.querySelector('.sheet.book').classList.add('reading');
  document.querySelectorAll('table.log tr[data-row]').forEach((r) => { const on = r.dataset.row === id; r.classList.toggle('on', on); r.querySelector('[data-leaf]').setAttribute('aria-pressed', on); if (on && near) r.scrollIntoView({ block: 'nearest' }); });
  $('leaf').innerHTML = caseLeaf(c); $('leaf').parentElement.scrollTop = 0; $('leaf').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
}
function stepCase(by) {
  const hits = [...document.querySelectorAll('table.log tr[data-row]')], i = hits.findIndex((r) => r.dataset.row === onRow), r = hits[Math.min(hits.length - 1, Math.max(0, i + by))];
  if (r) { readCase(r.dataset.row, true); r.querySelector('[data-leaf]').focus({ preventScroll: true }); if (hits.length - hits.indexOf(r) < 5) moreRows(); }
}
function moreRows() { if (deskHits().length > shown) { shown += 60; const y = scrollY, a = document.activeElement?.dataset || {}, k = a.leaf ? 'leaf' : a.tk ? 'tk' : ''; drawRows(); scrollTo(0, y); if (k) document.querySelector(`[data-${k}="${a[k]}"]`)?.focus({ preventScroll: true }); } }
addEventListener('scroll', () => { if (wide() && lastDesk === 'cases' && innerHeight + scrollY > document.documentElement.scrollHeight - 700) moreRows(); }, { passive: true });
// Ticked cases can be signed, exported or deleted together.
function drawTicks() {
  const bar = $('tickbar'), n = ticked.size, open = unsigned().filter((c) => ticked.has(c.id)).length, all = $('tkall'), seen = [...document.querySelectorAll('[data-tk]')];
  seen.forEach((x) => { x.checked = ticked.has(x.dataset.tk); x.closest('tr').classList.toggle('has', x.checked); });
  document.querySelector('table.log')?.classList.toggle('some', !!n);
  if (all) { const hits = deskHits(); all.checked = !!hits.length && hits.every((c) => ticked.has(c.id)); all.indeterminate = !!n && !all.checked; }
  bar.hidden = !n; if (n) bar.innerHTML = `<b role="status">${count(n)} ticked</b>${open ? `<button class="amber" data-desk="tksign">${open === n ? 'Get them signed' : `Get ${open} signed`}</button>` : ''}<button data-desk="tkpdf">Export PDF</button><button data-desk="tkdel">Delete</button><button class="end" data-desk="tknone">Clear</button>`;
}
// Many cases, or a signed one, are not deleted without a question first.
function askDelete() {
  const gone = cases.filter((c) => ticked.has(c.id)), n = gone.length, signed = gone.filter((c) => c.sign || verified(c)).length; if (n <= 5 && !signed) return deleteTicked();
  const all = `Delete ${n === 1 ? 'this case' : `${n} cases`}`;
  $('askdel').innerHTML = `<h2 id="askdelTitle">${all}?</h2><p>${!signed ? '' : n === 1 ? 'It is signed. ' : signed === n ? `All ${n} are signed. ` : `${signed} of them ${signed === 1 ? 'is' : 'are'} signed. `}Without a backup file, ${!signed ? 'they' : n === 1 ? 'the case and its signature' : `the cases and ${signed === 1 ? 'the signature' : 'signatures'}`} cannot be brought back later.</p><button class="wide" data-desk="delbackup">Save a backup first</button><button class="wide danger" data-desk="delyes">${all}</button><button class="wide main" data-desk="delno" autofocus>Keep ${n === 1 ? 'it' : 'them'}</button>`;
  $('askdel').showModal();
}
async function deleteTicked() {
  const gone = cases.filter((c) => ticked.has(c.id));
  try { await Store.del(gone.map((c) => c.id)); } catch (x) { return failed(x); }
  gone.forEach((c) => { if (pending(c)) { withdraw(c); delete c.sub; } });
  cases = cases.filter((c) => !gone.includes(c)); openCase = null; ticked.clear(); rowsGlide(() => show(false));
  toast(`${count(gone.length)} deleted`, 'Undo', async () => { try { await Store.put(gone); cases = cases.concat(gone); rowsGlide(() => show(false)); } catch (x) { failed(x); } }, 20000);
}
async function pdfOf(list) {
  try { toast('Creating PDF…'); if (await deliver(await makePdf(list, me, '', ''), `logbook-${day()}.pdf`)) toast('PDF saved'); } catch (e) { console.error(e); toast('The PDF was not saved.'); }
}

/* ---------- Signatures ---------- */
const split = (html, sel) => { const f = parts(html), out = [...f.querySelectorAll(sel)].map((x) => { x.remove(); return x.outerHTML; }).join(''), rest = document.createElement('div'); rest.append(f); return [out, rest.innerHTML]; };
function signFor(ids) { startSign(ids); signing.single = false; if (location.hash === '#sign') show(); }
function deskSign() {
  if (signing.turned && signing.step === 2) return facingView();
  if (!unsigned().length && signing.step === 1) return `<section class="sheet plainpage"><div class="column">${chooseView()}</div></section>`;
  if (signing.step === 1) {
    const [sets] = split(chooseView(), 'fieldset');
    return `<section class="sheet book signing"><div class="leaf list"><button class="link back" data-go="${signing.back || 'cases'}">${icon('back')}${signing.back ? 'Back' : 'Cases'}</button><h2>Which cases will be signed?</h2>${sets}</div><aside class="leaf one"><div class="stay"><h2 id="tkn"></h2><p class="mute">Tick the cases one supervisor will sign. ${SRV && trains().length ? 'Next, you choose who that is. They do not have to be with you.' : `Next, they check the list and sign on this screen with ${matchMedia('(any-pointer:coarse)').matches ? 'a finger, the mouse or the trackpad' : 'the mouse or trackpad'}.`}</p><button class="amber wide" data-do="signnext"></button></div></aside></section>`;
  }
  const [form] = split(padView(), '#signform'), list = toCheck(), n = list.length;
  return padPage(`<h2>${n === 1 ? 'Check this case' : `Check these ${n} cases`}</h2><p class="mute">${n === 1 ? 'If something is wrong, hand it back and ask for it to be corrected first.' : 'Open a line to read the whole case, or to leave it out.'}</p>
    <div class="siglines">${list.map((c) => `<details class="sigline" ${n === 1 ? 'open' : ''}><summary><span><b>${esc(caseTitle(c))}</b>${c.kind === 'procedure' ? `<span class="mute">${esc(c.dx)}</span>` : ''}</span><span class="mute">${c.kind === 'procedure' ? ROLES[c.role - 1][0] : 'Clerkship'}<i>, </i><br>${nice(c.date)}</span></summary><div class="check"><dl>${checkRows(c)}</dl>${n > 1 ? leaveOut(c) : ''}</div></details>`).join('')}</div>`, form.replace('with a finger', 'with a finger, the mouse or the trackpad'), 'data-do="signback"');
}
// A supervisor signs on a page of their own: whose logbook it is, what they sign for, and the pad. The menu of the trainee is not on it.
function padPage(left, form, back) {
  const place = me.hospital.match(/\(([^()]+)\)$/)?.[1] || me.hospital;
  return `<section class="padpage"><div class="padtop"><p><b>${esc(me.name || 'Your trainee')}</b><span>${esc(levelText(me))}, ${esc(place)}</span></p><button class="ghost" ${back}>Hand back</button></div><div class="padgrid"><div class="padlist">${left}<button class="amber padjump" data-desk="topad">Go to the signature</button></div><aside class="padform"><div>${form}</div></aside></div></section>`;
}

/* ---------- Logging a case: the operation on the left page, the patient and the place on the right ---------- */
const ASKED = { proc: 'Procedure', dx: 'Diagnosis', ind: 'Indication', role: 'Your part', urgency: 'Urgency', size: 'Size', age: 'Age', sex: 'Sex', setting: 'Setting', date: 'Date', hospital: 'Hospital', rotation: 'Firm', notes: 'Notes' };
let another = false;
function deskLog() {
  const f = form, op = f.kind === 'procedure', favs = op && !f.proc ? favourites(4) : [];
  const sups = often(sorted().map((c) => c.sup)).slice(0, 30), placed = f.hospital && f.rotation;
  const recent = [...new Map([...cases].sort((a, b) => b.made - a.made).filter((c) => c.sup.trim()).map((c) => [noTitle(c.sup), c.sup.trim()]).reverse())].reverse().slice(0, 3).map(([, s]) => s);
  const proc = `<div class="r big" data-f="proc"><label for="proc">Procedure</label><div id="combo"><input id="proc" role="combobox" aria-expanded="false" aria-controls="popts" aria-autocomplete="list" value="${esc(f.proc)}" placeholder="Type to search, or add your own" autocomplete="off" spellcheck="false" maxlength="120"><div id="pop" hidden><div id="whereside"></div><div id="popts" role="listbox" aria-label="Procedures"></div></div></div></div>
    ${favs.length ? `<div class="often"><span class="mute">Your most used</span>${favs.map((c, i) => `<button type="button" data-fav="${i}">${esc(c.proc)}</button>`).join('')}</div>` : ''}`;
  return `<section class="sheet"><form id="case" class="book" novalidate>${sayRow(f)}<div class="leaf">
      <div data-f="kind" role="radiogroup" aria-label="What are you logging?">${chips('kind', [['procedure', 'Procedure'], ['clerked', 'Clerkship']], f.kind, 'chips words')}</div>
      ${card(`${op ? proc : ''}${area('dx', 'Diagnosis', f.dx, 'maxlength="200" aria-describedby="priv"')}${op && asks('ind') ? area('ind', 'Indication', f.ind, 'maxlength="200"') : ''}<p class="tip" id="priv">Fill in every field that is not marked optional. No names, phone numbers or hospital numbers.</p>`)}
      ${opsCard(f)}${asks('notes') ? card(area('notes', 'Notes', f.notes, `maxlength="2000" placeholder="Optional${asks('sup') ? ', and never part of what a supervisor signs' : ''}"`)) : ''}</div>
    <div class="gutter" id="seam" role="group" aria-label="Fields filled in"></div>
    <div class="leaf">${op ? card(scale('role', 'Your part', ROLES.map((x, i) => [i + 1, SHORT[x[0]] || x[0]]), f.role, `<p class="tip" id="roletip">${roleTip(f.role)}</p>`) + typeFields(f) + partsRow(f)) : ''}
      ${patientCard(f, 'Patient’s age')}
      ${card(`${whereFields(f)}${!f.id && asks('sup') && recent.length ? `<div class="often lately"><span class="mute">Lately</span>${recent.map((s) => `<button type="button" data-desk="lastsup">${esc(s)}</button>`).join('')}</div>` : ''}
      <details class="place" ${placed ? '' : 'open'}><summary>${placed ? `<span>${esc(f.hospital)}, ${esc(f.rotation)}</span><b>Change</b>` : '<span>Hospital and firm</span>'}</summary>${field('hospital', 'Hospital', f.hospital, 'maxlength="100"')}${field('rotation', 'Firm', f.rotation, 'maxlength="80"')}</details>`)}</div>
    <datalist id="sups">${sups.map(([, x]) => `<option value="${esc(x.t)}">`).join('')}</datalist>
    <div class="count"><span id="togo" role="status"></span>${f.id ? '' : f.laid ? laidOff(f).replace('link wide offlist', 'quiet').replace('Cancelled, take it off the list', 'Cancelled, take it off') : '<button type="button" class="quiet" data-do="askclear">Clear form</button>'}<span class="push"></span>${f.id ? '' : '<button type="button" data-desk="another" data-tip="Keeps the date, place and supervisor for the next one">Save and log another</button>'}<button class="amber" id="saveit">${saveWord(f)}${kbd(`${CMD}↵`)}</button></div></form></section>`;
}
// One hole for each field along the fold of the book. It is sewn when the field is filled in, and it takes you to the field.
function deskCount() {
  oneStop();
  const n = Object.keys(problems(form)).length, left = problems(form, true), seamBox = $('seam'); laidWords();
  const order = fieldOrder(form, left);
  $('togo').textContent = n ? `${n} ${n === 1 ? 'field' : 'fields'} to go` : planned(form) ? 'Ready to lay out' : 'Ready to save'; $('togo').classList.toggle('ready', !n);
  const now = order.map((k) => k + !left[k]).join(); if (seamBox.dataset.now === now) return; seamBox.dataset.now = now;
  const say = (k) => ASKED[k] || esc(nameOf(k));
  seamBox.innerHTML = order.map((k) => `<button type="button" tabindex="-1" data-to="${k}" data-tip="${say(k)}${left[k] ? '' : ', filled in'}" aria-label="${say(k)}, ${left[k] ? 'still to fill in' : 'filled in'}"><svg viewBox="0 0 20 20" aria-hidden="true">${left[k] ? '<circle cx="10" cy="10" r="3"/>' : cross(10, 10, '', 5.4)}</svg></button>`).join('');
  sewNew(seamBox.querySelectorAll('svg>*'), order.map((k) => !left[k]));
}
// Each row of optional details is one stop for the Tab key; the arrow keys move inside it, as they do in the rows that must be filled in.
const detRow = (t) => [...document.querySelectorAll('#case [data-det]')].filter((x) => x.type === 'checkbox' && x.dataset.det === t.dataset.det);
function oneStop() { document.querySelectorAll('#case [data-det]').forEach((t) => { if (t.type !== 'checkbox') return; const row = detRow(t); t.tabIndex = t === (row.find((x) => x === document.activeElement) || row.find((x) => x.checked) || row[0]) ? 0 : -1; }); }
function logDrawn(fresh) { if (fresh && hovers.matches && !form.id && !form.proc && $('proc')) setTimeout(() => ($('sayit') || $('proc'))?.focus({ preventScroll: true })); }
function deskSaved(old, c) {
  if (old) { openCase = c.id; return 'cases'; }
  if (!another) return 'home';
  another = false; startForm({ ...blank(), kind: c.kind, date: c.date, dateSet: true, sup: c.sup, hospital: c.hospital, rotation: c.rotation, setting: c.setting }); return 'log';
}
// The list of procedures under the box: arrow keys move, Enter or Tab chooses, Escape closes.
const comboOpen = () => $('pop') && !$('pop').hidden;
function combo(open, typed = '') {
  if (!$('pop')) return;
  $('pop').hidden = !open; $('proc').setAttribute('aria-expanded', open);
  if (!open) { pointed = pointHeld = ''; $('whereside').innerHTML = ''; return $('proc').removeAttribute('aria-activedescendant'); }
  // With nothing typed, the body stands beside the list: point to a place to see what is done there.
  if (typed) { pointed = pointHeld = ''; $('whereside').innerHTML = ''; } else if (!$('where')) { $('whereside').innerHTML = `${whereFigure(230, 300)}<p id="wheresay" data-idle="Point to a place">Point to a place</p>`; }
  drawPicker(typed); $('pop').scrollTop = 0;
  document.querySelectorAll('#popts button.r').forEach((b, i) => { b.type = 'button'; b.id = `opt${i}`; b.tabIndex = -1; b.setAttribute('role', 'option'); });
  comboAt(typed ? 0 : -1);
}
function comboAt(i) {
  const all = [...document.querySelectorAll('#popts button.r')].filter((b) => b.offsetParent), b = all[(i + all.length) % (all.length || 1)];
  all.forEach((x) => x.setAttribute('aria-selected', i >= 0 && x === b));
  if (i >= 0 && b) { $('proc').setAttribute('aria-activedescendant', b.id); b.scrollIntoView({ block: 'nearest' }); } else $('proc').removeAttribute('aria-activedescendant');
}
function comboPick(b) { if (b.dataset.fav) useProc(favourites(4)[b.dataset.fav]); else pick(b); $('dx').focus({ preventScroll: true }); }

/* ---------- Progress: every angle at once ---------- */
// The pieces under a chart, each with its heading, laid out beside each other.
function sections(html) {
  const out = []; [...parts(html).children].forEach((x) => { if (!out.length || x.matches('.head,.facts,.cap,.own') || (x.matches('.goal') && !out[out.length - 1].startsWith('<div class="head">'))) out.push(''); out[out.length - 1] += x.outerHTML; });
  return out.map((x) => `<section>${x}</section>`).join('');
}
const plainName = (k) => (k === 'month' ? FULL[new Date().getMonth()] : { body: 'Body', role: 'Your part', pace: 'Pace', range: 'Range', technique: 'Technique', patients: 'Patients' }[k]);
function angleCard(k) {
  const p = parts(ANGLES[k][1]()), sum = p.querySelector('.sum').innerHTML, sub = p.querySelector('.pace')?.innerHTML || '', pic = p.querySelector('.steps:not(.names),.road,.range');
  if (k === 'range') pic?.querySelectorAll('button').forEach((b) => { const s = document.createElement('p'); s.innerHTML = b.innerHTML; b.replaceWith(s); });
  return `<section class="angle vis"><h2><button data-angle="${k}">${plainName(k)}${icon('next')}</button></h2><div><p class="says">${sum}</p>${sub ? `<p class="mute">${sub}</p>` : ''}</div>${pic ? pic.outerHTML : ''}</section>`;
}
// The month as a calendar with the names of the cases in it. A day that has passed can be logged from here.
function deskMonth() {
  const p = parts(monthView()), [, rest] = split(monthView(), '#monthpage'), now = new Date(), k = day(new Date(now.getFullYear(), now.getMonth() - monthBack, 1)).slice(0, 7), y = +k.slice(0, 4), m = +k.slice(5), days = new Date(y, m, 0).getDate(), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, list = orderly(cases).filter((c) => c.date.startsWith(k));
  const cell = (n) => {
    if (n < 1 || n > days) return '<td></td>';
    const d = `${k}-${String(n).padStart(2, '0')}`, l = list.filter((c) => c.date === d), some = l.slice(0, l.length > 3 ? 2 : 3);
    return `<td class="${l.length ? 'has' : ''} ${l.length < 3 ? 'few' : ''} ${l.length === 1 ? 'lone' : ''} ${d === day() ? 'now' : ''}"><div class="dn"><span>${n}</span>${d <= addDays(day(), LAID_AHEAD) ? `<button class="add" data-logday="${d}" aria-label="${d > day() ? 'Lay out an operation for' : 'Log a case on'} ${nice(d)}" data-tip="${d > day() ? 'Lay out an operation for this day' : 'Log a case on this day'}">+</button>` : ''}</div>${some.map((c) => { const t = esc(c.kind === 'procedure' ? c.proc : c.dx); return `<button class="ev" data-open="${esc(c.id)}" data-tip="${t}${c.kind === 'procedure' ? `, ${ROLES[c.role - 1][0].toLowerCase()}` : ', clerkship'}">${x12(c.kind).replace('<svg', `<svg${stands('day', [[c]])}`)}<span>${t}</span></button>`; }).join('')}${d > day() ? laid.filter((x) => x.date === d).slice(0, 3).map((x) => `<button class="ev ahead" data-lay="${esc(x.id)}" data-tip="${esc(x.proc)}, laid out"><svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="2.4"/></svg><span>${esc(x.proc)}</span></button>`).join('') : ''}${l.length > some.length ? `<button class="ev rest" data-from="${d}" data-to="${d}" data-kind="" data-label="${nice(d)}">${l.length - some.length} more</button>` : ''}</td>`;
  };
  const table = `<table class="month"><thead><tr>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${[...Array(Math.ceil((lead + days) / 7))].map((_, r) => `<tr>${[0, 1, 2, 3, 4, 5, 6].map((c) => cell(r * 7 + c - lead + 1)).join('')}</tr>`).join('')}</tbody></table>`;
  return `<section class="top vis angled">${strip()}<div class="monthline">${p.querySelector('.turn').outerHTML}<p class="sum">${p.querySelector('.sum').innerHTML}</p></div></section><section class="sheet">${table}<div class="below">${sections(rest)}</div></section>`;
}
function deskProgress() {
  const W = roomW();
  if (angle === 'month') return deskMonth();
  if (angle) {
    CHART.big = true; CHART.w = W; const [top, rest] = split(ANGLES[angle][1](), 'section.cloth.vis'); CHART.big = false; CHART.w = 0;
    return `<section class="top vis angled">${strip()}${parts(top).firstElementChild.innerHTML}</section><section class="sheet"><div class="below">${sections(rest)}</div></section>`;
  }
  monthBack = 0; single = false;
  CHART.big = true; CHART.w = W; const c = smallCloth(); CHART.big = false; CHART.w = 0;
  // Each small chart is drawn as wide as its column
  const cols = innerWidth <= 1080 ? 2 : 3, gap = narrow() ? 40 : 60; CHART.w = Math.min(430, Math.floor((W - gap * (cols - 1)) / cols)); const cards = cases.length ? bodyCard(CHART.w) + Object.keys(ANGLES).filter((k) => k !== 'body').map(angleCard).join('') : ''; CHART.w = 0;
  const ts = tracks(), all = earned(ts), b = all[0], t = ahead(ts)[0], n = t && nextIn(t);
  const badges = cases.length ? `<button class="lately" data-go="badges">${patchSvg(b ? face(b.t, b.n) : face(t, n), b ? '' : 'unsewn')}<span><span>${b ? 'Newest badge' : 'First badge'}</span><b>${esc((b?.t || t).name)}</b><span>${b ? words(b.t, b.n) : `${n - t.total} to go`}${b && t ? `. ${n - t.total} more to your ${n} badge` : ''}</span></span></button>` : '';
  return `<section class="top vis"><div class="calhead"><div><p class="sum">${c.sum}</p><p class="pace">One stitch is one case.</p></div>${badges}</div>${c.svg}</section>
    <section class="sheet">${cases.length ? `<div class="angles6">${cards}</div>` : `<div class="three begin"><section><h2>Your charts start with the first case</h2><p class="mute">Your part, your pace and the range of what you have done are worked out as you log.</p><button class="amber" data-go="log">Log a case</button></section></div>`}</section>`;
}

/* ---------- Badges, one badge, and a picture to share ---------- */
function deskBadges() {
  const f = parts(badgesView()), top = f.querySelector('.lead'), share = f.querySelector('[data-go=recap]'); top.remove(); share?.remove();
  const box = document.createElement('div'); box.append(f); const next = [], kids = [...box.children]; let i = 0;
  if (kids[0]?.matches('.head')) for (; i < kids.length && (i === 0 || kids[i].matches('.goal')); i++) next.push(kids[i].outerHTML);
  return `<section class="top leads"><div>${top.innerHTML}${share ? '<button data-go="recap">Share a shift, week or month</button>' : ''}</div>${next.length ? `<div class="nexts">${next.join('')}</div>` : ''}</section><section class="sheet">${kids.slice(i).map((x) => x.outerHTML).join('')}</section>`;
}
function deskPicture(v) {
  const [back, a] = split(v === 'badge' ? badgeView() : recapView(), '.back'), [pic, rest] = split(a, '.onebadge,.steprow');
  return `<section class="sheet">${back}<div class="shareit">${pic ? `<div class="pic1">${pic}</div>` : ''}<div class="opts">${rest}</div></div></section>`;
}

/* ---------- Profile: the inside of the cover stays on the left ---------- */
const DESKPAGE = { backup: deskBackup, export: deskExport };
function deskCover(v) {
  const body = v === 'profile' ? split(profileView(), '.tagged')[1] : (DESKPAGE[v] || views[v])();
  return `<div class="open"><section class="inside">${nameTag()}</section><section class="sheet"><div class="${v === 'profile' ? 'groups' : ['export', 'backup'].includes(v) ? 'wide1' : 'column'}">${v === 'profile' ? pairs(body) : body}</div></section></div>`;
}
// Each group of rows keeps its heading and the line under it.
function pairs(html) {
  const out = []; let end = ''; [...parts(html).children].forEach((x) => { if (x.matches('.ver')) { end = x.outerHTML; return; } if (x.matches('.cap') || !out.length) out.push(''); out[out.length - 1] += x.outerHTML; });
  return out.map((x) => `<section>${x}</section>`).join('') + end;
}
function deskBackup() {
  const other = DEVICE === 'computer' ? 'phone' : 'other device';
  return `${toProfile()}<div class="duo"><section><h2>Save a backup</h2><p class="mute">Everything in this logbook goes into one file. ${lastBackup ? `Your last one was on ${nice(day(new Date(lastBackup)))}.` : 'You have not saved one yet.'}</p><button class="main" data-do="backup">Save backup file</button><p class="under">Keep it somewhere other than this ${DEVICE}, such as your email or cloud drive.</p></section>
    <section><h2>Bring in cases</h2><div class="drop" data-f="restore"><p><b>Drop a backup file here</b></p><p class="mute">Its name starts with logbook-backup.</p><button data-desk="file">Choose a file</button><input type="file" id="restore" class="sr" accept=".json,application/json" tabindex="-1" aria-label="Backup file"></div><p class="under">Only cases that are not here yet are added. Nothing is deleted.</p></section></div>
    <h2>Using STITCH on your ${other} too</h2><p class="mute">Your ${other} and this ${DEVICE} each keep a logbook of their own. They do not update each other yet, so log on one of them and move your cases with a file.</p><ol class="ways"><li><b>On your ${other}</b><span>Open Profile, then Backup, and save a backup file.</span></li><li><b>Send it to yourself</b><span>Email, AirDrop or a cloud drive all work.</span></li><li><b>Drop it above</b><span>Your cases, goals and signatures appear here.</span></li></ol>`;
}
// The PDF, drawn beside the choices so that it can be checked before it is saved: its first page, and the first lines of the list of cases.
function deskExport() {
  return `<div class="duo pdf"><section>${exportView().replace('Create PDF', 'Save PDF').replace('<details', '<details open').replace('<button class="main wide" data-do="pdf">', '<div class="savepdf">$&')}<p class="under">It is saved to your downloads, ready to print or email.</p></div></section><section class="paperbox" id="paper" aria-label="How it looks">${paper()}</section></div>`;
}
// After a choice: the paper, turned to the page that shows it.
function paperDrawn(k) {
  const box = $('paper'); if (!box) return; box.innerHTML = paper(); document.querySelector('[data-do=pdf]').textContent = 'Save PDF'; const on = k && box.querySelector(['totals', 'needs'].includes(k) ? '.paper' : '.paper.list');
  if (on) { const r = on.getBoundingClientRect(); if (r.top < 90 || r.top > innerHeight * .6) scrollTo({ top: Math.max(0, scrollY + r.top - 90), behavior: calm() ? 'auto' : 'smooth' }); }
}
function paper() {
  const list = orderly(inRange()); if (!list.length) return '<div class="paper"><p>There are no cases in this period.</p></div>';
  const ops = list.filter((c) => c.kind === 'procedure'), cl = list.filter((c) => c.kind === 'clerked'), by = new Map(); ops.forEach((c) => { const k = `${c.group}\n${c.proc}`; if (!by.has(k)) by.set(k, { c, n: [0, 0, 0, 0, 0] }); by.get(k).n[c.role - 1]++; });
  const rows = [...by.values()].sort((a, b) => a.c.group.localeCompare(b.c.group) || a.c.proc.localeCompare(b.c.proc)), line = (t, v) => `<p><b>${t}</b><span>${esc(v)}</span></p>`, must = me.level === 'intern' && printed('needs') ? needs(list) : [], sums = rows.length && printed('totals');
  const first = `<div class="paper"><h3>Medical logbook</h3>${tester || list.some((c) => c.example) ? '<p class="eg">EXAMPLE DATA: not a real record</p>' : ''}<div class="pk">${line('Name', me.name)}${line('Cadre', levelText(me))}${line('Hospital', me.hospital)}${line('Period', `${nice(range.from || list[0].date)} to ${nice(range.to || list[list.length - 1].date)}`)}${line('Entries', `${ops.length} procedures, ${list.length - ops.length} clerkships`)}${printed('sup') ? line('Signed off', `${signedCount(list)} of ${list.length} entries`) : ''}</div>
    ${sums ? `<h4>Totals by procedure</h4><table><thead><tr><th>Group</th><th>Procedure</th>${[1, 2, 3, 4, 5].map((n) => `<th>${n}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows.slice(0, 26).map((r) => `<tr><td>${esc(r.c.group)}</td><td>${esc(r.c.proc)}</td>${r.n.map((n) => `<td>${n || ''}</td>`).join('')}<td><b>${r.n.reduce((a, n) => a + n, 0)}</b></td></tr>`).join('')}</tbody></table>` : ''}
    ${must.length ? `<h4>Progress against required numbers</h4><table><thead><tr><th>Rotation</th><th>Procedure</th><th>Logged</th><th>Required</th></tr></thead><tbody>${must.slice(0, 26).map((n) => `<tr><td>${esc(n.group)}</td><td>${esc(n.name)}</td><td>${n.done}</td><td>${n.need}</td></tr>`).join('')}</tbody></table>` : ''}</div>`;
  onSheet = true;
  // The same columns as makePdf in report.js.
  const on = (k) => printed(k), more = (c) => [...(on('own') ? ownRows(c) : []), ...(on('notes') && c.notes ? [['Notes', c.notes]] : [])].map(([t, v]) => `<br>${esc(t)}: ${esc(v)}`).join(''), at = (c) => (on('place') ? [asks('setting') && c.setting, c.hospital].filter(Boolean).join(', ') : '');
  const signer = (c) => (verified(c) ? `${esc(c.sub.by)}<br>${esc(c.sub.no || '')}<br>${gradeText(c.sub.scale, c.sub.grade)}${c.sub.ink ? inkInLine({ ink: c.sub.ink, name: c.sub.by }) : ''}` : c.sign ? `${esc(c.sign.name)}<br>${signedOn(c.sign)}${inkInLine(c.sign)}` : esc(c.sup));
  const table = (title, some, cols) => (some.length ? `<h4>${title}</h4><table><thead><tr>${cols.filter((x) => x[2] !== false).map((x) => `<th>${x[0]}</th>`).join('')}</tr></thead><tbody>${some.map((c) => `<tr>${cols.filter((x) => x[2] !== false).map((x) => `<td>${x[1](c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '');
  const a = on('procs') ? table('Procedures', ops.slice(0, on('clerks') && cl.length ? 6 : 11), [['Date', (c) => nice(c.date)], ['Patient', (c) => esc(whoText(c)), on('patient')], [on('ind') ? 'Diagnosis and indication' : 'Diagnosis', (c) => `${esc(c.dx)}${on('ind') && c.ind ? `<br>Indication: ${esc(c.ind)}` : ''}`], ['Procedure', (c) => `${[c.proc, [typeText(c), at(c)].filter(Boolean).join('. ')].filter(Boolean).map(esc).join('<br>')}${on('details') ? builtRows(c).map(([t, v]) => `<br>${esc(t)}: ${esc(v)}`).join('') : ''}${more(c)}`], ['Role', (c) => `${c.role} ${ROLES[c.role - 1][0]}`], ['Supervisor', signer, on('sup')]]) : '';
  const b = on('clerks') ? table('Clerkships', cl.slice(0, a ? 5 : 14), [['Date', (c) => nice(c.date)], ['Patient', (c) => esc(whoText(c)), on('patient')], ['Diagnosis', (c) => `${esc(c.dx)}${more(c)}`], ['Setting', (c) => esc(at(c)), on('place')], ['Supervisor', signer, on('sup')]]) : '';
  onSheet = false;
  return first + (a || b ? `<div class="paper list">${a}${b}</div>` : '');
}

/* ---------- The first steps: the cover fills in on the left while the questions are asked on the right ---------- */
let edgeWas = 0; // how many of the five answers were sewn into the cover's edge when it was last drawn
function deskFirst(first) {
  const plate = (o) => { const row = (v, blank) => `<span class="${v ? '' : 'blank'}">${v ? esc(v) : blank}</span>`; return `<div class="cover-plate live"><p>This logbook belongs to</p><b id="platename" class="${o.name ? '' : 'blank'}">${esc(o.name) || 'Name'}</b>${row(o.level && LEVELS[o.level] + (o.level === 'resident' && o.year ? `, year ${o.year}` : ''), 'Cadre')}${row(o.rotation, FIELDED.includes(o.level) ? 'Specialty' : 'Firm')}${row(o.hospital, 'Hospital')}${row(o.start && `Since ${nice(o.start)}`, 'Start date')}</div>`; };
  if (first === 'welcome') {
    const go1 = (v, t, cls = '') => `<button class="wide ${cls}" data-ob="go" data-v="${v}">${t}</button>`;
    return `<div class="fold welcome"><section class="inside"><div class="brand">${LOGO}<h1>STITCH</h1><p>Medical logbook</p></div></section><section class="page"><div class="acts"><h2>${ob.name ? 'Welcome back' : 'Keep a logbook of your clerkships and procedures'}</h2><p class="mute">See your progress, collect signatures and export a PDF. Your cases stay on this ${DEVICE}.</p>${go1('start', ob.name ? 'Carry on setting up' : `Start a logbook on this ${DEVICE}`, 'amber')}${go1('restore', `Bring in my logbook from ${DEVICE === 'computer' ? 'my phone' : 'a backup'}`)}${SRV ? go1('hub', 'I have a code from my institution') + '<button class="link" data-ob="go" data-v="signin">Sign in</button>' : ''}</div></section></div>`;
  }
  let body = screens[first](), left = plate(ob);
  if (first === 'ready') { const [p, rest] = split(body, '.cover-plate'); left = p; body = rest.replace('Tap any line on the cover to change it.', 'The cover is done. Click any line on it to change it.'); }
  else if (first === 'name') body = body.replace('>This logbook belongs to</label>', '>Name</label>');
  else if (!STEPS.includes(first)) left = `<div class="brand">${LOGO}</div>`;
  if (first === 'restore') body = body.replace('Choose the backup file you saved from your Profile page.', `On your phone, open Profile, then Backup, and save a backup file. Send it to this ${DEVICE}, then drop it here.`).replace('<div class="plate filed">', '<div class="plate filed drop">');
  const was = edgeWas; edgeWas = first === 'ready' ? 5 : [ob.name, ob.level, ob.rotation, ob.hospital, ob.start].filter(Boolean).length;
  return `<div class="fold"><section class="inside" style="--r0:${was * 72}deg;--r1:${edgeWas * 72}deg">${left}</section><section class="page">${body}</section></div>`;
}
function firstDrawn(first) {
  $('spine')?.remove();
  const box = document.querySelector('.page input:not([type=file],[type=date])'); if (box && hovers.matches) setTimeout(() => box.focus({ preventScroll: true }));
}

/* ---------- The finder: one box for a case, a procedure to log, or a page ---------- */
let finds = [], findAt = 0;
function openFinder() { const d = $('finder'); d.innerHTML = `<div class="fbox">${icon('find')}<input id="ftext" role="combobox" aria-expanded="true" aria-controls="flist" aria-autocomplete="list" ${lastDesk === 'read' ? 'aria-label="Find a page" placeholder="A month, a diagnosis, a procedure, a supervisor"' : 'aria-label="Find a case, a procedure to log, or a page" placeholder="A diagnosis, a procedure, a supervisor, a page"'} autocomplete="off" spellcheck="false">${kbd('esc')}</div><div id="flist" role="listbox"></div>`; d.showModal(); drawFinds(); }
function drawFinds() {
  if (lastDesk === 'read') return bookFinds();
  const typed = $('ftext').value.trim(), words = plain(typed).split(' ').filter(Boolean), fits = (t) => { const w = plain(t).split(' '); return words.every((x) => w.some((y) => y.startsWith(x))); };
  const pages = [['Home', '#home'], ['Cases', '#cases'], ['Progress', '#progress'], ['The book', '#read'], ['Log a list', '#theatre'], ['Review meeting', '#meeting'], ['Badges', '#badges'], ['Profile', '#profile'], ['Get signatures', '#sign'], ['Export PDF', '#export'], ['Logbook format', '#format'], ['Backup', '#backup'], ['Your goals', '#goals'], ['Reminder to log', '#reminder'], ['Help', '#help']];
  const { parts: own, rest } = pickerParts(), seen = new Set(), procs = [];
  own.forEach((s) => s.groups.forEach((g) => g.items.forEach((p) => { if (!seen.has(p.name)) { seen.add(p.name); procs.push(p); } })));
  if (words.length) rest.forEach((f) => LISTS[f.key].groups.forEach((g, gi) => g.items.forEach((p, i) => { if (!seen.has(p.name)) { seen.add(p.name); procs.push({ name: p.name, at: `${f.key}.${gi}.${i}` }); } })));
  const was = [search, filter]; search = typed; filter = { kind: '', proc: '' }; const hits = words.length ? caseHits() : []; [search, filter] = was;
  const log = words.length ? procs.filter((p) => fits(p.name) || SAID[plain(typed)] === p.name).slice(0, 5).map((p) => ({ t: p.name, sub: '', go: () => logProc((b) => { b.dataset.pick = p.at; b.dataset.name = p.name; }) })) : favourites(4).map((c) => ({ t: c.proc, sub: '', go: () => logProc(null, c) }));
  const sets = [['Log', [...(words.length ? [] : [{ t: 'A new case', key: 'N', go: newCase }]), ...log, ...[{ t: 'Lay out an operation', sub: 'For tomorrow or later', go: () => newLaid() }, { t: 'Take a case from a colleague', sub: 'With the camera', go: () => openScanner('take') }].filter((x) => !words.length || fits(x.t))]], ['Your cases', [...hits.slice(0, 6).map((c) => ({ t: c.kind === 'procedure' ? c.proc : c.dx, sub: `${nice(c.date)}${c.kind === 'procedure' ? `, ${c.dx}` : ', clerkship'}`, go: () => { openCase = c.id; lastDesk = ''; go('cases'); } })), ...(hits.length > 6 ? [{ t: `All ${hits.length} cases with “${typed}”`, go: () => { search = typed; filter = { kind: '', proc: '' }; only = { ...NOF }; openCase = null; go('cases'); } }] : [])]], ['Go to', pages.filter(([t]) => (words.length ? fits(t) : ['Get signatures', 'Export PDF', 'Backup'].includes(t))).map(([t, h]) => ({ t, go: () => { openCase = null; angle = ''; go(h.slice(1)); } }))]];
  finds = []; $('flist').innerHTML = sets.filter(([, l]) => l.length).map(([t, l]) => `<h3>${t}</h3>${l.map((x) => { finds.push(x); return `<button role="option" tabindex="-1" id="f${finds.length - 1}" data-find-at="${finds.length - 1}"><b>${esc(x.t)}</b>${x.sub ? `<span class="mute">${esc(x.sub)}</span>` : ''}${x.key ? kbd(x.key) : ''}</button>`; }).join('')}`).join('') || '<p class="mute">Nothing found.</p>';
  findTo(0);
}
function findTo(i) { findAt = (i + finds.length) % (finds.length || 1); document.querySelectorAll('[data-find-at]').forEach((b, j) => b.setAttribute('aria-selected', j === findAt)); const b = $(`f${findAt}`); if (b) { $('ftext').setAttribute('aria-activedescendant', b.id); b.scrollIntoView({ block: 'nearest' }); } }
// Opens the form with a procedure or a day already chosen. An unfinished case is put aside, not lost (startForm in app.js).
function logProc(set, c, date) {
  const was = form; startForm({ ...blank(), ...(date && { date, dateSet: true }) });
  if (location.hash !== '#log') history.pushState(null, '', '#log');
  if (date) { show(); keepDraft(); $('proc').focus({ preventScroll: true }); } else if (c) { show(); useProc(c); } else { const b = document.createElement('button'); set(b); show(); pick(b); }
  if (!date) $('dx')?.focus({ preventScroll: true });
  putAside(was);
}

/* ---------- Notifications, under the bell ---------- */
function openNews(b) {
  const d = $('desknews'), r = b.getBoundingClientRect(); noticesView.from = alerts.seen; keepAlerts({ seen: Date.now() });
  d.innerHTML = `<div class="head"><h2>Notifications</h2><button class="link" data-go="alerts">Settings</button></div><div class="notices">${noticesView()}</div>`;
  d.style.top = `${r.bottom + 10}px`; d.style.right = `${Math.max(16, innerWidth - r.right - 60)}px`; d.showModal(); d.querySelector('h2').focus?.();
  document.querySelector('header .bell b')?.remove();
}
const KEYS = [['N', 'Log a case'], ['L', 'Log a list'], ['B', 'Open the book'], ['/', 'Find anything'], ['↑ ↓', 'Move through your cases'], ['↵', 'Go into a case, and Esc to go back'], ['X', 'Tick a case'], ['E', 'Edit the open case'], [`${CMD}↵`, 'Save the case you are writing'], [`${CMD}Z`, 'Undo, while the message shows'], ['Esc', 'Close a list or a window'], ['?', 'Show these shortcuts']];
function openKeys() { const d = $('keys'); d.innerHTML = `<h2 id="keysTitle">Keyboard shortcuts</h2>${letters ? '' : '<p class="mute">One-letter shortcuts are switched off on your Profile page.</p>'}<dl>${KEYS.filter(([k]) => letters || k.length > 1 || k === '↵').map(([k, t]) => `<div><dt>${k.split(' ').map(kbd).join('')}</dt><dd>${t}</dd></div>`).join('')}</dl><button class="main wide" data-desk="shut" autofocus>Close</button>`; d.showModal(); }

/* ---------- what the pointer and the keys do ---------- */
const DO = {
  keys() { openKeys(); }, shut() { $('keys').close(); }, file() { $('restore').click(); },
  noproc() { filter.proc = ''; reorderCases('#sieve select'); }, nofilter() { filter = { kind: '', proc: '' }; only = { ...NOF }; search = ''; $('search').value = ''; reorderCases('#sieve select'); },
  closeleaf() { leafOpen = false; document.querySelector('.sheet.book').classList.remove('reading'); document.querySelector('tr.on [data-leaf]')?.focus(); },
  tksign() { const ids = cases.filter((c) => ticked.has(c.id) && !c.sign && !verified(c) && !pending(c)).map((c) => c.id); if (SRV && trains().length) openSend(ids, 'cases'); else signFor(ids); }, tkpdf() { pdfOf(cases.filter((c) => ticked.has(c.id))); }, tkdel() { askDelete(); }, delno() { $('askdel').close(); }, delyes() { $('askdel').close(); deleteTicked(); }, async delbackup(b) { const was = lastBackup; await actions.backup(); if (lastBackup !== was) { b.textContent = 'Backup saved'; b.disabled = true; } }, tknone() { ticked.clear(); drawTicks(); },
  unsigned() { search = ''; filter = { kind: '', proc: '' }; only = { ...NOF, sign: 'no' }; openCase = null; go('cases'); },
  another() { another = true; saveCase(); }, lastsup(b) { const s = $('sup'); s.value = b.textContent; s.dispatchEvent(new Event('input', { bubbles: true })); s.focus({ preventScroll: true }); }, topad() { document.querySelector('.padform').scrollIntoView({ block: 'start' }); document.querySelector('.padform input').focus({ preventScroll: true }); },
};
document.addEventListener('click', (e) => {
  if (!wide()) return;
  const t = e.target, b = t.closest('button'), d = b?.dataset || {}, stop = () => e.stopImmediatePropagation();
  // A click beside a window closes it.
  if (['finder', 'desknews', 'keys', 'askdel', 'picker', 'bookask'].includes(t.id) && t.tagName === 'DIALOG') { const r = t.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) t.close(); return; }
  if (b && t.closest('#desknews')) $('desknews').close();
  if (comboOpen() && !t.closest('#combo')) comboShut();
  if (t.id === 'proc') return combo(true);
  if (d.desk) { stop(); DO[d.desk](b); }
  else if (d.findAt) { stop(); $('finder').close(); finds[d.findAt].go(); }
  else if (b?.matches('header .bell')) { stop(); openNews(b); }
  else if (t.closest('#pop') && (d.pick || d.fav)) { stop(); comboPick(b); }
  else if (d.fav && t.closest('.often')) { stop(); useProc(favourites(4)[d.fav]); $('dx').focus({ preventScroll: true }); }
  else if (d.to && !d.from) { stop(); const f = document.querySelector(`#case [data-f="${d.to}"]`), box = f.closest('details'); if (box) box.open = true; (f.querySelector('input:checked') || f.querySelector('input,textarea')).focus(); f.scrollIntoView({ block: 'nearest' }); }
  else if (d.zoom !== undefined) { stop(); hideTip(); zoomTo(d.zoom); }
  else if (d.from) { stop(); search = ''; filter = { kind: d.kind, proc: '' }; only = { ...NOF, when: 'own', from: d.from, to: d.to, label: d.label }; openCase = null; go('cases'); }
  else if (d.logday) { stop(); logProc(null, null, d.logday); }
  else if (d.leaf) { stop(); readCase(d.leaf); if (!e.detail && e.isTrusted) $('leaf').focus({ preventScroll: true }); } // Enter goes into the case, Escape comes back to the list
  else if (d.sort) { stop(); hideTip(); sortBy = { k: d.sort, up: sortUp(d.sort) }; reorderCases(`[data-sort="${d.sort}"]`); }
  else if (d.signfor) { stop(); signFor(bySupervisor(unsigned())[d.signfor][1].map((c) => c.id)); }
  else if (d.del && $('leaf')) { const h = deskHits(), i = h.findIndex((c) => c.id === d.del); leafAfter = (h[i + 1] || h[i - 1] || {}).id || ''; }
  else if ((d.say || d.month) && hovers.matches) stop(); // the words are already beside the pointer
  else if (!b && t.closest('tr[data-row]') && !t.closest('.tk') && !String(getSelection())) readCase(t.closest('tr').dataset.row);
}, true);
// The words of a chart are shown beside the pointer instead of at the foot of the page.
document.addEventListener('click', (e) => { const r = wide() && e.target.closest?.('rect[data-say]'); if (r) { e.stopImmediatePropagation(); showTip(r); } }, true);
// The same values as a list: to open under a large chart, and for a screen reader under a small one.
function chartWords() {
  document.querySelectorAll('.angled svg:has(rect[data-say]),.angle svg:has(rect[data-say])').forEach((s) => {
    const all = [...s.querySelectorAll('rect[data-say]')].map((r) => r.dataset.say), some = all.filter((t) => !/: (no|0) (cases|procedures)$/.test(t)), at = s.closest('.onewrap') || s, big = s.closest('.angled'); if (!some.length) return;
    const list = `<ul>${some.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`; (big ? at.parentElement.querySelector('.legend') || at : at).insertAdjacentHTML('afterend', big ? `<details class="vals"><summary>Show the numbers</summary>${list}</details>` : `<div class="sr">${list}</div>`);
  });
}
AFTER.progress = chartWords;
document.addEventListener('mousedown', (e) => { if (e.target.closest('#pop button')) e.preventDefault(); });
function comboShut() { const typed = $('proc').value.trim(), hit = [...document.querySelectorAll('#popts [data-pick]')].find((b) => b.dataset.pick !== 'own' && b.dataset.name.toLowerCase() === typed.toLowerCase()); combo(false); if (typed && typed !== form.proc && hit) { const at = document.activeElement?.id; pick(hit); $(at)?.focus({ preventScroll: true }); } else $('proc').value = form.proc; }
document.addEventListener('focusout', (e) => { if (e.target.id === 'proc' && comboOpen() && e.relatedTarget && !e.relatedTarget.closest('#combo')) comboShut(); });
document.addEventListener('input', (e) => {
  const t = e.target; if (!wide()) return;
  if (t.id === 'proc') { e.stopImmediatePropagation(); t.closest('[data-f]').querySelector('.err')?.remove(); combo(true, t.value.trim()); }
  else if (t.id === 'ftext') { e.stopImmediatePropagation(); drawFinds(); }
  else if (t.id === 'search') { e.stopImmediatePropagation(); search = t.value; redrawCases(); }
  else if (t.dataset.tk) { e.stopImmediatePropagation(); ticked[t.checked ? 'add' : 'delete'](t.dataset.tk); drawTicks(); }
  else if (t.id === 'tkall') { e.stopImmediatePropagation(); const on = t.checked, was = [...document.querySelectorAll('[data-tk]')].filter((x) => !x.checked); deskHits().forEach((c) => ticked[on ? 'add' : 'delete'](c.id)); drawTicks(); if (on) sewDown(was.map((x) => x.nextElementSibling)); }
  else if (t.dataset.only) {
    e.stopImmediatePropagation(); const k = t.dataset.only, v = t.value;
    if (k === 'kind') filter.kind = v; else if (k === 'arrange') { sortBy = { k: 'month', up: false }; arrange = ['month', 'rotation'].includes(v) ? '' : v; if (!arrange) { groupBy = v; Store.set('groupBy', groupBy).catch(() => {}); } } else only[k] = v;
    reorderCases(`[data-only="${k}"]`);
  } else if (['part', 'from', 'to'].includes(t.name) && $('paper')) setTimeout(() => paperDrawn());
  else if (t.id === 'name' && $('platename')) { $('platename').textContent = t.value.trim() || 'Name'; $('platename').classList.toggle('blank', !t.value.trim()); }
}, true);
document.addEventListener('submit', () => { another = false; }, true);
document.addEventListener('keydown', (e) => {
  if (!wide()) return;
  const t = e.target, k = e.key, typing = t.matches?.('input:not([type=checkbox],[type=radio],[type=file]),textarea,select'), move = { ArrowDown: 1, ArrowUp: -1 }[k];
  if (t.id === 'proc') {
    if (move) { e.preventDefault(); if (!comboOpen()) return combo(true); const all = [...document.querySelectorAll('#popts button.r')].filter((b) => b.offsetParent); return comboAt(all.findIndex((b) => b.getAttribute('aria-selected') === 'true') + move); }
    const on = comboOpen() && document.querySelector('#popts [aria-selected=true]');
    if ((k === 'Enter' && !e.metaKey && !e.ctrlKey) || (k === 'Tab' && !e.shiftKey && on && t.value.trim() !== form.proc)) { if (on || k === 'Enter') e.preventDefault(); if (on) comboPick(on); return; }
    if (k === 'Escape' && comboOpen()) { e.preventDefault(); $('proc').value = form.proc; return combo(false); }
  }
  if (t.dataset?.det && t.type === 'checkbox') { const by = move || { ArrowRight: 1, ArrowLeft: -1 }[k], row = detRow(t); if (by) { e.preventDefault(); row[(row.indexOf(t) + by + row.length) % row.length].focus(); return oneStop(); } }
  if (t.id === 'ftext') { if (move) { e.preventDefault(); findTo(findAt + move); } else if (k === 'Enter' && finds[findAt]) { e.preventDefault(); $('finder').close(); finds[findAt].go(); } return; }
  if (move && t.matches?.('.opt,.find input')) { const l = [...document.querySelectorAll('.opt')], i = l.indexOf(t); if (l.length) { e.preventDefault(); (l[i + move] || (i + move < 0 ? document.querySelector('.find input') : null) || l[l.length - 1]).focus(); } return; }
  if ((e.metaKey || e.ctrlKey) && k === 'Enter' && $('case')) { e.preventDefault(); another = false; return saveCase(); }
  if (!me || document.querySelector('dialog[open]') || !$('spine')) return;
  if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'k') { e.preventDefault(); return openFinder(); }
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && k.toLowerCase() === 'z' && undoLast && !typing) { e.preventDefault(); return undoLast(); }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (t.id === 'search' && (k === 'Escape' || k === 'ArrowDown')) { e.preventDefault(); if (k === 'Escape') { search = t.value = ''; redrawCases(); } return document.querySelector('tr.on [data-leaf]')?.focus(); }
  if (typing || (!letters && k.length === 1)) return;
  if (k === '/') { e.preventDefault(); return $('search') ? $('search').focus() : openFinder(); }
  if (k === '?') return openKeys();
  if (k === 'n' || k === 'N') { e.preventDefault(); newCase(); setTimeout(() => ($('sayit') || $('proc'))?.focus({ preventScroll: true }), 60); return; }
  if (k === 'l' || k === 'L' || k === 'b' || k === 'B') { e.preventDefault(); return go(k.toLowerCase() === 'l' ? 'theatre' : 'read'); }
  if (lastDesk !== 'cases' || !$('leaf')) return;
  if (k === 'Escape' && t.closest?.('.leaf.one')) { e.preventDefault(); return DO.closeleaf(); }
  const by = move || { j: 1, k: -1 }[k];
  if (by && !t.closest?.('#leaf,#sieve')) { e.preventDefault(); stepCase(by); }
  else if (k === 'x' && onRow) { ticked[ticked.has(onRow) ? 'delete' : 'add'](onRow); drawTicks(); }
  else if (k === 'e' && onRow) document.querySelector(`#leaf [data-edit="${onRow}"]`)?.click();
  else if (k === 'Escape' && ticked.size) DO.tknone();
});
// A backup file can be dropped on its page. Anywhere else a dropped file is ignored, so the browser does not leave the app to open it.
['dragover', 'dragleave', 'drop'].forEach((n) => document.addEventListener(n, (e) => {
  if (!wide() || ![...(e.dataTransfer?.types || [])].includes('Files')) return;
  e.preventDefault(); const box = document.querySelector('.drop'); if (!box) { e.dataTransfer.dropEffect = 'none'; return; }
  box.classList.toggle('over', n === 'dragover'); const f = n === 'drop' && e.dataTransfer.files[0]; if (f) (me ? restore : openBackup)(f);
}));
