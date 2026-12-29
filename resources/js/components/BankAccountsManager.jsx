import React, { useEffect, useState } from 'react';
import api from '../services/api';

const EMPTY_FORM = {
  bank_name: '',
  account_name: '',
  account_number: '',
  account_type: 'Current',
  sort_code: '',
  instructions: '',
  is_default: false,
  is_active: true,
};

export default function BankAccountsManager({ endpoint, title, subtitle }) {
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(endpoint);
      setBanks(Array.isArray(res.data) ? res.data : (res.data?.data || []));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load bank accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [endpoint]);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, is_default: banks.length === 0 });
    setShowModal(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({
      bank_name: b.bank_name || '',
      account_name: b.account_name || '',
      account_number: b.account_number || '',
      account_type: b.account_type || '',
      sort_code: b.sort_code || '',
      instructions: b.instructions || '',
      is_default: Boolean(b.is_default),
      is_active: b.is_active !== false,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing) {
        await api.put(`${endpoint}/${editing.id}`, form);
      } else {
        await api.post(endpoint, form);
      }
      setShowModal(false);
      load();
    } catch (err) {
      const v = err.response?.data?.errors;
      alert(v ? Object.values(v).flat()[0] : (err.response?.data?.message || 'Failed to save bank account.'));
    } finally {
      setSubmitting(false);
    }
  };

  const setDefault = async (b) => {
    try {
      await api.put(`${endpoint}/${b.id}`, { is_default: true });
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to set default bank.');
    }
  };

  const toggleActive = async (b) => {
    try {
      await api.put(`${endpoint}/${b.id}`, { is_active: !b.is_active });
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update bank status.');
    }
  };

  const handleDelete = async (b) => {
    if (!confirm(`Delete bank account "${b.bank_name} — ${b.account_number}"?`)) return;
    try {
      await api.delete(`${endpoint}/${b.id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete bank account.');
    }
  };

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h6 className="fw-bold mb-0"><i className="bi bi-bank me-2 text-primary" />{title}</h6>
          {subtitle && <small className="text-muted">{subtitle}</small>}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}>
          <i className="bi bi-plus-lg me-1" />Add Bank Account
        </button>
      </div>

      <div className="card-body p-0">
        {error && <div className="alert alert-danger m-3">{error}</div>}
        {loading ? (
          <div className="text-center py-4"><div className="spinner-border spinner-border-sm text-primary" /></div>
        ) : banks.length === 0 ? (
          <p className="text-muted text-center py-4 mb-0">
            No bank accounts added yet. Click &ldquo;Add Bank Account&rdquo; to create one.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Bank</th>
                  <th>Account Name</th>
                  <th>Account Number</th>
                  <th>Type / Sort Code</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {banks.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="fw-semibold">{b.bank_name}</div>
                      {b.instructions && <small className="text-muted">{b.instructions}</small>}
                    </td>
                    <td>{b.account_name}</td>
                    <td className="fw-bold font-monospace">{b.account_number}</td>
                    <td className="small text-muted">
                      {b.account_type || '—'}
                      {b.sort_code ? ` / ${b.sort_code}` : ''}
                    </td>
                    <td>
                      {b.is_default && <span className="badge bg-primary me-1">Default</span>}
                      <span className={`badge ${b.is_active ? 'bg-success' : 'bg-secondary'}`}>
                        {b.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="btn-group btn-group-sm">
                        {!b.is_default && (
                          <button type="button" className="btn btn-outline-primary" onClick={() => setDefault(b)} title="Set as Default">
                            Default
                          </button>
                        )}
                        <button type="button" className="btn btn-outline-secondary" onClick={() => toggleActive(b)} title={b.is_active ? 'Deactivate' : 'Activate'}>
                          <i className={`bi ${b.is_active ? 'bi-pause-circle' : 'bi-play-circle'}`} />
                        </button>
                        <button type="button" className="btn btn-outline-warning" onClick={() => openEdit(b)} title="Edit">
                          <i className="bi bi-pencil" />
                        </button>
                        <button type="button" className="btn btn-outline-danger" onClick={() => handleDelete(b)} title="Delete">
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 className="modal-title">{editing ? 'Edit Bank Account' : 'Add Bank Account'}</h5>
                  <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">Bank Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. GTBank, Access Bank, Zenith Bank"
                      value={form.bank_name}
                      onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Account Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.account_name}
                      onChange={(e) => setForm({ ...form, account_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label">Account Number *</label>
                      <input
                        type="text"
                        className="form-control font-monospace"
                        value={form.account_number}
                        onChange={(e) => setForm({ ...form, account_number: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Account Type</label>
                      <select
                        className="form-select"
                        value={form.account_type}
                        onChange={(e) => setForm({ ...form, account_type: e.target.value })}
                      >
                        <option value="">Select type</option>
                        <option value="Current">Current</option>
                        <option value="Savings">Savings</option>
                        <option value="Corporate">Corporate</option>
                      </select>
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Sort Code / Branch Code (optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.sort_code}
                      onChange={(e) => setForm({ ...form, sort_code: e.target.value })}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Transfer Instructions (optional)</label>
                    <textarea
                      rows={2}
                      className="form-control"
                      placeholder="e.g. Use invoice or reference number as transfer narration."
                      value={form.instructions}
                      onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                    />
                  </div>
                  <div className="d-flex gap-4">
                    <div className="form-check">
                      <input
                        id="bankDefault"
                        type="checkbox"
                        className="form-check-input"
                        checked={form.is_default}
                        onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                      />
                      <label className="form-check-label" htmlFor="bankDefault">Default account</label>
                    </div>
                    <div className="form-check">
                      <input
                        id="bankActive"
                        type="checkbox"
                        className="form-check-input"
                        checked={form.is_active}
                        onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      />
                      <label className="form-check-label" htmlFor="bankActive">Active</label>
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : (editing ? 'Update Account' : 'Create Account')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
