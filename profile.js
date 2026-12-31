// The Profile tab: who you are, what you are working towards, the PDF of your logbook, and the settings.
let rangeKind = 'all', cameFrom = 'profile'; // the chosen part of the logbook, and the tab a form goes back to

const caseCount = (l) => `<b>${l.length}</b> ${l.length === 1 ? 'case' : 'cases'}`, signedCount = (l) => l.filter((c) => c.sign || verified(c)).length;
// The name, sewn on like the label of a gown, with the latest badges beside it.
function nameTag() {
  const ts = tracks(), all = earned(ts), seen = new Set(), last = all.filter((b) => !seen.has(b.t.key) && seen.add(b.t.key)).slice(0, 3);
  return `<section class="cloth vis tagged"><button class="nametag" data-go="post" aria-label="Edit your details"><b>${esc(me.name) || 'Your name'}</b><span>${esc(levelText(me))}</span><span>${esc(me.rotation)}, ${esc(me.hospital)}</span></button>
    <button class="shelf" data-go="badges"><span class="three">${last.map((b) => patchSvg(face(b.t, b.n))).join('') || patchSvg({ n: 10, level: 1, shape: 'diamond', ground: 'helped' }, 'unsewn')}</span><span class="line"><b>${all.length ? `${all.length} ${all.length === 1 ? 'badge' : 'badges'}` : 'No badges yet'}</b><span>See all</span></span></button></section>`;
}
// Interns: one line for all the required cases, and the full list a tap away.
function requiredLine() {
  if (me.level !== 'intern') return '';
  const ns = needs(cases), of = ns.reduce((a, n) => a + n.need, 0), done = ns.reduce((a, n) => a + Math.min(n.done, n.need), 0), met = ns.filter((n) => n.done >= n.need).length, each = [1, 5, 10, 20, 25, 50, 100].find((e) => of / e <= 30);
  return `<section class="own"><div class="head"><h2>Required cases</h2><button class="link" data-go="required">See all</button></div><div class="goal"><span class="line"><b>Internship</b><span>${done} of ${of}</span></span>${sew(Math.floor(done / each), Math.ceil(of / each))}<span class="mute">${met} of ${ns.length} procedures complete · One stitch is ${each} cases</span></div></section>`;
}
const rangeSum = () => { const l = inRange(); return `${caseCount(l)}, <b>${signedCount(l)}</b> signed`; };
function exportPart() {
  const kinds = [['all', 'All cases'], ['month', 'This month'], ...(me.start && me.start <= day() ? [['post', 'This post']] : []), ['dates', 'Dates']];
  return `<section class="own" id="export"><h2>Export your logbook</h2><div role="radiogroup" aria-label="Which cases">${chips('part', kinds, rangeKind, 'chips words')}</div>
    <div id="dates" ${rangeKind === 'dates' ? '' : 'hidden'}>${card(field('from', 'From', range.from, 'type="date"') + field('to', 'To', range.to, 'type="date"'))}</div>
    <p class="sum" id="many">${rangeSum()}</p><button class="main wide" data-do="pdf">Create PDF</button></section>`;
}
function settingsPart() {
  return `<section class="own set"><h2>Settings</h2><div class="card"><div class="r" role="radiogroup" aria-label="Colours"><span class="lab" aria-hidden="true">Colours</span>${chips('theme', [['', 'As phone'], ['light', 'Light'], ['dark', 'Dark']], theme, 'chips words')}</div>
    ${link('Backup', lastBackup ? nice(day(new Date(lastBackup))) : 'None yet', 'data-go="backup"')}${SRV ? link('Institution', places.length ? esc(places[0].institution) : 'Join', 'data-go="hub"') : ''}${link('Privacy', 'Stays on this phone', 'data-go="privacy"')}${held() ? link('Accounts', tester ? 'Test account' : 'My logbook', 'data-acc="open"') : ''}</div>${versionLine()}</section>`;
}
const profileView = () => `${nameTag()}${targetSection()}${deptView()}${requiredLine()}${ownView()}${exportPart()}${settingsPart()}`;
const toProfile = () => `<button class="link back" data-go="profile">${icon('back')}Profile</button>`;
const backupView = () => `${toProfile()}${card(fact('Last backup', lastBackup ? nice(day(new Date(lastBackup))) : 'None yet') + link('Save backup file', '', 'data-do="backup"') + '<div class="r tall"><label for="restore">Restore from a backup file</label><input type="file" id="restore" accept=".json,application/json"></div>')}
  <p class="under">Keep the file somewhere other than this phone, such as your email or cloud drive. Restoring adds to what is here and deletes nothing.</p>`;
const privacyView = () => `${toProfile()}<p>Your entries stay on this device. ${SRV ? 'Only a case you send for verified sign-off goes to your institution’s records, without your notes. There is no tracking.' : 'The app has no accounts, no tracking and no server that receives your cases.'}</p><p>Anyone who can unlock this phone can read them. PDFs and backup files hold your cases and signatures too, so share them with care.</p><p>${PRIVATE}</p>
  <details class="card" id="danger"><summary>Delete everything on this device</summary><div class="in"><p>This removes every case and your details. It cannot be undone, so save a backup first.</p><label for="sure">Type DELETE to confirm</label><input id="sure" autocomplete="off"><p></p><button class="danger" data-do="wipe">Delete everything</button></div></details>`;
function pickRange(k) {
  rangeKind = k;
  if (k !== 'dates') range = { from: k === 'month' ? `${day().slice(0, 8)}01` : k === 'post' ? me.start : '', to: k === 'all' ? '' : day() };
  $('from').value = range.from; $('to').value = range.to; $('dates').hidden = k !== 'dates'; resetPdf();
}
