import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';
import { exportDocumentPDF } from '../utils/exportUtils';

export default function Billing() {
    const [invoices, setInvoices] = useState([]);
    const [invMeta, setInvMeta] = useState(null);
    const [servicePrices, setServicePrices] = useState([]);
    const [clinicBanks, setClinicBanks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [patients, setPatients] = useState([]);
    const [showQuickPatient, setShowQuickPatient] = useState(false);
    const [quickPatient, setQuickPatient] = useState({ first_name: '', last_name: '', phone: '', gender: 'male', date_of_birth: '1990-01-01' });
    const [savingPatient, setSavingPatient] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        patient_id: '', items: [{ description: '', quantity: 1, unit_price: '' }], notes: ''
    });
    const [paymentForm, setPaymentForm] = useState({ amount: '', payment_method: 'cash', notes: '' });

    useEffect(() => {
        fetchInvoices();
        api.get('/banks', { params: { active_only: 1 } })
            .then((res) => setClinicBanks(Array.isArray(res.data) ? res.data : (res.data?.data || [])))
            .catch(() => {});
    }, []);

    const fetchInvoices = async (page = 1) => {
        try {
            setLoading(true);
            const res = await api.get('/billing/invoices', { params: { page } });
            const parsed = extractPagination(res.data);
            setInvoices(parsed.items);
            setInvMeta(parsed.meta);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading invoices');
        } finally {
            setLoading(false);
        }
    };

    const openCreate = async () => {
        try {
            const [pRes, sRes] = await Promise.all([
                api.get('/patients', { params: { per_page: 200 } }),
                api.get('/service-prices', { params: { active_only: 1 } }),
            ]);
            const pList = Array.isArray(pRes.data) ? pRes.data : (pRes.data?.data || []);
            setPatients(pList);
            setShowQuickPatient(pList.length === 0);
            setServicePrices(Array.isArray(sRes.data) ? sRes.data : (sRes.data?.data || []));
        } catch (_) {}
        setForm({ patient_id: '', items: [{ description: '', quantity: 1, unit_price: '' }], notes: '' });
        setShowCreateModal(true);
    };

    const handleQuickAddPatient = async () => {
        if (!quickPatient.first_name.trim() || !quickPatient.last_name.trim() || !quickPatient.phone.trim()) {
            alert('Please enter First Name, Last Name, and Phone.');
            return;
        }
        setSavingPatient(true);
        try {
            const res = await api.post('/patients', quickPatient);
            const created = res.data;
            setPatients((prev) => [created, ...prev]);
            setForm((prev) => ({ ...prev, patient_id: String(created.id) }));
            setQuickPatient({ first_name: '', last_name: '', phone: '', gender: 'male', date_of_birth: '1990-01-01' });
            setShowQuickPatient(false);
        } catch (err) {
            const errs = err.response?.data?.errors;
            alert(errs ? Object.values(errs).flat()[0] : (err.response?.data?.message || 'Failed to create patient'));
        } finally {
            setSavingPatient(false);
        }
    };

    const pickServicePrice = (idx, serviceId) => {
        if (!serviceId) return;
        const found = servicePrices.find((s) => String(s.id) === String(serviceId));
        if (!found) return;
        const items = [...form.items];
        items[idx] = {
            ...items[idx],
            description: found.name,
            unit_price: found.price,
            item_type: found.category || 'consultation',
        };
        setForm({ ...form, items });
    };

    const addLineItem = () => {
        setForm({ ...form, items: [...form.items, { description: '', quantity: 1, unit_price: '' }] });
    };

    const removeLineItem = (idx) => {
        setForm({ ...form, items: form.items.filter((_, i) => i !== idx) });
    };

    const updateItem = (idx, field, value) => {
        const items = [...form.items];
        items[idx][field] = value;
        setForm({ ...form, items });
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await api.post('/billing/invoices', form);
            setShowCreateModal(false);
            fetchInvoices();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to create invoice');
        } finally { setSubmitting(false); }
    };

    const viewDetails = async (invoice) => {
        try {
            const res = await api.get(`/billing/invoices/${invoice.id}`);
            setSelectedInvoice(res.data.data || res.data);
        } catch (_) {
            setSelectedInvoice(invoice);
        }
        setShowDetailModal(true);
    };

    const openPayment = (invoice) => {
        setSelectedInvoice(invoice);
        const remaining = parseFloat(invoice.total) - parseFloat(invoice.paid_amount || 0);
        setPaymentForm({ amount: remaining > 0 ? remaining : '', payment_method: 'cash', notes: '' });
        setShowPaymentModal(true);
    };

    const downloadInvoiceReceipt = async (inv) => {
        try {
            const res = await api.get(`/billing/invoices/${inv.id}`);
            const full = res.data || inv;
            const total = parseFloat(full.total) || 0;
            const paid = parseFloat(full.paid_amount ?? inv.paid_amount) || 0;
            const balance = Math.max(0, total - paid);
            const items = full.items || full.invoice_items || [];
            const patientName = full.patient ? `${full.patient.first_name || ''} ${full.patient.last_name || ''}`.trim() : '—';

            exportDocumentPDF(
                `receipt-${full.invoice_number || full.id}`,
                full.payment_status === 'paid' ? 'OFFICIAL PAYMENT RECEIPT' : 'CLINIC INVOICE / RECEIPT',
                {
                    meta: [
                        { label: 'Invoice / Receipt #', value: full.invoice_number || `INV-${full.id}` },
                        { label: 'Date', value: full.created_at ? new Date(full.created_at).toLocaleString() : '—' },
                        { label: 'Patient', value: patientName },
                        { label: 'Payment Status', value: String(full.payment_status || 'pending').toUpperCase() },
                    ],
                    columns: [
                        { header: 'Description', accessor: (it) => it.item_name || it.description || 'Service' },
                        { header: 'Qty', key: 'quantity' },
                        { header: 'Unit Price (₦)', accessor: (it) => `₦${Number(it.unit_price || 0).toLocaleString()}` },
                        { header: 'Total (₦)', accessor: (it) => `₦${Number(it.total || (it.quantity * it.unit_price) || 0).toLocaleString()}` },
                    ],
                    rows: items.length > 0 ? items : [{ item_name: 'Clinical Services', quantity: 1, unit_price: total, total }],
                    totals: [
                        { label: 'Invoice Total', value: `₦${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
                        { label: 'Amount Paid', value: `₦${paid.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
                        { label: 'Balance Due', value: `₦${balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
                    ],
                }
            );
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to generate PDF receipt');
        }
    };

    const handlePayment = async (e) => {
        e.preventDefault();
        try {
            await api.post(`/billing/invoices/${selectedInvoice.id}/payments`, paymentForm);
            setShowPaymentModal(false);
            setSelectedInvoice(null);
            fetchInvoices();
        } catch (err) {
            alert(err.response?.data?.message || 'Payment failed');
        }
    };

    const totalLine = (item) => (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0);

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h4 className="fw-bold mb-0"><i className="bi bi-cash-stack me-2"></i>Billing &amp; Invoices</h4>
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <ExportButtons
                        filename="billing-invoices"
                        title="Billing & Invoices Report"
                        columns={[
                            { header: 'Invoice No.', accessor: (inv) => inv.invoice_number || `INV-${inv.id}` },
                            { header: 'Patient', accessor: (inv) => inv.patient ? `${inv.patient.first_name || ''} ${inv.patient.last_name || ''}`.trim() : '—' },
                            { header: 'Total (₦)', accessor: (inv) => `₦${Number(inv.total || 0).toLocaleString()}` },
                            { header: 'Paid (₦)', accessor: (inv) => `₦${Number(inv.paid_amount || 0).toLocaleString()}` },
                            { header: 'Balance (₦)', accessor: (inv) => `₦${Math.max(0, (Number(inv.total) || 0) - (Number(inv.paid_amount) || 0)).toLocaleString()}` },
                            { header: 'Status', key: 'payment_status' },
                            { header: 'Date', accessor: (inv) => inv.created_at ? new Date(inv.created_at).toLocaleDateString() : '—' },
                        ]}
                        rows={invoices}
                    />
                    <Link to="/service-prices" className="btn btn-outline-primary btn-sm">
                        <i className="bi bi-tags me-1"></i>Adjust Service Prices
                    </Link>
                    <button className="btn btn-primary btn-sm" onClick={openCreate}>
                        <i className="bi bi-plus-lg me-1"></i>New Invoice
                    </button>
                </div>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>Invoice No.</th>
                                    <th>Patient</th>
                                    <th>Total</th>
                                    <th>Paid</th>
                                    <th>Balance</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoices.map((inv, i) => {
                                    const total = parseFloat(inv.total) || 0;
                                    const paid = parseFloat(inv.paid_amount) || 0;
                                    const balance = total - paid;
                                    return (
                                        <tr key={inv.id}>
                                            <td>{i + 1}</td>
                                            <td><span className="badge bg-secondary">{inv.invoice_number}</span></td>
                                            <td>{inv.patient?.name || inv.patient?.first_name} {inv.patient?.last_name || ''}</td>
                                            <td>₦{total.toLocaleString()}</td>
                                            <td>₦{paid.toLocaleString()}</td>
                                            <td className={balance > 0 ? 'text-danger fw-bold' : 'text-success'}>₦{balance.toLocaleString()}</td>
                                            <td>
                                                <span className={`badge bg-${inv.payment_status === 'paid' ? 'success' : inv.payment_status === 'partial' ? 'warning' : 'danger'}`}>
                                                    {inv.payment_status}
                                                </span>
                                            </td>
                                            <td className="small">{inv.created_at}</td>
                                            <td className="text-nowrap">
                                                <button className="btn btn-sm btn-outline-danger me-1" onClick={() => downloadInvoiceReceipt(inv)} title="Download Receipt PDF">
                                                    <i className="bi bi-file-earmark-pdf"></i>
                                                </button>
                                                <button className="btn btn-sm btn-outline-info me-1" onClick={() => viewDetails(inv)} title="View Details">
                                                    <i className="bi bi-eye"></i>
                                                </button>
                                                {inv.payment_status !== 'paid' && (
                                                    <button className="btn btn-sm btn-outline-success" onClick={() => openPayment(inv)}>
                                                        <i className="bi bi-cash"></i> Pay
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                                {invoices.length === 0 && <tr><td colSpan="9" className="text-center text-muted py-3">No invoices found</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
                <Pagination meta={invMeta} onPageChange={(p) => fetchInvoices(p)} />
            </div>

            {showCreateModal && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-lg modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title"><i className="bi bi-file-earmark-plus me-2"></i>New Invoice</h5>
                                <button type="button" className="btn-close" onClick={() => setShowCreateModal(false)} />
                            </div>
                            <form onSubmit={handleCreate}>
                                <div className="modal-body">
                                    <div className="mb-3">
                                        <div className="d-flex justify-content-between align-items-center mb-1">
                                            <label className="form-label mb-0">Patient <span className="text-danger">*</span></label>
                                            <button
                                                type="button"
                                                className="btn btn-link btn-sm p-0 text-decoration-none"
                                                onClick={() => setShowQuickPatient((v) => !v)}
                                            >
                                                <i className={`bi ${showQuickPatient ? 'bi-dash-circle' : 'bi-person-plus'} me-1`} />
                                                {showQuickPatient ? 'Hide Quick Add' : '+ Quick Add Patient'}
                                            </button>
                                        </div>
                                        <select className="form-select" value={form.patient_id} onChange={e => setForm({ ...form, patient_id: e.target.value })} required>
                                            <option value="">{patients.length === 0 ? 'No patients yet — use Quick Add below' : 'Select Patient'}</option>
                                            {patients.map(p => (
                                                <option key={p.id} value={p.id}>
                                                    {p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim()} {p.hospital_id ? `(${p.hospital_id})` : ''}
                                                </option>
                                            ))}
                                        </select>
                                        {showQuickPatient && (
                                            <div className="border rounded bg-light p-2 mt-2">
                                                <div className="small fw-semibold mb-2 text-primary">Quick Add Patient</div>
                                                <div className="row g-2">
                                                    <div className="col-6 col-md-4"><input type="text" className="form-control form-control-sm" placeholder="First Name *" value={quickPatient.first_name} onChange={(e) => setQuickPatient({ ...quickPatient, first_name: e.target.value })} /></div>
                                                    <div className="col-6 col-md-4"><input type="text" className="form-control form-control-sm" placeholder="Last Name *" value={quickPatient.last_name} onChange={(e) => setQuickPatient({ ...quickPatient, last_name: e.target.value })} /></div>
                                                    <div className="col-12 col-md-4"><input type="text" className="form-control form-control-sm" placeholder="Phone *" value={quickPatient.phone} onChange={(e) => setQuickPatient({ ...quickPatient, phone: e.target.value })} /></div>
                                                    <div className="col-6 col-md-4">
                                                        <select className="form-select form-select-sm" value={quickPatient.gender} onChange={(e) => setQuickPatient({ ...quickPatient, gender: e.target.value })}>
                                                            <option value="male">Male</option>
                                                            <option value="female">Female</option>
                                                            <option value="other">Other</option>
                                                        </select>
                                                    </div>
                                                    <div className="col-6 col-md-4"><input type="date" className="form-control form-control-sm" value={quickPatient.date_of_birth} onChange={(e) => setQuickPatient({ ...quickPatient, date_of_birth: e.target.value })} /></div>
                                                    <div className="col-12 col-md-4">
                                                        <button type="button" className="btn btn-sm btn-success w-100" disabled={savingPatient} onClick={handleQuickAddPatient}>
                                                            {savingPatient ? 'Saving...' : 'Save & Select'}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    <h6 className="fw-bold">Line Items</h6>
                                    {form.items.map((item, idx) => (
                                        <div className="border rounded p-2 mb-2" key={idx}>
                                            {servicePrices.length > 0 && (
                                                <div className="mb-2">
                                                    <select
                                                        className="form-select form-select-sm"
                                                        defaultValue=""
                                                        onChange={(e) => {
                                                            pickServicePrice(idx, e.target.value);
                                                            e.target.value = '';
                                                        }}
                                                    >
                                                        <option value="">Select from Price List (optional)</option>
                                                        {servicePrices.map((sp) => (
                                                            <option key={sp.id} value={sp.id}>
                                                                {sp.name} — ₦{Number(sp.price).toLocaleString()} ({sp.category})
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}
                                            <div className="row g-2 align-items-end">
                                                <div className="col-md-5">
                                                    <label className="form-label small">Description</label>
                                                    <input type="text" className="form-control form-control-sm" value={item.description} onChange={e => updateItem(idx, 'description', e.target.value)} required />
                                                </div>
                                                <div className="col-md-2">
                                                    <label className="form-label small">Qty</label>
                                                    <input type="number" min="1" className="form-control form-control-sm" value={item.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} required />
                                                </div>
                                                <div className="col-md-2">
                                                    <label className="form-label small">Unit Price (₦)</label>
                                                    <input type="number" step="0.01" min="0" className="form-control form-control-sm" value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', e.target.value)} required />
                                                </div>
                                                <div className="col-md-2">
                                                    <label className="form-label small">Total</label>
                                                    <input type="text" className="form-control form-control-sm" value={totalLine(item).toFixed(2)} readOnly />
                                                </div>
                                                <div className="col-md-1">
                                                    {form.items.length > 1 && (
                                                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeLineItem(idx)}>
                                                            <i className="bi bi-x"></i>
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    <button type="button" className="btn btn-sm btn-outline-primary mt-1" onClick={addLineItem}>
                                        <i className="bi bi-plus-lg me-1"></i>Add Item
                                    </button>
                                    <div className="mt-3">
                                        <strong>Total: ₦{form.items.reduce((sum, item) => sum + totalLine(item), 0).toFixed(2)}</strong>
                                    </div>
                                    <div className="mt-3">
                                        <label className="form-label">Notes</label>
                                        <textarea className="form-control" rows="2" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                                        {submitting ? 'Creating...' : 'Create Invoice'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {showDetailModal && selectedInvoice && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Invoice {selectedInvoice.invoice_number}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowDetailModal(false)} />
                            </div>
                            <div className="modal-body">
                                <p><strong>Patient:</strong> {selectedInvoice.patient?.name || selectedInvoice.patient?.first_name} {selectedInvoice.patient?.last_name || ''}</p>
                                <p><strong>Status:</strong> <span className={`badge bg-${selectedInvoice.payment_status === 'paid' ? 'success' : selectedInvoice.payment_status === 'partial' ? 'warning' : 'danger'}`}>{selectedInvoice.payment_status}</span></p>
                                <p><strong>Date:</strong> {selectedInvoice.created_at}</p>
                                <hr />
                                <h6>Items</h6>
                                <table className="table table-sm">
                                    <thead>
                                        <tr><th>Description</th><th>Qty</th><th>Price</th><th>Total</th></tr>
                                    </thead>
                                    <tbody>
                                        {(selectedInvoice.items || selectedInvoice.invoice_items || []).map((item, i) => (
                                            <tr key={i}>
                                                <td>{item.item_name || item.description}</td>
                                                <td>{item.quantity}</td>
                                                <td>₦{item.unit_price}</td>
                                                <td>₦{(item.quantity * item.unit_price).toFixed(2)}</td>
                                            </tr>
                                        ))}
                                        <tr className="fw-bold">
                                            <td colSpan="3" className="text-end">Total:</td>
                                            <td>₦{selectedInvoice.total}</td>
                                        </tr>
                                        <tr>
                                            <td colSpan="3" className="text-end">Paid:</td>
                                            <td>₦{selectedInvoice.paid_amount || 0}</td>
                                        </tr>
                                        <tr className={parseFloat(selectedInvoice.total) - parseFloat(selectedInvoice.paid_amount || 0) > 0 ? 'text-danger fw-bold' : 'text-success'}>
                                            <td colSpan="3" className="text-end">Balance:</td>
                                            <td>₦{parseFloat(selectedInvoice.total) - parseFloat(selectedInvoice.paid_amount || 0)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                                {selectedInvoice.notes && <p className="small text-muted mt-2">{selectedInvoice.notes}</p>}
                                {clinicBanks.length > 0 && (
                                    <div className="alert alert-light border small mt-3 mb-0">
                                        <div className="fw-semibold mb-1"><i className="bi bi-bank me-1" />Clinic Bank Transfer Details</div>
                                        {clinicBanks.map((b) => (
                                            <div key={b.id}>{b.bank_name} &middot; <span className="font-monospace fw-bold">{b.account_number}</span> &middot; {b.account_name}</div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowDetailModal(false)}>Close</button>
                                {selectedInvoice.payment_status !== 'paid' && (
                                    <button type="button" className="btn btn-success" onClick={() => { setShowDetailModal(false); openPayment(selectedInvoice); }}>
                                        <i className="bi bi-cash me-1"></i>Record Payment
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showPaymentModal && selectedInvoice && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Record Payment - {selectedInvoice.invoice_number}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowPaymentModal(false)} />
                            </div>
                            <form onSubmit={handlePayment}>
                                <div className="modal-body">
                                    <p><strong>Total:</strong> ₦{selectedInvoice.total}</p>
                                    <p><strong>Already Paid:</strong> ₦{selectedInvoice.paid_amount || 0}</p>
                                    <p><strong>Remaining:</strong> ₦{parseFloat(selectedInvoice.total) - parseFloat(selectedInvoice.paid_amount || 0)}</p>
                                    <div className="mb-3">
                                        <label className="form-label">Amount <span className="text-danger">*</span></label>
                                        <input type="number" step="0.01" min="0" className="form-control" value={paymentForm.amount} onChange={e => setPaymentForm({ ...paymentForm, amount: e.target.value })} required />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Payment Method</label>
                                        <select className="form-select" value={paymentForm.payment_method} onChange={e => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}>
                                            <option value="cash">Cash</option>
                                            <option value="bank_transfer">Bank Transfer</option>
                                            <option value="pos">POS</option>
                                            <option value="card">Card</option>
                                            <option value="insurance">Insurance</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>
                                    {(paymentForm.payment_method === 'bank_transfer' || paymentForm.payment_method === 'transfer') && clinicBanks.length > 0 && (
                                        <div className="alert alert-info py-2 small">
                                            <div className="fw-semibold mb-1">Pay into clinic account:</div>
                                            {clinicBanks.map((b) => (
                                                <div key={b.id}>
                                                    <strong>{b.bank_name}</strong>: <span className="font-monospace">{b.account_number}</span> ({b.account_name})
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    <div className="mb-3">
                                        <label className="form-label">Notes</label>
                                        <input type="text" className="form-control" value={paymentForm.notes} onChange={e => setPaymentForm({ ...paymentForm, notes: e.target.value })} />
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowPaymentModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-success">Record Payment</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
