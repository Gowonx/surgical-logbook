// A case handed to the colleague who was in theatre too. It goes from screen to camera as a QR code: no account, no internet, nothing in between.
// What both of them saw goes across. What belongs to one of them stays: the part they played, the firm, notes and the signature.
const { openHand, takeCase, takeLink, readTake } = (() => {
const WAYS = ['', 'Elective', 'Emergency'], SEXES = ['', 'Male', 'Female'], WHEN1 = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const no = (list, v) => list.indexOf(v) + 1, by = (list, n) => list[n - 1] || '';
// A short list instead of names for each part, so that the code stays coarse enough to scan from arm's length.
function pack(c) {
  const a = [1, c.date, c.kind === 'procedure' ? c.proc : '', c.group || '', c.list || '', c.dx, c.ind || '', no(AGES, c.age), SEXES.indexOf(c.sex || ''), WAYS.indexOf(c.urgency || ''), c.size === 'Major' ? 1 : c.size === 'Minor' ? 2 : 0, no(SETTINGS, c.setting), c.hospital, c.sup || '', c.approach || '', c.mins || 0, c.loss || '', c.comp || ''];
  while (!a[a.length - 1]) a.pop();
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(a)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const takeLink = (c) => `${location.origin}${location.pathname}#take-${pack(c)}`;
// Reads a code. Everything in it is checked by the same rule as a case from a backup file. Anything that is not a case gives null.
function readTake(text) {
  const m = /(?:^|#)take-([\w-]{20,3000})$/.exec(String(text)); if (!m) return null;
  try {
    const a = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0)))); if (!Array.isArray(a) || a[0] !== 1 || !WHEN1.test(a[1])) return null;
    const s = (i) => (typeof a[i] === 'string' ? a[i] : ''), op = !!s(2), c = clean({ id: 'taken', kind: op ? 'procedure' : 'clerked', date: a[1], proc: s(2), group: s(3), list: s(4), dx: s(5), ind: s(6), age: by(AGES, a[7]), sex: SEXES[a[8]], urgency: WAYS[a[9]], size: ['', 'Major', 'Minor'][a[10]], setting: by(SETTINGS, a[11]), hospital: s(12), sup: s(13), approach: s(14), mins: +a[15] || 0, loss: s(16), comp: s(17) });
    if (!c.proc && !c.dx) return null; ['dx', 'ind'].forEach((k) => { if (looksPrivate(c[k])) c[k] = ''; });
    delete c.id; delete c.made; delete c.role; delete c.rotation; delete c.notes; return c;
  } catch (e) { return null; }
}

/* ---------- giving ---------- */
function openHand(id) {
  const c = cases.find((x) => x.id === id); if (!c) return;
  const q = qrcode(0, 'L'); try { q.addData(takeLink(c)); q.make(); } catch (e) { return toast('This case is too long for a code.'); }
  const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  let box = $('hand'); if (!box) { document.body.insertAdjacentHTML('beforeend', '<dialog id="hand" aria-labelledby="handTitle"></dialog>'); box = $('hand'); }
  const mine = [c.kind === 'procedure' && 'your part', 'your firm', asks('notes') && 'notes', asks('sup') && 'the signature'].filter(Boolean), list = mine.length > 1 ? `${mine.slice(0, -1).join(', ')} and ${mine[mine.length - 1]}` : mine[0];
  box.innerHTML = `<div class="handtop"><h2 id="handTitle">Hand it to a colleague</h2><button class="link" data-hand="shut">Close</button></div>
    <figure class="label"><svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR code with this case" shape-rendering="crispEdges"><path d="${d}"/></svg><figcaption><b>${esc(c.kind === 'procedure' ? c.proc : c.dx)}</b><span>${nice(c.date)}</span></figcaption></figure>
    <div class="handhow"><p>In STITCH, they hold the <b>+</b> and choose <b>Take a case from a colleague</b>. Their phone’s camera can read it too.</p><p class="mute">${list[0].toUpperCase()}${list.slice(1)} stay with you. They choose their own part.</p></div>`;
  box.showModal();
}
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-hand]'); if (b) b.dataset.hand === 'shut' ? $('hand').close() : openHand(b.dataset.hand); else if (e.target.id === 'hand') e.target.close(); });

/* ---------- taking ---------- */
const same = (x) => cases.find((c) => c.kind === x.kind && c.date === x.date && (c.proc || '') === (x.proc || '') && plain(c.dx) === plain(x.dx) && c.age === x.age && c.sex === x.sex);
function takeCase(text) {
  const x = readTake(text); if (!x) return toast('This code is not a case from STITCH.');
  const had1 = same(x); if (had1) { openCase = had1.id; go('cases'); return toast('This case is already in your logbook.'); }
  const was = form, mine = blank(), f = { ...mine, ...x, hospital: x.hospital || mine.hospital, dateSet: true };
  startForm(f); sayTell(f, 'From a colleague. '); if (location.hash === '#log') { show(); } else go('log'); putAside(was);
  soon(landed);
}
// It comes in from above, as if it had been passed across the table: each field that came with it is set down in turn.
function landed() {
  const order = fieldOrder(form, problems(form, true)); let n = 0;
  order.forEach((k) => { const box = document.querySelector(`#case [data-f="${k}"]`), v = box?.querySelector('input:checked+span') || box?.querySelector('#proc .val,input#proc,textarea'); if (!v || !form[k]) return; v.animate([{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 60 * n++, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' }); });
  ($('seam')?.querySelectorAll('path:not(.cut)') || []).forEach((p, i) => { p.setAttribute('pathLength', 1); p.classList.add('sewing'); p.style.animationDelay = `${120 + 60 * i}ms`; });
}
return { openHand, takeCase, takeLink, readTake };
})();
