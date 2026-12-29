import React, { useEffect, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const moveBadge = { in: 'success', out: 'danger', adjustment: 'info text-dark' };

export default function StockManagement() {
  const [summary, setSummary] = useState(null);
  const [drugs, setDrugs] = useState([]);
  const [movements, setMovements] = useState([]);
  const [tab, setTab] = useState('inventory');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [moveType, setMoveType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalDrug, setModalDrug] = useState(null);
  const [stockForm, setStockForm] = useState({ type: 'in', quantity: '', reference: '', reason: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const drugParams = {};
      if (search) drugParams.search = search;
      if (stockFilter === 'low') drugParams.low_stock = true;
      if (stockFilter === 'out') drugParams.out_of_stock = true;

      const [sumRes, drugRes, movRes] = await Promise.all([
        api.get('/pharmacy/stock-summary'),
        api.get('/pharmacy/drugs', { params: drugParams }),
        api.get('/pharmacy/movements', { params: { type: moveType || undefined } }),
      ]);
      setSummary(sumRes.data || {});
      setDrugs(Array.isArray(drugRes.data) ? drugRes.data : drugRes.data?.data || []);
      setMovements(Array.isArray(movRes.data) ? movRes.data : movRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load stock management data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, [search, stockFilter, moveType]);

  const openMovement = (drug, defaultType = 'in') => {
    setModalDrug(drug);
    setStockForm({ type: defaultType, quantity: '', reference: '', reason: '' });
  };

  const submitMovement = async (e) => {
    e.preventDefault();
    if (!modalDrug) return;
    setSubmitting(true);
    try {
      await api.post(`/pharmacy/drugs/${modalDrug.id}/stock`, stockForm);
      setModalDrug(null);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to record stock movement.');
    } finally {
      setSubmitting(false);
    }
  };

  const lowStockItems = drugs.filter((d) => Number(d.current_stock) <= Number(d.minimum_stock ?? 0));

  const cards = [
    { label: 'Total SKUs', value: summary?.total_items || 0, icon: 'bi-boxes', color: 'primary' },
    { label: 'Units in Stock', value: summary?.total_units || 0, icon: 'bi-box-seam', color: 'info' },
    { label: 'Low Stock', value: summary?.low_stock_count || 0, icon: 'bi-exclamation-triangle', color: 'warning' },
    { label: 'Out of Stock', value: summary?.out_of_stock_count || 0, icon: 'bi-x-octagon', color: 'danger' },
    { label: 'Cost Value', value: fmtNaira(summary?.stock_cost_value), icon: 'bi-cash-stack', color: 'secondary', raw: true },
    { label: 'Retail Value', value: fmtNaira(summary?.stock_retail_value), icon: 'bi-currency-exchange', color: 'success', raw: true },
  ];

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h4 fw-bold mb-0"><i className="bi bi-boxes me-2 text-primary" />Stock Management</h1>
          <p className="text-muted small mb-0">Track inventory valuation in Naira (₦), restock levels, and audit every stock movement</p>
        </div>
        {tab === 'movements' ? (
          <ExportButtons
            filename="stock-movements"
            title="Stock Movement Audit Log"
            columns={[
              { header: 'Date', accessor: (m) => m.created_at ? new Date(m.created_at).toLocaleString() : '—' },
              { header: 'Drug', accessor: (m) => m.drug?.name || '—' },
              { header: 'Type', key: 'type' },
              { header: 'Quantity', key: 'quantity' },
              { header: 'Balance After', key: 'balance_after' },
              { header: 'Reference', key: 'reference' },
              { header: 'Reason', key: 'reason' },
            ]}
            rows={movements}
          />
        ) : (
          <ExportButtons
            filename="stock-inventory"
            title="Pharmacy Stock Inventory Valuation"
            columns={[
              { header: 'Code', key: 'code' },
              { header: 'Drug', key: 'name' },
              { header: 'Current Stock', key: 'current_stock' },
              { header: 'Min Stock', key: 'minimum_stock' },
              { header: 'Cost Price (₦)', accessor: (d) => fmtNaira(d.cost_price) },
              { header: 'Selling Price (₦)', accessor: (d) => fmtNaira(d.selling_price) },
              { header: 'Retail Value (₦)', accessor: (d) => fmtNaira(Number(d.current_stock || 0) * Number(d.selling_price || 0)) },
            ]}
            rows={drugs}
            summary={[
              { label: 'SKUs', value: String(summary?.total_items || 0) },
              { label: 'Units', value: String(summary?.total_units || 0) },
              { label: 'Retail Value', value: fmtNaira(summary?.stock_retail_value) },
            ]}
          />
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-3 mb-4">
        {cards.map((c, i) => (
          <div className="col-6 col-md-4 col-xl-2" key={i}>
            <div className={`card border-0 shadow-sm bg-${c.color} bg-opacity-10 h-100`}>
              <div className="card-body text-center py-3">
                <i className={`bi ${c.icon} text-${c.color}`} style={{ fontSize: '1.6rem' }} />
                <div className={`fs-5 fw-bold mt-1 text-${c.color}`}>{c.raw ? c.value : Number(c.value).toLocaleString()}</div>
                <small className="text-muted">{c.label}</small>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'inventory' ? 'active fw-semibold' : ''}`} onClick={() => setTab('inventory')}>
            <i className="bi bi-box-seam me-1" />Inventory Levels
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'alerts' ? 'active fw-semibold' : ''}`} onClick={() => setTab('alerts')}>
            <i className="bi bi-exclamation-triangle me-1" />Reorder Alerts
            {(summary?.low_stock_count || 0) + (summary?.out_of_stock_count || 0) > 0 && (
              <span className="badge bg-danger ms-1">{(summary?.low_stock_count || 0) + (summary?.out_of_stock_count || 0)}</span>
            )}
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'ledger' ? 'active fw-semibold' : ''}`} onClick={() => setTab('ledger')}>
            <i className="bi bi-journal-text me-1" />Movement Ledger
          </button>
        </li>
      </ul>

      {tab === 'inventory' && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 d-flex flex-wrap gap-2 justify-content-between align-items-center">
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ maxWidth: 280 }}
              placeholder="Search item by name, generic, or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="btn-group btn-group-sm">
              <button className={`btn ${stockFilter === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setStockFilter('all')}>All</button>
              <button className={`btn ${stockFilter === 'low' ? 'btn-warning' : 'btn-outline-secondary'}`} onClick={() => setStockFilter('low')}>Low Stock</button>
              <button className={`btn ${stockFilter === 'out' ? 'btn-danger' : 'btn-outline-secondary'}`} onClick={() => setStockFilter('out')}>Out of Stock</button>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Code</th><th>Item</th><th>In Stock</th><th>Reorder Level</th><th>Cost (₦)</th><th>Retail (₦)</th><th>Stock Value</th><th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={8} className="text-center py-4"><div className="spinner-border spinner-border-sm" /></td></tr>}
                {!loading && drugs.length === 0 && <tr><td colSpan={8} className="text-center text-muted py-4">No stock items match your filter.</td></tr>}
                {!loading && drugs.map((d) => {
                  const isOut = Number(d.current_stock) <= 0;
                  const isLow = !isOut && Number(d.current_stock) <= Number(d.minimum_stock ?? 0);
                  return (
                    <tr key={d.id} className={isOut ? 'table-danger' : isLow ? 'table-warning' : ''}>
                      <td className="small text-muted">{d.code || '—'}</td>
                      <td>
                        <div className="fw-semibold">{d.name}</div>
                        <small className="text-muted">{d.generic_name || d.form || ''}</small>
                      </td>
                      <td className="fw-bold">{d.current_stock} <span className="fw-normal text-muted small">{d.unit || ''}</span></td>
                      <td>{d.minimum_stock ?? 0}</td>
                      <td>{fmtNaira(d.cost_price)}</td>
                      <td>{fmtNaira(d.selling_price)}</td>
                      <td className="fw-semibold">{fmtNaira(Number(d.current_stock) * Number(d.selling_price || 0))}</td>
                      <td className="text-end text-nowrap">
                        <div className="btn-group btn-group-sm">
                          <button className="btn btn-outline-success" onClick={() => openMovement(d, 'in')} title="Stock In">+ In</button>
                          <button className="btn btn-outline-danger" onClick={() => openMovement(d, 'out')} title="Stock Out">- Out</button>
                          <button className="btn btn-outline-secondary" onClick={() => openMovement(d, 'adjustment')} title="Adjust">Adjust</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Item</th><th>Status</th><th>Current Stock</th><th>Minimum Stock</th><th>Shortfall</th><th className="text-end">Action</th></tr>
              </thead>
              <tbody>
                {lowStockItems.length === 0 && <tr><td colSpan={6} className="text-center text-muted py-4">All items are well stocked.</td></tr>}
                {lowStockItems.map((d) => (
                  <tr key={d.id}>
                    <td className="fw-semibold">{d.name}<div className="small text-muted">{d.code}</div></td>
                    <td>{d.current_stock <= 0 ? <span className="badge bg-danger">Out of Stock</span> : <span className="badge bg-warning text-dark">Low Stock</span>}</td>
                    <td className="fw-bold text-danger">{d.current_stock}</td>
                    <td>{d.minimum_stock ?? 0}</td>
                    <td>{Math.max(0, (d.minimum_stock ?? 0) - d.current_stock)}</td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-success" onClick={() => openMovement(d, 'in')}>
                        <i className="bi bi-plus-circle me-1" />Restock Now
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-2 d-flex justify-content-between align-items-center">
            <span className="fw-semibold small">Recent Stock Movements</span>
            <select className="form-select form-select-sm w-auto" value={moveType} onChange={(e) => setMoveType(e.target.value)}>
              <option value="">All Types</option>
              <option value="in">Stock In</option>
              <option value="out">Stock Out</option>
              <option value="adjustment">Adjustment</option>
            </select>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Date</th><th>Item</th><th>Type</th><th>Qty</th><th>Balance After</th><th>Reference</th><th>Reason</th><th>By</th></tr>
              </thead>
              <tbody>
                {movements.length === 0 && <tr><td colSpan={8} className="text-center text-muted py-4">No stock movements recorded yet.</td></tr>}
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="small text-nowrap">{m.created_at ? new Date(m.created_at).toLocaleString() : '—'}</td>
                    <td className="fw-medium">{m.drug?.name || `#${m.drug_id}`}</td>
                    <td><span className={`badge bg-${moveBadge[m.type] || 'secondary'} text-uppercase`}>{m.type}</span></td>
                    <td className="fw-semibold">{m.type === 'out' ? `-${m.quantity}` : m.type === 'in' ? `+${m.quantity}` : m.quantity}</td>
                    <td>{m.balance_after}</td>
                    <td className="small">{m.reference || '—'}</td>
                    <td className="small text-muted">{m.reason || '—'}</td>
                    <td className="small">{m.user?.name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalDrug && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={submitMovement}>
                <div className="modal-header">
                  <h5 className="modal-title">Record Stock Movement &mdash; {modalDrug.name}</h5>
                  <button type="button" className="btn-close" onClick={() => setModalDrug(null)} />
                </div>
                <div className="modal-body">
                  <div className="alert alert-light border py-2 small mb-3">
                    Current balance: <strong>{modalDrug.current_stock} {modalDrug.unit || ''}</strong> &middot; Reorder level: <strong>{modalDrug.minimum_stock ?? 0}</strong>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Movement Type</label>
                    <select className="form-select" value={stockForm.type} onChange={(e) => setStockForm({ ...stockForm, type: e.target.value })}>
                      <option value="in">Stock In (Purchase / Restock)</option>
                      <option value="out">Stock Out (Dispense / Damage / Expiry)</option>
                      <option value="adjustment">Audit Adjustment (Set Exact Balance)</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">{stockForm.type === 'adjustment' ? 'New Exact Stock Balance' : 'Quantity'} *</label>
                    <input
                      type="number"
                      min={stockForm.type === 'adjustment' ? 0 : 1}
                      className="form-control"
                      value={stockForm.quantity}
                      onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Reference (PO / Batch / Receipt #)</label>
                    <input type="text" className="form-control" value={stockForm.reference} onChange={(e) => setStockForm({ ...stockForm, reference: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Reason / Notes</label>
                    <input type="text" className="form-control" value={stockForm.reason} onChange={(e) => setStockForm({ ...stockForm, reason: e.target.value })} />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setModalDrug(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? 'Saving...' : 'Save Movement'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
