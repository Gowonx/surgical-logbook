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

async function makePdf(cases, profile, from, to) {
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

  const list = [...cases].sort((a, b) => a.date.localeCompare(b.date) || a.made - b.made);
  const procs = list.filter((c) => c.kind === 'procedure'), clerked = list.filter((c) => c.kind === 'clerked');
  doc.setProperties({ title: 'Surgical logbook' });
  let y = say('Surgical logbook', 24, 22, 'bold');
  if (list.some((c) => c.example)) y = say('EXAMPLE DATA: not a real record', y + 1, 11, 'bold');
  y = table({ startY: y + 2, theme: 'plain', columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' } }, styles: { fontSize: 10, cellPadding: 1.2, textColor: 20 }, body: [
    ['Name', profile.name], ['Level', LEVELS[profile.level]], ['Hospital', profile.hospital],
    ['Period', `${nice(from || list[0].date)} to ${nice(to || list.at(-1).date)}`],
    ['Entries', `${procs.length} procedures, ${clerked.length} patients clerked and presented`]].map((r) => r.map(T)) });

  if (procs.length) {
    y = say('Totals by procedure', room(y + 10, 40), 13, 'bold');
    const by = new Map();
    procs.forEach((c) => { const k = c.group + '\n' + c.proc; if (!by.has(k)) by.set(k, [c.group, c.proc, 0, 0, 0, 0, 0, 0]); const r = by.get(k); r[1 + c.role]++; r[7]++; });
    const rows = [...by.values()].sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])).map((r) => r.map((v) => (v === 0 ? '' : T(v))));
    const sum = [1, 2, 3, 4, 5].map((n) => String(procs.filter((c) => c.role === n).length));
    y = table({ startY: y, head: [['Group', 'Procedure', '1', '2', '3', '4', '5', 'Total']], body: rows, foot: [['', 'All procedures', ...sum, String(procs.length)]], showFoot: 'lastPage', footStyles: { fillColor: [225, 236, 236], textColor: 20 }, columnStyles: { 0: { cellWidth: 38 }, 7: { fontStyle: 'bold' } } });
    y = say('Role levels: ' + ROLES.map((r, i) => `${i + 1} ${r[1].toLowerCase()}`).join('; ') + '.', y + 5, 8.5);
  }
  if (profile.level === 'intern') {
    y = say('Progress against required numbers', room(y + 8, 40), 13, 'bold');
    y = table({ startY: y, head: [['Procedure', 'Counted from level', 'Logged', 'Required']], body: needs(list).map((n) => [T(n.name), String(n.from), String(n.done), String(n.need)]) });
    y = say('Required numbers: Medical, Dental and Allied Health Professionals (Internship) Regulations, 2018 (GN 703), Tanzania.', y + 5, 8.5);
  }
  const who = (c) => `${c.age}, ${c.sex}`;
  if (procs.length) {
    y = say('Procedures', room(y + 8, 40), 13, 'bold');
    y = table({ startY: y, head: [['Date', 'Patient', 'Diagnosis and indication', 'Procedure', 'Role', 'Supervisor']], columnStyles: { 0: { cellWidth: 21 }, 1: { cellWidth: 23 }, 4: { cellWidth: 27 }, 5: { cellWidth: 27 } },
      body: procs.map((c) => [nice(c.date), who(c), `${c.dx}\nIndication: ${c.ind}`, `${c.proc}\n${c.size}, ${c.urgency.toLowerCase()}. ${c.setting}, ${c.hospital}`, `${c.role} ${ROLES[c.role - 1][0]}`, c.sup].map(T)) });
  }
  if (clerked.length) {
    y = say('Patients clerked and presented', room(y + 10, 40), 13, 'bold');
    y = table({ startY: y, head: [['Date', 'Patient', 'Diagnosis', 'Setting', 'Supervisor']], columnStyles: { 0: { cellWidth: 21 }, 1: { cellWidth: 25 } },
      body: clerked.map((c) => [nice(c.date), who(c), c.dx, `${c.setting}, ${c.hospital}`, c.sup].map(T)) });
  }
  y = say("Supervisor's review", room(y + 12, 72), 13, 'bold');
  doc.setDrawColor(150).setLineWidth(0.2);
  say('Comments', y + 1);
  [9, 18, 27].forEach((d) => doc.line(L, y + d, L + W, y + d));
  const line = (label, x, w, yy) => { doc.text(label, x, yy); doc.line(x + doc.getTextWidth(label) + 2, yy, x + w, yy); };
  line('Name', L, 85, y + 40); line('Position', L + 95, 85, y + 40);
  line('Signature', L, 85, y + 54); line('Date', L + 95, 85, y + 54);
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i).setFont('helvetica', 'normal').setFontSize(8).setTextColor(90); doc.text(T(profile.name), L, 290); doc.text(`Page ${i} of ${n}`, L + W, 290, { align: 'right' }); }
  return doc.output('blob');
}
