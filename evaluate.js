// Sign-offs for many cases at once. A trainee sends any number of cases with one QR code, or straight to a supervisor.
// The supervisor ticks them and gives one evaluation. The signature is given once and goes on every case that is signed off.
const freshEvals = () => ({ ids: new Set(), grade: '', say: '' });
let evals = freshEvals(), evalOpen = null; // what a supervisor has ticked and written; the evaluation that is open
const SEND_MOST = 100;

/* ---------- a case as it was sent ---------- */
const PART_KEYS = PIECES.flatMap((g) => g[1].map((p) => p[0]));
const sentData = (c) => ({ ...Object.fromEntries(COVERED.filter((k) => (c[k] ?? '') !== '' && (!PART_KEYS.includes(k) || asks(k))).map((k) => [k, String(c[k])])), own: ownRows(c) });
const sentTitle = (s) => (s.data.kind === 'procedure' ? s.data.proc : s.data.dx);
const sentRole = (s) => (s.data.kind === 'procedure' ? ROLES[s.data.role - 1]?.[0] || '' : 'Clerkship');
// Everything that came with the case is shown, whatever the supervisor's own logbook asks for.
function sentRows(s) {
  const d = { ...s.data, mins: +s.data.mins || 0, parts: String(s.data.parts || '').split(/, ?/) }, op = d.kind === 'procedure';
  seeAll = true;
  const rows = [['Diagnosis', d.dx], op && ['Indication', d.ind], op && ['Role', `${d.role}. ${ROLES[d.role - 1]?.[0] || ''}`], ['Type', typeText(d)], ...builtRows(d), ...(Array.isArray(d.own) ? d.own : []), ['Patient', whoText(d)], ['Place', [d.setting, d.hospital].filter(Boolean).join(', ')], ['Rotation', s.rotation]];
  seeAll = false;
  return rows.filter((r) => r && r[1]).map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('');
}
const inGroups = (list, key) => [...list.reduce((m, x) => m.set(key(x), [...(m.get(key(x)) || []), x]), new Map()).values()];
const byTrainee = (list) => inGroups(list, (s) => s.traineeId);
// The evaluations in a logbook: cases signed off together share one.
const evalRounds = (list) => inGroups(list.filter(verified), (c) => c.sub.round || c.sub.id).map((l) => ({ s: l[0].sub, list: l })).sort((a, b) => String(a.s.at).localeCompare(String(b.s.at)));

/* ---------- the signature, given once ---------- */
const SIGNS = ['specialist', 'consultant'];
const signerPlaces = () => places.filter((p) => p.signs.length || p.no || (SIGNS.includes(p.grade) && !p.coordinator));
const noInk = () => signerPlaces().some((p) => !p.ink);
const freshPad = (back) => ({ step: 0, ids: new Set(), name: '', post: '', ink: '', back });
function openInk(back) { signing = freshPad(back); go('mysign'); }
const inkNote = () => '<div class="note"><p><b>Sign once.</b> Your signature then appears on every case you sign off.</p><button type="button" data-do="mysign">Add my signature</button></div>';
const inkBox = (ink) => `<div class="myink"><div class="gh"><h3 class="cap">Your signature</h3><button type="button" class="link" data-do="mysign">Change</button></div>${inkSvg(ink, 'role="img" aria-label="Your signature"')}</div>`;
function mysignView() {
  const had = signerPlaces().some((p) => p.ink);
  return `<h2>${had ? 'A new signature' : 'Sign once'}</h2><p class="mute">${had ? 'It goes on the cases you sign off from now on. Cases you have already signed keep the old one.' : 'Your signature then appears by itself on every case you sign off, whether you scan a code or the cases are sent to you.'}</p>
    <form id="inkform" novalidate><div data-f="ink"><div class="gh"><h3 class="cap">Signature</h3><button type="button" class="link" data-do="inkclear">Clear</button></div><div id="pad">${inkSvg(signing.ink, 'role="img" aria-label="Sign here"')}</div></div>
    <button class="amber wide gap">Save my signature</button><button type="button" class="link wide" data-do="skipink">${had ? 'Keep the old one' : 'Not now'}</button></form>`;
}

/* ---------- the trainee: who will sign ---------- */
const sendList = () => (sending ? cases.filter((c) => sending.ids.includes(c.id)) : []);
function openSend(ids, from = '') {
  const c = cases.find((x) => x.id === ids[0]);
  // A code that is still waiting to be scanned belongs to every case it was made for.
  if (ids.length === 1 && c?.sub?.state === 'open') ids = cases.filter((x) => x.sub?.state === 'open' && x.sub.code === c.sub.code).map((x) => x.id);
  sending = { ids, from, at: '', to: '' }; guessSend(); go('send');
}
const rotationsOf = () => trains().flatMap((p) => p.rotations.map((r) => ({ at: `${p.person}|${r.id}`, name: r.name, place: p, id: r.id })));
const signersFor = (at) => { const r = rotationsOf().find((x) => x.at === at); return r ? (r.place.supervisors || []).filter((s) => s.signs.includes(r.id)) : []; };
// The firm and the supervisor are filled in when every chosen case names the same one.
function guessSend() {
  const list = sendList(), all = rotationsOf(), firms = [...new Set(list.map((c) => c.rotation.trim().toLowerCase()))], sups = [...new Set(list.map((c) => noTitle(c.sup)))];
  sending.at = (all.length === 1 ? all[0] : firms.length === 1 && all.find((r) => r.name.toLowerCase() === firms[0]))?.at || '';
  sending.to = (sups.length === 1 && sups[0] && signersFor(sending.at).find((s) => noTitle(s.name) === sups[0])?.id) || '';
}
function sendView() {
  const list = sendList(), n = list.length;
  if (!n) return '<h2>Choose a case first</h2><button class="main wide" data-go="cases">Cases</button>';
  const them = n === 1 ? 'it' : 'them', head = `<button class="link back" data-do="sendback">${icon('back')}Back</button><h2>${n === 1 ? esc(list[0].kind === 'procedure' ? list[0].proc : list[0].dx) : count(n)}</h2>`;
  const open = list.filter((c) => c.sub?.state === 'open');
  if (open.length === n) return `${head}<p class="mute">Ask your supervisor to scan this. They find the scanner under Cases to sign off.${n > 1 ? ` One scan gives them all ${n} cases.` : ''}</p><div class="qr">${qrSvg(`${location.origin}${location.pathname}#scan-${open[0].sub.code}`)}</div><p class="codeline">Or they can type <b class="code">${spaced(open[0].sub.code)}</b></p><p class="mute" role="status">Waiting to be scanned. The code works for 7 days.</p><button class="link wide" data-do="unsend">Cancel</button>`;
  const all = rotationsOf(), many = trains().length > 1;
  if (!all.length) return `${head}<p>Your coordinator has not added any rotations yet.</p>`;
  const pick = (v, name, sub) => `<label><input type="radio" name="to" value="${esc(v)}" ${sending.to === v ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${name}</b><span class="mute">${sub}</span></span></label>`;
  return `${head}<p class="mute">A supervisor of your institution checks ${them} and signs. Your notes are not sent.</p>
    <form id="sendform" novalidate><div data-f="rot"><h3 class="cap">Rotation</h3>${chips('rot', all.map((r) => [r.at, many ? `${r.name}, ${r.place.institution}` : r.name]), sending.at)}</div>
    ${sending.at ? `<div data-f="to" role="radiogroup" aria-label="Who will sign?"><h3 class="cap">Who will sign?</h3><div class="marks">${pick('qr', 'Someone who is with me', 'They scan a QR code from this screen.')}${signersFor(sending.at).map((s) => pick(s.id, esc(s.name), GRADES[s.grade])).join('')}</div></div>` : ''}
    <button class="amber wide gap">${sendSays()}</button><button type="button" class="link wide" data-do="byfinger">Sign on this screen instead (not verified)</button></form>`;
}
const sendSays = () => (sending.to === 'qr' ? 'Show QR code' : `Send ${count(sending.ids.length)}`);
const swapIn = async (next) => { await Store.put(next); const m = new Map(next.map((c) => [c.id, c])); cases = cases.map((c) => m.get(c.id) || c); };
// Cases that are on their way are taken back, and are unsigned again.
async function takeBack(ids) {
  const list = cases.filter((c) => ids.includes(c.id) && pending(c));
  try { await rpc('withdraw_cases', { ids: list.map((c) => c.sub.id) }); } catch (e) { problem(e); return false; }
  await swapIn(list.map((c) => { const n = { ...c }; delete n.sub; return n; })); return true;
}
function leaveSend() {
  const s = sending || { ids: [] };
  if (s.from === 'sign') { signing = { step: 1, ids: new Set(s.ids) }; go('sign'); } else if (s.from === 'read') go('read'); else { openCase = s.ids.length === 1 ? s.ids[0] : null; go('cases'); }
}

/* ---------- the supervisor: tick, then one evaluation ---------- */
const evCases = () => (inbox?.waiting || []).filter((s) => evals.ids.has(s.id));
const evPlace = (list) => places.find((p) => p.person === list[0]?.person) || signerPlaces()[0] || { scale: 'level' };
function evSets() {
  return byTrainee(inbox.waiting).map((l, i) => `<fieldset class="tick evset"><legend class="sr">${esc(l[0].trainee)}</legend><div class="gh"><h2 class="cap">${esc(l[0].trainee)}</h2><button type="button" class="link" data-evall="${i}" aria-label="Tick all of ${esc(l[0].trainee)}">Tick all</button></div>
    ${l.map((s) => `<div class="evrow"><label><input type="checkbox" data-evtick="${esc(s.id)}" data-evg="${i}" ${evals.ids.has(s.id) ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${esc(sentTitle(s))}</b><span class="mute">${nice(s.data.date)} · ${sentRole(s)}</span></span></label><button type="button" data-evlook="${esc(s.id)}" aria-expanded="false" aria-label="Details of ${esc(sentTitle(s))}">${icon('next')}</button></div>`).join('')}</fieldset>`).join('');
}
const doneRow = (d, i) => `<button class="row" data-evopen="${i}"><span><b>${esc(d.trainee)}</b><span class="mute">${+d.n === 1 ? esc(d.first) : count(+d.n)}, ${nice(day(new Date(d.at))).slice(0, -5)}</span></span><span class="val">${d.state === 'approved' ? gradeText(d.scale, d.grade).replace(' level', '') : 'Returned'}</span>${icon('next')}</button>`;
const doneRows = () => (inbox.done.length ? `<h2 class="cap gap">Done recently</h2><div class="rows plainrows evdone">${inbox.done.map(doneRow).join('')}</div>` : '');
const addCode = () => `<form id="claimform" class="in" novalidate>${field('ccode', 'Code', '', 'maxlength="14" autocapitalize="characters" spellcheck="false"')}<button class="wide gaps">Add</button></form>`;
function inboxView() {
  if (!session) return '<h2>Sign in to sign off cases</h2><button class="main wide" data-go="hub">Sign in</button>';
  if (review && evCases().length) return gradeView();
  return `<button class="link back" data-go="hub">${icon('back')}Institution</button><button class="wide" data-do="scan">Scan a trainee’s QR code</button><details class="card gaps"><summary>Type the code instead</summary>${addCode()}</details>
    ${!inbox ? '<p class="mute gap">Loading your list…</p>' : `${noInk() ? inkNote() : ''}${inbox.waiting.length ? `<p class="mute gap">Tick the cases that get the same evaluation.</p>${evSets()}<div class="dock"><button class="main wide" data-do="evnext"></button></div>` : '<p class="mute gap">Nothing is waiting. Cases appear here when a trainee sends them, or when you scan a code.</p>'}${doneRows()}`}`;
}
const evWho = (list) => byTrainee(list).map((l) => `${esc(l[0].trainee)}, ${GRADES[l[0].traineeGrade].toLowerCase()}${byTrainee(list).length > 1 ? `: ${count(l.length)}` : ''}`).join('<br>');
function gradeForm(list) {
  const place = evPlace(list), n = list.length;
  return `<form id="gradeform" novalidate><div data-f="mark" role="radiogroup" aria-label="Grade"><h3 class="cap">Grade</h3>${place.scale === 'ten' ? chips('mark', SCALES.ten.map((x) => [x[0], x[1]]), evals.grade) : `<div class="marks">${SCALES.level.map(([v, t, why]) => `<label><input type="radio" name="mark" id="mark-${v}" value="${v}" ${evals.grade === v ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${t} level</b><span class="mute">${why}</span></span></label>`).join('')}</div>`}</div>
    ${card(area('say', 'Comment', evals.say, 'maxlength="1000" placeholder="Optional. The trainee sees it, and it is printed."'))}
    ${place.ink ? inkBox(place.ink) : inkNote()}<p class="mute vow evvow"></p>
    <button class="amber wide" value="yes">Sign off ${count(n)}</button><button class="wide gaps" value="no">Return for correction</button></form>`;
}
const evVow = (n) => `I have checked ${n === 1 ? 'this case and it is' : `these ${n} cases and they are`} recorded correctly.`;
function gradeView() {
  const list = evCases(), n = list.length, one = n === 1;
  return `<button class="link back" data-do="reviewback">${icon('back')}List</button><h2>${one ? esc(list[0].data.kind === 'procedure' ? list[0].data.proc : 'Clerkship') : count(n)}</h2><p class="mute">${evWho(list)}${one ? `<br>${nice(list[0].data.date)}` : ''}</p>
    ${one ? `<section class="check"><dl>${sentRows(list[0])}</dl></section>` : `<details class="card evcases"><summary>See the ${n} cases</summary>${list.map((s) => `<section class="check"><div class="gh"><h3 class="cap">${esc(sentTitle(s))}</h3><span>${nice(s.data.date)}</span></div><dl>${sentRows(s)}</dl><button type="button" class="link" data-evleave="${esc(s.id)}">Leave out</button></section>`).join('')}</details>`}${gradeForm(list)}`;
}
// Counts, buttons and the vow follow the ticks without drawing the page again, so that nothing written is lost.
function evCount() {
  const n = evCases().length, next = document.querySelector('[data-do=evnext]'), f = $('gradeform');
  if (next) { next.disabled = !n; next.textContent = n ? `Evaluate ${count(n)}` : 'Tick at least one case'; }
  document.querySelectorAll('[data-evall]').forEach((b) => { b.textContent = [...document.querySelectorAll(`[data-evg="${b.dataset.evall}"]`)].every((t) => t.checked) ? 'Untick all' : 'Tick all'; });
  if (f) { f.querySelector('.evvow').textContent = n ? evVow(n) : ''; f.querySelector('[value=yes]').textContent = n ? `Sign off ${count(n)}` : 'Sign off'; f.querySelectorAll(':scope>button').forEach((b) => { b.disabled = !n; }); }
  if ($('evn')) { $('evn').textContent = n ? count(n) : 'Nothing ticked yet'; $('evwho').innerHTML = n ? evWho(evCases()) : 'Tick the cases that get the same evaluation.'; }
}
function evTick(t) {
  const s = inbox.waiting.find((x) => x.id === t.dataset.evtick), other = evCases().find((x) => x.person !== s.person);
  if (t.checked && other) { t.checked = false; return toast('Evaluate one institution at a time.'); }
  evals.ids[t.checked ? 'add' : 'delete'](s.id); evCount();
}

/* ---------- one evaluation, for the supervisor's own copy ---------- */
async function openEval(d) {
  evalOpen = { ...d, full: null }; go('evaluation');
  try { const full = await rpc('evaluation', { person: d.person, round: d.round, trainee: d.traineeId }); if (!full.cases.length) throw new Error('This evaluation is not on the server any more.'); evalOpen = { ...d, full }; if (location.hash === '#evaluation') show(false); } catch (e) { problem(e); go('inbox'); }
}
function evaluationView() {
  const d = evalOpen, back = `<button class="link back" data-go="inbox">${icon('back')}Cases to sign off</button>`;
  if (!d) return `${back}<p class="mute">Choose an evaluation from the list.</p>`;
  const f = d.full, ok = d.state === 'approved';
  return `${back}<h2>${esc(d.trainee)}</h2>${card((ok ? fact('Grade', `<b>${gradeText(d.scale, d.grade)}</b>`) : '') + (d.comment ? fact('Comment', esc(d.comment)) : '') + fact(ok ? 'Signed on' : 'Returned on', nice(day(new Date(d.at)))) + (f ? fact('Supervisor', `${esc(f.by)}${f.no ? `, ${esc(f.no)}` : ''}`) + (ok && f.ink ? fact('Signature', inkSvg(f.ink, 'role="img" aria-label="Signature"')) : '') : ''), ok ? 'Evaluation' : 'Returned for correction')}
    ${f ? `<h3 class="cap">${count(f.cases.length)}</h3><div class="evlist">${f.cases.map((s) => `<div><b>${esc(sentTitle(s))}</b><span class="mute">${nice(s.data.date)} · ${sentRole(s)}${s.receipt ? ` · <span class="nb">Check ${spaced(s.receipt)}</span>` : ''}</span></div>`).join('')}</div>${ok ? '<button class="main wide gap" data-do="evalpdf">Save as PDF</button>' : ''}` : '<p class="mute">Loading…</p>'}`;
}

/* ---------- pages, forms and buttons ---------- */
Object.assign(iViews, { inbox: inboxView, send: sendView, mysign: mysignView, evaluation: evaluationView });
// On a computer the list and the evaluation stand side by side.
DESK.inbox = () => {
  if (!session || !inbox) return `<section class="sheet plainpage"><div class="column">${inboxView()}</div></section>`;
  const list = evCases();
  return `<section class="sheet book signing evaluating"><div class="leaf list"><button class="link back" data-go="hub">${icon('back')}Institution</button><div class="evhead"><h2>${inbox.waiting.length ? `${count(inbox.waiting.length)} waiting for you` : 'Nothing is waiting'}</h2><form id="claimform" novalidate><div data-f="ccode"><label class="sr" for="ccode">Code of a trainee</label><input id="ccode" name="ccode" maxlength="14" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code of a trainee"></div><button>Add</button><button type="button" class="link" data-do="scan">Scan</button></form></div>
    ${inbox.waiting.length ? evSets() : '<p class="mute">Cases appear here when a trainee sends them, or when you add their code.</p>'}${doneRows()}</div>
    <aside class="leaf one"><div class="stay">${inbox.waiting.length ? `<h2 id="evn"></h2><p class="mute" id="evwho"></p>${gradeForm(list)}` : noInk() ? inkNote() : inkBox(signerPlaces()[0]?.ink || '')}</div></aside></section>`;
};
AFTER.inbox = evCount;
Object.assign(iForms, {
  async inkform(f) {
    if (inkLength(signing.ink) < 60) return mark(f, { ink: 'Sign in the box above.' });
    const { ink, back } = signing;
    for (const p of signerPlaces()) await rpc('set_signature', { person: p.person, ink });
    await loadPlaces(); leaveInk(back); toast('Your signature is saved');
  },
  async sendform(f) {
    const r = rotationsOf().find((x) => x.at === sending.at), qr = sending.to === 'qr', list = sendList();
    if (!mark(f, { ...(r ? {} : { rot: 'Choose the rotation.' }), ...(r && !sending.to ? { to: 'Choose who will sign.' } : r && qr && list.length > SEND_MOST ? { to: `One code holds up to ${SEND_MOST} cases. Go back and tick fewer.` } : {}) })) return;
    let by = '';
    for (let i = 0; i < list.length; i += SEND_MOST) {
      const some = list.slice(i, i + SEND_MOST), a = await rpc('submit_cases', { person: r.place.person, rotation: r.id, cases: some.map((c) => ({ key: c.id, data: sentData(c) })), supervisor: qr ? null : sending.to }), ids = new Map(a.cases.map((x) => [x.key, x.id]));
      by = a.by || ''; await swapIn(some.map((c) => ({ ...c, sub: cleanSub({ id: ids.get(c.id), person: r.place.person, code: a.code, state: qr ? 'open' : 'waiting', by }) })));
    }
    if (qr) return show();
    openCase = list.length === 1 ? list[0].id : null; go('cases'); toast(`${count(list.length)} sent to ${by}`);
  },
  async gradeform(f, yes) {
    const list = evCases(), grade = f.querySelector('[name=mark]:checked')?.value || null, comment = val(f, 'say');
    if (!list.length) return toast('Tick at least one case.');
    if (yes && !grade) return mark(f, { mark: 'Choose a grade.' });
    if (!yes && !comment) return mark(f, { say: 'Write what needs to be corrected.' });
    if (yes && !evPlace(list).ink) return openInk('review');
    let r; try { r = await rpc('decide_cases', { ids: list.map((s) => s.id), approve: yes, grade: yes ? grade : null, comment }); } catch (e) { if (!e.offline) { await loadInbox().catch(() => {}); evPrune(); show(false); } throw e; }
    const all = byTrainee(list), who = all.length === 1 ? list[0].trainee : `${all.length} trainees`;
    evals = freshEvals(); review = null; await loadInbox(); show();
    const copy = all.length === 1 && yes && inbox.done.find((d) => d.round === r.round);
    toast(`${count(r.done)} ${yes ? 'signed off for' : 'returned to'} ${who}${r.gone ? `. ${r.gone} had been taken back.` : ''}`, copy ? 'See your copy' : '', () => openEval(copy));
  },
});
const evPrune = () => { const on = new Set((inbox?.waiting || []).map((s) => s.id)); evals.ids.forEach((id) => { if (!on.has(id)) evals.ids.delete(id); }); };
function leaveInk(back) { if (back === 'review') { review = true; go('inbox'); } else go(back || 'hub'); }
Object.assign(iActions, {
  mysign() { openInk(location.hash === '#inbox' ? 'review' : 'hub'); }, skipink() { leaveInk(signing.back); },
  evnext() { review = true; show(); }, reviewback() { review = null; show(); },
  sendback: leaveSend, byfinger() { const { ids, from } = sending; if (from === 'read' || ids.length > 1) { signFor(ids); if (from === 'read') signing.back = 'read'; } else startSign(ids); },
  async unsend() { const ids = sending.ids; if (await takeBack(ids)) { leaveSend(); toast('Cancelled'); } },
  async evalpdf(b) { b.disabled = true; try { toast('Creating PDF…'); if (await deliver(await evaluationPdf(evalOpen), `evaluation-${day(new Date(evalOpen.at))}.pdf`)) toast('PDF saved'); } catch (e) { console.error(e); toast('The PDF was not saved.'); } b.disabled = false; },
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-evall],[data-evlook],[data-evleave],[data-evopen],[data-takeback]'); if (!b) return;
  e.stopImmediatePropagation(); const d = b.dataset;
  if (d.evall) { const t = [...document.querySelectorAll(`[data-evg="${d.evall}"]`)], on = !t.every((x) => x.checked); for (const x of t) if (x.checked !== on) { x.checked = on; evTick(x); if (x.checked !== on) break; } }
  else if (d.evlook) { const row = b.closest('.evrow'), on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); if (on) row.insertAdjacentHTML('afterend', `<section class="check evmore"><dl>${sentRows(inbox.waiting.find((s) => s.id === d.evlook))}</dl></section>`); else row.nextElementSibling.remove(); }
  else if (d.evleave) { evals.ids.delete(d.evleave); const y = scrollY; show(false); const box = document.querySelector('.evcases'); if (box) box.open = true; scrollTo(0, y); }
  else if (d.evopen) openEval(inbox.done[+d.evopen]);
  else if (d.takeback) { b.disabled = true; if (await takeBack([d.takeback])) { show(false); toast('Taken back. You can send it again.'); } else b.disabled = false; }
}, true);
document.addEventListener('input', (e) => {
  const t = e.target, inGrade = t.closest?.('#gradeform'), inSend = t.closest?.('#sendform');
  if (t.dataset?.evtick) evTick(t);
  else if (inGrade) { if (t.name === 'mark') evals.grade = t.value; else evals.say = t.value; t.closest('[data-f]')?.querySelector('.err')?.remove(); if (t.tagName === 'TEXTAREA') { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; } }
  else if (inSend) {
    if (t.name === 'rot') { sending.at = t.value; if (!signersFor(t.value).some((s) => s.id === sending.to) && sending.to !== 'qr') sending.to = ''; const y = scrollY; show(false); scrollTo(0, y); document.querySelector('[name=rot]:checked')?.focus({ preventScroll: true }); } else { sending.to = t.value; t.closest('[data-f]').querySelector('.err')?.remove(); inSend.querySelector('.amber').textContent = sendSays(); }
  } else return;
  e.stopImmediatePropagation();
}, true);
