import { jsPDF } from 'jspdf';

// ─── Brand Colours ───────────────────────────────────────────────────────────
const DARK_BLUE  = [26,  58,  92];
const MID_BLUE   = [33, 136, 212];
const LIGHT_BLUE = [135, 206, 250];
const EMERALD    = [5,  150, 105];
const ROSE       = [225,  29,  72];
const GRAY_1     = [243, 244, 246];
const GRAY_TXT   = [107, 114, 128];
const GRAY_DARK  = [31,  41,  55];
const WHITE      = [255, 255, 255];

const fmt = (n) => `${parseFloat(n || 0).toFixed(2)} TND`;
const fmtDate = (str) => {
  if (!str) return '—';
  try { return new Date(str).toLocaleDateString('fr-FR'); } catch { return str; }
};

function drawRect(doc, x, y, w, h, rgb, radius = 0) {
  doc.setFillColor(...rgb);
  if (radius > 0) doc.roundedRect(x, y, w, h, radius, radius, 'F');
  else doc.rect(x, y, w, h, 'F');
}

function sectionTitle(doc, text, y, pageH) {
  if (y > pageH - 30) { doc.addPage(); y = 14; }
  drawRect(doc, 14, y, 182, 7, GRAY_1, 1);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...DARK_BLUE);
  doc.text(text.toUpperCase(), 17, y + 4.8);
  return y + 10;
}

export function generateFinancialPdf({
  revenus = [],
  depenses = [],
  membres = [],
  storage = [],
  cotisations = [],
  monthlyData = [],
  user = {},
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const now  = new Date();
  const year = now.getFullYear();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // ── PAGE BACKGROUND ──────────────────────────────────────────────────────
  drawRect(doc, 0, 0, pageW, pageH, [248, 250, 252]);

  // ── HEADER BANNER ────────────────────────────────────────────────────────
  drawRect(doc, 0, 0, pageW, 42, DARK_BLUE);
  drawRect(doc, pageW - 40, 0, 40, 42, LIGHT_BLUE);
  drawRect(doc, pageW - 62, 0, 25, 42, MID_BLUE);

  drawRect(doc, 14, 9, 18, 18, MID_BLUE, 4);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...WHITE);
  doc.text('F', 23, 20.5, { align: 'center' });

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...WHITE);
  doc.text('Etat Financier - Rapport Complet', 36, 17);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...LIGHT_BLUE);
  const dateStr = `Annee ${year}  |  Genere le ${now.toLocaleDateString('fr-FR')} a ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}  |  Par : ${user?.username || 'admin'}`;
  doc.text(dateStr, 36, 24);

  // ── KPI CARDS ────────────────────────────────────────────────────────────
  const totalRev   = revenus.reduce((a, r) => a + (parseFloat(r.montant) || 0), 0);
  const totalDep   = depenses.reduce((a, d) => a + (parseFloat(d.montant_total) || 0), 0);
  const soldeNet   = totalRev - totalDep;
  const cotisAnYear = cotisations.filter(c => String(c.annee) === String(year));
  const cotisesIds  = new Set(cotisAnYear.map(c => c.membre_id));
  const tauxCot    = membres.length > 0 ? Math.round((cotisesIds.size / membres.length) * 100) : 0;
  const valeurStock = storage.reduce((a, s) => a + (parseFloat(s.valeur_estimee) || 0), 0);

  const kpis = [
    { label: 'Solde Net',        value: fmt(soldeNet),    color: soldeNet >= 0 ? EMERALD : ROSE },
    { label: 'Total Revenus',    value: fmt(totalRev),    color: EMERALD },
    { label: 'Total Depenses',   value: fmt(totalDep),    color: MID_BLUE },
    { label: 'Taux Cotisations', value: `${tauxCot}%`,   color: DARK_BLUE },
    { label: 'Valeur Stock',     value: fmt(valeurStock), color: GRAY_TXT },
  ];

  const kpiY = 48;
  const kpiW = (pageW - 28 - 4 * 4) / 5;
  kpis.forEach((k, i) => {
    const x = 14 + i * (kpiW + 4);
    drawRect(doc, x, kpiY, kpiW, 22, WHITE, 3);
    doc.setFillColor(...k.color);
    doc.roundedRect(x, kpiY, kpiW, 2, 1, 1, 'F');
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY_TXT);
    doc.text(k.label, x + kpiW / 2, kpiY + 8, { align: 'center' });
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...k.color);
    doc.text(k.value, x + kpiW / 2, kpiY + 15, { align: 'center' });
  });

  // ── MONTHLY BAR CHART ────────────────────────────────────────────────────
  let curY = kpiY + 28;
  curY = sectionTitle(doc, 'Evolution Mensuelle - Revenus vs Depenses', curY, pageH);

  const chartX = 14, chartW = 182, chartH = 40;
  drawRect(doc, chartX, curY, chartW, chartH, WHITE, 3);
  const MONTH_LABELS = ['Jan','Fev','Mar','Avr','Mai','Jun','Jul','Aou','Sep','Oct','Nov','Dec'];
  const barAreaW = chartW - 28;
  const barGroupW = barAreaW / 12;
  const maxMo = Math.max(...monthlyData.map(m => Math.max(m.revenus || 0, m.depenses || 0)), 1);

  monthlyData.forEach((m, i) => {
    const gx = chartX + 14 + i * barGroupW;
    const bw = barGroupW * 0.35;
    const maxBarH = chartH - 14;
    const revH = Math.min(((m.revenus || 0) / maxMo) * maxBarH, maxBarH);
    doc.setFillColor(...MID_BLUE);
    doc.roundedRect(gx, curY + chartH - 8 - revH, bw, Math.max(revH, 0.5), 0.5, 0.5, 'F');
    const depH = Math.min(((m.depenses || 0) / maxMo) * maxBarH, maxBarH);
    doc.setFillColor(...LIGHT_BLUE);
    doc.roundedRect(gx + bw + 1, curY + chartH - 8 - depH, bw, Math.max(depH, 0.5), 0.5, 0.5, 'F');
    doc.setFontSize(5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY_TXT);
    doc.text(MONTH_LABELS[i], gx + bw, curY + chartH - 2, { align: 'center' });
  });

  doc.setFontSize(6.5);
  doc.setFillColor(...MID_BLUE);
  doc.rect(chartX + 4, curY + 4, 4, 3, 'F');
  doc.setTextColor(...GRAY_TXT);
  doc.setFont('helvetica', 'normal');
  doc.text('Revenus', chartX + 10, curY + 7);
  doc.setFillColor(...LIGHT_BLUE);
  doc.rect(chartX + 36, curY + 4, 4, 3, 'F');
  doc.text('Depenses', chartX + 42, curY + 7);

  curY += chartH + 8;

  // ── REVENUS TABLE ─────────────────────────────────────────────────────────
  curY = sectionTitle(doc, `Revenus (${revenus.length} entrees - Total: ${fmt(totalRev)})`, curY, pageH);

  const revColW = [30, 65, 40, 28, 19];
  const revColH = ['Date', 'Motif / Source', 'Provenance', 'Mode Paiement', 'Montant'];
  drawRect(doc, 14, curY, 182, 7, DARK_BLUE, 2);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...WHITE);
  let cx = 16;
  revColH.forEach((lbl, i) => { doc.text(lbl, cx, curY + 4.8); cx += revColW[i]; });
  curY += 7;

  revenus.forEach((r, idx) => {
    if (curY > pageH - 18) { doc.addPage(); drawRect(doc, 0, 0, pageW, pageH, [248, 250, 252]); curY = 14; }
    drawRect(doc, 14, curY, 182, 6.5, idx % 2 === 0 ? WHITE : [248, 250, 252]);
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY_DARK);
    const row = [
      fmtDate(r.date_revenu),
      `${(r.motif || r.source || '—').substring(0, 30)} (${r.type || ''})`,
      (r.provenance || '—').substring(0, 22),
      (r.mode_paiement || '—'),
    ];
    cx = 16;
    row.forEach((txt, i) => { doc.text(String(txt), cx, curY + 4.3); cx += revColW[i]; });
    doc.setTextColor(...EMERALD);
    doc.setFont('helvetica', 'bold');
    doc.text(`+${fmt(r.montant)}`, cx, curY + 4.3);
    curY += 6.5;
  });

  curY += 6;

  // ── DEPENSES TABLE ────────────────────────────────────────────────────────
  curY = sectionTitle(doc, `Depenses (${depenses.length} achats - Total: ${fmt(totalDep)})`, curY, pageH);

  const depColW = [28, 64, 36, 26, 22];
  const depColH = ['Date', 'Evenement / Type', 'Lieu', 'Participants', 'Montant'];
  drawRect(doc, 14, curY, 182, 7, [220, 38, 38], 2);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...WHITE);
  cx = 16;
  depColH.forEach((lbl, i) => { doc.text(lbl, cx, curY + 4.8); cx += depColW[i]; });
  curY += 7;

  depenses.forEach((d, idx) => {
    if (curY > pageH - 18) { doc.addPage(); drawRect(doc, 0, 0, pageW, pageH, [248, 250, 252]); curY = 14; }
    drawRect(doc, 14, curY, 182, 6.5, idx % 2 === 0 ? WHITE : [248, 250, 252]);
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY_DARK);
    const row = [
      fmtDate(d.date_evenement),
      `${(d.nom_evenement || d.type_evenement || '—').substring(0, 32)}`,
      (d.lieu || '—').substring(0, 20),
      String(d.nb_participants || '—'),
    ];
    cx = 16;
    row.forEach((txt, i) => { doc.text(String(txt), cx, curY + 4.3); cx += depColW[i]; });
    doc.setTextColor(...ROSE);
    doc.setFont('helvetica', 'bold');
    doc.text(`-${fmt(d.montant_total)}`, cx, curY + 4.3);
    curY += 6.5;
  });

  curY += 6;

  // ── COTISATIONS SUMMARY ───────────────────────────────────────────────────
  curY = sectionTitle(doc, `Membres & Cotisations ${year} (${cotisesIds.size}/${membres.length} membres a jour - ${tauxCot}%)`, curY, pageH);

  const nonCotisants = membres.filter(m => !cotisesIds.has(m.id));
  const cotisants    = membres.filter(m => cotisesIds.has(m.id));
  const boxH2 = Math.max(16 + Math.ceil(Math.max(cotisants.length, nonCotisants.length) / 2) * 5, 24);

  if (curY + boxH2 > pageH - 15) { doc.addPage(); drawRect(doc, 0, 0, pageW, pageH, [248, 250, 252]); curY = 14; }
  drawRect(doc, 14, curY, 89, boxH2, WHITE, 3);
  drawRect(doc, 107, curY, 89, boxH2, WHITE, 3);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...EMERALD);
  doc.text(`Ont cotise (${cotisants.length})`, 18, curY + 6);
  doc.setTextColor(...ROSE);
  doc.text(`En attente (${nonCotisants.length})`, 111, curY + 6);

  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRAY_DARK);
  cotisants.forEach((m, i) => {
    const px = 18 + (i % 2) * 42;
    const py = curY + 12 + Math.floor(i / 2) * 4.5;
    if (py < curY + boxH2 - 2) doc.text(`· ${m.prenom} ${m.nom}`, px, py);
  });
  nonCotisants.forEach((m, i) => {
    const px = 111 + (i % 2) * 42;
    const py = curY + 12 + Math.floor(i / 2) * 4.5;
    if (py < curY + boxH2 - 2) doc.text(`· ${m.prenom} ${m.nom}`, px, py);
  });
  curY += boxH2 + 8;

  // ── STOCK TABLE ───────────────────────────────────────────────────────────
  curY = sectionTitle(doc, `Inventaire (${storage.length} articles - Valeur totale: ${fmt(valeurStock)})`, curY, pageH);

  const stkColW = [68, 28, 26, 14, 16, 24];
  const stkColH = ['Element', 'Type', 'Etat', 'Qte', 'Dispo', 'Valeur'];
  drawRect(doc, 14, curY, 182, 7, DARK_BLUE, 2);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...WHITE);
  cx = 16;
  stkColH.forEach((lbl, i) => { doc.text(lbl, cx, curY + 4.8); cx += stkColW[i]; });
  curY += 7;

  storage.forEach((s, idx) => {
    if (curY > pageH - 18) { doc.addPage(); drawRect(doc, 0, 0, pageW, pageH, [248, 250, 252]); curY = 14; }
    drawRect(doc, 14, curY, 182, 6, idx % 2 === 0 ? WHITE : [248, 250, 252]);
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY_DARK);
    const row = [
      (s.nom_element || '—').substring(0, 36),
      (s.type_element || '—'),
      (s.etat || '—'),
      String(s.quantite || 0),
      String(s.quantite_disponible || 0),
    ];
    cx = 16;
    row.forEach((txt, i) => { doc.text(txt, cx, curY + 4); cx += stkColW[i]; });
    doc.setFont('helvetica', 'bold');
    doc.text(fmt(s.valeur_estimee), cx, curY + 4);
    curY += 6;
  });

  // ── FOOTER ───────────────────────────────────────────────────────────────
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawRect(doc, 0, pageH - 12, pageW, 12, DARK_BLUE);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...LIGHT_BLUE);
    doc.text(
      `Rapport Financier ${year}  |  Document confidentiel  |  Page ${p}/${totalPages}`,
      pageW / 2, pageH - 4.5,
      { align: 'center' }
    );
  }

  const fileName = `etat-financier-${year}-${now.toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}
