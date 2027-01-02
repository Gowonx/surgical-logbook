// Write a case in one line, the way it is said at the theatre door: "VP shunt for hydrocephalus, 6 months, girl, Dr Kilima".
// The words it understands are marked while you write. Then they go to their own fields, and what it could not place stays in the line.
// Nothing leaves the device. To say a case aloud, the microphone of the phone's own keyboard is enough.
const { readLine, sayRow, sayInput, sayFill, sayLeft, sayTell, carryWords } = (() => {
const ONES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], TENS = ['ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'], TEENS = ['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
// "Thirty four" and "six" at the start of some words, as a number.
const COUNTED = `(?:(?:${TENS.slice(1).join('|')})(?:[\\s-]+(?:${ONES.join('|')}))?|${[...TEENS, 'ten', ...ONES].join('|')})`;
const counted = (w) => w.replace(new RegExp(`^${COUNTED}\\b`), (x) => x.split(/[\s-]+/).reduce((a, y) => a + (TENS.includes(y) ? (TENS.indexOf(y) + 1) * 10 : TEENS.includes(y) ? TEENS.indexOf(y) + 11 : ONES.indexOf(y) + 1), 0));
// More short forms than a pasted list needs (SAID in batch.js). Each is only used if its procedure is in the lists.
const SHORTER = { shunt: 'CSF shunt insertion', 'v p shunt': 'CSF shunt insertion', evd: 'External ventricular drain', lp: 'Lumbar puncture', cvc: 'Central venous catheter insertion', 'central line': 'Central venous catheter insertion', 'chest drain': 'Insertion of chest tube', appendix: 'Appendicectomy', appendicectomy: 'Appendicectomy', laparotomy: 'Exploratory laparotomy', tkr: 'Total knee replacement', 'hip replacement': 'Total hip replacement', 'knee replacement': 'Total knee replacement', caesar: 'Caesarean section', caesarean: 'Caesarean section', 'carpal tunnel': 'Carpal tunnel decompression', 'carpal tunnel release': 'Carpal tunnel decompression', mmc: 'Myelomeningocele repair', mmr: 'Myelomeningocele repair', laminectomy: 'Spinal decompression', microdiscectomy: 'Lumbar discectomy' };
// Words that are in the names of many procedures, so that one of them alone says nothing.
const COMMON = 'insertion removal repair open internal external fracture fractures fixation left right closed reduction excision drainage biopsy release injection tumour tumor acute chronic simple compound compression surgery surgical operation procedure major minor total partial primary secondary suture change dressing care management exploration replacement decompression wound wounds abscess infection bleeding pain head brain spine spinal upper lower limb neck chest abdominal anterior posterior lateral section catheter tube drain general paediatric congenital acquired trauma traumatic knee foot hand wrist elbow shoulder ankle skin bone hole holes joint arch haematoma hernia cyst stenosis disc ulcer stone aneurysm cord nerve'.split(' ');
let common = null; const isCommon = (w) => (common ||= new Set(COMMON.map(spelt))).has(w);
// Words that say that something was done. Without one of them a few words are a diagnosis.
const DONE = /(tomy|stomy|ectomy|plasty|desis|scopy|pexy|centesis|raphy|graphy|stasis|section)$|^(shunt|amputation|nailing|circumcision|cannulation|intubation|delivery|curettage|evacuation|tap|traction|cast|skin graft|graft)/, AIM = /^(insertion|removal|repair|fixation|reduction|excision|drainage|biopsy|release|injection|replacement|decompression|debridement|grafting|closure|toilet|suture|pinning|stabilisation|exploration|ligation|embolisation)/;
const AFTER_IT = /^(insertion|repair|surgery|operation|procedure|placement|done|performed)$/;
const SMALL = new Set(['and', 'of', 'the', 'for', 'or', 'with', 'in', 'to', 'a', 'an', 'by', 'at', 'on', 'from']);
const STOP = new Set(['for', 'due', 'because', 'with', 'after', 'under']);
const NONE = '\u0001', FREE = `[^${NONE},;.\\n]`;
const up1 = (s) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
const fitsWord = (typed, w) => w === typed || (typed.length > 3 && w.startsWith(typed)) || (w.length > 4 && typed.startsWith(w));

/* ---------- the procedure ---------- */
let poolOf = null; // the lists take a moment to go through, so they are gone through once for each page
function pool() {
  if (poolOf?.cases === cases && poolOf.me === me) return poolOf;
  const list = procPool().map((p) => { const s = spelt(p.name); return { ...p, s, w: s.split(' ').filter((x) => !SMALL.has(x)) }; }), by = new Map();
  list.forEach((p) => { if (!by.has(p.s)) by.set(p.s, p); });
  Object.entries({ ...SHORTER, ...SAID }).forEach(([k, name]) => { const p = list.find((x) => x.name === name) || list.find((x) => x.s.startsWith(spelt(name))); if (p && !by.has(spelt(k))) by.set(spelt(k), p); });
  return (poolOf = { cases, me, list, by });
}
// whole: only a full name or a short form counts, as on the page for a clerkship, where the words are mostly a diagnosis.
function findProc(text, whole) {
  const { list, by } = pool(), words = []; let part = 0, last = 0;
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) { if (/[,;\n]/.test(text.slice(last, m.index))) part++; last = m.index + m[0].length; words.push({ w: spelt(m[0]), a: m.index, b: last, part }); }
  const run = (i, n) => { const l = words.slice(i, i + n); return l.length === n && (n > 3 || l[0].part === l[n - 1].part) ? l : null; };
  // "Direct" in front of a hernia says which hernia it is, not how the trainee was supervised.
  const from = (l, i, p) => l[i - +(/hernia/.test(p.s) && /^(in)?direct$/.test(l[i - 1]?.w))].a;
  // Its whole name, or a short form
  for (let n = Math.min(9, words.length); n; n--) for (let i = 0; i + n <= words.length; i++) { const l = run(i, n), p = l && by.get(l.map((x) => x.w).join(' ')); if (p) { const more = words[i + n]; return { p, a: from(words, i, p), b: more && more.part === l[n - 1].part && AFTER_IT.test(more.w) ? more.b : l[n - 1].b }; } }
  if (whole) return null;
  // Every word of its name, with a few others in between
  let top = null;
  list.forEach((p) => {
    if (p.w.length < 2) return;
    for (let s = 0; s <= part; s++) { const l = words.filter((x) => x.part === s), at = p.w.map((w) => l.findIndex((x) => fitsWord(x.w, w))); if (at.includes(-1) || new Set(at).size < at.length) continue; const a = Math.min(...at), b = Math.max(...at); if (b - a > p.w.length + 3) continue; if (!top || p.w.length > top.p.w.length || (p.w.length === top.p.w.length && p.n > top.p.n)) top = { p, a: from(l, a, p), b: l[b].b }; }
  });
  if (top) return top;
  // Some words of its name, before "for". If several procedures have them, the one with more of its words in the line is taken, or the one that is logged
  // far more than the others. If that does not settle it, the person is asked which one it was.
  const head = words.filter((x) => { const f = words.find((y) => y.part === x.part && STOP.has(y.w)); return !f || x.a < f.a; }), share = (p) => p.w.filter((w) => words.some((x) => fitsWord(x.w, w))).length;
  for (let n = Math.min(6, head.length); n; n--) for (let i = 0; i + n <= head.length; i++) {
    const l = head.slice(i, i + n), key = l.map((x) => x.w).filter((w) => !SMALL.has(w)); if (l[0].part !== l[n - 1].part || !key.length || SMALL.has(l[0].w) || SMALL.has(l[n - 1].w)) continue;
    const all = list.filter((p) => key.every((w) => p.w.some((x) => fitsWord(w, x)))), did = all.filter((p) => key.some((w) => p.w.some((x) => fitsWord(w, x) && DONE.test(x)))), loose = key.length > 1 && key.some((w) => AIM.test(w)) && (key.some((w) => w.length > 3 && !isCommon(w)) || all.length < 4), hit = (did.length ? did : loose ? all : []).map((p) => ({ p, s: share(p) })).sort((a, b) => b.s - a.s || b.p.n - a.p.n || a.p.i - b.p.i);
    if (!hit.length) continue; const [x, y] = hit, at = { a: l[0].a, b: l[n - 1].b };
    return !y || x.s > y.s || (x.p.n > 2 && x.p.n >= y.p.n * 3) ? { p: x.p, ...at } : { which: hit.slice(0, 3).map((h) => h.p), more: hit.length > 3, ...at };
  }
  return null;
}

/* ---------- the line ---------- */
// What is in it: { set: the fields, marks: where the words of each were, rest: what has no place, priv: whether a number was left out }
function readLine(typed, kind = 'procedure') {
  const t = String(typed).slice(0, 500).replace(/[\u2018\u2019]/g, '’').replaceAll(NONE, ' '), gone = new Uint8Array(t.length), marks = [], set = {};
  const left = () => { let s = ''; for (let i = 0; i < t.length; i++) s += gone[i] ? NONE : t[i]; return s; };
  const near = (s, a, b) => { const x = s.slice(0, a).trimEnd().slice(-1), y = s.slice(b).trimStart()[0]; return (!x || `,;.${NONE}`.includes(x)) && (!y || `,;.${NONE}`.includes(y)); };
  const keep = (k, v, a, b, from = a, to = b) => { set[k] = v; marks.push({ k, a, b }); gone.fill(1, from, to); };
  // Looks for a pattern. The named group "w" is the part that is marked; the words that lead to it go with it.
  const op = () => (set.kind || kind) === 'procedure', wanted = (k) => ['dx', 'date'].includes(k) || (asks(k) && (op() || !['role', 'urgency', 'size', 'ind'].includes(k)));
  const look = (k, re, read, ok) => { if (k in set || !wanted(k)) return; const s = left(); for (const m of s.matchAll(re)) { const w = m.groups?.w ?? m[0], a = m.index + m[0].lastIndexOf(w), b = a + w.length, v = read(w, m); if (v === '' || v == null || (ok && !ok(s, a, b, m))) continue; return keep(k, v, a, b, m.index, m.index + m[0].length); } };
  const clerk = /\b(?:clerk(?:ed|ing|ship)?|admitted|admission)\b/i.exec(t); if (clerk) { set.kind = 'clerked'; gone.fill(1, clerk.index, clerk.index + clerk[0].length); marks.push({ k: 'kind', a: clerk.index, b: clerk.index + clerk[0].length }); }
  const found = !clerk && findProc(t, kind !== 'procedure'); if (found) { set.kind = 'procedure'; if (found.p) keep('proc', found.p, found.a, found.b); else { marks.push({ k: 'proc', a: found.a, b: found.b }); gone.fill(1, found.a, found.b); } }
  // Who was there
  const sups = often(cases.map((c) => c.sup)).map(([, x]) => x.t), title = (w) => w.replace(/\s+/g, ' ').replace(/^(doctor|dr)\.?\b/i, 'Dr').replace(/^(professor|prof)\.?\b/i, 'Prof').replace(/^(mr|mrs|ms|miss|sr)\.?\b/i, (x) => up1(x.toLowerCase().replace('.', ''))).replace(/\b\p{Ll}/gu, (c) => c.toUpperCase());
  look('sup', /(?:\b(?:[Ww]ith|[Uu]nder|[Bb]y|[Ss]upervised by|[Ss]upervisor)\s+)?(?<w>\b(?:[Dd]r|DR|[Dd]octor|[Pp]rof(?:essor)?|[Mm]rs?|Ms|[Mm]iss|Sr)\.?\s+\p{L}[\p{L}’'-]+(?:\s+(?!(?:Theatre|Ward|Clinic|Emergency|Elective|Major|Minor|Today|Yesterday|For)\b)\p{Lu}[\p{Ll}’'-]+)?)/gu, (w) => { const said = title(w); return sups.find((x) => noTitle(x) === noTitle(said)) || sups.find((x) => samePerson(x, said)) || said; });
  sups.forEach((x) => { const n = noTitle(x).split(' ').pop(); if (n.length > 3) look('sup', new RegExp(`(?:\\b(?:with|under|by|supervised by)\\s+)?(?<w>\\b${n}\\b)`, 'gi'), () => x); });
  look('setting', /(?:\b(?:in|at|on)\s+(?:the\s+)?)?(?<w>\b(?:emergency (?:department|room)|emd|casualty|theatre|theater|ward|icu|hdu|clinic|outpatients?(?: clinic)?|opd)\b)/gi, (w) => (/^emergency/i.test(w) ? 'EMD' : saySetting(w.replace(/theater/i, 'theatre'))));
  // When. A day without a year is the nearest one, so an operation next week can be laid out.
  const wk = '(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?', mon = '(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*';
  look('date', new RegExp(`(?:\\bon\\s+)?(?<w>\\b(?:today|tonight|this (?:morning|afternoon|evening)|yesterday|last night|tomorrow|(?:(?:last|next)\\s+)?${wk}|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${mon}(?:\\s+20\\d\\d)?|${mon}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+20\\d\\d)?|\\d{1,2}[/.]\\d{1,2}[/.](?:20)?\\d\\d)\\b)`, 'gi'), (w) => whenSaid(w.toLowerCase()), (s, a, b) => !/^(sun|mon|sat|wed|mar|may|dec)$/i.test(s.slice(a, b)) || near(s, a, b));
  // How old, and with it the sex if they stand together: 34F, 6/12 girl, 45 yo m
  const num = `(?:\\d{1,3}(?:\\.\\d)?|${COUNTED})`, unit = '(?:miaka|miezi|days?|weeks?|wks?|months?|mths?|mos?|years?|yrs?|y\\/o|yo|d|w|y)', sexes = '(?:females?|males?|woman|man|girl|boy|lady|gentleman|f|m|ke|me)';
  const years = (w) => sayAge(counted(w.toLowerCase()).replace(/(\d)-/, '$1 ').replace(/[\s-]*old$/, ''));
  const both = new RegExp(`(?:\\b(?:a|an|aged?)\\s+)?(?<w>\\b(?<n>\\d{1,3}\\s*\\/\\s*(?:12|52|7)|${num}(?:[\\s-]*${unit}(?:[\\s-]*old)?)?)[\\s/,-]*(?<s>${sexes})\\b)`, 'gi'), s0 = left();
  for (const m of s0.matchAll(both)) { const n = m.groups.n.replace(/[\s,-]+$/, ''), v = years(n), sx = saySex(m.groups.s === 'me' || m.groups.s === 'ke' ? m.groups.s : m.groups.s.toLowerCase().replace(/^lady$/, 'woman').replace(/^gentleman$/, 'man').replace(/s$/, '')); if (!v || !sx || (/^[a-z]+$/i.test(n) && !/[a-z]{3,}\s/i.test(n))) continue; const a = m.index + m[0].lastIndexOf(m.groups.w), c = a + m.groups.w.length, d = c - m.groups.s.length; if (wanted('age')) keep('age', v, a, a + n.length, m.index, d); if (wanted('sex')) keep('sex', sx, d, c); break; }
  look('age', new RegExp(`(?:\\b(?:a|an|aged?)\\s+)?(?<w>\\b(?:\\d{1,3}\\s*\\/\\s*(?:12|52|7)\\b(?!\\/)|${num}[\\s-]*${unit}(?:[\\s-]*old)?\\b|newborn\\b|neonate\\b))`, 'gi'), years);
  look('age', /\b(?<w>(?:miaka|miezi)\s+\d{1,3})\b/gi, (w) => sayAge(w.toLowerCase().replace(/(\D+)\s+(\d+)/, '$2 $1')));
  look('age', /\bage(?:d)?\s+(?<w>\d{1,3})\b/gi, sayAge); look('age', /(?<w>\b\d{1,3}\b)/g, sayAge, near);
  look('sex', /\b(?<w>female|male|woman|man|girl|boy|lady|gentleman|mwanamke|mwanaume)\b/gi, (w) => saySex(w.toLowerCase().replace('gentleman', 'man').replace('lady', 'woman'))); look('sex', /\b(?<w>[fm])\b/gi, saySex, near);
  // "Direct" and "indirect" are also kinds of hernia, so on their own they have to stand between commas.
  look('role', /\b(?<w>(?:in)?direct(?:ly)? supervis(?:ion|ed)|observ(?:ed|ing|er)|watched|watching|(?:1st |first |second )?assist(?:ed|ing|ant)|independent(?:ly)?|unsupervised|(?:on my own|by myself|alone|solo))\b(?:\s+(?:with|in|the|a|an)\b)*/gi, (w) => sayRole(w.replace(/on my own|by myself/i, 'alone')));
  look('role', /\b(?<w>(?:in)?direct)\b/gi, sayRole, near);
  look('urgency', /\b(?:as an?\s+)?(?<w>emergency|emergent|urgent|elective|planned)\b(?:\s+(?:case|list|operation|surgery))?/gi, sayUrgency);
  look('size', /\b(?<w>major|minor)\b(?:\s+(?:case|operation|procedure|surgery|op)\b)?/gi, saySize, (s, a, b, m) => m[0].length > m.groups.w.length || near(s, a, b) || /^\s+(with|by|under|in|at|on)\b/i.test(s.slice(b)));
  // What is left is the diagnosis, and after it why it was done.
  const rest = []; let priv = false;
  const words = [...left().matchAll(new RegExp(`${FREE}+(?:\\.(?=\\d)${FREE}+)*`, 'g'))].map((m) => ({ s: m[0], a: m.index })), why = /\s+(?:due to|because of|caused by|presenting with|presented with|secondary to)\s+/i;
  const trim = (p) => { let { s, a } = p, m; while ((m = /^\s+|^(?:and|with|on|in|at|the|a|an|of|by|under|was|is|patient|case|to|her|his|old|year|yrs?|done|did|i|we)\b(?=\W|$)\s*|^[-–:)(/]+/i.exec(s))) { a += m[0].length; s = s.slice(m[0].length); } while ((m = /\s+$|\b(?:and|with|on|in|at|the|a|an|of|by|under|was|for)$|[-–:)(/]+$/i.exec(s)) && m[0]) s = s.slice(0, m.index); return { s, a }; };
  const put = (k, p) => { if (('dx' in set ? /^\s*(?:with|under|by)\s+\p{L}+\s*$/iu : /^\s*(?:under|by)\s+\p{L}+\s*$/iu).test(p.s)) return rest.push(p.s.trim()); const x = trim(p); if (!/\p{L}{2}/u.test(x.s)) return; if (looksPrivate(x.s)) { priv = true; return rest.push(x.s); } if (k in set || !wanted(k)) return rest.push(x.s); keep(k, up1(x.s), x.a, x.a + x.s.length); };
  const reason = (p) => { const m = wanted('ind') && why.exec(p.s); if (!m) return put('dx', p); put('dx', { s: p.s.slice(0, m.index), a: p.a }); put('ind', { s: p.s.slice(m.index + m[0].length), a: p.a + m.index + m[0].length }); };
  const pieces = []; words.forEach((p) => { const m = /(?:^|\s)for\s+/i.exec(p.s); if (!m) return pieces.push(p); const before = trim({ s: p.s.slice(0, m.index), a: p.a }); if (/\p{L}{2}/u.test(before.s)) rest.push(before.s); reason({ s: p.s.slice(m.index + m[0].length), a: p.a + m.index + m[0].length }); });
  const did = (p) => 'procedure' === (set.kind || kind) && spelt(p.s).split(' ').some((w) => DONE.test(w) || AIM.test(w)); // an operation that is not in the lists is not a diagnosis
  pieces.forEach((p) => { if (!('proc' in set) && did(p)) return rest.push(trim(p).s); const m = why.exec(` ${p.s}`); if ('dx' in set) put('ind', m && !m.index ? { s: ` ${p.s}`.slice(m[0].length), a: p.a + m[0].length - 1 } : p); else reason(p); });
  // "Burr holes for chronic subdural haematoma" says the diagnosis in its own name.
  if (!set.dx && set.proc && / for /.test(set.proc.name)) set.dx = up1(set.proc.name.split(' for ')[1]);
  return { set, marks: marks.sort((a, b) => a.a - b.a), rest, priv, which: found?.which, word: found?.which && t.slice(found.a, found.b) };
}
function whenSaid(w) {
  const now = day(); if (/^(today|tonight|this )/.test(w)) return now; if (/^(yesterday|last night)/.test(w)) return addDays(now, -1); if (w === 'tomorrow') return addDays(now, 1);
  const wd = /^(?:(last|next)\s+)?(sun|mon|tue|wed|thu|fri|sat)/.exec(w); if (wd) { const gap = (new Date().getDay() - ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(wd[2]) + 7) % 7; return addDays(now, wd[1] === 'next' ? 7 - gap : -(wd[1] && !gap ? 7 : gap)); }
  const d = sayDate(w.replace(/\bof\s+/, '').replace(/\b(\d+)(st|nd|rd|th)\b/, '$1')); if (!d) return '';
  const next = `${+d.slice(0, 4) + 1}${d.slice(4)}`; return !/20\d\d|[/.]/.test(w) && between(now, next) <= 45 && isDate(next) ? next : d;
}

/* ---------- on the page ---------- */
let shown1 = '', said = '', told = '', had = new Set(), of = null; // the line is kept with the form it belongs to (form.line)
// An example in the words of the person's own work.
function example() {
  if (told) return 'Anything to add?';
  const k = specOf(me.field) || specOf(me.rotation), eg = form.kind === 'clerked' ? (k === 'neuro' ? 'extradural haematoma, 34 F, EMD, yesterday' : 'closed femur fracture, 34 F, EMD, yesterday') : k === 'neuro' ? 'VP shunt for hydrocephalus, 6 months, girl' : k === 'ortho' ? 'ORIF for femur fracture, 34 F, elective' : k === 'obgyn' ? 'C section for fetal distress, 27, emergency' : 'appendicectomy for acute appendicitis, 24 M, emergency';
  return `For example, ${eg}`;
}
const names = { proc: 'procedure', role: 'your part', dx: 'diagnosis', ind: 'indication', urgency: 'urgency', size: 'size', age: 'age', sex: 'sex', setting: 'setting', date: 'date', hospital: 'hospital', rotation: 'firm' };
const sayRow = (f) => { if (of !== f) { of = f; told = ''; had = new Set(); } said = f.line || ''; return f.id ? '' : `<div class="say" id="say"><label class="sr" for="sayit">The whole case in one line</label><div class="sayline"><div id="sayink" aria-hidden="true">${inked(said)}</div><textarea id="sayit" rows="1" maxlength="400" enterkeyhint="done" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="saytip" placeholder="${esc(example())}">${esc(said)}</textarea></div><div class="saybar"><p class="tip" id="saytip" role="status">${tip()}</p>${go1()}</div></div>`; };
const plainTip = () => (wide() && hovers.matches ? 'Write the whole case in one line, then press Enter.' : 'Write the whole case in one line, or say it with your keyboard’s microphone.');
const tip = () => told || (said.trim() && fields(readLine(said, form.kind)) ? 'Marked words go to their own fields.' : plainTip());
const fields = (r) => new Set(r.marks.map((m) => m.k).filter((k) => k !== 'kind')).size;
const go1 = () => { const n = said.trim() ? fields(readLine(said, form.kind)) : 0; return `<button type="button" data-told="fill" id="saygo" ${n ? '' : 'hidden'}>Fill in ${n === 1 ? '1 field' : `${n} fields`}</button>`; };
// A copy of the line lies under the one you write in. It gives the line its height and carries the marks.
function inked(text) {
  if (!text) return esc(example()).replace(/^/, '<i>').concat('</i>');
  let out = '', i = 0; const now = new Set(); readLine(text, form.kind).marks.forEach((m) => { if (m.a < i) return; now.add(m.k); out += `${esc(text.slice(i, m.a))}<mark data-part="${m.k}" class="${had.has(m.k) ? '' : 'new'}">${esc(text.slice(m.a, m.b))}</mark>`; i = m.b; }); had = now;
  return `${out}${esc(text.slice(i))}\u200b`;
}
function sayInput(t) { said = form.line = t.value.replace(/\n/g, ' '); if (said !== t.value) { t.value = said; return sayFill(); } told = ''; $('sayink').innerHTML = inked(said); $('sayit').placeholder = example(); const t2 = tip(); if (shown1 !== t2) $('saytip').innerHTML = t2; shown1 = t2; $('saygo').outerHTML = go1(); keepDraft(); }
// Saving with words still in the line fills them in first, so that they can be read through.
const sayLeft = () => !!$('sayit') && !!said.trim() && fields(readLine(said, form.kind)) > 0;

let which = null; // the procedures to choose from, when the words fit more than one
function takeProc(p) { const c = p.c; if (form.proc !== p.name) form.approach = ''; Object.assign(form, c ? { proc: c.proc, group: c.group, list: c.list, size: c.size, setting: form.setting || c.setting } : procAt(p.at, p.name)); }
function leftToFill(f = form) {
  const gaps = Object.keys(problems(f)), name = (k) => names[k] || nameOf(k).toLowerCase();
  return `${f.line ? 'The rest found no place. ' : ''}${gaps.length ? `Still to fill in: ${gaps.slice(0, 4).map((k) => `<button type="button" data-told="to" data-part="${k}">${esc(name(k))}</button>`).join(', ')}${gaps.length > 4 ? ` and ${gaps.length - 4} more` : ''}.` : planned(f) ? 'That is enough to lay it out.' : 'Every field is filled in. Read it through, then save.'}`;
}
// The words leave the line and go to their fields.
function sayFill() {
  const text = said.trim() ? said : $('sayit')?.value || '', r = readLine(text, form.kind), s = r.set, on = (k) => k in s && (k === 'dx' || asks(k));
  if (!fields(r)) { told = text.trim() ? 'None of this was understood. Start with the operation, then a comma.' : ''; $('saytip').innerHTML = tip(); return $('sayit')?.focus(); }
  const spots = [...document.querySelectorAll('#sayink mark')].map((m) => { const b = m.getClientRects()[0]; return b && { k: m.dataset.part, text: m.textContent, x: b.left, y: b.top, w: b.width, h: b.height }; }).filter(Boolean), look = $('sayink') && getComputedStyle($('sayink'));
  if (s.kind) form.kind = s.kind;
  if (s.proc) takeProc(s.proc);
  ['dx', 'ind', 'age', 'sex', 'urgency', 'size', 'role', 'setting', 'sup'].forEach((k) => { if (on(k)) form[k] = s[k]; });
  if (s.date) Object.assign(form, { date: s.date, dateSet: true });
  said = form.line = r.rest.join(', '); had = new Set();
  which = r.which && !form.proc ? r.which : null; const order = fieldOrder(form, problems(form)), gaps = Object.keys(problems(form));
  told = r.priv ? 'The number was left out, because it could be a hospital number.' : which ? `<span class="ways3">Which ${esc(r.word.toLowerCase())}? ${which.map((p, i) => `<button type="button" data-told="which" data-nth="${i}">${esc(p.name)}</button>`).join('')}<button type="button" data-told="other" data-typed="${esc(r.word)}">Another one</button></span>` : leftToFill();
  keepDraft(); $('sayit')?.blur(); const y = scrollY; show(false); scrollTo(0, y);
  carryWords(spots, look, order);
  if (wide() && hovers.matches) { const k = gaps[0]; setTimeout(() => (k ? fieldBox(k) : $('saveit'))?.focus({ preventScroll: true }), 30); }
}
// The box or the choice where a field is filled in.
const fieldBox = (k) => { const box = document.querySelector(`#case [data-f="${k}"]`); return box?.querySelector('input:checked') || box?.querySelector('#proc,textarea,input:not([type=hidden]),button'); };
const fieldWords = (k) => { const box = document.querySelector(`#case [data-f="${k}"]`); return box?.querySelector('input:checked+span') || box?.querySelector('#proc .val,input#proc,textarea,input:not([type=radio],[type=hidden])'); };
// A word about a form that was opened with something in it already.
function sayTell(f, text) { of = f; had = new Set(); told = text + leftToFill(f); }
function jumpTo(k) { const box = document.querySelector(`#case [data-f="${k}"]`), d = box?.closest('details'); if (d) d.open = true; box?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); if (k === 'proc' && !wide()) return; fieldBox(k)?.focus({ preventScroll: true }); }
const GAP = 55, LONG = 520;
function carryWords(spots, look, order) {
  if (!spots.length || !look || matchMedia('(prefers-reduced-motion:reduce)').matches || document.hidden) return;
  const bar = $('togo')?.closest('.count')?.getBoundingClientRect(), floor = (bar?.top ?? innerHeight) - 4, holes = [...document.querySelectorAll('#seam svg>:not(.cut),#seam.gutter svg>*')];
  spots.forEach((p, i) => {
    const late = i * GAP, el = p.k === 'kind' ? null : fieldWords(p.k), b = el?.getBoundingClientRect(), seen = b?.width && b.top > 0 && b.bottom < floor, hole = holes[order.indexOf(p.k)], h = hole?.getBoundingClientRect();
    // Its stitch in the line of fields is sewn when the word gets there.
    if (hole?.matches('path')) { hole.setAttribute('pathLength', 1); hole.classList.add('sewing'); hole.style.animationDelay = `${late + LONG - 60}ms`; }
    const to = seen ? { x: b.left + (el.matches('textarea,input') ? parseFloat(getComputedStyle(el).paddingLeft) : el.matches('.val') ? 14 : 0), y: b.top + b.height / 2 - p.h / 2, s: .8 } : h?.width ? { x: h.left + h.width / 2 - p.w * .1, y: h.top + h.height / 2 - p.h * .1, s: .2 } : null; if (!to) return;
    const c = document.createElement('span'); c.className = 'sayfly'; c.textContent = p.text; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${p.x}px;top:${p.y}px;font:${look.font};letter-spacing:${look.letterSpacing}`; document.body.append(c);
    const dx = to.x - p.x, dy = to.y - p.y, mid = `translate(${dx * .35 + Math.min(40, Math.abs(dy) * .1)}px,${dy * .42}px) scale(${1 - (1 - to.s) * .2})`;
    c.animate([{ transform: 'none', opacity: 1 }, { transform: mid, opacity: 1, offset: .42, easing: 'cubic-bezier(.2,.6,.2,1)' }, { transform: `translate(${dx}px,${dy}px) scale(${to.s})`, opacity: 1, offset: .9 }, { transform: `translate(${dx}px,${dy}px) scale(${to.s})`, opacity: 0 }], { duration: LONG + 60, delay: late, easing: 'cubic-bezier(.5,0,.6,.6)', fill: 'both' }).finished.catch(() => {}).then(() => c.remove());
    if (seen) el.animate([{ opacity: 0 }, { opacity: 0, offset: .92 }, { opacity: 1 }], { duration: late + LONG + 80 });
  });
}
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-told]'); if (!b) return; const d = b.dataset;
  if (d.told === 'fill') sayFill(); else if (d.told === 'to') jumpTo(d.part);
  else if (d.told === 'which') { takeProc(which[d.nth]); which = null; told = leftToFill(); keepDraft(); const y = scrollY; show(false); scrollTo(0, y); }
  else { told = ''; if (wide()) { const t = $('proc'); t.value = d.typed; t.focus(); t.dispatchEvent(new Event('input', { bubbles: true })); } else { openPicker(); const t = $('psearch'); t.value = d.typed; drawPicker(); } } });
document.addEventListener('keydown', (e) => { if (e.target.id !== 'sayit') return; if (e.key === 'Enter' && !e.isComposing && !e.metaKey && !e.ctrlKey) { e.preventDefault(); if (said.trim()) sayFill(); } }, true);
return { readLine, sayRow, sayInput, sayFill, sayLeft, sayTell, carryWords };
})();
