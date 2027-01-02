// Pull a thread. Every stitch on a chart is a real case, and the thread it hangs on is the operation it belongs to. Point at a stitch, or press and hold
// one on a phone, and the thread of that operation is drawn through every case of it on the chart, from the first to the latest, while the rest steps
// back. Let go and it stays until you touch something else, with a way to those cases one by one.
// Nothing here is needed to read a chart: without this file every page is whole. The same facts are under Progress, Your part.

const { threads, dropThread, pulling } = (() => {
const CHARTS = ':is([data-chart=heat],[data-chart=cloth])', CROSS = /^M(\S+) (\S+?)l(\S+)/;
const HOLD = 320, SLACK = 9; // how long a finger rests before it pulls, and how far it may drift meanwhile
let now = null, later = 0, next = null, pinned = false, seen = { box: null, at: 0, marks: [] };
const boxOf = (t) => { const svg = t.closest?.('.year,svg.weave.small'); return svg && svg.closest('main') && (svg.matches(CHARTS) || svg.querySelector(CHARTS)) ? svg : null; };

/* ---------- where the stitches are, on the page ---------- */
function marksIn(box) {
  if (seen.box === box && performance.now() - seen.at < 700) return seen.marks;
  const byNo = new Map(cases.map((c) => [caseNo(c), c])), marks = [];
  (box.matches(CHARTS) ? [box] : box.querySelectorAll(CHARTS)).forEach((svg) => {
    const b = svg.getBoundingClientRect(), v = svg.viewBox.baseVal, of = svg.dataset.sewn.split(' '), s = Math.min(b.width / v.width, b.height / v.height) || 0; let i = 0; if (!s) return;
    const x0 = b.left + scrollX + (b.width - v.width * s) / 2, y0 = b.top + scrollY + (b.height - v.height * s) / 2;
    svg.querySelectorAll('path').forEach((p) => { const d = p.getAttribute('d'), m = d.includes('m0-') && CROSS.exec(d); if (!m) return; const l = (of[i++] || '-').split('.').map((n) => byNo.get(+n)).filter(Boolean), r = parseFloat(m[3]) / 2; if (l.length) marks.push({ x: x0 + (+m[1] + r) * s, y: y0 + (+m[2] + r) * s, r: r * s, of: l }); });
  });
  seen = { box, at: performance.now(), marks }; return marks;
}
function nearest(box, x, y, reach) { let best = null, far = Infinity; marksIn(box).forEach((m) => { const d = Math.hypot(m.x - x, m.y - y); if (d < far) { far = d; best = m; } }); return best && far <= Math.max(reach, best.r * 1.5) ? best : null; }

/* ---------- what hangs on one thread ---------- */
// A procedure: every case of that procedure. A clerkship: the others with the same diagnosis, written the same way.
function family(c) {
  const f = opFacts().get(c.id); if (f) return { key: f.key, name: c.proc, list: f.list, op: true };
  const dx = c.dx.trim().toLowerCase(); return { key: `dx|${dx}`, name: c.dx, list: orderly(cases.filter((x) => x.kind !== 'procedure' && x.dx.trim().toLowerCase() === dx)), op: false };
}
const inWords = (l) => l.filter(Boolean).reduce((a, s, i, all) => a + (i ? (i === all.length - 1 ? ' and ' : ', ') : '') + s, '');
function wordsOf({ name, list, op }, shownHere) {
  const n = list.length, first = list[0], roles = [1, 2].map((r) => list.filter((c) => c.role === r).length), own = doneSelf(list), month = `${MON[first.date.slice(5, 7) - 1]} ${first.date.slice(0, 4)}`;
  const many = n === 1 ? `${op ? `${ROLES[first.role - 1][0]}, once` : 'One clerkship'}, ${nice(first.date)}` : `${op ? count(n) : kindCount(n, 'clerked')} since ${month}${shownHere < n ? `, ${shownHere} on this chart` : ''}`;
  const part = op && n > 1 ? inWords([roles[0] && `${roles[0]} observed`, roles[1] && `${roles[1]} assisted`, own && `${own} done yourself`]) : '';
  return `<b>${esc(name)}</b><span>${many}</span>${part ? `<span>${part}</span>` : ''}`;
}

/* ---------- drawing it ---------- */
// A line that bends gently through all the points, as a thread would lie.
function lineThrough(p) { let d = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c, k = 7; d += `C${[b.x + (c.x - a.x) / k, b.y + (c.y - a.y) / k, c.x - (e.x - b.x) / k, c.y - (e.y - b.y) / k, c.x, c.y].map((v) => v.toFixed(1)).join(' ')}`; } return d; }
function pull(box, m, touch) {
  const kin = family(m.of[m.of.length - 1]), ids = new Set(kin.list.map((c) => c.id)), when = (x) => x.of.find((c) => ids.has(c.id)), lit = marksIn(box).filter(when).sort((a, b) => { const p = when(a), q = when(b); return p.date.localeCompare(q.date) || p.made - q.made; });
  if (now && now.key === kin.key && now.box === box) { now.at = m; return; }
  letGo(); clearTimeout(later);
  // It never reaches past the edge of the page: a phone would make the whole page smaller to show it.
  const pad = 40, xs = lit.map((p) => p.x), ys = lit.map((p) => p.y), x0 = Math.max(0, Math.min(...xs) - pad), y0 = Math.min(...ys) - pad, w = Math.min(document.documentElement.clientWidth, Math.max(...xs) + pad) - x0, h = Math.max(...ys) + pad - y0, at = lit.map((p) => ({ x: p.x - x0, y: p.y - y0, r: p.r })), last = at[at.length - 1], R = Math.max(3, Math.min(7, last.r * 1.08)), f1 = (v) => +v.toFixed(1);
  // On the cloth of Progress the cases lie in rows, like words on a page: there the thread runs along each row, and goes behind the cloth to get to the next.
  const rows = [], b = box.getBoundingClientRect(), L = b.left + scrollX - x0, E = L + b.width; if (box.matches('.weave')) at.forEach((q) => { const l = rows[rows.length - 1]; if (l && Math.abs(l[0].y - q.y) < 2) l.push(q); else rows.push([q]); });
  const lines = rows.length ? rows.map((l, i) => [i ? { x: L, y: l[0].y } : null, ...l, i < rows.length - 1 ? { x: E, y: l[0].y } : null].filter(Boolean)).filter((l) => l.length > 1) : at.length > 1 ? [at] : [];
  const TIME = Math.min(520, 240 + lit.length * 24), longs = lines.map((l) => l.reduce((t, q, i) => t + (i ? Math.hypot(q.x - l[i - 1].x, q.y - l[i - 1].y) : 0), 0)), whole = longs.reduce((t, v) => t + v, 0) || 1; let run = 0;
  const late = new Map(), paths = lines.map((l, k) => { const d = lineThrough(l), t0 = run / whole * TIME, t1 = longs[k] / whole * TIME; let far = run; l.forEach((q, i) => { if (i) far += Math.hypot(q.x - l[i - 1].x, q.y - l[i - 1].y); late.set(q, Math.round(far / whole * TIME * .85)); }); run += longs[k]; return `<path class="bed" style="--late:${Math.round(t0)}ms" d="${d}"/><path class="run" pathLength="1" style="--late:${Math.round(t0)}ms;--time:${Math.round(t1)}ms" d="${d}"/>`; }).join('');
  const turn = last.x + x0 + 30 > document.documentElement.clientWidth ? -1 : 1, stitch = at.map((q) => `<g style="--late:${late.get(q) || 0}ms">${['back', 'front'].map((c) => cross(f1(q.x), f1(q.y), c, f1(R))).join('')}</g>`).join('');
  const svg = `<svg id="pulled" viewBox="0 0 ${f1(w)} ${f1(h)}" style="left:${f1(x0)}px;top:${f1(y0)}px;width:${f1(w)}px;height:${f1(h)}px;--time:${TIME}ms;--w:${f1(Math.max(1.7, R * .4))}" aria-hidden="true">${paths}${stitch}${at.length > 1 ? `<g style="--late:${TIME}ms"><path class="ndl" transform="translate(${f1(last.x + R * turn)} ${f1(last.y)}) scale(${.072 * turn} .072) translate(-128 -226)" d="${LINES.N}"/></g>` : ''}</svg>`;
  document.body.insertAdjacentHTML('beforeend', `${svg}<div id="tag">${wordsOf(kin, lit.reduce((a, x) => a + x.of.filter((c) => ids.has(c.id)).length, 0))}</div>`);
  box.classList.add('pulled'); document.documentElement.classList.add('pulling');
  now = { key: kin.key, box, at: m, kin, touch }; place(m, Math.min(...ys), Math.max(...ys));
}
// The words hang above the thread, clear of the finger, or below it where there is no room.
function place(m, top, foot) {
  const t = $('tag'), w = t.offsetWidth, h = t.offsetHeight, room = document.documentElement.clientWidth, side = wide() ? document.querySelector('main').getBoundingClientRect().left + 20 : 14, x = Math.min(scrollX + room - w - 14, Math.max(scrollX + side, m.x - w / 2)), gap = now.touch ? 30 : 20, up = top - h - gap;
  t.style.left = `${x}px`; t.style.top = `${up > scrollY + 8 ? up : foot + gap + 6}px`;
}
function letGo() {
  clearTimeout(later); next = null; if (!now) return;
  now.box.classList.remove('pulled'); document.documentElement.classList.remove('pulling'); $('pulled')?.remove(); $('tag')?.remove(); now = null; pinned = false;
}
// After letting go it stays, and the words get their way to the cases.
function keep() {
  if (!now) return; pinned = true; const t = $('tag'), { kin } = now; t.classList.add('kept');
  if (kin.op && kin.list.length > 1) { const was = t.offsetHeight; t.insertAdjacentHTML('beforeend', `<button data-thread="${esc(kin.key)}">See them one by one</button>`); const y = parseFloat(t.style.top); if (y < now.at.y && y - (t.offsetHeight - was) > scrollY + 8) t.style.top = `${y - (t.offsetHeight - was)}px`; }
  if (!told.pulled) tell('pulled', 1);
}

/* ---------- a finger, or the button of the mouse, held down ---------- */
let hold = 0, holding = false, from = null, quietClick = false;
const clearHold = () => { clearTimeout(hold); hold = 0; };
function press(box, x, y, touch) {
  clearHold(); from = { x, y };
  hold = setTimeout(() => { hold = 0; if (document.getElementById('air')) return; const m = nearest(box, from.x + scrollX, from.y + scrollY, touch ? 30 : 10); if (!m) return; holding = true; pull(box, m, touch); if (touch) try { navigator.vibrate?.(9); } catch { /* not every phone can */ } }, HOLD);
}
function drag(box, x, y, touch) {
  if (!holding) { if (from && Math.hypot(x - from.x, y - from.y) > SLACK) clearHold(); return; }
  const m = nearest(box, x + scrollX, y + scrollY, touch ? 30 : 10); if (m) pull(box, m, touch);
}
function release() { clearHold(); if (!holding) return false; holding = false; keep(); return true; }
const bound = new WeakSet();
function bind(box) {
  if (bound.has(box)) return; bound.add(box);
  box.addEventListener('touchstart', (e) => { if (e.touches.length > 1) { clearHold(); return; } const t = e.touches[0]; press(box, t.clientX, t.clientY, true); }, { passive: true });
  // The page scrolls as always until the finger has rested. From then on it moves along the stitches instead.
  box.addEventListener('touchmove', (e) => { const t = e.touches[0]; drag(box, t.clientX, t.clientY, true); if (holding && e.cancelable) e.preventDefault(); }, { passive: false });
  box.addEventListener('touchend', (e) => { if (release() && e.cancelable) e.preventDefault(); }, { passive: false });
  box.addEventListener('touchcancel', () => { release(); });
  box.addEventListener('contextmenu', (e) => { if (matchMedia('(pointer:coarse)').matches) e.preventDefault(); });
}
document.addEventListener('pointerdown', (e) => {
  // A mouse pressed on a stitch that is already followed keeps its thread.
  quietClick = false; const stays = now && !pinned && e.pointerType === 'mouse' && boxOf(e.target) === now.box;
  if (now && !stays && !e.target.closest?.('#tag')) { const was = pinned; letGo(); if (was) { const box = boxOf(e.target); if (box) quietClick = true; } }
  const box = e.pointerType === 'mouse' && e.button === 0 && boxOf(e.target); if (box) press(box, e.clientX, e.clientY, false);
});
document.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && release()) quietClick = true; });
// The click that ends a hold, or that only puts a thread away, does not also open the month under it.
document.addEventListener('click', (e) => { if (!quietClick) return; quietClick = false; if (boxOf(e.target)) { e.stopPropagation(); e.preventDefault(); } }, true);

/* ---------- only pointing at it ---------- */
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return; const box = boxOf(e.target);
  if (holding) return now && drag(now.box, e.clientX, e.clientY, false);
  if (e.buttons) return box && drag(box, e.clientX, e.clientY, false);
  if (pinned || (!box && !now)) { next = null; return clearTimeout(later); }
  const m = box && !document.getElementById('air') && nearest(box, e.pageX, e.pageY, 8), to = m ? family(m.of[m.of.length - 1]).key : ''; if (next === to) return; clearTimeout(later); next = null;
  if (m && now?.key === to && now.box === box) return;
  // It waits a moment, so that a pointer on its way to somewhere else pulls nothing.
  next = to; later = setTimeout(() => { next = null; if (m && box.isConnected) pull(box, m, false); else letGo(); }, m ? (now ? 60 : 130) : 160);
}, { passive: true });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') letGo(); });
addEventListener('resize', letGo); addEventListener('blur', () => { clearHold(); });
document.addEventListener('scroll', (e) => { if (e.target.id === 'pages') { letGo(); seen.box = null; } }, { capture: true, passive: true });

/* ---------- after each page ---------- */
// On a phone nothing shows that a stitch can be held, so one line says it until it has been done once, and for a week at most.
function drawn() {
  letGo(); clearHold(); holding = false; seen.box = null;
  const boxes = [...document.querySelectorAll('main :is(.year,svg.weave.small)')].filter((b) => boxOf(b)); boxes.forEach(bind);
  if (told.pulled || wide() || cases.length < 8 || (told.hint && told.hint < addDays(day(), -6))) return;
  const box = boxes.find((b) => b.closest('.page') === (onHeat() || null)) || boxes[0], keys = box && marksIn(box).map((m) => family(m.of[0]).key); seen.box = null;
  if (!keys || new Set(keys).size === keys.length) return; if (!told.hint) tell('hint', day());
  (box.matches('.year') ? $('pages') : box).insertAdjacentHTML('afterend', '<p class="each holdme">Hold a stitch to follow its thread.</p>');
}
const safe = (f) => (...a) => { try { return f(...a); } catch (e) { console.error(e); } };
return { threads: safe(drawn), dropThread: safe(letGo), pulling: () => !!now };
})();
