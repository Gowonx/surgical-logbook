// Supervisor sign-off. The supervisor checks the cases on this phone and signs with a finger.
// A signature is kept inside each case it covers, as pen strokes: { id, name, post, at, ink }.
// It records what was drawn here. It cannot prove who drew it.
const PAD = [600, 220], INK_MAX = 40000;
let signing = null; // { step, ids, single, name, post, ink }

// What the supervisor sees and signs for. Changing any of it later removes the signature. Notes are private and are not part of it.
const COVERED = ['kind', 'date', 'proc', 'group', 'list', 'size', 'role', 'dx', 'ind', 'urgency', 'age', 'sex', 'setting', 'hospital', 'rotation', 'sup', 'approach', 'parts', 'mins', 'loss', 'comp'];
const sameCase = (a, b) => COVERED.every((k) => String(a[k] ?? '') === String(b[k] ?? '')) && sameOwn(a, b);

const goodInk = (v) => typeof v === 'string' && v.length <= INK_MAX && /^(?:M\d{1,3} \d{1,3}(?:L\d{1,3} \d{1,3})+)+$/.test(v);
function cleanSign(s) {
  const t = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  if (!s || !goodInk(s.ink) || !t(s.name, 80) || !(+s.at > 0 && +s.at < 8e15)) return null;
  return { id: /^[\w-]{1,64}$/.test(s.id) ? s.id : uid(), name: t(s.name, 80), post: t(s.post, 60), at: +s.at, ink: s.ink };
}
const signedOn = (s) => nice(day(new Date(s.at)));
const inkSvg = (ink, extra = 'aria-hidden="true"') => `<svg class="ink" viewBox="0 0 ${PAD.join(' ')}" ${extra}><path d="${esc(ink)}"/></svg>`;
const unsigned = () => (asks('sup') ? sorted().filter((c) => !c.sign && !verified(c) && !pending(c)) : []); // nothing is waiting in a logbook without signatures
const count = (n) => `${n} ${n === 1 ? 'case' : 'cases'}`;

// At the top of Cases: how many still need a signature, and whose they are. It shrinks to a bar as the list scrolls up.
function bySupervisor(list) {
  const groups = new Map();
  list.forEach((c) => { const k = c.sup.trim().toLowerCase(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); });
  return [...groups].sort((a, b) => !a[0] - !b[0] || b[1].length - a[1].length);
}
// What waits for one supervisor: a stitch for each case, closer together when someone has many, so that the lines can be compared.
function waitLine(g, rows) {
  const most = Math.max(...rows.map(([, l]) => l.length)), each = Math.ceil(most / 24), n = Math.ceil(g.length / each), S = +Math.min(17, (innerWidth >= 760 && innerWidth < 1400 ? 116 : 160) / Math.ceil(most / each)).toFixed(2), w = +(n * S).toFixed(1);
  return `<svg class="wait"${stands('wait', shared(g, each, n))} viewBox="0 0 ${w} 16" width="${w}" height="16" style="--sw:${Math.min(2.4, S * .22).toFixed(2)}" aria-hidden="true">${[...Array(n)].map((_, j) => cross(+(S * (j + .5)).toFixed(1), 8, g[j * each].kind === 'procedure' ? 'op' : 'cl', +Math.min(5, S * .33).toFixed(2))).join('')}</svg>`;
}
function toSign() {
  const list = unsigned(), n = list.length;
  if (!n) return tiedOff() ? `<section class="cloth" id="tied">${knotSvg()}${tiedWords()}</section>` : '';
  const rows = bySupervisor(list), row = ([k, g], i) => `<button class="sup" data-signer="${i}" aria-label="${k ? esc(g[0].sup) : 'No supervisor named'}, ${count(g.length)}"><span>${k ? esc(g[0].sup) : 'No supervisor named'}</span>${waitLine(g, rows)}<b>${g.length}</b></button>`;
  return `<section class="cloth" id="tosign"><p class="num"><b>${n}</b><span>${n === 1 ? 'case' : 'cases'} not<br>signed yet</span></p>${rows.slice(0, 3).map(row).join('')}${rows.length > 3 ? `<button class="sup" data-do="sign"><span>${rows.length - 3} more</span>${icon('next')}</button>` : ''}<button class="amber wide" data-do="sign">Get signatures</button></section>
    <div id="bar" inert><button data-do="totop">${count(n)} not signed</button><button data-do="sign">Get signatures</button></div>`;
}
// Opens the signing page with one supervisor's cases ticked.
function signBy(i) { const g = bySupervisor(unsigned())[i][1]; startSign(); signing = { step: 1, ids: new Set(g.map((c) => c.id)) }; if (location.hash === '#sign') show(); }
function drawBar() {
  const top = $('tosign'), bar = $('bar');
  if (!top) return;
  const p = Math.min(1, Math.max(0, 1 - (top.getBoundingClientRect().bottom - bar.offsetHeight) / 70));
  bar.style.opacity = p; bar.style.visibility = p ? 'visible' : 'hidden'; bar.inert = p < 1;
}

function startSign(ids) { signing = { step: ids ? 2 : 1, ids: new Set(ids || []), single: !!ids, name: '', post: '', ink: '' }; if (ids) guessSigner(); go('sign'); }
// When every chosen case names the same supervisor, their name and position are filled in.
function guessSigner() {
  const names = [...new Set(cases.filter((c) => signing.ids.has(c.id)).map((c) => c.sup.trim().toLowerCase()))];
  const name = names.length === 1 ? cases.find((c) => signing.ids.has(c.id)).sup.trim() : '';
  const before = cases.filter((c) => c.sign && c.sign.name.toLowerCase() === name.toLowerCase()).sort((a, b) => b.sign.at - a.sign.at)[0];
  Object.assign(signing, { name: name || signing.by?.[0] || '', post: before ? before.sign.post : (!name && signing.by?.[1]) || '', ink: '' });
}

function signView() {
  if (signing.turned && signing.step === 2) return facingView();
  return signing.step === 1 ? chooseView() : padView();
}
function chooseView() {
  const list = unsigned();
  if (!list.length) return `<button class="link back" data-go="cases">${icon('back')}Cases</button><h2>Every case is signed</h2><p class="mute">Cases you log from now on will be listed here until a supervisor signs them.</p>`;
  const order = bySupervisor(list);
  return `<button class="link back" data-go="cases">${icon('back')}Cases</button><p class="mute">${SRV && trains().length ? 'Tick the cases that one supervisor will sign.' : 'Tick the cases your supervisor will sign, then hand them the phone.'}</p>
    ${order.map(([k, g], i) => `<fieldset class="tick"><legend class="sr">${k ? esc(g[0].sup) : 'No supervisor named'}</legend><div class="gh"><h2 class="cap">${k ? esc(g[0].sup) : 'No supervisor named'}</h2><button class="link" data-tickall="${i}" aria-label="Tick all for ${k ? esc(g[0].sup) : 'no supervisor named'}">Tick all</button></div>
      ${g.map((c) => `<label><input type="checkbox" data-tick="${esc(c.id)}" data-g="${i}" ${signing.ids.has(c.id) ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${esc(c.kind === 'procedure' ? c.proc : c.dx)}</b><span class="mute">${nice(c.date)} · ${c.kind === 'procedure' ? ROLES[c.role - 1][0] : 'Clerkship'}</span></span></label>`).join('')}</fieldset>`).join('')}
    <div class="dock"><button class="main wide" data-do="signnext"></button></div>`;
}
function tickCount() {
  const b = document.querySelector('[data-do=signnext]');
  if (!b) return;
  const n = signing.ids.size;
  b.disabled = !n; b.textContent = n ? `Continue with ${count(n)}` : 'Tick at least one case';
  if ($('tkn')) $('tkn').textContent = n ? `${count(n)} ticked` : 'Nothing ticked yet';
  document.querySelectorAll('[data-tickall]').forEach((x) => { x.textContent = [...document.querySelectorAll(`[data-g="${x.dataset.tickall}"]`)].every((t) => t.checked) ? 'Untick all' : 'Tick all'; });
}
const caseTitle = (c) => (c.kind === 'procedure' ? c.proc : c.dx);
// Everything a supervisor signs for in one case.
function checkRows(c) {
  const op = c.kind === 'procedure', rows = [['Diagnosis', c.dx], op && asks('ind') && ['Indication', c.ind], op && ['Role', `${c.role}. ${ROLES[c.role - 1][0]}`], ['Type', typeText(c)], ...detailRows(c), ['Patient', whoText(c)], ['Place', placeText(c)], ['Supervisor', c.sup]];
  return rows.filter((r) => r && r[1]).map(([t, v]) => `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`).join('');
}
const leaveOut = (c) => `<button type="button" class="link" data-leave="${esc(c.id)}" aria-label="Leave out ${esc(caseTitle(c))}">Leave out</button>`;
const toCheck = () => sorted().filter((c) => signing.ids.has(c.id));
function padView() {
  const list = toCheck(), n = list.length;
  return `<button class="link back" data-do="signback">${icon('back')}Back</button>
    <h2>${n === 1 ? 'Check this case' : `Check these ${n} cases`}</h2><p class="mute">For the supervisor. If something is wrong, go back${n > 1 ? ' or leave that case out' : ''} and ask for it to be corrected first.</p>
    ${list.map((c) => `<section class="check"><div class="gh"><h3 class="cap">${esc(c.kind === 'procedure' ? c.proc : 'Clerkship')}</h3><span>${nice(c.date)}</span></div><dl>${checkRows(c)}</dl>${n > 1 ? leaveOut(c) : ''}</section>`).join('')}
    <form id="signform" novalidate>${card(field('sname', 'Name', signing.name, 'maxlength="80" placeholder="Supervisor’s name"') + field('spost', 'Position', signing.post, 'maxlength="60" list="posts" placeholder="Such as Consultant"') + faceKey(), 'Supervisor')}
    <datalist id="posts"><option value="Consultant"><option value="Specialist"><option value="Registrar"><option value="Senior resident"></datalist>
    <div data-f="ink"><div class="gh"><h3 class="cap">Signature</h3><button type="button" class="link" data-do="inkclear">Clear</button></div>
    <div id="pad">${inkSvg(signing.ink, 'role="img" aria-label="Sign here with a finger"')}</div></div>
    <p class="mute vow">I have checked ${n === 1 ? 'this case and it is' : `these ${n} cases and they are`} recorded correctly.</p>
    <button class="amber wide">Sign ${count(n)}</button></form>`;
}

// The same person, however the title or the first name is written: "Dr A. Kilima" and "Kilima".
const samePerson = (a, b) => { const [x, y] = [a, b].map((s) => noTitle(s).split(' ')); return x.join(' ') === y.join(' ') || x[x.length - 1] === y[y.length - 1]; };
// When some of the cases name another supervisor, that is said once before the signature is saved.
function askOthers(list, others) {
  const n = list.length, k = others.length, who = esc(signing.name), named = bySupervisor(others), rest = named.slice(3).reduce((a, [, g]) => a + g.length, 0);
  $('others').innerHTML = `<h2 id="othersTitle">${n === 1 ? 'This case names' : k === n ? `All ${n} cases name` : k === 1 ? 'One of these cases names' : `${k} of these ${n} cases name`} another supervisor</h2><p>${n === 1 ? esc(others[0].sup) : named.slice(0, 3).map(([, g]) => `${esc(g[0].sup)} on ${g.length}`).join(', ')}${rest ? ` and others on ${rest}` : ''}.</p>${k < n ? `<button class="wide" data-do="signthese">Sign only the other ${n - k === 1 ? 'one' : n - k}</button>` : ''}<button class="wide" data-do="signall">${who} signs ${n === 1 ? 'it' : `all ${n}`}</button><button class="wide main" data-do="signwait" autofocus>Go back</button>`;
  $('others').classList.toggle('turned', !!signing.turned); $('others').showModal();
}
async function saveSign(sure) {
  const v = (id) => $(id).value.trim(), e = {};
  signing.name = v('sname'); signing.post = v('spost');
  if (!signing.name) e.sname = 'Enter the supervisor’s name.';
  else if (signing.name.toLowerCase() === me.name.trim().toLowerCase()) e.sname = 'This is the name of the logbook’s owner. A supervisor has to sign.';
  if (!signing.post) e.spost = 'Enter their position.';
  if (inkLength(signing.ink) < 60) e.ink = 'Sign in the box above.';
  if (!mark($('signform'), e)) return;
  const list = toCheck(), others = list.filter((c) => c.sup.trim() && !samePerson(c.sup, signing.name));
  if (others.length && !sure) return askOthers(list, others);
  if (sure === 'these') others.forEach((c) => signing.ids.delete(c.id));
  const sign = cleanSign({ id: uid(), name: signing.name, post: signing.post, at: Date.now(), ink: signing.ink });
  const done = cases.filter((c) => signing.ids.has(c.id) && !c.sign).map((c) => ({ ...c, sign }));
  if (!done.length) return;
  try { await Store.put(done); } catch (x) { return failed(x); }
  const now = new Map(done.map((c) => [c.id, c]));
  cases = cases.map((c) => now.get(c.id) || c);
  openCase = signing.single && !signing.back ? done[0].id : null;
  soon(signing.turned ? thankThem(sign, done.length) : carryInk('main .signed .ink')); soon(() => { renumber(document.querySelector('main .num b'), unsigned().length + done.length); sewTicks(done.map((c) => c.id)); });
  tied = !unsigned().length; const covered = signing.turned ? 1700 : 260; if (tied) soon(() => pullTight(covered));
  go(signing.back || 'cases');
  toast(`${count(done.length)} signed by ${sign.name}`, 'Undo', async () => {
    const back = cases.filter((c) => c.sign?.id === sign.id).map(({ sign: gone, ...c }) => c), was = new Map(back.map((c) => [c.id, c]));
    try { await Store.put(back); cases = cases.map((c) => was.get(c.id) || c); show(false); } catch (x) { failed(x); }
  }, 20000);
}
async function removeSign(id) {
  const c = cases.find((x) => x.id === id), { sign, ...rest } = c;
  const put = async (x) => { try { await Store.put(x); cases = cases.map((o) => (o.id === id ? x : o)); show(false); } catch (e) { failed(e); return false; } return true; };
  if (await put(rest)) toast('Signature removed', 'Undo', () => { const at = cases.find((x) => x.id === id); if (at && sameCase(at, c)) put({ ...at, sign }); });
}

/* ---------- the pad ---------- */
const strokes = (ink) => ink.split('M').slice(1).map((s) => s.split('L').map((p) => p.split(' ').map(Number)));
const inkLength = (ink) => strokes(ink).reduce((a, s) => a + s.reduce((b, p, i) => b + (i ? Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0), 0);
let pen = null;
const padPoint = (e) => { const r = $('pad').getBoundingClientRect(); return [(e.clientX - r.left) / r.width * PAD[0], (e.clientY - r.top) / r.height * PAD[1]].map((n, i) => Math.round(Math.min(PAD[i], Math.max(0, signing?.turned ? PAD[i] - n : n)))); };
const drawInk = () => $('pad').querySelector('path').setAttribute('d', signing.ink);
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#pad') || pen || !e.isPrimary || signing.ink.length > INK_MAX - 40) return;
  e.preventDefault();
  if (document.activeElement?.tagName === 'INPUT') document.activeElement.blur();
  const p = padPoint(e); pen = { id: e.pointerId, p };
  try { $('pad').setPointerCapture(e.pointerId); } catch (x) { /* still draws inside the box */ }
  signing.ink += `M${p[0]} ${p[1]}L${p[0]} ${p[1]}`; drawInk();
});
document.addEventListener('pointermove', (e) => {
  if (!pen || e.pointerId !== pen.id || !$('pad')) return;
  const p = padPoint(e);
  if (Math.hypot(p[0] - pen.p[0], p[1] - pen.p[1]) < 3 || signing.ink.length > INK_MAX - 20) return;
  pen.p = p; signing.ink += `L${p[0]} ${p[1]}`; drawInk();
});
['pointerup', 'pointercancel'].forEach((k) => document.addEventListener(k, (e) => { 
  if (!pen || e.pointerId !== pen.id) return;
  pen = null;
  // Cleared only now, so the box does not move under the finger.
  ($('signform') || $('mtform') || $('inkform'))?.querySelector('[data-f=ink] .err')?.remove();
}));
