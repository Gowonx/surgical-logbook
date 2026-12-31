// STITCH: the first run, one question to a screen, and the sign-in screens. Each answer sews one stitch. The sixth is the first case.
const TESTING = '';
let ob = {}; // the answers so far, kept on the phone until the logbook is opened
const LOGO = `<svg class="mark" viewBox="106 66 300 366" role="img" aria-label="STITCH"><path class="thread" pathLength="1" d="M146 226C158 264 206 266 256 272C322 280 368 300 368 346C368 390 318 414 256 414C196 414 150 392 134 346"/><path class="needle" d="M400 226C396 136 332 78 252 78C172 78 116 128 116 196C116 214 120 230 128 242L163 226C158 216 156 207 156 196C156 150 196 118 252 118C318 118 370 150 400 226Z"/><ellipse class="eye" cx="137" cy="203" rx="5.5" ry="14" transform="rotate(-7 137 203)"/></svg>`;
/* ---------- which screen ---------- */
const STEPS = ['name', 'cadre', 'year', 'field', 'hospital', 'since', 'ready'];
const has = { name: () => ob.name, cadre: () => LEVELS[ob.level], year: () => ob.level !== 'resident' || ob.year, field: () => ob.rotation, hospital: () => ob.hospital, since: () => ob.start !== undefined, ready: () => false };
const nextStep = () => STEPS.find((s) => !has[s]());
// How many of the five stitches are sewn before each screen.
const SEWN = { name: 0, cadre: 1, year: 1, field: 2, hospital: 3, since: 4, ready: 5 };
const needsHome = () => phone && !installed && !inClaude && !ob.browser;
const keepOb = () => Store.set('setup', ob).catch(() => {});
const swap = (at) => { history.replaceState(null, '', `#${at}`); show(); return null; };
// Returns the screen to draw, '' when the rest of the app should answer, or null after sending the person elsewhere.
function onboarding(at) {
  // In the test copy, #again shows the first run again. Saved cases stay, and nothing changes until the setup is finished.
  if (TESTING && at === 'again') { syncPaused = true; me = session = null; places = []; ob = {}; return swap('home'); }
  if (at === 'restore') return me ? swap('profile') : backup ? 'found' : 'restore';
  if (SRV && ['mix', 'bring'].includes(at)) return session && (at === 'mix' ? mix : sync.on) ? at : swap('home');
  if (SRV && !session && ['hub', 'signin', 'signup', 'forgot'].includes(at)) return at !== 'hub' ? at : !hub.info ? 'code' : hub.sure ? 'account' : 'confirm';
  if (['signin', 'signup', 'forgot'].includes(at)) return swap(places.length ? 'hub' : 'home');
  if (me) return at.startsWith('setup-') || at === 'start' ? swap('home') : '';
  if (at === 'start') {
    const p = places[0];
    if (p && !ob.name) ob = { ...ob, name: p.name, level: { student: 'student', intern: 'intern', specialist: 'specialist', consultant: 'specialist' }[p.grade] };
    return swap(`setup-${nextStep()}`);
  }
  if (at === 'setup-install') return 'install';
  const s = at.startsWith('setup-') ? at.slice(6) : '';
  if (!s && SRV && session && !places.length && at !== 'hub') return sync.on && !sync.last ? swap('bring') : 'welcome';
  if (!s) return session || (SRV && ['inbox', 'people', 'verify'].includes(at)) ? '' : 'welcome';
  if (!STEPS.includes(s) || STEPS.indexOf(s) > STEPS.indexOf(nextStep())) return swap(`setup-${nextStep()}`);
  if (s === 'year' && ob.level !== 'resident') return swap('setup-cadre');
  return s;
}

/* ---------- pieces ---------- */
function rail(s) {
  const n = SEWN[s], at = (i) => 12 + i * 40;
  return `<div class="rail"><button class="link" data-ob="back" aria-label="Back">${icon('back')}</button><svg viewBox="0 0 224 24" aria-hidden="true"><path class="cut" d="M0 12h224"/><path class="run" pathLength="1" d="M0 12H${at(n)}"/>${[...Array(6)].map((_, i) => (i < n ? `<path class="x ${i === n - 1 ? 'new' : ''}" pathLength="1" d="M${at(i) - 7} 5l14 14m0-14l-14 14"/>` : `<circle class="${i === n ? 'now' : ''}" cx="${at(i)}" cy="12" r="${i === n ? 6 : 3}"/>`)).join('')}</svg><span class="sr">Step ${n + 1} of 6</span></div>`;
}
const step = (s, title, hint, body, hello = '') => `<section class="step">${rail(s)}${hello ? `<p class="hi">${hello}</p>` : ''}<h1>${title}</h1>${hint ? `<p class="mute">${hint}</p>` : ''}${body}</section>`;
const signStep = (title, hint, body, back = 'back') => `<section class="step"><div class="rail"><button class="link" data-ob="${back}" aria-label="Back">${icon('back')}</button></div><h1>${title}</h1>${hint ? `<p class="mute">${hint}</p>` : ''}${body}</section>`;
const box = (name, title, more, value = '') => `<div class="box" data-f="${name}"><label for="${name}">${title}</label><input id="${name}" name="${name}" value="${esc(value)}" ${more}></div>`;
const callMe = () => { const w = ob.name.replace(/^(dr|prof|mr|mrs|ms|miss)\.?\s+/i, '').split(/\s+/)[0]; return w && w.length < 22 ? `Welcome, ${esc(w)}` : 'Welcome'; };

/* ---------- lists that narrow as you type ---------- */
const flat = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '');
const CHOICES = {
  hospital: () => {
    const known = [...new Set([...places.map((p) => p.institution), ...sorted().map((c) => c.hospital)])].filter(Boolean), names = new Set(known);
    return known.map((name) => ({ name, place: places.some((p) => p.institution === name) ? 'Your institution' : 'Used before', also: '' })).concat(HOSPITALS.filter((h) => !names.has(h.name)));
  },
  // One list for the firm and the specialty. Interns and students see their usual rotations first.
  rotation: () => {
    const theirs = places.flatMap((p) => p.rotations.map((r) => r.name)), used = sorted().map((c) => c.rotation), level = me ? me.level : ob.level, core = level === 'intern' || level === 'student' ? CORE : [];
    const top = [[theirs, 'Your institution'], [used, 'Used before'], [core, 'Main rotations']], seen = new Set(), out = [];
    top.forEach(([names, place]) => names.forEach((name) => { if (name && !seen.has(name)) { seen.add(name); out.push({ name, place, also: FIELDS.find((f) => f.name === name)?.also || '' }); } }));
    return out.concat(FIELDS.filter((f) => !seen.has(f.name)));
  },
  field: () => FIELDS,
  level: () => Object.entries(LEVELS).map(([key, name]) => ({ key, name, place: '', also: '' })),
};
const option = (kind, h, now, words = [], sub = '') => `<button type="button" class="opt" data-ob="${kind}" data-v="${esc(h.key && kind === 'level' ? h.key : h.name)}" aria-pressed="${(kind === 'level' ? h.key : h.name) === now}"><span>${lit(h.name, words)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><i></i></button>`;
// The part of a name that matches what was typed is shown in amber.
function lit(name, words) {
  const w = words.filter(Boolean).sort((a, b) => b.length - a.length).map((x) => x.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  return w.length ? name.split(new RegExp(`(${w.join('|')})`, 'i')).map((t, i) => (i % 2 ? `<mark>${esc(t)}</mark>` : esc(t))).join('') : esc(name);
}
function found(kind, typed) {
  const now = $('picker').open ? $(kind)?.value : ob[kind], words = flat(typed).split(' ').filter(Boolean), all = CHOICES[kind]();
  const q = words.join(' '), starts = (text) => { const t = flat(text).split(' '); return words.every((w) => t.some((x) => x.startsWith(w))); };
  // Short words such as "ENT" must begin a word, or they would also find "Dentistry".
  const fits = (h) => starts(`${h.name} ${kind === 'hospital' ? h.place : ''} ${h.also}`) || ((kind === 'hospital' || q.length > 3) && flat(h.name).includes(q));
  const rank = (h) => (String(h.also).split(', ').some((a) => flat(a) === q) ? 0 : starts(h.name) ? 1 : 2);
  const hit = all.filter(fits);
  if (words.length && kind !== 'hospital') hit.sort((a, b) => rank(a) - rank(b));
  const row = (h, sub) => option(kind, h, now, words, sub && kind === 'hospital' ? h.place : '');
  let out = '';
  if (words.length || kind === 'level') out = hit.map((h) => row(h, true)).join('');
  else [...new Set(hit.map((h) => h.place))].forEach((p) => { out += `<h2>${esc(p)}</h2>${hit.filter((h) => h.place === p).map((h) => row(h)).join('')}`; });
  const own = typed.trim().replace(/\s+/g, ' ');
  if (own && !all.some((h) => flat(h.name) === flat(own))) out += `<button type="button" class="opt own" data-ob="${kind}" data-v="${esc(own)}"><span>Use “${esc(own)}”<small>${hit.length ? 'If yours is not listed' : 'Not in the list, and that is fine'}</small></span><i></i></button>`;
  return out;
}
const finder = (kind) => `<div class="find"><input type="search" data-find="${kind}" aria-label="Search" aria-controls="found" placeholder="${kind === 'hospital' ? 'Search by name, town or region' : 'Search, or type your own'}" maxlength="${kind === 'hospital' ? 100 : 80}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div><div class="found" id="found">${found(kind, '')}</div>`;
function drawFound(t) { $('found').innerHTML = found(t.dataset.find, t.value); }
// The same list, opened from "Edit or start a new post".
function openPlaces(kind) {
  $('picker').innerHTML = `<div class="ph"><div class="top"><h2 id="pickTitle" tabindex="-1" autofocus>${{ hospital: 'Choose a hospital', rotation: 'Choose a firm', field: 'Choose a specialty', level: 'Choose a cadre' }[kind]}</h2><button class="patch" data-do="closepick">Close</button></div></div><div class="pb"></div>`;
  $('picker').showModal();
  $('picker').querySelector('.pb').innerHTML = kind === 'level' ? CHOICES.level().map((h) => option('level', h, $('level').value)).join('') : finder(kind);
}

/* ---------- screens ---------- */
const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M8 11H5.5v9.5h13V11H16"/></svg>', ADD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM12 8.5v7M8.5 12h7"/></svg>';
const screens = {
  welcome() {
    const begun = ob.name;
    return `<section class="hello"><div class="brand">${LOGO}<h1>STITCH</h1><p>Medical logbook</p>${TESTING ? `<p class="testing">${TESTING}</p>` : ''}</div>
      <div class="acts"><button class="amber wide" data-ob="go" data-v="start">${begun ? 'Carry on setting up' : 'Start my logbook'}</button>
      ${SRV ? '<button class="wide" data-ob="go" data-v="hub">I have a code from my institution</button>' : ''}
      <div class="pair">${SRV && !session ? '<button class="link" data-ob="go" data-v="signin">Sign in</button>' : ''}<button class="link" data-ob="go" data-v="restore">Restore a backup</button></div></div></section>`;
  },
  install() {
    const li = (pic, t) => `<li>${pic}<span>${t}</span></li>`, own = LOGO.replace('role="img" aria-label="STITCH"', 'aria-hidden="true"');
    return signStep('First, put STITCH on your Home Screen', ios ? 'Do this before you log anything. Cases logged in Safari do not move across, and Safari can delete them.' : 'It then opens like any other app, even without internet.',
      `<ol class="how">${ios ? li(SHARE, '<b>Tap Share</b>If you cannot see it, tap ••• first.') + li(ADD, '<b>Tap Add to Home Screen</b>You may need to scroll down.') : li('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.4"/></svg>', '<b>Open your browser menu</b>It is usually three dots.') + li(ADD, '<b>Tap Install app</b>It may say Add to Home screen.')}${li(`<span class="tile">${own}</span>`, '<b>Open STITCH from there</b>Then carry on with your logbook.')}</ol>
      ${installer ? '<button class="amber wide" data-ob="install">Install STITCH</button>' : ''}<button class="link wide" data-ob="browser">Carry on in the browser</button>`);
  },
  name: () => step('name', 'Whose logbook is this?', 'Your name goes on the cover and on your PDF.', `<form id="obname" novalidate><div class="cover-plate named" data-f="name"><label for="name">This logbook belongs to</label><input id="name" name="name" maxlength="80" autocomplete="name" autocapitalize="words" enterkeyhint="next" placeholder="Your name" value="${esc(ob.name)}"></div><button class="amber wide">Continue</button></form>`),
  cadre: () => step('cadre', 'What is your cadre?', '', `<div>${CHOICES.level().map((h) => option('level', h, ob.level)).join('')}</div>`, callMe()),
  year: () => step('year', 'Which year of residency?', '', `<div class="years">${[1, 2, 3, 4, 5, 6].map((y) => `<button data-ob="year" data-v="${y}" aria-pressed="${String(y) === ob.year}" aria-label="Year ${y}">${y}</button>`).join('')}</div>`),
  field: () => step('field', FIELDED.includes(ob.level) ? 'What is your specialty?' : 'Which firm are you in now?', `Its procedures come first when you log a case.${FIELDED.includes(ob.level) ? '' : ' Change it whenever you move.'}`, finder('rotation')),
  hospital: () => step('hospital', 'Which hospital are you at?', '', finder('hospital')),
  since() {
    const t = new Date(), m = (n) => day(new Date(t.getFullYear(), t.getMonth() - n, 1)), opts = [[day(), 'Today'], ...(t.getDate() > 1 ? [[m(0), nice(m(0))]] : []), [m(1), nice(m(1))]];
    return step('since', 'When did you start there?', 'This lets you make a report for this post alone.', `<div>${opts.map(([v, n]) => `<button class="opt" data-ob="start" data-v="${v}" aria-pressed="${v === ob.start}"><span>${n}</span><i></i></button>`).join('')}</div>
      <form id="obdate" novalidate>${box('start', 'Another date', 'type="date"', opts.some((o) => o[0] === ob.start) ? '' : ob.start || '')}<button class="wide">Use this date</button></form><button class="link wide" data-ob="start" data-v="">Skip</button>`);
  },
  ready() {
    const line = (s, t, v) => `<button data-ob="edit" data-v="${s}" aria-label="${t}: ${esc(v)}. Change">${esc(v)}</button>`;
    return `<section class="step">${rail('ready')}<h1>One stitch left: your first case</h1><p class="mute">Tap any line on the cover to change it.</p>
      <div class="plate cover-plate"><p>This logbook belongs to</p>${line('name', 'Name', ob.name)}${line('cadre', 'Cadre', LEVELS[ob.level] + (ob.level === 'resident' ? `, year ${ob.year}` : ''))}${line('field', FIELDED.includes(ob.level) ? 'Specialty' : 'Firm', ob.rotation)}${line('hospital', 'Hospital', ob.hospital)}${line('since', 'Start date', ob.start ? `Since ${nice(ob.start)}` : 'No start date')}</div>
      <button class="amber wide" data-ob="open" data-v="log">Log my first case</button><button class="link wide" data-ob="open" data-v="home">Look around first</button>
      <p class="mute small">${syncing() ? 'Your cases are kept on this device and in your account.' : `Your cases are kept on this phone only${places.length ? ', except the ones you send for sign-off' : ''}. Save a backup file now and then, in case you lose it.`}</p></section>`;
  },
  // Joining with a code
  code: () => signStep('Enter your code', 'Your program coordinator gives you a personal code of 10 letters and numbers.', `<form id="codeform" novalidate><div class="plate" data-f="jcode"><label for="jcode">Personal code</label><div class="cells">${cells(hub.code)}<input id="jcode" name="jcode" data-cells="1" maxlength="20" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next" value="${esc(hub.code)}"></div></div><button class="amber wide">Continue</button></form>
    <div class="pair"><button class="link" data-ob="to" data-v="signin">I have an account</button>${me ? '' : '<button class="link" data-ob="go" data-v="start">I have no code</button>'}</div>`),
  confirm() { const i = hub.info; return signStep('Is this you?', '', `<div class="plate cover-plate badge"><p>${esc(i.institution)}</p><b>${esc(i.name)}</b><span>${GRADES[i.grade]}${i.coordinator ? ', program coordinator' : ''}</span></div><button class="amber wide" data-ob="sure">Yes, that is me</button><button class="link wide" data-ob="uncode">No, try another code</button>`, 'uncode'); },
  account: () => signStep('Create your account', `For ${esc(hub.info.name)} at ${esc(hub.info.institution)}.`, `<form id="joinform" novalidate><div class="plate lines">${EMAIL()}${secret('new-password', 'At least 8 characters')}</div><button class="amber wide">Create account</button></form><p class="mute small">Your institution sees only the cases you send for sign-off, without your notes.</p>`, 'unsure'),
  signin: () => signStep('Welcome back', 'Use the email and password of your STITCH account.', `<form id="signinform" novalidate><div class="plate lines">${EMAIL()}${secret('current-password', '')}</div><button class="amber wide">Sign in</button></form>
    <div class="pair"><button class="link" data-ob="to" data-v="forgot">Forgot password?</button><button class="link" data-ob="to" data-v="${me ? 'signup' : 'hub'}">${me ? 'Create an account' : 'I have a code'}</button></div>${me ? '' : '<p class="mute small">If your account has a logbook in it, your cases open here too. If you only use it for your institution, <button class="inline" data-ob="go" data-v="restore">restore your backup</button> first.</p>'}`),
  // The institution vouches for people, so a new code from the coordinator is the way back in. No email is sent.
  forgot: () => signStep('Forgot your password?', 'On a device where you are still signed in, open Profile, then Account and sync, and choose a new password. If you joined with a code, your coordinator can also let you back in.', `<ol class="how nums"><li><i>1</i><span><b>Ask for a new code</b>They make one from your page in the app.</span></li><li><i>2</i><span><b>Enter the code</b>It replaces your old sign-in.</span></li><li><i>3</i><span><b>Choose a new password</b>Your cases and sign-offs stay.</span></li></ol><button class="amber wide" data-ob="to" data-v="hub">Enter my new code</button>`),
  // Bringing back a backup file
  restore: () => signStep('Bring back your logbook', 'Choose the backup file you saved from your Profile page.', `<div data-f="restore"><div class="plate filed">${FILE}<span>The name starts with<b>logbook-backup</b></span></div><input type="file" id="restore" class="sr" accept=".json,application/json" tabindex="-1" aria-label="Backup file"></div><button class="amber wide" data-ob="file">Choose file</button><button class="link wide" data-ob="go" data-v="start">I have no backup file</button>
    <p class="mute small">Look in ${ios ? 'Files' : 'your downloads'}, or in the email or chat where you kept it.</p>`),
  found() {
    const p = backup.profile, dates = backup.cases.map((c) => c.date).filter(Boolean).sort(), n = dates.length, first = nice(dates[0] || day()), last = nice(dates[n - 1] || day()), saved = Date.parse(backup.saved);
    return signStep(p ? 'Is this your logbook?' : 'Are these your cases?', '', `<div class="plate cover-plate">${p ? `<p>This logbook belongs to</p><b>${esc(p.name)}</b><span>${esc(levelText(p))}</span><span>${esc(p.hospital)}</span><hr>` : ''}<b>${backup.cases.length} ${backup.cases.length === 1 ? 'case' : 'cases'}</b>${n ? `<span>${first === last ? first : `${first} to ${last}`}</span>` : ''}${saved ? `<p class="saved">Backup saved on ${nice(day(new Date(saved)))}</p>` : ''}</div><button class="amber wide" data-ob="unpack">Open this logbook</button><button class="link wide" data-ob="unfile">Choose another file</button>`);
  },
};
const FILE = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M6 3h24l12 12v38H6z"/><path d="M30 3v12h12"/><path class="x" d="M17 27l14 14m0-14L17 41"/></svg>';
const EMAIL = () => box('email', 'Email', 'type="email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next"');
const secret = (kind, tip) => box('password', 'Password', `type="password" autocomplete="${kind}" enterkeyhint="go" placeholder="${tip}"`).replace('</div>', '<button type="button" class="link" data-ob="peek">Show</button></div>');
// One space for each letter of a joining code. The real text box lies over them, so pasting works.
const cells = (code) => `<span aria-hidden="true">${[...Array(10)].map((_, i) => `<i class="${code[i] ? 'full' : i === code.length ? 'now' : ''}">${esc(code[i] || '')}</i>`).join('')}</span>`;
function drawCode(t) {
  const was = hub.code;
  hub.code = t.value = bare(t.value).slice(0, 10);
  t.closest('[data-f]').querySelector('.err')?.remove();
  t.previousElementSibling.outerHTML = cells(hub.code);
  if (hub.code.length === 10 && was !== hub.code) t.form.requestSubmit(); // a whole code goes straight on
}
let backup = null; // a backup file that has been read but not opened yet
async function openBackup(file) {
  try { backup = await readBackup(file); show(); } catch (e) {
    console.warn(e); $('restore').value = '';
    mark($('main'), { restore: 'That is not a logbook backup. Choose the file whose name starts with logbook-backup.' });
  }
}

/* ---------- what the buttons do ---------- */
let installer = null, sewing = false;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; });
const still = matchMedia('(prefers-reduced-motion:reduce)');
function forward() { keepOb(); go(`setup-${nextStep()}`); }
function obClick(k, v, b) {
  if (sewing) return;
  if ($('picker').open) { // picking from "Edit post"
    $('picker').close(); $(k).value = v;
    if (k === 'level') {
      document.querySelector('[data-f=year]').hidden = v !== 'resident'; document.querySelector('[data-f=field]').hidden = !FIELDED.includes(v);
    }
    const row = document.querySelector(`[data-place="${k}"]`);
    row.querySelector('.val').textContent = k === 'level' ? LEVELS[v] : v; row.closest('[data-f]').querySelector('.err')?.remove();
    return row.focus();
  }
  if (['level', 'year', 'hospital', 'rotation', 'start'].includes(k)) {
    ob = { ...ob, [k]: v };
    // Show the choice being sewn, then move on.
    b.parentElement.querySelectorAll('[aria-pressed]').forEach((x) => x.setAttribute('aria-pressed', x === b)); b.classList.add('picked');
    sewing = true;
    setTimeout(() => { sewing = false; forward(); }, still.matches ? 0 : 380);
    return;
  }
  ({
    go() { if (needsHome()) { ob.then = v; go('setup-install'); } else go(v); },
    browser() { ob.browser = true; keepOb(); go(ob.then || 'start'); },
    async install() { const p = installer; installer = null; await p.prompt(); show(false); },
    to() { go(v); }, edit() { go(`setup-${v}`); },
    back() {
      const at = location.hash.slice(1), i = STEPS.indexOf(at.slice(6));
      if (at === 'forgot') return go('signin');
      if (at === 'mix') return syncActions.unmix();
      if (at === 'restore' && backup) { backup = null; return show(); }
      if (['hub', 'signin', 'signup', 'restore'].includes(at)) return go(!me ? 'home' : at.startsWith('sign') ? 'sync' : 'profile');
      if (i < 1) return go(places.length ? 'hub' : 'home');
      go(`setup-${STEPS.slice(0, i).filter((s) => ob.level === 'resident' || s !== 'year').pop()}`);
    },
    file() { $('restore').click(); }, unfile() { backup = null; show(); },
    async unpack() {
      try { const done = await addBackup(backup), saved = Date.parse(backup.saved);
        if (!lastBackup && saved) { lastBackup = saved; await Store.set('backup', saved); }
        backup = null; ob = {}; await Store.set('setup', null); go(me ? 'home' : 'start'); toast(done); } catch (e) { failed(e); }
    },
    uncode() { hub.info = null; hub.code = ''; show(); }, sure() { hub.sure = true; show(); }, unsure() { hub.sure = false; show(); },
    peek() { const i = $('password'), open = i.type === 'password'; i.type = open ? 'text' : 'password'; b.textContent = open ? 'Hide' : 'Show'; },
    async open() {
      const p = tidyPost({ ...ob, field: ob.rotation });
      try { await Store.set('me', p); await Store.set('setup', null); } catch (e) { return failed(e); }
      me = p; ob = {}; await syncTarget().catch((e) => console.error(e)); go(v);
    },
  })[k]();
}
const obForms = {
  obname(f) { const name = val(f, 'name').replace(/\s+/g, ' '); if (mark(f, name ? {} : { name: 'Write your name to continue.' })) { ob.name = name; forward(); } },
  obdate(f) { const d = val(f, 'start'); if (mark(f, d ? {} : { start: 'Choose a date, or skip.' })) { ob.start = d; forward(); } },
};
