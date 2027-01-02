// A recap to share: the last shift, week or month, sewn as one thread with a stitch for each case.
// Like a badge, it can be put on cloth, on a photo of the person's own, or on nothing, to paste over a story.
// It never holds a patient, a diagnosis, a hospital or a date. A chosen photo is only drawn here: it is not saved or sent.
let recap = { span: 'week', title: '', hide: new Set(), from: '' }, photo = null;
const GROUNDS = [['cloth', 'Cloth'], ['photo', 'My photo'], ['clear', 'Sticker']];
const SPANS = { day: ['Last shift', 'shift'], week: ['Last 7 days', 'week'], month: ['This month', 'month'], year: ['Year', 'year'], post: ['This post', 'post'] };
// Until the end of March a year to look back on is the one before. A finished post is only offered on the way from its own page.
const recapYear = () => { const y = thisYear(); return new Date().getMonth() < 3 && cases.some((c) => c.date.startsWith(`${y - 1}`)) ? y - 1 : y; };
const spanName = (k) => (k === 'year' ? `${recapYear()}` : SPANS[k][0]);
const recapBack = () => { if (recap.from) recap = { span: recap.span === 'post' ? 'week' : recap.span, title: '', hide: new Set(), from: '' }; };

/* ---------- what goes in it ---------- */
function recapCases() {
  const all = orderly(cases);
  if (recap.span === 'day') { const last = all[all.length - 1]?.date; return all.filter((c) => c.date === last); }
  if (recap.span === 'post') return posts[closedAt] ? postCases(posts[closedAt]) : [];
  if (recap.span === 'year') return all.filter((c) => c.date.startsWith(`${recapYear()}`) && c.date <= day());
  const from = recap.span === 'week' ? addDays(day(), -6) : `${day().slice(0, 8)}01`;
  return all.filter((c) => c.date >= from && c.date <= day());
}
// The firm, in one or two words.
const firmWord = (firm = me.rotation) => { const f = FIELDS.find((x) => x.key === specOf(firm)), n = f?.name || firm || 'My'; return n.split(/,| and /)[0].slice(0, 22); };
const recapTitle = () => recap.title.trim() || (recap.span === 'year' ? `My ${recapYear()}` : recap.span === 'post' ? `${firmWord(posts[closedAt]?.rotation)} rotation` : `${firmWord()} ${SPANS[recap.span][1]}`);
function recapLines(list) {
  const m = new Map();
  list.forEach((c) => { const op = c.kind === 'procedure', k = op ? c.proc : 'Clerkships'; if (!m.has(k)) m.set(k, { name: k, n: 0, motif: op ? pictureOf(c) : 'steth', at: op ? 0 : 1 }); m.get(k).n++; });
  return [...m.values()].sort((a, b) => a.at - b.at || b.n - a.n);
}
function recapStats(list) {
  const own = doneSelf(list.filter((c) => c.kind === 'procedure')), helped = list.filter((c) => c.kind === 'procedure' && c.role === 2).length, mins = list.reduce((a, c) => a + (c.mins || 0), 0);
  return [[list.length, `${list.length === 1 ? 'case' : 'cases'}${own === list.length ? ' performed' : ''}`], own === list.length ? null : own ? [own, 'performed'] : helped ? [helped, 'assisted'] : null, mins >= 60 ? [Math.round(mins / 60), Math.round(mins / 60) === 1 ? 'hour operating' : 'hours operating'] : null].filter(Boolean);
}

/* ---------- the thread ---------- */
// One loop for each case, in the order they were done, and a bigger loop for a bigger part in it. The same cases always give the same thread.
// The loops run along one row, or three when there are many: there, back and there again, so that the needle always leaves on the right.
function threadOf(list, w, h, most = 96) {
  const N = list.length, rows = N > 9 ? 3 : 1, seed = (s) => ([...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7) % 100) / 100, ease = (t) => t * t * (3 - 2 * t);
  const each = list.map((c) => c.r ? { r: c.r, lift: 0, step: 1.2 } : ({ r: c.kind === 'procedure' ? .5 + c.role * .1 : .55, lift: (seed(c.proc || c.dx) - .5) * .9, step: 1.05 + seed((c.dx || '') + c.role) * .5 })), at = (k, i) => each[Math.min(N - 1, Math.max(0, i))][k], mix = (k, u) => { const v = u - .5, i = Math.floor(v), t = ease(v - i); return at(k, i) * (1 - t) + at(k, i + 1) * t; };
  const far = each.map((_, i) => each.slice(0, i).reduce((a, e) => a + e.step, 0)), long = far[N - 1] + each[N - 1].step, GAP = list[0]?.r ? 1.5 : 1.15, bend = Math.PI * GAP / 2, row = (long - (rows - 1) * bend) / rows;
  // Where the middle of the loops is after a length of thread: along the rows and round their ends.
  const mid = (d) => { if (rows === 1) return [d, 0]; const one = row + bend, k = Math.min(2, Math.floor(d / one)), e = d - k * one, x = Math.min(e, row), a = Math.max(0, e - row) / (GAP / 2), out = Math.sin(a) * GAP / 2, down = (1 - Math.cos(a)) * GAP / 2; return [k % 2 ? row - x - out : x + out, k * GAP + down]; };
  const STEPS = 16, pts = [], sewn = [];
  for (let k = 0; k <= N * STEPS; k++) { const u = k / STEPS, i = Math.min(N - 1, Math.floor(u)), [x, y] = mid(far[i] + at('step', i) * (u - i)), a = u * 2 * Math.PI, soft = Math.min(1, .35 + Math.min(u, N - u) * 1.3), r = mix('r', u) * soft; if (k % STEPS === STEPS / 2) sewn.push(pts.length); pts.push([x - Math.sin(a) * r, y + mix('lift', u) * (rows === 1 ? 1 : .5) + Math.cos(a) * r]); }
  const a = pts[0], b = pts[pts.length - 1]; pts.unshift([a[0] - 2, a[1] + .45], [a[0] - 1.1, a[1] + .1]); pts.push([b[0] + 1, b[1] + .12], [b[0] + 1.9, b[1] - .3]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), k = Math.min(w / (Math.max(...xs) - x0), h / (Math.max(...ys) - y0), most), fit = pts.map(([p, q]) => [(p - x0) * k, (q - y0) * k]);
  // A smooth line through all the points.
  let d = `M${fit[0].map((v) => v.toFixed(1)).join(' ')}`;
  for (let n = 0; n < fit.length - 1; n++) { const p = fit[n - 1] || fit[n], q = fit[n], c = fit[n + 1], e = fit[n + 2] || c; d += `C${[q[0] + (c[0] - p[0]) / 6, q[1] + (c[1] - p[1]) / 6, c[0] - (e[0] - q[0]) / 6, c[1] - (e[1] - q[1]) / 6, c[0], c[1]].map((v) => v.toFixed(1)).join(' ')}`; }
  const run = [0]; for (let n = 1; n < fit.length; n++) run.push(run[n - 1] + Math.hypot(fit[n][0] - fit[n - 1][0], fit[n][1] - fit[n - 1][1]));
  // A word beside a stitch stands where the thread leaves room for it: under it, over it, or at a side.
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path'); line.setAttribute('d', d); const len = list.some((l) => l.tag) ? line.getTotalLength() : 0, seenAt = [...Array(len ? 400 : 0)].map((_, i) => line.getPointAtLength(len * i / 399));
  const SPOTS = [[0, .37], [0, -.32], [.46, .1], [-.46, .1], [.42, -.26], [-.42, -.26], [.42, .36], [-.42, .36]], beside = sewn.map((n) => { const [p, q] = fit[n + 2], of = ([a, b]) => seenAt.filter((s) => Math.abs(s.x - p - a * k) < .33 * k && Math.abs(s.y - q - b * k) < .17 * k).length, got = SPOTS.map(of), best = Math.min(...got); const [a, b] = SPOTS[got.indexOf(best)]; return [p + a * k, q + b * k]; });
  return { path: d, beside, start: fit[0], end: fit[fit.length - 1], sewn: sewn.map((n) => fit[n + 2]), when: sewn.map((n) => run[n + 2] / run[run.length - 1]), w: Math.max(...fit.map((p) => p[0])), h: Math.max(...fit.map((p) => p[1])), size: Math.min(16, Math.max(6, k * .17)), k };
}

// A whole year has a loop for each month with cases in it, larger for a month with more of them, and the month is written in the loop.
function yearLoops(list) {
  const m = new Map(); list.forEach((c) => { const k = c.date.slice(5, 7); m.set(k, (m.get(k) || 0) + 1); });
  const most = Math.max(...m.values()); return [...m].map(([k, n]) => ({ r: .34 + .2 * n / most, tag: MON[k - 1] }));
}

/* ---------- painting, shared with the badges ---------- */
const inFont = (x) => (w, s) => { x.font = `${w} ${s}px Figtree, system-ui, sans-serif`; };
function paintCloth(x, W, H) {
  x.fillStyle = '#0b5058'; x.fillRect(0, 0, W, H);
  const faint = new Path2D(); for (let j = 0; j * 36 < H; j++) for (let i = 0; i * 36 < W; i++) { const a = i * 36 + 12, b = j * 36 + 12; faint.moveTo(a, b); faint.lineTo(a + 12, b + 12); faint.moveTo(a + 12, b); faint.lineTo(a, b + 12); }
  x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 3; x.stroke(faint);
  [0, H - 40].forEach((y) => { x.fillStyle = '#f2a81d'; x.fillRect(0, y, W, 40); x.strokeStyle = x.fillStyle = '#0b5058'; x.lineWidth = 5; for (let i = 0; i < W; i += 80) { x.beginPath(); x.moveTo(i + 13, y + 9); x.lineTo(i + 33, y + 31); x.moveTo(i + 33, y + 9); x.lineTo(i + 13, y + 31); x.stroke(); x.beginPath(); x.moveTo(i + 62, y + 7); x.lineTo(i + 75, y + 20); x.lineTo(i + 62, y + 33); x.lineTo(i + 49, y + 20); x.fill(); } });
}
// The photo fills the picture, and darkens towards the words so that they can be read on any photo.
function paintPhoto(x, W, H, from) {
  x.fillStyle = '#13262a'; x.fillRect(0, 0, W, H);
  if (photo) { const k = Math.max(W / photo.width, H / photo.height), w = photo.width * k, h = photo.height * k; x.drawImage(photo, (W - w) / 2, (H - h) / 2, w, h); }
  const g = x.createLinearGradient(0, Math.max(0, from - 260), 0, H); g.addColorStop(0, 'rgba(4,22,25,0)'); g.addColorStop(.35, 'rgba(4,22,25,.4)'); g.addColorStop(1, 'rgba(4,22,25,.66)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
}
function paintGround(x, W, H, from) { if (post.ground === 'cloth') paintCloth(x, W, H); else if (post.ground === 'photo') paintPhoto(x, W, H, from); }
// Words on a photo or a sticker carry a shadow of their own, since nobody knows what will be behind them.
const shade = (x) => { if (post.ground !== 'cloth') { x.shadowColor = 'rgba(0,18,21,.85)'; x.shadowBlur = 14; x.shadowOffsetY = 2; } };
const inkSewn = (x, rows, px, py, u, main, second) => { [['#', main], ['o', second]].forEach(([ch, col]) => { const p = new Path2D(); rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== ch) return; const a = px + i * u + u * .16, b = py + j * u + u * .16, e = u * .68; p.moveTo(a, b); p.lineTo(a + e, b + e); p.moveTo(a + e, b); p.lineTo(a, b + e); })); x.strokeStyle = col; x.lineWidth = u * .36; x.stroke(p); }); };
function paintPatch(x, p, left, top, k) {
  x.save(); x.translate(left, top); x.scale(k, k); const out = new Path2D(p.outline); x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 44; x.shadowOffsetY = 16; x.fillStyle = p.cloth; x.fill(out); x.restore(); x.shadowColor = 'transparent';
  x.strokeStyle = p.cloth; x.lineWidth = 6; x.stroke(out); x.lineWidth = 3.1; p.threads.forEach(([c, d]) => { x.strokeStyle = c; x.stroke(new Path2D(d)); }); x.restore();
}
function paintBrand(x, left, by) {
  const font = inFont(x); font(800, 28); x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText('S T I T C H', left + 52, by);
  x.save(); x.translate(left - 12, by - 38); x.scale(.112, .112); x.strokeStyle = '#f2a81d'; x.lineWidth = 36; x.stroke(new Path2D(LINES.S)); x.fillStyle = '#fff'; x.fill(new Path2D(LINES.N)); x.restore();
  const w = x.measureText('S T I T C H').width + 52;
  font(400, 23); x.fillStyle = '#d9ebeb'; x.fillText(`${APP_LINK.replace(/^https:\/\/|\/$/g, '')}${cases.some((c) => c.example) ? '  ·  example data' : ''}`, left + w + 26, by - 2);
}
const wrapText = (x, s, w) => s.split(' ').reduce((a, k) => { const l = a[a.length - 1]; if (l && x.measureText(`${l} ${k}`).width > w) a.push(k); else a[a.length - 1] = l ? `${l} ${k}` : k; return a; }, ['']);
// A sticker is cut to what is drawn on it.
function trimmed(cv) {
  const { width: W, height: H } = cv, d = cv.getContext('2d').getImageData(0, 0, W, H).data; let a = W, b = H, c = 0, e = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 8) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > e) e = y; }
  if (c <= a || e <= b) return;
  a = Math.max(0, a - 20); b = Math.max(0, b - 20); c = Math.min(W, c + 22); e = Math.min(H, e + 22);
  const t = document.createElement('canvas'); t.width = c - a; t.height = e - b; t.getContext('2d').drawImage(cv, -a, -b); cv.width = t.width; cv.height = t.height; cv.getContext('2d').drawImage(t, 0, 0); return [a, b];
}
async function startPost(cv) {
  postFile = null; coverOff();
  await Promise.all([400, 600, 800].map((w) => document.fonts.load(`${w} 40px Figtree`))).catch(() => {});
  if (!cv.isConnected) return null;
  const x = cv.getContext('2d'); cv.width = 1080; cv.height = post.tall ? 1920 : 1350; x.lineCap = x.lineJoin = 'round'; x.textBaseline = 'alphabetic';
  return x;
}
let postTurn = 0;
function endPost(cv) {
  const cut = (post.ground === 'clear' && trimmed(cv)) || [0, 0];
  cv.className = post.ground === 'clear' ? 'seethrough' : ''; cv.style.aspectRatio = `${cv.width}/${cv.height}`;
  // Only the latest drawing may be shared. A photo is saved as JPEG, because a PNG of one is very large.
  const turn = ++postTurn; cv.toBlob((f) => { if (cv.isConnected && turn === postTurn) postFile = f; }, post.ground === 'photo' ? 'image/jpeg' : 'image/png', .92);
  return cut;
}

/* ---------- a badge on a photo or as a sticker ---------- */
function paintBadgeOver(cv, x, t, n) {
  const W = cv.width, H = cv.height, font = inFont(x), p = patch(face(t, n)), k = .98, pw = p.w * k, ph = p.h * k, left = 84, foot = post.tall ? 330 : 92, by = H - foot, dare = post.dare && nextIn(t) ? `My next stop is ${nextIn(t)}. Sew along with me.` : post.dare ? 'Your turn. Sew along with me.' : '', who = post.name && me.name ? `${me.name}, ${levelText(me)}` : '';
  const tx = left + pw + 48, tw = W - 84 - tx, top = by - 90 - (dare ? 48 : 0) - (who ? 40 : 0) - ph;
  paintGround(x, W, H, top); x.textAlign = 'left'; paintPatch(x, p, left, top, k); shade(x);
  let size = 48, title; do { font(800, size); title = wrapText(x, t.name, tw); size -= 4; } while ((title.length > 3 || title.some((l) => x.measureText(l).width > tw)) && size > 30); size += 4;
  let y = top + ph / 2 - (title.length * size * 1.1 + 48) / 2 + size * .8; x.fillStyle = '#fff'; title.forEach((l) => { x.fillText(l, tx, y); y += size * 1.1; });
  font(600, 34); x.fillStyle = '#ffd27d'; x.fillText(words(t, n), tx, y + 2);
  y = top + ph + 52; if (who) { let s = 27; do font(600, s--); while (x.measureText(who).width > W - 168 && s > 20); x.fillStyle = '#fff'; x.fillText(who, left, y); y += 40; } if (dare) { font(600, 27); x.fillStyle = '#ffd27d'; x.fillText(dare, left, y); }
  paintBrand(x, left, by); return [p, left, top, k];
}

/* ---------- the recap picture ---------- */
// A knot, a loop for each case, and the needle still on the end of it. t is how much of it has been sewn.
function paintThread(x, thread, left, top, cloth, t = 1) {
  const path = new Path2D(thread.path); let end = thread.end;
  x.save(); x.translate(left, top); shade(x); x.fillStyle = x.strokeStyle = '#f2a81d'; x.beginPath(); x.arc(...thread.start, cloth ? 14 : 11, 0, 7); x.fill();
  x.lineWidth = cloth ? 7.5 : 6; if (t < 1) { const l = lineOf(thread), long = l.getTotalLength(), p = l.getPointAtLength(long * t); end = [p.x, p.y]; x.setLineDash([long * t, long * 2]); } x.stroke(path); x.setLineDash([]); x.shadowColor = 'transparent';
  const q = thread.size; [['#0b3c42', q * .95], ['#fff', q * .5]].forEach(([c, w]) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); thread.sewn.forEach(([a, b], i) => { if (thread.when[i] > t) return; x.moveTo(a - q, b - q); x.lineTo(a + q, b + q); x.moveTo(a + q, b - q); x.lineTo(a - q, b + q); }); x.stroke(); });
  if (thread.tags) { shade(x); inFont(x)(700, Math.min(36, Math.max(20, thread.k * .26))); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; thread.tags.forEach((w, i) => { if (thread.when[i] <= t) x.fillText(w, ...thread.beside[i]); }); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; }
  shade(x); x.translate(...end); const e = Math.min(.42, Math.max(.24, thread.k * .0031)); x.scale(e, e); x.rotate(.35); x.translate(-137, -203); x.fillStyle = '#fff'; x.fill(new Path2D(LINES.N)); x.restore();
}
const lineOf = (thread) => { if (!thread.line) { thread.line = document.createElementNS('http://www.w3.org/2000/svg', 'path'); thread.line.setAttribute('d', thread.path); } return thread.line; };
async function drawRecap(cv, first) {
  const x = await startPost(cv); if (!x) return;
  const list = recapCases(), W = cv.width, H = cv.height, font = inFont(x), left = 84, wide = W - left * 2, cloth = post.ground === 'cloth', all = recapLines(list), lines = all.filter((l) => !recap.hide.has(l.name)).slice(0, post.tall ? 6 : 5), stats = recapStats(list), who = post.name && me.name ? `${me.name}, ${levelText(me)}` : '';
  const row = 54, foot = post.tall ? (cloth ? 170 : 330) : cloth ? 104 : 88, th = (cloth ? (post.tall ? 640 : 390) : post.tall ? 260 : 210) + (recap.span === 'year' ? 90 : 0), loops = recap.span === 'year' ? yearLoops(list) : list, thread = threadOf(loops, wide - 110, th - 20, cloth ? 150 : 96), gap = 44;
  const block = 92 + (who ? 36 : 0) + 34 + 90 + 26 + lines.length * row + gap + thread.h + 60, by = H - foot, top = cloth ? Math.max(76, (by - block) / 2 + 10) : by - block - 20;
  paintGround(x, W, H, top); x.textAlign = 'left'; shade(x);
  // The name of it, and the whole of it in numbers.
  let y = top + 58, size = 60; do font(800, size -= 2); while (x.measureText(recapTitle()).width > wide && size > 40);
  x.fillStyle = '#fff'; x.fillText(recapTitle(), left, y); if (who) { let s = 27; do font(400, s--); while (x.measureText(who).width > wide && s > 20); x.fillStyle = '#d9ebeb'; x.fillText(who, left, y += 40); }
  y += 34; x.strokeStyle = '#f2a81d'; x.lineWidth = 3; x.setLineDash([13, 12]); x.beginPath(); x.moveTo(left, y); x.lineTo(W - left, y); x.stroke(); x.setLineDash([]);
  y += 74; let at = left, big = 62; const long = (s) => stats.reduce((a, [n, w]) => { font(800, s); a += x.measureText(n).width + 11; font(600, s * .45); return a + x.measureText(w).width + 36; }, -36); while (long(big) > wide && big > 44) big -= 2;
  stats.forEach(([n, w], i) => { font(800, big); x.fillStyle = i ? '#fff' : '#f2a81d'; x.fillText(n, at, y); at += x.measureText(n).width + 11; font(600, big * .45); x.fillStyle = '#fff'; x.fillText(w, at, y); at += x.measureText(w).width + 36; });
  y += 34;
  lines.forEach((l) => {
    const m = MOTIF[l.motif].split('\n'), u = 42 / Math.max(m.length, m[0].length); inkSewn(x, m, left + (44 - m[0].length * u) / 2, y + (row - m.length * u) / 2, u, '#f2a81d', '#fff');
    font(800, 33); x.fillStyle = '#fff'; x.textAlign = 'right'; x.fillText(l.n, left + 98, y + row / 2 + 12); x.textAlign = 'left';
    let s = 31, name = l.name; do font(600, s--); while (x.measureText(name).width > wide - 118 && s > 26); while (x.measureText(name).width > wide - 118) name = `${name.replace(/…$/, '').slice(0, -1).trim()}…`;
    x.fillText(name, left + 118, y + row / 2 + 11); y += row;
  });
  // When the recap is opened or another time is chosen, the thread is sewn over a copy of the picture as it is without it. A sticker has nothing to cover it with.
  y += gap; paintBrand(x, left, by); const box = { x: 0, y: Math.max(0, Math.round(y - 120)), w: W }, base = first && post.ground !== 'clear' && document.createElement('canvas');
  if (base) { box.h = Math.min(H, Math.round(y + thread.h + 130)) - box.y; base.width = W; base.height = box.h; base.getContext('2d').drawImage(cv, 0, -box.y); }
  if (recap.span === 'year') thread.tags = loops.map((l) => l.tag);
  paintThread(x, thread, left + 6, y, cloth); endPost(cv);
  if (base) sewThread(cv, base, box, loops.length, (g, t) => paintThread(g, thread, left + 6, y, cloth, t));
}
// The thread is sewn when the page is opened and when another time is chosen, not for a change of title or background.
let recapSewn = '';
function recapDrawn() { const cv = $('postpic'), key = recap.span, first = key !== recapSewn; recapSewn = key; if (cv) drawRecap(cv, first).catch((e) => console.error(e)); }

/* ---------- on screen ---------- */
const tickRow = (k, label) => `<label class="onoff"><span>${label}</span><input type="checkbox" data-post="${k}" id="post-${k}" ${post[k] ? 'checked' : ''}><i></i></label>`;
// What the picture lies on, and its shape. A sticker has no shape: it is as big as what is on it.
const groundPick = () => `<div class="seg" role="group" aria-label="Background">${GROUNDS.map(([k, t]) => `<button data-ground="${k}" aria-pressed="${post.ground === k}">${t}</button>`).join('')}</div>
  <input type="file" id="photofile" accept="image/*" hidden>${post.ground === 'photo' ? `<p class="under pic"><button class="link" data-photo="1">${photo ? 'Change photo' : 'Choose a photo'}</button>Check that it shows no patient, screen or notes. It stays on this ${DEVICE} until you share it.</p>` : post.ground === 'clear' ? '<p class="under pic">See-through, to paste over your own story or video.</p>' : ''}
  ${post.ground === 'clear' ? '' : `<div class="seg" role="group" aria-label="Shape of the picture"><button data-tall="" aria-pressed="${!post.tall}">Post</button><button data-tall="1" aria-pressed="${post.tall}">Story or status</button></div>`}`;
function recapView() {
  const way = { home: 'Home', closed: 'Earlier post' }[recap.from], back = `<button class="link back" data-go="${way ? recap.from : 'badges'}">${icon('back')}${way || 'Badges'}</button>`, list = recapCases(), spans = recap.from === 'closed' ? '' : `<div class="seg" role="group" aria-label="Which cases">${Object.keys(SPANS).filter((k) => k !== 'post').map((k) => `<button data-span="${k}" aria-pressed="${recap.span === k}">${spanName(k)}</button>`).join('')}</div>`;
  if (!list.length) return `${back}${spans}<h2>No cases in this time</h2><p class="mute">Log a case, or choose another time.</p>${firstCase}`;
  const lines = recapLines(list);
  return `${back}${spans}<div class="onebadge"><canvas id="postpic" role="img" aria-label="${esc(`Picture to share: ${recapTitle()}, ${pl(list.length, 'case')}`)}"></canvas></div>
    ${groundPick()}<label for="recapname">Title</label><input id="recapname" maxlength="28" value="${esc(recap.title)}" placeholder="${esc(recapTitle())}" autocomplete="off">
    ${tickRow('name', 'Show my name')}
    <div class="head"><h2>Highlights</h2></div><p class="mute small">Leave out anything rare enough to point to one patient.</p>${lines.slice(0, 12).map((l) => `<label class="onoff"><span>${esc(l.name)}, ${l.n}</span><input type="checkbox" data-line="${esc(l.name)}" ${recap.hide.has(l.name) ? '' : 'checked'}><i></i></label>`).join('')}
    <button class="amber wide" data-sharerecap="1">Share picture</button><p class="under gaps">The app adds no patient details${recap.span === 'year' ? ' or hospital, and no date but the year' : ', hospital or date'}.</p>`;
}
async function shareRecap() {
  if (!postFile) return toast('The picture is still being made. Please try again.');
  const list = recapCases();
  return sendPost(`stitch-${SPANS[recap.span][1]}`, `${recapTitle()}: ${recapStats(list).map(([n, w]) => `${n} ${w}`).join(', ')}.`);
}
async function sendPost(base, text) {
  const jpg = postFile.type === 'image/jpeg', name = `${base}.${jpg ? 'jpg' : 'png'}`, file = new File([postFile], name, { type: postFile.type });
  if (!inClaude && phone && navigator.canShare?.({ files: [file], text })) { try { await navigator.share({ files: [file], text }); } catch (e) { if (e.name !== 'AbortError') toast('The picture could not be shared.'); } return; }
  try { if (await deliver(postFile, name)) toast('Picture saved'); } catch (e) { console.error(e); toast('The picture was not saved.'); }
}
function usePhoto(file) {
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => {
    // Kept at the size it is needed, so that a phone does not hold a very large photo in memory.
    const k = Math.min(1, 2160 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); photo = c; post.ground = 'photo'; inPlace('[data-ground="photo"]');
  };
  im.onerror = () => { URL.revokeObjectURL(url); toast('That photo could not be opened. Please try another.'); };
  im.src = url;
}
const redrawPost = () => (location.hash === '#recap' ? recapDrawn() : badgeDrawn());
document.addEventListener('click', (e) => {
  const d = e.target.closest('button')?.dataset || {};
  if (d.ground) { if (d.ground === 'photo' && !photo) return $('photofile').click(); post.ground = d.ground; inPlace(`[data-ground="${d.ground}"]`); }
  else if (d.photo) $('photofile').click();
  else if (d.span) { recap.span = d.span; recap.hide.clear(); inPlace(`[data-span="${d.span}"]`); }
  else if (d.sharerecap) shareRecap();
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'photofile' && t.files[0]) usePhoto(t.files[0]);
  else if (t.dataset?.line) { recap.hide[t.checked ? 'delete' : 'add'](t.dataset.line); recapDrawn(); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'recapname') { recap.title = e.target.value; recapDrawn(); } });
