// The tray: hold the + on a phone and the operations you do most come up under your thumb. Slide to one and let go, and the form is open with it.
// Letting go without sliding keeps the tray open, and then a tap chooses. A short tap on the + still opens an empty form, as before.
const { openTray, trayHint } = (() => {
const HOLD = 320, ROW_H = 50, still = matchMedia('(prefers-reduced-motion:reduce)');
let box = null, items = [], on = -1, hold = null, kept1 = false, ate = false;
// From the bottom, where the thumb is: what is laid out for today, then the operations logged most, then the two that start in another way.
function fill() {
  const due = laid.filter((x) => x.date <= day()).sort((a, b) => a.date.localeCompare(b.date)).slice(-2), room = Math.max(1, Math.min(6, Math.floor((innerHeight - 250) / ROW_H) - 2 - due.length));
  return [{ t: 'Lay out an operation', s: 'for tomorrow or later', go: () => newLaid() }, { t: 'Take a case from a colleague', go: () => openScanner('take') },
    ...favourites(room).reverse().map((c, i) => ({ t: c.proc, op: true, first: !i, go: (b) => handProc(c, b) })), ...due.reverse().map((x) => ({ t: x.proc, s: `laid out for ${laidFor(x.date)}`, op: true, lay: true, go: () => openLaid(x.id) }))];
}
// The form opens with the operation in it. Its name goes from the tray to its field.
function handProc(c, b) {
  const was = form, r = b?.getBoundingClientRect(), look = b && getComputedStyle(b); if (r) { const s = { font: look.font, letterSpacing: look.letterSpacing }; soon(() => carryWords([{ k: 'proc', text: c.proc, x: r.left, y: r.top, w: r.width, h: r.height }], s, fieldOrder(form, problems(form, true)))); }
  startForm({ ...blank(), proc: c.proc, group: c.group, list: c.list, size: c.size, setting: c.setting }); go('log'); putAside(was);
}
function openTray(held) {
  if (box) return; items = fill(); on = -1; kept1 = !held;
  box = document.createElement('div'); box.id = 'tray'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Log an operation you do often');
  box.innerHTML = `<div class="tscrim" data-tray="shut"></div><div class="tpanel">${items.map((x, i) => `<button class="trow ${x.op ? 'op' : 'way'} ${x.first ? 'first' : ''}" data-tray="${i}" style="--i:${items.length - i}"><svg viewBox="0 0 20 20" aria-hidden="true">${x.op ? cross(10, 10, '', 5.4) : ''}</svg><b>${esc(x.t)}</b>${x.s ? `<span>${esc(x.s)}</span>` : ''}</button>`).join('')}<p class="thint" role="status"></p><button class="tplus" data-tray="shut" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>`;
  const r = plus()?.querySelector('i').getBoundingClientRect(); if (r?.width) box.querySelector('.tplus').style.cssText = `left:${r.left}px;bottom:${innerHeight - r.bottom}px;width:${r.width}px;height:${r.height}px`;
  document.body.append(box); words(); navigator.vibrate?.(10); requestAnimationFrame(() => box?.classList.add('up')); if (kept1) settle();
}
const words = () => { if (box) box.querySelector('.thint').textContent = kept1 ? 'Tap one' : on < 0 ? 'Slide to one and let go' : 'Let go to open it'; };
// It stays open: the rest of the page cannot be reached until it is closed.
function settle() { kept1 = true; box.classList.add('stays'); words(); ['main', 'nav'].forEach((id) => { $(id).inert = true; }); document.querySelector('header').inert = true; (box.querySelector('.trow:last-of-type') || box.querySelector('.tplus')).focus({ preventScroll: true }); }
function shut(back) { if (!box) return; const b = box; box = null; items = []; ['main', 'nav'].forEach((id) => { $(id).inert = false; }); document.querySelector('header').inert = false; b.classList.remove('up'); b.classList.add('down'); setTimeout(() => b.remove(), still.matches ? 0 : 190); if (back) document.querySelector('#nav .plus')?.focus({ preventScroll: true }); }
function choose(i) { const x = items[i], b = box?.querySelector(`[data-tray="${i}"] b`); if (!x) return; openCase = null; x.go(b); shut(); }
// Which row the thumb is on. The rows are still rising when it gets there, so where they will be is what counts.
function rowAtY(y) { const p = box.querySelector('.tpanel'), top = innerHeight - p.offsetHeight; return [...box.querySelectorAll('.trow')].findIndex((r) => y >= top + r.offsetTop && y < top + r.offsetTop + r.offsetHeight); }
function light(i) { if (i === on) return; on = i; box.querySelectorAll('.trow').forEach((r, j) => r.classList.toggle('on', j === i)); words(); if (i >= 0) navigator.vibrate?.(4); }
const plus = () => document.querySelector('#nav .plus');
document.addEventListener('pointerdown', (e) => {
  const a = e.target.closest?.('#nav .plus'); ate = false; if (!a || wide() || !me || box || e.button || !e.isPrimary) return;
  a.classList.add('holding'); hold = { id: e.pointerId, x: e.clientX, y: e.clientY, open: false, timer: setTimeout(() => { if (!hold) return; hold.open = ate = true; a.classList.remove('holding'); openTray(true); }, HOLD) };
});
document.addEventListener('pointermove', (e) => {
  if (!hold || e.pointerId !== hold.id) return;
  if (!hold.open) { if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 14) drop(); return; }
  hold.moved ||= Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 24; light(rowAtY(e.clientY));
});
const drop = () => { clearTimeout(hold?.timer); plus()?.classList.remove('holding'); hold = null; };
['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, (e) => {
  if (!hold || e.pointerId !== hold.id) return; const was = hold; drop(); if (!was.open || !box) return;
  if (n === 'pointerup' && on >= 0) return choose(on); light(-1); if (was.moved && n === 'pointerup' && e.clientY < innerHeight - box.querySelector('.tpanel').offsetHeight) return shut(true); settle();
}));
// The click that follows a long hold is not a tap on the +.
document.addEventListener('click', (e) => {
  if (ate && e.target.closest?.('#nav .plus')) { ate = false; e.preventDefault(); e.stopPropagation(); return; }
  const b = e.target.closest?.('[data-tray]'); if (!b || !box) return; e.stopPropagation(); if (b.dataset.tray === 'shut') shut(true); else choose(+b.dataset.tray);
}, true);
document.addEventListener('contextmenu', (e) => { if (!wide() && e.target.closest?.('#nav .plus,#tray')) e.preventDefault(); });
document.addEventListener('dragstart', (e) => { if (e.target.closest?.('#nav .plus')) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if (!box) { if (e.key === 'ArrowUp' && e.target.closest?.('#nav .plus') && !wide()) { e.preventDefault(); openTray(false); } return; }
  const all = [...box.querySelectorAll('button')], i = all.indexOf(document.activeElement), by = { ArrowUp: -1, ArrowDown: 1 }[e.key] || (e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0);
  if (e.key === 'Escape') { e.preventDefault(); shut(true); } else if (by) { e.preventDefault(); all[(i + by + all.length) % all.length].focus(); }
}, true);
addEventListener('resize', () => { if (box && wide()) shut(); });
// Said once, when there are enough cases for the tray to be of use.
function trayHint() { if (wide() || hints.tray || cases.filter((c) => !c.example && c.kind === 'procedure').length < 4) return ''; hints = { ...hints, tray: true }; Store.set('hints', hints).catch(() => {}); return '. Next time, hold the + for the operations you do most'; }
return { openTray, trayHint };
})();
let hints = {}; // what has been said once and need not be said again
