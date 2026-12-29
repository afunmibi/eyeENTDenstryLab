import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { SPECIALTIES } from '../config/specialties';
import BankAccountsManager from '../components/BankAccountsManager';

const PLAN_META = [
  { key: 'monthly', label: '1 Month', months: 1 },
  { key: 'quarterly', label: '3 Months', months: 3 },
  { key: 'biannual', label: '6 Months', months: 6 },
  { key: 'annual', label: '12 Months', months: 12 },
];

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export default function SuperAdminPricing() {
  const [plans, setPlans] = useState({ monthly: 0, quarterly: 0, biannual: 0, annual: 0 });
  const [specialtyPrices, setSpecialtyPrices] = useState({});
  const [bundleDiscount, setBundleDiscount] = useState(0);
  const [trialDays, setTrialDays] = useState(14);
  const [bank, setBank] = useState({
    bank_name: '',
    account_name: '',
    account_number: '',
    instructions: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showOverrides, setShowOverrides] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/super-admin/pricing');
      const d = res.data || {};
      setPlans({
        monthly: d.plans?.monthly ?? 50000,
        quarterly: d.plans?.quarterly ?? 135000,
        biannual: d.plans?.biannual ?? 255000,
        annual: d.plans?.annual ?? 480000,
      });
      setSpecialtyPrices(d.specialty_prices || {});
      setBundleDiscount(d.bundle_discount_percent ?? 0);
      setTrialDays(d.trial_days ?? 14);
      setBank({
        bank_name: d.bank?.bank_name ?? '',
        account_name: d.bank?.account_name ?? '',
        account_number: d.bank?.account_number ?? '',
        instructions: d.bank?.instructions ?? '',
      });
      if (d.specialty_prices && Object.keys(d.specialty_prices).length > 0) {
        setShowOverrides(true);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load pricing settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateOverride = (specKey, planKey, value) => {
    setSpecialtyPrices((prev) => {
      const currentRow = { ...(prev[specKey] || {}) };
      if (value === '') {
        delete currentRow[planKey];
      } else {
        currentRow[planKey] = value;
      }
      const next = { ...prev };
      if (Object.keys(currentRow).length === 0) {
        delete next[specKey];
      } else {
        next[specKey] = currentRow;
      }
      return next;
    });
  };

  const clearOverride = (specKey) => {
    setSpecialtyPrices((prev) => {
      const next = { ...prev };
      delete next[specKey];
      return next;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        plans: {
          monthly: Number(plans.monthly),
          quarterly: Number(plans.quarterly),
          biannual: Number(plans.biannual),
          annual: Number(plans.annual),
        },
        specialty_prices: specialtyPrices,
        bundle_discount_percent: Number(bundleDiscount) || 0,
        trial_days: Number(trialDays),
        bank,
      };
      await api.put('/super-admin/pricing', payload);
      setSuccess('Pricing and bank details saved! Updated prices are now live on the landing page, API, and clinic billing pages.');
      await load();
    } catch (err) {
      const v = err.response?.data?.errors;
      setError(v ? Object.values(v).flat()[0] : (err.response?.data?.message || 'Failed to save pricing.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-5"><div className="spinner-border text-primary" /></div>;
  }

  const monthlyBase = Number(plans.monthly) || 0;

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h4 fw-bold mb-0"><i className="bi bi-tags me-2 text-primary" />Subscription Pricing &amp; Bank Accounts</h1>
          <p className="text-muted small mb-0">Adjust your SaaS plan prices in Naira (₦), specialty overrides, trial duration, and receiving bank accounts live.</p>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSave}>
        {/* Standard Plan Prices */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <h6 className="fw-bold mb-0"><i className="bi bi-currency-exchange me-2 text-success" />Standard Subscription Prices (₦)</h6>
            <div className="d-flex flex-wrap align-items-center gap-3">
              <div className="d-flex align-items-center gap-2">
                <label htmlFor="bundle_discount" className="small text-muted mb-0">Bundle Discount (%):</label>
                <input
                  id="bundle_discount"
                  type="number"
                  min="0"
                  max="90"
                  step="0.5"
                  className="form-control form-control-sm"
                  style={{ width: 85 }}
                  value={bundleDiscount}
                  onChange={(e) => setBundleDiscount(e.target.value)}
                />
              </div>
              <div className="d-flex align-items-center gap-2">
                <label htmlFor="trial_days" className="small text-muted mb-0">Free Trial Days:</label>
                <input
                  id="trial_days"
                  type="number"
                  min="0"
                  max="365"
                  className="form-control form-control-sm"
                  style={{ width: 85 }}
                  value={trialDays}
                  onChange={(e) => setTrialDays(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>
          <div className="card-body">
            <div className="row g-3">
              {PLAN_META.map((p) => {
                const price = Number(plans[p.key]) || 0;
                const perMonth = price / p.months;
                const savings = Math.max(0, monthlyBase * p.months - price);
                return (
                  <div className="col-12 col-sm-6 col-lg-3" key={p.key}>
                    <div className="border rounded p-3 h-100 bg-body-tertiary">
                      <label htmlFor={`plan_${p.key}`} className="form-label fw-bold mb-2">
                        {p.label}
                      </label>
                      <div className="input-group mb-2">
                        <span className="input-group-text">₦</span>
                        <input
                          id={`plan_${p.key}`}
                          type="number"
                          min="0"
                          step="1"
                          className="form-control fw-semibold"
                          value={plans[p.key]}
                          onChange={(e) => setPlans({ ...plans, [p.key]: e.target.value })}
                          required
                        />
                      </div>
                      <div className="small text-muted">{fmtNaira(perMonth)} / month</div>
                      {savings > 0 && (
                        <div className="small text-success fw-semibold">Save {fmtNaira(savings)}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Custom Per-Specialty Pricing Overrides */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
            <div>
              <h6 className="fw-bold mb-0"><i className="bi bi-sliders me-2 text-warning" />Custom Pricing per Specialty (Optional)</h6>
              <small className="text-muted">Leave any field blank to use the standard price above.</small>
            </div>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setShowOverrides(!showOverrides)}
            >
              {showOverrides ? 'Hide Table' : 'Show Specialty Overrides'}
            </button>
          </div>
          {showOverrides && (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Specialty</th>
                    <th>1 Month (₦)</th>
                    <th>3 Months (₦)</th>
                    <th>6 Months (₦)</th>
                    <th>12 Months (₦)</th>
                    <th className="text-end">Reset</th>
                  </tr>
                </thead>
                <tbody>
                  {SPECIALTIES.map((spec) => {
                    const row = specialtyPrices[spec.key] || {};
                    const hasAny = Object.keys(row).length > 0;
                    return (
                      <tr key={spec.key}>
                        <td className="fw-semibold text-nowrap">
                          <i className={`bi ${spec.icon} me-2 text-primary`} />
                          {spec.shortLabel}
                        </td>
                        {PLAN_META.map((p) => (
                          <td key={p.key} style={{ minWidth: 130 }}>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              className="form-control form-control-sm"
                              placeholder={`${plans[p.key]}`}
                              value={row[p.key] ?? ''}
                              onChange={(e) => updateOverride(spec.key, p.key, e.target.value)}
                            />
                          </td>
                        ))}
                        <td className="text-end">
                          {hasAny && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => clearOverride(spec.key)}
                            >
                              Clear
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="d-flex justify-content-end mb-4">
          <button type="submit" className="btn btn-primary px-4" disabled={saving}>
            {saving ? (
              <><span className="spinner-border spinner-border-sm me-2" />Saving Changes...</>
            ) : (
              <><i className="bi bi-check-lg me-2" />Save Pricing</>
            )}
          </button>
        </div>
      </form>

      <BankAccountsManager
        endpoint="/super-admin/banks"
        title="Platform Receiving Bank Accounts"
        subtitle="Create and manage multiple bank accounts clinics can pay their subscription into."
      />
    </div>
  );
}
