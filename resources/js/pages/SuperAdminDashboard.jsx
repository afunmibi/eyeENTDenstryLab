import React, { useState, useEffect } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';
import {
  SPECIALTIES,
  INDIVIDUAL_SPECIALTIES,
  getSpecialtyMeta,
  normalizeSpecialties,
} from '../config/specialties';

const statusBadge = {
  active: 'bg-success',
  trial: 'bg-info text-dark',
  suspended: 'bg-danger',
};

const planBadge = {
  free: 'bg-secondary',
  starter: 'bg-primary',
  pro: 'bg-warning text-dark',
  enterprise: 'bg-dark',
};

export default function SuperAdminDashboard() {
  const [overview, setOverview] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({
    name: '',
    specialty: 'all',
    specialties: ['all'],
    email: '',
    phone: '',
    plan: 'starter',
    status: 'active',
    custom_prices: { monthly: '', quarterly: '', biannual: '', annual: '' },
    admin_name: '',
    admin_email: '',
    admin_password: '',
  });

  const [editForm, setEditForm] = useState({
    name: '',
    specialty: 'all',
    specialties: ['all'],
    plan: 'starter',
    status: 'active',
    max_users: 20,
    max_patients: 2000,
    custom_prices: { monthly: '', quarterly: '', biannual: '', annual: '' },
  });

  const toggleFormSpec = (setter, key) => {
    setter((prev) => {
      if (key === 'all') return { ...prev, specialty: 'all', specialties: ['all'] };
      const base = (prev.specialties || []).filter((k) => k !== 'all');
      let next = base.includes(key) ? base.filter((k) => k !== key) : [...base, key];
      if (next.length === 0) next = [key];
      if (next.length === INDIVIDUAL_SPECIALTIES.length) next = ['all'];
      return { ...prev, specialty: next[0], specialties: next };
    });
  };

  const fetchAll = async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, tRes] = await Promise.all([
        api.get('/super-admin/overview'),
        api.get('/super-admin/tenants', {
          params: {
            search: search || undefined,
            status: statusFilter || undefined,
            plan: planFilter || undefined,
            specialty: specialtyFilter || undefined,
            page,
          },
        }),
      ]);
      setOverview(ovRes.data || {});
      const parsed = extractPagination(tRes.data);
      setTenants(parsed.items);
      setMeta(parsed.meta);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load Super Admin dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll(1);
  }, [search, statusFilter, planFilter, specialtyFilter]);

  const handleToggleStatus = async (tenant) => {
    const action = tenant.status === 'suspended' ? 'activate' : 'suspend';
    try {
      await api.post(`/super-admin/tenants/${tenant.id}/${action}`);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || `Failed to ${action} tenant.`);
    }
  };

  const handleCreateTenant = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/super-admin/tenants', createForm);
      setShowCreateModal(false);
      setCreateForm({
        name: '', specialty: 'all', specialties: ['all'], email: '', phone: '', plan: 'starter', status: 'active',
        custom_prices: { monthly: '', quarterly: '', biannual: '', annual: '' },
        admin_name: '', admin_email: '', admin_password: '',
      });
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create tenant.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (tenant) => {
    const cp = tenant.custom_prices || {};
    const specs = normalizeSpecialties(tenant.specialties, tenant.specialty || 'all');
    setEditingTenant(tenant);
    setEditForm({
      name: tenant.name,
      specialty: specs[0],
      specialties: specs,
      plan: tenant.plan,
      status: tenant.status,
      max_users: tenant.max_users,
      max_patients: tenant.max_patients,
      custom_prices: {
        monthly: cp.monthly ?? '',
        quarterly: cp.quarterly ?? '',
        biannual: cp.biannual ?? '',
        annual: cp.annual ?? '',
      },
    });
  };

  const handleUpdateTenant = async (e) => {
    e.preventDefault();
    if (!editingTenant) return;
    setSubmitting(true);
    try {
      await api.put(`/super-admin/tenants/${editingTenant.id}`, editForm);
      setEditingTenant(null);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update tenant.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTenant = async (tenant) => {
    if (!confirm(`Permanently delete "${tenant.name}" and ALL its clinic data?`)) return;
    try {
      await api.delete(`/super-admin/tenants/${tenant.id}`);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete tenant.');
    }
  };

  const statCards = [
    { label: 'Total Clinics', value: overview?.total_tenants || 0, icon: 'bi-buildings', color: 'primary' },
    { label: 'Active Clinics', value: overview?.active_tenants || 0, icon: 'bi-check-circle', color: 'success' },
    { label: 'Trial Clinics', value: overview?.trial_tenants || 0, icon: 'bi-hourglass-split', color: 'info' },
    { label: 'Suspended', value: overview?.suspended_tenants || 0, icon: 'bi-slash-circle', color: 'danger' },
    { label: 'Total Staff Users', value: overview?.total_users || 0, icon: 'bi-people', color: 'secondary' },
    { label: 'Total Patients', value: overview?.total_patients || 0, icon: 'bi-heart-pulse', color: 'warning' },
  ];

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-shield-shaded me-2 text-primary" />Super Admin Console</h4>
          <p className="text-muted small mb-0">Manage SaaS clinic tenants, subscription plans, usage, and access</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <ExportButtons
            filename="clinic-tenants"
            title="SaaS Clinic Tenants Report"
            columns={[
              { header: 'Clinic Name', key: 'name' },
              { header: 'Email', key: 'email' },
              { header: 'Specialties', accessor: (t) => Array.isArray(t.specialties) ? t.specialties.join(', ') : (t.specialty || 'all') },
              { header: 'Plan', key: 'plan' },
              { header: 'Status', key: 'status' },
              { header: 'Users', key: 'users_count' },
              { header: 'Patients', key: 'patients_count' },
            ]}
            rows={tenants}
          />
          <button className="btn btn-primary btn-sm" onClick={() => setShowCreateModal(true)}>
            <i className="bi bi-plus-lg me-1" />New Clinic Tenant
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-3 mb-4">
        {statCards.map((c, idx) => (
          <div className="col-6 col-md-4 col-xl-2" key={idx}>
            <div className={`card border-0 shadow-sm bg-${c.color} bg-opacity-10 h-100`}>
              <div className="card-body text-center">
                <i className={`bi ${c.icon} text-${c.color}`} style={{ fontSize: '1.8rem' }} />
                <h5 className={`mt-2 mb-0 text-${c.color} fw-bold`}>{c.value.toLocaleString()}</h5>
                <small className="text-muted">{c.label}</small>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white border-bottom py-3">
          <div className="row g-2 align-items-center">
            <div className="col-12 col-md-4">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search clinics by name, slug, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-12 col-sm-4 col-md-3">
              <select className="form-select form-select-sm" value={specialtyFilter} onChange={(e) => setSpecialtyFilter(e.target.value)}>
                <option value="">All Specialties</option>
                {SPECIALTIES.map((s) => (
                  <option key={s.key} value={s.key}>{s.shortLabel}</option>
                ))}
              </select>
            </div>
            <div className="col-6 col-sm-4 col-md-2">
              <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="trial">Trial</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
            <div className="col-6 col-sm-4 col-md-3">
              <select className="form-select form-select-sm" value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
                <option value="">All Plans</option>
                <option value="free">Free</option>
                <option value="starter">Starter</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
          </div>
        </div>

        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
          ) : tenants.length === 0 ? (
            <p className="text-muted text-center py-4 mb-0">No clinic tenants found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Clinic</th>
                    <th>Specialty</th>
                    <th>Plan</th>
                    <th>Status</th>
                    <th>Users</th>
                    <th>Patients</th>
                    <th>Visits</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tenants.map((t) => {
                    const rowSpecs = normalizeSpecialties(t.specialties, t.specialty || 'all');
                    return (
                    <tr key={t.id}>
                      <td>
                        <div className="fw-semibold">
                          {t.name}
                          {t.custom_prices && Object.keys(t.custom_prices).length > 0 && (
                            <span className="badge bg-info text-dark ms-2" style={{ fontSize: '0.68rem' }}>Custom Price</span>
                          )}
                        </div>
                        <small className="text-muted">{t.slug} &middot; {t.email || '—'}</small>
                      </td>
                      <td>
                        <div className="d-flex flex-wrap gap-1">
                          {rowSpecs.map((sk) => {
                            const specMeta = getSpecialtyMeta(sk);
                            return (
                              <span key={sk} className="badge bg-primary-subtle text-primary border border-primary-subtle">
                                <i className={`bi ${specMeta?.icon || 'bi-hospital'} me-1`} />
                                {specMeta?.shortLabel || sk}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td>
                        <span className={`badge text-uppercase ${planBadge[t.plan] || 'bg-secondary'}`}>{t.plan}</span>
                      </td>
                      <td>
                        <span className={`badge text-uppercase ${statusBadge[t.status] || 'bg-secondary'}`}>{t.status}</span>
                      </td>
                      <td>{t.users_count ?? 0} / {t.max_users}</td>
                      <td>{t.patients_count ?? 0} / {t.max_patients}</td>
                      <td>{t.visits_count ?? 0}</td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <button className="btn btn-outline-primary" onClick={() => openEditModal(t)} title="Edit Plan & Limits">
                            <i className="bi bi-pencil" />
                          </button>
                          <button
                            className={`btn ${t.status === 'suspended' ? 'btn-outline-success' : 'btn-outline-warning'}`}
                            onClick={() => handleToggleStatus(t)}
                            title={t.status === 'suspended' ? 'Activate Clinic' : 'Suspend Clinic'}
                          >
                            <i className={`bi ${t.status === 'suspended' ? 'bi-play-circle' : 'bi-pause-circle'}`} />
                          </button>
                          <button className="btn btn-outline-danger" onClick={() => handleDeleteTenant(t)} title="Delete Clinic">
                            <i className="bi bi-trash" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <Pagination meta={meta} onPageChange={(p) => fetchAll(p)} />
      </div>

      {/* Create Tenant Modal */}
      {showCreateModal && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex="-1">
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <form onSubmit={handleCreateTenant}>
                <div className="modal-header">
                  <h5 className="modal-title">Create New Clinic Tenant</h5>
                  <button type="button" className="btn-close" onClick={() => setShowCreateModal(false)} />
                </div>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Clinic Name *</label>
                      <input type="text" className="form-control" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Clinic Email</label>
                      <input type="email" className="form-control" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} />
                    </div>
                    <div className="col-12">
                      <label className="form-label">Specialties Package * <small className="text-muted">(select one or more to combine)</small></label>
                      <div className="d-flex flex-wrap gap-2">
                        {SPECIALTIES.map((s) => {
                          const active = createForm.specialties.includes(s.key);
                          return (
                            <button
                              key={s.key}
                              type="button"
                              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline-secondary'}`}
                              onClick={() => toggleFormSpec(setCreateForm, s.key)}
                            >
                              <i className={`bi ${active ? 'bi-check-circle-fill' : s.icon} me-1`} />
                              {s.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Phone</label>
                      <input type="text" className="form-control" value={createForm.phone} onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Plan</label>
                      <select className="form-select" value={createForm.plan} onChange={(e) => setCreateForm({ ...createForm, plan: e.target.value })}>
                        <option value="free">Free</option>
                        <option value="starter">Starter</option>
                        <option value="pro">Pro</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Status</label>
                      <select className="form-select" value={createForm.status} onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}>
                        <option value="active">Active</option>
                        <option value="trial">Trial</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </div>
                    <div className="col-12"><hr className="my-1" /><small className="text-muted fw-semibold">Custom Subscription Prices for This Client (₦ — leave blank for standard/specialty rate)</small></div>
                    {[
                      { k: 'monthly', label: '1 Month' },
                      { k: 'quarterly', label: '3 Months' },
                      { k: 'biannual', label: '6 Months' },
                      { k: 'annual', label: '12 Months' },
                    ].map((p) => (
                      <div className="col-6 col-md-3" key={p.k}>
                        <label className="form-label small">{p.label} (₦)</label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          className="form-control form-control-sm"
                          placeholder="Default"
                          value={createForm.custom_prices[p.k]}
                          onChange={(e) => setCreateForm({
                            ...createForm,
                            custom_prices: { ...createForm.custom_prices, [p.k]: e.target.value },
                          })}
                        />
                      </div>
                    ))}
                    <div className="col-12"><hr className="my-1" /><small className="text-muted fw-semibold">Optional Initial Clinic Admin</small></div>
                    <div className="col-md-4">
                      <label className="form-label">Admin Name</label>
                      <input type="text" className="form-control" value={createForm.admin_name} onChange={(e) => setCreateForm({ ...createForm, admin_name: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Admin Email</label>
                      <input type="email" className="form-control" value={createForm.admin_email} onChange={(e) => setCreateForm({ ...createForm, admin_email: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Admin Password</label>
                      <input type="password" className="form-control" minLength={8} value={createForm.admin_password} onChange={(e) => setCreateForm({ ...createForm, admin_password: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Creating...' : 'Create Clinic'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Tenant Modal */}
      {editingTenant && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex="-1">
          <div className="modal-dialog">
            <div className="modal-content">
              <form onSubmit={handleUpdateTenant}>
                <div className="modal-header">
                  <h5 className="modal-title">Edit Clinic: {editingTenant.name}</h5>
                  <button type="button" className="btn-close" onClick={() => setEditingTenant(null)} />
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">Clinic Name</label>
                    <input type="text" className="form-control" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Specialties Package <small className="text-muted">(click to toggle bundle)</small></label>
                    <div className="d-flex flex-wrap gap-2">
                      {SPECIALTIES.map((s) => {
                        const active = (editForm.specialties || []).includes(s.key);
                        return (
                          <button
                            key={s.key}
                            type="button"
                            className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline-secondary'}`}
                            onClick={() => toggleFormSpec(setEditForm, s.key)}
                          >
                            <i className={`bi ${active ? 'bi-check-circle-fill' : s.icon} me-1`} />
                            {s.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label">Plan</label>
                      <select className="form-select" value={editForm.plan} onChange={(e) => setEditForm({ ...editForm, plan: e.target.value })}>
                        <option value="free">Free</option>
                        <option value="starter">Starter</option>
                        <option value="pro">Pro</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Status</label>
                      <select className="form-select" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                        <option value="active">Active</option>
                        <option value="trial">Trial</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </div>
                  </div>
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label">Max Users</label>
                      <input type="number" className="form-control" min={1} value={editForm.max_users} onChange={(e) => setEditForm({ ...editForm, max_users: Number(e.target.value) })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Max Patients</label>
                      <input type="number" className="form-control" min={1} value={editForm.max_patients} onChange={(e) => setEditForm({ ...editForm, max_patients: Number(e.target.value) })} />
                    </div>
                  </div>
                  <div className="border-top pt-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <small className="fw-semibold text-muted">Custom Subscription Prices (₦ — optional)</small>
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-decoration-none"
                        onClick={() => setEditForm({
                          ...editForm,
                          custom_prices: { monthly: '', quarterly: '', biannual: '', annual: '' },
                        })}
                      >
                        Clear Custom Prices
                      </button>
                    </div>
                    <div className="row g-2">
                      {[
                        { k: 'monthly', label: '1 Mo' },
                        { k: 'quarterly', label: '3 Mo' },
                        { k: 'biannual', label: '6 Mo' },
                        { k: 'annual', label: '12 Mo' },
                      ].map((p) => (
                        <div className="col-6 col-md-3" key={p.k}>
                          <label className="form-label small mb-1">{p.label} (₦)</label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            className="form-control form-control-sm"
                            placeholder="Default"
                            value={editForm.custom_prices[p.k]}
                            onChange={(e) => setEditForm({
                              ...editForm,
                              custom_prices: { ...editForm.custom_prices, [p.k]: e.target.value },
                            })}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setEditingTenant(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save Changes'}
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
