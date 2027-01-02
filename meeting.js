// The review meeting: a trainee and a supervisor go through the logbook together on a full screen, one page at a time.
// What they agree becomes goals on Home, and the supervisor signs. Only a wide window has it. A phone keeps the reviews in its backup.
let meet = null, reviews = []; // meet: the review being held, { on, who, post, at, next, lines }. A line is counted, { what, n, by, from }, or is words, { text }.
const MOST_LINES = 20, STOPS = ['Summary', 'Your part', 'Pace', 'Range', 'Gaps', 'Signatures'];
const oneLine = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
function cleanLine(l) {
  if (!l || typeof l !== 'object') return null;
  if (l.what) { const g = cleanGoal({ ...l, when: 'date' }); return g && { what: g.what, n: g.n, by: g.by, from: g.from }; }
  const text = oneLine(l.text, 200); return text ? { text } : null;
}
const cleanLines = (l) => (Array.isArray(l) ? l.slice(0, MOST_LINES).map(cleanLine).filter(Boolean) : []);
function cleanReview(r) {
  const whole = (v) => Math.max(0, Math.round(+v) || 0);
  if (!r || typeof r !== 'object' || !isDate(r.date) || !oneLine(r.who, 80)) return null;
  return { id: typeof r.id === 'string' && /^[\w-]{1,64}$/.test(r.id) ? r.id : uid(), made: whole(r.made), date: r.date, who: oneLine(r.who, 80), post: oneLine(r.post, 60), since: isDate(r.since) ? r.since : r.date, sum: Object.fromEntries(['n', 'ops', 'own', 'signed'].map((k) => [k, whole(r.sum?.[k])])), lines: cleanLines(r.lines), next: isDate(r.next) ? r.next : '', sign: cleanSign(r.sign), ...(r.example && { example: true }) };
}
const cleanReviews = (l) => (Array.isArray(l) ? l.slice(0, 200).map(cleanReview).filter(Boolean) : []);
const cleanMeet = (m) => (m && typeof m === 'object' && oneLine(m.who, 80) ? { on: !!m.on, who: oneLine(m.who, 80), post: oneLine(m.post, 60), at: STOPS[m.at] ? m.at : 0, next: isDate(m.next) ? m.next : '', lines: cleanLines(m.lines) } : null);
const byDate = () => [...reviews].sort((a, b) => b.date.localeCompare(a.date) || b.made - a.made);
let meetTimer;
function keepMeet() { clearTimeout(meetTimer); meetTimer = setTimeout(() => Store.set('meeting', meet).catch(() => {}), 300); }
const inMeeting = () => wide() && lastDesk === 'meeting' && !!document.querySelector('.mt');

/* ---------- before it ---------- */
const lineNow = (l, by = l.by) => cases.filter((c) => c.date >= l.from && c.date <= by && goalHit(l.what)(c)).length;
// Each agreed line, with how far it has come since.
function linesNow(list) {
  return `<ul class="mtnow">${list.map((l) => { if (l.text) return `<li><span><b>${esc(l.text)}</b></span></li>`; const done = lineNow(l), full = done >= l.n; return `<li><span><b>${esc(goalName(l.what))}</b><i class="${full ? 'full' : ''}">${full ? 'Done ✓' : `${done} of ${l.n}`}</i></span>${longSew({ done, n: l.n, cl: isClerking(l.what) }).svg}</li>`; }).join('')}</ul>`;
}
function reviewRow(r, i) {
  const counted = r.lines.filter((l) => l.what), met = counted.filter((l) => lineNow(l) >= l.n).length;
  return `<details class="mtrev" ${i ? '' : 'open'}><summary><span><b>${nice(r.date)}</b> ${esc(r.who)}</span><span class="mute">${!counted.length ? '' : r.date === day() ? `${pl(counted.length, 'new goal')}` : `${met} of ${counted.length} done`}</span></summary><div>
    <p class="mute">${count(r.sum.n)} from ${nice(r.since)}${r.sum.ops ? `, ${r.sum.own} of ${r.sum.ops} procedures done yourself` : ''}.</p>${r.lines.length ? linesNow(r.lines) : '<p>Nothing was written down.</p>'}
    <div class="mtsig">${r.sign ? `${inkSvg(r.sign.ink, `role="img" aria-label="Signature of ${esc(r.sign.name)}"`)}<p><b>${esc(r.sign.name)}</b><br><span class="mute">${esc(r.sign.post)}, signed ${signedOn(r.sign)}</span></p>` : `<p class="mute">Not signed</p><button data-mt="late" data-id="${esc(r.id)}">Sign now</button>`}</div>
    ${r.next && r.next >= day() ? `<p class="mute">Next review: ${nice(r.next)}</p>` : ''}<p class="mtdo"><button data-mt="print" data-id="${esc(r.id)}">Print</button><button class="link danger" data-mt="del" data-id="${esc(r.id)}">Delete</button></p></div></details>`;
}
const ABOUT = ['Your cases since the last review', 'From observed to independent', 'Where you stand on the way to your number', 'What you have done, group by group', 'What you have never done', 'Who still has to sign'];
function beforeMeeting() {
  const old = byDate(), sups = often([...old.map((r) => r.who), ...sorted().map((c) => c.sup)]).slice(0, 40), due = old[0]?.next;
  if (!cases.length && !old.length) return '<section class="sheet plainpage"><div class="column"><h2>Nothing to go through yet</h2><p class="mute">Log some cases first. Then sit down with a supervisor, go through them on a full screen, and agree what comes next.</p><button class="amber" data-go="log">Log a case</button></div></section>';
  return `<section class="sheet mtstart"><div><h2>${meet ? `Your review with ${esc(meet.who)} is not finished` : 'Sit down with a supervisor'}</h2><p class="mute">${meet ? `${meet.lines.length ? `${pl(meet.lines.length, 'point')} agreed so far.` : 'Nothing is agreed yet.'}` : `Go through your logbook together on a full screen. What you agree becomes your goals.${due && due >= day() ? ` The next review is on ${nice(due)}.` : ''}`}</p>
    ${meet ? '<p class="mtdo"><button class="amber" data-mt="resume">Continue</button><button class="link danger" data-mt="drop">Discard it</button></p>' : `<form id="mtbegin" novalidate>${card(field('mwho', 'Supervisor', '', `maxlength="80" list="mwhos" placeholder="Who is with you?"`) + field('mpost', 'Position', '', 'maxlength="60" list="mposts" placeholder="Such as Consultant"'))}<datalist id="mwhos">${sups.map(([, x]) => `<option value="${esc(x.t)}">`).join('')}</datalist>${postsList}<button class="amber">Start the review</button></form>`}</div>
    <div>${old.length ? `<h2>Earlier reviews</h2>${old.map(reviewRow).join('')}` : `<h2>What you go through</h2><ol class="mtabout">${STOPS.map((s, i) => `<li>${x12('procedure')}<span><b>${s}</b><span class="mute">${ABOUT[i]}</span></span></li>`).join('')}</ol>`}</div></section>`;
}
const postsList = '<datalist id="mposts"><option value="Consultant"><option value="Professor"><option value="Specialist"><option value="Registrar"></datalist>';
// The position someone gave the last time they signed.
function postOf(name) { const n = name.trim().toLowerCase(), r = byDate().find((x) => x.who.toLowerCase() === n && x.post), c = !r && cases.filter((x) => x.sign?.name.toLowerCase() === n).sort((a, b) => b.sign.at - a.sign.at)[0]; return r ? r.post : c ? c.sign.post : ''; }

/* ---------- the six pages ---------- */
// The cases since the last review, or of three months. A review of the last two weeks is taken as the same one.
function sinceWhen() {
  const last = byDate().find((r) => between(r.date, day()) >= 14), first = cases.reduce((a, c) => (c.date < a ? c.date : a), day()), back = addDays(day(), -91);
  if (last && between(last.date, day()) <= 550) return { from: addDays(last.date, 1), t: `since your last review on ${nice(last.date)}`, last };
  return first > back ? { from: first, t: `since ${nice(first)}` } : { from: back, t: 'in the last 3 months' };
}
const sumOf = (l) => { const ops = l.filter((c) => c.kind === 'procedure'); return { n: l.length, ops: ops.length, own: doneSelf(ops), signed: l.filter((c) => c.sign || verified(c)).length }; };
// The drawings grow with the window, so that they can be read from across a table.
const unit = () => { const w = $('mtbig')?.clientWidth || document.documentElement.clientWidth - (document.documentElement.clientWidth > 1180 ? 420 : 340), two = innerWidth > 960; const room = Math.min(1400, (two ? w : document.documentElement.clientWidth) - (document.documentElement.clientWidth > 1180 ? 116 : 76)); return Math.round(room / Math.max(1, Math.min(1.55, room / 760, (innerHeight - 420) / 340))); };
// One of the pages of Progress, taken apart into its sentence, the line under it and the drawing.
function angleParts(html) {
  const f = parts(html), c = f.querySelector('.cloth.vis'); c.querySelectorAll('.range button').forEach((b) => { const p = document.createElement('p'); p.innerHTML = b.innerHTML; b.replaceWith(p); });
  return [c.querySelector('.sum').innerHTML, c.querySelector('.pace')?.innerHTML || '', [...c.children].filter((x) => !x.matches('.sum,.pace')).map((x) => x.outerHTML).join('') + (f.querySelector('.facts')?.outerHTML || '')];
}
const PAGES6 = [summaryPage, () => angleParts(stepsView()), () => angleParts(roadView()), () => angleParts(rangeView()), gapsPage, signPage];
function summaryPage() {
  const s = sinceWhen(), list = orderly(cases.filter((c) => c.date >= s.from)), m = sumOf(list), rest = m.n - m.ops, W = CHART.w, now = day().slice(0, 7), keys = [];
  for (let k = s.from.slice(0, 7); k <= now; k = addDays(`${k}-28`, 5).slice(0, 7)) keys.push(k);
  const rows = keys.slice(-9).map((k) => ({ k, l: list.filter((c) => c.date.startsWith(k)) })), L = 86, R = 40, most = Math.max(1, ...rows.map((r) => r.l.length)), fits = (g) => Math.floor((W - L - R) / g), each = Math.ceil(most / fits(13)), GAP = Math.min(24, (W - L - R) / Math.ceil(most / each)), RH = Math.min(40, 300 / rows.length), r0 = Math.min(6.8, GAP * .3, RH * .3);
  const row = (r, i) => { const y = RH * (i + .5), l = r.l.filter((_, j) => j % each === 0); return `<text x="0" y="${y + 4.5}">${MON[r.k.slice(5) - 1]} ${r.k.slice(0, 4)}</text>${l.map((c, j) => cross(+(L + GAP * (j + .5)).toFixed(1), y, c.kind === 'procedure' ? 'op' : 'cl', r0)).join('')}${l.length ? `<text class="strong" x="${(L + GAP * l.length + 8).toFixed(1)}" y="${y + 4.5}">${r.l.length}</text>` : `<circle cx="${L + GAP / 2}" cy="${y}" r="1.6"/>`}`; };
  const sub = !m.n ? 'Nothing was logged in this time.' : `${[m.ops && `${pl(m.ops, 'procedure')}, ${m.own} done yourself`, rest && pl(rest, 'clerkship')].filter(Boolean).join(', and ')}. ${!asks('sup') ? '' : m.signed === m.n ? 'All are signed.' : `${m.signed || 'None'} ${m.signed === 1 ? 'is' : 'are'} signed.`}`;
  const agreed = s.last?.lines.length ? ['Agreed last time', linesNow(s.last.lines)] : null, goalsNow = !agreed && [...deptGoals(), ...ownGoals().filter((g) => !g.over)].slice(0, 6);
  return [`<b>${m.n}</b> ${m.n === 1 ? 'case' : 'cases'} ${s.t}`, sub, `<svg class="steps"${stands('month', rows.flatMap((r) => shared(r.l, each, Math.ceil(r.l.length / each))))} viewBox="0 0 ${W} ${RH * rows.length}" role="img" aria-label="Cases in each month">${rows.map(row).join('')}</svg>${legend2(m.ops, rest, each)}${agreed ? `<h3>${agreed[0]}</h3>${agreed[1]}` : goalsNow.length ? `<h3>Your goals now</h3><ul class="mtnow">${goalsNow.map((g) => `<li><span><b>${esc(g.name)}</b><i class="${g.done >= g.n ? 'full' : ''}">${g.done >= g.n ? 'Done ✓' : `${g.done} of ${g.n}`}</i></span>${longSew(g).svg}</li>`).join('')}</ul>` : ''}`];
}
const legend2 = (ops, rest, each) => `<div class="legend">${ops ? `<span><svg viewBox="0 0 12 12">${cross(6, 6, 'op')}</svg>Procedure</span>` : ''}${rest ? `<span><svg viewBox="0 0 12 12">${cross(6, 6, 'cl')}</svg>Clerkship</span>` : ''}${each > 1 ? `<span>One stitch is ${each} cases</span>` : ''}</div>`;
// What is still missing: an intern's required procedures, a student's rotation goals, or else the operations of the specialty never assisted or done.
function gapList() {
  if (me.level === 'intern') return needs(cases).filter((n) => n.done < n.need).map((n) => ({ g: n.group, name: n.name, what: `p:${n.name}`, n: Math.min(GOAL_MAX, n.need - n.done), sub: `${n.done} of ${n.need}`, half: n.done > 0 }));
  if (department()) return deptGoals().filter((g) => g.done < g.n).map((g) => ({ g: g.set, name: g.name, what: g.what, n: Math.min(GOAL_MAX, g.n - g.done), sub: `${g.done} of ${g.n}`, half: g.done > 0 }));
  const best = new Map(); opsNow().forEach((c) => best.set(c.proc, Math.max(best.get(c.proc) || 0, c.role)));
  return LISTS[specOf(me.field) || specOf(me.rotation) || 'general'].groups.flatMap((g) => g.items.filter((p) => (best.get(p.name) || 0) < 2).map((p) => ({ g: g.name, name: p.name, what: `p:${p.name}`, n: 3, sub: '', half: best.get(p.name) === 1 })));
}
const agreedOn = (what) => meet.lines.some((l) => l.what === what);
function gapsPage() {
  const l = gapList(), seen = l.filter((x) => x.half).length, own = me.level !== 'intern' && !department(), tail = 'Click one to agree on it.';
  const sum = !l.length ? (own ? 'You have assisted or done every procedure on the list' : 'Everything you need here is done') : own ? `<b>${l.length}</b> ${l.length === 1 ? 'procedure' : 'procedures'} you have not assisted or done` : me.level === 'intern' ? `<b>${l.length}</b> required ${l.length === 1 ? 'procedure' : 'procedures'} to finish` : `<b>${l.length}</b> rotation ${l.length === 1 ? 'goal' : 'goals'} to finish`;
  return [sum, !l.length ? '' : own && seen ? `You have observed ${seen} of them. ${tail}` : tail, `<div class="mtgaps">${[...new Set(l.map((x) => x.g))].map((g) => `<section><h3>${esc(g)}</h3>${l.map((x, i) => (x.g === g ? `<button data-mt="gap" data-i="${i}" aria-pressed="${agreedOn(x.what)}"><svg${agreedOn(x.what) ? stands('gap', agreedNo(x.what)) : ''} viewBox="0 0 16 16" aria-hidden="true">${gapMark(x)}</svg><span>${esc(x.name)}</span>${x.sub ? `<i>${x.sub}</i>` : ''}</button>` : '')).join('')}</section>`).join('')}</div>`];
}
// What is agreed on a page and in the list beside it is the same thing, so its stitch goes from one to the other (flow.js).
const agreedNo = (what) => [[{ id: `agreed:${what}` }]];
const gapMark = (x) => (agreedOn(x.what) ? cross(8, 8, 'op', 5) : x.half && !x.sub ? '<path class="op" d="M4 12l8 -8"/>' : '<circle cx="8" cy="8" r="2.2"/>');
const noTitle = (s) => plain(s).replace(/^(dr|prof|professor|mr|mrs|ms|miss|sr) /, '');
function signPage() {
  if (!asks('sup')) return ['Your logbook has no signatures', 'Supervisors are switched off in your logbook format.', ''];
  const list = unsigned(), rows = bySupervisor(list), mine = rows.findIndex(([, g]) => g[0].sup.trim() && noTitle(g[0].sup) === noTitle(meet.who)), n = mine < 0 ? 0 : rows[mine][1].length, top = mine > 0 ? [rows[mine], ...rows.filter((_, i) => i !== mine)] : rows, W = Math.min(26, Math.floor((CHART.w - 330) / 19));
  const row = ([, g], i) => { const s = g[0].sup.trim(), one = i === 0 && n; return `<div class="${one ? 'one' : ''}"><span>${s ? esc(s) : 'No supervisor named'}</span><svg${stands('wait', g.slice(0, W).map((c) => [c]))} viewBox="0 0 ${Math.min(W, g.length) * 19} 18" width="${Math.min(W, g.length) * 19}" height="18" aria-hidden="true">${g.slice(0, W).map((c, j) => cross(9.5 + j * 19, 9, c.kind === 'procedure' ? 'op' : 'cl', 5.4)).join('')}</svg><b>${g.length}</b></div>`; };
  return [list.length ? `<b>${list.length}</b> ${list.length === 1 ? 'case waits' : 'cases wait'} for a signature` : 'Every case is signed', !list.length ? '' : n ? `${n === list.length ? (n === 1 ? 'It is' : 'All of them are') : `${n} of them ${n === 1 ? 'is' : 'are'}`} with ${esc(meet.who)}.` : `None of them name ${esc(meet.who)}.`,
    list.length ? `<div class="mtwho">${top.slice(0, 7).map(row).join('')}</div>${top.length > 7 ? `<p class="more">${top.length - 7} more</p>` : ''}<p class="mtdo">${n ? `<button class="amber" data-mt="signhis">Sign ${count(n)} now</button>` : ''}<button class="ghost" data-mt="signsome">Choose cases to sign</button></p>` : ''];
}

/* ---------- the meeting itself ---------- */
DESK.meeting = () => { const r = !meet?.on && signing?.late && reviews.find((x) => x.id === signing.late && !x.sign); if (r) return latePage(r); if (!meet?.on) { signing = null; return beforeMeeting(); } return meetingPage(); };
AFTER.meeting = () => { if (!inMeetingNow()) return; drawBig(); drawSug(); $('mtfull') && fullWord(); };
const inMeetingNow = () => !!document.querySelector('.mt');
let asking = false, mtText = '', mtPool = null, mtHit = [], mtOn = -1;
const meetingPage = () => `<div class="mt"><section class="mtbig" id="mtbig" aria-live="polite"></section><aside class="mtside" id="mtside">${sideHtml()}</aside></div>`;
function bigHtml() {
  CHART.big = true; CHART.w = unit(); let p; try { p = PAGES6[meet.at](); } finally { CHART.big = false; CHART.w = 0; }
  const head = `<div class="mthead"><span><b>${esc(me.name)}</b>${me.name ? ', ' : ''}${esc(levelText(me).replace(/^./, (x) => (me.name ? x.toLowerCase() : x)))}. Review with ${esc(meet.who)}, ${nice(day())}</span>${document.fullscreenEnabled ? '<button data-mt="full" id="mtfull"></button>' : ''}<button data-mt="leave">Leave</button></div>`;
  return `${head}<h2>${p[0].replace(/<(\/?)b>/g, '<$1em>')}</h2>${p[1] ? `<p class="mtlead">${p[1]}</p>` : ''}<div class="mtvis vis at${meet.at}">${p[2]}</div>
    <div class="mtroad" role="navigation" aria-label="Pages of the review">${STOPS.map((s, i) => `<button data-mt="to" data-i="${i}" ${i === meet.at ? 'aria-current="step"' : ''}><svg viewBox="0 0 20 20" aria-hidden="true">${i === meet.at ? cross(10, 10, 'op', 6) : '<circle cx="10" cy="10" r="3"/>'}</svg>${s}</button>`).join('')}</div>`;
}
function drawBig(dir) {
  const b = $('mtbig'), here = dir && b.querySelector('.mtroad [aria-current] svg')?.getBoundingClientRect().left; b.classList.remove('long'); b.innerHTML = bigHtml(); b.scrollTop = 0; b.classList.toggle('long', b.scrollHeight > b.clientHeight + 2); fullWord(); hideTip();
  if (dir && b.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    // The words come from the side of the next page. A drawing whose stitches travel stays in its place, or they would miss it. The x on the road moves one stop on.
    const flies = b.querySelector('.mtvis [data-sewn]');
    b.querySelectorAll('h2,.mtlead,.mtvis').forEach((x, i) => x.animate(x.matches('.mtvis') && flies ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${dir * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 35, easing: 'ease-out', fill: 'backwards' }));
    const x = b.querySelector('.mtroad [aria-current] svg'), by = here === undefined ? 0 : here - x.getBoundingClientRect().left; if (by) { x.parentElement.style.zIndex = 1; x.animate([{ transform: `translateX(${by}px) rotate(${-dir * 90}deg)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,0,.1,1)' }); }
  }
}
function toPage(i) { i = Math.min(STOPS.length - 1, Math.max(0, i)); if (i === meet.at) return; const dir = i > meet.at ? 1 : -1, here = document.activeElement?.closest?.('.mtroad'); meet.at = i; keepMeet(); travel(() => drawBig(dir)); if (here) document.querySelector('.mtroad [aria-current]').focus({ preventScroll: true }); }
const fullWord = () => { if ($('mtfull')) $('mtfull').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; };
document.addEventListener('fullscreenchange', fullWord);
const noFull = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };

/* ---------- what is agreed ---------- */
const nextHint = () => (meet.lines.length ? 'Write the next one' : `Such as 3 ${{ neuro: 'craniotomies', ortho: 'external fixations' }[specOf(me.field) || specOf(me.rotation)] || 'appendicectomies'}`);
const usualBy = () => (meet.next && meet.next >= day() ? meet.next : addDays(day(), 91));
function sideHtml() {
  if (asking) return askHtml();
  return `<h3>Agreed today</h3><p class="mute">Written together. Procedures become goals on Home.</p><ul class="mtl" id="mtl">${meet.lines.map(lineHtml).join('')}</ul>
    <div class="mtadd" data-f="mttext">${x12('procedure')}<label class="sr" for="mttext">Write what you agree</label><input id="mttext" role="combobox" aria-expanded="false" aria-controls="mtsug" aria-autocomplete="list" maxlength="200" autocomplete="off" placeholder="${nextHint()}" value="${esc(mtText)}"><div id="mtsug" role="listbox" aria-label="What to count" hidden></div></div>
    <div class="mtend"><label>Next review<input type="date" id="mtdate" min="${day()}" value="${esc(meet.next)}"></label><button class="amber wide" data-mt="ask">Sign the review</button></div>`;
}
function lineHtml(l, i) {
  const gone = `<button class="gone1" data-mt="cut" data-i="${i}" aria-label="Remove ${esc(l.text || goalName(l.what))}">×</button>`;
  const x = (kind) => x12(kind).replace('<svg', `<svg${stands('agreed', agreedNo(l.text || l.what))}`);
  return l.text ? `<li data-l="${i}">${x('procedure')}<span><b>${esc(l.text)}</b></span>${gone}</li>` : `<li data-l="${i}">${x(isClerking(l.what) ? 'clerked' : 'procedure')}<span><b>${esc(goalName(l.what))}</b><span class="mute"><input type="number" data-lk="n" min="1" max="${GOAL_MAX}" value="${l.n}" aria-label="How many"> by <input type="date" data-lk="by" min="${day()}" value="${l.by}" aria-label="By when"></span></span>${gone}</li>`;
}
function drawSide() { $('mtside').innerHTML = sideHtml(); drawSug(); dateWords(); }
function drawLines() { $('mtl').innerHTML = meet.lines.map(lineHtml).join(''); $('mttext').placeholder = nextHint(); keepMeet(); dateWords(); if (meet.at === 4) { const y = $('mtbig').scrollTop; drawBig(); $('mtbig').scrollTop = y; } }
// The lines of the list and what is under them make room, or close up.
const moveLines = (draw) => shuffle('#mtl li,.mtadd,.mtend', (x) => x.className || x.querySelector('b').textContent, draw);
function addLine(l) {
  const at = l.what ? meet.lines.findIndex((x) => x.what === l.what) : -1;
  if (at >= 0) { if (l.n) meet.lines[at].n = l.n; } else if (meet.lines.length >= MOST_LINES) return toast(`A review holds ${MOST_LINES} points.`); else meet.lines.push(l.what ? { what: l.what, n: l.n || 3, by: usualBy(), from: day() } : { text: l.text });
  mtText = ''; $('mttext').value = ''; drawSug(); const gap = meet.at === 4 && l.what && at < 0; travel(() => moveLines(() => { drawLines(); $('mtl').lastElementChild.scrollIntoView({ block: 'nearest' }); }));
  if (at < 0 && !gap) sewDown($('mtl').lastElementChild.querySelectorAll('.x path'), 60);
}
// What is typed is looked for among the counts and the procedures. A number in front says how many. Anything else is kept as words.
function findWhat(typed) {
  const m = typed.match(/^(\d{1,2})\s*[x×]?\s+(.+)$/), n = m ? Math.min(GOAL_MAX, Math.max(1, +m[1])) : 0, said = plain(m ? m[2] : typed), words = said.split(' ').filter((w) => w && !['more', 'of', 'the', 'a', 'cases', 'case'].includes(w)).map((w) => (w.endsWith('ies') ? w.slice(0, -3) : w.length > 4 ? w.replace(/s$/, '') : w));
  mtPool ||= [...Object.keys(COUNTS).filter((k) => k !== 'exam' || hasTarget()).map((k) => ({ what: k, name: goalName(k), n: 0 })), ...procPool().map((p) => ({ what: `p:${p.name}`, name: p.name, n: p.n }))];
  const fits = (p) => { const w = plain(p.name).split(' '); return words.every((x) => w.some((y) => y.startsWith(x))); }, short = SAID[said];
  const hits = words.length ? [...mtPool.filter((p) => p.name === short), ...mtPool.filter((p) => p.name !== short && fits(p)).sort((a, b) => b.n - a.n)].slice(0, 6) : [];
  return hits.map((p) => ({ ...p, n: n || 3, times: p.n }));
}
function drawSug() {
  const t = $('mttext'), box = $('mtsug'); if (!box) return; const typed = t.value.trim(); mtHit = typed ? findWhat(typed) : []; if (typed) mtHit.push({ text: typed }); mtOn = mtHit.length ? 0 : -1;
  box.hidden = !mtHit.length; t.setAttribute('aria-expanded', !!mtHit.length);
  box.innerHTML = mtHit.map((h, i) => `<button type="button" role="option" tabindex="-1" id="mts${i}" data-mt="hit" data-i="${i}">${h.text ? `<b>Write “${esc(h.text)}”</b>` : `<b>${esc(h.name)}</b><i>${h.n} to do</i>`}</button>`).join(''); sugOn(mtOn);
  t.closest('[data-f]').querySelector('.err')?.remove();
}
function sugOn(i) { mtOn = mtHit.length ? (i + mtHit.length) % mtHit.length : -1; document.querySelectorAll('#mtsug button').forEach((b, n) => b.setAttribute('aria-selected', n === mtOn)); if (mtOn >= 0) $('mttext').setAttribute('aria-activedescendant', `mts${mtOn}`); else $('mttext').removeAttribute('aria-activedescendant'); }
function takeHit(i) {
  const h = mtHit[i]; if (!h) return;
  if (h.text && looksPrivate(h.text)) return mark($('mtside'), { mttext: 'This looks like a phone or hospital number. Please remove it.' });
  addLine(h.text ? { text: oneLine(h.text, 200) } : { what: h.what, n: h.n }); $('mttext').focus({ preventScroll: true });
}

/* ---------- signing and saving ---------- */
function askHtml() {
  return `<button class="link back" data-mt="unask">${icon('back')}Back</button><h3>Sign the review</h3>${meet.lines.length ? `<ul class="mtsum">${meet.lines.map((l) => `<li>${esc(l.text || `${goalName(l.what)}, ${l.n} by ${nice(l.by)}`)}</li>`).join('')}</ul>` : '<p class="mute">Nothing is agreed yet. You can go back and write it.</p>'}
    ${reviewPad('mtform', 'We went through this logbook together and agreed on the above.', '<button class="amber wide">Sign and finish</button><button type="button" class="link wide" data-mt="nosign">Finish without a signature</button>')}`;
}
const reviewPad = (id, vow, buttons) => `<form id="${id}" novalidate>${card(field('mwho', 'Name', signing.name, 'maxlength="80"') + field('mpost', 'Position', signing.post, 'maxlength="60" list="mposts" placeholder="Such as Consultant"'), id === 'lateform' ? 'Supervisor' : '')}${postsList}
    <div data-f="ink"><div class="gh"><h3 class="cap">Signature</h3><button type="button" class="link" data-do="inkclear">Clear</button></div><div id="pad">${inkSvg(signing.ink, 'role="img" aria-label="Sign here with a finger, the mouse or the trackpad"')}</div></div>
    <p class="mute vow">${vow}</p>${buttons}</form>`;
// A review that was finished without a signature is signed on the supervisor's page (padPage in desk.js).
const latePage = (r) => padPage(`<h2>Review on ${nice(r.date)}</h2><p class="mute">${count(r.sum.n)} from ${nice(r.since)}${r.sum.ops ? `, ${r.sum.own} of ${r.sum.ops} procedures done by the trainee` : ''}.</p>${r.lines.length ? `<h3 class="cap">Agreed</h3><ul class="mtsum">${r.lines.map((l) => `<li>${esc(l.text || `${goalName(l.what)}, ${l.n} by ${nice(l.by)}`)}</li>`).join('')}</ul>` : '<p>Nothing was written down.</p>'}${r.next ? `<p class="mute">Next review: ${nice(r.next)}</p>` : ''}`, reviewPad('lateform', 'We went through this logbook together and agreed on what is written here.', '<button class="amber wide">Sign the review</button>'), 'data-mt="nolate"');
async function signLate() {
  const e = {}, name = oneLine($('mwho').value, 80), post = oneLine($('mpost').value, 60), id = signing.late; signing.name = name; signing.post = post;
  if (!signFits(e, name, post, $('lateform'))) return;
  const was = reviews, put = async (l) => { try { await Store.set('reviews', l); reviews = l; } catch (x) { failed(x); return false; } return true; };
  if (!(await put(reviews.map((r) => (r.id === id ? { ...r, sign: { id: uid(), name, post, at: Date.now(), ink: signing.ink } } : r))))) return;
  signing = null; soon(carryInk('.mtrev[open] .mtsig .ink')); show(); toast('Review signed', 'Undo', async () => { if (await put(was) && location.hash === '#meeting') show(false); });
}
// What a signature needs: another person's name, their position, and something drawn.
function signFits(e, name, post, form) {
  if (!name) e.mwho = 'Enter the supervisor’s name.'; else if (name.toLowerCase() === me.name.trim().toLowerCase()) e.mwho = 'This is the name of the logbook’s owner. A supervisor has to sign.';
  if (!post) e.mpost = 'Enter their position.'; if (inkLength(signing.ink) < 60) e.ink = 'Sign in the box above.';
  return mark(form, e);
}
async function finishReview(signed) {
  const e = {}, name = oneLine($('mwho').value, 80), post = oneLine($('mpost').value, 60), today = day();
  if (signed && !signFits(e, name, post, $('mtform'))) return;
  const s = sinceWhen(), lines = meet.lines.map((l) => (l.text ? l : { ...l, from: today, by: l.by < today ? today : l.by }));
  const r = cleanReview({ id: uid(), made: Date.now(), date: today, who: name || meet.who, post: post || meet.post, since: s.from, sum: sumOf(cases.filter((c) => c.date >= s.from)), lines, next: meet.next, sign: signed ? { id: uid(), name, post, at: Date.now(), ink: signing.ink } : null }), all = reviews.concat(r);
  try { await Store.set('reviews', all); } catch (x) { return failed(x); } reviews = all;
  const fresh = lines.filter((l) => l.what && !goals.some((g) => g.when === 'date' && g.what === l.what && g.by === l.by && g.n >= l.n)).map((l) => cleanGoal({ id: uid(), what: l.what, n: l.n, when: 'date', by: l.by, from: today })), room = Math.max(0, 30 - goals.length), took = fresh.slice(0, room);
  if (took.length) await keepGoals(goals.concat(took));
  clearTimeout(meetTimer); meet = null; signing = null; asking = false; mtText = ''; await Store.set('meeting', null).catch(() => {}); noFull(); if (signed) soon(carryInk('.mtrev[open] .mtsig .ink')); show();
  toast(`${signed ? 'Review signed' : 'Review saved'}${took.length ? `. ${took.length === 1 ? 'One new goal is' : `${took.length} new goals are`} on Home` : ''}${fresh.length > room ? '. You already have 30 goals, so the rest were not added' : ''}`);
}

/* ---------- on paper ---------- */
function reviewPaper(r) {
  const row = (t, v) => (v ? `<div><dt>${t}</dt><dd>${v}</dd></div>` : ''), sig = (s, who, post, when) => `<div><div class="inkbox">${s ? inkSvg(s) : ''}</div><b>${esc(who)}</b><span>${[esc(post), when].filter(Boolean).join(', ')}</span></div>`;
  return `<article class="rsheet"><header><b>Review meeting</b><span>STITCH logbook</span></header>${tester || r.example ? '<p class="eg">EXAMPLE DATA: not a real record</p>' : ''}<dl>${row('Name', esc(me.name))}${row('Post', esc(`${levelText(me)}, ${me.rotation}`))}${row('Hospital', esc(me.hospital))}${row('Date', nice(r.date))}${row('Supervisor', esc([r.who, r.post].filter(Boolean).join(', ')))}</dl>
    <h2>Since ${nice(r.since)}</h2><div class="nums">${[[r.sum.n, 'cases'], [r.sum.ops, 'procedures'], [r.sum.own, 'done yourself'], [r.sum.signed, 'signed']].map(([n, t]) => `<p><b>${n}</b>${t}</p>`).join('')}</div>
    <h2>Agreed</h2>${r.lines.length ? `<ol>${r.lines.map((l) => `<li>${l.text ? esc(l.text) : `${esc(goalName(l.what))}<span>${l.n} by ${nice(l.by)}</span>`}</li>`).join('')}</ol>` : '<p>Nothing was written down.</p>'}${r.next ? `<p class="nextr">Next review: <b>${nice(r.next)}</b></p>` : ''}
    <div class="sigs">${sig(r.sign?.ink, r.sign?.name || r.who, r.sign?.post || r.post, r.sign ? signedOn(r.sign) : '')}${sig('', me.name || 'Trainee', levelText(me), '')}</div></article>`;
}

/* ---------- the pointer and the keys ---------- */
const MEET = {
  resume() { meet.on = true; keepMeet(); show(); }, leave() { meet.on = false; asking = false; signing = null; keepMeet(); noFull(); show(); },
  drop() { const was = meet; meet = null; keepMeet(); show(false); toast('Review discarded', 'Undo', () => { if (meet) return; meet = was; keepMeet(); if (location.hash === '#meeting') show(false); }); },
  to(b) { toPage(+b.dataset.i); }, full() { if (document.fullscreenElement) noFull(); else document.documentElement.requestFullscreen?.().catch(() => {}); },
  gap(b) { const x = gapList()[b.dataset.i], i = +b.dataset.i; if (asking) { asking = false; signing = null; drawSide(); } if (agreedOn(x.what)) { meet.lines = meet.lines.filter((l) => l.what !== x.what); moveLines(drawLines); } else { const m = b.querySelector('svg'); m.innerHTML = cross(8, 8, 'op', 5); Object.assign(m.dataset, { chart: 'gap', sewn: caseNo(agreedNo(x.what)[0][0]) }); addLine({ what: x.what, n: x.n }); } document.querySelector(`[data-mt=gap][data-i="${i}"]`)?.focus({ preventScroll: true }); },
  hit(b) { takeHit(+b.dataset.i); }, cut(b) { meet.lines.splice(+b.dataset.i, 1); moveLines(drawLines); $('mttext').focus({ preventScroll: true }); },
  ask() { if (mtText.trim()) { takeHit(mtOn); if (mtText.trim()) return; } asking = true; signing = { step: 0, ids: new Set(), name: meet.who, post: meet.post, ink: '' }; drawSide(); $('mtside').scrollTop = 0; }, unask() { asking = false; signing = null; drawSide(); }, nosign() { finishReview(false); },
  signhis() { const ids = unsigned().filter((c) => c.sup.trim() && noTitle(c.sup) === noTitle(meet.who)).map((c) => c.id); asking = false; signFor(ids); Object.assign(signing, { back: 'meeting', name: signing.name || meet.who, post: signing.post || meet.post }); show(); },
  signsome() { asking = false; signing = { step: 1, ids: new Set(), back: 'meeting', by: [meet.who, meet.post] }; go('sign'); },
  late(b) { const r = reviews.find((x) => x.id === b.dataset.id); signing = { step: 0, ids: new Set(), name: r.who, post: r.post, ink: '', late: r.id }; show(); }, nolate() { signing = null; show(); },
  print(b) { const r = reviews.find((x) => x.id === b.dataset.id); if (r) printSheets(reviewPaper(r), 'A4 portrait'); },
  async del(b) { const was = reviews, put = async (l) => { try { await Store.set('reviews', l); reviews = l; } catch (x) { failed(x); } if (location.hash === '#meeting' && !meet?.on) show(false); }; await put(was.filter((r) => r.id !== b.dataset.id)); toast('Review deleted. Its goals stay', 'Undo', () => put(was)); },
};
document.addEventListener('click', (e) => {
  if (!wide()) return; const b = e.target.closest('[data-mt]');
  if (b) { e.stopImmediatePropagation(); MEET[b.dataset.mt](b); } else if (inMeeting() && $('mtsug') && !e.target.closest('.mtadd')) { $('mtsug').hidden = true; $('mttext').setAttribute('aria-expanded', 'false'); }
}, true);
document.addEventListener('mousedown', (e) => { if (e.target.closest('#mtsug button')) e.preventDefault(); });
document.addEventListener('submit', (e) => {
  if (e.target.id === 'mtbegin') {
    e.preventDefault(); e.stopImmediatePropagation(); const who = oneLine($('mwho').value, 80), er = {};
    if (!who) er.mwho = 'Enter who is with you.'; else if (who.toLowerCase() === me.name.trim().toLowerCase()) er.mwho = 'This is your own name. Enter the supervisor’s.'; if (!mark(e.target, er)) return;
    meet = { on: true, who, post: oneLine($('mpost').value, 60) || postOf(who), at: 0, next: addDays(day(), 91), lines: [] }; asking = false; mtText = ''; mtPool = null; keepMeet(); show();
  } else if (e.target.id === 'mtform') { e.preventDefault(); e.stopImmediatePropagation(); finishReview(true); } else if (e.target.id === 'lateform') { e.preventDefault(); e.stopImmediatePropagation(); signLate(); }
}, true);
['input', 'change'].forEach((kind) => document.addEventListener(kind, (e) => {
  const t = e.target, k = t.dataset?.lk; if (!wide() || !t.closest?.('.mt,#mtbegin')) return; e.stopImmediatePropagation(); t.closest('[data-f]')?.querySelector('.err')?.remove();
  if (t.id === 'mttext') { if (kind === 'input') { mtText = t.value; drawSug(); } }
  else if (t.id === 'mwho' && signing && asking) signing.name = t.value; else if (t.id === 'mpost' && signing && asking) signing.post = t.value;
  else if (t.id === 'mwho' && kind === 'change' && !$('mpost').value) $('mpost').value = postOf(t.value);
  else if (t.id === 'mtdate' && kind === 'change') { const was = meet.next, v = t.value && t.value < day() ? day() : t.value; if (v !== t.value) t.value = v; meet.next = v; if (v) meet.lines.forEach((l) => { if (l.what && l.by === was) l.by = v; }); drawLines(); }
  else if (k && kind === 'change') { const l = meet.lines[t.closest('[data-l]').dataset.l]; if (k === 'n') l.n = Math.min(GOAL_MAX, Math.max(1, Math.round(+t.value) || 1)); else l.by = t.value && t.value >= day() ? t.value : usualBy(); t.value = l[k]; keepMeet(); }
}, true));
document.addEventListener('keydown', (e) => {
  if (!inMeeting() || document.querySelector('dialog[open]')) return; const t = e.target, k = e.key;
  if (t.id === 'mttext') {
    if (k === 'ArrowDown' || k === 'ArrowUp') { if (mtHit.length) { e.preventDefault(); $('mtsug').hidden = false; sugOn(mtOn + (k === 'ArrowDown' ? 1 : -1)); } } else if (k === 'Enter') { e.preventDefault(); takeHit(mtOn); } else if (k === 'Escape' && mtText) { e.preventDefault(); mtText = t.value = ''; drawSug(); }
    return e.stopImmediatePropagation();
  }
  if (t.matches?.('input,select,textarea')) { if (k === 'Enter' && t.closest('.mtl')) { e.preventDefault(); t.blur(); $('mttext').focus({ preventScroll: true }); } return e.stopImmediatePropagation(); }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const to = { ArrowRight: meet.at + 1, PageDown: meet.at + 1, ArrowLeft: meet.at - 1, PageUp: meet.at - 1, Home: 0, End: STOPS.length - 1 }[k];
  if (to !== undefined) { e.preventDefault(); toPage(to); } else if (k === 'Escape') { e.preventDefault(); MEET.leave(); } else if (letters && (k === 'f' || k === 'F')) { e.preventDefault(); MEET.full(); }
  if (k.length === 1 && k !== ' ') e.stopImmediatePropagation(); // the shortcuts of the other pages do not work here
}, true);
