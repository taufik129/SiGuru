import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { RppPembelajaranMendalam, SchoolDatabase, SchoolProfile } from '../types.ts';
import { buildDefaultRppRubrikRows, formatPromesWeeksSummary } from './curriculumSync.ts';
import { getFilledTeachingClasses, getFilledTeachingGradeLevels, getFilledTeachingSubjects } from './profileHelpers.ts';

export interface PrintEventDetail {
  title: string;
}

export function triggerPrint(title = 'Dokumen Administrasi Guru') {
  window.dispatchEvent(new CustomEvent<PrintEventDetail>('siguru:print', { detail: { title } }));
}

function getCleanClone(root: HTMLElement): HTMLElement {
  const clone = root.cloneNode(true) as HTMLElement;

  // Replace form controls with plain text spans holding their live values
  const origInputs = root.querySelectorAll('input, select, textarea');
  const cloneInputs = clone.querySelectorAll('input, select, textarea');
  origInputs.forEach((origEl, idx) => {
    const cloneEl = cloneInputs[idx];
    if (!cloneEl || !cloneEl.parentNode) return;
    let displayVal = '';
    if (origEl instanceof HTMLInputElement) {
      displayVal = origEl.type === 'checkbox' ? (origEl.checked ? '✓' : '-') : origEl.value;
    } else if (origEl instanceof HTMLSelectElement) {
      displayVal = origEl.options[origEl.selectedIndex]?.text || origEl.value;
    } else if (origEl instanceof HTMLTextAreaElement) {
      displayVal = origEl.value;
    }
    const span = document.createElement('span');
    span.textContent = displayVal;
    cloneEl.parentNode.replaceChild(span, cloneEl);
  });

  // Remove .no-print nodes
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());
  return clone;
}

function getPrintableSourceElement(): HTMLElement | null {
  const main = document.querySelector('main');
  if (!main) return null;
  const containers = main.querySelectorAll('.print-container');
  if (containers.length === 1) {
    return containers[0] as HTMLElement;
  }
  return main as HTMLElement;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractNodeText(el: Element): string {
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}

function extractNodeTextMultiline(el: Element): string {
  const raw = el.textContent || '';
  return raw
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')
    .trim();
}

export function exportActiveDocumentToPdf(title: string, profile: SchoolProfile) {
  const source = getPrintableSourceElement();
  if (!source) {
    throw new Error('Konten dokumen tidak ditemukan untuk dicetak.');
  }

  const clean = getCleanClone(source);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const usableWidth = pageWidth - margin * 2;
  let y = 14;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 16;
    }
  };

  // Kop Sekolah
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(profile.schoolName.toUpperCase(), pageWidth / 2, y, { align: 'center' });
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${profile.address} · NPSN: ${profile.npsn}`, pageWidth / 2, y, { align: 'center' });
  y += 4.5;
  const filledSubjects = getFilledTeachingSubjects(profile);
  const filledGrades = getFilledTeachingGradeLevels(profile);
  const filledClasses = getFilledTeachingClasses(profile);
  const homeroomLabel = (profile.homeroomClass ?? profile.className ?? '').trim();
  const classesLine =
    filledClasses.length > 1
      ? `Kelas Diampu: ${filledClasses.join(', ')}${homeroomLabel ? ` · Wali Kelas: ${homeroomLabel}` : ''}`
      : `Kelas ${profile.className}${homeroomLabel ? ` · Wali Kelas: ${homeroomLabel}` : ''}`;

  doc.text(
    `${filledSubjects.join(', ')} · ${filledGrades.join(', ')} · ${profile.phase} · Semester ${profile.semester} ${profile.academicYear}`,
    pageWidth / 2,
    y,
    { align: 'center' },
  );
  y += 4;
  doc.text(classesLine, pageWidth / 2, y, { align: 'center' });
  y += 3;

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const titleLines = doc.splitTextToSize(title.toUpperCase(), usableWidth);
  doc.text(titleLines, pageWidth / 2, y, { align: 'center' });
  y += titleLines.length * 5 + 4;

  // Walk structured blocks in clean DOM
  const visitedTables = new Set<Element>();

  const processBlock = (node: Element) => {
    if (node.tagName === 'TABLE') {
      if (visitedTables.has(node)) return;
      visitedTables.add(node);

      type AutoCellSpec = {
        content: string;
        rowSpan?: number;
        colSpan?: number;
        styles?: Record<string, unknown>;
      };
      const headRows: AutoCellSpec[][] = [];
      const bodyRows: AutoCellSpec[][] = [];

      const mapRowCells = (tr: Element, isHead = false): AutoCellSpec[] =>
        Array.from(tr.querySelectorAll('th, td')).map((c) => {
          const rs = Number(c.getAttribute('rowspan') || 1);
          const cs = Number(c.getAttribute('colspan') || 1);
          const isSectionCell = c.hasAttribute('data-rpp-section');
          const isSubhead = c.hasAttribute('data-rpp-subhead');
          const isBoldCol = c.hasAttribute('data-bold-col');
          const spec: AutoCellSpec = {
            content: extractNodeTextMultiline(c),
          };
          if (rs > 1) spec.rowSpan = rs;
          if (cs > 1) spec.colSpan = cs;
          if (isSectionCell) {
            spec.styles = {
              fillColor: [219, 234, 254],
              fontStyle: 'bold',
              halign: 'center',
              valign: 'middle',
              textColor: [15, 23, 42],
            };
          } else if (isSubhead) {
            spec.styles = {
              fillColor: [248, 250, 252],
              fontStyle: 'bold',
              textColor: [15, 23, 42],
            };
          } else if (isBoldCol && !isHead) {
            spec.styles = { fontStyle: 'bold' };
          }
          return spec;
        });

      const thead = node.querySelector('thead');
      if (thead) {
        thead.querySelectorAll('tr').forEach((tr) => {
          const cells = mapRowCells(tr, true);
          if (cells.length > 0) headRows.push(cells);
        });
      }

      const tbody = node.querySelector('tbody');
      const rowContainer = tbody || node;
      Array.from(rowContainer.children).forEach((child) => {
        if (child.tagName !== 'TR') return;
        if (thead && thead.contains(child)) return;
        const cells = mapRowCells(child, false);
        if (cells.length > 0) bodyRows.push(cells);
      });

      if (headRows.length > 0 || bodyRows.length > 0) {
        ensureSpace(22);
        autoTable(doc, {
          startY: y,
          head: headRows.length > 0 ? headRows : undefined,
          body: bodyRows,
          margin: { left: margin, right: margin },
          styles: {
            font: 'helvetica',
            fontSize: 8,
            cellPadding: 2.2,
            textColor: [15, 23, 42],
            lineColor: [148, 163, 184],
            lineWidth: 0.2,
            valign: 'top',
          },
          headStyles: {
            fillColor: [241, 245, 249],
            textColor: [15, 23, 42],
            fontStyle: 'bold',
          },
          theme: 'grid',
        });
        const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
        y = (finalY ?? y + 12) + 6;
      }
      return;
    }

    if (node.closest('table')) return;

    if (node.tagName === 'H1' || node.tagName === 'H2' || node.tagName === 'H3') {
      const txt = extractNodeText(node);
      if (!txt) return;
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(node.tagName === 'H3' ? 9.5 : 10.5);
      doc.setTextColor(15, 23, 42);
      const lines = doc.splitTextToSize(txt, usableWidth);
      doc.text(lines, margin, y);
      y += lines.length * 4.8 + 2;
      return;
    }

    if (node.tagName === 'DL') {
      const dts = node.querySelectorAll('dt');
      const dds = node.querySelectorAll('dd');
      dts.forEach((dt, idx) => {
        const label = extractNodeText(dt);
        const val = dds[idx] ? extractNodeText(dds[idx]) : '';
        if (!label && !val) return;
        ensureSpace(10);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.text(`${label}:`, margin, y);
        doc.setFont('helvetica', 'normal');
        const valLines = doc.splitTextToSize(val, usableWidth - 42);
        doc.text(valLines, margin + 42, y);
        y += Math.max(1, valLines.length) * 4.3 + 2;
      });
      y += 2;
      return;
    }

    if (node.tagName === 'P' || node.tagName === 'LI') {
      const txt = extractNodeText(node);
      if (!txt) return;
      ensureSpace(8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      const prefix = node.tagName === 'LI' ? '• ' : '';
      const lines = doc.splitTextToSize(`${prefix}${txt}`, usableWidth);
      doc.text(lines, margin, y);
      y += lines.length * 4.4 + 1.5;
      return;
    }

    Array.from(node.children).forEach((child) => processBlock(child));
  };

  Array.from(clean.children).forEach((child) => processBlock(child));

  // Signature block at bottom if not already near bottom
  ensureSpace(34);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Mengetahui,', margin, y);
  doc.text(
    homeroomLabel ? `Guru / Wali Kelas ${homeroomLabel}` : 'Guru Mata Pelajaran',
    pageWidth - margin,
    y,
    { align: 'right' },
  );
  y += 4.5;
  doc.text(`Kepala ${profile.schoolName}`, margin, y);
  y += 16;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(profile.principalName, margin, y);
  doc.text(profile.teacherName, pageWidth - margin, y, { align: 'right' });
  y += 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`NIP. ${profile.principalNip}`, margin, y);
  doc.text(`NIP. ${profile.teacherNip}`, pageWidth - margin, y, { align: 'right' });

  const safeSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${safeSlug || 'dokumen-siguru'}.pdf`);
}

function buildStandaloneHtmlDocument(title: string, profile: SchoolProfile): string {
  const source = getPrintableSourceElement();
  const clean = source ? getCleanClone(source) : document.createElement('div');

  // Build safe clean markup from structured blocks
  const blocks: string[] = [];
  const walkHtml = (el: Element) => {
    if (el.tagName === 'TABLE') {
      const renderCell = (c: Element, tag: 'th' | 'td') => {
        const rs = c.getAttribute('rowspan');
        const cs = c.getAttribute('colspan');
        const attrs: string[] = [];
        if (rs && Number(rs) > 1) attrs.push(`rowspan="${escapeHtml(rs)}"`);
        if (cs && Number(cs) > 1) attrs.push(`colspan="${escapeHtml(cs)}"`);
        const inlineStyles: string[] = [];
        if (c.hasAttribute('data-rpp-section')) {
          inlineStyles.push('background-color:#dbeafe;font-weight:bold;text-align:center;vertical-align:middle;width:16%;');
        } else if (c.hasAttribute('data-rpp-subhead')) {
          inlineStyles.push('background-color:#f8fafc;font-weight:bold;');
        } else if (c.hasAttribute('data-bold-col')) {
          inlineStyles.push('font-weight:bold;width:22%;');
        }
        if (inlineStyles.length > 0) attrs.push(`style="${inlineStyles.join('')}"`);
        const textHtml = escapeHtml(extractNodeTextMultiline(c)).replace(/\n/g, '<br/>');
        const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
        return `<${tag}${attrStr}>${textHtml}</${tag}>`;
      };

      const rows: string[] = [];
      const thead = el.querySelector('thead');
      if (thead) {
        const ths = Array.from(thead.querySelectorAll('tr'))
          .map(
            (tr) =>
              `<tr>${Array.from(tr.querySelectorAll('th,td'))
                .map((c) => renderCell(c, 'th'))
                .join('')}</tr>`,
          )
          .join('');
        rows.push(`<thead>${ths}</thead>`);
      }
      const bodyRows = Array.from((el.querySelector('tbody') || el).children)
        .filter((tr) => tr.tagName === 'TR' && (!thead || !thead.contains(tr)))
        .map(
          (tr) =>
            `<tr>${Array.from(tr.querySelectorAll('th,td'))
              .map((c) => renderCell(c, 'td'))
              .join('')}</tr>`,
        )
        .join('');
      rows.push(`<tbody>${bodyRows}</tbody>`);
      blocks.push(`<table>${rows.join('')}</table>`);
      return;
    }
    if (el.closest('table')) return;
    if (el.tagName === 'H1' || el.tagName === 'H2' || el.tagName === 'H3') {
      const t = extractNodeText(el);
      if (t) blocks.push(`<${el.tagName.toLowerCase()}>${escapeHtml(t)}</${el.tagName.toLowerCase()}>`);
      return;
    }
    if (el.tagName === 'DL') {
      const dts = el.querySelectorAll('dt');
      const dds = el.querySelectorAll('dd');
      const items = Array.from(dts)
        .map(
          (dt, i) =>
            `<tr><td style="width:28%;font-weight:600;">${escapeHtml(extractNodeText(dt))}</td><td>${escapeHtml(dds[i] ? extractNodeText(dds[i]) : '')}</td></tr>`,
        )
        .join('');
      blocks.push(`<table><tbody>${items}</tbody></table>`);
      return;
    }
    if (el.tagName === 'P' || el.tagName === 'LI') {
      const t = extractNodeText(el);
      if (t) blocks.push(`<p>${escapeHtml(t)}</p>`);
      return;
    }
    Array.from(el.children).forEach(walkHtml);
  };
  Array.from(clean.children).forEach(walkHtml);

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — ${escapeHtml(profile.schoolName)}</title>
<style>
  @page { size: A4 portrait; margin: 15mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 11pt; line-height: 1.45; margin: 24px; }
  .kop { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 16px; }
  .kop h1 { font-size: 14pt; margin: 0 0 4px 0; text-transform: uppercase; }
  .kop p { font-size: 9.5pt; color: #475569; margin: 2px 0; }
  .doc-title { text-align: center; font-size: 12pt; font-weight: bold; margin: 12px 0 18px 0; text-transform: uppercase; }
  h1, h2 { font-size: 11.5pt; margin: 14px 0 6px 0; }
  h3 { font-size: 10.5pt; margin: 10px 0 4px 0; }
  p { margin: 4px 0; font-size: 10pt; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 16px 0; font-size: 9.5pt; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background-color: #f1f5f9; font-weight: bold; }
  .ttd { width: 100%; border: none; margin-top: 28px; }
  .ttd td { border: none; width: 50%; padding: 0; }
</style>
</head>
<body>
  <div class="kop">
    <h1>${escapeHtml(profile.schoolName)}</h1>
    <p>${escapeHtml(profile.address)} · NPSN: ${escapeHtml(profile.npsn)}</p>
    <p>${escapeHtml(getFilledTeachingSubjects(profile).join(', '))} · ${escapeHtml(getFilledTeachingGradeLevels(profile).join(', '))} · ${escapeHtml(profile.phase)} · Semester ${escapeHtml(profile.semester)} ${escapeHtml(profile.academicYear)}</p>
    <p>${escapeHtml(
      getFilledTeachingClasses(profile).length > 1
        ? `Kelas Diampu: ${getFilledTeachingClasses(profile).join(', ')}${profile.homeroomClass ? ` · Wali Kelas: ${profile.homeroomClass}` : ''}`
        : `Kelas ${profile.className}${profile.homeroomClass ? ` · Wali Kelas: ${profile.homeroomClass}` : ''}`,
    )}</p>
  </div>
  <div class="doc-title">${escapeHtml(title)}</div>
  ${blocks.join('\n')}
  <table class="ttd">
    <tr>
      <td>
        <p>Mengetahui,<br/>Kepala ${escapeHtml(profile.schoolName)}</p>
        <br/><br/><br/>
        <p><strong><u>${escapeHtml(profile.principalName)}</u></strong><br/>NIP. ${escapeHtml(profile.principalNip)}</p>
      </td>
      <td style="text-align:right;">
        <p>${escapeHtml(
          profile.homeroomClass
            ? `Guru / Wali Kelas ${profile.homeroomClass}`
            : 'Guru Mata Pelajaran',
        )}</p>
        <br/><br/><br/>
        <p><strong><u>${escapeHtml(profile.teacherName)}</u></strong><br/>NIP. ${escapeHtml(profile.teacherNip)}</p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function exportActiveDocumentToWord(title: string, profile: SchoolProfile) {
  const html = buildStandaloneHtmlDocument(title, profile);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${safeSlug || 'dokumen-siguru'}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportActiveDocumentToHtml(title: string, profile: SchoolProfile) {
  const html = buildStandaloneHtmlDocument(title, profile);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${safeSlug || 'dokumen-siguru'}-cetak.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportRppBundleToWord(
  rpps: RppPembelajaranMendalam[],
  db: SchoolDatabase,
  labelSuffix = 'lengkap',
) {
  if (rpps.length === 0) {
    throw new Error('Belum ada RPP Mendalam yang tersedia untuk diunduh.');
  }
  const { profile } = db;

  const sectionsHtml = rpps
    .map((rpp, idx) => {
      const tp = db.tps.find((t) => t.id === rpp.tpId);
      const cp = tp ? db.cps.find((c) => c.id === tp.cpId) : undefined;
      const promes = tp ? db.promes.find((p) => p.tpId === tp.id) : undefined;
      const promesSummary = promes ? formatPromesWeeksSummary(promes.activeWeeks) : '-';
      const gradeLabel = tp?.gradeLevel || profile.gradeLevel;
      const semesterLabel = tp?.semester || profile.semester;
      const topikLabel = rpp.desain.topikPembelajaran || rpp.title;
      const dplLabel = rpp.identifikasi.dimensiProfil
        .map((d) =>
          d === 'Keimanan & Ketakwaan'
            ? 'Keimanan dan Ketakwaan terhadap Tuhan YME'
            : d,
        )
        .join(', ');
      const rubrikRows =
        rpp.rubrikPenilaian && rpp.rubrikPenilaian.length > 0
          ? rpp.rubrikPenilaian
          : buildDefaultRppRubrikRows(topikLabel);
      const pageBreak = idx < rpps.length - 1 ? '<div style="page-break-after:always;"></div>' : '';

      const expRows: string[] = [];
      if (rpp.pengalamanBelajar.awal) {
        expRows.push(
          `<tr><td colspan="2" style="background:#f8fafc;font-weight:bold;">AWAL${
            rpp.pengalamanBelajar.awalPrinsip?.length
              ? ` <i>(${escapeHtml(rpp.pengalamanBelajar.awalPrinsip.join(', ').toLowerCase())})</i>`
              : ''
          }${rpp.pengalamanBelajar.awalDurasi ? ` · ${escapeHtml(rpp.pengalamanBelajar.awalDurasi)}` : ''}</td></tr>`,
        );
        expRows.push(
          `<tr><td colspan="2">${escapeHtml(rpp.pengalamanBelajar.awal).replace(/\n/g, '<br/>')}</td></tr>`,
        );
      }
      expRows.push(`<tr><td colspan="2" style="background:#f8fafc;font-weight:bold;">INTI</td></tr>`);
      expRows.push(
        `<tr><td colspan="2" style="background:#f8fafc;font-weight:bold;">Memahami (${escapeHtml(
          rpp.pengalamanBelajar.memahami.prinsip.join(', ').toLowerCase(),
        )})${rpp.pengalamanBelajar.memahamiDurasi ? ` · ${escapeHtml(rpp.pengalamanBelajar.memahamiDurasi)}` : ''}</td></tr>`,
      );
      expRows.push(
        `<tr><td colspan="2">${escapeHtml(rpp.pengalamanBelajar.memahami.aktivitas).replace(/\n/g, '<br/>')}</td></tr>`,
      );
      expRows.push(
        `<tr><td colspan="2" style="background:#f8fafc;font-weight:bold;">Mengaplikasi (${escapeHtml(
          rpp.pengalamanBelajar.mengaplikasi.prinsip.join(', ').toLowerCase(),
        )})${rpp.pengalamanBelajar.mengaplikasiDurasi ? ` · ${escapeHtml(rpp.pengalamanBelajar.mengaplikasiDurasi)}` : ''}</td></tr>`,
      );
      expRows.push(
        `<tr><td colspan="2">${escapeHtml(rpp.pengalamanBelajar.mengaplikasi.aktivitas).replace(/\n/g, '<br/>')}</td></tr>`,
      );
      expRows.push(
        `<tr><td colspan="2" style="background:#f8fafc;font-weight:bold;">Merefleksi (${escapeHtml(
          rpp.pengalamanBelajar.merefleksi.prinsip.join(', ').toLowerCase(),
        )})${rpp.pengalamanBelajar.merefleksiDurasi ? ` · ${escapeHtml(rpp.pengalamanBelajar.merefleksiDurasi)}` : ''}</td></tr>`,
      );
      expRows.push(
        `<tr><td colspan="2">${escapeHtml(rpp.pengalamanBelajar.merefleksi.aktivitas).replace(/\n/g, '<br/>')}</td></tr>`,
      );
      if (rpp.pengalamanBelajar.penutup) {
        expRows.push(
          `<tr><td colspan="2" style="background:#f8fafc;font-weight:bold;">PENUTUP${
            rpp.pengalamanBelajar.penutupPrinsip?.length
              ? ` <i>(${escapeHtml(rpp.pengalamanBelajar.penutupPrinsip.join(', ').toLowerCase())})</i>`
              : ''
          }${rpp.pengalamanBelajar.penutupDurasi ? ` · ${escapeHtml(rpp.pengalamanBelajar.penutupDurasi)}` : ''}</td></tr>`,
        );
        expRows.push(
          `<tr><td colspan="2">${escapeHtml(rpp.pengalamanBelajar.penutup).replace(/\n/g, '<br/>')}</td></tr>`,
        );
      }

      const expFirstRow = expRows.shift()!;
      const expFirstRowWithSection = expFirstRow.replace(
        '<tr>',
        `<tr><td rowspan="${expRows.length + 1}" style="background:#dbeafe;font-weight:bold;text-align:center;vertical-align:middle;width:16%;">PENGALAMAN BELAJAR</td>`,
      );

      return `
      <div class="rpp-doc">
        <div class="doc-title" style="text-align:left;color:#1d4ed8;margin-bottom:8px;">
          PERENCANAAN PEMBELAJARAN MENDALAM
        </div>
        <table style="margin-bottom:14px;">
          <tbody>
            <tr><td style="width:24%;font-weight:bold;border:none;padding:3px 6px;">SEKOLAH</td><td style="border:none;padding:3px 6px;">: ${escapeHtml(profile.schoolName)}</td></tr>
            <tr><td style="font-weight:bold;border:none;padding:3px 6px;">NAMA GURU</td><td style="border:none;padding:3px 6px;">: ${escapeHtml(profile.teacherName)}</td></tr>
            <tr><td style="font-weight:bold;border:none;padding:3px 6px;">MATA PELAJARAN</td><td style="border:none;padding:3px 6px;">: ${escapeHtml(profile.subject)}</td></tr>
            <tr><td style="font-weight:bold;border:none;padding:3px 6px;">KELAS / SEMESTER</td><td style="border:none;padding:3px 6px;">: ${escapeHtml(gradeLabel)} (${escapeHtml(profile.className)}) / ${escapeHtml(semesterLabel)}</td></tr>
            <tr><td style="font-weight:bold;border:none;padding:3px 6px;">ALOKASI WAKTU</td><td style="border:none;padding:3px 6px;">: ${rpp.meetingCount} Pertemuan (${rpp.jpTotal} JP) · Promes: ${escapeHtml(promesSummary)}</td></tr>
            <tr><td style="font-weight:bold;border:none;padding:3px 6px;">TOPIK</td><td style="border:none;padding:3px 6px;">: ${escapeHtml(topikLabel)}</td></tr>
          </tbody>
        </table>

        <table>
          <tbody>
            <tr>
              <td rowspan="3" style="background:#dbeafe;font-weight:bold;text-align:center;vertical-align:middle;width:16%;">IDENTIFIKASI</td>
              <td style="width:22%;font-weight:bold;">Peserta Didik</td>
              <td>${escapeHtml(rpp.identifikasi.pesertaDidik).replace(/\n/g, '<br/>')}</td>
            </tr>
            <tr>
              <td style="font-weight:bold;">Materi Pelajaran</td>
              <td>${escapeHtml(rpp.identifikasi.materiPelajaran).replace(/\n/g, '<br/>')}</td>
            </tr>
            <tr>
              <td colspan="2"><strong>Dimensi Profil Lulusan (DPL) :</strong> ${escapeHtml(dplLabel)}</td>
            </tr>

            <tr>
              <td rowspan="8" style="background:#dbeafe;font-weight:bold;text-align:center;vertical-align:middle;">DESAIN PEMBELAJARAN</td>
              <td style="font-weight:bold;">Capaian Pembelajaran</td>
              <td>${escapeHtml(rpp.desain.capaianPembelajaran || (cp ? `${cp.element}: ${cp.description}` : '-')).replace(/\n/g, '<br/>')}</td>
            </tr>
            <tr><td style="font-weight:bold;">Lintas Disiplin Ilmu</td><td>${escapeHtml(rpp.desain.lintasDisiplin).replace(/\n/g, '<br/>')}</td></tr>
            <tr><td style="font-weight:bold;">Tujuan Pembelajaran</td><td>${escapeHtml(rpp.desain.tujuanPembelajaran || (tp ? `${tp.code} — ${tp.description}` : '-')).replace(/\n/g, '<br/>')}</td></tr>
            <tr><td style="font-weight:bold;">Topik Pembelajaran</td><td>${escapeHtml(topikLabel)}</td></tr>
            <tr><td style="font-weight:bold;">Praktik Pedagogis</td><td>${escapeHtml(rpp.desain.praktikPedagogis).replace(/\n/g, '<br/>')}</td></tr>
            <tr><td style="font-weight:bold;">Kemitraan Pembelajaran</td><td>${escapeHtml(rpp.desain.kemitraan).replace(/\n/g, '<br/>')}</td></tr>
            <tr><td style="font-weight:bold;">Lingkungan Pembelajaran</td><td>${escapeHtml(rpp.desain.lingkunganPembelajaran).replace(/\n/g, '<br/>')}</td></tr>
            <tr><td style="font-weight:bold;">Pemanfaatan Digital</td><td>${escapeHtml(rpp.desain.pemanfaatanDigital).replace(/\n/g, '<br/>')}</td></tr>

            ${expFirstRowWithSection}
            ${expRows.join('\n')}

            <tr>
              <td rowspan="3" style="background:#dbeafe;font-weight:bold;text-align:center;vertical-align:middle;">ASESMEN PEMBELAJARAN</td>
              <td style="font-weight:bold;">Asesmen pada Awal Pembelajaran</td>
              <td>${escapeHtml(rpp.asesmen.awal).replace(/\n/g, '<br/>')}</td>
            </tr>
            <tr><td style="font-weight:bold;">Asesmen pada Proses Pembelajaran</td><td>${escapeHtml(rpp.asesmen.proses).replace(/\n/g, '<br/>')}</td></tr>
            <tr><td style="font-weight:bold;">Asesmen pada Akhir Pembelajaran</td><td>${escapeHtml(rpp.asesmen.akhir).replace(/\n/g, '<br/>')}</td></tr>
          </tbody>
        </table>

        <h2 style="margin-top:14px;">Rubrik Penilaian: ${escapeHtml(topikLabel)}</h2>
        <p style="font-size:9.5pt;margin-bottom:6px;">Tujuan Pembelajaran: ${escapeHtml(rpp.desain.tujuanPembelajaran || (tp ? `${tp.code} — ${tp.description}` : '-')).replace(/\n/g, ' ')}</p>
        <table>
          <thead>
            <tr>
              <th>Indikator</th>
              <th>Baru Memulai</th>
              <th>Berkembang</th>
              <th>Cakap</th>
              <th>Mahir</th>
            </tr>
          </thead>
          <tbody>
            ${rubrikRows
              .map(
                (row) => `
              <tr>
                <td style="font-weight:bold;">${escapeHtml(row.indikator)}</td>
                <td>${escapeHtml(row.baruMemulai)}</td>
                <td>${escapeHtml(row.berkembang)}</td>
                <td>${escapeHtml(row.cakap)}</td>
                <td>${escapeHtml(row.mahir)}</td>
              </tr>`,
              )
              .join('')}
          </tbody>
        </table>
        <p style="font-size:9pt;"><strong>Keterangan:</strong> Baru Memulai (dasar) · Berkembang (mulai berkembang) · Cakap (sesuai harapan) · Mahir (melebihi harapan)</p>

        <table class="ttd">
          <tr>
            <td>
              <p>Mengetahui,<br/>Kepala ${escapeHtml(profile.schoolName)}</p>
              <br/><br/><br/>
              <p><strong><u>${escapeHtml(profile.principalName)}</u></strong><br/>NIP. ${escapeHtml(profile.principalNip)}</p>
            </td>
            <td style="text-align:right;">
              <p>Guru Mata Pelajaran ${escapeHtml(profile.subject)}</p>
              <br/><br/><br/>
              <p><strong><u>${escapeHtml(profile.teacherName)}</u></strong><br/>NIP. ${escapeHtml(profile.teacherNip)}</p>
            </td>
          </tr>
        </table>
      </div>
      ${pageBreak}`;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Kumpulan RPP Pembelajaran Mendalam — ${escapeHtml(profile.schoolName)}</title>
<style>
  @page { size: A4 portrait; margin: 15mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 10pt; line-height: 1.45; margin: 18px; }
  .doc-title { font-size: 12pt; font-weight: bold; }
  h2 { font-size: 10.5pt; margin: 12px 0 6px 0; color: #0f172a; }
  table { width: 100%; border-collapse: collapse; margin: 6px 0 12px 0; font-size: 9pt; border: 1px solid #0f172a; }
  th, td { border: 1px solid #0f172a; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background-color: #f1f5f9; font-weight: bold; text-align: center; }
  .ttd { width: 100%; border: none; margin-top: 22px; }
  .ttd td { border: none; width: 50%; padding: 0; }
</style>
</head>
<body>
${sectionsHtml}
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeSlug = `rpp-mendalam-${profile.subject}-${labelSuffix}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${safeSlug}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportRppBundleToPdf(
  rpps: RppPembelajaranMendalam[],
  db: SchoolDatabase,
  labelSuffix = 'lengkap',
) {
  if (rpps.length === 0) {
    throw new Error('Belum ada RPP Mendalam yang tersedia untuk diunduh.');
  }
  const { profile } = db;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const usableWidth = pageWidth - margin * 2;

  rpps.forEach((rpp, idx) => {
    if (idx > 0) {
      doc.addPage();
    }
    const tp = db.tps.find((t) => t.id === rpp.tpId);
    const cp = tp ? db.cps.find((c) => c.id === tp.cpId) : undefined;
    const promes = tp ? db.promes.find((p) => p.tpId === tp.id) : undefined;
    const promesSummary = promes ? formatPromesWeeksSummary(promes.activeWeeks) : '-';
    const gradeLabel = tp?.gradeLevel || profile.gradeLevel;
    const semesterLabel = tp?.semester || profile.semester;
    const topikLabel = rpp.desain.topikPembelajaran || rpp.title;
    const dplLabel = rpp.identifikasi.dimensiProfil
      .map((d) =>
        d === 'Keimanan & Ketakwaan'
          ? 'Keimanan dan Ketakwaan terhadap Tuhan YME'
          : d,
      )
      .join(', ');
    const rubrikRows =
      rpp.rubrikPenilaian && rpp.rubrikPenilaian.length > 0
        ? rpp.rubrikPenilaian
        : buildDefaultRppRubrikRows(topikLabel);

    let y = 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(29, 78, 216);
    doc.text('PERENCANAAN PEMBELAJARAN MENDALAM', margin, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      body: [
        ['SEKOLAH', `: ${profile.schoolName}`],
        ['NAMA GURU', `: ${profile.teacherName}`],
        ['MATA PELAJARAN', `: ${profile.subject}`],
        ['KELAS / SEMESTER', `: ${gradeLabel} (${profile.className}) / ${semesterLabel}`],
        ['ALOKASI WAKTU', `: ${rpp.meetingCount} Pertemuan (${rpp.jpTotal} JP) · Promes: ${promesSummary}`],
        ['TOPIK', `: ${topikLabel}`],
      ],
      margin: { left: margin, right: margin },
      columnStyles: {
        0: { cellWidth: 42, fontStyle: 'bold' },
        1: { cellWidth: usableWidth - 42 },
      },
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 1.5,
        textColor: [15, 23, 42],
        lineColor: [15, 23, 42],
        lineWidth: 0.15,
      },
      theme: 'plain',
    });
    y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20) + 4;

    type CellObj = string | { content: string; rowSpan?: number; colSpan?: number; styles?: Record<string, unknown> };
    const sectionStyle = {
      fillColor: [219, 234, 254],
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      textColor: [15, 23, 42],
    };
    const subheadStyle = { fillColor: [248, 250, 252], fontStyle: 'bold' };

    const expRows: CellObj[][] = [];
    if (rpp.pengalamanBelajar.awal) {
      expRows.push([
        {
          content: `AWAL${
            rpp.pengalamanBelajar.awalPrinsip?.length
              ? ` (${rpp.pengalamanBelajar.awalPrinsip.join(', ').toLowerCase()})`
              : ''
          }${rpp.pengalamanBelajar.awalDurasi ? ` · ${rpp.pengalamanBelajar.awalDurasi}` : ''}`,
          colSpan: 2,
          styles: subheadStyle,
        },
      ]);
      expRows.push([{ content: rpp.pengalamanBelajar.awal, colSpan: 2 }]);
    }
    expRows.push([{ content: 'INTI', colSpan: 2, styles: subheadStyle }]);
    expRows.push([
      {
        content: `Memahami (${rpp.pengalamanBelajar.memahami.prinsip.join(', ').toLowerCase()})${
          rpp.pengalamanBelajar.memahamiDurasi ? ` · ${rpp.pengalamanBelajar.memahamiDurasi}` : ''
        }`,
        colSpan: 2,
        styles: subheadStyle,
      },
    ]);
    expRows.push([{ content: rpp.pengalamanBelajar.memahami.aktivitas, colSpan: 2 }]);
    expRows.push([
      {
        content: `Mengaplikasi (${rpp.pengalamanBelajar.mengaplikasi.prinsip.join(', ').toLowerCase()})${
          rpp.pengalamanBelajar.mengaplikasiDurasi ? ` · ${rpp.pengalamanBelajar.mengaplikasiDurasi}` : ''
        }`,
        colSpan: 2,
        styles: subheadStyle,
      },
    ]);
    expRows.push([{ content: rpp.pengalamanBelajar.mengaplikasi.aktivitas, colSpan: 2 }]);
    expRows.push([
      {
        content: `Merefleksi (${rpp.pengalamanBelajar.merefleksi.prinsip.join(', ').toLowerCase()})${
          rpp.pengalamanBelajar.merefleksiDurasi ? ` · ${rpp.pengalamanBelajar.merefleksiDurasi}` : ''
        }`,
        colSpan: 2,
        styles: subheadStyle,
      },
    ]);
    expRows.push([{ content: rpp.pengalamanBelajar.merefleksi.aktivitas, colSpan: 2 }]);
    if (rpp.pengalamanBelajar.penutup) {
      expRows.push([
        {
          content: `PENUTUP${
            rpp.pengalamanBelajar.penutupPrinsip?.length
              ? ` (${rpp.pengalamanBelajar.penutupPrinsip.join(', ').toLowerCase()})`
              : ''
          }${rpp.pengalamanBelajar.penutupDurasi ? ` · ${rpp.pengalamanBelajar.penutupDurasi}` : ''}`,
          colSpan: 2,
          styles: subheadStyle,
        },
      ]);
      expRows.push([{ content: rpp.pengalamanBelajar.penutup, colSpan: 2 }]);
    }

    const firstExp = expRows.shift()!;
    const mainBody: CellObj[][] = [
      [
        { content: 'IDENTIFIKASI', rowSpan: 3, styles: sectionStyle },
        { content: 'Peserta Didik', styles: { fontStyle: 'bold' } },
        rpp.identifikasi.pesertaDidik,
      ],
      [{ content: 'Materi Pelajaran', styles: { fontStyle: 'bold' } }, rpp.identifikasi.materiPelajaran],
      [{ content: `Dimensi Profil Lulusan (DPL) : ${dplLabel}`, colSpan: 2, styles: { fontStyle: 'bold' } }],

      [
        { content: 'DESAIN PEMBELAJARAN', rowSpan: 8, styles: sectionStyle },
        { content: 'Capaian Pembelajaran', styles: { fontStyle: 'bold' } },
        rpp.desain.capaianPembelajaran || (cp ? `${cp.element}: ${cp.description}` : '-'),
      ],
      [{ content: 'Lintas Disiplin Ilmu', styles: { fontStyle: 'bold' } }, rpp.desain.lintasDisiplin],
      [
        { content: 'Tujuan Pembelajaran', styles: { fontStyle: 'bold' } },
        rpp.desain.tujuanPembelajaran || (tp ? `${tp.code} — ${tp.description}` : '-'),
      ],
      [{ content: 'Topik Pembelajaran', styles: { fontStyle: 'bold' } }, topikLabel],
      [{ content: 'Praktik Pedagogis', styles: { fontStyle: 'bold' } }, rpp.desain.praktikPedagogis],
      [{ content: 'Kemitraan Pembelajaran', styles: { fontStyle: 'bold' } }, rpp.desain.kemitraan],
      [{ content: 'Lingkungan Pembelajaran', styles: { fontStyle: 'bold' } }, rpp.desain.lingkunganPembelajaran],
      [{ content: 'Pemanfaatan Digital', styles: { fontStyle: 'bold' } }, rpp.desain.pemanfaatanDigital],

      [{ content: 'PENGALAMAN BELAJAR', rowSpan: expRows.length + 1, styles: sectionStyle }, ...firstExp],
      ...expRows,

      [
        { content: 'ASESMEN PEMBELAJARAN', rowSpan: 3, styles: sectionStyle },
        { content: 'Asesmen pada Awal Pembelajaran', styles: { fontStyle: 'bold' } },
        rpp.asesmen.awal,
      ],
      [{ content: 'Asesmen pada Proses Pembelajaran', styles: { fontStyle: 'bold' } }, rpp.asesmen.proses],
      [{ content: 'Asesmen pada Akhir Pembelajaran', styles: { fontStyle: 'bold' } }, rpp.asesmen.akhir],
    ];

    autoTable(doc, {
      startY: y,
      body: mainBody,
      margin: { left: margin, right: margin },
      columnStyles: {
        0: { cellWidth: 28 },
        1: { cellWidth: 38 },
        2: { cellWidth: usableWidth - 66 },
      },
      styles: {
        font: 'helvetica',
        fontSize: 7.8,
        cellPadding: 2,
        textColor: [15, 23, 42],
        lineColor: [15, 23, 42],
        lineWidth: 0.2,
        valign: 'top',
      },
      theme: 'grid',
    });

    y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20) + 6;
    if (y + 35 > pageHeight - 14) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Rubrik Penilaian: ${topikLabel}`, margin, y);
    y += 4.5;

    autoTable(doc, {
      startY: y,
      head: [['Indikator', 'Baru Memulai', 'Berkembang', 'Cakap', 'Mahir']],
      body: rubrikRows.map((row) => [
        row.indikator,
        row.baruMemulai,
        row.berkembang,
        row.cakap,
        row.mahir,
      ]),
      margin: { left: margin, right: margin },
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 2,
        textColor: [15, 23, 42],
        lineColor: [15, 23, 42],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
      },
      theme: 'grid',
    });

    const finalY =
      (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20;
    let sigY = finalY + 8;
    if (sigY + 28 > pageHeight - 12) {
      doc.addPage();
      sigY = 18;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Kepala ${profile.schoolName}`, margin, sigY);
    doc.text(`Guru Mata Pelajaran ${profile.subject}`, pageWidth - margin, sigY, { align: 'right' });
    sigY += 14;
    doc.setFont('helvetica', 'bold');
    doc.text(profile.principalName, margin, sigY);
    doc.text(profile.teacherName, pageWidth - margin, sigY, { align: 'right' });
  });

  const safeSlug = `rpp-mendalam-${profile.subject}-${labelSuffix}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${safeSlug}.pdf`);
}

