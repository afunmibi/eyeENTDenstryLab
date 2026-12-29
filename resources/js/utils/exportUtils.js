import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const dateStamp = () => new Date().toISOString().slice(0, 10);

const sanitizeForPdf = (val) => {
  if (val === null || val === undefined) return '—';
  // jsPDF standard Helvetica font lacks the ₦ glyph, so normalize ₦ -> NGN for crisp PDF text
  return String(val).replace(/₦/g, 'NGN ');
};

const extractCell = (row, col) => {
  if (typeof col.accessor === 'function') return col.accessor(row);
  if (typeof col.key === 'string') {
    return col.key.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), row);
  }
  return '';
};

/**
 * Download an RFC-4180 UTF-8 BOM CSV file (Excel-safe for ₦ and Unicode).
 * @param {string} filenameBase e.g. 'patients' -> 'patients-2026-12-22.csv'
 * @param {Array<{header: string, key?: string, accessor?: (row: any) => any}>} columns
 * @param {Array<any>} rows
 */
export function exportToCSV(filenameBase, columns, rows) {
  const escapeCsv = (value) => {
    const str = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = columns.map((c) => escapeCsv(c.header)).join(',');
  const dataLines = (rows || []).map((row) =>
    columns.map((c) => escapeCsv(extractCell(row, c))).join(',')
  );

  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenameBase}-${dateStamp()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Download a formatted A4 PDF report using jsPDF + autoTable.
 * @param {string} filenameBase
 * @param {string} title
 * @param {Array<{header: string, key?: string, accessor?: (row: any) => any}>} columns
 * @param {Array<any>} rows
 * @param {{ subtitle?: string, orientation?: 'portrait'|'landscape', summary?: Array<{label: string, value: string}> }} [options]
 */
export function exportToPDF(filenameBase, title, columns, rows, options = {}) {
  const orientation = options.orientation || (columns.length > 6 ? 'landscape' : 'portrait');
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizeForPdf(title), 14, 16);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const sub = options.subtitle
    ? `${sanitizeForPdf(options.subtitle)}  |  Generated: ${new Date().toLocaleString()}`
    : `Generated: ${new Date().toLocaleString()}  |  Records: ${(rows || []).length}`;
  doc.text(sub, 14, 22);

  let startY = 27;

  if (Array.isArray(options.summary) && options.summary.length > 0) {
    const summaryText = options.summary
      .map((s) => `${sanitizeForPdf(s.label)}: ${sanitizeForPdf(s.value)}`)
      .join('   |   ');
    doc.setFontSize(9);
    doc.setTextColor(37, 99, 235);
    doc.text(summaryText, 14, startY);
    startY += 6;
  }

  autoTable(doc, {
    startY,
    head: [columns.map((c) => sanitizeForPdf(c.header))],
    body: (rows || []).map((row) =>
      columns.map((c) => sanitizeForPdf(extractCell(row, c)))
    ),
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: 255,
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(`${filenameBase}-${dateStamp()}.pdf`);
}

/**
 * Download a structured single-document PDF (Receipt, Lab/Radiology Result, Prescription, Patient Profile).
 */
export function exportDocumentPDF(filenameBase, title, { subtitle = '', meta = [], columns = [], rows = [], sections = [], totals = [], footer = '' } = {}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Top header bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text(sanitizeForPdf(title), 14, 12);
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(sanitizeForPdf(subtitle || `HMS Clinical & Billing Document  |  Generated: ${new Date().toLocaleString()}`), 14, 19);

  let y = 32;

  // Metadata key-value table (2 pairs per row)
  if (meta.length > 0) {
    const metaRows = [];
    for (let i = 0; i < meta.length; i += 2) {
      const a = meta[i];
      const b = meta[i + 1];
      metaRows.push([
        sanitizeForPdf(a.label),
        sanitizeForPdf(a.value),
        b ? sanitizeForPdf(b.label) : '',
        b ? sanitizeForPdf(b.value) : '',
      ]);
    }
    autoTable(doc, {
      startY: y,
      body: metaRows,
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 2.2 },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 34 },
        1: { cellWidth: 57 },
        2: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 34 },
        3: { cellWidth: 57 },
      },
      margin: { left: 14, right: 14 },
    });
    y = doc.lastAutoTable.finalY + 6;
  }

  // Optional itemized table
  if (columns.length > 0 && rows.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [columns.map((c) => sanitizeForPdf(c.header))],
      body: rows.map((r) => columns.map((c) => sanitizeForPdf(extractCell(r, c)))),
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 },
    });
    y = doc.lastAutoTable.finalY + 6;
  }

  // Optional narrative/result sections
  if (sections.length > 0) {
    for (const sec of sections) {
      if (y > 265) { doc.addPage(); y = 20; }
      doc.setFontSize(10);
      doc.setTextColor(30, 64, 175);
      doc.text(sanitizeForPdf(sec.heading), 14, y);
      y += 5;
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      const lines = doc.splitTextToSize(sanitizeForPdf(sec.body || '—'), 182);
      doc.text(lines, 14, y);
      y += lines.length * 4.5 + 4;
    }
  }

  // Optional totals block
  if (totals.length > 0) {
    autoTable(doc, {
      startY: y,
      body: totals.map((t) => [sanitizeForPdf(t.label), sanitizeForPdf(t.value)]),
      theme: 'plain',
      styles: { fontSize: 9.5, cellPadding: 2 },
      columnStyles: {
        0: { halign: 'right', fontStyle: 'bold', cellWidth: 140 },
        1: { halign: 'right', fontStyle: 'bold', cellWidth: 42 },
      },
      margin: { left: 14, right: 14 },
    });
    y = doc.lastAutoTable.finalY + 8;
  }

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(sanitizeForPdf(footer || 'Official HMS Document — Electronically generated, valid without signature.'), 14, Math.min(285, Math.max(y + 4, 278)));

  doc.save(`${filenameBase}-${dateStamp()}.pdf`);
}

