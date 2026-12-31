// Badges: sewn patches for milestones, worked out from the saved cases, and a picture of one to share.
// A badge says how many, never how good: a number of cases is a fact, and a grade is for a supervisor to give.
// A shared picture never holds a patient, a diagnosis, a hospital or a date.
let badgeKey = '', badgeStep = 0, post = { name: true, dare: true, tall: false }, postFile = null;
const APP_LINK = 'https://gowonx.github.io/surgical-logbook/';

/* ---------- the drawings, one letter for each stitch: # main thread, o second thread ---------- */
const MOTIF = {
  brain: `....#######......
..####.######....
.###.####.####...
.##.###.###.###..
####.#####.#####.
###.##..####.###.
#####.####.#####.
.###.###.####.##.
..#####.####.##..
......####oooo...
.......##ooooo...
.......##.ooo....
.......##........`,
  drop: `......##......
.....####.....
.....####.....
....######....
...########...
..##########..
.############.
.##o#########.
.##oo########.
.###ooo######.
..##########..
...########...
.....####.....`,
  spine: `##....#####....##
.###.#######.###.
..#############..
.....#######.....
......ooooo......
##....#####....##
.###.#######.###.
..#############..
.....#######.....
......ooooo......
##....#####....##
.###.#######.###.
..#############..`,
  vessel: `##...........##
###.........###
.###..ooo..###.
..###ooooo###..
...##ooooo##...
....#ooooo#....
.....#ooo#.....
......###......
......###......
......###......
......###......
......###......
......###......`,
  bone: `...........##....
..........####...
..........######.
...........######
..........#######
.........###.###.
........##o......
.......#oo#......
......#oo#.......
.###.##o#........
#######..........
######...........
.######..........
...####..........
....##...........`,
  hand: `....##.##......
.##.##.##.##...
.##.##.##.##...
.##.##.##.##...
.##.##.##.##...
.###########.##
.###########.##
.##############
.#############.
..###########..
..##########...
...########....
...oooooooo....`,
  baby: `.....#####.....
....#ooooo#....
...#oo#o#oo#...
...#ooooooo#...
...##oo#oo##...
...###ooo###...
..#.#######.#..
..##.#####.##..
..###.###.###..
..####.#.####..
...####.####...
....###.###....
.....##.##.....`,
  heart: `..####...####..
.######.######.
###o###########
##o############
##o############
###############
.#############.
..###########..
...#########...
....#######....
.....#####.....
......###......
.......#.......`,
  lungs: `.......oo.......
.......oo.......
...##..oo..##...
..####.oo.####..
.#####.oo.#####.
.####.oooo.####.
#####oo##oo#####
####oo#..#oo####
######....######
######....######
######....######
#####......#####
.##..........##.`,
  eye: `.....#######.....
...##.......##...
..#...#####...#..
.#...##ooo##...#.
#....#ooooo#....#
#....#oo.oo#....#
#....#ooooo#....#
.#...##ooo##...#.
..#...#####...#..
...##.......##...
.....#######.....`,
  tooth: `..###...###..
.#####.#####.
#############
##o##########
##o##########
#############
.###########.
.###########.
..####.####..
..###...###..
..###...###..
...##...##...
...#.....#...`,
  kidney: `..###.....###..
.#####...#####.
######...######
#######.#######
#####oo.oo#####
####oo...oo####
#####oo.oo#####
######o.o######
######o.o######
.####.o.o.####.
..##..o.o..##..
......o.o......
......ooo......`,
  gut: `.#############.
###############
##...........##
##.###########.
##.############
##...........##
##.############
##.###########.
##.##..........
##.############
##..###########
###..........##
.############o#
..###########o.`,
  needle: `.....######.....
...###....###...
..##........##..
.##..........##.
.#............#.
##............##
#o.............#
.o..............
.o......ooo.....
..o....o...o....
...oooo.....ooo.`,
  wound: `..o...o...o...o..
..o...o...o...o..
..o...o...o...o..
..o...o...o...o..
.###############.
#################
.###############.
..o...o...o...o..
..o...o...o...o..
..o...o...o...o..
..o...o...o...o..`,
  sampler: `##.##.ooooo.#####
##.##.ooooo.#...#
.....#ooooo.#.#.#
##.##.ooooo.#...#
##.##.ooooo.#####
.................
ooooo.##.##.ooooo
o...o..###..ooooo
o.o.o...#...ooooo
o...o..###..ooooo
ooooo.##.##.ooooo`,
  steth: `##.......##....
#.........#....
#.........#....
#.........#....
#.........#....
##.......##....
.##.....##.....
..##...##......
...#####.......
.....#.....ooo.
.....#....oo#oo
.....##...oo#oo
......##...ooo.
.......#####...`,
};
// Which drawing suits a procedure: by its name first, then by its group and its list.
const PICTURE = [
  [/shunt|ventric|hydroceph|CSF|lumbar puncture|tap\b|aspirat|blood|dialysis/i, 'drop'], [/spin|lumbar|cervical disc|discectomy|vertebr|laminect/i, 'spine'], [/aneurysm|arteriov|carotid|vascular|arter|vein|fistula for/i, 'vessel'],
  [/meningocele|encephalocele|newborn|neonat|delivery|caesar|labour|birth|paediatric|congenital|clubfoot/i, 'baby'], [/nerve|carpal|trigger|quervain|hand\b/i, 'hand'], [/burr|cranio|haematoma, |intracranial|skull|ICP|brain|epilep|pituitar|stereotac|tumour, |EEG|seda/i, 'brain'],
  [/toilet|sutur|wound|debride|abscess|lump|excision|laceration|skin|graft|burn|stitches|biops|breast|mastect|hernia/i, 'wound'], [/fract|bone|cast|plaster|splint|traction|fixation|arthro|joint|disloc|amput|sequest|osteo|hip|knee|tendon|limb/i, 'bone'],
  [/chest|thorac|trache|intubat|airway|breath|ventilat|pleur|bronch|spirom|lung/i, 'lungs'], [/heart|cardi|ECG|echo|resuscit|pacem|valve/i, 'heart'], [/catheter|kidney|ureter|bladder|prostat|urethr|renal|cysto|hydrocel|orchi|circumc/i, 'kidney'],
  [/append|laparot|bowel|gut|colo|ulcer|gastr|endosc|chole|liver|haemorrh|procto|anast|abdom/i, 'gut'], [/catarac|glauco|cornea|retina|eye|lid|orbit|squint/i, 'eye'], [/tooth|teeth|dental|extraction|gum|restor|scaling/i, 'tooth'],
];
const NEXTBEST = { ortho: 'bone', neuro: 'brain', gensurg: 'gut', surggastro: 'gut', gastro: 'gut', urology: 'kidney', nephrology: 'kidney', cardiothoracic: 'heart', cardiology: 'heart', critical: 'heart', vascular: 'vessel', interventional: 'vessel', respiratory: 'lungs', emergency: 'lungs', anaesthesia: 'lungs', eye: 'eye', dental: 'tooth', maxfac: 'tooth', obgyn: 'baby', matfetal: 'baby', neonatal: 'baby', paeds: 'baby', paedsurg: 'baby', plastic: 'wound', dermatology: 'wound', haematology: 'drop' };
const pictureOf = (c) => PICTURE.find(([r]) => r.test(c.proc))?.[1] || PICTURE.find(([r]) => r.test(c.group || ''))?.[1] || NEXTBEST[c.list] || 'needle';
const DIGIT = ['.####.|##..##|##..##|##..##|##..##|##..##|##..##|##..##|.####.', '..##..|.###..|####..|..##..|..##..|..##..|..##..|..##..|######', '.####.|##..##|....##|....##|...##.|..##..|.##...|##....|######', '#####.|....##|....##|....##|.####.|....##|....##|....##|#####.', '...##.|..###.|.####.|##.##.|##.##.|######|...##.|...##.|...##.', '######|##....|##....|#####.|....##|....##|....##|##..##|.####.', '.####.|##..##|##....|##....|#####.|##..##|##..##|##..##|.####.', '######|....##|....##|...##.|...##.|..##..|..##..|..##..|..##..', '.####.|##..##|##..##|##..##|.####.|##..##|##..##|##..##|.####.', '.####.|##..##|##..##|##..##|.#####|....##|....##|##..##|.####.'];

/* ---------- a patch ---------- */
// The ground tells the part you took: pale for observed, teal for assisted, amber for performed.
const GROUND = {
  seen: { cloth: '#d5e6e5', weave: '#c3dad9', main: '#0b5058', second: '#c97f00', edge: '#398a91' },
  helped: { cloth: '#0d5a63', weave: '#186a74', main: '#ffffff', second: '#f2a81d', edge: '#f2a81d' },
  did: { cloth: '#f2a81d', weave: '#e2980c', main: '#0b4148', second: '#ffffff', edge: '#0b5058' },
};
// Turns a badge into threads: { w, h, outline, threads: [[colour, path]] }, ten units to a stitch. The same drawing goes on the page and on the shared picture.
const patches = new Map();
function patch(b) {
  const key = [b.ground, b.motif, b.n, b.level, b.shape].join();
  if (patches.has(key)) return patches.get(key);
  const dia = b.shape === 'diamond', W = dia ? 41 : 31, H = dia ? 41 : 35, mx = (W - 1) / 2, my = (H - 1) / 2, cut = 6, g = GROUND[b.ground], at = {}, put = (rows, x0, y0, tone) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') at[`${x0 + i},${y0 + j}`] = ch === 'o' ? g.second : tone; }));
  // How many stitches in from the edge, negative outside.
  const deep = (x, y) => (dia ? Math.floor(mx - Math.abs(x - mx) - Math.abs(y - my)) : Math.min(x, y, W - 1 - x, H - 1 - y, Math.min(x, W - 1 - x) + Math.min(y, H - 1 - y) - cut));
  const digits = [...String(b.n)], num = DIGIT[0].split('|').map((_, r) => digits.map((k) => DIGIT[k].split('|')[r]).join('.')), nw = num[0].length, tone = dia ? g.second : g.main, pic = b.motif ? MOTIF[b.motif].split('\n') : [];
  if (dia) { put(num, Math.round(mx - (nw - 1) / 2), my - 4, tone); [[mx, my - 12], [mx, my + 12]].forEach(([x, y]) => put(['..#..', '.#.#.', '#.#.#', '.#.#.', '..#..'], x - 2, y - 2, g.main)); if (nw < 18) [[mx - 13, my], [mx + 13, my]].forEach(([x, y]) => put(['.#.', '#.#', '.#.'], x - 1, y - 1, g.main)); }
  else { put(pic, Math.round(mx - (Math.max(...pic.map((r) => r.length)) - 1) / 2), 4 + Math.round((14 - pic.length) / 2), g.main); put(num, Math.round(mx - (nw - 1) / 2), 21, b.ground === 'helped' ? g.second : g.main); }
  const thread = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = deep(x, y); if (d < 0) continue;
    // Each level adds stitching inside the edge: none, a broken line, then a whole one.
    const c = d === 0 ? g.edge : at[`${x},${y}`] || (d === 2 && (b.level > 2 || (b.level > 1 && (x + y) % (dia ? 4 : 2) === 0 && (!dia || x % 2 === 0))) ? g.edge : g.weave);
    (thread[c] = thread[c] || []).push(`M${x * 10 + 1.6} ${y * 10 + 1.6}l6.8 6.8m0-6.8l-6.8 6.8`);
  }
  const w = W * 10, h = H * 10, k = cut * 10, outline = dia ? `M${w / 2} -6L${w + 6} ${h / 2}L${w / 2} ${h + 6}L-6 ${h / 2}Z` : `M${k} -3H${w - k}L${w + 3} ${k}V${h - k}L${w - k} ${h + 3}H${k}L-3 ${h - k}V${k}Z`;
  const out = { w, h, cloth: g.cloth, outline, threads: [[g.weave, thread[g.weave]], ...Object.entries(thread).filter(([c]) => c !== g.weave)].map(([c, p]) => [c, p.join('')]) };
  patches.set(key, out); return out;
}
const patchSvg = (b, cls = '') => { const p = patch(b); return `<svg class="sewnbadge ${cls}" viewBox="-8 -8 ${p.w + 16} ${p.h + 16}" aria-hidden="true"><path d="${p.outline}" fill="${p.cloth}" stroke="${p.cloth}" stroke-width="6"/>${p.threads.map(([c, d]) => `<path d="${d}" stroke="${c}" stroke-width="3.1"/>`).join('')}</svg>`; };

/* ---------- what stays earned ---------- */
// Badges follow the cases, but the milestones follow the person's target, rotation and cadre. So each step reached is
// written down: { steps: { line: [numbers] }, past: [{ kind, from, by, name, end, total, dates: { number: date } }] }.
// A step still needs its cases, so deleting them takes the badge away. "past" also holds the present target or rotation.
let kept = { steps: {}, past: [] };
function cleanKept(k) {
  const whole = (v) => Number.isInteger(+v) && +v > 0 && +v <= 5000, out = { steps: {}, past: [] };
  if (!k || typeof k !== 'object') return out;
  Object.entries(k.steps && typeof k.steps === 'object' ? k.steps : {}).slice(0, 3000).forEach(([key, l]) => { if (key !== '__proto__' && Array.isArray(l)) out.steps[key.slice(0, 400)] = [...new Set(l.filter(whole).map(Number))].slice(0, 40); });
  (Array.isArray(k.past) ? k.past : []).slice(0, 60).forEach((p) => {
    if (!p || !isDate(p.from) || !isDate(p.by) || !whole(p.total) || !p.dates || typeof p.dates !== 'object') return;
    const dates = Object.fromEntries(Object.entries(p.dates).filter(([n, d]) => whole(n) && +n <= +p.total && (d === '' || isDate(d))));
    if (Object.keys(dates).length) out.past.push({ kind: String(p.kind).slice(0, 80), from: p.from, by: p.by, name: String(p.name).slice(0, 120), end: whole(p.end) ? +p.end : 0, total: +p.total, dates });
  });
  return out;
}
const courseKind = (c) => (c.unit === 'month' ? `exam ${target.scope}` : `rotation ${department().firms.join()}`);
// The same target or rotation with its dates corrected, not another one.
const sameCourse = (p, c) => !!c && p.kind === courseKind(c) && p.from <= c.by && c.from <= p.by;
function mergeKept(a, b) {
  const steps = { ...a.steps };
  Object.entries(b.steps).forEach(([k, l]) => { steps[k] = [...new Set([...(steps[k] || []), ...l])]; });
  return { steps, past: a.past.concat(b.past.filter((p) => !a.past.some((q) => q.kind === p.kind && q.from <= p.by && p.from <= q.by))) };
}
function keepBadges() {
  if (!me) return;
  const c = course(), next = { steps: { ...kept.steps }, past: kept.past.filter((p) => !sameCourse(p, c)) };
  tracks().forEach((t) => {
    const won = wonIn(t); if (!won.length || t.dates) return;
    if (t.key === 'course') next.past.push({ kind: courseKind(c), from: c.from, by: c.by, name: t.name, end: t.end, total: t.total, dates: Object.fromEntries(won.map((n) => [n, caseOf(t, n)?.date || ''])) });
    else next.steps[t.key] = [...new Set([...(next.steps[t.key] || []), ...won])].sort((a, b) => a - b);
  });
  if (JSON.stringify(next) === JSON.stringify(kept)) return;
  kept = next; Store.set('badges', kept).catch((e) => console.error(e));
}

/* ---------- the milestones ---------- */
const PARTDONE = { seen: ['observed', (c) => c.role === 1], helped: ['assisted', (c) => c.role === 2], did: ['performed', (c) => c.role >= 3] };
// A line of badges: { key, set, name, unit, shape, motif, ground, steps, list, before }. "list" holds the cases that count, oldest first.
function tracks() {
  const small = ['student', 'intern'].includes(me.level), ops = orderly(opsNow()), out = [], add = (t) => { t.before = t.before || 0; t.total = t.before + t.list.length; t.steps = [...new Set([...t.steps, ...(kept.steps[t.key] || []).filter((n) => n <= t.total)])].sort((a, b) => a - b); if (t.total) out.push(t); };
  const c = course(), up = (n) => [...[5, 10, 25, 50, 100, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 4000].filter((x) => x < n && (n < 100 || x > 5) && !(n < 60 && x === 25)), ...(n < 60 ? [20, 30].filter((x) => x < n) : []), n];
  if (c) add({ key: 'course', set: 'Cases', name: c.unit === 'month' ? (target.scope === 'neuro' ? 'Neurosurgery cases' : 'Cases assisted or performed') : `${department().name} rotation`, unit: 'logged', shape: 'diamond', ground: 'helped', steps: up(c.n).concat(kept.past.filter((p) => sameCourse(p, c)).flatMap((p) => Object.keys(p.dates).map(Number)).filter((n) => n <= c.before + c.list.length)), end: c.n, list: orderly(c.list), before: c.before });
  kept.past.forEach((p, i) => { if (!sameCourse(p, c)) add({ key: `past${i}`, set: 'Cases', name: p.name, unit: 'logged', shape: 'diamond', ground: 'helped', steps: Object.keys(p.dates).map(Number), end: p.end, list: [], before: p.total, dates: p.dates }); });
  if (!c || kept.steps.all) add({ key: 'all', set: 'Cases', name: 'All cases', unit: 'logged', shape: 'diamond', ground: 'helped', steps: c ? [] : [10, 25, 50, 100, 250, 500, 1000, 2000], list: orderly(cases) });
  add({ key: 'clerked', set: 'Cases', name: 'Clerkships', unit: 'logged', motif: 'steth', ground: 'seen', steps: small ? [5, 10, 15, 25, 50, 100] : [10, 25, 50, 100, 250], list: orderly(cases.filter((k) => k.kind === 'clerked')) });
  Object.entries(PARTDONE).forEach(([g, [w, f]]) => add({ key: `part-${g}`, set: 'Cases', name: 'All procedures', unit: w, motif: { seen: 'eye', helped: 'hand', did: 'needle' }[g], ground: g, steps: small ? [5, 10, 25, 50, 100, 250] : [10, 25, 50, 100, 250, 500], list: ops.filter(f) }));
  const kinds = new Set(), firsts = ops.filter((k) => !kinds.has(k.proc) && kinds.add(k.proc));
  add({ key: 'range', set: 'Cases', name: 'Different procedures', unit: 'logged', motif: 'sampler', ground: 'helped', steps: [5, 10, 15, 20, 30, 40, 60, 80, 100], list: firsts });
  // One line for each procedure and each part taken in it. An intern's last step is the number the regulations ask for.
  const must = me.level === 'intern' ? needs(cases) : [];
  [...new Set(ops.map(skillKey))].forEach((k) => {
    const all = ops.filter((x) => skillKey(x) === k), p = all[0], need = p.list === 'intern' && must.find((n) => n.name === p.proc && n.group === p.group);
    Object.entries(PARTDONE).forEach(([g, [w, f]]) => { const own = need && g === (need.from >= 3 ? 'did' : 'helped'); add({ key: `${g}|${k}`, set: 'Procedures', name: p.proc, unit: w, motif: pictureOf(p), ground: g, end: own ? need.need : 0, steps: own ? [5, 10].filter((x) => x < need.need).concat(need.need) : small ? [5, 10, 20, 50] : [10, 25, 50, 100], list: own ? all.filter((x) => x.role >= need.from) : all.filter(f) }); });
  });
  return out;
}
const levelOf = (t, n) => Math.min(3, t.steps.indexOf(n) + 1);
// A finished target is sewn on amber.
const face = (t, n) => ({ n, level: levelOf(t, n), shape: t.shape, motif: t.motif, ground: t.shape === 'diamond' && n === t.end ? 'did' : t.ground });
const wonIn = (t) => t.steps.filter((n) => n <= t.total);
const nextIn = (t) => t.steps.find((n) => n > t.total);
const caseOf = (t, n) => (t.dates ? t.dates[n] && { date: t.dates[n], made: 0 } : t.list[n - 1 - t.before]);
const words = (t, n) => (n === t.end ? `All ${n}` : n === t.steps[0] ? `First ${n}` : `${n}`) + (t.unit ? ` ${t.unit}` : '');
const earned = (ts = tracks()) => ts.flatMap((t) => wonIn(t).map((n) => ({ t, n, id: `${t.key}#${n}`, c: caseOf(t, n) }))).sort((a, b) => (b.c?.date || '').localeCompare(a.c?.date || '') || (b.c?.made || 0) - (a.c?.made || 0) || b.n - a.n);
function ahead(ts) {
  const part = (t) => { const n = nextIn(t), was = wonIn(t).pop() || 0; return (t.total - was) / (n - was); }, open = ts.filter(nextIn), first = open.filter((t) => t.shape === 'diamond');
  return [...first, ...open.filter((t) => t.shape !== 'diamond').sort((a, b) => part(b) - part(a))];
}

/* ---------- on screen ---------- */
const nextRow = (t) => { const n = nextIn(t), each = Math.max(1, Math.ceil(n / 15)), left = n - t.total; return `<button class="goal nextup" data-badge="${esc(t.key)}#${n}">${patchSvg(face(t, n), 'unsewn')}<span><span class="line"><b>${esc(t.name)}</b><span>${t.total} of ${n}</span></span>${sew(Math.floor(t.total / each), Math.ceil(n / each))}<span class="mute">${left} more${t.unit === 'logged' ? '' : ` ${t.unit}`} to the ${n} badge</span></span></button>`; };
// The best of each line, with the ones before it as small stitches underneath.
const tile = (t) => { const won = wonIn(t), n = won[won.length - 1]; return `<button class="won" data-badge="${esc(t.key)}#${n}">${patchSvg(face(t, n))}<b>${esc(t.name)}</b><span class="mute">${words(t, n)}</span></button>`; };
function badgesView() {
  const ts = tracks(), all = earned(ts), got = ts.filter((t) => wonIn(t).length), next = ahead(ts).slice(0, 3), newest = all[0], some = (set, sort) => got.filter((t) => t.set === set).sort(sort);
  const top = newest ? `<section class="cloth vis lead"><p class="sum"><b>${all.length}</b> ${all.length === 1 ? 'badge' : 'badges'} earned</p><button class="newest" data-badge="${esc(newest.id)}">${patchSvg(face(newest.t, newest.n))}<span><span class="pace">Newest</span><b>${esc(newest.t.name)}</b><span class="pace">${words(newest.t, newest.n)}${newest.c ? `, ${nice(newest.c.date)}` : ''}</span></span></button></section>`
    : `<section class="cloth vis lead"><p class="sum">Your first badge is close</p><p class="pace">Badges are sewn as you log cases.</p></section>`;
  const cs = some('Cases', () => 0), ps = some('Procedures', (a, b) => wonIn(b).pop() - wonIn(a).pop() || b.total - a.total);
  return top + (next.length ? `<div class="head"><h2>Next to earn</h2></div>${next.map(nextRow).join('')}` : firstCase)
    + (cs.length ? `<div class="head"><h2>Cases</h2></div><div class="wall">${cs.map(tile).join('')}</div>` : '')
    + (ps.length ? `<div class="head"><h2>Procedures</h2></div><p class="mute small keyline"><i style="--c:#c3dad9"></i>Observed <i style="--c:#0d5a63"></i>Assisted <i style="--c:#f2a81d"></i>Performed</p><div class="wall">${ps.map(tile).join('')}</div>` : '');
}
function badgeView() {
  const t = tracks().find((x) => x.key === badgeKey);
  if (!t) return badgesView();
  const n = t.steps.includes(badgeStep) ? badgeStep : wonIn(t).pop() || t.steps[0], has = n <= t.total, c = has && caseOf(t, n), row = t.steps.filter((x) => x <= t.total || x === nextIn(t)).slice(-5);
  badgeStep = n;
  const line = row.length > 1 ? `<div class="steprow" role="group" aria-label="Badges in this line">${row.map((x) => `<button data-badge="${esc(t.key)}#${x}" aria-pressed="${x === n}" aria-label="${x}${x > t.total ? ', not earned yet' : ''}">${patchSvg(face(t, x), x > t.total ? 'unsewn' : '')}</button>`).join('')}</div>` : '', back = `<button class="link back" data-go="badges">${icon('back')}Badges</button>`;
  if (!has) return `${back}<div class="onebadge">${patchSvg(face(t, n), 'unsewn')}<h2>${esc(t.name)}</h2><p class="mute">${n - t.total} more to reach ${words(t, n).toLowerCase()}.</p></div>${line}<button class="main wide" data-go="log">Log a case</button>`;
  const tick = (k, label) => `<label class="onoff"><span>${label}</span><input type="checkbox" data-post="${k}" id="post-${k}" ${post[k] ? 'checked' : ''}><i></i></label>`;
  return `${back}<div class="onebadge"><canvas id="postpic" role="img" aria-label="${esc(`Picture to share: ${t.name}, ${words(t, n)}`)}"></canvas><p class="mute">${c ? `Earned on ${nice(c.date)}` : 'Earned before you used this app'}</p></div>${line}
    <div class="seg" role="group" aria-label="Shape of the picture"><button data-tall="" aria-pressed="${!post.tall}">Post</button><button data-tall="1" aria-pressed="${post.tall}">Story or status</button></div>
    ${tick('name', 'Show my name')}${tick('dare', 'Challenge others')}
    <button class="amber wide" data-sharebadge="1">Share picture</button><p class="under gaps">The picture never shows a patient, a diagnosis, a hospital or a date.</p>`;
}
const badgeEntry = () => { const ts = tracks(), all = earned(ts), seen = new Set(), last = all.filter((b) => !seen.has(b.t.key) && seen.add(b.t.key)).slice(0, 3); return `<h3 class="cap">Badges</h3><button class="shelf" data-go="badges"><span class="three">${last.map((b) => patchSvg(face(b.t, b.n))).join('') || patchSvg({ n: 10, level: 1, shape: 'diamond', ground: 'helped' }, 'unsewn')}</span><span class="line"><b>${all.length ? `${all.length} earned` : 'None yet'}</b><span>See all</span></span></button>`; };
// On the Progress overview: the newest badge and the next one.
function badgeRow() {
  if (!cases.length) return '';
  const ts = tracks(), b = earned(ts)[0], t = ahead(ts)[0], n = t && nextIn(t);
  return `<button class="angle-row badge-row" data-go="badges">${patchSvg(b ? face(b.t, b.n) : face(t, n), b ? '' : 'unsewn')}<span><span class="mute">${b ? 'Newest badge' : 'First badge'}</span><span class="says"><b>${esc((b?.t || t).name)}</b></span><span class="mute">${b ? words(b.t, b.n) : `${n - t.total} to go`}</span>${b && t ? `<span class="mute">${n - t.total} more to your ${n} badge</span>` : ''}</span></button>`;
}

/* ---------- the picture ---------- */
const LINES = { S: 'M146 226C158 264 206 266 256 272C322 280 368 300 368 346C368 390 318 414 256 414C196 414 150 392 134 346', N: 'M400 226C396 136 332 78 252 78C172 78 116 128 116 196C116 214 120 230 128 242L163 226C158 216 156 207 156 196C156 150 196 118 252 118C318 118 370 150 400 226Z' };
async function drawPost(cv, t, n) {
  const W = 1080, H = post.tall ? 1920 : 1350, x = cv.getContext('2d'), p = patch(face(t, n)), mid = W / 2, font = (w, s) => { x.font = `${w} ${s}px Figtree, system-ui, sans-serif`; };
  await Promise.all([400, 600, 800].map((w) => document.fonts.load(`${w} 40px Figtree`))).catch(() => {});
  if (!cv.isConnected) return;
  cv.width = W; cv.height = H; x.lineCap = x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#0b5058'; x.fillRect(0, 0, W, H);
  // Cloth: faint stitches all over, and the kanga hem at the top and bottom.
  const faint = new Path2D(); for (let j = 0; j * 36 < H; j++) for (let i = 0; i * 36 < W; i++) { const a = i * 36 + 12, b = j * 36 + 12; faint.moveTo(a, b); faint.lineTo(a + 12, b + 12); faint.moveTo(a + 12, b); faint.lineTo(a, b + 12); }
  x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 3; x.stroke(faint);
  [0, H - 40].forEach((y) => { x.fillStyle = '#f2a81d'; x.fillRect(0, y, W, 40); x.strokeStyle = x.fillStyle = '#0b5058'; x.lineWidth = 5; for (let i = 0; i < W; i += 80) { x.beginPath(); x.moveTo(i + 13, y + 9); x.lineTo(i + 33, y + 31); x.moveTo(i + 33, y + 9); x.lineTo(i + 13, y + 31); x.stroke(); x.beginPath(); x.moveTo(i + 62, y + 7); x.lineTo(i + 75, y + 20); x.lineTo(i + 62, y + 33); x.lineTo(i + 49, y + 20); x.fill(); } });
  const wrap = (s, w) => s.split(' ').reduce((a, k) => { const l = a[a.length - 1]; if (l && x.measureText(`${l} ${k}`).width > w) a.push(k); else a[a.length - 1] = l ? `${l} ${k}` : k; return a; }, ['']);
  let size = 76, title; do { font(800, size); title = wrap(t.name, 920); size -= 4; } while (title.length > 2 && size > 48); size += 4;
  const who = post.name && me.name, dare = post.dare && nextIn(t) ? `My next stop is ${nextIn(t)}. Sew along with me.` : post.dare ? 'Your turn. Sew along with me.' : '';
  const text = title.length * size * 1.1 + 74 + (who ? 104 : 0), foot = dare ? 250 : 170, room = H - 80 - foot - text - 150, k = Math.min(post.tall ? 1.95 : 1.85, room / p.h, 820 / p.w), ph = p.h * k;
  let y = 40 + Math.max(56, (H - 80 - foot - ph - 60 - text) / 2);
  // The patch, with a soft shadow so that it sits on the cloth.
  x.save(); x.translate(mid - p.w * k / 2, y); x.scale(k, k); const out = new Path2D(p.outline); x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 44; x.shadowOffsetY = 16; x.fillStyle = p.cloth; x.fill(out); x.restore(); x.strokeStyle = p.cloth; x.lineWidth = 6; x.stroke(out); x.lineWidth = 3.1; p.threads.forEach(([c, d]) => { x.strokeStyle = c; x.stroke(new Path2D(d)); }); x.restore();
  y += ph + 60 + size * .8; x.fillStyle = '#fff'; font(800, size); title.forEach((l) => { x.fillText(l, mid, y); y += size * 1.1; });
  font(600, 52); x.fillStyle = '#ffd27d'; x.fillText(words(t, n), mid, y += 8);
  if (who) { font(600, 38); x.fillStyle = '#fff'; x.fillText(me.name.length > 44 ? `${me.name.slice(0, 43)}…` : me.name, mid, y += 74); font(400, 32); x.fillStyle = '#cfe5e5'; x.fillText(levelText(me), mid, y += 44); }
  if (dare) { font(600, 38); x.fillStyle = '#ffd27d'; x.fillText(dare, mid, H - 214); }
  // Name of the app, and where to find it.
  font(800, 34); const word = 'S T I T C H', ww = x.measureText(word).width, left = mid - (ww + 62) / 2, by = H - 124; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(word, left + 62, by);
  x.save(); x.translate(left - 14, by - 46); x.scale(.135, .135); x.strokeStyle = '#f2a81d'; x.lineWidth = 36; x.stroke(new Path2D(LINES.S)); x.fill(new Path2D(LINES.N)); x.restore();
  x.textAlign = 'center'; font(400, 26); x.fillStyle = '#cfe5e5'; x.fillText(`${APP_LINK.replace(/^https:\/\/|\/$/g, '')}${cases.some((c) => c.example) ? '  ·  example data' : ''}`, mid, H - 68);
  // Made ready now, because phones only open the share sheet straight after a tap.
  postFile = null; cv.toBlob((f) => { if (cv.isConnected) postFile = f; }, 'image/png');
}
function badgeDrawn() { const cv = $('postpic'), t = cv && tracks().find((x) => x.key === badgeKey); if (t) drawPost(cv, t, badgeStep).catch((e) => console.error(e)); }
async function shareBadge() {
  const t = tracks().find((x) => x.key === badgeKey);
  if (!t || !postFile) return toast('The picture is still being made. Please try again.');
  const name = `stitch-badge-${badgeStep}.png`, file = new File([postFile], name, { type: 'image/png' }), next = nextIn(t), text = `${t.name}: ${words(t, badgeStep).toLowerCase()}.${post.dare ? ` ${next ? `Next stop, ${next}.` : 'Your turn.'} Keep your own logbook and sew along: ${APP_LINK}` : ''}`;
  if (!inClaude && phone && navigator.canShare?.({ files: [file], text })) { try { await navigator.share({ files: [file], text }); } catch (e) { if (e.name !== 'AbortError') toast('The picture could not be shared.'); } return; }
  try { if (await deliver(postFile, name)) toast('Picture saved'); } catch (e) { console.error(e); toast('The picture was not saved.'); }
}
// Said once, straight after the case that earned it.
function tellBadge(before) {
  const b = earned().filter((x) => !before.has(x.id)).sort((x, y) => (y.t.shape === 'diamond') - (x.t.shape === 'diamond') || (y.t.set === 'Procedures') - (x.t.set === 'Procedures'))[0];
  if (b) toast(`New badge: ${b.t.name}, ${words(b.t, b.n).toLowerCase()}`, 'See it', () => openBadge(b.id));
  return !!b;
}
function openBadge(id) { const i = id.lastIndexOf('#'); badgeKey = id.slice(0, i); badgeStep = +id.slice(i + 1); go('badge'); }
document.addEventListener('click', (e) => {
  const d = e.target.closest('button')?.dataset || {};
  if (d.badge) { const stay = location.hash === '#badge'; openBadge(d.badge); if (stay) scrollTo(0, 0); }
  else if ('tall' in d) { post.tall = !!d.tall; inPlace('[data-tall][aria-pressed=true]'); }
  else if (d.sharebadge) shareBadge();
});
document.addEventListener('change', (e) => { const k = e.target.dataset?.post; if (k) { post[k] = e.target.checked; badgeDrawn(); } });
