import React, { useEffect, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';
import { exportDocumentPDF } from '../utils/exportUtils';

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function AuditLogs() {
  const [tab, setTab] = useState('transactions');
  const [logs, setLogs] = useState([]);
  const [logsMeta, setLogsMeta] = useState(null);
  const [logsPage, setLogsPage] = useState(1);
  const [transactions, setTransactions] = useState([]);
  const [txMeta, setTxMeta] = useState(null);
  const [txPage, setTxPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAll = async (lp = logsPage, tp = txPage) => {
    setLoading(true);
    try {
      const [lRes, tRes] = await Promise.all([
        api.get('/audit-logs', { params: { search: search.trim() || undefined, page: lp } }),
        api.get('/billing/transactions', { params: { page: tp } }),
      ]);
      const lpParsed = extractPagination(lRes.data);
      const tpParsed = extractPagination(tRes.data);
      setLogs(lpParsed.items);
      setLogsMeta(lpParsed.meta);
      setTransactions(tpParsed.items);
      setTxMeta(tpParsed.meta);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(1, 1); }, []);

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-shield-check me-2 text-primary" />Transactions Ledger &amp; Audit Logs</h4>
          <p className="text-muted small mb-0">Clinic payment transaction ledger and system activity audit trail</p>
        </div>
        {tab === 'transactions' ? (
          <ExportButtons
            filename="payment-transactions"
            title="Clinic Payment Transactions Ledger"
            columns={[
              { header: 'Reference', accessor: (t) => t.reference_number || `PAY-${t.id}` },
              { header: 'Invoice #', accessor: (t) => t.invoice?.invoice_number || '—' },
              { header: 'Patient', accessor: (t) => t.invoice?.patient ? `${t.invoice.patient.first_name} ${t.invoice.patient.last_name}` : '—' },
              { header: 'Method', key: 'payment_method' },
              { header: 'Amount (₦)', accessor: (t) => fmtNaira(t.amount) },
              { header: 'Date', accessor: (t) => t.created_at ? new Date(t.created_at).toLocaleString() : '—' },
            ]}
            rows={transactions}
          />
        ) : (
          <ExportButtons
            filename="audit-logs"
            title="System Audit Logs"
            columns={[
              { header: 'Date', accessor: (l) => l.created_at ? new Date(l.created_at).toLocaleString() : '—' },
              { header: 'User', accessor: (l) => l.user?.name || 'System' },
              { header: 'Action', key: 'action' },
              { header: 'Entity', accessor: (l) => `${l.model_type || '—'} ${l.model_id ? `#${l.model_id}` : ''}`.trim() },
              { header: 'Description', key: 'description' },
            ]}
            rows={logs}
          />
        )}
      </div>

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'transactions' ? 'active' : ''}`} onClick={() => setTab('transactions')}>
            Payment Transactions ({transactions.length})
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>
            Audit Logs ({logs.length})
          </button>
        </li>
      </ul>

      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
      ) : tab === 'transactions' ? (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Reference</th><th>Invoice #</th><th>Patient</th><th>Method</th><th>Amount</th><th>Date</th><th className="text-end">Receipt</th></tr>
              </thead>
              <tbody>
                {transactions.length === 0 && <tr><td colSpan={7} className="text-center text-muted py-4">No payment transactions recorded yet.</td></tr>}
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="small fw-semibold">{t.reference_number || `PAY-${t.id}`}</td>
                    <td className="small">{t.invoice?.invoice_number || '—'}</td>
                    <td>{t.invoice?.patient ? `${t.invoice.patient.first_name} ${t.invoice.patient.last_name}` : '—'}</td>
                    <td><span className="badge bg-secondary text-uppercase">{t.payment_method}</span></td>
                    <td className="fw-semibold text-success">{fmtNaira(t.amount)}</td>
                    <td className="small">{t.created_at ? new Date(t.created_at).toLocaleString() : '—'}</td>
                    <td className="text-end">
                      <button
                        className="btn btn-sm btn-outline-danger"
                        title="Download Payment Receipt PDF"
                        onClick={() => exportDocumentPDF(`payment-receipt-${t.reference_number || t.id}`, 'OFFICIAL PAYMENT RECEIPT', {
                          meta: [
                            { label: 'Receipt Ref', value: t.reference_number || `PAY-${t.id}` },
                            { label: 'Date', value: t.created_at ? new Date(t.created_at).toLocaleString() : '—' },
                            { label: 'Invoice #', value: t.invoice?.invoice_number || '—' },
                            { label: 'Patient', value: t.invoice?.patient ? `${t.invoice.patient.first_name} ${t.invoice.patient.last_name}` : '—' },
                            { label: 'Payment Method', value: String(t.payment_method || '').toUpperCase() },
                            { label: 'Invoice Status', value: String(t.invoice?.payment_status || 'paid').toUpperCase() },
                          ],
                          totals: [
                            { label: 'Amount Paid', value: fmtNaira(t.amount) },
                          ],
                        })}
                      >
                        <i className="bi bi-file-earmark-pdf me-1" />Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={txMeta} onPageChange={(p) => { setTxPage(p); loadAll(logsPage, p); }} />
        </div>
      ) : (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-2 d-flex flex-wrap gap-2 justify-content-between align-items-center">
            <div className="input-group input-group-sm" style={{ maxWidth: 320 }}>
              <input className="form-control" placeholder="Search action or description..." value={search} onChange={(e) => setSearch(e.target.value)} />
              <button className="btn btn-outline-primary" onClick={() => { setLogsPage(1); loadAll(1, txPage); }}><i className="bi bi-search" /></button>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Date</th><th>User</th><th>Action</th><th>Entity</th><th>Description</th></tr>
              </thead>
              <tbody>
                {logs.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-4">No audit log entries yet.</td></tr>}
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="small">{l.created_at ? new Date(l.created_at).toLocaleString() : '—'}</td>
                    <td className="small fw-semibold">{l.user?.name || 'System'}</td>
                    <td><span className="badge bg-info-subtle text-info">{l.action}</span></td>
                    <td className="small text-muted">{l.model_type || '—'} {l.model_id ? `#${l.model_id}` : ''}</td>
                    <td className="small">{l.description || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={logsMeta} onPageChange={(p) => { setLogsPage(p); loadAll(p, txPage); }} />
        </div>
      )}
    </div>
  );
}
