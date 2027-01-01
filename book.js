// The book: the whole logbook read as a real one, two pages at a time, oldest case first, with the signatures on the lines they were given for.
// Only a wide window has it. Pages are always set at the same size (PAGE) and then scaled to the window, so a case keeps its page number on every screen.
const PAGE = [600, 752], ROWS = 7;
let bookAt = -1, bookHit = '', bookFrom = 'home', turning = null; // the page on the left, the case that was looked up, and where Close goes
DESK.read = bookView;
AFTER.read = (fresh) => { if (fresh && ['home', 'cases', 'progress', 'profile'].includes(lastDesk)) bookFrom = lastDesk; bookFit(); };

/* ---------- what is on each page ---------- */
// How many lines a text takes in a column "per" letters wide.
const linesOf = (text, per) => { let n = 1, at = 0; String(text).split(/\s+/).forEach((w) => { const l = Math.max(1, w.length); if (at && at + 1 + l > per) { n++; at = l; } else at += (at ? 1 : 0) + l; if (at > per) { n += Math.floor((at - 1) / per); at = at % per || per; } }); return n; };
const lineTexts = (c) => (c.kind === 'procedure' ? [c.proc, `${c.dx}. ${c.ind}`, `${c.age}, ${c.sex.toLowerCase()} · ${ROLES[c.role - 1][0]}`] : [c.dx, 'Clerkship', `${c.age}, ${c.sex.toLowerCase()} · ${c.setting}`]);
function bookPages() {
  if (bookPages.was?.of === cases && bookPages.was.n === cases.length && bookPages.was.me === me) return bookPages.was.pages;
  const sheets = []; let now = [], tall = 0;
  orderly(cases).forEach((c) => { const [a, b, d] = lineTexts(c), h = Math.max(88, 16 + linesOf(a, 34) * 20 + (linesOf(b, 42) + linesOf(d, 42)) * 18.5); if (now.length === ROWS || (now.length && tall + h > 642)) { sheets.push(now); now = []; tall = 0; } now.push(c); tall += h; });
  if (now.length || !sheets.length) sheets.push(now);
  if (sheets.length % 2 === 0) sheets.push([]); // the next page, still empty, so that the book always ends with a pair
  const pages = [{ k: 'cover' }, { k: 'name' }, { k: 'contents' }, ...sheets.map((list, i) => ({ k: 'cases', list, no: i + 1 }))];
  bookPages.was = { of: cases, n: cases.length, me, pages }; return pages;
}
const pageOf = (id) => bookPages().findIndex((p) => p.list?.some((c) => c.id === id));
const monthsIn = () => { const m = new Map(); bookPages().forEach((p, i) => p.list?.forEach((c) => { const k = c.date.slice(0, 7); if (!m.has(k)) m.set(k, { k, i, no: p.no, n: 0 }); m.get(k).n++; })); return [...m.values()]; };
const shortPlace = (c) => c.hospital.match(/\(([^()]+)\)$/)?.[1] || c.hospital;
const notReal = () => tester || cases.some((c) => c.example);

/* ---------- drawing a page ---------- */
// A signature without the empty space around it, so that it sits in the middle of its line.
function inkInLine(s) {
  const at = strokes(s.ink).flat(), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, k = Math.max(w / 114, h / 40, 1.2);
  return `<svg class="ink" viewBox="${[x + w / 2 - 61 * k, y + h / 2 - 22.5 * k, 122 * k, 45 * k].map((v) => v.toFixed(1)).join(' ')}" style="stroke-width:${(1.5 * k).toFixed(1)}" role="img" aria-label="Signature of ${esc(s.name)}"><path d="${esc(s.ink)}"/></svg>`;
}
function signedOnLine(c) {
  if (verified(c)) return `<div class="s vf"><b>Verified</b>${esc(c.sub.by)}<br>${c.sub.receipt ? `Check ${esc(spaced(c.sub.receipt))}` : ''}</div>`;
  if (c.sign) return `<div class="s">${inkInLine(c.sign)}<span aria-hidden="true">${esc(c.sign.name)}</span></div>`;
  if (pending(c)) return `<div class="s"><i></i>Sent to ${esc(c.sub.by || c.sup || 'supervisor')}</div>`;
  return `<button class="s" data-book="sign" data-case="${esc(c.id)}" data-tip="Get this signed"><i></i>${esc(c.sup || 'Not signed')}</button>`;
}
function entryLine(c) {
  const [a, b, d] = lineTexts(c);
  return `<div class="ln ${c.id === bookHit ? 'hit' : ''}" data-line="${esc(c.id)}"><div class="d"><b>${+c.date.slice(8)}</b>${MON[c.date.slice(5, 7) - 1]}</div><div class="w"><button data-book="open" data-case="${esc(c.id)}">${esc(a)}</button>${esc(b)}<br>${esc(d)}</div>${signedOnLine(c)}</div>`;
}
function pageHtml(i, side) {
  const p = bookPages()[i], cls = `pg ${side}`; if (!p) return `<div class="${cls}"></div>`;
  if (p.k === 'cover') return `<div class="${cls} lining" aria-hidden="true"><div>${sewnLogo}</div></div>`;
  if (p.k === 'name') return namePage(cls);
  if (p.k === 'contents') return contentsPage(cls);
  const l = p.list, first = l[0], last = l[l.length - 1], name = (c) => FULL[c.date.slice(5, 7) - 1], y = (c) => c.date.slice(0, 4);
  const title = !first ? '' : name(first) === name(last) && y(first) === y(last) ? `${name(first)} ${y(first)}` : y(first) === y(last) ? `${name(first)} and ${name(last)} ${y(last)}` : `${name(first)} ${y(first)} and ${name(last)} ${y(last)}`;
  // A full page spreads its cases over its height. A page that is not full yet keeps the empty lines for what comes next.
  const empty = l.length < ROWS && i >= bookPages().length - 2 && (!bookPages()[i + 1]?.list?.length) ? [...Array(ROWS - l.length)].map((_, k) => `<div class="ln" aria-hidden="true">${!cases.length && !k ? '<div class="d"></div><div class="w">Your first case goes here.</div>' : ''}</div>`).join('') : '';
  const pair = [i - i % 2, i - i % 2 + 1].flatMap((n) => bookPages()[n]?.list || []), sum = pair.length ? `${signedCount(pair)} of ${pair.length} signed` : '', owner = `${esc(me.name)}${notReal() ? '. Example data, not a real record' : ''}`;
  return `<section class="${cls}" aria-label="Page ${p.no}"><h3><b>${title}</b><span>${first ? `${esc(first.rotation)}, ${esc(shortPlace(first))}` : ''}</span></h3>${l.map(entryLine).join('')}${empty}<div class="pgn">${side.startsWith('lp') ? `<span>${p.no}</span><span>${owner}</span>` : `<span>${side.includes('alone') ? owner : sum}</span><span>${p.no}</span>`}</div></section>`;
}
function namePage(cls) {
  const l = orderly(cases), ops = l.filter((c) => c.kind === 'procedure').length, past = [...posts].reverse();
  return `<section class="${cls} owner" aria-label="Whose logbook this is"><p class="mute">This logbook belongs to</p><h2>${esc(me.name) || '<span class="mute">No name yet</span>'}</h2><p>${esc(levelText(me))}<br>${me.field && me.field.toLowerCase() === me.rotation.toLowerCase() ? "" : `${esc(me.rotation)}<br>`}${esc(me.hospital)}</p>
    ${l.length ? `<dl><div><dt>${ops}</dt><dd>${ops === 1 ? 'procedure' : 'procedures'}</dd></div><div><dt>${l.length - ops}</dt><dd>${l.length - ops === 1 ? 'clerkship' : 'clerkships'}</dd></div><div><dt>${signedCount(l)}</dt><dd>signed</dd></div></dl><p class="mute">${nice(l[0].date)} to ${nice(l[l.length - 1].date)}</p>` : ''}
    ${past.length ? `<div class="before"><p class="mute">Before this</p>${past.slice(-5).map((p) => `<p>${esc(p.rotation)}, ${esc(shortPlace(p))}</p>`).join('')}</div>` : ''}${notReal() ? '<p class="egz">Example data, not a real record</p>' : ''}</section>`;
}
function contentsPage(cls) {
  const ms = monthsIn(), years = [...new Set(ms.map((m) => m.k.slice(0, 4)))], rows = ms.length + years.length * 1.6, cols = rows <= 21 ? 1 : rows <= 42 ? 2 : 3;
  return `<section class="${cls} toc" aria-label="Contents"><h3><b>Contents</b><span>${cases.length ? 'Cases and page' : ''}</span></h3><div style="columns:${cols}" class="${cols > 2 ? 'dense' : ''}">${years.map((y) => `<section><h4>${y}</h4>${ms.filter((m) => m.k.startsWith(y)).map((m) => `<button data-page="${m.i}"><span>${cols > 2 ? MON[m.k.slice(5) - 1] : FULL[m.k.slice(5) - 1]}</span><i></i><span>${m.n}</span><b>${m.no}</b></button>`).join('')}</section>`).join('') || '<p class="mute">Each month gets a line here once it has a case.</p>'}</div></section>`;
}
// Fabric tabs along the edge: a year each, and the months of the year that is open.
function tabsHtml(i) {
  const ms = monthsIn(); if (!ms.length) return '';
  const P = bookPages(), seen = [P[i], bookTwo() ? P[i + 1] : null].flatMap((p) => p?.list || []), at = seen[seen.length - 1]?.date.slice(0, 7) || '', years = [...new Set(ms.map((m) => m.k.slice(0, 4)))], open = at.slice(0, 4) || (years.length === 1 ? years[0] : '');
  const tabs = years.flatMap((y) => [...(years.length > 1 ? [{ t: y, i: ms.find((m) => m.k.startsWith(y)).i, on: false, year: y === open }] : []), ...(y === open ? ms.filter((m) => m.k.startsWith(y)).map((m) => ({ t: MON[m.k.slice(5) - 1], i: m.i, on: m.k === at, name: `${FULL[m.k.slice(5) - 1]} ${y}` })) : [])]);
  return `<div class="tabs" style="--h:${Math.min(46, Math.floor(700 / tabs.length) - 5)}px">${tabs.map((t) => `<button data-page="${t.i}" class="${t.on ? 'on' : ''} ${t.year ? 'yr' : ''}" ${t.name ? `aria-label="${t.name}"` : ''} ${t.on ? 'aria-current="true"' : ''}>${t.t}</button>`).join('')}</div>`;
}

/* ---------- the open book ---------- */
// Two pages when they are large enough to read, or one. A short window scrolls rather than shrinking the writing too far.
function bookSize() {
  const W = document.documentElement.clientWidth, H = innerHeight - 112, k2 = Math.min((W - 240) / (PAGE[0] * 2), H / PAGE[1]), k1 = Math.min((W - 240) / PAGE[0], H / PAGE[1]), two = k2 >= .74 || k2 >= k1 * .92;
  const most = (W - 240) / (PAGE[0] * (two ? 2 : 1));
  return { two, k: Math.min(1.5, Math.max(two ? k2 : k1, Math.min(.8, most))) };
}
const bookTwo = () => bookSize().two;
const sides = (i) => (bookTwo() ? `<div class="half">${pageHtml(i, 'lp')}</div><div class="half">${pageHtml(i + 1, 'rp')}</div><div class="foldline"></div>` : `<div class="half">${pageHtml(i, 'rp alone')}</div>`);
const snap = (i) => { const n = bookPages().length; i = Math.min(n - 1, Math.max(bookTwo() ? 0 : 1, i)); return bookTwo() ? i - i % 2 : i; };
function bookView() {
  const P = bookPages(), lastFull = P.reduce((a, p, i) => (p.list?.length ? i : a), Math.min(3, P.length - 1));
  bookAt = snap(bookAt < 0 ? (cases.length ? lastFull : 1) : bookAt);
  return `<section class="rb" aria-label="Your logbook as a book"><div class="rbar"><button data-book="close">${icon('back')}Close the book</button><b>Your logbook</b><span><button data-book="find">${icon('find')}Find a page</button><button data-book="print">Print</button></span></div>
    <div class="bkbox" id="bkbox"><div class="bk" id="bk">${sides(bookAt)}</div>${tabsHtml(bookAt)}<button class="turnb prev" data-book="prev" aria-label="Earlier page">${icon('back')}</button><button class="turnb next" data-book="next" aria-label="Later page">${icon('next')}</button></div>
    <p class="rfoot"><span id="bookno" role="status"></span></p></section>`;
}
function bookFit() {
  const { two, k } = bookSize(), box = $('bkbox'); if (!box) return;
  box.classList.toggle('two', two); box.style.setProperty('--k', k); box.style.width = `${PAGE[0] * (two ? 2 : 1) * k}px`; box.style.height = `${PAGE[1] * k}px`; bookNo();
}
function bookNo() {
  const P = bookPages(), last = P[P.length - 1].no, nos = [P[bookAt], bookTwo() ? P[bookAt + 1] : null].map((p) => p?.no).filter(Boolean);
  $('bookno').textContent = nos.length ? `Page ${nos.join(' and ')} of ${last}${hovers.matches ? '. Turn with the arrow keys.' : ''}` : hovers.matches ? 'Turn the page with the arrow keys.' : 'Swipe to turn the page.';
  document.querySelector('.turnb.prev').disabled = bookAt <= (bookTwo() ? 0 : 1); document.querySelector('.turnb.next').disabled = bookAt >= snap(P.length - 1);
}
// Turns to a page. The sheet in between swings over the fold with the next page on its back.
function turnTo(to) {
  turning?.(); const i = snap(to), was = bookAt; if (i === was) { if ($('bk')) $('bk').innerHTML = sides(i); return; }
  const bk = $('bk'), two = bookTwo(), on = i > was, done = () => { turning = null; bk.innerHTML = sides(bookAt); };
  bookAt = i; document.querySelector('.tabs')?.remove(); bk.insertAdjacentHTML('afterend', tabsHtml(i)); bookNo(); hideTip();
  if (matchMedia('(prefers-reduced-motion:reduce)').matches || !bk.animate) return done();
  const face = (html, cls = '') => `<div class="face ${cls}">${html}</div>`, flip = document.createElement('div'); flip.setAttribute('aria-hidden', 'true'); flip.className = `flip ${two && !on ? 'left' : ''}`;
  if (two) {
    bk.innerHTML = `<div class="half">${pageHtml(on ? was : i, 'lp')}</div><div class="half">${pageHtml(on ? i + 1 : was + 1, 'rp')}</div><div class="foldline"></div>`;
    flip.innerHTML = on ? face(pageHtml(was + 1, 'rp')) + face(pageHtml(i, 'lp'), 'back') : face(pageHtml(was, 'lp')) + face(pageHtml(i + 1, 'rp'), 'back');
  } else { bk.innerHTML = `<div class="half">${pageHtml(on ? i : was, 'rp alone')}</div>`; flip.innerHTML = face(pageHtml(on ? was : i, 'rp alone')); }
  bk.append(flip);
  const turn = (d) => `rotateY(${d}deg)`, a = flip.animate(two ? [{ transform: turn(0) }, { transform: turn(on ? -180 : 180) }] : on ? [{ transform: turn(0), opacity: 1 }, { opacity: 1, offset: .7 }, { transform: turn(-100), opacity: 0 }] : [{ transform: turn(-100), opacity: 0 }, { opacity: 1, offset: .3 }, { transform: turn(0), opacity: 1 }], { duration: two ? 560 : 420, easing: 'cubic-bezier(.45,.1,.35,1)', fill: 'forwards' });
  turning = () => { a.onfinish = null; a.cancel(); done(); }; a.onfinish = done;
}
const turnBy = (n) => turnTo(bookAt + n * (bookTwo() ? 2 : 1));

/* ---------- finding a page, in the same window as the finder ---------- */
function bookFinds() {
  const typed = $('ftext').value.trim(), words = plain(typed).split(' ').filter(Boolean), fits = (t) => { const w = plain(t).split(' '); return words.every((x) => w.some((y) => y.startsWith(x))); };
  const was = [search, filter]; search = typed; filter = { kind: '', proc: '' }; const hits = words.length ? caseHits() : []; [search, filter] = was;
  const months = monthsIn().reverse().filter((m) => !words.length || fits(monthName(`${m.k}-01`))).map((m) => ({ t: monthName(`${m.k}-01`), sub: `Page ${m.no}`, go: () => { bookHit = ''; turnTo(m.i); } }));
  const list = hits.slice(0, 40).map((c) => { const i = pageOf(c.id); return { t: c.kind === 'procedure' ? c.proc : c.dx, sub: `${nice(c.date)}, page ${bookPages()[i].no}`, go: () => { bookHit = c.id; turnTo(i); } }; });
  finds = []; $('flist').innerHTML = [['Months', months], ['Cases', list]].filter(([, l]) => l.length).map(([t, l]) => `<h3>${t}</h3>${l.map((x) => { finds.push(x); return `<button role="option" tabindex="-1" id="f${finds.length - 1}" data-find-at="${finds.length - 1}"><b>${esc(x.t)}</b><span class="mute">${esc(x.sub)}</span></button>`; }).join('')}`).join('') || '<p class="mute">Nothing found.</p>';
  findTo(0);
}

/* ---------- printing ---------- */
// What is printed is drawn on sheets of its own. desk.css is for wide windows only, and a sheet of paper is not one, so it is switched on for the time being.
function printSheets(html, paper, before) {
  cleanSheets();
  document.body.insertAdjacentHTML('beforeend', `<div id="sheets">${html}</div>`); document.head.insertAdjacentHTML('beforeend', `<style id="sheetsize">@page{size:${paper};margin:0}</style>`);
  const css = $('deskcss'); css.dataset.media = css.media; css.media = 'all'; document.documentElement.classList.add('onpaper');
  if (!before) window.print();
}
function cleanSheets() { $('sheets')?.remove(); $('sheetsize')?.remove(); const css = $('deskcss'); if (css.dataset.media) { css.media = css.dataset.media; delete css.dataset.media; } document.documentElement.classList.remove('onpaper'); }
addEventListener('afterprint', () => setTimeout(cleanSheets));
const bookSheets = (from, to) => { let out = ''; for (let i = from - from % 2; i <= to; i += 2) out += `<div class="psheet"><div class="bk"><div class="half">${i ? pageHtml(i, 'lp') : '<div class="pg lp"></div>'}</div><div class="half">${pageHtml(i + 1, 'rp')}</div><div class="foldline"></div></div></div>`; return out; };
// The print command of the browser prints the open pages.
addEventListener('beforeprint', () => { if (wide() && lastDesk === 'read' && !$('sheets')) { const h = bookHit; bookHit = ''; printSheets(bookSheets(bookAt, bookAt), 'A4 landscape', true); bookHit = h; } });
function printBook(which) {
  const P = bookPages(), h = bookHit; bookHit = ''; $('bookask').close();
  let from = bookAt, to = bookAt;
  if (which === 'all') { from = 0; to = P.length - 1; } else if (which !== 'open') { from = P.findIndex((p) => p.list?.some((c) => c.date.startsWith(which))); to = P.reduce((a, p, i) => (p.list?.some((c) => c.date.startsWith(which)) ? i : a), from); }
  const html = bookSheets(from, to); bookHit = h; printSheets(html, 'A4 landscape');
}
function askPrint() {
  const P = bookPages(), seen = [P[bookAt], bookTwo() ? P[bookAt + 1] : null].flatMap((p) => p?.list || []), k = seen[seen.length - 1]?.date.slice(0, 7), sheets = (n) => `${n} ${n === 1 ? 'sheet' : 'sheets'}`, span = (m) => { const on = P.map((p, i) => (p.list?.some((c) => c.date.startsWith(m)) ? Math.floor(i / 2) : -1)).filter((i) => i >= 0); return new Set(on).size; };
  if (!$('bookask')) document.body.insertAdjacentHTML('beforeend', '<dialog id="bookask" class="ask" aria-labelledby="bookaskTitle"></dialog>');
  $('bookask').innerHTML = `<h2 id="bookaskTitle">What to print</h2><p class="mute">Two pages to a sheet of A4, signatures included.</p>${[['open', 'The open pages', 1], ...(k ? [[k, monthName(`${k}-01`), span(k)]] : []), ['all', 'The whole book', Math.ceil(P.length / 2)]].map(([v, t, n]) => `<button class="wide choose" data-print="${v}"><b>${t}</b><span>${sheets(n)}</span></button>`).join('')}<button class="link wide" data-book="noprint">Cancel</button>`;
  $('bookask').showModal();
}

/* ---------- the pointer, the keys and a finger ---------- */
const BOOK = { close() { go(bookFrom); }, prev() { turnBy(-1); }, next() { turnBy(1); }, find() { openFinder(); }, print() { askPrint(); }, noprint() { $('bookask').close(); }, open(b) { openCase = b.dataset.case; go('cases'); }, sign(b) { startSign([b.dataset.case]); signing.back = 'read'; } };
document.addEventListener('click', (e) => {
  if (!wide()) return; const b = e.target.closest('button'), line = !b && e.target.closest('#bk [data-line]');
  if (b?.dataset.book) { e.stopImmediatePropagation(); BOOK[b.dataset.book](b); } else if (b?.dataset.page) { e.stopImmediatePropagation(); bookHit = ''; turnTo(+b.dataset.page); } else if (b?.dataset.print) { e.stopImmediatePropagation(); printBook(b.dataset.print); }
  else if (line && !String(getSelection())) { openCase = line.dataset.line; go('cases'); }
}, true);
document.addEventListener('keydown', (e) => {
  if (!wide() || lastDesk !== 'read' || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey || !$('bk')) return;
  const k = e.key, to = { ArrowRight: bookAt + (bookTwo() ? 2 : 1), PageDown: bookAt + (bookTwo() ? 2 : 1), ArrowLeft: bookAt - (bookTwo() ? 2 : 1), PageUp: bookAt - (bookTwo() ? 2 : 1), Home: 0, End: 1e6 }[k];
  if (to !== undefined) { e.preventDefault(); turnTo(to); } else if (k === 'Escape') { e.preventDefault(); BOOK.close(); } else if (k === 'p' || k === 'P') { e.preventDefault(); askPrint(); }
});
let swipe = null;
document.addEventListener('touchstart', (e) => { swipe = wide() && e.touches.length === 1 && e.target.closest?.('#bkbox') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener('touchend', (e) => { if (!swipe) return; const t = e.changedTouches[0], x = t.clientX - swipe[0], y = t.clientY - swipe[1]; swipe = null; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.6) turnBy(x < 0 ? 1 : -1); }, { passive: true });
