// How the book moves (book.js draws it): the cover opens, a page bends as it is turned, and the cover closes again.
// A page in the air is cut into upright strips that stand in a curve, each with the light that falls on it.
// Anyone who asks their device for less motion sees the pages change at once.
const STRIPS = 10, BEND = .42, calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.hidden;
const clamp1 = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp1(x); return x * x * (3 - 2 * x); };
// The slope of the paper, in degrees, at a place on the page (0 at the fold, 1 at the edge): the edge is lifted first and lands first.
const slope = (s, t) => 180 * smooth(t * (1 + BEND) - BEND * (1 - s));
const LIGHT = [-.36, .93]; // from the upper left
const shadeOf = (deg, back) => { const a = deg * Math.PI / 180, n = back ? [Math.sin(a), -Math.cos(a)] : [-Math.sin(a), Math.cos(a)]; return clamp1(1 - (n[0] * LIGHT[0] + n[1] * LIGHT[1]) / LIGHT[1]) * .5; };

// One sheet. front is what lies on the right before it is turned, back what lies on the left after it.
function sheet(front, back, parts = STRIPS) {
  const w = PAGE[0] / parts, el = document.createElement('div'); el.className = 'leafs';
  const face = (html, left) => { const f = document.createElement('div'); f.className = 'fc'; f.style.width = `${w + 1.4}px`; f.innerHTML = `<div class="fi" style="left:${left}px">${html}</div><u></u><u class="z"></u>`; el.append(f); return f; };
  const strips = [...Array(parts)].map((_, i) => { const f = face(front, -i * w), b = face(back, -(PAGE[0] - (i + 1) * w)); return { f, b, u: [...f.querySelectorAll('u'), ...b.querySelectorAll('u')] }; });
  // Lays the sheet at a moment between 0 (on the right) and 1 (on the left). Says how far it reaches to each side and how high it stands.
  const set = (t, lift = 0) => {
    let x = bookTwo() ? PAGE[0] : 0, z = lift, far = 0, near = 0, top = 0; const from = x;
    strips.forEach(({ f, b, u }, i) => {
      const d = slope((i + .5) / parts, t), a = d * Math.PI / 180, l = slope(i / parts, t), r = slope((i + 1) / parts, t);
      f.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${(-d).toFixed(2)}deg)`;
      u[0].style.opacity = shadeOf(l).toFixed(3); u[1].style.opacity = shadeOf(r).toFixed(3); u[2].style.opacity = shadeOf(r, true).toFixed(3); u[3].style.opacity = shadeOf(l, true).toFixed(3);
      x += w * Math.cos(a); z += w * Math.sin(a);
      b.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${(180 - d).toFixed(2)}deg)`; far = Math.max(far, x - from); near = Math.min(near, x - from); top = Math.max(top, z);
    });
    if (!bookTwo()) el.style.setProperty('--o', clamp1((.7 - t) * 4.5).toFixed(3)); // with one page there is no left side to land on
    return { far, near, top };
  };
  return { el, set };
}
// The cover, a stiff board.
function board(inside) {
  const el = document.createElement('div'); el.className = 'leafs cover'; el.innerHTML = `<div class="st"><div class="fc">${coverHtml()}</div><div class="fc b">${inside}</div></div>`;
  const s = el.firstChild, set = (t, lift = 0) => { s.style.transform = `translate3d(${bookTwo() ? PAGE[0] : 0}px,0,${lift}px) rotateY(${(-180 * t).toFixed(2)}deg)`; if (!bookTwo()) el.style.setProperty('--o', clamp1((1 - t) * 3.2).toFixed(3)); return { far: PAGE[0] * Math.max(0, Math.cos(Math.PI * t)), near: 0, top: PAGE[0] * Math.sin(Math.PI * t) }; };
  return { el, set };
}
const coverHtml = () => `<div class="front"><div><span class="fl">${sewnLogo}</span><b>Logbook</b><p>${esc(me.name)}</p><small>${me.field ? esc(me.field) : esc(me.rotation)}</small></div></div>`;
const ruled = (side) => `<div class="pg ${side} plainpg"></div>`;

// Puts sheets in the air above the book, with the shadow they throw.
function inAir(sheets) {
  const air = document.createElement('div'); air.className = 'air'; air.setAttribute('aria-hidden', 'true'); air.inert = true; sheets.forEach((s) => air.append(s.el));
  const cast = document.createElement('div'); cast.className = 'casts'; cast.innerHTML = '<i></i><i class="l"></i>';
  $('bk').append(cast, air); const [r, l] = cast.children;
  return {
    shade(list) { // the widest reach of all sheets
      const far = Math.max(...list.map((x) => x.far)), near = Math.min(...list.map((x) => x.near)), top = Math.max(...list.map((x) => x.top)), on = clamp1(top / 160);
      r.style.transform = `translateX(${(far - 30).toFixed(1)}px) scaleX(${(.25 + top / 420).toFixed(3)})`; r.style.opacity = (on * clamp1(far / 90)).toFixed(3);
      l.style.transform = `translateX(${(near + 30).toFixed(1)}px) scaleX(${(.2 + top / 520).toFixed(3)})`; l.style.opacity = (on * clamp1(-near / 90) * .8).toFixed(3);
    },
    end() { air.remove(); cast.remove(); },
  };
}
// Runs draw(0 to 1) for some milliseconds. Returns a way to stop it.
function run(ms, draw, end) {
  let at = 0, id = 0, over = false; const step = (now) => { at = at || now; const x = clamp1((now - at) / ms); draw(x); if (x < 1) id = requestAnimationFrame(step); else if (!over) { over = true; end(); } };
  draw(0); id = requestAnimationFrame(step); return () => { over = true; cancelAnimationFrame(id); };
}

/* ---------- turning ---------- */
// How thick the pages lie on each side of the fold.
function thick(i = bookAt) { const box = $('bkbox'), n = Math.max(1, bookPages().length - 2), f = clamp1(i / n); if (!box) return; box.style.setProperty('--lw', i > 1 ? 3 + 9 * f : 0); box.style.setProperty('--rw', 3 + 9 * (1 - f)); }
// Lifts the sheets between two places in the book. What comes back sets them anywhere between lying before (0) and lying after (1).
function liftSheets(was, i) {
  const on = i > was, two = bookTwo(), bk = $('bk'), low = Math.min(was, i), high = Math.max(was, i), more = Math.min(3, Math.floor((high - low) / (two ? 2 : 1)) - 1);
  bk.innerHTML = two ? `<div class="half">${pageHtml(low, 'lp')}</div><div class="half">${pageHtml(high + 1, 'rp')}</div><div class="foldline"></div>` : `<div class="half">${pageHtml(high, 'rp alone')}</div>`;
  const first = two ? pageHtml(low + 1, 'rp') : pageHtml(low, 'rp alone'), last = two ? pageHtml(high, 'lp') : ruled('lp');
  // From right to left: the first sheet has the page that is left, the last one the page that is reached.
  const sheets = more < 1 ? [sheet(first, last)] : [sheet(first, ruled('lp')), ...[...Array(more - 1)].map(() => sheet(ruled('rp'), ruled('lp'), 6)), sheet(ruled('rp'), last)], n = sheets.length, air = inAir(sheets), gap = .16, all = 1 + gap * (n - 1);
  const set = (t) => { t = on ? t : 1 - t; air.shade(sheets.map((s, k) => { const own = clamp1(t * all - gap * k); return s.set(own, .6 * (own < .5 ? n - k : k + 1)); })); };
  set(0); return { set, n, end: air.end };
}
// Turns to a page. A sheet that was already lifted by the pointer goes on from where it is.
function turnTo(to) {
  const i = snap(to), held = lifted?.to === i ? lifted : null; if (!held) turning?.(); const was = held ? held.was : bookAt; lifted = null;
  if (i === was) { if ($('bk')) $('bk').innerHTML = sides(i); return; }
  const done = () => { turning = null; if ($('bk')) { $('bk').innerHTML = sides(bookAt); thick(); } };
  bookAt = i; document.querySelector('.tabs')?.remove(); $('bk').insertAdjacentHTML('afterend', tabsHtml(i)); bookNo(); hideTip();
  if (calm()) return done();
  held?.stop?.(); const a = held?.air || liftSheets(was, i), from = held?.t || 0;
  const stop = run((bookTwo() ? 820 : 620) * (1 - from * .8) + 110 * (a.n - 1), (x) => { a.set(from + (1 - from) * (.45 * x + .55 * smooth(x))); if (x > .5) thick(); }, done);
  turning = () => { stop(); done(); };
}
const turnBy = (n) => turnTo(bookAt + n * (bookTwo() ? 2 : 1));

/* ---------- a page that follows the pointer or a finger ---------- */
let lifted = null, drag = null;
function lift(dir) {
  const to = snap(bookAt + dir * (bookTwo() ? 2 : 1)); if (to === bookAt || turning || calm()) return null; if (lifted?.to === to) return lifted; if (lifted) settle(true);
  lifted = { was: bookAt, to, dir, t: 0, air: liftSheets(bookAt, to) }; return lifted;
}
const carry = (l, t) => { l.t = clamp1(t); l.air.set(l.t); };
// Glides to a height, or lies down again and is a page like the others.
function glide(l, t, ms, end) { l.stop?.(); const from = l.t; l.stop = run(ms, (x) => carry(l, from + (t - from) * smooth(x)), () => { l.stop = null; end?.(); }); }
function settle(now) { const l = lifted; if (!l) return; const flat = () => { if (lifted === l) { lifted = null; l.stop?.(); if ($('bk')) $('bk').innerHTML = sides(bookAt); } }; if (now) flat(); else glide(l, 0, 120 + 420 * l.t, flat); }
// Near the outer edge of a page the edge comes up a little. A click there turns the page, and so does pulling it over.
const edgeAt = (x, y) => { const box = $('bkbox'); if (!box || !$('bk')) return 0; const r = box.getBoundingClientRect(), m = 44 * bookSize().k; if (y < r.top || y > r.bottom) return 0; return x > r.right - m && x < r.right ? 1 : x < r.left + m && x > r.left && bookTwo() ? -1 : 0; };
const reading = () => lastDesk === 'read' && wide() && !document.querySelector('dialog[open]');
document.addEventListener('pointerdown', (e) => {
  if (!reading() || e.button) return; const finger = e.pointerType !== 'mouse', d = finger ? 0 : edgeAt(e.clientX, e.clientY);
  if (finger ? !e.target.closest?.('#bkbox') : !d || e.target.closest?.('button')) return; if (!finger) e.preventDefault();
  drag = { x: e.clientX, y: e.clientY, px: e.clientX, dir: d, finger, t0: d && lifted?.dir === d ? lifted.t : 0, v: 0, on: null };
});
document.addEventListener('pointermove', (e) => {
  if (!reading()) return;
  if (drag) {
    const d = drag, x = d.x - e.clientX;
    if (!d.on && Math.abs(x) > 8 && Math.abs(x) > Math.abs(d.y - e.clientY) * 1.3) { d.dir = d.dir || Math.sign(x); turning?.(); d.on = lift(d.dir); d.on?.stop?.(); d.moved = true; }
    if (d.on) { carry(d.on, d.t0 + (x * d.dir) / (1050 * bookSize().k)); d.v = (d.px - e.clientX) * d.dir; d.px = e.clientX; } return;
  }
  if (e.pointerType !== 'mouse' || turning) return;
  const d = edgeAt(e.clientX, e.clientY);
  if (d) { if (lifted?.dir !== d || lifted.down) { const l = lift(d); if (l) { l.down = false; glide(l, .15, 240); } } } else if (lifted && !lifted.down) { lifted.down = true; settle(); }
});
const letGo = (e) => {
  const d = drag; if (!d) return; drag = null;
  if (!d.on) { const x = (d.x - e.clientX); if (e.type === 'pointerup' && (Math.abs(x) > 50 ? Math.abs(x) > Math.abs(d.y - e.clientY) * 1.6 && (!d.dir || x * d.dir > 0) : !d.finger && !d.moved)) turnBy(d.dir || Math.sign(x)); return; }
  if (e.type === 'pointerup' && (d.on.t > .38 || d.v > 4 || (d.finger && d.v >= 0 && d.on.t > .08))) turnTo(d.on.to); else { d.on.down = true; settle(); }
};
document.addEventListener('pointerup', letGo); document.addEventListener('pointercancel', letGo);

/* ---------- opening and closing ---------- */
const MIDDLE = () => (bookTwo() ? -.25 : 0); // a closed book lies in the middle of the window
function openBook() {
  if (calm()) return; turning?.(); lifted = null;
  const box = $('bkbox'), bk = $('bk'), two = bookTwo(), at = bookAt, deep = at < 2 ? 0 : Math.min(4, 1 + Math.floor(at / 8)), left = two ? pageHtml(at, 'lp') : ruled('lp');
  if (two) bk.innerHTML = `<div class="half"></div><div class="half">${pageHtml(at + 1, 'rp')}</div>`;
  const cover = board(two && at < 2 ? left : pageHtml(0, 'lp')), sheets = [...Array(deep)].map((_, k) => sheet(ruled('rp'), k === deep - 1 ? left : ruled('lp'), k === deep - 1 ? STRIPS : 6)), air = inAir([...sheets, cover]), n = sheets.length;
  box.classList.add('bkshut'); thick(0);
  const ms = 980 + n * 90, done = () => { turning = null; box.classList.remove('bkshut'); box.style.translate = ''; if ($('bk')) { $('bk').innerHTML = sides(bookAt); thick(); bk.parentNode.classList.remove('bkopening'); } };
  box.classList.add('bkopening');
  const stop = run(ms, (x) => {
    const now = x * ms, c = smooth((now - 120) / 640); box.style.translate = `${MIDDLE() * (1 - smooth(now / 720)) * 100}% 0`;
    const reach = [cover.set(c, 1 + n * .6)]; if (c >= 1) cover.set(1, 0);
    sheets.forEach((s, k) => { const t = clamp1((now - 330 - k * 90) / 620); reach.push(s.set(.5 * t + .5 * smooth(t), .6 * (t < .5 ? n - k : k + 1))); });
    air.shade(reach); if (c >= .98) box.classList.remove('bkshut'); if (now > 760) thick();
  }, done);
  turning = () => { stop(); done(); };
}
let closing = false;
function closeBook(then) {
  if (calm() || closing) return then(); turning?.(); lifted = null; closing = true;
  const box = $('bkbox'), two = bookTwo(), bk = $('bk'); document.querySelector('.tabs')?.classList.add('gone');
  if (two) bk.innerHTML = `<div class="half"></div><div class="half">${pageHtml(bookAt + 1, 'rp')}</div>`;
  const cover = board(two ? pageHtml(bookAt, 'lp') : ruled('lp')), air = inAir([cover]), end = () => { turning = null; closing = false; then(); }; box.classList.add('bkshut');
  const stop = run(560, (x) => { const c = 1 - smooth(x * 1.12); air.shade([cover.set(c, 1)]); box.style.translate = `${MIDDLE() * smooth(x * 1.05) * 100}% 0`; }, end);
  turning = () => { stop(); turning = null; closing = false; };
}
