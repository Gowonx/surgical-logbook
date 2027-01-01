// PDF export. The library loads only when someone asks for a PDF.
const loadScript = (src) => new Promise((ok, no) => {
  if (document.querySelector(`script[src="${src}"]`)) return ok();
  const s = document.createElement('script');
  s.src = src; s.onload = ok;
  s.onerror = () => { s.remove(); no(new Error('Could not load ' + src)); };
  document.body.append(s);
});

// The built-in PDF fonts cover Western European letters only.
const pdfText = (s) => String(s ?? '').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/→/g, '->').replace(/\t/g, ' ')
  .normalize('NFC').replace(/[^\n\x20-\x7e\xa0-\xff–—‘’“”•…€]/g, '?');

// A sheet of A4 with the pieces every printout is made of.
async function pdfPaper() {
  await loadScript('vendor/jspdf.umd.min.js');
  await loadScript('vendor/jspdf.plugin.autotable.min.js');
  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const T = pdfText, L = 15, W = 180, teal = [11, 80, 88];
  const say = (s, y, size = 10, style = 'normal', w = W) => {
    doc.setFont('helvetica', style).setFontSize(size);
    const lines = doc.splitTextToSize(T(s), w);
    doc.text(lines, L, y);
    return y + lines.length * size * 0.42 + 2;
  };
  const table = (o) => {
    doc.autoTable({ margin: { left: L, right: L, bottom: 18 }, theme: 'grid', rowPageBreak: 'avoid', styles: { fontSize: 8.5, cellPadding: 1.6, textColor: 20, lineColor: 200, lineWidth: 0.1, overflow: 'linebreak' }, headStyles: { fillColor: teal, textColor: 255 }, ...o });
    return doc.lastAutoTable.finalY;
  };
  const room = (y, need) => (y + need > 279 ? (doc.addPage(), 20) : y);
  const drawInk = (ink, x, yy, w) => {
    const k = w / PAD[0];
    doc.setDrawColor(20).setLineWidth(0.25).setLineCap('round').setLineJoin('round');
    strokes(ink).forEach((s) => doc.lines(s.slice(1).map((p, i) => [(p[0] - s[i][0]) * k, (p[1] - s[i][1]) * k]), x + s[0][0] * k, yy + s[0][1] * k));
  };
  const didDrawCell = ({ cell, section }) => { if (section === 'body' && cell.raw?.ink) drawInk(cell.raw.ink, cell.x + 1, cell.y + cell.height - 10, 25); };
  const finish = (name) => {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) { doc.setPage(i).setFont('helvetica', 'normal').setFontSize(8).setTextColor(90); doc.text(T(name), L, 290); doc.text(`Page ${i} of ${n}`, L + W, 290, { align: 'right' }); }
    return doc.output('blob');
  };
  return { doc, T, L, W, say, table, room, drawInk, didDrawCell, finish };
}
const inkCell = (ink, height = 11.5) => ({ content: '', ink, styles: { minCellHeight: height } });
const checkAt = () => `${location.origin}${location.pathname}#verify`;

async function makePdf(cases, profile, from, to) {
  const { doc, T, L, W, say, table, room, didDrawCell, finish } = await pdfPaper();
  const list = [...cases].sort((a, b) => a.date.localeCompare(b.date) || a.made - b.made);
  const procs = list.filter((c) => c.kind === 'procedure'), clerked = list.filter((c) => c.kind === 'clerked');
  doc.setProperties({ title: 'Medical logbook' });
  let y = say('TEST medical logbook, not a real record', 24, 22, 'bold');
  if (tester || list.some((c) => c.example)) y = say('EXAMPLE DATA: not a real record', y + 1, 11, 'bold');
  y = table({ startY: y + 2, theme: 'plain', columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' } }, styles: { fontSize: 10, cellPadding: 1.2, textColor: 20 }, body: [
    ['Name', profile.name], ['Cadre', levelText(profile)], ['Hospital', profile.hospital],
    ['Period', `${nice(from || list[0].date)} to ${nice(to || list.at(-1).date)}`],
    ['Entries', `${procs.length} procedures, ${clerked.length} clerkships`],
    ...(printed('sup') ? [['Signed off', `${list.filter(verified).length} verified${list.some((c) => c.sign && !verified(c)) ? `, ${list.filter((c) => c.sign && !verified(c)).length} signed by finger only` : ''}, of ${list.length} entries`]] : [])].map((r) => r.map(T)) });

  if (procs.length && printed('totals')) {
    y = say('Totals by procedure', room(y + 10, 40), 13, 'bold');
    const by = new Map();
    procs.forEach((c) => { const k = c.group + '\n' + c.proc; if (!by.has(k)) by.set(k, [c.group, c.proc, 0, 0, 0, 0, 0, 0]); const r = by.get(k); r[1 + c.role]++; r[7]++; });
    const rows = [...by.values()].sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])).map((r) => r.map((v) => (v === 0 ? '' : T(v))));
    const sum = [1, 2, 3, 4, 5].map((n) => String(procs.filter((c) => c.role === n).length));
    y = table({ startY: y, head: [['Group', 'Procedure', '1', '2', '3', '4', '5', 'Total']], body: rows, foot: [['', 'All procedures', ...sum, String(procs.length)]], showFoot: 'lastPage', footStyles: { fillColor: [225, 236, 236], textColor: 20 }, columnStyles: { 0: { cellWidth: 38 }, 7: { fontStyle: 'bold' } } });
    y = say('Role levels: ' + ROLES.map((r, i) => `${i + 1} ${r[1].toLowerCase()}`).join('; ') + '.', y + 5, 8.5);
  }
  if (profile.level === 'intern' && printed('needs')) {
    y = say('Progress against required numbers', room(y + 8, 40), 13, 'bold');
    y = table({ startY: y, head: [['Rotation', 'Procedure', 'Counted from level', 'Logged', 'Required']], columnStyles: { 0: { cellWidth: 42 } }, body: needs(list).map((n) => [T(n.group), T(n.name), String(n.from), String(n.done), String(n.need)]) });
    y = say('Required numbers: Medical, Dental and Allied Health Professionals (Internship) Regulations, 2018 (GN 703), Tanzania.', y + 5, 8.5);
  }
  // A signed case carries its signature in the supervisor column, as in a paper logbook.
  const inkUnder = { cellPadding: { top: 1.6, left: 1.6, right: 1.6, bottom: 11 } };
  const byAccount = (s) => { const t = T(`${s.by}\n${s.no}, ${nice(day(new Date(s.at)))}\n${gradeText(s.scale, s.grade)}\nCheck ${spaced(s.receipt)}`); return s.ink ? { ink: s.ink, content: t, styles: inkUnder } : t; };
  const signedBy = (c) => (verified(c) ? byAccount(c.sub) : !c.sign ? T(c.sup) : { ink: c.sign.ink, content: T(`${c.sup && c.sup.trim().toLowerCase() !== c.sign.name.toLowerCase() ? `${c.sup}\nSigned by ` : ''}${c.sign.name}\n${signedOn(c.sign)}`), styles: inkUnder });
  // Each table has only the columns the person wants on paper, and that their logbook asks for.
  const words = (rows) => rows.map(([t, v]) => `\n${t}: ${v.toLowerCase() === v || t !== 'Complication' ? v : v.toLowerCase()}`).join(''), wants = (k) => printed(k), lines = (...a) => a.filter(Boolean).join('\n');
  const more = (c) => `${wants('own') ? words(ownRows(c)) : ''}${wants('notes') && c.notes ? `\nNotes: ${c.notes}` : ''}`, place = (c) => (wants('place') ? [asks('setting') && c.setting, c.hospital].filter(Boolean).join(', ') : '');
  const grid = (list, cols) => { const on = cols.filter((c) => c[3] !== false); return { head: [on.map((c) => c[0])], columnStyles: Object.fromEntries(on.map((c, i) => [i, c[1] ? { cellWidth: c[1] } : {}])), body: list.map((c) => on.map((col) => { const v = col[2](c); return typeof v === 'string' ? T(v) : v; })) }; };
  onSheet = true;
  if (procs.length && printed('procs')) {
    y = say('Procedures', room(y + 8, 40), 13, 'bold');
    y = table({ startY: y, didDrawCell, ...grid(procs, [['Date', 21, (c) => nice(c.date)], ['Patient', 23, whoText, wants('patient')], [wants('ind') ? 'Diagnosis and indication' : 'Diagnosis', 0, (c) => lines(c.dx, wants('ind') && c.ind && `Indication: ${c.ind}`)],
      ['Procedure', 0, (c) => `${lines(c.proc, [typeText(c), place(c)].filter(Boolean).join('. '))}${wants('details') ? words(builtRows(c)) : ''}${more(c)}`], ['Role', 27, (c) => `${c.role} ${ROLES[c.role - 1][0]}`], ['Supervisor', procs.some(verified) ? 36 : 27, signedBy, wants('sup')]]) });
  }
  if (clerked.length && printed('clerks')) {
    y = say('Clerkships', room(y + 10, 40), 13, 'bold');
    y = table({ startY: y, didDrawCell, ...grid(clerked, [['Date', 21, (c) => nice(c.date)], ['Patient', 25, whoText, wants('patient')], ['Diagnosis', 0, (c) => `${c.dx}${more(c)}`], ['Setting', 0, place, wants('place')], ['Supervisor', 36, signedBy, wants('sup')]]) });
  }
  onSheet = false;
  // One line for each time a supervisor signed, so a reader can follow up with them.
  const signs = new Map();
  if (printed('sup')) list.forEach((c) => { if (!c.sign || verified(c)) return; if (!signs.has(c.sign.id)) signs.set(c.sign.id, { s: c.sign, n: 0 }); signs.get(c.sign.id).n++; });
  if (printed('sup') && list.some(verified)) {
    const at = [...new Set(list.filter(verified).map((c) => c.sub.place))].filter(Boolean).join(', ');
    y = say('Evaluations', room(y + 10, 45), 13, 'bold');
    y = say(`Given by approved supervisors${at ? ` of ${at}` : ''}, from their own accounts. To check a case, enter its check code at ${checkAt()}`, y, 9.5);
    y = table({ startY: y + 1, didDrawCell, head: [['Date', 'Supervisor', 'Cases', 'Grade', 'Comment', 'Signature']], columnStyles: { 0: { cellWidth: 21 }, 1: { cellWidth: 36 }, 2: { cellWidth: 14 }, 3: { cellWidth: 26 }, 5: { cellWidth: 29 } },
      body: evalRounds(list).map(({ s, list: l }) => [nice(day(new Date(s.at))), T(`${s.by}\n${s.no}`), String(l.length), gradeText(s.scale, s.grade), T(s.comment), s.ink ? inkCell(s.ink) : '']) });
  }
  if (signs.size) {
    y = say('Signatures', room(y + 10, 45), 13, 'bold');
    y = table({ startY: y, didDrawCell, head: [['Signed on', 'Name', 'Position', 'Entries', 'Signature']], columnStyles: { 0: { cellWidth: 25 }, 3: { cellWidth: 18 }, 4: { cellWidth: 29 } },
      body: [...signs.values()].sort((a, b) => a.s.at - b.s.at).map(({ s, n }) => [signedOn(s), T(s.name), T(s.post), String(n), inkCell(s.ink)]) });
    y = say('Signatures were drawn on the device of the logbook owner. The app does not check who signed. A case that was changed after signing loses its signature.', y + 5, 8.5);
  }
  if (printed('review')) {
  y = say("Supervisor's review", room(y + 12, 72), 13, 'bold');
  doc.setDrawColor(150).setLineWidth(0.2);
  say('Comments', y + 1);
  [9, 18, 27].forEach((d) => doc.line(L, y + d, L + W, y + d));
  const line = (label, x, w, yy) => { doc.text(label, x, yy); doc.line(x + doc.getTextWidth(label) + 2, yy, x + w, yy); };
  line('Name', L, 85, y + 40); line('Position', L + 95, 85, y + 40);
  line('Signature', L, 85, y + 54); line('Date', L + 95, 85, y + 54);
  }
  return finish(profile.name);
}

// The copy a supervisor keeps of one evaluation: who, what was said, the signature, and the cases it covers.
async function evaluationPdf(d) {
  const { T, say, table, room, didDrawCell, finish } = await pdfPaper(), f = d.full, l = f.cases, on = nice(day(new Date(d.at)));
  let y = say('Evaluation', 24, 22, 'bold');
  if (TESTING) y = say('TEST, not a real record', y + 1, 11, 'bold');
  y = table({ startY: y + 2, theme: 'plain', didDrawCell, columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' } }, styles: { fontSize: 10, cellPadding: 1.2, textColor: 20 }, body: [
    ['Trainee', `${d.trainee}, ${GRADES[l[0].traineeGrade].toLowerCase()}`], ['Institution', f.place], ['Rotation', [...new Set(l.map((s) => s.rotation))].join(', ')], ['Cases', String(l.length)],
    ['Grade', gradeText(d.scale, d.grade)], ...(d.comment ? [['Comment', d.comment]] : []), ['Supervisor', `${f.by}${f.no ? `, ${f.no}` : ''}`], ['Signed on', on]].map((r) => r.map(T)).concat(f.ink ? [['Signature', inkCell(f.ink, 12)]] : []) });
  y = say('Cases', room(y + 9, 40), 13, 'bold');
  y = table({ startY: y, head: [['Date', 'Case', 'Diagnosis', 'Role', 'Check code']], columnStyles: { 0: { cellWidth: 23 }, 3: { cellWidth: 27 }, 4: { cellWidth: 28 } }, body: l.map((s) => [nice(s.data.date), s.data.kind === 'procedure' ? s.data.proc : 'Clerkship', s.data.dx, s.data.kind === 'procedure' ? `${s.data.role} ${ROLES[s.data.role - 1]?.[0] || ''}` : '', s.receipt ? spaced(s.receipt) : ''].map(T)) });
  say(`To check a case, enter its check code at ${checkAt()}`, room(y + 6, 12), 9);
  return finish(`${d.trainee}, evaluated by ${f.by}`);
}
