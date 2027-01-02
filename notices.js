// The bell: what has happened since you last looked, and the reminders you asked for.
// Every notice is worked out from the cases, goals and settings on this phone, so nothing is sent anywhere and nothing piles up.
// The app cannot ring while it is closed. A reminder waits under the bell until it is opened.
const NOTICE = { sign: ['Signatures', 'When cases are signed, and on Mondays the ones still waiting'], badge: ['Badges', 'When you earn a new one'], goal: ['Goals', 'When one is done, and a week before one ends'], after: ['How patients did', '30 days after a major operation'], backup: ['Backup', 'After a week with new cases that are not backed up'] };
const EVERY = { off: 'Off', daily: 'Every day', work: 'Weekdays', weekly: 'Every Friday' };
let alerts = null, looked = 0; // { seen: when the list was last opened, off: [kinds], every, time }
function cleanAlerts(a) {
  const x = a && typeof a === 'object' ? a : {};
  return { seen: +x.seen > 0 ? +x.seen : Date.now(), off: Array.isArray(x.off) ? Object.keys(NOTICE).filter((k) => x.off.includes(k)) : [], every: Object.hasOwn(EVERY, x.every) ? x.every : 'off', time: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time) ? x.time : '19:00' };
}
async function keepAlerts(next) { const was = alerts; alerts = cleanAlerts({ ...alerts, ...next }); try { await Store.set('alerts', alerts); } catch (e) { alerts = was; failed(e); } }
const at8 = (d) => new Date(`${d}T08:00`).getTime(), logged = (c) => c.made || new Date(`${c.date}T12:00`).getTime();
// The latest time a logging reminder fell due, going back "skip" of them.
function lastDue(skip = 0) {
  if (alerts.every === 'off') return 0;
  for (let i = 0; i < 30; i++) {
    const t = new Date(`${daysAgo(i)}T${alerts.time}`), d = t.getDay();
    if (t > Date.now() || (alerts.every === 'work' && (d === 0 || d === 6)) || (alerts.every === 'weekly' && d !== 5)) continue;
    if (!skip--) return t.getTime();
  }
  return 0;
}
function goalNotices() {
  const out = [], today = day(), now = Date.now(), ends = (d) => { const n = between(today, d); return n < 1 ? 'Last day' : `${n + 1} days left`; };
  const all = [...deptGoals().map((g) => ({ ...g, from: rotationFrom(), when: 'dept' })), ...ownGoals()];
  all.forEach((g) => {
    const from = g.when === 'week' ? monday() : g.when === 'month' ? `${today.slice(0, 8)}01` : g.from, hit = orderly(cases.filter((c) => c.date >= from && (!g.by || c.date <= g.by) && goalHit(g.what)(c))), span = g.when === 'week' ? ' this week' : g.when === 'month' ? ' this month' : '';
    if (hit.length >= g.n) return out.push({ k: 'goal', pic: 'flag', at: logged(hit[g.n - 1]), title: `Goal done: ${g.name}`, sub: `${g.n} of ${g.n}${span}`, go: 'data-go="goals"' });
    if (g.when === 'dept') return;
    const by = g.when === 'week' ? addDays(monday(), 6) : g.when === 'month' ? day(new Date(+today.slice(0, 4), +today.slice(5, 7), 0)) : g.by, warn = at8(addDays(by, g.when === 'week' ? -1 : -6)), to = `${g.n - hit.length} to go`;
    if (by < today) out.push({ k: 'goal', pic: 'flag', at: at8(addDays(by, 1)), title: `Goal ended: ${g.name}`, sub: `${hit.length} of ${g.n}`, go: 'data-go="goals"' });
    else if (warn <= now) out.push({ k: 'goal', pic: 'flag', at: warn, title: `${ends(by)}: ${g.name}`, sub: `${hit.length} of ${g.n}${span}, ${to}`, go: 'data-go="goals"' });
  });
  return out;
}
function notices() {
  if (!me || !alerts) return [];
  const now = Date.now(), out = [], signs = new Map(), names = (l) => { const u = [...new Set(l.map((c) => (c.kind === 'procedure' ? c.proc : 'Clerkship')))]; return u.length > 1 ? `${u[0]} and ${u.length - 1} more` : u[0]; };
  if (asks('sup')) cases.forEach((c) => { const s = c.sign ? [c.sign.name, c.sign.at] : verified(c) ? [c.sub.by, c.sub.at] : null; if (!s) return; const k = `${s[0]}|${day(new Date(s[1]))}`, g = signs.get(k) || { by: s[0], at: 0, list: [] }; g.at = Math.max(g.at, +new Date(s[1])); g.list.push(c); signs.set(k, g); });
  signs.forEach((g) => out.push({ k: 'sign', pic: 'pen', at: g.at, title: `${g.by} signed ${g.list.length === 1 ? 'a case' : `${g.list.length} cases`}`, sub: names(g.list), go: g.list.length === 1 ? `data-open="${esc(g.list[0].id)}"` : `data-look="${esc(g.by)}"` }));
  const left = unsigned().length;
  if (left) out.push({ k: 'sign', pic: 'pen', at: at8(monday()), title: `${left} ${left === 1 ? 'case is' : 'cases are'} not signed`, sub: 'Choose a supervisor to sign them', go: 'data-go="cases"' });
  earned().forEach((b) => b.c && out.push({ k: 'badge', badge: face(b.t, b.n), at: logged(b.c), title: `New badge: ${b.t.name}`, sub: words(b.t, b.n), go: `data-badge="${esc(b.id)}"` }));
  out.push(...goalNotices());
  const due = afterDue(), nd = due.length; if (nd) out.push({ k: 'after', pic: 'clock', at: at8(addDays(due[nd - 1].date, DAYS30)), title: `How did ${nd === 1 ? 'one patient' : `${nd} patients`} do?`, sub: 'A month has passed since the operation', go: 'data-after=""' });
  if (!tester && backupDue()) out.push({ k: 'backup', pic: 'box', at: (lastBackup || Math.min(...cases.map(logged))) + 7 * 864e5, title: 'Time to back up', sub: lastBackup ? `Your last one was on ${nice(day(new Date(lastBackup)))}` : 'You have not saved one yet', go: 'data-go="backup"' });
  const remind = lastDue(), last = Math.max(0, ...cases.map(logged));
  if (remind && last < (lastDue(1) || remind - 864e5)) out.push({ k: 'log', pic: 'clock', at: remind, title: 'Anything to log?', sub: last ? `Your last case was logged on ${nice(day(new Date(last)))}` : 'You have not logged a case yet', go: 'data-go="log"' });
  return out.filter((n) => !alerts.off.includes(n.k) && n.at <= now && n.at > now - 30 * 864e5).sort((a, b) => b.at - a.at).slice(0, 40);
}
// It swings once when there is more under it than the last time it was drawn.
let bellWas = 0;
const bell = () => { const n = notices().filter((x) => x.at > alerts.seen).length, more = n > bellWas; bellWas = n; return `<button class="bell ${more ? 'rings' : ''}" data-go="notices" aria-label="Notifications${n ? `, ${n} new` : ''}">${icon('bell')}${n ? `<b>${n > 9 ? '9+' : n}</b>` : ''}</button>`; };
function noticesView() {
  const list = notices(), t0 = at8(day()) - 8 * 36e5, when = (t) => (t >= t0 ? 'Today' : t >= t0 - 864e5 ? 'Yesterday' : t >= t0 - 6 * 864e5 ? 'This week' : 'Earlier'), clock = (t) => (t >= t0 - 864e5 ? new Date(t).toTimeString().slice(0, 5) : nice(day(new Date(t))).slice(0, -5));
  if (location.hash === '#notices' && Date.now() - looked > 1000) { noticesView.from = alerts.seen; keepAlerts({ seen: Date.now() }); }
  looked = Date.now();
  if (!list.length) return '<h2>Nothing new</h2><p class="mute">Signatures, badges, goals and your reminders appear here.</p>';
  return [...new Set(list.map((n) => when(n.at)))].map((w) => `<h3 class="cap">${w}</h3><div class="rows">${list.filter((n) => when(n.at) === w).map((n) => `<button class="row ${n.at > noticesView.from ? 'new' : ''}" ${n.go}>${n.badge ? patchSvg(n.badge) : icon(n.pic)}<span><b>${esc(n.title)}</b><span class="mute">${esc(n.sub)}</span></span><span class="mute">${clock(n.at)}</span></button>`).join('')}</div>`).join('');
}
const onOff = (k, on) => `<div role="radiogroup" aria-label="${NOTICE[k][0]}">${chips(`alert-${k}`, [['on', 'On'], ['off', 'Off']], on ? 'on' : 'off', 'chips words')}</div>`;
const alertsView = () => `${toProfile()}<div class="rows still">${Object.entries(NOTICE).map(([k, [t, sub]]) => `<div class="row plainrow"><span><b>${t}</b><span class="mute">${sub}</span></span>${onOff(k, !alerts.off.includes(k))}</div>`).join('')}</div><p class="under">These wait under the bell. Nothing is sent to your email or lock screen.</p>`;
const reminderView = () => `${toProfile()}<p class="mute">A nudge when a day or a week has passed and you have not logged a case.</p><div role="radiogroup" aria-label="Remind me">${chips('every', Object.entries(EVERY), alerts.every, 'chips words')}</div>
  <div id="attime" ${alerts.every === 'off' ? 'hidden' : ''}>${card(`<div class="r"><label for="time">At</label><input id="time" name="time" type="time" value="${alerts.time}"></div>`)}</div><p class="under">It waits under the bell the next time you open STITCH. It cannot ring while the app is closed.</p>`;
function alertInput(t) {
  if (t.name === 'every') { keepAlerts({ every: t.value }); $('attime').hidden = t.value === 'off'; }
  else if (t.name === 'time') { if (t.value) keepAlerts({ time: t.value }); }
  else { const k = t.name.slice(6); keepAlerts({ off: t.value === 'off' ? [...alerts.off, k] : alerts.off.filter((x) => x !== k) }); }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-look]'); if (b) { search = b.dataset.look; filter = { kind: '', proc: '' }; openCase = null; go('cases'); } });
// A window left open keeps its bell up to date.
setInterval(() => { const b = document.querySelector('.bell'); if (b && !document.hidden) b.outerHTML = bell(); }, 60000);
