// Thirty days later: how the patient did. From the thirtieth day after a major operation STITCH asks once, one patient at a time.
// The answer stays on the case and is for its owner alone: it is not printed, not sent and not part of what a supervisor signs.
// Kept as after: { at: the day it was answered, how, what: [] }. The switch is with the other notices, under "What to show".
const DAYS30 = 30, ASK_FOR = 45, AT_ONCE = 10; // asked from day 30, and for the 45 days after that, at most ten in one go
const HOWS = { well: 'Well', problem: 'Had a problem', died: 'Died', lost: 'I do not know' };
const WHATS = ['Infection', 'Bleeding', 'Back to theatre', 'Back in hospital', 'Something else'];
function cleanAfter(a) {
  if (!a || !Object.hasOwn(HOWS, a.how) || !/^\d{4}-\d\d-\d\d$/.test(a.at)) return null;
  const what = a.how === 'problem' && Array.isArray(a.what) ? WHATS.filter((w) => a.what.includes(w)) : []; return { at: a.at, how: a.how, ...(what.length && { what }) };
}
const askable = (c) => c.kind === 'procedure' && c.size === 'Major' && c.role >= 2 && between(c.date, day()) >= DAYS30;
const afterDue = () => (alerts?.off.includes('after') ? [] : orderly(cases).filter((c) => askable(c) && !c.after && between(c.date, day()) <= DAYS30 + ASK_FOR));
const afterText = (c) => (c.after.what?.length ? c.after.what.join(', ') : HOWS[c.after.how]);

/* ---------- the page ---------- */
let asked30 = null; // { passed: [ids put off until next time], n: how many there were, one: a single case, opened from its own page, problem: waiting for what went wrong }
const startAsking = (one = '') => { asked30 = { passed: [], n: one ? 1 : Math.min(AT_ONCE, afterDue().length), done: 0, one, problem: false }; if (location.hash === '#after') show(); else go('after'); };
const askNow = () => (asked30.one ? cases.find((c) => c.id === asked30.one) : afterDue().find((c) => !asked30.passed.includes(c.id)));
// The operation, thirty days of thread, and a hole that is still open.
function thirty(c) {
  const W = 340, X = (i) => 10 + i * (W - 20) / DAYS30, on = addDays(c.date, DAYS30);
  return `<svg class="thirty" viewBox="0 0 ${W} 46" role="img" aria-label="Operation on ${nice(c.date)}, 30 days later ${nice(on)}"><path class="run" d="${[...Array(DAYS30 / 2)].map((_, i) => `M${X(i * 2 + .2).toFixed(1)} 14H${X(i * 2 + 1.25).toFixed(1)}`).join('')}"/>${cross(10, 14, c.role >= 3 ? 'op' : 'cl', 6)}<circle class="last" cx="${W - 10}" cy="14" r="6"/><g class="ends">${cross(W - 10, 14, 'op', 6)}</g><text x="3" y="42">${nice(c.date).slice(0, -5)}</text><text class="end" x="${W - 3}" y="42">${nice(on).slice(0, -5)}</text></svg>`;
}
function afterView() {
  if (!asked30) asked30 = { passed: [], n: Math.min(AT_ONCE, afterDue().length), done: 0, one: '', problem: false };
  const c = asked30.one || asked30.done + asked30.passed.length < asked30.n ? askNow() : null; if (!c) return afterDone();
  const at = asked30.done + asked30.passed.length + 1, now = asked30.one && c.after ? c.after : null;
  return `<section class="cloth vis ask30"><p class="sum">How was this patient after 30 days?</p>${asked30.n > 1 ? `<p class="pace">${at} of ${asked30.n}</p>` : ''}${thirty(c)}</section>
    <div class="askcard"><h2 class="what">${esc(c.proc)}</h2><p class="mute">${esc([c.dx, whoText(c)].filter(Boolean).join('. '))}. ${ROLES[c.role - 1][0]}${c.sup ? `, ${esc(c.sup)}` : ''}.</p>
    <div class="hows">${Object.entries(HOWS).map(([k, t]) => `<button class="opt" data-how="${k}" aria-pressed="${asked30.problem ? k === 'problem' : now?.how === k}">${t}${icon('tick')}</button>${k === 'problem' && (asked30.problem || now?.how === k) ? `<div class="whats"><div role="group" aria-label="What was the problem?">${WHATS.map((w) => `<label><input type="checkbox" name="what" value="${w}" ${now?.what?.includes(w) ? 'checked' : ''}><span>${w}</span></label>`).join('')}</div><button class="main wide" data-how="problemdone">Save</button></div>` : ''}`).join('')}</div>
    ${asked30.one ? (now ? '<button class="link wide" data-how="none">Remove the answer</button>' : '') : '<button class="link wide" data-how="pass">Ask me next time</button>'}
    <p class="under only">Only you see this. It is not printed, and a signature on the case stays.</p></div>`;
}
// What the answers add up to, once there are some.
function afterTally() {
  const l = cases.filter((c) => c.after), of = (k) => l.filter((c) => c.after.how === k), known = l.length - of('lost').length, whats = WHATS.map((w) => [w, l.filter((c) => c.after.what?.includes(w)).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  const row = (t, n, sub = '') => `<div class="goal"><span class="line"><b>${t}</b><span>${n}</span></span>${sew(n ? Math.max(1, Math.round(n / l.length * 15)) : 0, 15)}${sub ? `<span class="mute">${sub}</span>` : ''}</div>`;
  return { n: l.length, known, well: of('well').length, rows: l.length ? row(HOWS.well, of('well').length) + row(HOWS.problem, of('problem').length, whats.map(([w, n]) => `${w} ${n}`).join(', ')) + row(HOWS.died, of('died').length) + (of('lost').length ? row('Not known', of('lost').length) : '') : '' };
}
function afterDone() {
  const t = afterTally(), left = afterDue().length;
  return `<section class="cloth vis ask30"><p class="sum">${t.known ? `<b>${t.well}</b> of ${pl(t.known, 'patient')} ${t.well === 1 ? 'was' : 'were'} well after 30 days` : 'Nobody to ask about yet'}</p><p class="pace">${left ? `${left === 1 ? 'One is' : `${left} are`} left to ask about.` : t.n ? 'That is everyone for now.' : 'A month after a major operation you are asked here how the patient did.'}</p></section>${t.rows}
    ${left > asked30.passed.length ? '<button class="main wide" data-after="">Go on</button><button class="wide" data-go="home">Back to Home</button>' : '<button class="main wide" data-go="home">Back to Home</button>'}<button class="link wide" data-how="off">Stop asked30 me</button>`;
}
// In Progress, under Patients.
const afterSection = () => { const t = afterTally(); return t.n ? `<div class="head"><h2>After 30 days</h2></div><p class="mute">${t.well} of ${pl(t.known, 'patient')} ${t.well === 1 ? 'was' : 'were'} well. Only you see this.</p>${t.rows}` : ''; };
// On Home: one line, when somebody is a month past an operation.
const afterNote = () => { const n = Math.min(AT_ONCE, afterDue().length); return n ? `<button class="draft" data-after=""><span><b>How ${n === 1 ? 'did one patient' : `did ${n} patients`} do?</b><span>A month has passed since ${n === 1 ? 'the operation' : 'their operations'}</span></span><i>Answer</i></button>` : ''; };
const afterRow = (c) => (c.after ? `<button class="r" data-after="${esc(c.id)}"><span class="lab">After 30 days</span><span class="val">${esc(afterText(c))}</span>${icon('next')}</button>` : askable(c) ? `<button class="r" data-after="${esc(c.id)}"><span class="lab">After 30 days</span><span class="val">Say how it went</span>${icon('next')}</button>` : '');

async function setAfter(c, after) { const { after: gone, ...rest } = c, next = after ? { ...rest, after } : rest; await Store.put(next); cases = cases.map((x) => (x.id === c.id ? next : x)); return next; }
async function answer(how) {
  const c = askNow(); if (!c) return; const was = c.after || null;
  if (how === 'pass') { asked30.passed.push(c.id); return nextAsked(); }
  if (how === 'problem' && !asked30.problem) { asked30.problem = true; show(false); document.querySelector('.whats input').focus({ preventScroll: true }); document.querySelector('.whats').scrollIntoView({ block: 'nearest' }); return; }
  const what = [...document.querySelectorAll('[name=what]:checked')].map((x) => x.value), k = how === 'problemdone' ? 'problem' : how, at = asked30;
  try { await setAfter(c, how === 'none' ? null : cleanAfter({ at: day(), how: k, what })); } catch (x) { return failed(x); }
  asked30.problem = false; asked30.done++;
  toast(how === 'none' ? 'Answer removed' : `${c.proc}: ${afterText(cases.find((x) => x.id === c.id)).toLowerCase()}`, 'Undo', async () => { const now = cases.find((x) => x.id === c.id); if (!now) return; try { await setAfter(now, was); at.done--; asked30 = at; if (location.hash === '#after') show(); else show(false); } catch (x) { failed(x); } });
  if (asked30.one) { openCase = c.id; return go('cases'); }
  nextAsked(true);
}
// The open hole is closed, and the next patient takes the place of this one.
async function nextAsked(sewn) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!calm && document.querySelector('.thirty')) { if (sewn) { document.querySelector('.thirty').classList.add('shut'); await new Promise((r) => setTimeout(r, 260)); } const a = document.querySelector('.askcard')?.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(-28px)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' }); await a?.finished; }
  show(); if (!calm) document.querySelector('.askcard')?.animate([{ opacity: 0, transform: 'translateX(36px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-after],[data-how]'); if (!b) return;
  if ('after' in b.dataset) return startAsking(b.dataset.after);
  if (b.dataset.how === 'off') { keepAlerts({ off: [...alerts.off, 'after'] }); go('home'); return toast('You will not be asked again. Turn it back on under Notifications.', 'Undo', () => { keepAlerts({ off: alerts.off.filter((x) => x !== 'after') }); show(false); }); }
  answer(b.dataset.how);
});
