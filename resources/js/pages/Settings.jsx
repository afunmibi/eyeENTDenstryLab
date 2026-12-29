import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import BankAccountsManager from '../components/BankAccountsManager';

export default function Settings() {
  const { user } = useAuth();
  const [tab, setTab] = useState('profile');
  const [form, setForm] = useState({
    clinic_name: '',
    clinic_email: '',
    clinic_phone: '',
    clinic_address: '',
    working_hours: '',
    appointment_slot_minutes: '30',
    invoice_prefix: 'INV',
    tax_rate: '0',
    receipt_footer: '',
    show_bank_on_invoice: '1',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/settings');
      const d = res.data || {};
      setForm({
        clinic_name: d.clinic_name || '',
        clinic_email: d.clinic_email || '',
        clinic_phone: d.clinic_phone || '',
        clinic_address: d.clinic_address || '',
        working_hours: d.working_hours || '',
        appointment_slot_minutes: String(d.appointment_slot_minutes ?? '30'),
        invoice_prefix: d.invoice_prefix || 'INV',
        tax_rate: String(d.tax_rate ?? '0'),
        receipt_footer: d.receipt_footer || '',
        show_bank_on_invoice: d.show_bank_on_invoice === '0' || d.show_bank_on_invoice === false ? '0' : '1',
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Error loading clinic settings.');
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
      await api.put('/settings', form);
      setSuccess('Your clinic settings have been saved. Changes apply only to your account.');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save clinic settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container-fluid">
      <div className="mb-4">
        <h1 className="h4 fw-bold mb-0">
          <i className="bi bi-gear me-2 text-primary" />
          Clinic Settings{user?.tenant?.name ? ` — ${user.tenant.name}` : ''}
        </h1>
        <p className="text-muted small mb-0">
          These settings and bank accounts are private and particular to your clinic account only.
        </p>
      </div>

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'profile' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('profile')}
          >
            <i className="bi bi-building me-1" />Clinic Profile &amp; Billing
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'banks' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('banks')}
          >
            <i className="bi bi-bank me-1" />Clinic Bank Accounts
          </button>
        </li>
      </ul>

      {tab === 'profile' && (
        loading ? (
          <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
        ) : (
          <form onSubmit={handleSave}>
            {error && <div className="alert alert-danger">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                <h6 className="fw-bold mb-0"><i className="bi bi-sliders me-2 text-primary" />Clinic Profile &amp; Preferences</h6>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">Clinic / Facility Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.clinic_name}
                      onChange={(e) => setForm({ ...form, clinic_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Clinic Email</label>
                    <input
                      type="email"
                      className="form-control"
                      value={form.clinic_email}
                      onChange={(e) => setForm({ ...form, clinic_email: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Clinic Phone</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.clinic_phone}
                      onChange={(e) => setForm({ ...form, clinic_phone: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Clinic Address</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.clinic_address}
                      onChange={(e) => setForm({ ...form, clinic_address: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Working Hours</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.working_hours}
                      onChange={(e) => setForm({ ...form, working_hours: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Default Appointment Slot (minutes)</label>
                    <input
                      type="number"
                      min="5"
                      max="240"
                      className="form-control"
                      value={form.appointment_slot_minutes}
                      onChange={(e) => setForm({ ...form, appointment_slot_minutes: e.target.value })}
                    />
                  </div>
                  <div className="col-12"><hr className="my-1" /><small className="text-muted fw-semibold text-uppercase">Invoice &amp; Receipt Preferences</small></div>
                  <div className="col-md-4">
                    <label className="form-label">Invoice Prefix</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.invoice_prefix}
                      onChange={(e) => setForm({ ...form, invoice_prefix: e.target.value })}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Default Tax Rate (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      className="form-control"
                      value={form.tax_rate}
                      onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
                    />
                  </div>
                  <div className="col-md-4 d-flex align-items-end">
                    <div className="form-check form-switch mb-2">
                      <input
                        id="showBankInv"
                        type="checkbox"
                        className="form-check-input"
                        checked={form.show_bank_on_invoice === '1'}
                        onChange={(e) => setForm({ ...form, show_bank_on_invoice: e.target.checked ? '1' : '0' })}
                      />
                      <label className="form-check-label" htmlFor="showBankInv">Show clinic bank on invoices</label>
                    </div>
                  </div>
                  <div className="col-12">
                    <label className="form-label">Receipt / Invoice Footer Note</label>
                    <textarea
                      rows={2}
                      className="form-control"
                      value={form.receipt_footer}
                      onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </form>
        )
      )}

      {tab === 'banks' && (
        <BankAccountsManager
          endpoint="/banks"
          title="Clinic Bank Accounts"
          subtitle="Bank accounts particular to your clinic for receiving patient transfers and invoice payments."
        />
      )}
    </div>
  );
}
