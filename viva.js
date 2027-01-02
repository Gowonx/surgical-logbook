// The examiner: picks one of your own cases and asks about it, one question at a time, as in a clinical exam. You answer out loud.
// STITCH does not mark the answers and gives none: what you could not say goes on a list to look up, and that question comes back with what you found.
// Questions are in ASKS. Each has the cases it fits, its words, and for some the field of the case that holds your own answer.
const SECONDS = 60, ROUND = 5;
const older = (c) => c.age === '65 and over', child = (c) => AGES.indexOf(c.age) >= 0 && AGES.indexOf(c.age) < 4 && c.age !== AGES[3], rushed = (c) => c.urgency === 'Emergency', big1 = (c) => c.size === 'Major';
const ASKS = {
  // the start of every round
  open: [['', 'Present this patient in one minute.']],
  // for one operation or a few
  own: [
    [/burr hole.*chronic|chronic subdural/, 'Where do you put the burr holes, and why there?'], [/burr hole.*chronic|chronic subdural/, 'When do you leave a drain, and for how long?'], [/burr hole.*chronic|chronic subdural/, 'The haematoma comes back. What now?'],
    [/intracranial haematoma|extradural|acute subdural/, 'Which findings on the scan mean surgery now?'], [/intracranial haematoma|extradural|acute subdural/, 'The brain is tight when you open the dura. What do you do, in order?'],
    [/skull fracture/, 'Which depressed fractures do you not operate on?'], [/skull fracture/, 'The fracture lies over a venous sinus. What changes?'],
    [/shunt/, 'The shunt stops working. How does the patient present?'], [/shunt/, 'How do you keep a shunt from getting infected?'], [/third ventriculostomy/, 'Who is a good candidate for this, and who is not?'], [/icp catheter/, 'Which pressure do you treat, and what do you do first?'],
    [/craniotomy for tumour/, 'How did you plan the incision and the bone flap?'], [/posterior fossa/, 'What can go wrong because of how the patient is placed?'], [/pituitary/, 'The patient passes a lot of urine on day one. What do you think of?'], [/aneurysm/, 'What do you watch for in the two weeks after the bleed?'],
    [/cervical disc/, 'Which nerve is at risk on the way in, and how would you know?'], [/lumbar disc/, 'Which signs make this an emergency?'], [/lumbar disc/, 'How do you make sure you are at the right level?'], [/spinal stabilisation|burst fracture/, 'How do you decide that a fracture is not stable?'], [/myelomeningocele/, 'When should the back be closed, and why then?'], [/spinal tumour/, 'Inside the cord, outside it, or outside the dura: how does the scan tell you?'],
    [/internal fixation/, 'Why this implant, and not another?'], [/internal fixation/, 'What has to be true before this patient puts weight on it?'], [/external fixation/, 'Where do the pins go, and what must they miss?'], [/debridement|open .*fracture/, 'How do you grade this wound?'], [/debridement|open .*fracture/, 'Which antibiotic, and how soon?'], [/fasciotomy|compartment/, 'What made you sure it was compartment syndrome?'], [/fasciotomy|compartment/, 'Which compartments do you open, and through which cuts?'],
    [/hip replacement|hemiarthroplasty/, 'Which approach did you use, and what does it put at risk?'], [/hip replacement|hemiarthroplasty/, 'How do you lower the risk of a clot, and of a dislocation?'], [/amputation/, 'How do you choose the level?'], [/club ?foot/, 'In which order is the foot corrected?'], [/skin graft/, 'What makes a graft fail?'], [/traction/, 'What do you check every day in a patient on traction?'], [/dislocation/, 'What do you examine before and after you reduce it?'],
    [/append/, 'The appendix looks normal. What now?'], [/inguinal|hernia/, 'Name the walls of the inguinal canal.'], [/laparotomy/, 'You are in. What do you look at first, and then?'], [/chest tube|pneumothorax|haemothorax/, 'Where does the tube go, and what are the borders?'], [/chest tube|pneumothorax|haemothorax/, 'When do you take the tube out?'], [/thyroid/, 'That evening the neck swells and the patient cannot breathe. What do you do?'], [/mastectomy/, 'Which nerves do you look for in the axilla?'], [/cholecyst/, 'What do you have to see before you cut anything?'], [/bowel|anastomosis/, 'How do you know the bowel you leave behind is alive?'], [/tracheostomy/, 'The tube falls out on day two. What do you do?'],
    [/caesarean/, 'The uterus stays soft after delivery. What do you do, in order?'], [/lumbar puncture/, 'Who should have a scan first?'],
  ],
  // what the case itself suggests
  case: [
    [(c) => c.comp === 'Major' || c.comp === 'Minor', 'This case had a complication. What happened, and what would you do differently?'], [(c) => c.after?.how === 'problem', 'This patient had a problem within 30 days. Could it have been seen coming?'], [(c) => c.after?.how === 'died', 'This patient died. How would you present it at the mortality meeting?'],
    [rushed, 'What did you do in the first ten minutes?'], [(c) => !rushed(c) && c.urgency, 'What had to be ready before the day of the operation?'], [child, 'What changes because the patient is a child?'], [older, 'What did you check because of the patient’s age?'], [(c) => c.role <= 2, 'Which step of this operation could you do next time?'], [(c) => c.role >= 4, 'How would you teach this operation to a junior?'],
  ],
  // for any operation
  any: [
    ['', 'Why did this patient need an operation?', 'ind'], ['', 'What else could it have been? Give three.'], ['', 'What could you have done instead of operating?'], ['', 'What did you tell the patient before they agreed?'], ['', 'How was the patient placed, and why?', 'approach'], ['', 'Take me through the operation, step by step.'], [big1, 'Which structure was most at risk, and how did you protect it?'], [big1, 'It starts to bleed and you cannot see. What do you do?'], [big1, 'What did you write for the first night?'], ['', 'Name two early complications and two late ones.'], ['', 'When does this patient go home, and when do you see them again?'],
  ],
  // for a clerkship
  seen: [['', 'Give three other diagnoses, and say what speaks against each.'], ['', 'Which one test would you ask for first, and why?'], ['', 'What did you find when you examined the patient?'], ['', 'What is the treatment, and what if it does not work?'], ['', 'How would you explain this to the patient?'], [child, 'What changes because the patient is a child?'], [older, 'What did you check because of the patient’s age?']],
};
let vivaBook = { look: [], last: {} }, viva = null, vivaTick = 0; // look: what to look up, { q, id, proc, at, note }. last: when each question was last asked, by its words
function cleanViva(v) {
  const t = (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), x = v && typeof v === 'object' ? v : {};
  return { look: (Array.isArray(x.look) ? x.look : []).filter((l) => l && t(l.q, 200) && /^[\w-]{1,64}$/.test(l.id)).slice(0, 200).map((l) => ({ q: t(l.q, 200), id: l.id, proc: t(l.proc, 120), at: +l.at || Date.now(), note: t(l.note, 1000) })), last: Object.fromEntries(Object.entries(x.last && typeof x.last === 'object' ? x.last : {}).filter(([k, n]) => k.length < 200 && +n > 0).slice(-400)) };
}
const keepViva = () => Store.set('viva', vivaBook).catch(failed);
const vivaCases = () => cases.filter((c) => (c.kind === 'procedure' ? c.role >= 2 : c.dx));
const fitsAsk = (rule, c) => (!rule ? true : typeof rule === 'function' ? rule(c) : rule.test(`${c.proc || ''} ${c.dx}`.toLowerCase()));
const rested = (q) => vivaBook.last[q] || 0;
// Five questions in the order an examiner would ask them: first the patient, last what came after.
function roundFor(c) {
  const pool = (k) => ASKS[k].filter(([r]) => fitsAsk(r, c)).map(([, q, field]) => ({ q, field })).sort((a, b) => rested(a.q) - rested(b.q) || Math.random() - .5), back = vivaBook.look.filter((l) => (c.kind === 'procedure' ? l.proc === c.proc : l.id === c.id)).sort((a, b) => a.at - b.at).slice(0, 2).map((l) => ({ q: l.q, back: true }));
  const out = [...back], add = (l, n) => l.filter((x) => !out.some((o) => o.q === x.q)).slice(0, n).forEach((x) => out.push(x));
  if (c.kind !== 'procedure') add(pool('seen'), ROUND - 1 - out.length); else { add(pool('own'), 2); add(pool('case'), 1); add(pool('any'), ROUND); }
  const order = [...ASKS.any, ...ASKS.seen].map((x) => x[1]); return [{ q: ASKS.open[0][1] }, ...out.slice(0, ROUND - 1).sort((a, b) => order.indexOf(a.q) - order.indexOf(b.q))];
}
// One of this person's cases: of an operation not asked about lately, and one with questions of its own before one without.
function pickCase(not = '') {
  const l = vivaCases().filter((c) => c.id !== not), seen = new Set(vivaBook.look.map((x) => x.proc)), score = (c) => (ASKS.own.some(([r]) => fitsAsk(r, c)) ? 2 : 0) + (big1(c) ? 1 : 0) + (seen.has(c.proc) ? 1 : 0) + (between(c.date, day()) < 400 ? 1 : 0) - (rested(`#${c.proc || c.dx}`) ? 3 - Math.min(2, (Date.now() - rested(`#${c.proc || c.dx}`)) / 864e5 / 7) : 0) + Math.random() * 2;
  return l.map((c) => [score(c), c]).sort((a, b) => b[0] - a[0])[0]?.[1];
}
function startViva(id, not) { const c = cases.find((x) => x.id === id) || pickCase(not); if (!c) return toast('Log a case first. The questions are about your own cases.'); viva = { id: c.id, asks: roundFor(c), i: 0, said: [], t: 0 }; vivaBook.last[`#${c.proc || c.dx}`] = Date.now(); if (location.hash === '#viva') show(); else go('viva'); }

/* ---------- the page ---------- */
const stemOf = (c) => `${[whoText(c), c.dx].filter(Boolean).map(esc).join('. ')}.${c.kind === 'procedure' ? ` <b>${esc(c.proc)}</b>, ${nice(c.date)}.` : ` Seen on ${nice(c.date)}.`}`;
const ownWords = (c, a) => (a.back ? vivaBook.look.find((l) => l.q === a.q && (l.proc === c.proc || l.id === c.id))?.note : a.field && c[a.field]) || '';
const sewnSoFar = (said, n) => `<svg class="sofar" viewBox="0 0 ${n * 26} 20" width="${n * 26}" height="20" role="img" aria-label="Question ${Math.min(n, said.length + 1)} of ${n}">${[...Array(n)].map((_, i) => (said[i] === 1 ? cross(13 + i * 26, 10, 'op', 5) : said[i] === 0 ? `<circle class="open" cx="${13 + i * 26}" cy="10" r="4.4"/>` : `<circle class="${i === said.length ? 'next' : ''}" cx="${13 + i * 26}" cy="10" r="1.9"/>`)).join('')}</svg>`;
function vivaView() {
  if (viva && !cases.some((c) => c.id === viva.id)) viva = null;
  if (!viva) return lookView();
  const c = cases.find((x) => x.id === viva.id), a = viva.asks[viva.i]; if (!a) return vivaEnd(c);
  const own = ownWords(c, a);
  return `<section class="cloth vis examiner"><div class="stem">${sewnSoFar(viva.said, viva.asks.length)}<p>${stemOf(c)}</p></div>
    <div class="asks"><h2 id="vivaq" tabindex="-1">${esc(a.q)}</h2>${a.back ? '<p class="pace">You wanted to look this one up.</p>' : ''}${own ? `<details class="wrote"><summary>${a.back ? 'What you found' : 'What you logged'}</summary><p>${esc(own)}</p></details>` : ''}</div>
    <div class="say"><svg id="minute" viewBox="0 0 320 16" preserveAspectRatio="none" aria-hidden="true"><path class="way" d="M0 8H320"/><path class="left" pathLength="100" d="M0 8H320"/></svg><p class="pace" id="saytime" role="status">Say your answer out loud.</p><button class="amber wide" data-viva="knew">I knew it</button><button class="wide" data-viva="look">I will look it up</button></div></section>`;
}
function vivaEnd(c) {
  const knew = viva.said.filter(Boolean).length, n = viva.asks.length, miss = viva.asks.filter((_, i) => viva.said[i] === 0);
  return `<section class="cloth vis examiner"><div class="stem"><p>${stemOf(c)}</p></div><div class="asks">${sewnSoFar(viva.said, n)}<h2 id="vivaq" tabindex="-1">${knew === n ? 'You knew all of it' : `You knew ${knew} of ${n}`}</h2><p class="pace">${miss.length ? `${miss.length === 1 ? 'The other one is' : `The other ${miss.length} are`} on your list to look up. ${miss.length === 1 ? 'It comes' : 'They come'} back the next time this operation is asked about.` : 'Say it just like that in the exam.'}</p></div>
    <div class="say"><button class="amber wide" data-viva="again">Another case</button>${vivaBook.look.length ? `<button class="wide" data-viva="list">To look up, ${vivaBook.look.length}</button>` : ''}</div></section>`;
}
// The questions that were not known, each with room for what was found.
function lookView() {
  const l = [...vivaBook.look].sort((a, b) => b.at - a.at), ready = vivaCases().length;
  return `<section class="cloth vis"><p class="sum">${ready ? 'Be asked about your own cases' : 'Log a case first'}</p><p class="pace">${ready ? 'Five questions about one case. You answer out loud, and only you know how it went.' : 'The questions are about cases you have logged.'}</p>${ready ? '<button class="amber wide" data-viva="start">Ask me</button>' : ''}</section>
    ${l.length ? `<div class="head"><h2>To look up</h2></div><div class="looks2">${l.map((x) => `<section class="lookup" data-q="${esc(x.q)}|${esc(x.id)}"><p class="mute">${esc(x.proc)}</p><label for="l${x.at}">${esc(x.q)}</label><textarea id="l${x.at}" rows="1" maxlength="1000" placeholder="What you found" data-found="${x.at}">${esc(x.note)}</textarea><button class="link" data-viva="done" data-v="${x.at}">I know it now</button></section>`).join('')}</div>` : ''}`;
}
// A minute of thread. When it has run out nothing happens: a real examiner also waits.
function vivaDrawn() {
  document.querySelectorAll('[data-found]').forEach((t) => { t.style.height = `${t.scrollHeight + 2}px`; });
  clearInterval(vivaTick); const m = document.querySelector('#minute .left'); if (!m) return; if (!viva.t) viva.t = Date.now();
  const step = () => { if (!document.body.contains(m)) return clearInterval(vivaTick); const gone = Math.min(1, (Date.now() - viva.t) / 1000 / SECONDS); m.style.strokeDashoffset = gone * 100; if (gone === 1) { $('saytime').textContent = 'That was a minute.'; clearInterval(vivaTick); } }; step(); vivaTick = setInterval(step, 250);
}
function vivaSay(knew) {
  const c = cases.find((x) => x.id === viva.id), a = viva.asks[viva.i], same = (l) => l.q === a.q && (l.proc ? l.proc === c.proc : l.id === c.id); viva.said.push(knew ? 1 : 0); vivaBook.last[a.q] = Date.now();
  if (knew) vivaBook.look = vivaBook.look.filter((l) => !same(l)); else if (!vivaBook.look.some(same)) vivaBook.look.push({ q: a.q, id: c.id, proc: c.proc || c.dx, at: Date.now(), note: '' });
  keepViva(); viva.i++; viva.t = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, out = calm ? null : document.querySelector('.asks')?.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
  (out?.finished || Promise.resolve()).then(() => { show(false); scrollTo(0, 0); $('vivaq')?.focus({ preventScroll: true }); if (!calm) document.querySelector('.asks')?.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
}
const vivaLink = () => (vivaCases().length > 2 ? `<button class="draft examme" data-viva="open"><span><b>Be asked about your own cases</b><span>${vivaBook.look.length ? `${vivaBook.look.length} to look up` : 'Five questions, out loud'}</span></span><i>Practise</i></button>` : '');
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-viva]'), k = b?.dataset.viva; if (!b) return;
  if (k === 'open' && !vivaBook.look.length) startViva(); else if (k === 'open' || k === 'list') { viva = null; if (location.hash === '#viva') show(); else go('viva'); } else if (k === 'start') startViva(); else if (k === 'again') startViva('', viva?.id); else if (k === 'case') startViva(b.dataset.v); else if (k === 'knew' || k === 'look') vivaSay(k === 'knew');
  else if (k === 'done') { const was = vivaBook.look, at = +b.dataset.v; vivaBook.look = was.filter((l) => l.at !== at); keepViva(); shuffle('.lookup', (x) => x.dataset.q, () => show(false)); toast('Taken off the list', 'Undo', () => { vivaBook.look = was; keepViva(); show(false); }); }
});
let foundTimer;
document.addEventListener('input', (e) => { const at = +e.target.dataset?.found; if (!at) return; const l = vivaBook.look.find((x) => x.at === at); if (!l) return; l.note = e.target.value; e.target.style.height = 'auto'; e.target.style.height = `${e.target.scrollHeight}px`; clearTimeout(foundTimer); foundTimer = setTimeout(keepViva, 400); });
