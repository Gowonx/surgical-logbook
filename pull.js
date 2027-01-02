// Pull the pace line to another date. On Progress > Pace the dotted line runs on from today at the speed of the last months. Its end can be pulled, and the
// line under it says at once how many cases a month that takes and when it gets there. What comes out can be kept as a goal. Letting it go changes nothing else.
let paceAt = null; // what roadView in progress.js drew last: { c, done, gone, span, from, x, y, perDay, reach }
const { pullDrawn } = (() => {
const quiet2 = matchMedia('(prefers-reduced-motion:reduce)'), SVGNS = 'http://www.w3.org/2000/svg';
let p = null, svg = null, rate = 0, own1 = 0, sub = null, was = '', turn1 = 0;
const unit = () => (p.c.unit === 'week' ? 7 : 30.4), left = () => p.c.n - p.done, room = () => p.span - p.gone;
// The most that can be asked for: everything in a month, or 50, which is the most a goal can have.
const most = () => Math.min(GOAL_MAX, Math.max(2, left()));
const endOf = (r) => { const d = r > 0 ? left() / r : Infinity; return d <= room() ? { d: p.gone + d, v: p.c.n } : { d: p.span, v: p.done + r * room() }; };
function pullDrawn() {
  cancelAnimationFrame(turn1); svg = [...document.querySelectorAll('main svg.road')].find((s) => !s.closest('.angle')); p = paceAt; if (!svg || !p?.reach || !p.c || angle !== 'pace' || room() < 14) return;
  own1 = Math.max(1, p.perDay * unit()); rate = own1; sub = svg.closest('.cloth,.angled').querySelector('.pace'); was = sub.innerHTML;
  const old = document.createElementNS(SVGNS, 'g'); old.setAttribute('class', 'mypace'); [...svg.querySelectorAll('circle:not(.now)')].forEach((c) => old.append(c)); svg.querySelector('.base').after(old);
  const g = document.createElementNS(SVGNS, 'g'); g.id = 'pull'; g.innerHTML = '<path class="line"/><g class="grip" tabindex="0" role="slider" aria-label="Your pace from here"><circle class="reach1" r="24"/><circle class="ring" r="9"/><path class="arrows" d="M-15 -3l-4 3l4 3M15 -3l4 3l-4 3"/></g>'; svg.append(g);
  sub.insertAdjacentHTML('beforeend', ' <span class="pullhint">Pull the end of the dotted line to try another pace.</span>');
  const leg = svg.parentElement.querySelector('.legend'); (leg || svg).insertAdjacentHTML('afterend', '<div class="pullbar" hidden><button type="button" data-pull="goal"></button><button type="button" data-pull="back">Back to my pace</button></div>');
  place(own1, true);
}
const grip = () => svg?.querySelector('.grip');
// Draws the line at a pace. Whole cases, because nobody does half an operation; only while it springs back is it anything between.
function place(r, mine) {
  rate = r; const day1 = r / unit(), e = endOf(day1), x0 = p.x(p.gone), y0 = p.y(p.done), x1 = p.x(e.d), y1 = p.y(e.v), f = (v) => v.toFixed(1), g = svg.querySelector('#pull');
  g.querySelector('.line').setAttribute('d', mine ? '' : `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`); grip().setAttribute('transform', `translate(${f(x1)} ${f(y1)})`); svg.classList.toggle('pulled', !mine); svg.querySelector('.gold')?.toggleAttribute('hidden', x1 > p.W - 112 && y1 < p.y(p.c.n) + 16);
}
const when = (d) => { const k = addDays(p.from, Math.round(d)); return p.c.unit === 'week' ? nice(k).slice(0, -5) : `${FULL[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`; };
function early(d) {
  const n = Math.round(p.span - d), what = p.c.end === 'Exam' ? 'the exam' : 'the end', say = (k, w) => `${k} ${w}${k === 1 ? '' : 's'} before ${what}`; if (n < 7) return `just before ${what}`; return n < 60 ? say(Math.round(n / 7), 'week') : say(Math.round(n / 30.4), 'month');
}
function words1() {
  const e = endOf(rate / unit()), n = Math.round(rate), t = e.v >= p.c.n ? `At <b>${n} a ${p.c.unit}</b> you finish ${p.c.unit === 'week' ? 'on' : 'in'} <b>${when(e.d)}</b>, ${early(e.d)}.` : `At <b>${n} a ${p.c.unit}</b> you will have about <b>${Math.round(e.v)} of ${p.c.n}</b> by ${when(p.span)}.`;
  sub.style.minHeight = `${sub.offsetHeight}px`; sub.innerHTML = t; const g = grip(); g.setAttribute('aria-valuemin', 1); g.setAttribute('aria-valuemax', most()); g.setAttribute('aria-valuenow', n); g.setAttribute('aria-valuetext', sub.textContent);
  const bar = document.querySelector('.pullbar'); bar.hidden = false; bar.querySelector('[data-pull=goal]').textContent = `Make ${n} a ${p.c.unit} a goal`;
}
function set1(n) { n = Math.max(1, Math.min(most(), n)); if (n !== Math.round(rate) || !svg.classList.contains('pulled')) navigator.vibrate?.(3); cancelAnimationFrame(turn1); place(n); words1(); }
// From where the finger is: the line swings round the point of today.
function toFinger(e) {
  const r = svg.getBoundingClientRect(), k = p.W / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, a = p.x(p.gone), px = (p.x(p.span) - a) / room(), py = (p.y(p.done) - p.y(p.done + 1)), dx = Math.max(4, Math.min(x, p.x(p.span)) - a), high = y <= p.y(p.c.n) + 16;
  // Along the top edge only the date matters, and at the right edge only the height.
  const days = dx / px, v = high ? left() : Math.max(.5, (p.y(p.done) - y) / py); set1(Math.round(v / days * unit()));
}
function back1() {
  const from1 = rate, start = performance.now(), end = () => { const y = scrollY; show(false); scrollTo(0, y); grip()?.focus({ preventScroll: true }); }; if (quiet2.matches) return end();
  const step = (t) => { if (!svg.isConnected) return; const u = Math.min(1, (t - start) / 420), o = 1 + 2.1 * (u - 1) ** 3 + 1.1 * (u - 1) ** 2; place(from1 + (own1 - from1) * o); if (u < 1) turn1 = requestAnimationFrame(step); else end(); }; turn1 = requestAnimationFrame(step);
}
async function asGoal() {
  const n = Math.round(rate), what = hasTarget() ? 'exam' : 'any', g = cleanGoal({ id: uid(), what, n, when: p.c.unit }), had2 = goals.find((x) => x.what === what && x.when === p.c.unit), before = goals;
  if (!(await keepGoals(had2 ? goals.map((x) => (x === had2 ? { ...g, id: had2.id } : x)) : goals.concat(g)))) return;
  toast(`Goal set: ${n} a ${p.c.unit}`, 'Undo', async () => { if (await keepGoals(before)) show(false); }); document.querySelector('[data-pull=goal]').hidden = true;
}
let held2 = null;
document.addEventListener('pointerdown', (e) => { const g = e.target.closest?.('#pull .grip'); if (!g || !e.isPrimary || e.button) return; e.preventDefault(); held2 = e.pointerId; try { g.setPointerCapture(held2); } catch (x) { /* it still follows over the page */ } svg.classList.add('held'); document.querySelector('[data-pull=goal]').hidden = false; });
document.addEventListener('pointermove', (e) => { if (held2 === e.pointerId && svg?.isConnected) toFinger(e); });
['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, (e) => { if (held2 !== e.pointerId) return; held2 = null; svg?.classList.remove('held'); }));
document.addEventListener('keydown', (e) => {
  if (!e.target.closest?.('#pull .grip')) return; const by = { ArrowRight: -1, ArrowLeft: 1, ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
  if (by) { e.preventDefault(); e.stopPropagation(); document.querySelector('[data-pull=goal]').hidden = false; set1(Math.round(rate) + by); } else if (e.key === 'Escape' && svg.classList.contains('pulled')) { e.preventDefault(); back1(); }
}, true);
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-pull]'); if (b) b.dataset.pull === 'goal' ? asGoal() : back1(); });
return { pullDrawn };
})();
