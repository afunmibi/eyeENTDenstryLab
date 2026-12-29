import React, { useEffect, useState } from 'react';
import api from '../services/api';

const CATEGORIES = [
  'consultation',
  'procedure',
  'dental',
  'eye',
  'ent',
  'laboratory',
  'pharmacy',
  'radiology',
  'other',
];

export default function ServicePrices() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [draftPrices, setDraftPrices] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: '',
    category: 'consultation',
    price: '',
    description: '',
    is_active: true,
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/service-prices', {
        params: {
          search: search || undefined,
          category: categoryFilter !== 'all' ? categoryFilter : undefined,
        },
      });
      const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
      setItems(list);
      const drafts = {};
      list.forEach((item) => {
        drafts[item.id] = item.price;
      });
      setDraftPrices(drafts);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load service prices.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, categoryFilter]);

  const handleQuickSave = async (item) => {
    const newPrice = draftPrices[item.id];
    if (newPrice === '' || isNaN(Number(newPrice)) || Number(newPrice) < 0) {
      alert('Please enter a valid non-negative price.');
      return;
    }
    setSavingId(item.id);
    try {
      await api.put(`/service-prices/${item.id}`, { price: Number(newPrice) });
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update price.');
    } finally {
      setSavingId(null);
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', code: '', category: 'consultation', price: '', description: '', is_active: true });
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditing(item.id);
    setForm({
      name: item.name || '',
      code: item.code || '',
      category: item.category || 'consultation',
      price: item.price ?? '',
      description: item.description || '',
      is_active: item.is_active !== false,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = { ...form, price: Number(form.price) };
      if (editing) {
        await api.put(`/service-prices/${editing}`, payload);
      } else {
        await api.post('/service-prices', payload);
      }
      setShowModal(false);
      load();
    } catch (err) {
      const v = err.response?.data?.errors;
      alert(v ? Object.values(v).flat()[0] : (err.response?.data?.message || 'Failed to save service price.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item) => {
    if (!confirm(`Delete "${item.name}" from your price list?`)) return;
    try {
      await api.delete(`/service-prices/${item.id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete service price.');
    }
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h4 fw-bold mb-0"><i className="bi bi-tags me-2 text-primary" />Service &amp; Tariff Prices</h1>
          <p className="text-muted small mb-0">Manage your clinic&apos;s consultation, procedure, and treatment prices in Naira (₦). Select them directly when creating invoices.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openAdd}>
          <i className="bi bi-plus-lg me-1" />Add Service / Tariff
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3 d-flex flex-wrap gap-2 justify-content-between align-items-center">
          <input
            type="search"
            className="form-control form-control-sm"
            style={{ maxWidth: 280 }}
            placeholder="Search service name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-select form-select-sm w-auto"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
            ))}
          </select>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Code</th>
                <th>Service / Item</th>
                <th>Category</th>
                <th style={{ width: 220 }}>Price (₦)</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="text-center py-4"><div className="spinner-border spinner-border-sm text-primary" /></td></tr>
              )}
              {!loading && items.length === 0 && (
                <tr><td colSpan={6} className="text-center text-muted py-4">No service prices yet. Click &ldquo;Add Service / Tariff&rdquo; to set your prices.</td></tr>
              )}
              {!loading && items.map((item) => {
                const changed = String(draftPrices[item.id] ?? '') !== String(item.price ?? '');
                return (
                  <tr key={item.id}>
                    <td className="small text-muted">{item.code || '—'}</td>
                    <td>
                      <div className="fw-semibold">{item.name}</div>
                      {item.description && <small className="text-muted">{item.description}</small>}
                    </td>
                    <td>
                      <span className="badge bg-secondary-subtle text-secondary text-capitalize">{item.category}</span>
                    </td>
                    <td>
                      <div className="input-group input-group-sm">
                        <span className="input-group-text">₦</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="form-control"
                          value={draftPrices[item.id] ?? ''}
                          onChange={(e) => setDraftPrices({ ...draftPrices, [item.id]: e.target.value })}
                          aria-label={`Price for ${item.name}`}
                        />
                        <button
                          type="button"
                          className={`btn ${changed ? 'btn-success' : 'btn-outline-secondary'}`}
                          onClick={() => handleQuickSave(item)}
                          disabled={savingId === item.id || !changed}
                          title="Save price"
                        >
                          {savingId === item.id ? '…' : 'Save'}
                        </button>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${item.is_active ? 'bg-success' : 'bg-secondary'}`}>
                        {item.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-outline-warning me-1" onClick={() => openEdit(item)} title="Edit">
                        <i className="bi bi-pencil" />
                      </button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(item)} title="Delete">
                        <i className="bi bi-trash" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 className="modal-title">{editing ? 'Edit Service Price' : 'Add Service / Tariff'}</h5>
                  <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">Service Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. General Consultation, Tooth Extraction"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label">Category</label>
                      <select
                        className="form-select"
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Code (optional)</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Auto if blank"
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Price (₦) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control"
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Description</label>
                    <textarea
                      rows={2}
                      className="form-control"
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>
                  <div className="form-check">
                    <input
                      id="srvActive"
                      type="checkbox"
                      className="form-check-input"
                      checked={form.is_active}
                      onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    />
                    <label className="form-check-label" htmlFor="srvActive">Active (available in billing)</label>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : (editing ? 'Update' : 'Save')}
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
