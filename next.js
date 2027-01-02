// Next time: when a supervisor signs, they can say how far the trainee goes the next time the same operation comes up, on the same five steps as "Your part".
// It is kept with the signature (sign.next, 2 to 5) and is over once the operation has been logged at that step, or a later signature says something else.
const NEXT_MOST = 3; // at most this many operations are asked about at one signing, or the page gets long
const nextOps = () => byOp(toCheck().filter((c) => c.kind === 'procedure')).map(([k, l]) => ({ k, c: orderly(l).pop() })).filter((x) => x.c.role < 5).sort((a, b) => b.c.date.localeCompare(a.c.date)).slice(0, NEXT_MOST);
function nextFields() {
  const l = nextOps(); if (!l.length) return ''; const now = signing.next || {}, first = (me.name || '').replace(/^((dr|prof|professor|mr|mrs|ms|miss)\b\.?\s*)+/i, '').split(' ')[0];
  return `<fieldset class="nextsteps" aria-describedby="nexttip"><legend class="cap">Next time</legend><p class="mute small" id="nexttip">If you like, say how far ${first ? esc(first) : 'your trainee'} goes the next time.</p>${l.map(({ k, c }, i) => scale(`next${i}`, esc(c.proc), ROLES.map((x, j) => [j + 1, SHORT[x[0]] || x[0]]).slice(1), now[k] || '').replace('class="scale"', `class="scale" data-next="${esc(k)}"`)).join('')}</fieldset>`;
}
// The newest thing a supervisor asked for, for each operation, while it is still to come.
function nextSteps() {
  const out = new Map(); orderly(cases).forEach((c) => { if (c.kind !== 'procedure') return; const k = skillKey(c), was = out.get(k); if (c.sign?.next && (!was || c.sign.at >= was.at)) out.set(k, { k, n: c.sign.next, by: c.sign.name, at: c.sign.at, c }); });
  return [...out.values()].filter((x) => !cases.some((c) => skillKey(c) === x.k && c.id !== x.c.id && c.made > x.at && c.role >= x.n)).sort((a, b) => b.at - a.at);
}
const nextFor = (proc) => nextSteps().find((x) => x.c.proc === proc);
const DOIT = { 2: 'assist', 3: 'do it, with them beside you', 4: 'do it, with them nearby', 5: 'do it on your own' };
const nextNote = () => { const l = nextSteps().slice(0, 3); return l.length ? `<div class="head"><h2>Next time</h2></div><div class="thread nexts3">${l.map((x) => `<button class="nextrow" data-open="${esc(x.c.id)}"><svg viewBox="0 0 76 16" width="76" height="16" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => (i <= x.c.role ? cross(8 + (i - 1) * 15, 8, 'op', 4.2) : `<circle class="${i <= x.n ? 'aim' : ''}" cx="${8 + (i - 1) * 15}" cy="8" r="${i <= x.n ? 4 : 1.8}"/>`)).join('')}</svg><span><b>${esc(x.c.proc)}</b><span class="mute">${esc(x.by)}: ${DOIT[x.n]}</span></span></button>`).join('')}</div>` : ''; };
const nextTip = (f) => { const x = f.proc && !f.id && nextFor(f.proc); return x ? `<p class="tip nexttip">${esc(x.by)}, ${nice(day(new Date(x.at))).slice(0, -5)}: next time, ${DOIT[x.n]}.</p>` : ''; };
document.addEventListener('input', (e) => { const k = e.target.closest?.('[data-next]')?.dataset.next; if (k && signing) signing.next = { ...signing.next, [k]: +e.target.value }; });
// A second tap on the chosen step takes it away again.
document.addEventListener('click', (e) => {
  const t = e.target.closest?.('[data-next] input');
  if (t && signing) { const k = t.closest('[data-next]').dataset.next; if (t.dataset.was) { t.checked = false; signing.next = { ...signing.next, [k]: 0 }; } document.getElementsByName(t.name).forEach((x) => { delete x.dataset.was; }); if (t.checked) t.dataset.was = 1; }
});
const cleanNext = (n) => (Number.isInteger(+n) && +n >= 2 && +n <= 5 ? +n : 0);
const nextSaid = (s) => (s.next ? `<p class="saidnext">Next time: ${DOIT[s.next]}</p>` : '');
