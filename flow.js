// Every stitch travels. A stitch on a chart stands for real cases, so when one page or chart makes way for another, the stitches move from where
// they were to where the same cases are now. Nothing here decides what is drawn: the pages do, and they say with stands() which cases each stitch is.
// If this file did nothing at all, every page would still be complete.

/* ---------- which cases a stitch stands for ---------- */
const caseNos = new Map();
const caseNo = (c) => { let n = caseNos.get(c.id); if (n === undefined) caseNos.set(c.id, n = caseNos.size); return n; };
// What an svg says about its crosses: the kind of chart, and for each cross, in the order they are drawn, its cases.
const stands = (kind, marks) => ` data-chart="${kind}" data-sewn="${marks.map((l) => l.map(caseNo).join('.') || '-').join(' ')}"`;
// The cases shared out over n stitches, each of them so many cases.
const shared = (list, each, n) => [...Array(Math.max(0, n))].map((_, i) => (i === n - 1 ? list.slice(i * each) : list.slice(i * each, (i + 1) * each)));

/* ---------- where the stitches are ---------- */
let sewnNow = null; // the case that was just saved, until its stitch is on its way
const { liftOff, land, travel, shuffle } = (() => {
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const CROSS = /^M(\S+) (\S+?)l(\S+)/; // as cross() in app.js writes it
const SIDE = '.angle,.waiting'; // small charts beside the main one: stitches leave from them, and do not land there
const rgb = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
function marksAt(find) {
  const out = [], inks = new Map(), H = innerHeight, W = innerWidth;
  const ink = (p, key) => { if (!inks.has(key)) { const s = getComputedStyle(p); inks.set(key, { ink: rgb(s.stroke), w: parseFloat(s.strokeWidth) || 2 }); } return inks.get(key); };
  document.querySelectorAll(find).forEach((el) => {
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height || b.bottom < 0 || b.top > H || b.right < 1 || b.left > W - 1) return;
    const k = el.dataset.chart || 'seam', side = !!el.closest(SIDE), of = el.dataset.sewn?.split(' ').map((s) => (s === '-' ? [] : s.split('.').map(Number)));
    if (k === 'list') { out.push({ el, k, side, x: b.left + .75, y: b.top + 20, r: 3, w: 2.1, ink: el.matches('.cl') ? rgb(getComputedStyle(el, '::after').backgroundColor) : [242, 168, 29], of: of[0] }); return; }
    const box = el.viewBox.baseVal, s = b.width / box.width; let i = 0;
    for (const p of el.querySelectorAll('path')) {
      const d = p.getAttribute('d'); if (!d.includes('m0-')) continue;
      const m = CROSS.exec(d), cases = of ? of[i++] : []; if (!m || !cases) continue;
      const r = parseFloat(m[3]) / 2, x = b.left + (+m[1] + r - box.x) * s, y = b.top + (+m[2] + r - box.y) * s, c = ink(p, `${k}${side}${el.getAttribute('class')}${p.getAttribute('class')}`);
      if (y > -20 && y < H + 20 && x > 0 && x < W) out.push({ el: p, k, side, x, y, r: r * s, w: c.w * s, ink: c.ink, of: cases });
    }
  });
  return out;
}

/* ---------- from one drawing to the next ---------- */
const TRAVEL = 520, SPREAD = 150, LATER = 200; // how long one stitch is under way, how far apart the first and the last leave, and when the gather after saving is over
const teal = () => document.querySelector('main>.cloth,main>.top');
let lifted = null, frame = 0, air = null, pageWas = null, tall = 0, hush = false;
// A tablet held upright has no room for the line of stitches beside the form: there the stitch leaves from the save button.
const fromSave = (n) => { const b = $('saveit')?.getBoundingClientRect(); return b?.width ? [{ k: 'seam', side: false, x: b.left + b.width / 2, y: b.top + b.height / 2, r: 6, w: 2.4, ink: [242, 168, 29], of: [n] }] : []; };
// Just before a page is replaced: where every stitch is now, also those that are still moving.
function lift() {
  if (hush || lifted || !pageWas || calm.matches || document.hidden) return;
  tall = teal()?.offsetHeight || 0;
  if (sewnNow) { const n = caseNo(sewnNow); lifted = marksAt('#seam svg').map((m) => ({ ...m, of: [n], k: 'seam' })); if (!lifted.length) lifted = fromSave(n); } else lifted = air ? air.now() : marksAt('main [data-sewn]');
}
// Just after it: the page is drawn, and before it is first seen the stitches are put back to where they were, to set off from there.
function land(page) {
  const turned = pageWas !== null && page !== pageWas; pageWas = page;
  const from = lifted, saved = sewnNow; lifted = null; sewnNow = null;
  if (turned && page) settle();
  if (!from) return;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(safely(() => { air?.end(); fly(from, saved ? caseNo(saved) : null); if (turned) drawLines(); else stretch(); }));
}
// A part of a page that is drawn again by itself, such as the next page of a review: its stitches travel as they do between pages.
function within(draw) { liftOff(); draw(); land(pageWas); }
// A list that gets shorter, longer or another order: what stays glides to its new place, what is new comes in softly, what is gone is gone at once.
// key(el, after) names a row before and after. The stitches in the rows go along with them, so they do not travel by themselves.
function reorder(find, key, draw) {
  if (calm.matches || document.hidden) return draw();
  const H = innerHeight, near = (b) => b.height && b.bottom > -H / 2 && b.top < H * 1.5, was = new Map();
  document.querySelectorAll(find).forEach((el) => { const b = el.getBoundingClientRect(); if (near(b)) was.set(key(el, false), b); });
  hush = true; try { draw(); } finally { hush = false; }
  let n = 0; for (const el of document.querySelectorAll(find)) {
    const b = el.getBoundingClientRect(); if (b.top > H) break; if (!b.height || b.bottom < 0) continue; if (n++ > 60) break;
    const a = was.get(key(el, true)), x = a ? a.left - b.left : 0, y = a ? a.top - b.top : 0;
    if (!a) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
    else if (Math.abs(x) + Math.abs(y) > 1) el.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}
// Words come in softly. The teal, the white pages and the menu stay where they are, so nothing flashes.
function settle() {
  document.querySelectorAll('main>:not(.cloth,.top,.sheet,.heats,.open),main>:is(.cloth,.top,.sheet)>*,.open>*>*').forEach((el, i) => { if (i < 40) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' }); });
}
// Another chart on the same page is often taller or lower. The teal grows or shrinks to it, and what follows moves along.
function stretch() {
  const el = teal(), h = el?.offsetHeight; if (!h || !tall || Math.abs(h - tall) < 2) return;
  el.animate([{ height: `${tall}px` }, { height: `${h}px` }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  el.querySelectorAll('.year').forEach((y) => y.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }));
}
// The thread of a chart is drawn from left to right, under the stitches as they land.
function drawLines() {
  document.querySelectorAll(':is(.cloth,.top) svg :is(.over,.run)').forEach((p) => {
    if (p.closest('.legend')) return;
    p.setAttribute('pathLength', 1); p.animate([{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 480, delay: 160, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'backwards' });
  });
}
const ease = (t) => 1 - (1 - t) ** 4, mix = (a, b, t) => a + (b - a) * t;
function fly(from, saved) {
  const to = marksAt('main [data-sewn]').filter((m) => !m.side), owners = new Map(), runs = [], used = new Set(), one = saved !== null;
  // For each case: where it was. A chart of the same kind comes first, then the main chart, then a small one beside it.
  from.forEach((a) => a.of.forEach((c) => { if (!owners.has(c)) owners.set(c, []); owners.get(c).push(a); }));
  const source = (c, k) => { const l = owners.get(c); return l && (l.find((a) => a.k === k) || l.find((a) => !a.side) || l[0]); };
  to.forEach((b) => {
    const seen = new Set(); b.of.forEach((c) => { if (one && c !== saved) return; const l = one ? owners.get(c) || [] : [source(c, b.k)]; l.forEach((a) => a && seen.add(a)); });
    if (!seen.size) return;
    const list = [...seen].slice(0, 12); list.forEach((a) => used.add(a));
    if (list.every((a) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.r - b.r) < .3)) return; // it is where it was
    list.forEach((a) => runs.push({ a, b }));
  });
  // The case is saved but its chart is not here, because another one is being written: its stitch goes to Cases in the menu.
  if (one && !runs.length) { const el = document.querySelector('#nav a[href="#cases"] svg'), r = el?.getBoundingClientRect(); if (r?.width && from.length) { const b = { el, k: 'menu', x: r.left + r.width / 2, y: r.top + r.height / 2, r: 4, w: 2, ink: [242, 168, 29], of: [saved] }; from.forEach((a) => runs.push({ a, b })); } }
  if (!runs.length || runs.length > 2500) return;
  // A whole list that was just saved leaves row by row, so that each case can be followed.
  const sown = runs.some((p) => p.a.k === 'sown');
  // A month with more cases than its column can show: those that have no stitch of their own go to one of the same month.
  if (sown) { const byNo = new Map(cases.map((c) => [caseNo(c), c])), same = (n, m) => byNo.get(n)?.date.slice(0, 7) === byNo.get(m)?.date.slice(0, 7) && byNo.get(n)?.kind === byNo.get(m)?.kind; from.forEach((a) => { if (used.has(a) || a.k !== 'sown') return; const p = runs.find((r) => r.b.of.some((n) => same(n, a.of[0]))); if (p) { used.add(a); runs.push({ a, b: p.b }); } }); }
  // A stitch whose cases are not on the new page goes out where it is.
  const gone = one ? [] : from.filter((a) => !a.side && !used.has(a));
  // They leave in the order of the cases, like a thread being pulled out of one cloth and into another.
  const order = [...new Set(runs.map((p) => p.b))], SPAN = sown ? Math.min(700, runs.length * 70) : SPREAD, rowNo = new Map(sown ? [...runs].sort((p, r) => p.a.y - r.a.y).map((p, i) => [p, i / Math.max(1, runs.length - 1)]) : []), place = new Map(order.map((b, i) => [b, order.length > 1 ? i / (order.length - 1) : 0]));
  const mid = one && { x: runs.reduce((s, p) => s + p.a.x, 0) / runs.length, y: runs.reduce((s, p) => s + p.a.y, 0) / runs.length };
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), q = Math.min(2, devicePixelRatio || 1), y0 = scrollY, W = document.documentElement.clientWidth, H = innerHeight, start = performance.now();
  canvas.id = 'air'; canvas.width = W * q; canvas.height = H * q; canvas.style.cssText = `width:${W}px;height:${H}px`; canvas.setAttribute('aria-hidden', 'true'); document.body.append(canvas);
  const hide = (b, yes) => { if (b.k === 'list') b.el.classList.toggle('away', yes); else if (b.k !== 'menu') b.el.style.opacity = yes ? 0 : ''; };
  order.forEach((b) => hide(b, true));
  // Where a stitch is at a moment: on a shallow curve from a to b, leaning into it. A saved case first gathers its stitches into one, which turns a quarter on its way.
  const at = (p, ms) => {
    const { a, b } = p, wait = one ? LATER : (rowNo.get(p) ?? place.get(b)) * SPAN, t = Math.min(1, Math.max(0, (ms - wait) / (one ? 620 : TRAVEL))), e = one ? t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2 : ease(t);
    const s = one ? { x: mix(a.x, mid.x, ease(Math.min(1, ms / LATER))), y: mix(a.y, mid.y, ease(Math.min(1, ms / LATER))) } : a, dx = b.x - s.x, dy = b.y - s.y, far = Math.hypot(dx, dy), bow = Math.sin(Math.PI * e) * Math.min(one ? 90 : 46, far * .12) / (far || 1) * (dx < 0 ? -1 : 1);
    return { x: s.x + dx * e + dy * bow, y: s.y + dy * e - dx * bow, r: mix(a.r, b.r, e) * (one ? 1 + Math.sin(Math.PI * t) * .9 : 1), w: mix(a.w, b.w, e), e, t, turn: one ? (1 - e) * Math.PI / 2 : Math.sin(Math.PI * e) * Math.min(.4, far / 500) * (dx < 0 ? -1 : 1) };
  };
  const total = one ? LATER + 620 : TRAVEL + SPAN; let id = 0, ms = 0, done = false;
  const end = () => { if (done) return; done = true; cancelAnimationFrame(id); order.forEach((b) => hide(b, false)); canvas.remove(); if (air === me1) air = null; };
  const draw = (now) => {
    ms = now - start; if (ms >= total || document.hidden) { end(); if (one || sown) tug(order); return; }
    g.setTransform(q, 0, 0, q, 0, (y0 - scrollY) * q); g.clearRect(0, Math.min(0, scrollY - y0) - H, W, H * 3); g.lineCap = 'round';
    const lines = new Map(), put = (x, y, r, w, ink, turn) => {
      const c = Math.cos(turn + Math.PI / 4) * r * Math.SQRT2, s = Math.sin(turn + Math.PI / 4) * r * Math.SQRT2, key = `${ink.map((v) => Math.round(v / 8) * 8)}|${Math.round(w * 5) / 5}`;
      let d = lines.get(key); if (!d) lines.set(key, d = new Path2D()); d.moveTo(x - c, y - s); d.lineTo(x + c, y + s); d.moveTo(x + s, y - c); d.lineTo(x - s, y + c);
    };
    if (ms < 120) { g.globalAlpha = 1 - ms / 120; gone.forEach((a) => put(a.x, a.y, a.r, a.w, a.ink, 0)); stroke(); g.globalAlpha = 1; lines.clear(); }
    if (one && ms > LATER) { g.beginPath(); for (let i = 0; i <= 16; i++) { const v = at(runs[0], Math.max(LATER, ms - (16 - i) * 14)); g[i ? 'lineTo' : 'moveTo'](v.x, v.y); } g.strokeStyle = 'rgb(242 168 29)'; g.lineWidth = 1.6; g.stroke(); }
    runs.forEach((p) => { const v = at(p, ms), n = Math.round(v.e * 6) / 6; put(v.x, v.y, v.r, v.w, p.a.ink.map((c, i) => mix(c, p.b.ink[i], n)), v.turn); });
    stroke(); id = requestAnimationFrame(draw);
    function stroke() { lines.forEach((d, key) => { const [ink, w] = key.split('|'); g.strokeStyle = `rgb(${ink})`; g.lineWidth = +w; g.stroke(d); }); }
  };
  const now = () => { const still = new Set(order.map((b) => b.el)), dy = y0 - scrollY; return [...runs.map((p) => { const v = at(p, ms); return { ...p.b, x: v.x, y: v.y + dy, r: v.r, w: v.w, ink: p.a.ink.map((c, i) => mix(c, p.b.ink[i], v.e)), of: p.b.of.filter((c) => p.a.of.includes(c)) }; }), ...marksAt('main [data-sewn]').filter((m) => !still.has(m.el))]; };
  const me1 = air = { now, end };
  draw(start);
}
// The stitch of the case just saved pulls tight where it landed, and the number it belongs to moves with it.
function tug(marks) { marks.forEach(({ el, k }) => { if (k === 'list') return; el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center'; el.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(.9)', offset: .6 }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }); });
  new Set(marks.map(({ el }) => el.closest('button')?.querySelector('b')).filter(Boolean)).forEach((b) => b.animate([{ transform: 'none' }, { transform: 'scale(1.22)', offset: .4 }, { transform: 'none' }], { duration: 280, easing: 'ease-out' })); }
// The movement is an extra: if anything in it fails, the page is still there, whole, without it.
const safely = (f) => (x) => { try { f(x); } catch { lifted = null; sewnNow = null; air?.end(); } };
return { liftOff: safely(lift), land: safely(land), travel: within, shuffle: reorder };
})();
