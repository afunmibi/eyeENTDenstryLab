import React, { useEffect, useState } from 'react';
import api from '../services/api';
import BankAccountsManager from '../components/BankAccountsManager';

export default function SuperAdminSettings() {
  const [form, setForm] = useState({
    platform_name: '',
    platform_tagline: '',
    support_email: '',
    support_phone: '',
    company_address: '',
    allow_self_registration: true,
    maintenance_notice: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/super-admin/settings');
      const d = res.data || {};
      setForm({
        platform_name: d.platform_name || '',
        platform_tagline: d.platform_tagline || '',
        support_email: d.support_email || '',
        support_phone: d.support_phone || '',
        company_address: d.company_address || '',
        allow_self_registration: d.allow_self_registration !== false,
        maintenance_notice: d.maintenance_notice || '',
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load global settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api.put('/super-admin/settings', form);
      setSuccess('Global platform settings saved. Updates are now live across the platform and landing page.');
    } catch (err) {
      const v = err.response?.data?.errors;
      setError(v ? Object.values(v).flat()[0] : (err.response?.data?.message || 'Failed to save global settings.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-5"><div className="spinner-border text-primary" /></div>;
  }

  return (
    <div className="container-fluid">
      <div className="mb-4">
        <h1 className="h4 fw-bold mb-0"><i className="bi bi-sliders me-2 text-primary" />Global Platform Settings</h1>
        <p className="text-muted small mb-0">These settings apply globally to your entire SaaS platform (brand, registration, support &amp; platform banks).</p>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSave} className="mb-4">
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
            <h6 className="fw-bold mb-0"><i className="bi bi-globe me-2 text-primary" />Platform Branding &amp; Access</h6>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save Global Settings'}
            </button>
          </div>
          <div className="card-body">
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Platform Brand Name *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.platform_name}
                  onChange={(e) => setForm({ ...form, platform_name: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Support Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={form.support_email}
                  onChange={(e) => setForm({ ...form, support_email: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Support Phone</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.support_phone}
                  onChange={(e) => setForm({ ...form, support_phone: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Company Address</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.company_address}
                  onChange={(e) => setForm({ ...form, company_address: e.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="form-label">Platform Tagline</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.platform_tagline}
                  onChange={(e) => setForm({ ...form, platform_tagline: e.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="form-label">Global Notice / Banner Message (optional)</label>
                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Optional maintenance or announcement message"
                  value={form.maintenance_notice}
                  onChange={(e) => setForm({ ...form, maintenance_notice: e.target.value })}
                />
              </div>
              <div className="col-12">
                <div className="form-check form-switch">
                  <input
                    id="allowSelfReg"
                    type="checkbox"
                    className="form-check-input"
                    checked={form.allow_self_registration}
                    onChange={(e) => setForm({ ...form, allow_self_registration: e.target.checked })}
                  />
                  <label className="form-check-label fw-semibold" htmlFor="allowSelfReg">
                    Allow public clinic self-registration (/register)
                  </label>
                </div>
                <small className="text-muted">Turn this off if you want to onboard clinics manually from the Super Admin Console only.</small>
              </div>
            </div>
          </div>
        </div>
      </form>

      <BankAccountsManager
        endpoint="/super-admin/banks"
        title="Platform Receiving Bank Accounts"
        subtitle="Create and manage bank accounts where clinics pay their SaaS subscription fees."
      />
    </div>
  );
}
