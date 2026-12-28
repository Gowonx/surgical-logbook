// STITCH: the first run, one question to a screen, and the sign-in screens. Each answer sews one stitch. The sixth is the first case.
const TESTING = 'Test copy. Use made-up cases only.';
let ob = {}; // the answers so far, kept on the phone until the logbook is opened
const LOGO = `<svg class="mark" viewBox="106 66 300 366" role="img" aria-label="STITCH"><path class="thread" pathLength="1" d="M146 226C158 264 206 266 256 272C322 280 368 300 368 346C368 390 318 414 256 414C196 414 150 392 134 346"/><path class="needle" d="M400 226C396 136 332 78 252 78C172 78 116 128 116 196C116 214 120 230 128 242L163 226C158 216 156 207 156 196C156 150 196 118 252 118C318 118 370 150 400 226Z"/><ellipse class="eye" cx="137" cy="203" rx="5.5" ry="14" transform="rotate(-7 137 203)"/></svg>`;
// One diamond for each department: an intern moves between several, a resident stays with one.
const dia = (x, y, r) => `<path d="M${x} ${y - r}l${r} ${r}-${r} ${r}-${r}-${r}z"/>`;
const sewn = (rows) => `<svg class="pic sewn" viewBox="0 0 ${rows[0].length * 6} ${rows.length * 6}" aria-hidden="true"><path d="${rows.flatMap((l, y) => [...l].map((c, x) => (c === 'x' ? `M${x * 6 + 1.2} ${y * 6 + 1.2}l3.6 3.6m0-3.6l-3.6 3.6` : ''))).join('')}"/></svg>`;
const PICS = {
  intern: `<svg class="pic" viewBox="0 0 60 60" aria-hidden="true">${dia(30, 14, 10)}${dia(14, 30, 10)}${dia(46, 30, 10)}${dia(30, 46, 10)}</svg>`,
  resident: `<svg class="pic" viewBox="0 0 60 60" aria-hidden="true">${dia(30, 30, 25)}${dia(30, 30, 14)}</svg>`,
  ortho: sewn(['.xxx.......xxx.', 'xxxxx.....xxxxx', 'xxxxxxxxxxxxxxx', '..xxxxxxxxxxx..', 'xxxxxxxxxxxxxxx', 'xxxxx.....xxxxx', '.xxx.......xxx.']),
  neuro: sewn(['..xxx.xxx..', '.xxxx.xxxx.', 'xxx.x.x.xxx', 'xxxxx.xxxxx', 'xx.xx.xx.xx', '.xxxx.xxxx.', '...xx.xx...']),
};

/* ---------- which screen ---------- */
const STEPS = ['name', 'train', 'spec', 'year', 'hospital', 'firm', 'since', 'ready'];
const has = { name: () => ob.name, train: () => ob.train, spec: () => ob.train !== 'resident' || ob.spec, year: () => ob.train !== 'resident' || ob.year, hospital: () => ob.hospital, firm: () => ob.rotation, since: () => ob.start !== undefined, ready: () => false };
const nextStep = () => STEPS.find((s) => !has[s]());
// How many of the five stitches are sewn before each screen.
const SEWN = { name: 0, train: 1, spec: 1, year: 1, hospital: 2, firm: 3, since: 4, ready: 5 };
const needsHome = () => phone && !installed && !inClaude && !ob.browser;
const keepOb = () => Store.set('setup', ob).catch(() => {});
const swap = (at) => { history.replaceState(null, '', `#${at}`); show(); return null; };
// Returns the screen to draw, '' when the rest of the app should answer, or null after sending the person elsewhere.
function onboarding(at) {
  // In the test copy, #again shows the first run again. Saved cases stay, and nothing changes until the setup is finished.
  if (TESTING && at === 'again') { me = session = null; places = []; ob = {}; return swap('home'); }
  if (SRV && !session && (at === 'hub' || at === 'signin')) return at === 'signin' ? 'signin' : !hub.info ? 'code' : hub.sure ? 'account' : 'confirm';
  if (at === 'signin') return swap('hub');
  if (me) return at.startsWith('setup-') || at === 'start' ? swap('home') : '';
  if (at === 'start') {
    const p = places[0];
    if (p && !ob.name) ob = { ...ob, name: p.name, train: { intern: 'intern', resident: 'resident' }[p.grade] };
    return swap(`setup-${nextStep()}`);
  }
  if (at === 'setup-install') return 'install';
  const s = at.startsWith('setup-') ? at.slice(6) : '';
  if (!s) return session || (SRV && ['inbox', 'people', 'verify'].includes(at)) ? '' : 'welcome';
  if (!STEPS.includes(s) || STEPS.indexOf(s) > STEPS.indexOf(nextStep())) return swap(`setup-${nextStep()}`);
  if ((s === 'spec' || s === 'year') && ob.train !== 'resident') return swap('setup-train');
  return s;
}

/* ---------- pieces ---------- */
function rail(s) {
  const n = SEWN[s], at = (i) => 12 + i * 40;
  return `<div class="rail"><button class="link" data-ob="back" aria-label="Back">${icon('back')}</button><svg viewBox="0 0 224 24" aria-hidden="true"><path class="cut" d="M0 12h224"/><path class="run" pathLength="1" d="M0 12H${at(n)}"/>${[...Array(6)].map((_, i) => (i < n ? `<path class="x ${i === n - 1 ? 'new' : ''}" pathLength="1" d="M${at(i) - 7} 5l14 14m0-14l-14 14"/>` : `<circle class="${i === n ? 'now' : ''}" cx="${at(i)}" cy="12" r="${i === n ? 6 : 3}"/>`)).join('')}</svg><span class="sr">Step ${n + 1} of 6</span></div>`;
}
const step = (s, title, hint, body) => `<section class="step">${rail(s)}<h1>${title}</h1>${hint ? `<p class="mute">${hint}</p>` : ''}${body}</section>`;
const signStep = (title, hint, body, back = 'back') => `<section class="step"><div class="rail"><button class="link" data-ob="${back}" aria-label="Back">${icon('back')}</button></div><h1>${title}</h1>${hint ? `<p class="mute">${hint}</p>` : ''}${body}</section>`;
const patch = (key, v, title, text, pic, now) => `<button class="big-patch" data-ob="${key}" data-v="${v}" aria-pressed="${v === now}">${pic || ''}<span><b>${title}</b>${text ? `<span>${text}</span>` : ''}</span></button>`;
const box = (name, title, more, value = '') => `<div class="box" data-f="${name}"><label for="${name}">${title}</label><input id="${name}" name="${name}" value="${esc(value)}" ${more}></div>`;
const callMe = () => { const w = ob.name.replace(/^(dr|prof|mr|mrs|ms|miss)\.?\s+/i, '').split(/\s+/)[0]; return w && w.length < 16 ? `Welcome, ${esc(w)}` : 'Welcome'; };

/* ---------- lists that narrow as you type ---------- */
const flat = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '');
const CHOICES = {
  hospital: () => {
    const known = [...new Set([...places.map((p) => p.institution), ...sorted().map((c) => c.hospital)])].filter(Boolean), names = new Set(known);
    return known.map((name) => ({ name, place: places.some((p) => p.institution === name) ? 'Your institution' : 'Used before', also: '' })).concat(HOSPITALS.filter((h) => !names.has(h.name)));
  },
  rotation: () => {
    const mine = { ortho: 'Orthopaedics and trauma', neuro: 'Neurosurgery' }[me ? me.level : ob.train === 'resident' ? ob.spec : ''], known = [...new Set([mine, ...places.flatMap((p) => p.rotations.map((r) => r.name)), ...sorted().map((c) => c.rotation)])].filter(Boolean);
    return known.map((name) => ({ name, place: '', also: '' })).concat(FIRMS.filter((f) => !known.includes(f)).map((name) => ({ name, place: '', also: '' })));
  },
};
// The part of a name that matches what was typed is shown in amber.
function lit(name, words) {
  const w = words.filter(Boolean).sort((a, b) => b.length - a.length).map((x) => x.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  return w.length ? name.split(new RegExp(`(${w.join('|')})`, 'i')).map((t, i) => (i % 2 ? `<mark>${esc(t)}</mark>` : esc(t))).join('') : esc(name);
}
function found(kind, typed) {
  const now = $('picker').open ? $(kind)?.value : ob[kind], words = flat(typed).split(' ').filter(Boolean), all = CHOICES[kind]();
  const hit = all.filter((h) => { const t = flat(`${h.name} ${h.place} ${h.also}`).split(' '); return words.every((w) => t.some((x) => x.startsWith(w))) || flat(h.name).includes(words.join(' ')); });
  const row = (h, sub) => `<button type="button" class="opt" data-ob="${kind}" data-v="${esc(h.name)}" aria-pressed="${h.name === now}"><i></i><span>${lit(h.name, words)}${sub && h.place ? `<small>${esc(h.place)}</small>` : ''}</span></button>`;
  let out = '';
  if (words.length || kind === 'rotation') out = hit.map((h) => row(h, true)).join('');
  else [...new Set(hit.map((h) => h.place))].forEach((p) => { out += `<h2>${esc(p)}</h2>${hit.filter((h) => h.place === p).map((h) => row(h)).join('')}`; });
  const own = typed.trim().replace(/\s+/g, ' ');
  if (own && !all.some((h) => flat(h.name) === flat(own))) out += `<button type="button" class="opt own" data-ob="${kind}" data-v="${esc(own)}"><i></i><span>Use “${esc(own)}”<small>${hit.length ? 'If yours is not listed' : 'Not in the list, and that is fine'}</small></span></button>`;
  return out;
}
const finder = (kind) => `<div class="find"><input type="search" data-find="${kind}" aria-label="Search" aria-controls="found" placeholder="${kind === 'hospital' ? 'Search by name, town or region' : 'Search, or type your own'}" maxlength="${kind === 'hospital' ? 100 : 80}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div><div class="found" id="found">${found(kind, '')}</div>`;
function drawFound(t) { $('found').innerHTML = found(t.dataset.find, t.value); }
// The same list, opened from "Edit or start a new post".
function openPlaces(kind) {
  $('picker').innerHTML = `<div class="ph"><div class="top"><h2 id="pickTitle">${kind === 'hospital' ? 'Choose a hospital' : 'Choose a firm'}</h2><button class="patch" data-do="closepick">Close</button></div></div><div class="pb"></div>`;
  $('picker').showModal();
  $('picker').querySelector('.pb').innerHTML = finder(kind);
}

/* ---------- screens ---------- */
const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M8 11H5.5v9.5h13V11H16"/></svg>', ADD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM12 8.5v7M8.5 12h7"/></svg>';
const screens = {
  welcome() {
    const begun = ob.name;
    return `<section class="hello"><div class="brand">${LOGO}<h1>STITCH</h1><p>Your surgical logbook</p>${TESTING ? `<p class="testing">${TESTING}</p>` : ''}</div>
      <div class="acts"><button class="amber wide" data-ob="go" data-v="start">${begun ? 'Carry on setting up' : 'Start my logbook'}</button>
      ${SRV ? '<button class="wide" data-ob="go" data-v="hub">I have a code from my institution</button>' : ''}
      <div class="pair">${SRV ? '<button class="link" data-ob="go" data-v="signin">Sign in</button>' : ''}<label class="link">Restore a backup<input type="file" id="restore" class="sr" accept=".json,application/json"></label></div></div></section>`;
  },
  install() {
    const li = (pic, t) => `<li>${pic}<span>${t}</span></li>`, own = LOGO.replace('role="img" aria-label="STITCH"', 'aria-hidden="true"');
    return signStep('First, put STITCH on your Home Screen', ios ? 'Do this before you log anything. Cases logged in Safari do not move across, and Safari can delete them.' : 'It then opens like any other app, even without internet.',
      `<ol class="how">${ios ? li(SHARE, '<b>Tap Share</b>If you cannot see it, tap ••• first.') + li(ADD, '<b>Tap Add to Home Screen</b>You may need to scroll down.') : li('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.4"/></svg>', '<b>Open your browser menu</b>It is usually three dots.') + li(ADD, '<b>Tap Install app</b>It may say Add to Home screen.')}${li(`<span class="tile">${own}</span>`, '<b>Open STITCH from there</b>Then carry on with your logbook.')}</ol>
      ${installer ? '<button class="amber wide" data-ob="install">Install STITCH</button>' : ''}<button class="link wide" data-ob="browser">Carry on in the browser</button>`);
  },
  name: () => step('name', 'Whose logbook is this?', 'Your name goes on the cover and on your PDF.', `<form id="obname" novalidate><div class="plate" data-f="name"><label for="name">This logbook belongs to</label><input id="name" name="name" maxlength="80" autocomplete="name" autocapitalize="words" enterkeyhint="next" placeholder="Your name" value="${esc(ob.name)}"></div><button class="amber wide">Continue</button></form>`),
  train: () => step('train', `${callMe()}. Where are you in training?`, '', patch('train', 'intern', 'Intern', 'Moving between departments', PICS.intern, ob.train) + patch('train', 'resident', 'Resident', 'Training in one specialty', PICS.resident, ob.train)),
  spec: () => step('spec', 'Which specialty?', '', patch('spec', 'ortho', 'Orthopaedics', '', PICS.ortho, ob.spec) + patch('spec', 'neuro', 'Neurosurgery', '', PICS.neuro, ob.spec)),
  year: () => step('year', 'Which year of residency?', '', `<div class="years">${[1, 2, 3, 4, 5].map((y) => `<button data-ob="year" data-v="${y}" aria-pressed="${String(y) === ob.year}" aria-label="Year ${y}">${y}</button>`).join('')}</div>`),
  hospital: () => step('hospital', 'Which hospital are you at?', '', finder('hospital')),
  firm: () => step('firm', 'Which firm are you in?', 'You can change this whenever you move.', finder('rotation')),
  since() {
    const t = new Date(), m = (n) => day(new Date(t.getFullYear(), t.getMonth() - n, 1)), opts = [[day(), 'Today'], ...(t.getDate() > 1 ? [[m(0), nice(m(0))]] : []), [m(1), nice(m(1))]];
    return step('since', 'When did you start there?', 'This lets you make a report for this post alone.', `<div class="dates">${opts.map(([v, n]) => `<button data-ob="start" data-v="${v}" aria-pressed="${v === ob.start}">${n}</button>`).join('')}</div>
      <form id="obdate" novalidate>${box('start', 'Another date', 'type="date"', opts.some((o) => o[0] === ob.start) ? '' : ob.start || '')}<button class="wide">Use this date</button></form><button class="link wide" data-ob="start" data-v="">Skip</button>`);
  },
  ready() {
    const line = (s, t, v) => `<button data-ob="edit" data-v="${s}" aria-label="${t}: ${esc(v)}. Change">${esc(v)}</button>`, lvl = ob.train === 'intern' ? 'Intern' : LEVELS[ob.spec];
    return `<section class="step">${rail('ready')}<h1>One stitch left: your first case</h1><p class="mute">Tap any line on the cover to change it.</p>
      <div class="plate cover-plate"><p>This logbook belongs to</p>${line('name', 'Name', ob.name)}${line('train', 'Level', lvl + (ob.train === 'resident' ? `, year ${ob.year}` : ''))}${line('hospital', 'Hospital', ob.hospital)}${line('firm', 'Firm', ob.rotation)}${line('since', 'Start date', ob.start ? `Since ${nice(ob.start)}` : 'No start date')}</div>
      <button class="amber wide" data-ob="open" data-v="log">Log my first case</button><button class="link wide" data-ob="open" data-v="home">Look around first</button>
      <p class="mute small">Your cases are kept on this phone only${places.length ? ', except the ones you send for sign-off' : ''}. Save a backup file now and then, in case you lose it.</p></section>`;
  },
  // Signing in
  code: () => signStep('Enter your code', 'Your program coordinator gives you one, whether you are a trainee or a supervisor.', `<form id="codeform" novalidate>${box('jcode', 'Personal code', 'class="codebox" maxlength="14" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next" placeholder="XXXXX XXXXX"', hub.code && spaced(hub.code))}<button class="amber wide">Continue</button></form><button class="link wide" data-ob="to" data-v="signin">I already have an account</button>`),
  confirm() { const i = hub.info; return signStep('Is this you?', '', `<div class="plate cover-plate"><p>${esc(i.institution)}</p><b>${esc(i.name)}</b><span>${GRADES[i.grade]}${i.coordinator ? ', program coordinator' : ''}</span></div><button class="amber wide" data-ob="sure">Yes, that is me</button><p class="mute small">If not, go back and check the code with your coordinator.</p>`, 'uncode'); },
  account: () => signStep('Create your account', `For ${esc(hub.info.name)} at ${esc(hub.info.institution)}.`, `<form id="joinform" novalidate>${box('email', 'Email', 'type="email" autocomplete="username" autocapitalize="none" enterkeyhint="next"')}${secret('new-password', 'At least 8 characters')}<button class="amber wide">Create account</button></form><p class="mute small">Only cases you send for sign-off are shared with your institution, without your notes.</p>`, 'unsure'),
  signin: () => signStep('Welcome back', '', `<form id="signinform" novalidate>${box('email', 'Email', 'type="email" autocomplete="username" autocapitalize="none" enterkeyhint="next"')}${secret('current-password', '')}<button class="amber wide">Sign in</button></form><button class="link wide" data-ob="to" data-v="hub">I have a new code</button>`),
};
const secret = (kind, tip) => box('password', 'Password', `type="password" autocomplete="${kind}" placeholder="${tip}"`).replace('</div>', '<button type="button" class="link" data-ob="peek">Show</button></div>');

/* ---------- what the buttons do ---------- */
let installer = null, sewing = false;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; });
const still = matchMedia('(prefers-reduced-motion:reduce)');
function forward() { keepOb(); go(`setup-${nextStep()}`); }
function obClick(k, v, b) {
  if (sewing) return;
  if ($('picker').open && (k === 'hospital' || k === 'rotation')) { // picking from "Edit post"
    $('picker').close(); $(k).value = v;
    const row = document.querySelector(`[data-place="${k}"]`);
    row.querySelector('.val').textContent = v; row.closest('[data-f]').querySelector('.err')?.remove();
    return row.focus();
  }
  if (['train', 'spec', 'year', 'hospital', 'rotation', 'start'].includes(k)) {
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
      if (at === 'hub' || at === 'signin') return go(me ? 'account' : 'home');
      if (i < 1) return go(places.length ? 'hub' : 'home');
      go(`setup-${STEPS.slice(0, i).filter((s) => ob.train === 'resident' || (s !== 'spec' && s !== 'year')).pop()}`);
    },
    uncode() { hub.info = null; show(); }, sure() { hub.sure = true; show(); }, unsure() { hub.sure = false; show(); },
    peek() { const i = $('password'), open = i.type === 'password'; i.type = open ? 'text' : 'password'; b.textContent = open ? 'Hide' : 'Show'; },
    async open() {
      const p = tidyPost({ ...ob, level: ob.train === 'intern' ? 'intern' : ob.spec });
      try { await Store.set('me', p); await Store.set('setup', null); } catch (e) { return failed(e); }
      me = p; ob = {}; go(v);
    },
  })[k]();
}
const obForms = {
  obname(f) { const name = val(f, 'name').replace(/\s+/g, ' '); if (mark(f, name ? {} : { name: 'Write your name to continue.' })) { ob.name = name; forward(); } },
  obdate(f) { const d = val(f, 'start'); if (mark(f, d ? {} : { start: 'Choose a date, or skip.' })) { ob.start = d; forward(); } },
};
