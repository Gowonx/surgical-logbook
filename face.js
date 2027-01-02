// The page turned round. Trainee and supervisor often stand on two sides of a bed or a table, and the phone lies between them. Instead of handing it over,
// the page turns to the supervisor: whose logbook it is, what they sign for and the box to sign in, the right way up for them. A strip along the trainee's
// edge stays the right way up for the trainee, with the way back. signing.turned says that it is turned; the pad (sign.js) then reads the finger the other way round.
const { facingView, turnPage, thankThem, faceKey } = (() => {
const quiet1 = matchMedia('(prefers-reduced-motion:reduce)');
const canTurn = () => !wide() || !hovers.matches;
const faceKey = () => (canTurn() ? `<button type="button" class="turnkey" data-face="on">${TURN}<span><b>Turn the page to face them</b><span>They check and sign from across the table.</span></span></button>` : '');
const TURN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9.5A7.5 7.5 0 0 1 19 10.5M19.5 5.5v5h-5M19 14.5A7.5 7.5 0 0 1 5 13.5M4.5 18.5v-5h5"/></svg>';
function facingView() {
  const list = toCheck(), n = list.length, place = me.hospital.match(/\(([^()]+)\)$/)?.[1] || me.hospital;
  const line = (c) => `<details class="fcase" ${n === 1 ? 'open' : ''}><summary><span><b>${esc(caseTitle(c))}</b><span>${c.kind === 'procedure' ? `${esc(c.dx)}. ${ROLES[c.role - 1][0]}` : 'Clerkship'}</span></span><span>${nice(c.date).slice(0, -5)}</span></summary><div class="check"><dl>${checkRows(c)}</dl>${n > 1 ? leaveOut(c) : ''}</div></details>`;
  return `<section class="facing"><div class="faced" id="faced"><div class="fhead" tabindex="-1" id="facetop"><p>${esc(me.name || 'A trainee')}, ${esc(levelText(me).toLowerCase())}, ${esc(place)}</p><h2>${n === 1 ? 'A case for you to sign' : `${n} cases for you to sign`}</h2></div>
    <div class="flist">${list.map(line).join('')}</div>
    <form id="signform" novalidate><input type="hidden" id="sname" value="${esc(signing.name)}"><input type="hidden" id="spost" value="${esc(signing.post)}">
      <div data-f="ink"><div class="gh"><h3 class="cap">${esc(signing.name)}<span>${esc(signing.post)}</span></h3><button type="button" class="link" data-do="inkclear">Clear</button></div><div id="pad">${inkSvg(signing.ink, 'role="img" aria-label="Sign here with a finger"')}</div></div>
      <p class="vow">I have checked ${n === 1 ? 'this case and it is' : `these ${n} cases and they are`} recorded correctly.</p><button class="amber wide">Sign ${count(n)}</button></form></div>
    <div class="mine1"><p>${esc(signing.name)} is checking</p><button type="button" data-face="off">${TURN}Turn back</button></div></section>`;
}
// Nothing is turned until it says who signs, because that is for the trainee to fill in.
function turnPage(on) {
  if (!signing) return; const y = scrollY;
  if (on) {
    signing.name = $('sname').value.trim(); signing.post = $('spost').value.trim(); const e = {};
    if (!signing.name) e.sname = 'Enter the supervisor’s name first.'; else if (signing.name.toLowerCase() === me.name.trim().toLowerCase()) e.sname = 'This is the name of the logbook’s owner. A supervisor has to sign.';
    if (!signing.post) e.spost = 'Enter their position first.'; if (!mark($('signform'), e)) return; signing.at = y;
  }
  signing.turned = on; signing.ink = ''; show(false); scrollTo(0, on ? 0 : signing.at || 0);
  if (on) { $('facetop').focus({ preventScroll: true }); if (!quiet1.matches) $('faced').animate([{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(90deg) scale(.62)', offset: .5 }, { transform: 'rotate(180deg) scale(1)' }], { duration: 720, easing: 'cubic-bezier(.5,.05,.2,1)' }); }
  else document.querySelector('.turnkey')?.focus({ preventScroll: true });
}
// Signed: it thanks the supervisor, still facing them, and then turns back to the trainee and is gone. A tap ends it at once.
function thankThem(sign, n) {
  const box = document.createElement('div'); box.className = 'facing thanks'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<div class="faced"><div>${inkSvg(sign.ink)}<h2>Thank you, ${esc(sign.name)}</h2><p>${count(n)} signed</p></div></div>`;
  return () => {
    document.body.append(box); const page = box.firstChild, end = () => box.remove(); box.onclick = end;
    page.animate([{ transform: 'rotate(180deg) scale(1)' }, { transform: 'rotate(270deg) scale(.62)', offset: .5 }, { transform: 'rotate(360deg) scale(1)' }], { duration: 640, delay: 1100, easing: 'cubic-bezier(.5,.05,.2,1)', fill: 'forwards' });
    box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: 1560, fill: 'forwards' }).finished.then(end, end);
  };
}
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-face]'); if (b) turnPage(b.dataset.face === 'on'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && signing?.turned && !document.querySelector('dialog[open]')) { e.preventDefault(); turnPage(false); } });
return { facingView, turnPage, thankThem, faceKey };
})();
