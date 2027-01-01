// How many cases a rotation asks for, when the usual numbers do not fit.
// In a private logbook the person sets them, for each hospital and firm: { "hospital|firm": { weeks, rows: [{ what, n, max }] } }.
// "what" is anything a goal can count. "n" is the minimum. "max" is the most that count towards it, or 0 for no limit: extra cases stay in the logbook.
// Everything on screen reads the numbers through department() in goals.js. When an institution sets them, a set of the same shape goes in at
// setNumbers(), marked by: 'inst', and the pages below then show it without a way to change it.
let volumes = {}, volForm = null;
const VOL_MAX = 300, VOL_WEEKS = 104, VOL_ROWS = 40;
const firmKey = (firm) => specOf(firm) || String(firm || '').trim().toLowerCase();
const volKey = (firms) => `${me.hospital.trim().toLowerCase()}|${firms.join('+')}`;

function cleanSet(v) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.rows)) return null;
  const whole = (x, low, top) => Math.min(top, Math.max(low, Math.round(+x) || low)), seen = new Set();
  const rows = v.rows.filter((r) => r && isCount(r.what) && !seen.has(r.what) && seen.add(r.what)).slice(0, VOL_ROWS).map((r) => { const n = whole(r.n, 1, VOL_MAX), max = whole(r.max, 0, VOL_MAX); return { what: r.what.slice(0, 122), n, max: max ? Math.max(n, max) : 0 }; });
  return rows.length ? { weeks: whole(v.weeks, 1, VOL_WEEKS), rows } : null;
}
function cleanVolumes(all) {
  if (!all || typeof all !== 'object' || Array.isArray(all)) return {};
  return Object.fromEntries(Object.entries(all).slice(0, 100).map(([k, v]) => [k.slice(0, 300), cleanSet(v)]).filter(([k, v]) => v && k !== '__proto__'));
}
const setNumbers = (firms) => { const v = Object.hasOwn(volumes, volKey(firms)) && volumes[volKey(firms)]; return v ? { ...v, by: 'own' } : null; };
async function keepVolumes(next) {
  try { await Store.set('volumes', next); } catch (x) { failed(x); return false; }
  volumes = next; return true;
}

/* ---------- cases that count twice ---------- */
// A chest tube is also a minor procedure. It has its own line of stitches, but adds nothing to the total for the rotation.
let sizes = null;
const sizeOf = (name) => (sizes = sizes || new Map(Object.values(LISTS).flatMap((l) => l.groups.flatMap((g) => g.items.map((i) => [i.name, i.size]))))).get(name) || '';
function covers(a, b) {
  if (a === b) return false;
  if (a === 'any') return true;
  if (b === 'any' || a.startsWith('p:')) return false;
  if (isClerking(a) || isClerking(b)) return a === 'clerked' && isClerking(b);
  if (a === 'procedure') return true;
  if (b.startsWith('p:')) return a.startsWith(sizeOf(b.slice(2)).toLowerCase() || '?');
  return ['major', 'minor'].includes(a) && b.startsWith(a);
}
const once = (list) => list.filter((g) => !list.some((h) => covers(h.what, g.what)));
const setTotal = (rows) => once(rows).reduce((a, r) => a + r.n, 0);

/* ---------- a line of stitches with a maximum ---------- */
// Holes up to the minimum, then dots up to the most that count. A long line uses one stitch for a few cases.
function longSew(g) {
  const top = Math.max(g.n, g.max || 0), each = Math.max(1, Math.ceil(top / 60)), n = Math.ceil(g.n / each), all = Math.ceil(top / each), sewn = g.done >= top ? all : g.done >= g.n ? Math.max(n, Math.floor(g.done / each)) : Math.floor(g.done / each);
  // With a few cases to a stitch, a new case only now and then makes a new one.
  const less = g.done - 1, was = less >= top ? all : less >= g.n ? Math.max(n, Math.floor(less / each)) : Math.floor(less / each);
  return { svg: sew(sewn, all, g.cl, n, g.fresh && was < sewn), each };
}
const volNote = (g) => (!g.max ? '' : g.done > g.max ? `${g.max} count, ${g.done - g.max} extra` : g.done === g.max ? 'The most that count' : `Up to ${g.max} count`);

/* ---------- changing the numbers ---------- */
function openVolumes() {
  const d = department(), firms = d?.firms || [firmKey(me.rotation)];
  volForm = { key: volKey(firms), own: d?.by === 'own', weeks: d?.weeks || ROTATION, rows: d ? d.goals.map(([, what, n, max]) => ({ what, n, max: max || 0 })) : [] };
  go('volumes');
}
const volWeeks = () => `${volForm.weeks} ${volForm.weeks === 1 ? 'week' : 'weeks'}`;
const volSum = () => (volForm.rows.length ? `<b>${setTotal(volForm.rows)}</b> cases in <b>${volForm.weeks}</b> ${volForm.weeks === 1 ? 'week' : 'weeks'}, about <b>${Math.ceil(setTotal(volForm.rows) / volForm.weeks)}</b> a week.` : '');
function volumesView() {
  const f = volForm, used = new Set(f.rows.map((r) => r.what)), opt = (v, t) => (used.has(v) ? '' : `<option value="${esc(v)}">${esc(t)}</option>`), seen = new Set();
  const names = pickerParts().parts.map((p) => { const o = p.groups.flatMap((g) => g.items.map((i) => i.name)).filter((n) => !seen.has(n) && seen.add(n)).map((n) => opt(`p:${n}`, n)).join(''); return o ? `<optgroup label="${esc(p.title)}">${o}</optgroup>` : ''; }).join('');
  const step = (i, k, v, title, name) => `<div class="vstep"><span class="mute" aria-hidden="true">${title}</span><div><button type="button" data-vol="step|${i}|${k}|-1" aria-label="${esc(name)}, ${title.toLowerCase()}: one fewer">−</button><input name="${k}" data-row="${i}" inputmode="numeric" maxlength="3" autocomplete="off" value="${v || ''}" placeholder="${k === 'max' ? 'None' : ''}" aria-label="${esc(name)}, ${title.toLowerCase()}"><button type="button" data-vol="step|${i}|${k}|1" aria-label="${esc(name)}, ${title.toLowerCase()}: one more">+</button></div></div>`;
  return `<form id="volform" novalidate><h2>${esc(department()?.name || me.rotation)}</h2><p class="mute">${esc(me.hospital)}</p>
    <div class="vweeks"><span>Length</span><div><button type="button" data-vol="weeks|-1" aria-label="One week fewer">−</button><b id="vweeks" role="status">${volWeeks()}</b><button type="button" data-vol="weeks|1" aria-label="One week more">+</button></div></div>
    ${f.rows.map((r, i) => { const name = goalName(r.what); return `<div class="vrow" data-f="r${i}"><div class="line"><b>${esc(name)}</b><button type="button" class="link danger" data-vol="drop|${i}" aria-label="Remove ${esc(name)}">Remove</button></div><div class="vpair">${step(i, 'n', r.n, 'Minimum', name)}${step(i, 'max', r.max, 'Maximum', name)}</div></div>`; }).join('')}
    <div data-f="add"><label class="sr" for="vadd">Add something to count</label><select id="vadd"><option value="">Add something to count</option><optgroup label="Cases">${Object.keys(COUNTS).map((k) => opt(k, goalName(k))).join('')}</optgroup>${names}</select></div>
    <p class="split" role="status">${volSum()}</p><p class="mute small">The maximum is the most cases that count. Extra cases stay in your logbook.</p>
    <button class="main wide">Save numbers</button>${f.own ? `<button type="button" class="link wide" data-vol="usual">${usualNumbers() ? 'Go back to the usual numbers' : 'Remove these numbers'}</button>` : ''}</form>`;
}
async function volClick(b) {
  const [what, i, k, by] = b.dataset.vol.split('|'), f = volForm;
  if (what === 'open') return openVolumes();
  if (what === 'usual') {
    const was = volumes, next = { ...volumes }; delete next[f.key];
    if (await keepVolumes(next)) { volForm = null; go(cameFrom); toast('Your numbers were removed', 'Undo', async () => { if (await keepVolumes(was)) show(false); }); }
    return;
  }
  if (what === 'drop') { f.rows.splice(+i, 1); show(false); return $('vadd').focus({ preventScroll: true }); }
  if (what === 'weeks') { f.weeks = Math.min(VOL_WEEKS, Math.max(1, f.weeks + +i)); $('vweeks').textContent = volWeeks(); } else {
    const r = f.rows[i], add = +by;
    // The first step up from "None" starts at the minimum, and a step below the minimum goes back to "None".
    if (k === 'n') { r.n = Math.min(VOL_MAX, Math.max(1, r.n + add)); if (r.max && r.max < r.n) r.max = r.n; } else r.max = !r.max ? (add > 0 ? Math.max(1, r.n) : 0) : r.max + add < r.n ? 0 : Math.min(VOL_MAX, r.max + add);
    const row = b.closest('.vrow'); row.querySelectorAll('input').forEach((x) => { x.value = r[x.name] || ''; }); row.querySelector('.err')?.remove();
  }
  document.querySelector('.split').innerHTML = volSum();
}
function volInput(t) {
  if (t.id === 'vadd') {
    if (!t.value || volForm.rows.length >= VOL_ROWS) return;
    volForm.rows.push({ what: t.value, n: 5, max: 0 }); show(false);
    const row = [...document.querySelectorAll('.vrow')].pop(); row.scrollIntoView({ block: 'center' }); return row.querySelector('.vstep button').focus({ preventScroll: true });
  }
  t.value = t.value.replace(/\D/g, ''); volForm.rows[t.dataset.row][t.name] = +t.value;
  t.closest('[data-f]').querySelector('.err')?.remove(); document.querySelector('.split').innerHTML = volSum();
}
async function saveVolumes() {
  const f = volForm, e = {};
  f.rows.forEach((r, i) => { if (r.n < 1 || r.n > VOL_MAX) e[`r${i}`] = `Choose a minimum from 1 to ${VOL_MAX}.`; else if (r.max && r.max < r.n) e[`r${i}`] = 'The maximum is below the minimum.'; else if (r.max > VOL_MAX) e[`r${i}`] = `The maximum can be up to ${VOL_MAX}.`; });
  if (!f.rows.length) e.add = 'Add at least one thing to count.';
  if (!mark($('volform'), e)) return;
  if (await keepVolumes({ ...volumes, [f.key]: cleanSet(f) })) { volForm = null; go(cameFrom); toast('Numbers saved'); }
}
