// The moments that are sewn in front of you: a badge the first time it is opened, the thread of a recap, a signature on its way to the case, the ticks of what was just signed.
// As in flow.js nothing here decides what a page shows. The page is always drawn whole first, and a moment only covers a part of it for under a
// second and a half, or draws it once more. With motion turned off, or if anything here fails, the finished page is simply there.

/* ---------- after the next page ---------- */
const { soon, drawnNow, sewPatch, sewThread, sewDown, sewTicks, carryInk, renumber, comeIn, askHoles, coverOf, dyed, coverOff } = (() => {
const quiet = matchMedia('(prefers-reduced-motion:reduce)');
const attempt = (f) => (...a) => { try { return f(...a); } catch (e) { console.error(e); } };
let queue = [];
// What should be shown happening on the page that comes next, such as a signature on the case it was just given for.
const soon = (f) => { queue.push(f); };
const drawnNow = () => { const q = queue; queue = []; if (!quiet.matches && !document.hidden) q.forEach((f) => attempt(f)()); };
const out3 = (t) => 1 - (1 - t) ** 3, both = (t) => (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/* ---------- a cover over the picture ---------- */
// The picture to share (#postpic) is finished from the first moment, so it can be shared at once. A second canvas lies over one part of it and is
// taken away while the part is sewn. box is that part, in the pixels of the picture. frame(g, ms) says whether there is more to come.
let cover = null;
function over(cv, box, frame) {
  cover?.end();
  const s0 = getComputedStyle(cv), pad = parseFloat(s0.paddingLeft) || 0, s = Math.min((cv.offsetWidth - pad * 2) / cv.width, (cv.offsetHeight - pad * 2) / cv.height), c = document.createElement('canvas'), g = c.getContext('2d'), q = Math.min(1, s * Math.min(3, devicePixelRatio || 1) * 1.2);
  if (!(s > 0)) return;
  c.className = 'cover'; c.width = Math.ceil(box.w * q); c.height = Math.ceil(box.h * q); c.setAttribute('aria-hidden', 'true');
  c.style.cssText = `left:${cv.offsetLeft + (cv.offsetWidth - cv.width * s) / 2 + box.x * s}px;top:${cv.offsetTop + (cv.offsetHeight - cv.height * s) / 2 + box.y * s}px;width:${box.w * s}px;height:${box.h * s}px`;
  let id = 0, start = 0; const me1 = { end() { cancelAnimationFrame(id); c.remove(); removeEventListener('resize', me1.end); if (cover === me1) cover = null; } };
  const turn = (now) => { start = start || now; if (!cv.isConnected || document.hidden) return me1.end(); g.setTransform(q, 0, 0, q, -box.x * q, -box.y * q); let more = false; try { more = frame(g, now - start); } catch (e) { console.error(e); } if (more) id = requestAnimationFrame(turn); else me1.end(); };
  cover = me1; addEventListener('resize', me1.end); c.onclick = me1.end; // a tap finishes it
  cv.parentElement.append(c); g.setTransform(q, 0, 0, q, -box.x * q, -box.y * q); frame(g, 0); id = requestAnimationFrame(turn);
}

/* ---------- a badge ---------- */
// Bare cloth first. Then the ground, the picture, the number, and last the edge, which a needle sews once round.
const LAYERS = [[0, 340], [260, 620], [560, 800], [760, 1180]];
function patchSewn(cv, p, left, top, k) {
  if (quiet.matches || document.hidden) return;
  const cells = p.cells(), layers = [[], [], [], []], mx = p.w / 20 - .5, my = p.h / 20 - .5; cells.forEach((c) => layers[c[3]].push(c));
  // The ground is filled from corner to corner, the picture and the number row by row, there and back, and the edge goes round from the top.
  layers[0].sort((a, b) => a[0] + a[1] - b[0] - b[1]); [1, 2].forEach((i) => layers[i].sort((a, b) => a[1] - b[1] || (a[1] % 2 ? b[0] - a[0] : a[0] - b[0])));
  const round = (c) => (Math.atan2(c[0] - mx, my - c[1]) + Math.PI * 2) % (Math.PI * 2); layers[3].sort((a, b) => round(a) - round(b));
  const at = [0, 0, 0, 0], ARM = 7, edge = layers[3].filter((c) => c[4]);
  const arms = (g, [x, y, ink], t) => { const a = x * 10 + 1.6, b = y * 10 + 1.6, u = Math.min(1, t * 2) * 6.8, v = Math.max(0, t * 2 - 1) * 6.8; g.strokeStyle = ink; g.lineWidth = 3.1; g.beginPath(); g.moveTo(a, b); g.lineTo(a + u, b + u); if (v) { g.moveTo(a + 6.8, b); g.lineTo(a + 6.8 - v, b + v); } g.stroke(); };
  let bare = false;
  over(cv, { x: left - 14 * k, y: top - 14 * k, w: (p.w + 28) * k, h: (p.h + 28) * k }, (g, ms) => {
    g.translate(left, top); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
    if (!bare) { bare = true; const o = new Path2D(p.outline); g.fillStyle = g.strokeStyle = p.cloth; g.fill(o); g.lineWidth = 6; g.stroke(o); }
    LAYERS.forEach(([from, to], i) => {
      const l = layers[i], n = l.length + ARM, now = Math.floor(part(ms, from, to) * n);
      // What is finished is uncovered: the picture itself is underneath. The few in hand are drawn arm by arm.
      for (let j = Math.max(0, at[i] - ARM); j < Math.min(l.length, now); j++) {
        const [x, y] = l[j], t = Math.min(1, (now - j) / ARM); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(x * 10 - .2, y * 10 - .2, 10.4, 10.4); g.restore();
        if (t < 1) { g.fillStyle = p.cloth; g.fillRect(x * 10 - .2, y * 10 - .2, 10.4, 10.4); arms(g, l[j], t); }
      }
      at[i] = now;
    });
    return ms < 1180;
  });
}

/* ---------- the thread of a recap ---------- */
// base is the picture without the thread. paint(g, t) draws the knot, the thread up to t with the stitches it has passed, and the needle at its end.
function threadSewn(cv, base, box, n, paint) {
  if (quiet.matches || document.hidden) return;
  const long = Math.min(1250, 560 + n * 40);
  over(cv, box, (g, ms) => { g.clearRect(box.x, box.y, box.w, box.h); g.drawImage(base, box.x, box.y); g.save(); g.lineCap = g.lineJoin = 'round'; paint(g, both(Math.min(1, ms / long))); g.restore(); return ms < long; });
}

/* ---------- signing ---------- */
// Ticks or crosses come one after the other down the list, the whole list in a third of a second however long it is.
function sewDown(list, from = 0) {
  if (quiet.matches) return;
  const l = [...list].filter((el) => { const b = el.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; }), step = Math.min(45, 320 / Math.max(1, l.length));
  l.forEach((el, i) => { if (el.matches('path')) el.setAttribute('pathLength', 1); const late = from + i * step; el.style.animationDelay = `${late}ms`; el.classList.add('sewing'); setTimeout(() => { el.classList.remove('sewing'); el.style.animationDelay = ''; }, late + 420); });
}
// The ticks of the cases that were just signed, wherever they are on the page.
const newTicks = (ids) => sewDown(ids.map((id) => document.querySelector(`main :is([data-open="${id}"],[data-row="${id}"]) .ok path`)).filter(Boolean), 180);
// The signature goes from the pad to the page it was given for. Called while the pad is still there; what it returns is done on the next page.
function inkGoes(find) {
  const pad = document.querySelector('#pad svg'), a = pad?.getBoundingClientRect(); if (!a?.width || quiet.matches) return () => {};
  const c = pad.cloneNode(true), look = getComputedStyle(pad); c.removeAttribute('role'); c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true'); c.classList.add('carried');
  return () => {
    const to = document.querySelector(find); if (!to) return;
    // On a phone the signature is at the foot of a long page: the page opens where it lies.
    let b = to.getBoundingClientRect(); if (b.bottom > innerHeight - 190 && !document.documentElement.classList.contains('desk')) { scrollBy(0, b.top - innerHeight * .42); b = to.getBoundingClientRect(); }
    if (!b.width || b.bottom < 0 || b.top > innerHeight) return;
    c.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;stroke-width:${look.strokeWidth}`; document.body.append(c); to.style.opacity = 0;
    c.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,.1,.1,1)' }).finished.catch(() => {}).then(() => { to.style.opacity = ''; c.remove(); });
  };
}
// A number that has changed: the old one leaves upwards and the new one takes its place. The old one is only drawn (data-was in style.css), so the words of the page are right from the start.
function newNumber(el, was) {
  if (!el || quiet.matches || String(was) === el.textContent) return;
  const c = el.cloneNode(); c.dataset.was = was; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `position:absolute;left:${el.offsetLeft}px;top:${el.offsetTop}px;margin:0`; el.after(c);
  c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-45%)' }], { duration: 200, delay: 320, easing: 'ease-in', fill: 'both' }).finished.catch(() => {}).then(() => c.remove());
  el.animate([{ opacity: 0, transform: 'translateY(45%)' }, { opacity: 1, transform: 'none' }], { duration: 280, delay: 460, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
}

/* ---------- lists, fields and covers ---------- */
// New rows come in one after the other, in the order they will be read.
function rowsIn(list) { const l = [...list], step = Math.min(30, 300 / Math.max(1, l.length)); l.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, delay: i * step, easing: 'ease-out', fill: 'backwards' })); }
// When a case cannot be saved yet, the holes that are still empty open once, so the line of stitches answers too.
function holes() { if (quiet.matches) return; document.querySelectorAll('#seam circle').forEach((c, i) => { c.style.transformBox = 'fill-box'; c.style.transformOrigin = 'center'; c.animate([{ transform: 'none' }, { transform: 'scale(1.9)', fill: '#f2a81d', offset: .35 }, { transform: 'none' }], { duration: 460, delay: 60 + i * 30, easing: 'ease-out' }); }); }
// The cover of a new logbook is opened: a copy of it stays over the first page and swings away on its spine.
function coverCopy(el) {
  if (!el || quiet.matches) return () => {};
  const b = el.getBoundingClientRect(), c = el.cloneNode(true); c.inert = true; c.setAttribute('aria-hidden', 'true'); c.classList.add('opening');
  c.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`;
  return () => { document.body.append(c); c.animate([{ transform: 'perspective(1600px) rotateY(0)', opacity: 1 }, { opacity: 1, offset: .6 }, { transform: 'perspective(1600px) rotateY(-96deg)', opacity: 0 }], { duration: 620, delay: 60, easing: 'cubic-bezier(.55,0,.6,1)', fill: 'both' }).finished.catch(() => {}).then(() => c.remove()); };
}
// Light and dark change into each other instead of from one frame to the next.
function colours(change) { if (!document.startViewTransition || quiet.matches) return change(); const t = document.startViewTransition(change); [t.ready, t.finished, t.updateCallbackDone].forEach((p) => p?.catch?.(() => {})); }
return { soon, drawnNow, sewPatch: attempt(patchSewn), sewThread: attempt(threadSewn), sewDown: attempt(sewDown), sewTicks: attempt(newTicks), carryInk: (find) => attempt(inkGoes)(find) || (() => {}), renumber: attempt(newNumber), comeIn: attempt(rowsIn), askHoles: attempt(holes), coverOf: (el) => attempt(coverCopy)(el) || (() => {}), dyed: colours, coverOff: () => cover?.end() };
})();
