import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';
import { exportDocumentPDF } from '../utils/exportUtils';
import {
  INDIVIDUAL_SPECIALTIES,
  SPECIALTIES,
  formatSpecialtiesLabel,
  normalizeSpecialties,
} from '../config/specialties';

const badge = { pending: 'warning text-dark', approved: 'success', rejected: 'danger' };

const PLAN_OPTIONS = [
  { key: 'monthly', label: '1 Month', months: 1 },
  { key: 'quarterly', label: '3 Months', months: 3 },
  { key: 'biannual', label: '6 Months', months: 6 },
  { key: 'annual', label: '12 Months', months: 12 },
];

const formatNaira = (val) => `₦${Number(val || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const todayStr = () => new Date().toISOString().slice(0, 10);

const sameSpecs = (a, b) => {
  const na = [...normalizeSpecialties(a)].sort();
  const nb = [...normalizeSpecialties(b)].sort();
  return na.length === nb.length && na.every((v, i) => v === nb[i]);
};

export default function SuperAdminPayments() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState({
    confirmed_revenue: 0,
    pending_count: 0,
    approved_count: 0,
    rejected_count: 0,
  });
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [tenants, setTenants] = useState([]);
  const [banks, setBanks] = useState([]);
  const [pricingPlans, setPricingPlans] = useState([]);
  const [bundleDiscount, setBundleDiscount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [amountTouched, setAmountTouched] = useState(false);

  const [form, setForm] = useState({
    tenant_id: '',
    specialties: ['pharmacy'],
    plan_key: 'monthly',
    amount: '',
    bank_account_id: '',
    payer_name: '',
    payer_bank: '',
    paid_on: todayStr(),
    note: '',
    auto_approve: true,
  });

  const loadSummary = async () => {
    try {
      const res = await api.get('/super-admin/payments/summary');
      if (res.data) setSummary(res.data);
    } catch {
      // Keep previous summary on transient error
    }
  };

  const load = async (overrideSearch, targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const q = overrideSearch !== undefined ? overrideSearch : search;
      const res = await api.get('/super-admin/payments', {
        params: {
          status: status || undefined,
          search: q.trim() || undefined,
          page: targetPage,
        },
      });
      const parsed = extractPagination(res.data);
      setRows(parsed.items);
      setMeta(parsed.meta);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load payments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    load(search, 1);
    loadSummary();
  }, [status]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      load(search, 1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const openRecordModal = async () => {
    setModalError('');
    setAmountTouched(false);
    setShowModal(true);

    try {
      const [tenantsRes, banksRes] = await Promise.all([
        api.get('/super-admin/tenants', { params: { per_page: 100 } }),
        api.get('/super-admin/banks'),
      ]);
      const tList = Array.isArray(tenantsRes.data)
        ? tenantsRes.data
        : tenantsRes.data?.data || [];
      const bList = Array.isArray(banksRes.data)
        ? banksRes.data
        : banksRes.data?.data || [];

      setTenants(tList);
      setBanks(bList);

      const defaultBank = bList.find((b) => b.is_default && b.is_active) || bList[0];
      const firstTenant = tList[0];
      const initialSpecs = firstTenant
        ? normalizeSpecialties(firstTenant.specialties, firstTenant.specialty || 'all')
        : ['pharmacy'];

      setForm({
        tenant_id: firstTenant ? String(firstTenant.id) : '',
        specialties: initialSpecs,
        plan_key: 'monthly',
        amount: '',
        bank_account_id: defaultBank ? String(defaultBank.id) : '',
        payer_name: firstTenant ? firstTenant.name : '',
        payer_bank: '',
        paid_on: todayStr(),
        note: '',
        auto_approve: true,
      });
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to load clinics or bank accounts.');
    }
  };

  const selectedTenant = useMemo(
    () => tenants.find((t) => String(t.id) === String(form.tenant_id)) || null,
    [tenants, form.tenant_id]
  );

  // Fetch pricing preview whenever selected specialties change while modal is open
  useEffect(() => {
    if (!showModal) return;
    const specQuery = form.specialties.join(',');
    let cancelled = false;

    api.get('/pricing', { params: { specialties: specQuery } })
      .then((res) => {
        if (cancelled) return;
        setPricingPlans(res.data?.plans || []);
        setBundleDiscount(Number(res.data?.bundle_discount_percent || 0));
      })
      .catch(() => {
        if (!cancelled) setPricingPlans([]);
      });

    return () => { cancelled = true; };
  }, [showModal, form.specialties.join(',')]);

  // Compute recommended price (respecting client custom_prices when package matches)
  const resolvedPrice = useMemo(() => {
    const planEntry = pricingPlans.find((p) => p.key === form.plan_key);
    const tenantSpecs = selectedTenant
      ? normalizeSpecialties(selectedTenant.specialties, selectedTenant.specialty || 'all')
      : null;
    const matchesCurrent = tenantSpecs && sameSpecs(form.specialties, tenantSpecs);
    const customVal = matchesCurrent ? selectedTenant?.custom_prices?.[form.plan_key] : null;

    if (customVal !== undefined && customVal !== null && customVal !== '' && !Number.isNaN(Number(customVal))) {
      return { price: Number(customVal), source: 'client_custom' };
    }
    if (planEntry) {
      return { price: Number(planEntry.price || 0), source: planEntry.price_source || 'global' };
    }
    return { price: 0, source: 'global' };
  }, [pricingPlans, form.plan_key, form.specialties, selectedTenant]);

  // Auto-fill editable amount unless user manually edited it
  useEffect(() => {
    if (!showModal || amountTouched) return;
    if (resolvedPrice.price > 0) {
      setForm((prev) => ({ ...prev, amount: String(resolvedPrice.price) }));
    }
  }, [showModal, resolvedPrice.price, amountTouched]);

  const handleTenantChange = (tenantId) => {
    const tenant = tenants.find((t) => String(t.id) === String(tenantId));
    const specs = tenant
      ? normalizeSpecialties(tenant.specialties, tenant.specialty || 'all')
      : ['pharmacy'];
    setAmountTouched(false);
    setForm((prev) => ({
      ...prev,
      tenant_id: tenantId,
      specialties: specs,
      payer_name: tenant ? tenant.name : '',
    }));
  };

  const toggleSpecialty = (key) => {
    setAmountTouched(false);
    setForm((prev) => {
      if (key === 'all') {
        return { ...prev, specialties: ['all'] };
      }
      const withoutAll = prev.specialties.filter((s) => s !== 'all');
      const exists = withoutAll.includes(key);
      if (exists) {
        const next = withoutAll.filter((s) => s !== key);
        return { ...prev, specialties: next.length > 0 ? next : [key] };
      }
      return { ...prev, specialties: [...withoutAll, key] };
    });
  };

  const submitManualPayment = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      const payload = {
        tenant_id: Number(form.tenant_id),
        plan_key: form.plan_key,
        specialties: form.specialties,
        amount: form.amount === '' ? null : Number(form.amount),
        bank_account_id: form.bank_account_id ? Number(form.bank_account_id) : null,
        payer_name: form.payer_name.trim(),
        payer_bank: form.payer_bank.trim() || null,
        paid_on: form.paid_on,
        note: form.note.trim() || null,
        auto_approve: form.auto_approve,
      };
      const res = await api.post('/super-admin/payments', payload);
      setShowModal(false);
      setSuccess(res.message || 'Subscription payment recorded successfully.');
      setTimeout(() => setSuccess(''), 5000);
      load();
      loadSummary();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to record payment.';
      const errs = err.response?.data?.errors;
      if (errs) {
        const first = Object.values(errs).flat()[0];
        setModalError(first || msg);
      } else {
        setModalError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const act = async (id, action) => {
    const review_note = action === 'reject' ? prompt('Reason for rejecting (shown to the clinic):') : undefined;
    if (action === 'reject' && review_note === null) return;
    if (action === 'approve' && !confirm('Confirm you received this transfer in your bank account?')) return;
    try {
      await api.post(`/super-admin/payments/${id}/${action}`, { review_note });
      setSuccess(action === 'approve' ? 'Payment approved and clinic access extended.' : 'Payment rejected.');
      setTimeout(() => setSuccess(''), 4000);
      load();
      loadSummary();
    } catch (err) {
      alert(err.response?.data?.message || 'Action failed.');
    }
  };

  const allSpecMeta = SPECIALTIES.find((s) => s.key === 'all');

  return (
    <div className="container-fluid">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h4 fw-bold mb-0">Subscription Payments</h1>
          <p className="text-muted small mb-0">
            Match each bank transfer to your statement, approve to extend access, or log a direct transfer manually.
          </p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <ExportButtons
            filename="subscription-payments"
            title="Subscription Payments Report"
            columns={[
              { header: 'Reference', key: 'reference' },
              { header: 'Clinic', accessor: (p) => p.tenant?.name || '—' },
              { header: 'Plan', accessor: (p) => `${p.months} mo` },
              { header: 'Specialties', accessor: (p) => Array.isArray(p.selected_specialties) ? formatSpecialtiesLabel(p.selected_specialties) : '—' },
              { header: 'Amount (₦)', accessor: (p) => formatNaira(p.amount) },
              { header: 'Payer', key: 'payer_name' },
              { header: 'Paid On', accessor: (p) => p.paid_on ? new Date(p.paid_on).toLocaleDateString() : '—' },
              { header: 'Status', key: 'status' },
            ]}
            rows={rows}
            summary={[
              { label: 'Confirmed Revenue', value: formatNaira(summary.confirmed_revenue) },
              { label: 'Pending', value: String(summary.pending_count) },
              { label: 'Approved', value: String(summary.approved_count) },
              { label: 'Rejected', value: String(summary.rejected_count) },
            ]}
          />
          <button className="btn btn-primary btn-sm" onClick={openRecordModal}>
            <i className="bi bi-plus-lg me-1" /> Record Payment
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-3">
              <div className="small text-muted mb-1">Confirmed Revenue</div>
              <div className="h5 fw-bold text-success mb-0">{formatNaira(summary.confirmed_revenue)}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-3">
              <div className="small text-muted mb-1">Pending Approvals</div>
              <div className="h5 fw-bold text-warning mb-0">{summary.pending_count}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-3">
              <div className="small text-muted mb-1">Approved Payments</div>
              <div className="h5 fw-bold text-primary mb-0">{summary.approved_count}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-3">
              <div className="small text-muted mb-1">Rejected</div>
              <div className="h5 fw-bold text-danger mb-0">{summary.rejected_count}</div>
            </div>
          </div>
        </div>
      </div>

      {success && (
        <div className="alert alert-success alert-dismissible fade show py-2 small" role="alert">
          {success}
          <button type="button" className="btn-close py-2" onClick={() => setSuccess('')} aria-label="Close" />
        </div>
      )}
      {error && <div className="alert alert-danger">{error}</div>}

      {/* Filter & Search Toolbar */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white border-bottom py-2 d-flex flex-wrap gap-2 justify-content-between align-items-center">
          <div className="input-group input-group-sm" style={{ maxWidth: 340 }}>
            <span className="input-group-text bg-light border-end-0">
              <i className="bi bi-search text-muted" />
            </span>
            <input
              type="text"
              className="form-control border-start-0"
              placeholder="Search reference, clinic, or payer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-select form-select-sm w-auto"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Reference</th>
                <th>Clinic</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Payer</th>
                <th>Paid on</th>
                <th>Status</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8} className="text-center py-5">
                    <div className="spinner-border spinner-border-sm text-primary" />
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-5">
                    <i className="bi bi-bank fs-2 text-muted d-block mb-2" />
                    <div className="fw-semibold mb-1">
                      {search || status ? 'No matching subscription payments found' : 'No subscription payments yet'}
                    </div>
                    <p className="text-muted small mb-3 mx-auto" style={{ maxWidth: 460 }}>
                      {search || status
                        ? 'Try clearing your search or status filter to view all records.'
                        : 'When clinics submit bank transfer notifications from their Subscription page, they appear here automatically for approval. You can also record a direct transfer manually.'}
                    </p>
                    {!search && !status && (
                      <button className="btn btn-sm btn-primary" onClick={openRecordModal}>
                        <i className="bi bi-plus-lg me-1" /> Record Payment
                      </button>
                    )}
                  </td>
                </tr>
              )}
              {!loading && rows.map((p) => (
                <tr key={p.id}>
                  <td className="small fw-semibold">{p.reference}</td>
                  <td>
                    {p.tenant?.name}
                    <div className="small text-muted">{p.tenant?.email}</div>
                  </td>
                  <td>
                    <div>{p.months} mo</div>
                    {Array.isArray(p.selected_specialties) && p.selected_specialties.length > 0 && (
                      <div className="small text-muted">{formatSpecialtiesLabel(p.selected_specialties)}</div>
                    )}
                  </td>
                  <td>
                    <div className="fw-semibold">
                      {p.currency === 'NGN' ? '₦' : `${p.currency} `}{Number(p.amount).toLocaleString()}
                    </div>
                    {p.bank_account && (
                      <div className="small text-muted">
                        To: {p.bank_account.bank_name} ({p.bank_account.account_number})
                      </div>
                    )}
                  </td>
                  <td>
                    {p.payer_name}
                    {p.payer_bank && <div className="small text-muted">{p.payer_bank}</div>}
                    {p.note && <div className="small fst-italic text-muted">{p.note}</div>}
                  </td>
                  <td className="small">{p.paid_on ? new Date(p.paid_on).toLocaleDateString() : '—'}</td>
                  <td>
                    <span className={`badge bg-${badge[p.status] || 'secondary'} text-uppercase`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex align-items-center gap-1">
                      {p.status === 'pending' && (
                        <div className="btn-group btn-group-sm">
                          <button className="btn btn-success" onClick={() => act(p.id, 'approve')}>Approve</button>
                          <button className="btn btn-outline-danger" onClick={() => act(p.id, 'reject')}>Reject</button>
                        </div>
                      )}
                      {p.status === 'approved' && (
                        <button
                          className="btn btn-sm btn-outline-danger"
                          title="Download Subscription Receipt PDF"
                          onClick={() => exportDocumentPDF(`sub-receipt-${p.reference}`, 'SUBSCRIPTION PAYMENT RECEIPT', {
                            meta: [
                              { label: 'Reference', value: p.reference },
                              { label: 'Status', value: 'APPROVED / PAID' },
                              { label: 'Clinic', value: p.tenant?.name || '—' },
                              { label: 'Email', value: p.tenant?.email || '—' },
                              { label: 'Plan Period', value: `${p.months} Month(s)` },
                              { label: 'Package', value: Array.isArray(p.selected_specialties) ? formatSpecialtiesLabel(p.selected_specialties) : '—' },
                              { label: 'Payer', value: p.payer_name || '—' },
                              { label: 'Paid On', value: p.paid_on ? new Date(p.paid_on).toLocaleDateString() : '—' },
                            ],
                            totals: [
                              { label: 'Total Paid', value: formatNaira(p.amount) },
                            ],
                          })}
                        >
                          <i className="bi bi-file-earmark-pdf me-1" />Receipt
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination meta={meta} onPageChange={(p) => { setPage(p); load(search, p); }} />
      </div>

      {/* Record Payment Modal */}
      {showModal && (
        <div
          className="modal show d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={(e) => { if (e.target === e.currentTarget && !submitting) setShowModal(false); }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <form className="modal-content border-0 shadow" onSubmit={submitManualPayment}>
              <div className="modal-header">
                <div>
                  <h5 className="modal-title fw-bold mb-0">Record Subscription Payment</h5>
                  <div className="small text-muted">Log a direct bank transfer received from a clinic</div>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  disabled={submitting}
                  onClick={() => setShowModal(false)}
                  aria-label="Close"
                />
              </div>

              <div className="modal-body">
                {modalError && <div className="alert alert-danger py-2 small">{modalError}</div>}

                <div className="row g-3">
                  {/* Clinic */}
                  <div className="col-12 col-md-7">
                    <label className="form-label small fw-semibold">Clinic / Tenant <span className="text-danger">*</span></label>
                    <select
                      className="form-select"
                      required
                      value={form.tenant_id}
                      onChange={(e) => handleTenantChange(e.target.value)}
                    >
                      <option value="">Select clinic...</option>
                      {tenants.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({formatSpecialtiesLabel(t.specialties || t.specialty)}) — {t.status}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Plan Period */}
                  <div className="col-12 col-md-5">
                    <label className="form-label small fw-semibold">Plan Period <span className="text-danger">*</span></label>
                    <select
                      className="form-select"
                      value={form.plan_key}
                      onChange={(e) => {
                        setAmountTouched(false);
                        setForm((prev) => ({ ...prev, plan_key: e.target.value }));
                      }}
                    >
                      {PLAN_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Package Specialties */}
                  <div className="col-12">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label small fw-semibold mb-0">Package Specialties</label>
                      {bundleDiscount > 0 && form.specialties.length >= 2 && !form.specialties.includes('all') && (
                        <span className="badge bg-success-subtle text-success">
                          {bundleDiscount}% bundle discount applied
                        </span>
                      )}
                    </div>
                    <div className="d-flex flex-wrap gap-1">
                      {INDIVIDUAL_SPECIALTIES.map((s) => {
                        const active = form.specialties.includes(s.key);
                        return (
                          <button
                            type="button"
                            key={s.key}
                            onClick={() => toggleSpecialty(s.key)}
                            className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline-secondary'}`}
                          >
                            <i className={`bi ${s.icon} me-1`} />
                            {s.shortLabel}
                          </button>
                        );
                      })}
                      {allSpecMeta && (
                        <button
                          type="button"
                          onClick={() => toggleSpecialty('all')}
                          className={`btn btn-sm ${form.specialties.includes('all') ? 'btn-dark' : 'btn-outline-dark'}`}
                        >
                          <i className={`bi ${allSpecMeta.icon} me-1`} />
                          Full Hospital (All)
                        </button>
                      )}
                    </div>
                    <div className="form-text">
                      Selected: <strong>{formatSpecialtiesLabel(form.specialties)}</strong>
                      {resolvedPrice.source === 'client_custom' && (
                        <span className="text-success ms-2">(Client custom price)</span>
                      )}
                      {resolvedPrice.source === 'bundle' && (
                        <span className="text-primary ms-2">(Combined bundle rate)</span>
                      )}
                      {resolvedPrice.source === 'specialty' && (
                        <span className="text-primary ms-2">(Specialty rate)</span>
                      )}
                    </div>
                  </div>

                  {/* Amount */}
                  <div className="col-12 col-md-5">
                    <label className="form-label small fw-semibold">Amount (₦) <span className="text-danger">*</span></label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      className="form-control"
                      value={form.amount}
                      onChange={(e) => {
                        setAmountTouched(true);
                        setForm((prev) => ({ ...prev, amount: e.target.value }));
                      }}
                      placeholder="e.g. 50000"
                    />
                    {resolvedPrice.price > 0 && amountTouched && Number(form.amount) !== resolvedPrice.price && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 mt-1"
                        onClick={() => {
                          setAmountTouched(false);
                          setForm((prev) => ({ ...prev, amount: String(resolvedPrice.price) }));
                        }}
                      >
                        Reset to suggested {formatNaira(resolvedPrice.price)}
                      </button>
                    )}
                  </div>

                  {/* Receiving Bank */}
                  <div className="col-12 col-md-7">
                    <label className="form-label small fw-semibold">Receiving Bank Account</label>
                    <select
                      className="form-select"
                      value={form.bank_account_id}
                      onChange={(e) => setForm((prev) => ({ ...prev, bank_account_id: e.target.value }))}
                    >
                      <option value="">Not specified / Cash / Other</option>
                      {banks.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.bank_name} — {b.account_number} ({b.account_name})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Payer Name */}
                  <div className="col-12 col-md-4">
                    <label className="form-label small fw-semibold">Payer Name <span className="text-danger">*</span></label>
                    <input
                      type="text"
                      required
                      className="form-control"
                      value={form.payer_name}
                      onChange={(e) => setForm((prev) => ({ ...prev, payer_name: e.target.value }))}
                      placeholder="Account holder / sender"
                    />
                  </div>

                  {/* Payer Bank */}
                  <div className="col-12 col-md-4">
                    <label className="form-label small fw-semibold">Payer Bank</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.payer_bank}
                      onChange={(e) => setForm((prev) => ({ ...prev, payer_bank: e.target.value }))}
                      placeholder="e.g. GTBank, Access"
                    />
                  </div>

                  {/* Date Paid */}
                  <div className="col-12 col-md-4">
                    <label className="form-label small fw-semibold">Date Paid <span className="text-danger">*</span></label>
                    <input
                      type="date"
                      required
                      max={todayStr()}
                      className="form-control"
                      value={form.paid_on}
                      onChange={(e) => setForm((prev) => ({ ...prev, paid_on: e.target.value }))}
                    />
                  </div>

                  {/* Note */}
                  <div className="col-12">
                    <label className="form-label small fw-semibold">Reference / Narration Note</label>
                    <textarea
                      rows={2}
                      className="form-control"
                      value={form.note}
                      onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                      placeholder="Optional bank alert narration, teller number, or agreement note"
                    />
                  </div>

                  {/* Auto-approve */}
                  <div className="col-12">
                    <div className="form-check form-switch">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="autoApproveSwitch"
                        checked={form.auto_approve}
                        onChange={(e) => setForm((prev) => ({ ...prev, auto_approve: e.target.checked }))}
                      />
                      <label className="form-check-label small fw-semibold" htmlFor="autoApproveSwitch">
                        Approve &amp; extend clinic subscription immediately
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={submitting}
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting || !form.tenant_id}>
                  {submitting ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" />
                      Saving...
                    </>
                  ) : (
                    form.auto_approve ? 'Record & Approve Payment' : 'Record as Pending'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
