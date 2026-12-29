import React, { useEffect, useState } from 'react';
import api from '../services/api';
import {
  SPECIALTIES,
  INDIVIDUAL_SPECIALTIES,
  formatSpecialtiesLabel,
  normalizeSpecialties,
} from '../config/specialties';

const money = (n, cur) =>
  !cur || cur === 'NGN'
    ? `₦${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
    : new Intl.NumberFormat('en', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n || 0);

const stateStyle = {
  trial: { cls: 'info', text: 'Free trial' },
  active: { cls: 'success', text: 'Active subscription' },
  expired: { cls: 'danger', text: 'Expired' },
  suspended: { cls: 'dark', text: 'Suspended' },
};

const payBadge = { pending: 'warning text-dark', approved: 'success', rejected: 'danger' };

const sameSpecs = (a, b) => {
  const sa = [...normalizeSpecialties(a)].sort().join(',');
  const sb = [...normalizeSpecialties(b)].sort().join(',');
  return sa === sb;
};

export default function Subscription() {
  const [data, setData] = useState(null);
  const [selectedSpecs, setSelectedSpecs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selected, setSelected] = useState('annual');
  const [form, setForm] = useState({ bank_account_id: '', payer_name: '', payer_bank: '', paid_on: new Date().toISOString().slice(0, 10), note: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = async (specsOverride = null) => {
    try {
      const params = specsOverride && specsOverride.length > 0
        ? { specialties: specsOverride.join(',') }
        : undefined;
      const res = await api.get('/subscription', { params });
      setData(res.data);
      if (!specsOverride) {
        setSelectedSpecs(res.data?.current_specialties || []);
      }
      const banksList = res.data?.banks || [];
      if (banksList.length > 0 && banksList[0]?.id) {
        setForm((prev) => ({ ...prev, bank_account_id: prev.bank_account_id || String(banksList[0].id) }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load subscription.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const toggleSpec = (key) => {
    let next;
    if (key === 'all') {
      next = ['all'];
    } else {
      const base = selectedSpecs.filter((k) => k !== 'all');
      if (base.includes(key)) {
        if (base.length === 1) return; // keep at least one specialty
        next = base.filter((k) => k !== key);
      } else {
        next = [...base, key];
      }
      if (next.length === INDIVIDUAL_SPECIALTIES.length) {
        next = ['all'];
      }
    }
    setSelectedSpecs(next);
    load(next);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setSubmitting(true);
    try {
      const payload = {
        ...form,
        plan_key: selected,
        specialties: selectedSpecs,
      };
      if (!payload.bank_account_id) delete payload.bank_account_id;
      const res = await api.post('/subscription/payments', payload);
      setSuccess(`Payment submitted (ref ${res.data.reference}). Access and any added specialties are unlocked as soon as we confirm the transfer.`);
      setForm({ ...form, payer_name: '', payer_bank: '', note: '' });
      load(selectedSpecs);
    } catch (err) {
      const v = err.response?.data?.errors;
      setError(v ? Object.values(v).flat()[0] : err.response?.data?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-center py-5"><div className="spinner-border text-primary" /></div>;
  if (!data) return <div className="alert alert-danger">{error || 'Unavailable'}</div>;

  const st = stateStyle[data.state] || stateStyle.trial;
  const plan = data.plans.find((p) => p.key === selected);
  const hasPending = data.payments.some((p) => p.status === 'pending');
  const banksList = Array.isArray(data.banks) && data.banks.length > 0 ? data.banks : (data.bank ? [data.bank] : []);
  const currentSpecs = data.current_specialties || [];
  const isUpgradingPackage = !sameSpecs(currentSpecs, selectedSpecs);

  return (
    <div className="container-fluid">
      <div className="mb-4">
        <h1 className="h4 fw-bold mb-1">Subscription &amp; Billing</h1>
        <p className="text-muted small mb-0">
          Current package: <strong>{formatSpecialtiesLabel(currentSpecs)}</strong>. Choose one specialty or combine multiple specialties (e.g. Pharmacy + Dental) on one payment.
        </p>
      </div>

      <div className={`alert alert-${st.cls} d-flex flex-wrap justify-content-between align-items-center gap-2`}>
        <div>
          <strong>{st.text}</strong>
          {data.ends_at && <> &middot; {data.state === 'expired' ? 'ended' : 'ends'} {new Date(data.ends_at).toLocaleDateString()}</>}
        </div>
        {data.state !== 'expired' && data.state !== 'suspended' && (
          <span className="badge bg-light text-dark">{data.days_remaining} days left</span>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Package Specialty Bundling */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h6 className="fw-bold mb-0"><i className="bi bi-boxes me-2 text-primary" />Package Specialties</h6>
            <small className="text-muted">Combine specialties together for one combined subscription payment.</small>
          </div>
          {data.bundle_discount_percent > 0 && selectedSpecs.length > 1 && (
            <span className="badge bg-success">{data.bundle_discount_percent}% bundle discount applied</span>
          )}
        </div>
        <div className="card-body">
          <div className="d-flex flex-wrap gap-2">
            {SPECIALTIES.map((spec) => {
              const checked = selectedSpecs.includes(spec.key);
              return (
                <button
                  key={spec.key}
                  type="button"
                  onClick={() => toggleSpec(spec.key)}
                  className={`btn btn-sm ${checked ? 'btn-primary' : 'btn-outline-secondary'}`}
                  aria-pressed={checked}
                >
                  <i className={`bi ${checked ? 'bi-check-circle-fill' : spec.icon} me-1`} />
                  {spec.shortLabel}
                </button>
              );
            })}
          </div>
          {isUpgradingPackage && (
            <div className="alert alert-info py-2 small mt-3 mb-0">
              <i className="bi bi-info-circle me-1" />
              Upgrading package from <strong>{formatSpecialtiesLabel(currentSpecs)}</strong> to <strong>{formatSpecialtiesLabel(selectedSpecs)}</strong>. New specialties are unlocked immediately once your bank transfer is confirmed.
            </div>
          )}
        </div>
      </div>

      <div className="row g-3 mb-4">
        {data.plans.map((p) => (
          <div className="col-6 col-lg-3" key={p.key}>
            <button
              type="button"
              onClick={() => setSelected(p.key)}
              className={`card h-100 w-100 text-start border-2 p-3 ${selected === p.key ? 'border-primary bg-primary bg-opacity-10' : 'border-light-subtle'}`}
              aria-pressed={selected === p.key}
            >
              <div className="d-flex justify-content-between align-items-start gap-1">
                <span className="fw-bold">{p.label}</span>
                <div className="d-flex gap-1 flex-wrap justify-content-end">
                  {p.price_source === 'client_custom' && <span className="badge bg-info text-dark">Custom rate</span>}
                  {p.price_source === 'bundle' && <span className="badge bg-primary">Bundle</span>}
                  {p.key === 'annual' && <span className="badge bg-success">Best value</span>}
                </div>
              </div>
              <div className="fs-4 fw-bold mt-2">{money(p.price, p.currency)}</div>
              <small className="text-muted">{money(p.per_month, p.currency)} / month</small>
              {p.savings > 0 && <small className="text-success mt-1">Save {money(p.savings, p.currency)}</small>}
            </button>
          </div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-semibold"><i className="bi bi-bank me-2" />Pay by bank transfer</div>
            <div className="card-body">
              <div className="mb-3">
                <div className="small text-muted">Package: <strong>{formatSpecialtiesLabel(selectedSpecs)}</strong></div>
                <span className="small text-muted">Amount to transfer: </span>
                <strong className="text-primary fs-5">{money(plan?.price, data.currency)}</strong>
              </div>
              {banksList.map((b, idx) => (
                <div key={b.id || idx} className={`border rounded p-3 mb-2 ${b.is_default ? 'border-primary bg-primary bg-opacity-10' : 'bg-body-tertiary'}`}>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <strong>{b.bank_name}</strong>
                    {b.is_default && <span className="badge bg-primary">Default</span>}
                  </div>
                  <div className="small">{b.account_name}</div>
                  <div className="fw-bold fs-6 font-monospace">{b.account_number}</div>
                  {b.instructions && <div className="small text-muted mt-1">{b.instructions}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-semibold"><i className="bi bi-check2-circle me-2" />I have paid &mdash; notify us</div>
            <form className="card-body" onSubmit={submit}>
              <div className="row g-3">
                {banksList.some((b) => b.id) && (
                  <div className="col-12">
                    <label className="form-label" htmlFor="bank_account_id">Paid into bank account</label>
                    <select
                      id="bank_account_id"
                      className="form-select"
                      value={form.bank_account_id}
                      onChange={(e) => setForm({ ...form, bank_account_id: e.target.value })}
                    >
                      {banksList.filter((b) => b.id).map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.bank_name} — {b.account_number} ({b.account_name})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="col-md-6">
                  <label className="form-label" htmlFor="payer_name">Name on transfer *</label>
                  <input id="payer_name" className="form-control" value={form.payer_name} onChange={(e) => setForm({ ...form, payer_name: e.target.value })} required />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="payer_bank">Your bank</label>
                  <input id="payer_bank" className="form-control" value={form.payer_bank} onChange={(e) => setForm({ ...form, payer_bank: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="paid_on">Date paid *</label>
                  <input id="paid_on" type="date" className="form-control" max={new Date().toISOString().slice(0, 10)} value={form.paid_on} onChange={(e) => setForm({ ...form, paid_on: e.target.value })} required />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Plan &amp; Package</label>
                  <input className="form-control" value={`${plan?.label} — ${money(plan?.price, data.currency)}`} disabled />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="note">Transaction reference / note</label>
                  <textarea id="note" rows={2} className="form-control" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                </div>
              </div>
              <button className="btn btn-primary mt-3" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit payment'}
              </button>
              {hasPending && <span className="ms-3 small text-muted">You have a payment awaiting confirmation.</span>}
            </form>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm mt-4">
        <div className="card-header bg-white fw-semibold">Payment history</div>
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light"><tr><th>Reference</th><th>Package &amp; Plan</th><th>Amount</th><th>Paid on</th><th>Status</th></tr></thead>
            <tbody>
              {data.payments.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-4">No payments yet</td></tr>}
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td className="small fw-semibold">{p.reference}</td>
                  <td>
                    <div>{data.plans.find((x) => x.key === p.plan_key)?.label || p.plan_key}</div>
                    {Array.isArray(p.selected_specialties) && p.selected_specialties.length > 0 && (
                      <div className="small text-muted">{formatSpecialtiesLabel(p.selected_specialties)}</div>
                    )}
                  </td>
                  <td>{money(p.amount, p.currency)}</td>
                  <td>{p.paid_on ? new Date(p.paid_on).toLocaleDateString() : '—'}</td>
                  <td><span className={`badge bg-${payBadge[p.status]} text-uppercase`}>{p.status}</span>{p.review_note && <div className="small text-muted">{p.review_note}</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
