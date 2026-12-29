import React from 'react';

/**
 * Extracts { items, meta } from either a Laravel paginator object or a plain array.
 */
export function extractPagination(payload) {
  if (Array.isArray(payload)) {
    return {
      items: payload,
      meta: { current_page: 1, last_page: 1, total: payload.length, from: payload.length ? 1 : 0, to: payload.length, per_page: payload.length || 20 },
    };
  }
  const items = Array.isArray(payload?.data) ? payload.data : [];
  return {
    items,
    meta: {
      current_page: Number(payload?.current_page || 1),
      last_page: Number(payload?.last_page || 1),
      total: Number(payload?.total ?? items.length),
      from: Number(payload?.from ?? (items.length ? 1 : 0)),
      to: Number(payload?.to ?? items.length),
      per_page: Number(payload?.per_page || 20),
    },
  };
}

/**
 * Responsive Bootstrap 5 pagination bar.
 */
export default function Pagination({ meta, onPageChange }) {
  if (!meta || meta.last_page <= 1) return null;

  const { current_page: page, last_page: lastPage, total, from, to } = meta;

  const getPages = () => {
    const pages = [];
    const delta = 1;
    const left = Math.max(2, page - delta);
    const right = Math.min(lastPage - 1, page + delta);

    pages.push(1);
    if (left > 2) pages.push('...');
    for (let i = left; i <= right; i++) pages.push(i);
    if (right < lastPage - 1) pages.push('...');
    if (lastPage > 1) pages.push(lastPage);
    return pages;
  };

  return (
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 px-3 py-2 border-top bg-white">
      <div className="small text-muted">
        Showing <strong>{from || 0}</strong>–<strong>{to || 0}</strong> of <strong>{total || 0}</strong>
      </div>
      <nav aria-label="Pagination">
        <ul className="pagination pagination-sm mb-0">
          <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}>
            <button type="button" className="page-link" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              &laquo; Prev
            </button>
          </li>
          {getPages().map((p, idx) =>
            p === '...' ? (
              <li key={`el-${idx}`} className="page-item disabled">
                <span className="page-link">…</span>
              </li>
            ) : (
              <li key={p} className={`page-item ${p === page ? 'active' : ''}`}>
                <button type="button" className="page-link" onClick={() => onPageChange(p)}>
                  {p}
                </button>
              </li>
            )
          )}
          <li className={`page-item ${page >= lastPage ? 'disabled' : ''}`}>
            <button type="button" className="page-link" disabled={page >= lastPage} onClick={() => onPageChange(page + 1)}>
              Next &raquo;
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
