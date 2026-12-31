// The Profile tab: who you are at the top, then everything about your training, the app and your logbook in groups.
let rangeKind = 'all', cameFrom = 'profile'; // the chosen part of the logbook, and the page a form goes back to

const PICS = {
  bell: '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 1.5h-15zM10 20.5a2.2 2.2 0 004 0"/>', person: '<path d="M3.5 5h17v14h-17zM9 11.5a2 2 0 100-4 2 2 0 000 4zM5.8 16c.4-1.8 1.6-2.7 3.2-2.7s2.8.9 3.2 2.7M15 9.5h3M15 13h3"/>',
  house: '<path d="M5 20.5V4h9v16.5M14 9h5v11.5M3 20.5h18M8 8h3M8 12h3M8 16h3"/>', target: '<path d="M12 20.5a8.5 8.5 0 100-17 8.5 8.5 0 000 17zM12 16a4 4 0 100-8 4 4 0 000 8zM12 12h.01"/>', flag: '<path d="M6 21V4h12l-3 4.5 3 4.5H6"/>',
  pen: '<path d="M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3M12 20.5h8"/>', send: '<path d="M12 15V4M8 7.5L12 3.5l4 4M6 11v9.5h12V11"/>', half: '<path d="M12 20.5a8.5 8.5 0 100-17 8.5 8.5 0 000 17z"/><path d="M12 4v16a8 8 0 000-16z" fill="currentColor"/>', clock: '<path d="M12 20.5a8.5 8.5 0 100-17 8.5 8.5 0 000 17zM12 7.5V12l3 2"/>',
  page: '<path d="M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h6"/>', box: '<path d="M3.5 4.5h17v4h-17zM5 8.5v11h14v-11M10 12.5h4"/>', help: '<path d="M12 20.5a8.5 8.5 0 100-17 8.5 8.5 0 000 17zM9.7 9.5a2.4 2.4 0 114 1.8c-1 .8-1.7 1.2-1.7 2.2M12 16.5h.01"/>',
  talk: '<path d="M4 5h16v11h-9l-4 4v-4H4z"/>', people: '<path d="M9 11.5a3.2 3.2 0 100-6.5 3.2 3.2 0 000 6.5zM3 19.5c.4-3.3 2.7-5 6-5s5.6 1.7 6 5M18 8.5v6M15 11.5h6"/>', lock: '<path d="M5.5 10.5h13v10h-13zM8.5 10.5V8a3.5 3.5 0 017 0v2.5M12 14.5v2.5"/>', terms: '<path d="M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h3"/>',
  change: '<path d="M4 8.5h14l-3.5-4M20 15.5H6l3.5 4"/>', bin: '<path d="M4.5 6.5h15M9 6.5v-3h6v3M6.5 6.5l1 14h9l1-14M10.5 10.5v6M13.5 10.5v6"/>',
};
const caseCount = (l) => `<b>${l.length}</b> ${l.length === 1 ? 'case' : 'cases'}`, signedCount = (l) => l.filter((c) => c.sign || verified(c)).length;
// The name, sewn on like the label of a gown, with the latest badges under it.
function nameTag() {
  const ts = tracks(), all = earned(ts), seen = new Set(), last = all.filter((b) => !seen.has(b.t.key) && seen.add(b.t.key)).slice(0, 3);
  return `<section class="cloth vis tagged"><div class="nametag"><b>${esc(me.name) || 'Your name'}</b><span>${esc(levelText(me))}</span><span>${esc(me.rotation)}, ${esc(me.hospital)}</span></div>
    <button class="shelf" data-go="badges"><span class="three">${last.map((b) => patchSvg(face(b.t, b.n))).join('') || patchSvg({ n: 10, level: 1, shape: 'diamond', ground: 'helped' }, 'unsewn')}</span><span class="line"><b>${all.length ? `${all.length} ${all.length === 1 ? 'badge' : 'badges'}` : 'No badges yet'}</b><span>See all</span></span></button></section>`;
}
// A row: a picture left of the thread, what it is, how it stands now, and the page it opens.
const pRow = (pic, title, sub, value, attr, cls = '') => `<button class="row ${cls}" ${attr}>${icon(pic)}<span><b>${title}</b>${sub ? `<span class="mute">${sub}</span>` : ''}</span>${value ? `<span class="mute val">${value}</span>` : '<span></span>'}${cls === 'red' ? '' : icon('next')}</button>`;
const pGroup = (title, rows, under = '') => `<h3 class="cap">${title}</h3><div class="rows">${rows.filter(Boolean).join('')}</div>${under ? `<p class="under">${under}</p>` : ''}`;
// What the person has to reach: an exam target, the numbers of a rotation, or the cases every intern must complete.
function aimRow() {
  if (me.level === 'intern') { const ns = needs(cases); return pRow('target', 'Required cases', `${ns.filter((n) => n.done >= n.need).length} of ${ns.length} procedures complete`, `${ns.reduce((a, n) => a + Math.min(n.done, n.need), 0)} of ${ns.reduce((a, n) => a + n.need, 0)}`, 'data-go="aim"'); }
  if (hasTarget()) { const t = targetNow(); return pRow('target', 'Exam target', t.left ? `By ${monthName(target.by)}` : 'Minimum reached', `${t.done} of ${target.n}`, 'data-go="aim"'); }
  if (me.level === 'resident') return pRow('target', 'Exam target', 'Cases you need before your exam', 'Not set', 'data-go="aim"');
  const d = department(), sum = d ? once(deptGoals()) : [];
  return d ? pRow('target', deptTitle(d), esc(d.name), `${sum.reduce((a, g) => a + Math.min(g.done, g.n), 0)} of ${sum.reduce((a, g) => a + g.n, 0)}`, 'data-go="aim"') : me.level === 'student' ? pRow('target', 'Rotation goals', 'Cases you need in this rotation', 'Not set', 'data-go="aim"') : '';
}
const aimTitle = () => (me?.level === 'intern' ? 'Required cases' : me?.level === 'resident' ? 'Exam target' : department() ? deptTitle(department()) : 'Rotation goals');
function profileView() {
  const own = ownGoals(), left = unsigned().length, on = Object.keys(NOTICE).length - alerts.off.length, place = me.hospital.match(/\(([^()]+)\)$/)?.[1] || me.hospital;
  return `${nameTag()}
    ${pGroup('Your details', [pRow('person', 'Name', 'Printed on your PDF', esc(me.name) || 'Not set', 'data-go="name"'), pRow('house', 'Posts', me.start ? `${esc(me.rotation)}, since ${nice(me.start)}` : esc(me.rotation), esc(place), 'data-go="post"'), SRV && pRow('people', 'Institution', '', places.length ? esc(places[0].institution) : 'Join', 'data-go="hub"')])}
    ${pGroup('Training', [aimRow(), pRow('flag', 'Your goals', 'What you want to do more of', own.length ? `${own.filter((g) => g.done >= g.n).length} of ${own.length} done` : 'Set one', 'data-go="goals"'), pRow('pen', 'Signatures', left ? `${left} ${left === 1 ? 'case' : 'cases'} not signed` : 'Every case is signed', `${signedCount(cases)} signed`, 'data-go="cases"'), cases.length && pRow('send', 'Share your work', 'A shift, week or month as a picture', '', 'data-go="recap"')])}
    ${pGroup('Preferences', [pRow('bell', 'Notifications', 'What waits under the bell', on === Object.keys(NOTICE).length ? 'All on' : on ? `${on} on` : 'Off', 'data-go="alerts"'), pRow('clock', 'Reminder to log', 'When you have not logged a case', alerts.every === 'off' ? 'Off' : EVERY[alerts.every], 'data-go="reminder"'),
    `<div class="row" role="radiogroup" aria-label="Colours">${icon('half')}<span><b aria-hidden="true">Colours</b>${chips('theme', [['', 'As phone'], ['light', 'Light'], ['dark', 'Dark']], theme, 'chips words')}</span></div>`])}
    ${pGroup('Your logbook', [pRow('page', 'Export PDF', 'With your totals and signatures', `${cases.length} ${cases.length === 1 ? 'case' : 'cases'}`, 'data-go="export"'), pRow('box', 'Backup', 'Save or restore everything in one file', lastBackup ? nice(day(new Date(lastBackup))).slice(0, -5) : 'None yet', 'data-go="backup"')], 'Your logbook lives on this phone. Back it up before you change phones.')}
    ${pGroup('Support', [pRow('help', 'Help', 'How cases, goals and charts are counted', '', 'data-go="help"'), ...(FEEDBACK ? [pRow('talk', 'Send feedback', '', '', 'data-go="feedback"')] : []), pRow('people', 'Invite a colleague', 'Send them the link', '', 'data-do="invite"')])}
    ${pGroup('About', [pRow('lock', 'Privacy', 'Your entries stay on this phone', '', 'data-go="privacy"'), pRow('terms', 'Terms of use', '', '', 'data-go="terms"')])}
    ${pGroup('This phone', [held() && pRow('change', 'Switch account', tester ? 'A test account is open' : 'Your logbook is open', '', 'data-acc="open"'), pRow('bin', 'Delete everything', 'Every case and your details on this phone', '', 'data-go="erase"', 'red')])}${versionLine()}`;
}
const toProfile = () => `<button class="link back" data-go="profile">${icon('back')}Profile</button>`;
const aimView = () => `${toProfile()}${me.level === 'intern' ? requiredView() : targetSection() || deptView() || ''}`;
const goalsView = () => `${toProfile()}${ownView()}`;
const nameView = () => `${toProfile()}<form id="setup" novalidate>${card(field('name', 'Name', me.name, 'maxlength="80"'))}<p class="under">It is shown on your Profile and printed on your PDF.</p>${['level', 'year', 'field', 'hospital', 'rotation', 'start'].map((k) => `<input type="hidden" name="${k}" value="${esc(me[k] || '')}">`).join('')}<button class="main wide" value="save">Save</button></form>`;
const rangeSum = () => { const l = inRange(); return `${caseCount(l)}, <b>${signedCount(l)}</b> signed`; };
function exportView() {
  const kinds = [['all', 'All cases'], ['month', 'This month'], ...(me.start && me.start <= day() ? [['post', 'This post']] : []), ['dates', 'Dates']];
  return `${toProfile()}<p class="mute">Your totals, your case list, the signatures you have collected, and a space for a final comment and signature.</p><div role="radiogroup" aria-label="Which cases">${chips('part', kinds, rangeKind, 'chips words')}</div>
    <div id="dates" ${rangeKind === 'dates' ? '' : 'hidden'}>${card(field('from', 'From', range.from, 'type="date"') + field('to', 'To', range.to, 'type="date"'))}</div>
    <p class="sum" id="many">${rangeSum()}</p><button class="main wide" data-do="pdf">Create PDF</button>`;
}
function pickRange(k) {
  rangeKind = k;
  if (k !== 'dates') range = { from: k === 'month' ? `${day().slice(0, 8)}01` : k === 'post' ? me.start : '', to: k === 'all' ? '' : day() };
  $('from').value = range.from; $('to').value = range.to; $('dates').hidden = k !== 'dates'; resetPdf();
}
const backupView = () => `${toProfile()}${card(fact('Last backup', lastBackup ? nice(day(new Date(lastBackup))) : 'None yet') + link('Save backup file', '', 'data-do="backup"') + '<div class="r tall"><label for="restore">Restore from a backup file</label><input type="file" id="restore" accept=".json,application/json"></div>')}
  <p class="under">Keep the file somewhere other than this phone, such as your email or cloud drive. Restoring adds to what is here and deletes nothing.</p>`;
const privacyView = () => `${toProfile()}<p>Your entries stay on this device. ${SRV ? 'Only a case you send for verified sign-off goes to your institution’s records, without your notes. There is no tracking.' : 'The app has no accounts, no tracking and no server that receives your cases.'}</p><p>Anyone who can unlock this phone can read them. PDFs and backup files hold your cases and signatures too, so share them with care.</p><p>${PRIVATE}</p>`;
// Draft wording, for Doc to approve before it goes live.
const termsView = () => `${toProfile()}<p>STITCH is a personal record of your training. It does not replace the patient’s notes, or the logbook your institution or college asks for.</p><p>You are responsible for what you enter. Leave out anything that could identify a patient.</p><p>The app does not check who signed a case. A supervisor or institution may ask to see more.</p><p>Required numbers are a guide. Check them with your institution.</p><p>Your logbook is kept only on this phone, so save backups. The app is free and comes with no guarantee.</p>`;
const eraseView = () => `${toProfile()}<p>This removes every case and your details from this phone. It cannot be undone, so <button class="inline" data-go="backup">save a backup</button> first.</p><label for="sure">Type DELETE to confirm</label><input id="sure" autocomplete="off"><p></p><button class="danger wide" data-do="wipe">Delete everything</button>`;
// Where feedback goes. The code is public, so Doc chooses the address; until then the row stays hidden.
const FEEDBACK = '';
function sendFeedback() {
  const w = $('words').value.trim();
  if (!w) return toast('Write something first');
  location.href = `mailto:${FEEDBACK}?subject=${encodeURIComponent(`STITCH feedback, version ${APP_VERSION}`)}&body=${encodeURIComponent(w)}`;
}
const feedbackView = () => `${toProfile()}<label for="words">What would make STITCH better?</label><textarea id="words" rows="6" maxlength="2000"></textarea><p class="under">${PRIVATE}</p><button class="main wide" data-do="feedback">Send by email</button>`;
const HELP = [
  ['What do the stitches mean?', 'One stitch is one case unless a line says otherwise. Orange is a procedure and white or teal is a clerkship. A small hole is a case still to do.'],
  ['What are the five roles?', 'Observed, assisted, direct supervision, indirect supervision and independent. From direct supervision up, the app says you did it yourself.'],
  ['Which cases count towards the exam?', 'Procedures you assisted or performed, major or minor. Observed cases and everyday bedside procedures do not.'],
  ['How is Role worked out?', 'Each column is a month. A bigger stitch means more cases at that step, and the white line is your average step.'],
  ['How is Pace worked out?', 'The dashed line climbs evenly from your start date to the number you need. The dotted line carries on at your speed from the last three months, or two weeks for students.'],
  ['How is Range worked out?', 'Each mark is one procedure on your specialty’s list. A cross means assisted or done at least once, a single slash means only observed, and a hole means never.'],
  ['How is Technique worked out?', 'It compares the usual time of your last five operations of one kind with your first five. It needs ten with a time.'],
  ['How do supervisors sign?', 'Open Cases and tap the supervisor’s name. They check the list and sign on your phone with a finger. Changing a signed case removes the signature.'],
  ['What happens if I change phones?', 'Save a backup file, open STITCH on the new phone, and choose Restore a backup.'],
];
const helpView = () => `${toProfile()}${HELP.map(([q, a]) => `<details class="card needs"><summary><span>${q}</span></summary><p class="in">${a}</p></details>`).join('')}`;
const PAGE_VIEWS = { profile: profileView, aim: aimView, goals: goalsView, name: nameView, export: exportView, backup: backupView, privacy: privacyView, terms: termsView, erase: eraseView, feedback: feedbackView, help: helpView, notices: noticesView, alerts: alertsView, reminder: reminderView };
const PAGES = { aim: '', goals: 'Your goals', name: 'Your name', export: 'Export PDF', backup: 'Backup', privacy: 'Privacy', terms: 'Terms of use', erase: 'Delete', feedback: 'Feedback', help: 'Help', notices: 'Notifications', alerts: 'What to show', reminder: 'Reminders' };
async function invite() {
  try { if (navigator.share) await navigator.share({ title: 'STITCH, a medical logbook', url: APP_LINK }); else { await navigator.clipboard.writeText(APP_LINK); toast('Link copied'); } } catch (e) { if (e.name !== 'AbortError') toast(APP_LINK); }
}
