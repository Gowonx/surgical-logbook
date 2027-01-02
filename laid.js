// Operations laid out before they are done, as a scrub nurse lays out the instruments the evening before.
// A procedure with a date that is still to come needs only its name. It waits on Home, is not a case yet and counts nowhere.
// When it is done it is opened, finished like any other case, and saved. An operation that was cancelled is taken off.
let laid = []; // each one is like a case, with an id of its own; a form that was opened from it remembers it as form.laid
const LAID_AHEAD = 60, LAID_MOST = 60;
const planned = (f) => !!f && f.id === '' && f.kind === 'procedure' && /^\d{4}-\d\d-\d\d$/.test(f.date) && f.date > day();
const laidTidy = (x) => { const c = clean({ ...x, kind: 'procedure', example: false, sign: null, sub: null }); return { ...c, role: +x.role >= 1 && +x.role <= 5 ? +x.role : '' }; };
const cleanLaid = (l) => (Array.isArray(l) ? l : []).slice(-LAID_MOST).flatMap((x) => { try { const c = laidTidy(x); return c.proc ? c : []; } catch (e) { return []; } });
const keepLaid = () => Store.set('laid', laid);
const weekday = (d) => DAYS[new Date(`${d}T12:00`).getDay()];
const laidFor = (d) => { const n = between(day(), d); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 && n < 7 ? weekday(d) : nice(d).replace(/ \d{4}$/, d.slice(0, 4) === day().slice(0, 4) ? '' : ' $&').replace(/\s+/g, ' ').trim(); };
const saveWord = (f) => (f.id ? 'Save changes' : planned(f) ? `Lay out for ${laidFor(f.date)}` : 'Save case');
// What must be right before it can wait: its name, its day, and no numbers that could be a patient's.
function laidProblems(f) {
  const e = {}; if (!f.proc) e.proc = 'Choose a procedure.'; if (f.date > addDays(day(), LAID_AHEAD)) e.date = `Operations can be laid out up to ${LAID_AHEAD} days ahead.`;
  ['dx', 'ind', 'notes'].forEach((k) => { if (asks(k) && looksPrivate(f[k])) e[k] = 'This looks like a phone or hospital number. Please remove it.'; });
  return e;
}
let justLaid = '';
async function layOut() {
  const f = form, more = another; another = false; if (!mark($('case'), problems(f))) return;
  if (!f.laid && laid.length >= LAID_MOST) return toast(`There are ${LAID_MOST} operations laid out already. Log or take off some first.`);
  const x = laidTidy({ ...f, own: ownFor(f), id: f.laid || uid(), made: Date.now() }), was = laid;
  laid = laid.filter((y) => y.id !== x.id).concat(x); try { await keepLaid(); } catch (e) { laid = was; return failed(e); }
  await dropDraft(); aside = aside.filter((y) => y.laid !== x.id); keepAside(); justLaid = x.id;
  if (wide() && more) { startForm({ ...blank(), date: x.date, dateSet: true, sup: x.sup, setting: x.setting, hospital: x.hospital, rotation: x.rotation }); show(); } else go('home');
  toast(`Laid out for ${laidFor(x.date)}`);
}
// Starts the form for an operation that is still to come.
function newLaid(date = addDays(day(), 1)) { const was = form; startForm({ ...blank(), date, dateSet: true }); go('log'); putAside(was); }
function openLaid(id) {
  const x = laid.find((y) => y.id === id), open = openForms().find((f) => f.laid === id); if (!x) return;
  const was = form; backTo(open || { ...blank(), ...x, id: '', made: 0, dateSet: true, laid: id }); if (was !== form) putAside(was);
}
async function offList(id) {
  const was = laid, x = laid.find((y) => y.id === id); if (!x) return; laid = laid.filter((y) => y !== x);
  try { await keepLaid(); } catch (e) { laid = was; return failed(e); }
  if (form?.laid === id) await dropDraft(); aside = aside.filter((f) => f.laid !== id); keepAside(); go('home');
  toast('Taken off. It was not logged.', 'Undo', async () => { laid = laid.concat(x); await keepLaid().catch(failed); show(false); });
}
// After a laid-out operation is saved as a case.
function laidDone(f) { if (!f.laid) return; laid = laid.filter((x) => x.id !== f.laid); keepLaid().catch(failed); }
// On Home, by day. Empty holes, because nothing is sewn until it is done.
function laidView() {
  const held1 = new Set(openForms().map((f) => f.laid)), l = laid.filter((x) => !held1.has(x.id)).sort((a, b) => a.date.localeCompare(b.date) || a.made - b.made), now = justLaid; justLaid = ''; if (!l.length) return '';
  const days = [...new Set(l.map((x) => x.date))], big = (s) => s[0].toUpperCase() + s.slice(1);
  return `<section class="laid"><div class="head"><h2>Laid out</h2><button class="link" data-laynew>Lay out another</button></div><div class="laydays">${days.map((d) => `<div class="layday ${d <= day() ? 'due' : ''}"><h3>${big(laidFor(d))}</h3>${l.filter((x) => x.date === d).map((x) => `<button class="lay ${x.id === now ? 'fresh' : ''}" data-lay="${esc(x.id)}"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.4"/>${cross(10, 10, '', 5.4)}</svg><span><b>${esc(x.proc)}</b><span>${esc([x.dx, [shortAge(x.age), x.sex && x.sex.toLowerCase()].filter(Boolean).join(', '), x.sup].filter(Boolean).join(' · ')) || 'Only the operation so far'}</span></span>${d <= day() ? '<i>Log it</i>' : ''}</button>`).join('')}</div>`).join('')}</div></section>`;
}
const shortAge = (a) => (a ? SHORT[a] || a : '');
// Inside the form: how to take it off.
const laidOff = (f) => (f.laid ? `<button type="button" class="link wide offlist" data-layoff="${esc(f.laid)}">Cancelled, take it off the list</button>` : '');
function laidWords() {
  const b = $('saveit'), t = saveWord(form); if (b && b.dataset.word !== t) { b.dataset.word = t; const k = b.querySelector('kbd'); b.textContent = t; if (k) b.append(k); const m = document.querySelector('[data-desk=another]'); if (m) m.textContent = planned(form) ? 'Lay out and add another' : 'Save and log another'; }
  const tip = $('laytip'), on = planned(form); if (tip) { tip.hidden = !on; tip.textContent = on ? 'Still to come, so only the operation is needed. Finish it here when it is done.' : ''; }
}
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-lay],[data-layoff],[data-laynew]'); if (!b) return; if (b.dataset.lay) openLaid(b.dataset.lay); else if (b.dataset.layoff) offList(b.dataset.layoff); else newLaid(); });
