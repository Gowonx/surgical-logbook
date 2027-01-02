// Institutions: joining, verified sign-off by QR code, and the coordinator's page.
// Only a case the owner sends for sign-off leaves the phone, and it goes without private notes.
const SRV = window.SERVER || null;
const GRADES = { student: 'Student', intern: 'Intern', resident: 'Resident or registrar', specialist: 'Specialist', consultant: 'Consultant' };
const SCALES = {
  level: [['below', 'Below expected', 'Needed more help than is usual at this stage of training.'], ['meets', 'Meets expected', 'Did what is expected at this stage of training.'], ['above', 'Above expected', 'Worked at the level of a later stage of training.']],
  ten: [...Array(11)].map((_, i) => [String(i), String(i), '']),
};
const gradeText = (scale, g) => (scale === 'ten' ? `${g} out of 10` : `${(SCALES.level.find((x) => x[0] === g) || ['', ''])[1]} level`);
let session = null, places = [], hub = { code: '', info: null }, inbox = null, review = null, staff = null, openPerson = null, sending = null, receipt = null;
const canSign = () => places.some((p) => p.signs.length), runs = () => places.find((p) => p.coordinator), trains = () => places.filter((p) => p.grade !== 'consultant');
const spaced = (code) => `${code.slice(0, 5)} ${code.slice(5)}`;
const bare = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/* ---------- talking to the server ---------- */
async function send(path, body, token) {
  let r;
  try { r = await fetch(SRV.url + path, { method: 'POST', headers: { apikey: SRV.key, Authorization: `Bearer ${token || SRV.key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }); } catch (e) { throw Object.assign(new Error('No connection. Check your internet and try again.'), { offline: true }); }
  const d = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(r.status >= 500 ? 'The server had a problem. Please try again.' : d?.message || d?.msg || d?.error_description || 'That did not work. Please try again.'), { status: r.status, code: d?.error_code || d?.code });
  return d;
}
const keepSession = (d) => { session = { token: d.access_token, refresh: d.refresh_token, until: Date.now() + d.expires_in * 1000, email: d.user?.email || session?.email || '' }; return Store.set('session', session); };
let renewing = null;
async function token() {
  if (!session) throw new Error('Sign in first.');
  if (session.until - Date.now() > 60000) return session.token;
  renewing = renewing || send('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh }).then(keepSession)
    .catch(async (e) => { if (e.status >= 400 && e.status < 500) { await forget(); throw new Error('You were signed out. Please sign in again.'); } throw e; }).finally(() => { renewing = null; });
  await renewing;
  return session.token;
}
const rpc = async (name, args = {}) => send(`/rest/v1/rpc/${name}`, args, await token());
const ask = (name, args) => send(`/rest/v1/rpc/${name}`, args);
const problem = (e) => { console.warn(e.message); toast(e.message); };
async function forget() { session = null; places = []; inbox = staff = review = openPerson = evalOpen = sending = null; evals = freshEvals(); bookPages.was = null; await Store.set('session', null); await Store.set('places', []); }
async function loadPlaces() { places = (await rpc('my_places')).map((p) => ({ ...p, format: p.format ? cleanFormat(p.format) : null })); bookPages.was = null; await Store.set('places', places); }

/* ---------- the state of a sent case, kept inside the case ---------- */
const SENT = ['open', 'waiting', 'approved', 'returned'];
function cleanSub(s) {
  const t = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  if (!s || !/^[\w-]{36}$/.test(s.id) || !SENT.includes(s.state)) return null;
  const scale = s.scale === 'ten' ? 'ten' : 'level', grade = SCALES[scale].some((x) => x[0] === s.grade) ? s.grade : '';
  if (s.state === 'approved' && !grade) return null;
  return { id: s.id, person: t(s.person, 36), code: t(s.code, 10), state: s.state, by: t(s.by, 80), no: t(s.no, 20), scale, grade, comment: t(s.comment, 1000), at: Date.parse(s.at) ? s.at : '', receipt: t(s.receipt, 10), place: t(s.place, 120), round: t(s.round, 36), inkId: t(s.inkId, 32), ink: goodInk(s.ink) ? s.ink : '' };
}
const verified = (c) => c.sub?.state === 'approved';
const pending = (c) => ['open', 'waiting'].includes(c.sub?.state);
const withdraw = (c) => { if (SRV && session && pending(c)) rpc('withdraw_case', { id: c.sub.id }).catch(() => {}); };
// The server is right about every sign-off. A sign-off it does not know is taken off the case.
async function syncSubs() {
  if (!SRV || !session || !cases.some((c) => c.sub)) return false;
  const rows = new Map(), seen = new Set(), inks = {};
  cases.forEach((c) => { if (c.sub?.ink) inks[c.sub.inkId] = c.sub.ink; });
  for (const p of places) {
    const list = await rpc('my_submissions', { person: p.person }), lack = [...new Set(list.map((r) => r.inkId).filter((k) => k && !inks[k]))];
    if (lack.length) Object.assign(inks, await rpc('my_inks', { person: p.person, ids: lack })); // a signature is fetched once, however many cases it is on
    list.forEach((r) => rows.set(r.id, { ...r, person: p.person, ink: inks[r.inkId] || '' })); seen.add(p.person);
  }
  const changed = [];
  cases = cases.map((c) => {
    if (!c.sub || !seen.has(c.sub.person)) return c;
    const row = rows.get(c.sub.id), sub = row ? cleanSub(row) : null;
    if (JSON.stringify(sub) === JSON.stringify(c.sub)) return c;
    const n = { ...c }; delete n.sub; if (sub) n.sub = sub; changed.push(n); return n;
  });
  if (changed.length) await Store.put(changed);
  return changed.length > 0;
}

/* ---------- pieces shown on other pages ---------- */
const caseMark = (c) => { if (!asks('sup')) return ''; const [t, k] = verified(c) ? ['Verified', 'tick'] : c.sign ? ['Signed', 'tick'] : c.sub ? [{ open: 'QR ready', waiting: 'Waiting', returned: 'Returned' }[c.sub.state], ''] : []; return t ? `<span class="ok ${k ? '' : 'soft'}">${k ? icon(k) : ''}${t}</span>` : ''; };
function subCard(c) {
  const s = c.sub;
  if (!s) return '';
  if (s.state === 'approved') return card(fact('Supervisor', `<b>${esc(s.by)}</b>`) + fact('ID', esc(s.no)) + fact('Grade', gradeText(s.scale, s.grade)) + (s.comment ? fact('Comment', esc(s.comment)) : '') + fact('Signed on', nice(day(new Date(s.at)))) + (s.ink ? fact('Signature', inkSvg(s.ink, `role="img" aria-label="Signature of ${esc(s.by)}"`)) : '') + fact('Check code', `<b class="code">${spaced(s.receipt)}</b>`), 'Verified sign-off', 'signed');
  if (s.state === 'waiting') return `<div class="note"><p><b>Waiting for ${esc(s.by)}.</b> They have this case in their list.</p><button data-takeback="${esc(c.id)}">Take it back</button></div>`;
  if (s.state === 'returned') return `<div class="note"><p><b>${esc(s.by)} returned this case.</b> ${esc(s.comment)}</p></div>`;
  return '';
}
function signButtons(c) {
  if (verified(c) || c.sub?.state === 'waiting' || !asks('sup')) return '';
  const say = (t, attr) => `<button class="amber wide" ${attr}="${esc(c.id)}">${t}</button>`;
  if (SRV && trains().length) return say(c.sub?.state === 'open' ? 'Show QR code' : c.sub ? 'Send again' : c.sign ? 'Get a verified sign-off' : 'Get this case signed', 'data-send');
  return c.sign ? '' : say('Get this case signed', 'data-sign');
}
const hubLink = () => (!SRV ? '' : card(places.length ? places.map((p) => link(esc(p.institution), esc(GRADES[p.grade]), 'data-go="hub"')).join('') : link('Join an institution', '', 'data-go="hub"'), 'Institution'));
const homeNote = () => { const n = inbox?.waiting.length || 0; return n ? `<div class="note"><p><b>${count(n)}</b> waiting for your sign-off.</p><button data-go="inbox">Open the list</button></div>` : ''; };

/* ---------- views ---------- */
const codeForm = (title) => `<form id="codeform" novalidate>${card(field('jcode', 'Your code', hub.code, 'maxlength="14" autocapitalize="characters" spellcheck="false" placeholder="10 letters and numbers"'), title)}<button class="main wide">Continue</button></form>`;
const iViews = {
  hub() {
    const back = me ? `<button class="link back" data-go="profile">${icon('back')}Profile</button>` : '';
    if (hub.info) {
      const i = hub.info;
      return `<button class="link back" data-do="hubback">${icon('back')}Back</button><h2>${esc(i.institution)}</h2>${card(fact('Name', esc(i.name)) + fact('Cadre', GRADES[i.grade]) + (i.coordinator ? fact('Role', 'Program coordinator') : ''))}
        <p class="mute">Not you? Go back and check the code with your coordinator.</p>
        ${session ? '<button class="main wide" data-do="redeem">Join this institution</button>'
          : ''}`;
    }
    return `${back}${places.map((p) => `<section class="place"><h2>${esc(p.institution)}</h2>${card(fact('Name', esc(p.name)) + fact('Cadre', GRADES[p.grade]) + (p.no ? fact('Supervisor ID', `<b class="code">${esc(p.no)}</b>`) : '') + (p.signs.length ? fact('Signs for', esc(p.rotations.filter((r) => p.signs.includes(r.id)).map((r) => r.name).join(', '))) : ''))}</section>`).join('') || '<h2>No institution yet</h2>'}
      ${signerPlaces().length ? (noInk() ? inkNote() : inkBox(signerPlaces()[0].ink)) : ''}
      ${canSign() || runs() ? `<div class="stack gapless">${canSign() ? `<button class="amber wide" data-go="inbox">Cases to sign off${inbox?.waiting.length ? ` (${inbox.waiting.length})` : ''}</button>` : ''}${runs() ? '<button class="main wide" data-go="people">People and progress</button>' : ''}</div>` : ''}
      ${me ? '' : '<button class="wide" data-go="start">Start my own logbook</button>'}
      <details class="card gap"><summary>Join another institution</summary><div class="in">${codeForm('')}</div></details>
      <p class="under gap">Signed in as ${esc(session.email)}</p><button class="link" data-do="signout">Sign out</button>`;
  },

  people() {
    const p = runs();
    if (!p) return '<h2>Only for coordinators</h2><button class="main wide" data-go="hub">Back</button>';
    if (!staff) return '<p class="mute">Loading…</p>';
    if (openPerson) return personView(p);
    const group = (title, list, sub) => (list.length ? `<div class="gh gap"><h2 class="cap">${title}</h2><span>${list.length}</span></div>${card(list.map((x) => `<button class="skill" data-person="${esc(x.id)}"><span class="line"><b>${esc(x.name)}</b><span>${x.joined ? sub(x) : 'Not joined'}</span></span><span class="mute">${GRADES[x.grade]}${x.no ? `. ${esc(x.no)}` : ''}${x.waiting ? `. ${x.waiting} waiting` : ''}</span></button>`).join(''))}` : '');
    return `<button class="link back" data-go="hub">${icon('back')}Institution</button><h2>${esc(p.institution)}</h2>
      ${group('Students and trainees', staff.filter((x) => !x.no && !x.coordinator), (x) => `${x.approved.length} signed`)}
      ${group('Supervisors', staff.filter((x) => x.no || x.coordinator), (x) => (x.no ? `Signed ${x.signed}` : 'Coordinator'))}
      <form id="addform" novalidate><h2>Add a person</h2>${card(field('pname', 'Name', '', 'maxlength="80"') + choice('grade', 'Cadre', Object.entries(GRADES), ''))}<button class="main wide">Add and get their code</button></form>
      <h2>Rotations</h2>${card(p.rotations.map((r) => `<div class="r"><span class="val plain">${esc(r.name)}</span></div>`).join(''))}<form id="rotform" novalidate>${card(field('rname', 'New rotation', '', 'maxlength="80"'))}<button class="wide">Add rotation</button></form>
      <h2>Logbook format</h2><p class="mute">What every trainee’s case asks for. ${p.format ? `Now: ${formatSays(p.format).toLowerCase()}.` : 'Now it is the standard of this app.'}</p><button class="wide" data-do="placeformat">Change the format</button>
      <h2>Grading scale</h2><p class="mute">Changing this affects new sign-offs only. Grades already given stay as they are.</p>${chips('scale', [['level', 'Below, meets, above'], ['ten', 'Out of 10']], p.scale)}`;
  },

  verify() {
    const r = receipt, op = r && r.case !== 'Clerkship';
    return `<p class="mute">Enter the check code printed beside a verified sign-off in a logbook PDF.</p><form id="verifyform" novalidate>${card(field('vcode', 'Check code', '', 'maxlength="14" autocapitalize="characters" spellcheck="false"'))}<button class="main wide">Check</button></form>
      ${r === null ? '' : !r ? '<div class="note gap"><p><b>No sign-off has this code.</b> Check the letters and try again.</p></div>' : `<div class="gap">${r.valid ? '' : '<div class="note"><p><b>This sign-off was replaced by a newer one.</b></p></div>'}${card(fact('Trainee', esc(r.trainee)) + fact('Case', esc(r.case)) + (op ? fact('Role', esc(ROLES[r.role - 1]?.[0] || '')) : '') + fact('Case date', nice(r.date)) + fact('Supervisor', `${esc(r.supervisor)}, ${esc(r.no)}`) + fact('Rotation', esc(r.rotation)) + fact('Institution', esc(r.institution)) + fact('Signed on', nice(day(new Date(r.at)))), r.valid ? 'This sign-off is genuine' : 'Older sign-off')}</div>`}`;
  },
};

function personView(p) {
  const x = staff.find((y) => y.id === openPerson), senior = ['resident', 'specialist', 'consultant'].includes(x.grade), self = x.id === p.person;
  const by = new Map(); x.approved.forEach((a) => { const k = a.kind === 'procedure' ? a.proc : 'Clerkship'; by.set(k, (by.get(k) || 0) + 1); });
  const marks = new Map(); x.approved.forEach((a) => { const k = gradeText(a.scale, a.grade); marks.set(k, (marks.get(k) || 0) + 1); });
  return `<button class="link back" data-do="personback">${icon('back')}People</button><h2>${esc(x.name)}</h2>${card(fact('Cadre', GRADES[x.grade]) + (x.no ? fact('Supervisor ID', `<b class="code">${esc(x.no)}</b>`) + fact('Signed off', count(x.signed)) + fact('To sign', count(x.waitingFor)) : '') + (x.joined ? fact('Joined', nice(day(new Date(x.joined)))) : ''))}
    ${x.code ? `<div class="note"><p>Give ${esc(x.name)} this code. It works once, for 30 days.</p><p class="big code">${spaced(x.code)}</p><button data-copycode="${esc(x.code)}">Copy code</button></div>` : ''}
    ${senior ? `<form id="supform"><h3 class="cap">Can sign off cases in</h3><div class="tick">${p.rotations.map((r) => `<label><input type="checkbox" name="rots" value="${esc(r.id)}" ${x.signs.includes(r.id) ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${esc(r.name)}</b></span></label>`).join('')}</div><button class="main wide">Save approval</button></form>` : ''}
    ${x.grade === 'consultant' ? '' : `<h3 class="cap">Verified cases</h3><p class="mute">${count(x.approved.length)} signed off, ${x.waiting} waiting, ${x.returned} returned. Cases that were never sent for sign-off are private and are not counted here.</p>
      ${by.size ? card([...by].sort((a, b) => b[1] - a[1]).map(([k, n]) => fact2(k, n)).join('')) + card([...marks].map(([k, n]) => fact2(k, n)).join(''), 'Grades') : ''}`}
    ${self ? '' : `<div class="stack">${x.code ? '' : `<button class="wide" data-newcode="${esc(x.id)}">${x.joined ? 'Lost access? Give a new code' : 'Get a new code'}</button>`}<button class="link wide danger" data-remove="${esc(x.id)}">Remove from institution</button></div>`}`;
}
const fact2 = (k, n) => `<div class="r wideval"><span class="val plain">${esc(k)}</span><b>${n}</b></div>`;

/* ---------- loading what a page needs ---------- */
let poll = null;
async function loadFor(v) {
  clearInterval(poll);
  if (!SRV || !session) return;
  const here = () => location.hash.slice(1);
  try {
    if (v === 'inbox' && !review) { if (!places.length) await loadPlaces(); await loadInbox(); evPrune(); if (here() === 'inbox' && !review) show(false); }
    else if (v === 'people') { await loadPlaces(); staff = await rpc('institution_page', { person: runs()?.person }); if (here() === 'people') show(false); }
    else if (v === 'hub') { await loadPlaces(); if (canSign()) await loadInbox(); if (here() === 'hub' && !hub.info && !document.activeElement?.matches('input')) show(false); }
    else if (v === 'send') { if (sendList().some((c) => c.sub?.state === 'open')) { poll = setInterval(watchSent, 4000); return; } const had = JSON.stringify(places); await loadPlaces(); if (had !== JSON.stringify(places) && here() === 'send' && sending) { if (!sending.at) guessSend(); show(false); } }
    else if (v === 'home' || v === 'cases') { const had = JSON.stringify(inbox?.waiting.length), a = await syncSubs(); if (canSign()) await loadInbox(); if ((a || had !== JSON.stringify(inbox?.waiting.length)) && (here() || 'home') === v && !document.activeElement?.matches('input')) show(false); }
  } catch (e) { if (!e.offline || v === 'inbox' || v === 'people') problem(e); }
}
async function loadInbox() {
  const all = await Promise.all(places.filter((p) => p.signs.length || p.no).map(async (p) => { const d = await rpc('inbox', { person: p.person }), tag = (l) => l.map((s) => ({ ...s, person: p.person })); return { waiting: tag(d.waiting), done: tag(d.done) }; }));
  inbox = { waiting: all.flatMap((x) => x.waiting), done: all.flatMap((x) => x.done) };
}
async function watchSent() {
  if (location.hash !== '#send' || document.hidden) return;
  try {
    if (!(await syncSubs())) return;
    const list = sendList(), c = list[0];
    if (c && !list.some((x) => x.sub?.state === 'open')) { clearInterval(poll); openCase = list.length === 1 ? c.id : null; go('cases'); toast(verified(c) ? 'Signed off' : c.sub?.by ? `${c.sub.by} has the ${list.length === 1 ? 'case' : `${list.length} cases`}` : 'The code is no longer valid'); }
  } catch (e) { /* the next try may work */ }
}
async function claim(raw) {
  const code = bare(String(raw).replace(/^.*scan-/i, ''));
  if (code.length !== 10) return toast('That is not a sign-off code.');
  if (!session) { toast('Sign in first, then scan again.'); return go('hub'); }
  try {
    const r = await rpc('claim_cases', { code }), wait = r.cases.filter((s) => s.state === 'waiting');
    await loadPlaces(); await loadInbox();
    evals = { ...freshEvals(), ids: new Set(wait.map((s) => s.id)) }; review = wait.length ? true : null; go('inbox');
    if (!wait.length) toast(r.cases[0].state === 'approved' ? 'You have already signed this off.' : 'You have already returned this.'); else if (wide()) toast(`${count(wait.length)} added and ticked`);
  } catch (e) { review = null; go('inbox'); problem(e); }
}

/* ---------- QR codes ---------- */
function qrSvg(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR code for this case" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
}
let camera = null;
async function openScanner(what) {
  const take = what === 'take'; // a case from a colleague (hand.js), not a sign-off
  if (!navigator.mediaDevices?.getUserMedia) return toast(`This browser cannot use the camera here.${take ? '' : ' Type the code instead.'}`);
  const dlg = $('scanner'), v = dlg.querySelector('video');
  try { camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', ...(take ? { width: { ideal: 1280 }, height: { ideal: 720 } } : {}) }, audio: false }); } catch (e) { return toast(take ? 'The camera is not available. Allow it in your settings.' : 'The camera is not available. Allow it in your phone settings, or type the code.'); }
  dlg.querySelector('p').textContent = take ? 'Point the camera at the code on your colleague’s screen.' : 'Point the camera at the trainee’s QR code.'; dlg.classList.toggle('taking', take);
  v.srcObject = camera; dlg.showModal();
  await v.play().catch(() => {});
  let native = null;
  try { if (window.BarcodeDetector && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) native = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { /* use the other reader */ }
  if (!native) { try { await loadScript('vendor/jsqr.min.js'); } catch (e) { closeScanner(); return toast(`The scanner could not load.${take ? '' : ' Type the code instead.'}`); } }
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let tries = 0; // a case is a dense code: a size of picture that fails is followed by another
  const look = async () => {
    if (!camera) return;
    let text = '';
    if (v.videoWidth) {
      try {
        if (native) text = (await native.detect(v))[0]?.rawValue || '';
        else { const k = Math.min(1, (take ? [900, 1120, 720][tries++ % 3] : 640) / v.videoWidth); cv.width = v.videoWidth * k; cv.height = v.videoHeight * k; cx.drawImage(v, 0, 0, cv.width, cv.height); const im = cx.getImageData(0, 0, cv.width, cv.height); text = jsQR(im.data, im.width, im.height, { inversionAttempts: 'dontInvert' })?.data || ''; }
      } catch (e) { /* try the next frame */ }
    }
    if (!camera) return;
    if (take && readTake(text)) { closeScanner(); navigator.vibrate?.(20); return takeCase(text); }
    if (!take && /#scan-[A-Z0-9]{10}$/.test(text)) { closeScanner(); return claim(text); }
    setTimeout(look, 180);
  };
  look();
}
function closeScanner() { camera?.getTracks().forEach((t) => t.stop()); camera = null; if ($('scanner').open) $('scanner').close(); }

/* ---------- forms and buttons ---------- */
const busy = async (form, fn) => { const b = [...form.querySelectorAll('button')]; b.forEach((x) => { x.disabled = true; }); try { await fn(); } catch (e) { problem(e); } b.forEach((x) => { x.disabled = false; }); };
const val = (f, id) => f.querySelector(`[name="${id}"]`).value.trim();
async function entered() {
  await loadPlaces(); hub = { code: '', info: null };
  if (noInk()) openInk('hub'); // whoever signs for others gives the signature right after joining
  else if (!me && places.some((p) => p.grade === 'student' || p.grade === 'intern')) go('start'); else { location.hash === '#hub' ? show() : go('hub'); }
}
const iForms = {
  async codeform(f) {
    const code = bare(val(f, 'jcode')); hub.code = code;
    if (code.length !== 10) return mark(f, { jcode: 'The code has 10 letters and numbers.' });
    const info = await ask('check_code', { code });
    if (!info) return mark(f, { jcode: 'That code is not valid. It may have been used already.' });
    hub.info = info; show();
  },
  async joinform(f) {
    const email = val(f, 'email').toLowerCase(), password = f.querySelector('[name=password]').value, e = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter your email address.';
    if (password.length < 8) e.password = 'Use at least 8 characters.';
    if (!mark(f, e)) return;
    await send('/functions/v1/join', { code: hub.code, email, password });
    await keepSession(await send('/auth/v1/token?grant_type=password', { email, password }));
    await entered(); toast('You have joined');
  },
  async signinform(f) {
    const email = val(f, 'email').toLowerCase(), password = f.querySelector('[name=password]').value;
    if (!mark(f, { ...(email ? {} : { email: 'Enter your email address.' }), ...(password ? {} : { password: 'Enter your password.' }) })) return;
    let d; try { d = await send('/auth/v1/token?grant_type=password', { email, password }); } catch (e) { if (e.status === 400) return mark(f, { password: 'The email or password is wrong.' }); throw e; }
    await keepSession(d); await entered();
  },
  async claimform(f) { await claim(val(f, 'ccode')); },
  async addform(f) {
    const name = val(f, 'pname'), grade = f.querySelector('[name=grade]:checked')?.value;
    if (!mark(f, { ...(name.length < 2 ? { pname: 'Enter their name.' } : {}), ...(grade ? {} : { grade: 'Choose a cadre.' }) })) return;
    const n = await rpc('add_person', { person: runs().person, name, grade });
    await reloadStaff(n.id);
  },
  async supform(f) {
    await rpc('set_supervisor', { person: runs().person, who: openPerson, rotations: [...f.querySelectorAll('[name=rots]:checked')].map((x) => x.value) });
    await loadPlaces(); await reloadStaff(openPerson); toast('Approval saved');
  },
  async rotform(f) {
    const name = val(f, 'rname'); if (name.length < 2) return mark(f, { rname: 'Enter the rotation.' });
    await rpc('add_rotation', { person: runs().person, name }); await loadPlaces(); show(false); toast('Rotation added');
  },
  async verifyform(f) {
    const code = bare(val(f, 'vcode')); if (code.length !== 10) return mark(f, { vcode: 'The code has 10 letters and numbers.' });
    receipt = (await ask('verify_receipt', { code })) || false; show(false);
  },
};
async function reloadStaff(id) { staff = await rpc('institution_page', { person: runs().person }); openPerson = id; show(); }
const iActions = {
  hubback() { hub.info = null; show(); },
  async redeem(b) { b.disabled = true; try { await rpc('redeem', { code: hub.code }); await entered(); toast('You have joined'); } catch (e) { b.disabled = false; problem(e); } },
  async signout() { await forget(); show(); toast('Signed out. Your cases are still on this device.'); },
  scan: openScanner, closescan: closeScanner,
  personback() { openPerson = null; show(); },
  placeformat() { editing = runs(); go('format'); },
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.send) openSend([d.send]);
  else if (d.person) { openPerson = d.person; show(); }
  else if (d.copycode) { try { await navigator.clipboard.writeText(d.copycode); toast('Code copied'); } catch (x) { toast('Copying is blocked. Write the code down instead.'); } }
  else if (d.newcode || d.remove) {
    const who = d.newcode || d.remove, x = staff.find((y) => y.id === who);
    if (!b.dataset.sure && (d.remove || x.joined)) { b.dataset.sure = 1; b.textContent = d.remove ? `Tap again to remove ${x.name}` : 'Tap again. This signs out their old account'; return; }
    try { await rpc(d.remove ? 'remove_person' : 'new_join_code', { person: runs().person, who }); await reloadStaff(d.remove ? null : who); if (d.remove) toast('Removed. Sign-offs they gave stay valid.'); } catch (y) { problem(y); }
  }
});
document.addEventListener('change', async (e) => {
  if (e.target.name !== 'scale' || !runs()) return;
  try { await rpc('set_scale', { person: runs().person, scale: e.target.value }); await loadPlaces(); toast('Grading scale changed'); } catch (x) { problem(x); show(false); }
});
