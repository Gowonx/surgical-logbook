// An account for a private logbook, and sync: the same cases on every device, with a copy on the server.
// Off unless config.js names a server and the person signs in and turns it on. The phone's own copy always comes first: the app never waits for the server.
//
// For everything it has sent or received, a device keeps a "base": the version both sides last agreed on. Comparing with it shows what changed here,
// so nothing has to be written down while someone logs a case. Rules that keep cases safe:
// - A case that is missing here without having been deleted is put back, never deleted elsewhere.
// - A case changed on one device and deleted on another is kept.
// - When two devices changed the same case, a signed version wins, or else the later one. The other version is offered to the person.
// - The server keeps whatever is replaced or deleted for 90 days (server/sync.sql).
const NO_SYNC = { user: '', on: false, cursor: 0, epoch: '', last: 0 };
let clashes = []; // versions of cases that lost to another device's: { id, at, other }. Shown on every device until the person has chosen
let sync = { ...NO_SYNC }, syncDb = null, syncState = '', syncWaiting = 0, syncStuck = 0, syncPaused = false, syncTouched = true, syncEra = 0, mix = null, wantSync = false, binned = null;
const syncing = () => !!(SRV && sync.on && session);

/* ---------- what this device remembers about the server ---------- */
function openSync() {
  return new Promise((ok) => {
    const r = indexedDB.open(`${Store.name}-sync`, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('base', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
    r.onsuccess = async () => { syncDb = r.result; await readSync(); clashes = cleanClashes(await Store.get('clashes')); ok(); };
    r.onerror = r.onblocked = () => ok(); // without it, sync stays off and the logbook works as usual
  });
}
const inSync = (store, mode, fn) => new Promise((ok, no) => { const t = syncDb.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
const readSync = async () => { sync = { ...NO_SYNC, ...(await inSync('meta', 'readonly', (s) => s.get('sync'))) }; };
const keepSync = (more) => { sync = { ...sync, ...more }; return inSync('meta', 'readwrite', (s) => s.put(sync, 'sync')); };
const keepBase = (list) => inSync('base', 'readwrite', (s) => { list.forEach((b) => (b.drop ? s.delete(b.id) : s.put(b))); });
const clearBase = () => inSync('base', 'readwrite', (s) => s.clear());
// Before this device is emptied. Whatever sync is in the middle of stops before it writes again.
async function syncForget() { syncEra++; sync = { ...NO_SYNC }; clashes = []; syncWaiting = syncStuck = 0; syncState = ''; if (syncDb) await oneAtATime('sync', async () => { await clearBase(); await keepSync(NO_SYNC); }); }

/* ---------- comparing and merging ---------- */
// The server returns the parts of a record in another order, so they are sorted before comparing. "mod" is when a case was last changed and is not part of it.
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter((e) => e[1] !== undefined).sort((a, b) => (a[0] < b[0] ? -1 : 1))) : x));
const sameAs = (kind, d) => { if (d == null) return undefined; if (kind === 'doc') return canon(d); const { mod, ...rest } = d; return canon(rest); };
const cleanClashes = (l) => {
  let room = 250000;
  return (Array.isArray(l) ? l : []).slice(0, 50).map((x) => { try { return { id: String(x.id), at: +x.at || 0, other: clean(x.other) }; } catch (e) { return null; } }).filter((x) => x && (room -= JSON.stringify(x).length) > 0);
};
const TIDY = {
  clashes: (v) => cleanClashes(v),
  me: (v) => tidyPost(v), target: cleanTarget, goals: cleanGoals, volumes: cleanVolumes, badges: cleanKept, alerts: cleanAlerts,
  posts: (l) => (Array.isArray(l) ? l : []).slice(0, 50).map((p) => ({ ...tidyPost(p), end: tidyPost({ start: p.end }).start })),
};
// A record from the server in the shape this version of the app uses, or null if it cannot read it.
function tidyRow(kind, key, data) {
  try { if (kind === 'case') { const c = clean(data); return c.id === key ? c : null; } return Object.hasOwn(TIDY, key) ? TIDY[key](data.v) : null; } catch (e) { return null; }
}
// Three-way, part by part: what only one side changed is taken from that side.
function map3(b, m, t, later) {
  const out = {};
  new Set([...Object.keys(t), ...Object.keys(m)]).forEach((k) => {
    const [B, M, T] = [b, m, t].map((x) => (x && Object.hasOwn(x, k) ? x[k] : undefined)), [cb, cm, ct] = [B, M, T].map((x) => (x === undefined ? '' : canon(x)));
    const v = cm === cb ? T : ct === cb ? M : M === undefined ? T : T === undefined ? M : later ? M : T;
    if (v !== undefined) out[k] = v;
  });
  return out;
}
const postKey = (p) => [p.level, p.hospital, p.rotation, p.start].join('|');
const list3 = (key) => (b, m, t, later) => { const by = (l) => Object.fromEntries((l || []).map((x) => [key(x), x])); return Object.values(map3(by(b), by(m), by(t), later)); };
function mergeDoc(key, b, m, t, later) {
  const whole = b === undefined ? t : later ? m : t;
  return TIDY[key]({
    me: () => (b ? map3(b, m, t, later) : t), target: () => whole, volumes: () => map3(b, m, t, later), badges: () => mergeKept(cleanKept(t), cleanKept(m)),
    alerts: () => ({ ...(b ? map3(b, m, t, later) : t), seen: Math.max(m.seen || 0, t.seen || 0) }),
    goals: () => list3((g) => g.id)(b, m, t, later), clashes: () => list3((x) => x.id)(b, m, t, later), posts: () => list3(postKey)(b, m, t, later),
  }[key]());
}
// Notes are the person's own and merge by themselves. The rest of a case, with its signature, stays together, because a supervisor signs it as a whole.
function mergeCase(b, m, t) {
  const rest = (c) => { if (!c) return ''; const { notes, ...r } = c; return sameAs('case', r); }, rank = (c) => (verified(c) ? 2 : c.sign ? 1 : 0), later = (m.mod || 0) > (t.mod || 0);
  const [B, M, T] = [b, m, t].map(rest), mine = T === B ? true : M === B ? false : rank(m) !== rank(t) ? rank(m) > rank(t) : later, win = mine ? m : t;
  const n = (c) => c.notes || '', notes = !b ? (later ? n(m) || n(t) : n(t) || n(m)) : n(m) === n(b) ? n(t) : n(t) === n(b) ? n(m) : later ? n(m) : n(t);
  let both = notes;
  // Notes written on both devices are put one after the other when they fit.
  if (n(m) !== n(t) && n(m) && n(t) && (!b || (n(m) !== n(b) && n(t) !== n(b)))) both = n(m).includes(n(t)) ? n(m) : n(t).includes(n(m)) ? n(t) : `${n(t)}\n${n(m)}`.length <= 2000 ? `${n(t)}\n${n(m)}` : notes;
  return { data: { ...win, notes: both, mod: Math.max(m.mod || 0, t.mod || 0) }, lost: M !== T && M !== B && T !== B ? (mine ? t : m) : null };
}
// What to do with one record from the server. "m" is what is here, "goneAt" when it was deleted here. In the answer, "local" is what to keep here: undefined for no change, null to remove it.
function settle(kind, key, b, m, goneAt, row, edited) {
  const t = row.data === null ? null : tidyRow(kind, key, row.data), id = `${kind}:${key}`, now = { id, kind, key, rev: row.rev, gone: row.data === null, raw: row.data, mine: undefined };
  if (row.data !== null && t == null) return { base: { ...now, bad: true, mine: m == null ? undefined : sameAs(kind, m) } }; // from a newer version of the app: left alone
  if (t && kind === 'case') t.mod = row.edited;
  now.mine = sameAs(kind, t);
  if (m == null) {
    if (!goneAt || !t) return { base: now, local: t || undefined, settled: !t };
    const same = b ? !b.gone && b.mine === now.mine : goneAt > row.edited; // deleted here, and not changed elsewhere since
    return same ? { base: now } : { base: now, local: t, settled: true };
  }
  const changed = !b || b.gone || sameAs(kind, m) !== b.mine;
  if (!t) return changed ? { base: now } : { base: now, local: null };
  if (!changed) return { base: now, local: t };
  const tidy = tidyRow(kind, key, kind === 'case' ? m : { v: m });
  if (tidy && sameAs(kind, tidy) === now.mine) return { base: { ...now, mine: sameAs(kind, m) } };
  const was = b && !b.gone && !b.bad ? tidyRow(kind, key, b.raw) : undefined;
  if (kind === 'doc') return { base: now, local: mergeDoc(key, was, m, t, edited > row.edited) };
  const x = mergeCase(was, m, t);
  return { base: now, local: x.data, lost: x.lost };
}

/* ---------- reading and writing here ---------- */
// Everything at one moment.
const snapshot = async () => {
  const out = await Store.both((s, kv, o) => {
    s.getAll().onsuccess = (e) => { o.cases = e.target.result; };
    ['gone', ...SYNCED, ...SYNCED.map((k) => `mod:${k}`)].forEach((k) => { kv.get(k).onsuccess = (e) => { o[k] = e.target.result; }; });
  });
  out.gone = out.gone || {}; out.byId = new Map(out.cases.map((c) => [c.id, c]));
  return out;
};
const here = (snap, kind, key) => (kind === 'case' ? snap.byId.get(key) : snap[key]) ?? undefined;
// Writes only where nothing has changed since it was read, so a case saved in the meantime is never overwritten. Says whether all of it was written.
async function swapIn(list) {
  const out = await Store.both((s, kv, o) => {
    o.all = true;
    list.forEach((w) => {
      const store = w.kind === 'case' ? s : kv;
      store.get(w.key).onsuccess = (e) => {
        if (sameAs(w.kind, e.target.result) !== w.expect) { o.all = false; return; }
        if (w.local === null) store.delete(w.key); else if (w.kind === 'case') s.put(w.local); else { kv.put(w.local, w.key); kv.put(w.edited, `mod:${w.key}`); }
      };
    });
  });
  return out.all;
}
const forgetGone = (ids) => (ids.length ? Store.both((s, kv) => { const r = kv.get('gone'); r.onsuccess = () => { const g = r.result || {}; ids.forEach((i) => { delete g[i]; }); kv.put(g, 'gone'); }; }) : null);

/* ---------- one round of sync ---------- */
// Half an emoji, left when a long text is cut, is refused by the database and would hold up everything sent with it.
const whole = (data) => JSON.parse(JSON.stringify(data).replace(/(\\\\)|\\u(?:d[89a-f][0-9a-f]{2}|0000)/g, '$1'));
const STOP = 'stopped';
const still2 = (era) => { if (era !== syncEra) throw new Error(STOP); };
const bases = async () => new Map((await inSync('base', 'readonly', (s) => s.getAll())).map((b) => [b.id, b]));
async function takeIn(rows, era) {
  const snap = await snapshot(), known = await bases(), writes = [], next = [], found = [], done = [];
  rows.forEach((row) => {
    const { kind, key } = row, m = here(snap, kind, key);
    const r = settle(kind, key, known.get(`${kind}:${key}`), m, kind === 'case' ? snap.gone[key] : 0, row, snap[`mod:${key}`] || 0);
    next.push(r.base);
    if (r.settled) done.push(key);
    if (r.local !== undefined) writes.push({ kind, key, expect: sameAs(kind, m), local: r.local, edited: row.edited });
    if (r.lost) found.push({ id: key, at: Date.now(), other: r.lost });
  });
  still2(era);
  if (writes.length && !(await swapIn(writes))) return false;
  still2(era);
  await forgetGone(done.filter((k) => snap.gone[k]));
  still2(era);
  await keepBase(next);
  if (found.length) { const ids = new Set(found.map((x) => x.id)); clashes = cleanClashes(found.concat(cleanClashes(await Store.get('clashes')).filter((x) => !ids.has(x.id)))); still2(era); await Store.set('clashes', clashes); toast(found.length === 1 ? 'A case was changed on two devices. Both versions are under Account and sync.' : `${found.length} cases were changed on two devices. See Account and sync.`); }
  return true;
}
async function pull(era) {
  for (;;) {
    const d = await rpc('sync_pull', { after: sync.cursor }); still2(era);
    // The server was put back to an earlier state: compare everything afresh, deleting nothing.
    if ((sync.epoch && d.epoch !== sync.epoch) || d.rev < sync.cursor) { await clearBase(); await keepSync({ epoch: d.epoch, cursor: 0 }); continue; }
    if (d.epoch !== sync.epoch) await keepSync({ epoch: d.epoch });
    if (d.rows.length) { if (!(await takeIn(d.rows, era))) continue; still2(era); await keepSync({ cursor: d.rows[d.rows.length - 1].rev }); }
    if (!d.more) return;
  }
}
// Everything here that the server does not have yet.
async function outgoing() {
  const snap = await snapshot(), known = await bases(), out = [], back = [], done = [];
  const look = (kind, key, v, edited) => {
    const b = known.get(`${kind}:${key}`), mine = sameAs(kind, v);
    if (b && !b.gone && b.mine === mine) return;
    if (kind === 'case' && snap.gone[key]) done.push(key);
    // Parts that only a newer version of the app knows are sent back as they came.
    let data = kind === 'doc' ? { v } : { ...v }; delete data.mod;
    if (kind === 'case' && b?.raw && !b.bad) { const seen = tidyRow(kind, key, b.raw) || {}; data = { ...Object.fromEntries(Object.entries(b.raw).filter(([k]) => !Object.hasOwn(seen, k) && k !== 'mod')), ...data }; }
    if (b?.bad) return;
    out.push({ kind, key, base: b?.rev || 0, data: whole(data), edited: Math.round(edited || 0), mine });
  };
  snap.cases.forEach((c) => look('case', c.id, c, c.mod || c.made));
  SYNCED.forEach((k) => { if (snap[k] != null) look('doc', k, snap[k], snap[`mod:${k}`]); });
  Object.entries(snap.gone).forEach(([key, at]) => {
    if (snap.byId.has(key)) return;
    const b = known.get(`case:${key}`);
    if (b && !b.gone) out.push({ kind: 'case', key, base: b.rev, data: null, edited: at, mine: undefined }); else done.push(key);
  });
  // Missing here but never deleted, for example because the browser cleared its storage.
  known.forEach((b) => { if (!b.gone && !b.bad && here(snap, b.kind, b.key) === undefined && !(b.kind === 'case' && snap.gone[b.key])) { const t = tidyRow(b.kind, b.key, b.raw); if (t != null) back.push({ kind: b.kind, key: b.key, expect: undefined, local: t, edited: 0 }); } });
  return { out, back, done };
}
async function push(era) {
  const { out, back, done } = await outgoing();
  still2(era);
  if (back.length) await swapIn(back);
  await forgetGone(done);
  let again = back.length > 0, i = 0; syncStuck = 0; syncWaiting = out.length;
  while (i < out.length) {
    const batch = []; let size = 0;
    while (i < out.length && batch.length < 100 && size < 500000) { size += JSON.stringify(out[i].data).length; batch.push(out[i++]); }
    const d = await rpc('sync_push', { epoch: sync.epoch, changes: batch.map(({ mine, ...c }) => c) }); still2(era);
    if (d.stale) return true;
    const newer = [], next = [];
    batch.forEach((c, k) => {
      const r = d.done[k], id = `${c.kind}:${c.key}`;
      if (r.now) newer.push(r.now); else if (r.err) syncStuck++;
      else next.push(r.rev ? { id, kind: c.kind, key: c.key, rev: r.rev, gone: c.data === null, raw: c.data, mine: c.mine } : { id, drop: true });
    });
    await keepBase(next); syncWaiting = Math.max(syncStuck, syncWaiting - next.length);
    if (newer.length) { again = true; await takeIn(newer, era); }
  }
  return again;
}
let syncRun = null, syncAgain = false, syncTimer, syncTried = 0;
async function round(quick) {
  // Another window may have signed in, signed out or synced since.
  await readSync(); session = (await Store.get('session')) || null;
  if (!sync.on || !session || session.id !== sync.user) return;
  const era = syncEra, from = sync.cursor;
  syncState = 'busy'; drawSync(); syncTried = Date.now();
  try {
    await pull(era);
    if (!quick || syncTouched || sync.cursor !== from) { for (let i = 0; i < 6; i++) { syncTouched = false; if (!(await push(era))) break; await pull(era); } }
    still2(era); await keepSync({ last: Date.now() }); syncState = 'ok';
  } catch (e) {
    if (e.message === STOP) return;
    if (!e.offline) console.warn(e);
    syncTouched = true; syncState = e.offline ? 'offline' : 'failed';
    if (!session && !document.activeElement?.matches('input,textarea,select') && me) show(false); // signed out by the server
    if (era === syncEra) syncWaiting = await outgoing().then((x) => x.out.length).catch(() => syncWaiting);
  }
  if (era === syncEra) await takeUp();
}
// Shows what came in. What is being typed is left alone, apart from parts of the same case that were not touched here.
async function takeUp() {
  const era = syncEra, snap = await snapshot();
  if (era !== syncEra || syncPaused) return;
  const list = snap.cases.map(renamed), was = new Map(cases.map((c) => [c.id, c])), moved = list.length !== cases.length || list.some((c) => !was.has(c.id) || sameAs('case', was.get(c.id)) !== sameAs('case', c));
  const own = { me, posts, goals, target, volumes, badges: kept, alerts, clashes }, read = Object.fromEntries(SYNCED.filter((k) => snap[k] != null).map((k) => [k, TIDY[k](snap[k])])), turned = Object.keys(read).filter((k) => canon(read[k]) !== canon(own[k]));
  if (moved) {
    if (form?.id && was.has(form.id)) { const o = was.get(form.id), n = list.find((c) => c.id === form.id); if (n) new Set([...Object.keys(o), ...Object.keys(n)]).forEach((k) => { if (canon(form[k]) === canon(o[k])) form[k] = n[k]; }); }
    cases = list;
  }
  turned.forEach((k) => { const v = read[k]; ({ me: () => { me = v; }, posts: () => { posts = v; }, goals: () => { goals = v; }, target: () => { target = v; }, volumes: () => { volumes = v; }, badges: () => { kept = v; }, alerts: () => { alerts = v; }, clashes: () => { clashes = v; } })[k](); });
  const at = location.hash.slice(1) || 'home';
  if (me && (moved || turned.length) && ['home', 'cases', 'progress', 'profile', 'aim', 'goals', 'sync', 'notices', 'badges'].includes(at) && !document.querySelector('dialog[open]') && !document.activeElement?.matches('input,textarea,select')) show(false); else drawSync();
}
function syncNow(quick = false) {
  if (!SRV || !syncDb || syncPaused || !sync.on || !session) return Promise.resolve();
  if (syncRun) { syncAgain = syncAgain || !quick; return syncRun; }
  clearTimeout(syncTimer);
  syncRun = oneAtATime('sync', () => round(quick)).catch((e) => console.error(e)).finally(() => { syncRun = null; drawSync(); if (syncAgain) { syncAgain = false; syncNow(); } });
  return syncRun;
}
window.syncSoon = () => { syncTouched = true; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(), 1500); };
if (SRV) {
  setInterval(() => { if (!document.hidden && Date.now() - syncTried > (syncState === 'ok' ? 18000 : 55000)) syncNow(true); }, 20000);
  addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => { if (!document.hidden || syncTouched) syncNow(); });
}

/* ---------- signing in and out ---------- */
// After signing in. Answers false for an account that is only used for an institution.
async function arrived() {
  const want = wantSync, s = await rpc('my_logbook'); wantSync = false;
  session = { ...session, id: s.user }; await Store.set('session', session);
  if (!s.exists && !want) return false;
  hub = { code: '', info: null };
  // Two logbooks are never put together without asking.
  if (cases.length && (sync.user ? sync.user !== s.user : s.cases > 0)) { mix = { ...s, other: !!sync.user }; go('mix'); return true; }
  await turnOn(s.user);
  return true;
}
async function turnOn(user) {
  syncEra++; mix = null;
  await oneAtATime('sync', async () => {
    if (sync.user !== user) { await clearBase(); await Store.set('gone', {}); sync = { ...NO_SYNC }; }
    await keepSync({ user, on: true });
  });
  syncTouched = true;
  if (me) { go('sync'); show(); return syncNow(); }
  go('bring'); return bring();
}
async function bring() {
  await syncRun; await syncNow();
  if (location.hash !== '#bring') return;
  if (syncState !== 'ok') return show(false);
  if (me) { await syncTarget().catch((e) => console.error(e)); ob = {}; await Store.set('setup', null); go('home'); toast(cases.length ? `${count(cases.length)} on this device` : 'You are signed in'); } else go('start');
}
async function leaveAccount() {
  syncEra++;
  if (session) send('/auth/v1/logout?scope=local', {}, session.token).catch(() => {});
  if (syncDb) await keepSync({ on: false });
  syncState = ''; mix = null; await forget();
}

/* ---------- screens ---------- */
const clock = (t) => { const d = new Date(t); return day(d) === day() ? `at ${d.toTimeString().slice(0, 5)}` : `on ${nice(day(d))}`; };
const syncWord = () => (sync.on && !session ? 'Signed out' : !syncing() ? 'Off' : syncState === 'busy' ? 'Syncing' : syncWaiting ? `${syncWaiting} waiting` : syncState === 'offline' || syncState === 'failed' ? 'Not reached' : 'On');
function syncStatus() {
  const n = syncWaiting ? `${syncWaiting} ${syncWaiting === 1 ? 'change waits' : 'changes wait'} on this device.` : '', last = sync.last ? `Last synced ${clock(sync.last)}.` : '';
  if (syncState === 'busy') return ['Syncing…', n];
  if (syncState === 'offline') return ['No connection', `${n} ${last} It carries on by itself.`];
  if (syncState === 'failed') return ['The server could not be reached', `${n} ${last} Nothing on this device is lost.`];
  if (syncStuck) return [`${syncStuck} ${syncStuck === 1 ? 'entry' : 'entries'} could not be saved to your account`, 'They are safe on this device. Save a backup file.'];
  return ['Everything is in your account', last];
}
const statusHtml = () => { const [a, b] = syncStatus(); return `<b>${a}</b><span class="mute">${esc(b.trim())}</span>`; };
function drawSync() { const e = $('syncstate'); if (e) e.innerHTML = statusHtml(); }
const syncNote = () => (SRV && sync.on && !session ? '<div class="note"><p><b>You are signed out.</b> New cases stay on this device until you sign in again.</p><button data-do="tosignin">Sign in</button></div>' : '');
const caseName = (c) => esc(c.kind === 'procedure' ? c.proc : c.dx);
// The parts in which two versions of a case differ, in words.
function differ(a, b) {
  const say = (c, k) => (k === 'role' ? ROLES[c.role - 1]?.[0] : k === 'date' ? nice(c.date) : k === 'kind' ? (c.kind === 'procedure' ? 'Procedure' : 'Clerkship') : Array.isArray(c[k]) ? c[k].join(', ') : c[k]) || 'Empty';
  const names = { kind: 'Kind', date: 'Date', proc: 'Procedure', dx: 'Diagnosis', ind: 'Indication', role: 'Role', size: 'Size', urgency: 'Urgency', age: 'Age', sex: 'Sex', setting: 'Setting', hospital: 'Hospital', rotation: 'Firm', sup: 'Supervisor', approach: 'Approach', parts: 'Parts', mins: 'Minutes', loss: 'Blood loss', comp: 'Complications' };
  const out = Object.keys(names).filter((k) => canon(a[k] ?? '') !== canon(b[k] ?? '')).map((k) => fact(names[k], `${esc(say(a, k))}<br><span class="mute">Other version: ${esc(say(b, k))}</span>`));
  if (!!a.sign !== !!b.sign) out.push(fact('Signature', a.sign ? 'Signed<br><span class="mute">Other version: not signed</span>' : 'Not signed<br><span class="mute">Other version: signed</span>'));
  return out.join('');
}
function syncView() {
  if (!session) {
    return `${toProfile()}<p>${sync.on ? 'You were signed out. Your cases are still on this device. Sign in to carry on.' : 'With an account, the same logbook opens on your phone, tablet and computer, and it is safe if you lose one of them. You can go on without an account.'}</p>
      ${sync.on ? '' : `<p class="mute">Your whole logbook is copied to our server, with notes and signatures. ${PRIVATE}</p>`}
      ${sync.on ? '' : '<button class="main wide" data-do="tosignup">Create an account</button>'}<button class="wide ${sync.on ? 'main' : ''}" data-do="tosignin">${sync.on ? 'Sign in' : 'I have an account'}</button>`;
  }
  const mail = pRow('person', 'Signed in as', esc(session.email), '', 'disabled', 'plainmail').replace(/<svg viewBox="0 0 24 24" aria-hidden="true"><path class="go".*?<\/svg>/, '');
  if (!sync.on) return `${toProfile()}<div class="rows">${mail}</div><p>Your cases are on this device only. Turn on sync to keep a copy in your account and open it on your other devices.</p><p class="mute">Your whole logbook is copied to our server, with notes and signatures. ${PRIVATE}</p><button class="main wide" data-do="syncon">Turn on sync</button><button class="link wide" data-do="signout">Sign out</button>`;
  const two = clashes.filter((x) => cases.some((c) => c.id === x.id));
  return `${toProfile()}<div class="rows"><div class="row">${icon('sync')}<span id="syncstate" role="status">${statusHtml()}</span><span></span><span></span></div>${mail}</div><button class="wide" data-do="syncnow">Sync now</button>
    ${two.length ? `<h3 class="cap">Changed on two devices</h3>${two.map((x) => { const c = cases.find((y) => y.id === x.id); return `<div class="clash"><h2>${caseName(c)}</h2><p class="mute">${nice(c.date)}. Kept the ${c.sign || verified(c) ? 'signed' : 'later'} version.</p>${card(differ(c, x.other) || fact('Details', 'Now the same'))}<button class="wide" data-clash="keep|${esc(x.id)}">Keep this one</button><button class="link wide" data-clash="use|${esc(x.id)}">Use the other version</button></div>`; }).join('')}` : ''}
    ${pGroup('Your account', [pRow('bin', 'Recently deleted', 'Cases can be put back for 90 days', '', 'data-go="deleted"'), pRow('lock', 'Change password', '', '', 'data-go="password"'), pRow('change', 'Sign out', '', '', 'data-go="leave"'), pRow('bin', 'Delete account', 'The copy on our server', '', 'data-go="unaccount"', 'red')])}`;
}
const toSync = () => `<button class="link back" data-go="sync">${icon('back')}Account and sync</button>`;
const syncPages = {
  sync: syncView,
  deleted() {
    if (!session) return syncView();
    if (!binned) { loadBin(); return `${toSync()}<p class="mute" role="status">Loading…</p>`; }
    const list = binned.list.filter((x) => !cases.some((c) => c.id === x.c.id)), html = `${toSync()}${binned.failed ? `<p>${esc(binned.failed)}</p>` : list.length ? `<div class="bin">${list.map((x) => `<div class="r past"><span><b>${caseName(x.c)}</b><span class="mute">${nice(x.c.date)}. Deleted ${clock(x.at)}</span></span><button class="link" data-putback="${esc(x.c.id)}" aria-label="Put back ${caseName(x.c)}">Put back</button></div>`).join('')}</div>` : '<h2>Nothing here</h2><p class="mute">Cases you delete on any device can be put back from here for 90 days.</p>'}`;
    return html;
  },
  password: () => (session ? `${toSync()}<form id="passform" novalidate>${card(field('password', 'New password', '', 'type="password" autocomplete="new-password"'))}<p class="under">At least 8 characters. Your other devices stay signed in.</p><button class="main wide">Save password</button></form>` : syncView()),
  leave: () => (session ? `${toSync()}<p>${sync.on ? 'Your logbook stays in your account. Sign in again to carry on.' : 'Your cases stay on this device.'}</p><button class="main wide" data-do="signout">Sign out and keep the cases here</button>${sync.on ? '<button class="wide" data-do="signoutempty">Sign out and empty this device</button><p class="mute small">Empty it if other people use this device.</p>' : ''}` : syncView()),
  unaccount: () => (session ? `${toSync()}<p>This removes your account and the copy of your logbook on our server, including deleted cases. It cannot be undone. The cases on this device stay here.</p><label for="sure">Type DELETE to confirm</label><input id="sure" autocomplete="off"><p></p><button class="danger wide" data-do="unaccount">Delete account</button>` : syncView()),
};
Object.assign(PICS, { sync: '<path d="M4.5 12a7.5 7.5 0 0113-5l2 2M19.5 5v4h-4M19.5 12a7.5 7.5 0 01-13 5l-2-2M4.5 19v-4h4"/>' });
if (SRV) { Object.assign(PAGE_VIEWS, syncPages); Object.assign(PAGES, { sync: 'Account', deleted: 'Recently deleted', password: 'Change password', leave: 'Sign out', unaccount: 'Delete account' }); }
Object.assign(screens, {
  signup: () => signStep('Create your account', 'Then sign in with the same email on your other devices.', `<form id="signupform" novalidate><div class="plate lines">${EMAIL()}${secret('new-password', 'At least 8 characters')}</div><button class="amber wide">Create account</button></form><div class="pair"><button class="link" data-ob="to" data-v="signin">I have an account</button></div><p class="mute small">Your whole logbook is copied to our server, with notes and signatures.</p>`),
  mix: () => signStep('Put two logbooks together?', mix.other ? 'The cases on this device were synced with another account.' : 'This device and your account both have cases.', `<div class="plate cover-plate"><p>On this device</p><b>${esc(me?.name || 'No name')}</b><span>${count(cases.length)}</span><hr><p>In the account</p><b>${esc(mix.name || 'No name yet')}</b><span>${count(mix.cases)}</span></div>
    <button class="amber wide" data-do="mixin">Put them together</button><button class="link wide" data-do="unmix">Leave them apart</button><p class="mute small">Together, every case is kept and the name and post come from the account. If one of them belongs to somebody else, leave them apart.</p>`),
  bring: () => (syncState === 'offline' || syncState === 'failed' ? signStep('Your logbook could not be opened yet', syncState === 'offline' ? 'There is no connection. Check your internet and try again.' : 'The server had a problem. Please try again.', '<button class="amber wide" data-do="bringagain">Try again</button><button class="link wide" data-do="signout">Sign out</button>', 'away').replace(/<div class="rail">.*?<\/div>/, '')
    : `<section class="step"><h1>Opening your logbook</h1><p class="mute" role="status">Bringing your cases to this device…</p></section>`),
});
async function loadBin() {
  try { binned = { list: (await rpc('deleted_cases')).map((x) => ({ at: Date.parse(x.at), c: tidyRow('case', x.data?.id, x.data) })).filter((x) => x.c) }; } catch (e) { binned = { list: [], failed: e.message }; }
  if (location.hash === '#deleted') show(false);
}
addEventListener('hashchange', () => { if (location.hash !== '#deleted') binned = null; if (!['#signin', '#signup', '#forgot'].includes(location.hash)) wantSync = false; });

/* ---------- what the buttons do ---------- */
Object.assign(iForms, {
  async signupform(f) {
    const email = val(f, 'email').toLowerCase(), password = f.querySelector('[name=password]').value, e = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter your email address.';
    if (password.length < 8) e.password = 'Use at least 8 characters.';
    if (!mark(f, e)) return;
    await send('/functions/v1/signup', { email, password });
    await keepSession(await send('/auth/v1/token?grant_type=password', { email, password }));
    await arrived();
  },
  async passform(f) {
    const password = f.querySelector('[name=password]').value;
    if (!mark(f, password.length < 8 ? { password: 'Use at least 8 characters.' } : {})) return;
    await send('/auth/v1/user', { password }, await token(), 'PUT');
    go('sync'); toast('Password changed');
  },
});
const syncActions = {
  tosignup() { go('signup'); }, tosignin() { wantSync = !sync.on; go('signin'); },
  async syncon(b) { b.disabled = true; wantSync = true; try { await arrived(); } catch (e) { b.disabled = false; problem(e); } },
  async mixin(b) { b.disabled = true; await turnOn(mix.user); }, async unmix() { await leaveAccount(); go(me ? 'sync' : 'home'); toast('Signed out. Nothing was changed.'); },
  bringagain() { syncState = ''; show(); return bring(); },
  async syncnow() { await syncNow(); if (syncState === 'ok' && !syncWaiting) toast('Everything is up to date'); },
  // Emptied only when the account has everything.
  async signoutempty(b) {
    b.disabled = true; await syncRun; syncTouched = true; await syncNow(); b.disabled = false;
    if (syncState !== 'ok' || syncWaiting || (await outgoing()).out.length) return toast('Some changes are not in your account yet. Connect to the internet and try again.');
    const t = session?.token; if (t) send('/auth/v1/logout?scope=local', {}, t).catch(() => {});
    await actions.wipe('signed out');
  },
  async unaccount(b) {
    if ($('sure').value.trim() !== 'DELETE') return toast('Type DELETE in the box first.');
    b.disabled = true;
    try { await rpc('delete_account'); await syncForget(); await forget(); go('profile'); toast('Your account was deleted. Your cases are still on this device.'); } catch (e) { b.disabled = false; problem(e); }
  },
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-clash],[data-putback]'); if (!b) return;
  if (b.dataset.putback) {
    const x = binned?.list.find((y) => y.c.id === b.dataset.putback); if (!x || cases.some((c) => c.id === x.c.id)) return;
    try { await Store.put(x.c); cases = cases.concat(x.c); show(false); toast('The case is back in your logbook'); } catch (y) { failed(y); }
    return;
  }
  const [what, id] = b.dataset.clash.split('|'), x = clashes.find((y) => y.id === id), now = cases.find((c) => c.id === id);
  if (!x || !now) return;
  if (what === 'use') {
    if (!b.dataset.sure && (now.sign || verified(now)) && !x.other.sign && !verified(x.other)) { b.dataset.sure = 1; b.textContent = 'Tap again. This removes the signature'; return; }
    const c = { ...x.other, notes: now.notes };
    try { await Store.put(c); cases = cases.map((y) => (y.id === id ? c : y)); } catch (y) { return failed(y); }
  }
  clashes = clashes.filter((y) => y.id !== id); await Store.set('clashes', clashes); show(false); toast(what === 'use' ? 'Changed to the other version' : 'Kept');
});
