import React from 'react';
import { exportToCSV, exportToPDF } from '../utils/exportUtils';

/**
 * Reusable PDF + CSV download button group.
 */
export default function ExportButtons({
  filename,
  title,
  subtitle,
  columns,
  rows,
  summary,
  orientation,
  size = 'sm',
}) {
  const disabled = !Array.isArray(rows) || rows.length === 0;

  return (
    <div className={`btn-group btn-group-${size}`} role="group" aria-label={`Export ${title}`}>
      <button
        type="button"
        className="btn btn-outline-danger"
        disabled={disabled}
        title={disabled ? 'No records to export' : `Download ${title} as PDF`}
        onClick={() => exportToPDF(filename, title, columns, rows, { subtitle, summary, orientation })}
      >
        <i className="bi bi-file-earmark-pdf me-1" />PDF
      </button>
      <button
        type="button"
        className="btn btn-outline-success"
        disabled={disabled}
        title={disabled ? 'No records to export' : `Download ${title} as CSV`}
        onClick={() => exportToCSV(filename, columns, rows)}
      >
        <i className="bi bi-filetype-csv me-1" />CSV
      </button>
    </div>
  );
}
