// The body: every operation is sewn on the figure where it was done, front and back.
// Where that is comes from the words of the case: the procedure first, and when that does not say it, such as "External fixation", the diagnosis.
// "Left" and "right" in those words are the patient's. Nothing new is asked for and nothing is saved here.

/* ---------- the figure ---------- */
// One hole every 2.2 cm on someone 1.74 m tall. INSIDE says for each row which holes lie inside the figure, from the first to the last, and OUTLINE is its edge in millimetres.
// Both are drawn by figure.py, in the project's design folder.
const HOLE = 2.2, MIDCOL = 16, FIGCOLS = 33, FIGROWS = 78;
const INSIDE = 'fh,ei,dj,dj,dj,ck,dj,dj,ei,ei,ei,dj,ck,am,7p,6q,6q,6q,6q,6q,6q,5r,5r,5r,579npr,57ampr,47amps,46amqs,46blqs,36blqt,36blqt,36blqt,35blrt,35amrt,35amrt,249nsu,249nsu,249nsu,239ntu,238otu,238otu,138otv,138otv,148osv,048osw,039fhntw,9fhn,9fhn,9fhn,9ein,9ein,aeim,aeim,aeim,aeim,aeim,aeim,aeim,aeim,aeim,9ein,9ein,9ein,9ein,aeim,adjm,adjm,adjm,adjm,bdjl,bdjl,bdjl,bdjl,bdjl,ackm,ackm,9ckn,9ckn'.split(',').map((r) => r.match(/../g).map((s) => [parseInt(s[0], 36), parseInt(s[1], 36)]));
const OUTLINE = 'M-12-3l-12 3-15 7-10 7-15 16-12 22-9 37-8 21-1 22 3 11 5 6 8 3 5 6 11 37 2 30-5 15-16 18-24 15-37 19-35 9-25 13-19 18-11 20-4 18-2 56-26 134-6 19-11 23-9 43-14 36-1 50-19 136-23 53-1 22-6 13-13 57-3 4 0 18 6 2 5-1 9-16 2 3-5 36 1 9 6 4 13-4 3 11 4 3 7 0 6-6 3-21 3-4 9 5 7-1 3-3 9-73 6-4 12 10 7-1 4-4 1-8-24-55-2-9 0-27 44-139 18-38 3-33 12-42 4-37 7-26 11-29 9-8 5 4 8 22 22 79 4 26 0 34-4 20-8 21-27 50-11 32-2 13 1 32-4 42 3 72 15 66 14 139-2 39 0 46 2 23-14 57-1 21 5 24 13 41 20 136 0 17-3 36-7 26-6 10-21 23-4 9 0 12 5 10 13 11 19 7 20 2 23-5 12-7 11-13 3-9 0-14-4-27 2-16 7-22 3-18-2-38 13-125 16-71-1-24-7-39 1-17 6-34-1-72 15-132 9-35 6-13 3 4 11 38 16 138-1 72 6 34 1 17-7 39-1 24 16 71 13 125-2 39 3 17 7 22 2 16-4 27 0 14 7 15 13 11 15 6 20 2 18-3 15-6 13-11 5-10 0-12-4-9-21-23-6-10-7-26-3-36 0-17 20-136 13-41 5-24-1-21-14-57 2-23-2-85 14-139 15-66 3-52-4-62 1-32-2-13-11-32-27-50-8-21-4-20 0-34 4-26 28-97 7-8 9 8 11 29 7 26 4 37 12 42 3 33 18 38 44 139 0 27-2 9-24 55 1 8 4 4 7 1 12-10 6 4 9 73 3 3 7 1 9-5 3 4 3 22 5 5 9-1 4-5 2-8 9 4 7-1 3-3 1-9-5-36 2-3 2 2 3 9 4 5 10 0 0-23-3-4-12-53-6-13-1-22-23-53-19-136-1-50-14-36-9-43-11-23-6-19-26-134-2-56-4-18-11-20-15-15-10-7-19-9-30-7-56-29-22-19-6-10-3-11 2-30 11-37 5-6 8-3 4-4 4-13-1-22-8-21-6-28-5-14-10-17-19-19-16-9-12-4z';
// The place a hole belongs to. x is counted from the middle and y from the top of the head, in centimetres.
const along = (y, at, v) => { let i = 1; while (i < at.length - 1 && y > at[i]) i++; return v[i - 1] + (v[i] - v[i - 1]) * (y - at[i - 1]) / (at[i] - at[i - 1]); };
function placeAt(x, y, back) {
  const a = Math.abs(x);
  if (y > 30 && a > along(y, [30, 36, 44, 60, 70, 90, 110], [10, 13.6, 16.2, 17, 17, 19.5, 21])) return y < 43 ? 'shoulder' : y < 86 ? 'arm' : 'hand';
  if (y < (back ? 19 : 9.6)) return 'head';
  if (!back && y < 22.6) return a > 6.9 && y < 17 ? 'ear' : y < 14 ? 'eye' : 'face';
  if (y < 30.5) return back && a < 5 ? 'spine' : 'neck';
  if (back) { if (a < 3.1 || (a < 5 && y > 78 && y < 87)) { if (y < 87) return 'spine'; } if (y < 57) return 'back'; if (y < 77) return 'loin'; if (y < 97) return 'bottom'; }
  else { if (y < 55) return 'chest'; if (y < 79) return 'belly'; if (y < 96 && a < 5.5) return 'pelvis'; if (y < 92 && a < 13 && Math.abs(y - 92 + a) < 4.4) return 'groin'; if (y < 96) return 'hip'; }
  return y < 116 ? 'thigh' : y < 133 ? 'knee' : y < 157 ? 'leg' : 'foot';
}
const HOLES = ['f', 'b'].flatMap((side) => INSIDE.flatMap((row, r) => row.flatMap(([a, b]) => [...Array(b - a + 1)].map((_, i) => { const x = (a + i - MIDCOL) * HOLE, y = (r + .5) * HOLE; return { side, c: a + i, r, x, y, p: placeAt(x, y, side === 'b') }; }))));
const PLACES = { head: 'Head', eye: 'Eyes', ear: 'Ears', face: 'Face and mouth', neck: 'Neck and throat', shoulder: 'Shoulder', arm: 'Arm', hand: 'Hand and wrist', chest: 'Chest', back: 'Back', spine: 'Spine', belly: 'Abdomen', loin: 'Kidneys', groin: 'Groin', pelvis: 'Pelvis', bottom: 'Anus and rectum', hip: 'Hip', thigh: 'Thigh', knee: 'Knee', leg: 'Leg', foot: 'Foot and ankle' };

/* ---------- from words to a place ---------- */
// place, front or back, how far from the middle, how far down, and the words. What is paired, or named left or right, goes to that side.
const WORDS = [
  ['spine', 'b', 0, 27, /anterior cervical|cervical (disc|spin|spond|fract|myel|schw|cord)|\bc[2-7]\s?[/–-]/], ['spine', 'b', 0, 62, /thoracolumbar|burst fracture|\bt1[0-2]\b/], ['spine', 'b', 0, 46, /thoracic (mening|schw|disc|spin|cord|tum|laminec)|removal, spine/],
  ['spine', 'b', 0, 83, /\bsacral|sacrum|caudal|tethered|lumbosacral|myelomening|spina bifida|l5\/s1/], ['spine', 'b', 0, 74, /\bspin(e|al)\b|lumbar|disc(ectomy| prolapse)|vertebr|scolio|costotrans|cauda equina|epidural (an|ster|blo)|labour epidural|intrathecal|l[1-5]\/|laminect/],
  ['hip', 'f', 14.3, 86, /pelvic (ring |ring|)?(inj|frac)|bone marrow|iliac crest/], ['face', 'f', 0, 18, /temporomandib|submandib|nasogastric/],
  ['head', 'b', 3, 14, /posterior fossa|cerebell|medulloblast|occipit|retrosigm|far lateral/], ['head', 'f', 0, 8, /pituit|transsphen|olfactory/], ['head', 'f', 4.4, 6, /\bfrontal|bifrontal|kocher|pterional|supraorb|anterior (communic|fontan)|metopic/], ['head', 'f', 7, 8.5, /\btempor(al|o)|extradural/], ['head', 'b', 4.4, 6, /parietal|keen|parasagit|interhemis/],
  ['head', 'f', 3, 5, /intracran|subdural|skull|crani(o|a)|burr hole|\bicp\b|ventric(?!ular sept)|\bshunt|hydroceph|encephalo|\bbrain|cerebr|glioma|mening(io|it)|epilep|stereota|scalp|head inj|\beeg\b|stroke|electroconv|^aneurysm rep|arteriovenous malf|surgery for (pain|spast)|traumatic brain|seizure/],
  ['eye', 'f', 3.6, 12, /\beye|cornea|catarac|phaco|glauco|trabecul|retina|vitre|squint|ptosis|chalaz|pteryg|conjunct|\borbit|dacryo|tear duct|iridot|capsulot|tonomet|fundosc|refraction|slit lamp|keratopl|eviscer|enucl|trichias/],
  ['ear', 'f', 8.8, 12, /\bears?\b|tympan|mastoid|stape|cochlea|audiom|otoplas|grommet/],
  ['foot', 'f', 10, 166, /\bfoot|clubfoot|\bfeet\b|ankle|malleol|\btoes?\b|achill|calcan|\bheel/], ['hand', 'f', 31, 90, /\bhands?\b|carpal|finger|quervain|\bwrist|metacarp|syndact|scaphoid|thumb|distal radi|extensor tend/],
  ['neck', 'f', 6, 26, /carotid|jugular|cervical (lymph|ade|nod)|branchial|neck diss|parotid/], ['neck', 'f', 0, 25, /thyroid|trach|laryng|\bneck (lump|absc|mass|swell)|thyrogl|cricothyr|goit|pharyn|tonsil|adenoid|intubation|airway|endobronchial tube|oesophageal foreign|fish bone/],
  ['face', 'f', 0, 14.6, /\bnos(e|es)\b|nasal|sinus surg|septopl|turbin|epistax|polypect.*nas/], ['face', 'f', 3.5, 18, /\bjaw|mandib|maxill|midface|facial|\bface\b|cleft|\btooth|teeth|dental|\bgums?\b|\boral|mouth|\blips?\b|palate|zygom|denture|filling|root canal|crown|pulpot|orthodont|scaling|fluorid|fissure seal|apicect|socket|orthogn|tongue|space maint/],
  ['shoulder', 'f', 17.8, 37, /shoulder|clavic|axill|scapul|rotator|brachial|deltoid/], ['chest', 'f', 8, 44, /breast|mastect|mammo/], ['chest', 'f', 13, 50, /chest tube|haemothor|pneumothor|pleur|thoracos|empyema/],
  ['chest', 'f', 3.4, 46, /\bheart|cardi(ac|o(p|v|g|t))|coronar|valve|valvulo|septal def|ductus|fallot|pacem|pacing|defibrill|pericard|sternot|\becg\b|echocard|holter|electrophys|stress test|myocard|resuscitation/], ['chest', 'f', 7, 46, /\blungs?\b|thoraco?t|\bchest|bronch|lobect|pneumon|mediast|decortic|spiromet|ventilation|\bcpap|oesophag(ec|osc)|oesophageal (at|dil|st)|surfactant|diaphragm|\brib/],
  ['loin', 'b', 8, 66, /kidney|neph|renal|pyelo|ureter(osc|ic stent)|open stone|urogram|wilms|haemodial/], ['bottom', 'b', 0, 92, /\banal\b|\banus|anorect|haemorrhoid|proctosc|rectal|rectum|fistulot|sphincterot|sigmoidosc|colonosc|polypect|perianal|barium enema|anterior resection/], ['bottom', 'b', 8, 91, /glute|buttock|pressure sore/],
  ['belly', 'f', -7.5, 75, /append|right iliac/], ['belly', 'f', -6, 59, /cholecyst|gallst|gallbl|biliar|bile|\bliver|hepat|pyloromy|ercp/], ['belly', 'f', 8, 59, /splen/], ['belly', 'f', 0, 58, /gastr|stomach|peptic|duoden|pancrea|fundoplic|upper gi|varice|bleeding ulcer|barium (sw|meal)/], ['belly', 'f', 7.5, 73, /colosto|sigmoid|left iliac/],
  ['groin', 'f', 9, 84, /inguin|\bgroin|femoral her|herniotomy|strangulated her|orchidop|femoral (or|vein|art|line)|ivc filter|angiograph|angioplast|embolis/],
  ['pelvis', 'f', 0, 83, /prostat|bladder|urethr|urinary|cystosc|cystect|vesic|suprapub|hypospad|circumcis|paraphim|penis|vasect|scrot|testic|testis|orchi|hydrocel|varicocel|deliver|labour|caesar|\buter|hyster|vagin|cervi(x|cal)|pap smear|ovar|\btub(al|es)|ectopic|pelvi|dilatation and|manual vac|episiot|perineal|partum|degree tear|ureteric reimp|iucd|colposc|endomet|myomect|bartholin|placent|f(o)?etal|trimester|amnio|chorionic|cephalic|obstetric|b-lynch|sling|pessary|sacrocolp|urodyn|dye test/],
  ['belly', 'f', 0, 69, /abdom|laparo|colect|bowel|intestin|umbilic|incisional her|ascit|periton|volvul|intussus|hirschsp|pull-through|gastrosch|omphal|malrot|ladd|hernia|splanch|aortic aneu|neuroblastoma/],
  ['hip', 'f', 14.3, 86, /\bhips?\b|neck of (the )?femur|arthropl|acetab|capital fem/], ['thigh', 'f', 9, 105, /femur|femoral|thigh|sciatic/], ['knee', 'f', 9, 124, /\bknees?\b|menisc|\bacl\b|patell|tibial plat/], ['leg', 'f', 9.6, 143, /tibia|fibul|\blegs?\b|\bcalf|lower limb|compartment|varicose|poplite|\bshin/],
  ['arm', 'f', 20.6, 50, /humer|upper arm/], ['arm', 'f', 24.6, 63, /elbow|ulnar|olecr|cubital/], ['arm', 'f', 26.6, 75, /forearm|both-bone|radius|radial|arteriovenous (f|g)|upper limb|\barms?\b|venepunct|cannulat|arterial (blood|line)|venesect|blood transf/], ['back', 'b', 8, 45, /\bback\b/],
  // Only when nothing else in the case says where it was
  ['knee', 'f', 9, 124, /arthroscop|arthrotomy|joint (asp|inj)/], ['foot', 'f', 10, 166, /diabetic/], ['leg', 'f', 9.6, 143, /limb lengthen|amputation|skin graft|osteomyel|sequestr/],
];
const LATE = 3, SAYS = new Map(); // the last three are guesses, used after the diagnosis
const fits = (text, from = 0, to = WORDS.length, place) => { const t = String(text || '').toLowerCase(); return t && WORDS.slice(from, to).find((w) => (!place || w[0] === place) && w[4].test(t)); };
function spotOf(c) {
  const key = [c.proc, c.approach, c.dx, c.ind].join('|'); if (SAYS.has(key)) return SAYS.get(key);
  const sure = WORDS.length - LATE; let w = fits(c.proc, 0, sure);
  if (w) w = fits(c.approach, 0, sure, w[0]) || fits(c.dx, 0, sure, w[0]) || w; // "CSF shunt insertion" is on the head, "Frontal (Kocher)" says where
  else w = fits(c.dx, 0, sure) || fits(c.ind, 0, sure) || fits(c.proc, sure) || fits(c.dx, sure) || fits(c.group, 0, sure);
  const said = `${c.dx} ${c.approach || ''} ${c.proc}`.match(/\b(left|right)\b/i)?.[1].toLowerCase() || '', out = w ? { p: w[0], side: w[1], x: w[2], y: w[3], said } : null;
  SAYS.set(key, out); return out;
}
// Which hole each operation is sewn in: the free one nearest to where it was done, in the order they were done, so that nothing moves when a date is chosen.
// When a place has more operations than holes, one stitch stands for a few of them, everywhere on the figure.
const TWOSIDED = /^(head|neck)$/, homeSide = (p) => (/^(spine|loin|back|bottom)$/.test(p) ? 'b' : 'f');
function sewBody(list, cloth = HOLES) {
  const at = list.map((c) => [c, spotOf(c)]).filter((x) => x[1]), n = {}, room = {}, turn = {}; at.forEach(([, s]) => { n[s.p] = (n[s.p] || 0) + 1; }); cloth.forEach((h) => { if (TWOSIDED.test(h.p) || h.side === homeSide(h.p)) room[h.p] = (room[h.p] || 0) + 1; });
  const each = Math.max(1, ...Object.keys(n).map((p) => Math.ceil(n[p] / (room[p] * .92)))), free = new Map(Object.keys(n).map((p) => [p, cloth.filter((h) => h.p === p)])), open = new Map(), marks = [];
  at.forEach(([c, s]) => {
    const id = [s.p, s.side, s.x, s.y, s.said].join(), m = open.get(id); if (m && m.list.length < each) { m.list.push(c); return; }
    let x = s.x; if (s.said) x = (s.said === 'left' ? 1 : -1) * (s.side === 'b' ? -1 : 1) * Math.max(Math.abs(x), 3); else if (x > 3 && !/^(chest|belly)$/.test(s.p)) { turn[id] = -(turn[id] || -1); x *= turn[id]; }
    const holes = free.get(s.p); let best = -1, far = 1e9; holes.forEach((h, i) => { const d = (h.x - x) ** 2 + (h.y - s.y) ** 2 + (h.side === s.side ? 0 : 4000); if (d < far) { far = d; best = i; } });
    if (best < 0) { marks.filter((k) => k.p === s.p).pop()?.list.push(c); return; }
    const k = { ...holes.splice(best, 1)[0], list: [c] }; open.set(id, k); marks.push(k);
  });
  return { marks, each, n, none: list.length - at.length };
}
const inPlaceOf = (p, l) => l.filter((c) => spotOf(c)?.p === p);

/* ---------- drawing it ---------- */
const DRAWN = {}; // for each figure on the page, where its holes are and which place each belongs to
const outlineAt = (x, y, k) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(k / 10).toFixed(5)})" d="${OUTLINE}"/>`; // k is how long a centimetre is
const holesAt = (l, w, cls = '') => `<path class="holes ${cls}" style="stroke-width:${w.toFixed(2)}" d="${l.map((h) => `M${h.X} ${h.Y}h0`).join('')}"/>`;
const sewnAt = (marks, S, pick = '') => `<g class="sewn" style="stroke-width:${Math.max(1.1, Math.min(3, S * .2)).toFixed(2)}">${marks.map((m) => cross(m.X, m.Y, `${doneSelf(m.list) * 2 >= m.list.length ? 'op' : 'cl'}${pick && m.p !== pick ? ' off' : ''}`, +(S * .3).toFixed(2))).join('')}</g>`;
const sideName = (x, y, side) => `<text class="sidename" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${side === 'f' ? 'Front' : 'Back'}</text>`;
// The whole figure twice. S is the distance between two holes, in the units of the picture.
function wholeBody(id, list, S, x0, x1, y0, pick = '') {
  const put = (h) => ({ ...h, X: +((h.side === 'f' ? x0 : x1) + (h.c + .5) * S).toFixed(1), Y: +(y0 + (h.r + .5) * S).toFixed(1) }), holes = HOLES.map(put), sewn = sewBody(list, holes), mid = (MIDCOL + .5) * S; DRAWN[id] = { holes, near: S * 3.2 };
  return { ...sewn, S, x0, x1, body: `<g class="edge">${[x0, x1].map((x) => outlineAt(x + mid, y0, S / HOLE)).join('')}</g>${holesAt(holes, S * .26)}${pick ? holesAt(holes.filter((h) => h.p === pick), S * .36, 'lit') : ''}${sewnAt(sewn.marks, S, pick)}${[['f', x0], ['b', x1]].map(([s, x]) => sideName(x + mid, y0 + FIGROWS * S + 18, s)).join('')}` };
}
// One place, closer: the holes are finer there, so that as far as possible each operation has a stitch of its own.
let edgePoints = null;
function insideEdge(x, y) {
  if (!edgePoints) { const v = OUTLINE.match(/-?\d+/g).map(Number); let a = 0, b = 0; edgePoints = []; for (let i = 0; i < v.length; i += 2) edgePoints.push([(a += v[i]) / 10, (b += v[i + 1]) / 10]); }
  let on = false; for (let i = 0, j = edgePoints.length - 1; i < edgePoints.length; j = i++) { const [xi, yi] = edgePoints[i], [xj, yj] = edgePoints[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) on = !on; } return on;
}
function nearBody(id, list, p, W, tall) {
  const sides = TWOSIDED.test(p) ? ['f', 'b'] : [homeSide(p)], of = HOLES.filter((h) => h.p === p && sides.includes(h.side)), reach = Math.max(...of.map((h) => Math.abs(h.x))) + 4, top = Math.max(-1, Math.min(...of.map((h) => h.y)) - 6), end = Math.min(FIGROWS * HOLE + 1, Math.max(...of.map((h) => h.y)) + 6);
  const gap = sides.length > 1 ? 18 : 0, room = (W - gap) / sides.length, cm = Math.min(room / reach / 2, tall / (end - top), CHART.big ? 15 : 10), H = (end - top) * cm, wide1 = Math.min(room, Math.max(reach * 2 * cm, 200)), left = (W - wide1 * sides.length - gap) / 2, mid = (i) => left + wide1 / 2 + i * (wide1 + gap), half = wide1 / 2 / cm; let holes, sewn, q;
  for (const k of [1, 2, 3]) {
    q = HOLE / k; holes = []; sides.forEach((side, i) => { for (let r = Math.floor(top / q); (r + .5) * q < end; r++) for (let c = -Math.floor(half / q); c * q <= half; c++) { const x = c * q, y = (r + .5) * q; if (y > top && insideEdge(x - .5, y) && insideEdge(x + .5, y) && insideEdge(x, y - .5) && insideEdge(x, y + .5)) holes.push({ side, x, y, p: placeAt(x, y, side === 'b'), X: +(mid(i) + x * cm).toFixed(1), Y: +((y - top) * cm).toFixed(1) }); } });
    sewn = sewBody(list, holes.filter((h) => h.p === p)); if ((sewn.each === 1 && q * cm < 15) || q * cm < 9) break;
  }
  const S = q * cm; DRAWN[id] = { holes, near: 26 };
  return { ...sewn, H, body: `<defs><linearGradient id="${id}fade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${top > 0 ? '#000' : '#fff'}"/><stop offset=".14" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="${end < FIGROWS * HOLE ? '#000' : '#fff'}"/></linearGradient><mask id="${id}mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H.toFixed(1)}"><rect width="${W}" height="${H.toFixed(1)}" fill="url(#${id}fade)" stroke="none"/></mask></defs><g class="closer" mask="url(#${id}mask)">${sides.map((_, i) => `<svg x="${(mid(i) - wide1 / 2).toFixed(1)}" y="0" width="${wide1.toFixed(1)}" height="${H.toFixed(1)}" viewBox="0 0 ${wide1.toFixed(1)} ${H.toFixed(1)}"><g class="edge">${outlineAt(wide1 / 2, -top * cm, cm)}</g></svg>`).join('')}${holesAt(holes.filter((h) => h.p !== p), Math.min(2, S * .2))}${holesAt(holes.filter((h) => h.p === p), Math.min(2.6, S * .28), 'lit')}</g>${sewnAt(sewn.marks, S)}${gap ? sides.map((s, i) => sideName(mid(i), H + 18, s)).join('') : ''}` };
}
// On a computer's overview the body has the first column, with its busiest places under it.
function bodyCard(W) {
  const ops = bodyOps(), S = +Math.min(4.9, W / (FIGCOLS * 2 + 1.5)).toFixed(3), b = wholeBody('bodycard', ops, S, 0, +(S * (FIGCOLS + 1.5)).toFixed(1), 2), order = Object.keys(b.n).sort((x, y) => b.n[y] - b.n[x]).slice(0, 5), all = ops.length - b.none;
  return `<section class="angle vis bodycard"><h2><button data-angle="body">${plainName('body')}${icon('next')}</button></h2><p class="says">${all ? `<b>${b.n[order[0]]}</b> of ${pl(all, 'procedure')} ${onPlace(order[0])}` : 'Nothing on the body yet'}</p><svg class="figure" id="bodycard"${stands('body', b.marks.map((m) => m.list))} viewBox="0 0 ${Math.ceil(S * (FIGCOLS * 2 + 1.5))} ${Math.ceil(FIGROWS * S + 6)}" aria-hidden="true">${b.body.replace(/<text class="sidename".*?<\/text>/g, '')}</svg><div>${order.map((p) => `<button class="skill pick1" data-spot="${p}"><b>${PLACES[p]}</b><span>${b.n[p]}</span></button>`).join('')}</div></section>`;
}
// The small one beside its line on the overview: a dot for every stitch.
function bodyMini() {
  const S = 1.08, { marks } = sewBody(bodyOps()), x = (m) => (m.side === 'f' ? 0 : 40) + (m.c + .5) * S, at = (own) => marks.filter((m) => m.list.some((c) => c.role >= 3) === own).map((m) => `M${x(m).toFixed(1)} ${((m.r + .5) * S).toFixed(1)}h0`).join('');
  return `<svg class="mini figure" viewBox="0 0 76 86" width="76" height="86" aria-hidden="true"><g class="edge">${[0, 40].map((l) => outlineAt(l + (MIDCOL + .5) * S, 0, S / HOLE)).join('')}</g><path class="dot cl" d="${at(false)}"/><path class="dot op" d="${at(true)}"/></svg>`;
}
// Which place a finger or a pointer is on. A little beside the figure still counts, because a hand is small.
function placeUnder(svg, e) {
  const d = DRAWN[svg.id], b = svg.getBoundingClientRect(), v = svg.viewBox.baseVal, x = (e.clientX - b.left) / b.width * v.width, y = (e.clientY - b.top) / b.height * v.height; let best = '', far = d.near ** 2;
  d.holes.forEach((h) => { const k = (h.X - x) ** 2 + (h.Y - y) ** 2; if (k < far) { far = k; best = h.p; } });
  return best;
}

/* ---------- its page in Progress ---------- */
let bodyPick = '', bodyUntil = '', bodyMarks = []; // the place that is open, the last day that is shown ('' is today), and the stitches on the page
const bodyOps = () => orderly(opsNow());
const thePlace = (p) => `the ${PLACES[p].toLowerCase()}`, onPlace = (p) => `${/^(belly|chest|eye|ear|pelvis|groin|bottom)$/.test(p) ? 'in' : 'on'} ${thePlace(p)}`;
// The operations on this person's own list that are done at a place.
function listAt(p) {
  const key = me.level === 'intern' ? 'intern' : specOf(me.field) || specOf(me.rotation) || 'general', seen = new Set();
  return LISTS[key].groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.name, list: key }))).filter((i) => !seen.has(i.name) && seen.add(i.name) && spotOf({ proc: i.name })?.p === p);
}
const agoText = (d) => { const n = between(d, day()); return n < 1 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : `${Math.round(n / 30.4)} months ago`; };
const byOp = (l) => [...l.reduce((m, c) => m.set(skillKey(c), [...(m.get(skillKey(c)) || []), c]), new Map())].sort((a, b) => b[1].length - a[1].length);
const opRows = (l, most = 99) => byOp(l).slice(0, most).map(([k, x]) => `<button class="skill pick1" data-skill="${esc(k)}"><b>${esc(x[0].proc)}</b><span>${x.length}</span></button>`).join('');
function bodyView() {
  const all = bodyOps(), { each: whole, n, none } = sewBody(all), placed = all.length - none, order = Object.keys(n).sort((a, b) => n[b] - n[a]), first = all[0]?.date || day(), big = CHART.big;
  const empty = Object.keys(PLACES).filter((p) => !n[p] && listAt(p).length), pick = n[bodyPick] || empty.includes(bodyPick) ? bodyPick : '', top = order[0];
  if (!placed) return cloth('No operations on the body yet', 'Each one you log is sewn where it was done.', bodyPicture([], '', {}, []).svg) + firstCase;
  const l = pick ? inPlaceOf(pick, all) : [], own = doneSelf(l), todo = pick ? listAt(pick).filter((i) => !all.some((c) => c.proc === i.name)) : [], most = n[top], pic = bodyPicture(pick ? l : all, pick, n, empty);
  const sum = !pick ? `<b>${n[top]}</b> of ${pl(placed, 'procedure')} ${onPlace(top)}` : l.length ? `<b>${l.length}</b> ${onPlace(pick)}` : `Nothing ${onPlace(pick)} yet`;
  const next = order[1], sub = !pick ? `${next ? `Then ${n[next]} ${onPlace(next)}. ` : ''}<span class="hint">${big || wide() ? 'Choose' : 'Touch'} a place to look closer.</span>` : l.length ? `You did ${own === l.length ? (own === 1 ? 'it' : 'all of them') : own || 'none'} yourself. The last was ${agoText(l[l.length - 1].date)}.` : `${pl(todo.length, 'operation')} on your list ${todo.length === 1 ? 'is' : 'are'} done there.`;
  const days = between(first, day()), slider = days > 20 && (!pick || l.length) ? `<div class="since"><input type="range" id="until" min="0" max="${days}" value="${bodyUntil ? between(first, bodyUntil) : days}" data-from="${first}" aria-label="Show the body as it was on an earlier day"><p><span>${nice(first)}</span><b id="untilsay" role="status"></b><span>Today</span></p></div>` : '';
  const placeRow = (p) => `<button class="skill spot" data-spot="${p}" aria-pressed="${p === pick}"><b>${PLACES[p]}</b>${n[p] ? `<svg class="sew op" viewBox="0 0 120 12" width="120" height="12" aria-hidden="true">${[...Array(Math.max(1, Math.round(n[p] / most * 10)))].map((_, i) => cross(114 - i * 12, 6, '', 3.6)).join('')}</svg><span>${n[p]}</span>` : '<span class="mute">not yet</span>'}</button>`;
  const places = `<div class="head"><h2>${pick ? 'Other places' : 'Every place'}</h2></div><div class="spots">${[...order, ...empty].filter((p) => p !== pick).map(placeRow).join('')}</div>${none && !pick ? `<p class="mute small">${none === 1 ? 'One procedure has' : `${none} procedures have`} no single place on the body.</p>` : ''}`;
  const here = pick ? `${l.length ? `<div class="head"><h2>${big || l.length ? 'What you did there' : ''}</h2></div>${opRows(l)}` : ''}${todo.length ? `<div class="head"><h2>${l.length ? 'Not done yet' : 'On your list'}</h2></div><div class="items">${todo.map((i) => `<p class="none"><svg class="sew op" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="2.2"/></svg><span>${esc(i.name)}</span></p>`).join('')}</div>` : ''}` : '';
  const tops = big && !pick ? order.slice(0, 2).map((p) => `<div class="head"><h2>Most ${onPlace(p)}</h2></div>${opRows(inPlaceOf(p, all), 7)}`).join('') : '';
  return cloth(sum, sub, `${pick ? `<button class="whole" data-spot="">${icon('back')}Whole body</button>` : ''}${pic.svg}${slider}${l.length || !pick ? `<div class="legend"><span><svg viewBox="0 0 12 12">${cross(6, 6, 'op')}</svg>Done yourself</span><span><svg viewBox="0 0 12 12">${cross(6, 6, 'cl')}</svg>Assisted or observed</span>${pic.each > 1 ? `<span>One stitch is about ${pic.each}</span>` : ''}</div>` : ''}`) + here + places + tops;
}
// On a phone the two figures fill the page. On a computer a thread runs from every place to its name, as in an atlas.
function bodyPicture(list, pick, n, empty) {
  const W = CHART.w, big = CHART.big, say = `Front and back of the body. ${Object.keys(n).map((p) => `${PLACES[p]} ${n[p]}`).join(', ')}`;
  const made = (b, H, cls = '') => { bodyMarks = b.marks; return { each: b.each, svg: `<svg class="figure ${cls}" id="figure"${stands('body', b.marks.map((m) => m.list))} viewBox="0 0 ${W} ${Math.ceil(H)}" ${cls === 'plate' ? 'role="group" aria-label="Front and back of the body"' : `role="img" aria-label="${pick ? `${PLACES[pick]}, ${list.length} done there` : say}"`}>${b.body}` }; };
  if (pick) { const b = nearBody('figure', list, pick, W, big ? 430 : 330), r = made(b, b.H + 26, 'near'); r.svg += '</svg>'; return r; }
  if (!big || W < 850) { const S = +Math.min(big ? 6.2 : 5.5, W / (FIGCOLS * 2 + 1.5)).toFixed(3), x0 = +((W - S * (FIGCOLS * 2 + 1.5)) / 2).toFixed(1), b = wholeBody('figure', list, S, x0, +(x0 + S * (FIGCOLS + 1.5)).toFixed(1), 3), r = made(b, FIGROWS * S + 27); r.svg += '</svg>'; return r; }
  const S = 6.2, gap = 46, fw = FIGCOLS * S, H = Math.ceil(FIGROWS * S + 30), low = H - 40, x0 = Math.round(W / 2 - fw - gap / 2), x1 = Math.round(W / 2 + gap / 2), b = wholeBody('figure', list, S, x0, x1, 4), r = made(b, H, 'plate'), names = [...Object.keys(n), ...empty], holes = DRAWN.figure.holes;
  ['f', 'b'].forEach((side) => {
    const front = side === 'f', l = names.filter((p) => homeSide(p) === side).map((p) => { const m = b.marks.filter((k) => k.p === p && k.side === side), hs = m.length ? m : holes.filter((h) => h.p === p && h.side === side), y = hs.reduce((a, h) => a + h.Y, 0) / hs.length, off = (h) => Math.abs(h.Y - y) * 1.5 + (front ? h.X : -h.X) * .8, a = hs.reduce((a, h) => (off(h) < off(a) ? h : a)); return { p, a: m.length ? { X: +(a.X + (front ? -1 : 1) * S * .8).toFixed(1), Y: a.Y } : a }; }).sort((s, t) => s.a.Y - t.a.Y);
    const step = Math.min(38, low / Math.max(1, l.length)); let last = -99; l.forEach((t) => { t.y = last = Math.max(t.a.Y, last + step); }); for (let i = l.length - 1, lim = low; i >= 0; i--) { l[i].y = Math.min(l[i].y, lim); lim = l[i].y - step; }
    const edge = front ? x0 - 54 : x1 + fw + 54;
    r.svg += l.map(({ p, a, y }) => { const bend = front ? Math.min(edge + 40, a.X - 6) : Math.max(edge - 40, a.X + 6), no = `<tspan class="no"${front ? '' : ' dx="9"'}>${n[p] || 'not yet'}</tspan>`, name = `<tspan${front ? ' dx="9"' : ''}>${PLACES[p]}</tspan>`; return `<g class="tag ${n[p] ? '' : 'nil'}" data-spot="${p}" role="button" tabindex="0" aria-label="${PLACES[p]}, ${n[p] || 'not yet'}"><rect x="${front ? edge - 210 : edge}" y="${(y - 17).toFixed(1)}" width="210" height="34"/><path d="M${edge} ${y.toFixed(1)}H${bend.toFixed(1)}L${a.X} ${a.Y}"/><circle cx="${a.X}" cy="${a.Y}" r="2.6"/><text x="${front ? edge - 10 : edge + 10}" y="${(y + 5.5).toFixed(1)}" class="${front ? 'end' : ''}">${front ? no + name : name + no}</text></g>`; }).join('');
  });
  r.svg += '</svg>'; return r;
}
// The line of time under the figure: the stitches of later operations are taken out again.
function bodyTime(t) {
  const d = addDays(t.dataset.from, +t.value), now = +t.value >= +t.max, n = bodyMarks.reduce((a, m) => a + m.list.filter((c) => c.date <= d).length, 0); bodyUntil = now ? '' : d;
  $('figure').querySelectorAll('.sewn path').forEach((p, i) => p.classList.toggle('later', !now && bodyMarks[i].list[0].date > d));
  $('untilsay').textContent = now ? '' : `${nice(d)}, ${n} done`; t.style.setProperty('--till', `${+t.value / +t.max * 100}%`); t.setAttribute('aria-valuetext', `${nice(d)}, ${n} operations`);
}
const bodyDrawn = () => { const t = $('until'); if (t) bodyTime(t); };
function openSpot(p, from) {
  bodyPick = p; if (angle !== 'body') { angle = 'body'; bodyUntil = ''; return show(); } const row = from?.matches('.spot'); inPlace(row || !from ? '' : p ? '.whole' : ''); if (row) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
document.addEventListener('input', (e) => { if (e.target.id === 'until') bodyTime(e.target); });
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-spot]'), f = e.target.closest('#figure,#bodycard');
  if (t) return openSpot(t.dataset.spot, t);
  if (f) { const p = placeUnder(f, e); if (p !== bodyPick) openSpot(p); }
});
document.addEventListener('keydown', (e) => { const t = e.target.closest?.('g[data-spot]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openSpot(t.dataset.spot, t); } });

/* ---------- pointing to the place when choosing a procedure ---------- */
let pointed = '', pointHeld = '', pointing = false; // the place under the finger or the pointer, the one a click kept on a computer, and whether the phone shows the figure now
const smallFigure = () => `<svg class="tiny figure" viewBox="0 0 36 44" aria-hidden="true"><g class="edge">${outlineAt(18, 1, .245)}</g></svg>`;
function whereFigure(W, tall) {
  const S = +Math.min(W / (FIGCOLS * 2 + 1.5), tall / FIGROWS).toFixed(3), x0 = +((W - S * (FIGCOLS * 2 + 1.5)) / 2).toFixed(1), b = wholeBody('where', [], S, x0, +(x0 + S * (FIGCOLS + 1.5)).toFixed(1), 2);
  return `<svg class="figure" id="where" viewBox="0 0 ${W} ${Math.ceil(FIGROWS * S + 24)}" role="img" aria-label="Front and back of the body, to point to a place">${b.body}<path class="holes lit" style="stroke-width:${(S * .42).toFixed(2)}" d=""/></svg>`;
}
function lightUp() {
  const w = $('where'), say = $('wheresay'); if (!w) return;
  w.lastElementChild.setAttribute('d', pointed ? DRAWN.where.holes.filter((h) => h.p === pointed).map((h) => `M${h.X} ${h.Y}h0`).join('') : ''); say.textContent = pointed ? PLACES[pointed] : say.dataset.idle; say.className = pointed ? 'on' : '';
}
// The procedures done at the place, this person's own lists first. What is not tied to one place, such as external fixation, comes after them.
function pointedList({ parts, seen, rest }, item) {
  const own = parts.flatMap((s) => s.groups.flatMap((g) => g.items.map((p) => ({ ...p, sub: p.at.startsWith('intern.') ? p.g : s.title })))), at = (p) => spotOf({ proc: p.name })?.p, here = own.filter((p) => at(p) === pointed), any = own.filter((p) => !at(p) && p.sub === parts[0].title), others = new Set(seen);
  const more = rest.flatMap((f) => LISTS[f.key].groups.flatMap((g, gi) => g.items.map((p, i) => ({ name: p.name, at: `${f.key}.${gi}.${i}`, g: g.name, sub: f.name })))).filter((p) => at(p) === pointed && !others.has(p.name) && others.add(p.name));
  const list = (l, t, sub) => (l.length ? card(l.map((p) => item(p, sub ? p.sub : '')).join(''), t) : '');
  return list(here, wide() ? PLACES[pointed] : '') + list(any, 'On any part of the body') + list(more, 'In other specialties', true);
}
function pointTo(p, hold = false) { if (hold) pointHeld = p; if (p === pointed && !hold) return; pointed = p; lightUp(); if (wide()) { combo(true); } }
// On a phone the figure takes the place of the list while the finger looks for the place, and makes way when it is lifted.
const pointRow = () => `<button class="point" data-point="${pointed ? 'again' : 'start'}">${smallFigure()}<span><b>${pointed ? PLACES[pointed] : 'Point to the place'}</b><span class="mute">${pointed ? 'Point somewhere else' : 'See what is done there'}</span></span>${icon('next')}</button>${pointed ? '<button class="link" data-point="off">Show every procedure</button>' : ''}`;
const pointPage = () => `<p id="wheresay" role="status" data-idle="Slide to the place, then let go">Slide to the place, then let go</p>${whereFigure(Math.min(520, innerWidth - 32), Math.max(260, innerHeight - 300))}<button class="link wide" data-point="off">Show the list instead</button>`;
document.addEventListener('click', (e) => { const p = e.target.closest('[data-point]')?.dataset.point; if (!p) return; pointing = p !== 'off'; pointed = ''; drawPicker(''); $('psearch').value = ''; $('picker').scrollTop = 0; });
let pointer = null;
const overWhere = (e) => { const w = $('where'); if (!w) return ''; const b = w.getBoundingClientRect(); return e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom ? '' : placeUnder(w, e); };
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#where')) return; pointer = e.pointerId; if (!wide()) { e.target.setPointerCapture?.(e.pointerId); pointTo(overWhere(e)); } });
document.addEventListener('pointermove', (e) => { const on = e.target.closest?.('#where'); if (wide() ? on && !pointHeld : pointer === e.pointerId) pointTo(overWhere(e)); });
document.addEventListener('pointerup', (e) => {
  if (pointer !== e.pointerId) return; pointer = null; const p = overWhere(e);
  if (wide()) { if (e.target.closest('#where')) pointTo(p === pointHeld ? '' : p, true); return; }
  if (p) { pointed = p; pointing = false; drawPicker(''); $('picker').scrollTop = 0; } else pointTo('');
});
document.addEventListener('pointercancel', () => { pointer = null; });
document.addEventListener('pointerout', (e) => { if (wide() && !pointHeld && e.target.closest?.('#where') && !e.relatedTarget?.closest?.('#pop')) pointTo(''); });
document.addEventListener('mousedown', (e) => { if (e.target.closest('#whereside')) e.preventDefault(); });
