import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';
import { exportDocumentPDF, exportToPDF } from '../utils/exportUtils';

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PharmacyPOS() {
  const [tab, setTab] = useState('pos');
  const [drugs, setDrugs] = useState([]);
  const [patients, setPatients] = useState([]);
  const [sales, setSales] = useState([]);
  const [salesMeta, setSalesMeta] = useState(null);
  const [summary, setSummary] = useState({ today_sales_count: 0, today_revenue: 0, total_sales_count: 0, total_revenue: 0 });
  const [search, setSearch] = useState('');
  const [salesSearch, setSalesSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receiptSale, setReceiptSale] = useState(null);

  const [cart, setCart] = useState([]);
  const [checkout, setCheckout] = useState({
    patient_id: '',
    customer_name: '',
    customer_phone: '',
    discount: 0,
    tax: 0,
    payment_method: 'cash',
    amount_paid: '',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [drugsRes, patientsRes, sumRes, salesRes] = await Promise.all([
        api.get('/pharmacy/drugs', { params: { per_page: 200 } }),
        api.get('/patients', { params: { per_page: 100 } }),
        api.get('/pharmacy/sales/summary'),
        api.get('/pharmacy/sales', { params: { search: salesSearch || undefined } }),
      ]);
      setDrugs(Array.isArray(drugsRes.data) ? drugsRes.data : drugsRes.data?.data || []);
      setPatients(Array.isArray(patientsRes.data) ? patientsRes.data : patientsRes.data?.data || []);
      if (sumRes.data) setSummary(sumRes.data);
      const parsedSales = extractPagination(salesRes.data);
      setSales(parsedSales.items);
      setSalesMeta(parsedSales.meta);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load POS data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const reloadSales = async (q = salesSearch, p = 1) => {
    try {
      const [sumRes, salesRes] = await Promise.all([
        api.get('/pharmacy/sales/summary'),
        api.get('/pharmacy/sales', { params: { search: q.trim() || undefined, page: p } }),
      ]);
      if (sumRes.data) setSummary(sumRes.data);
      const parsedSales = extractPagination(salesRes.data);
      setSales(parsedSales.items);
      setSalesMeta(parsedSales.meta);
    } catch {}
  };

  const filteredDrugs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return drugs;
    return drugs.filter((d) =>
      [d.name, d.generic_name, d.brand_name, d.code].some((f) => String(f || '').toLowerCase().includes(q))
    );
  }, [drugs, search]);

  const addToCart = (drug) => {
    if (Number(drug.current_stock) <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.drug_id === drug.id);
      if (existing) {
        if (existing.quantity >= Number(drug.current_stock)) return prev;
        return prev.map((i) => i.drug_id === drug.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [
        ...prev,
        {
          drug_id: drug.id,
          name: drug.name,
          code: drug.code,
          unit_price: Number(drug.selling_price || 0),
          max_stock: Number(drug.current_stock || 0),
          quantity: 1,
        },
      ];
    });
  };

  const updateQty = (drugId, qty) => {
    const n = Number(qty);
    if (n <= 0) {
      setCart((prev) => prev.filter((i) => i.drug_id !== drugId));
      return;
    }
    setCart((prev) => prev.map((i) => i.drug_id === drugId ? { ...i, quantity: Math.min(n, i.max_stock) } : i));
  };

  const subtotal = useMemo(() => cart.reduce((s, i) => s + i.unit_price * i.quantity, 0), [cart]);
  const total = useMemo(() => Math.max(0, subtotal - Number(checkout.discount || 0) + Number(checkout.tax || 0)), [subtotal, checkout.discount, checkout.tax]);
  const amountPaidNum = checkout.amount_paid === '' ? total : Number(checkout.amount_paid || 0);
  const change = Math.max(0, amountPaidNum - total);

  const completeSale = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post('/pharmacy/sales', {
        patient_id: checkout.patient_id ? Number(checkout.patient_id) : null,
        customer_name: checkout.customer_name.trim() || null,
        customer_phone: checkout.customer_phone.trim() || null,
        discount: Number(checkout.discount || 0),
        tax: Number(checkout.tax || 0),
        payment_method: checkout.payment_method,
        amount_paid: checkout.amount_paid === '' ? total : Number(checkout.amount_paid),
        notes: checkout.notes.trim() || null,
        items: cart.map((i) => ({ drug_id: i.drug_id, quantity: i.quantity, unit_price: i.unit_price })),
      });
      setReceiptSale(res.data);
      setCart([]);
      setCheckout({
        patient_id: '',
        customer_name: '',
        customer_phone: '',
        discount: 0,
        tax: 0,
        payment_method: 'cash',
        amount_paid: '',
        notes: '',
      });
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to complete sale.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-cart-check me-2 text-primary" />Pharmacy Point of Sale (POS)</h4>
          <p className="text-muted small mb-0">Fast walk-in &amp; patient checkout with automatic stock deduction and receipts</p>
        </div>
        <div className="btn-group btn-group-sm">
          <button className={`btn ${tab === 'pos' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setTab('pos')}>
            <i className="bi bi-cash-register me-1" />POS Terminal
          </button>
          <button className={`btn ${tab === 'history' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => { setTab('history'); reloadSales(); }}>
            <i className="bi bi-receipt me-1" />Sales History ({summary.total_sales_count})
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-3">
              <div className="small text-muted">Today&apos;s Revenue</div>
              <div className="h5 fw-bold text-success mb-0">{fmtNaira(summary.today_revenue)}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-3">
              <div className="small text-muted">Today&apos;s Sales</div>
              <div className="h5 fw-bold text-primary mb-0">{summary.today_sales_count}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-3">
              <div className="small text-muted">All-Time POS Revenue</div>
              <div className="h5 fw-bold mb-0">{fmtNaira(summary.total_revenue)}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-3">
              <div className="small text-muted">Total Transactions</div>
              <div className="h5 fw-bold mb-0">{summary.total_sales_count}</div>
            </div>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {tab === 'pos' ? (
        <div className="row g-3">
          {/* Drug Catalog */}
          <div className="col-12 col-lg-7">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white py-2">
                <div className="input-group input-group-sm">
                  <span className="input-group-text bg-light"><i className="bi bi-search" /></span>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search medicine by name, generic name, or code..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="card-body p-2" style={{ maxHeight: 540, overflowY: 'auto' }}>
                {loading ? (
                  <div className="text-center py-5"><div className="spinner-border spinner-border-sm text-primary" /></div>
                ) : filteredDrugs.length === 0 ? (
                  <div className="text-center text-muted py-5">No drugs found in inventory.</div>
                ) : (
                  <div className="row g-2">
                    {filteredDrugs.map((d) => {
                      const out = Number(d.current_stock) <= 0;
                      const low = !out && Number(d.current_stock) <= Number(d.minimum_stock || 10);
                      return (
                        <div className="col-12 col-sm-6" key={d.id}>
                          <button
                            type="button"
                            disabled={out}
                            onClick={() => addToCart(d)}
                            className={`btn text-start w-100 border p-2 h-100 ${out ? 'btn-light opacity-50' : 'btn-outline-light text-dark'}`}
                          >
                            <div className="d-flex justify-content-between align-items-start gap-2">
                              <div className="fw-semibold small text-truncate">{d.name}</div>
                              <span className={`badge ${out ? 'bg-danger' : low ? 'bg-warning text-dark' : 'bg-success-subtle text-success'}`}>
                                {d.current_stock} in stock
                              </span>
                            </div>
                            <div className="d-flex justify-content-between align-items-center mt-1">
                              <span className="small text-muted text-truncate">{d.generic_name || d.code || d.form || '—'}</span>
                              <span className="fw-bold text-primary small">{fmtNaira(d.selling_price)}</span>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cart & Checkout */}
          <div className="col-12 col-lg-5">
            <form className="card border-0 shadow-sm h-100" onSubmit={completeSale}>
              <div className="card-header bg-white py-2 d-flex justify-content-between align-items-center">
                <span className="fw-bold small"><i className="bi bi-basket me-1" />Cart ({cart.length})</span>
                {cart.length > 0 && (
                  <button type="button" className="btn btn-link btn-sm text-danger p-0" onClick={() => setCart([])}>
                    Clear
                  </button>
                )}
              </div>
              <div className="card-body d-flex flex-column gap-3">
                {cart.length === 0 ? (
                  <div className="text-center text-muted py-4 small">
                    Tap any medicine on the left to add it to the cart.
                  </div>
                ) : (
                  <div className="table-responsive" style={{ maxHeight: 220 }}>
                    <table className="table table-sm align-middle mb-0">
                      <thead className="table-light">
                        <tr><th>Item</th><th style={{ width: 90 }}>Qty</th><th className="text-end">Subtotal</th><th /></tr>
                      </thead>
                      <tbody>
                        {cart.map((i) => (
                          <tr key={i.drug_id}>
                            <td className="small">
                              <div className="fw-semibold">{i.name}</div>
                              <div className="text-muted">{fmtNaira(i.unit_price)}</div>
                            </td>
                            <td>
                              <input
                                type="number"
                                min="1"
                                max={i.max_stock}
                                className="form-control form-control-sm"
                                value={i.quantity}
                                onChange={(e) => updateQty(i.drug_id, e.target.value)}
                              />
                            </td>
                            <td className="text-end small fw-semibold">{fmtNaira(i.unit_price * i.quantity)}</td>
                            <td className="text-end">
                              <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => updateQty(i.drug_id, 0)}>
                                <i className="bi bi-x-lg" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="row g-2">
                  <div className="col-12">
                    <label className="form-label small mb-1">Registered Patient (Optional)</label>
                    <select
                      className="form-select form-select-sm"
                      value={checkout.patient_id}
                      onChange={(e) => {
                        const pid = e.target.value;
                        const pt = patients.find((p) => String(p.id) === pid);
                        setCheckout((prev) => ({
                          ...prev,
                          patient_id: pid,
                          customer_name: pt ? `${pt.first_name} ${pt.last_name}`.trim() : prev.customer_name,
                          customer_phone: pt?.phone || prev.customer_phone,
                        }));
                      }}
                    >
                      <option value="">Walk-in Customer</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.patient_id})</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Customer name"
                      value={checkout.customer_name}
                      onChange={(e) => setCheckout((prev) => ({ ...prev, customer_name: e.target.value }))}
                    />
                  </div>
                  <div className="col-6">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Phone (optional)"
                      value={checkout.customer_phone}
                      onChange={(e) => setCheckout((prev) => ({ ...prev, customer_phone: e.target.value }))}
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label small mb-1">Discount (₦)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control form-control-sm"
                      value={checkout.discount}
                      onChange={(e) => setCheckout((prev) => ({ ...prev, discount: e.target.value }))}
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label small mb-1">Payment Method</label>
                    <select
                      className="form-select form-select-sm"
                      value={checkout.payment_method}
                      onChange={(e) => setCheckout((prev) => ({ ...prev, payment_method: e.target.value }))}
                    >
                      <option value="cash">Cash</option>
                      <option value="pos">POS Terminal</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="card">Card</option>
                      <option value="insurance">HMO / Insurance</option>
                    </select>
                  </div>
                  <div className="col-12">
                    <label className="form-label small mb-1">Amount Paid (₦) — leave blank for exact total</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control form-control-sm"
                      placeholder={String(total)}
                      value={checkout.amount_paid}
                      onChange={(e) => setCheckout((prev) => ({ ...prev, amount_paid: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="bg-light rounded p-2 small">
                  <div className="d-flex justify-content-between"><span>Subtotal</span><span>{fmtNaira(subtotal)}</span></div>
                  <div className="d-flex justify-content-between"><span>Discount</span><span>-{fmtNaira(checkout.discount)}</span></div>
                  <div className="d-flex justify-content-between fw-bold fs-6 border-top pt-1 mt-1">
                    <span>Total</span><span className="text-primary">{fmtNaira(total)}</span>
                  </div>
                  {change > 0 && (
                    <div className="d-flex justify-content-between text-success fw-semibold mt-1">
                      <span>Change Due</span><span>{fmtNaira(change)}</span>
                    </div>
                  )}
                </div>

                <button type="submit" className="btn btn-success w-100 fw-semibold" disabled={cart.length === 0 || submitting}>
                  {submitting ? 'Processing...' : `Complete Sale (${fmtNaira(total)})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-2 d-flex flex-wrap gap-2 justify-content-between align-items-center">
            <div className="input-group input-group-sm" style={{ maxWidth: 320 }}>
              <input
                type="text"
                className="form-control"
                placeholder="Search receipt # or customer..."
                value={salesSearch}
                onChange={(e) => setSalesSearch(e.target.value)}
              />
              <button className="btn btn-outline-primary" onClick={() => reloadSales(salesSearch)}>
                <i className="bi bi-search" />
              </button>
            </div>
            <ExportButtons
              filename="pharmacy-pos-sales"
              title="Pharmacy POS Sales Report"
              columns={[
                { header: 'Receipt #', key: 'receipt_number' },
                { header: 'Customer', accessor: (s) => s.customer_name || 'Walk-in' },
                { header: 'Items', accessor: (s) => s.items?.length || 0 },
                { header: 'Method', key: 'payment_method' },
                { header: 'Total (₦)', accessor: (s) => fmtNaira(s.total) },
                { header: 'Cashier', accessor: (s) => s.user?.name || '—' },
                { header: 'Date', accessor: (s) => s.created_at ? new Date(s.created_at).toLocaleString() : '—' },
              ]}
              rows={sales}
              summary={[
                { label: "Today's Revenue", value: fmtNaira(summary.today_revenue) },
                { label: 'All-Time Revenue', value: fmtNaira(summary.total_revenue) },
                { label: 'Transactions', value: String(summary.total_sales_count) },
              ]}
            />
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Receipt #</th><th>Customer</th><th>Items</th><th>Method</th><th>Total</th><th>Cashier</th><th>Date</th><th className="text-end">Receipt</th></tr>
              </thead>
              <tbody>
                {sales.length === 0 && (
                  <tr><td colSpan={8} className="text-center text-muted py-4">No POS sales recorded yet.</td></tr>
                )}
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td className="fw-semibold small">{s.receipt_number}</td>
                    <td>{s.customer_name || 'Walk-in'}</td>
                    <td className="small">{s.items?.length || 0} item(s)</td>
                    <td><span className="badge bg-secondary text-uppercase">{s.payment_method}</span></td>
                    <td className="fw-semibold">{fmtNaira(s.total)}</td>
                    <td className="small">{s.user?.name || '—'}</td>
                    <td className="small">{s.created_at ? new Date(s.created_at).toLocaleString() : '—'}</td>
                    <td className="text-end text-nowrap">
                      <button
                        className="btn btn-sm btn-outline-danger me-1"
                        title="Download POS Receipt PDF"
                        onClick={() => exportDocumentPDF(`pos-receipt-${s.receipt_number}`, 'PHARMACY POS RECEIPT', {
                          meta: [
                            { label: 'Receipt #', value: s.receipt_number },
                            { label: 'Date', value: s.created_at ? new Date(s.created_at).toLocaleString() : '—' },
                            { label: 'Customer', value: s.customer_name || 'Walk-in Customer' },
                            { label: 'Payment Method', value: String(s.payment_method || 'cash').toUpperCase() },
                            { label: 'Cashier', value: s.user?.name || '—' },
                          ],
                          columns: [
                            { header: 'Drug / Item', key: 'drug_name' },
                            { header: 'Qty', key: 'quantity' },
                            { header: 'Unit Price (₦)', accessor: (it) => fmtNaira(it.unit_price) },
                            { header: 'Subtotal (₦)', accessor: (it) => fmtNaira(it.subtotal) },
                          ],
                          rows: s.items || [],
                          totals: [
                            { label: 'Subtotal', value: fmtNaira(s.subtotal) },
                            { label: 'Discount', value: `-${fmtNaira(s.discount)}` },
                            { label: 'Total Paid', value: fmtNaira(s.total) },
                            { label: 'Change Given', value: fmtNaira(s.change_amount) },
                          ],
                        })}
                      >
                        <i className="bi bi-file-earmark-pdf" />
                      </button>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => setReceiptSale(s)} title="View / Print Receipt">
                        <i className="bi bi-printer" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={salesMeta} onPageChange={(p) => reloadSales(salesSearch, p)} />
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptSale && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget) setReceiptSale(null); }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">POS Receipt — {receiptSale.receipt_number}</h5>
                <button type="button" className="btn-close" onClick={() => setReceiptSale(null)} />
              </div>
              <div className="modal-body small">
                <div className="d-flex justify-content-between mb-2">
                  <span>Customer: <strong>{receiptSale.customer_name}</strong></span>
                  <span>{receiptSale.created_at ? new Date(receiptSale.created_at).toLocaleString() : ''}</span>
                </div>
                <table className="table table-sm">
                  <thead><tr><th>Drug</th><th className="text-center">Qty</th><th className="text-end">Amount</th></tr></thead>
                  <tbody>
                    {(receiptSale.items || []).map((it) => (
                      <tr key={it.id}>
                        <td>{it.drug_name}</td>
                        <td className="text-center">{it.quantity}</td>
                        <td className="text-end">{fmtNaira(it.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="border-top pt-2">
                  <div className="d-flex justify-content-between"><span>Subtotal</span><span>{fmtNaira(receiptSale.subtotal)}</span></div>
                  {Number(receiptSale.discount) > 0 && <div className="d-flex justify-content-between"><span>Discount</span><span>-{fmtNaira(receiptSale.discount)}</span></div>}
                  <div className="d-flex justify-content-between fw-bold fs-6"><span>Total Paid ({receiptSale.payment_method})</span><span>{fmtNaira(receiptSale.total)}</span></div>
                  {Number(receiptSale.change_amount) > 0 && <div className="d-flex justify-content-between text-success"><span>Change</span><span>{fmtNaira(receiptSale.change_amount)}</span></div>}
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-outline-secondary btn-sm" onClick={() => setReceiptSale(null)}>Close</button>
                <button
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => exportToPDF(
                    `receipt-${receiptSale.receipt_number}`,
                    `POS Receipt — ${receiptSale.receipt_number}`,
                    [
                      { header: 'Drug', key: 'drug_name' },
                      { header: 'Qty', key: 'quantity' },
                      { header: 'Unit Price', accessor: (it) => fmtNaira(it.unit_price) },
                      { header: 'Subtotal', accessor: (it) => fmtNaira(it.subtotal) },
                    ],
                    receiptSale.items || [],
                    {
                      subtitle: `Customer: ${receiptSale.customer_name || 'Walk-in'} | Method: ${receiptSale.payment_method}`,
                      summary: [
                        { label: 'Total Paid', value: fmtNaira(receiptSale.total) },
                        { label: 'Change', value: fmtNaira(receiptSale.change_amount) },
                      ],
                    }
                  )}
                >
                  <i className="bi bi-file-earmark-pdf me-1" />Download PDF
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <i className="bi bi-printer me-1" />Print Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
