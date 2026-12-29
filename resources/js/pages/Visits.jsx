import React, { useState, useEffect } from 'react';
import api from '../services/api';
import PatientSelect from '../components/PatientSelect';

const statusBadge = (status) => {
  const map = { pending: 'warning', active: 'info', completed: 'success', cancelled: 'secondary' };
  return <span className={`badge bg-${map[status] || 'secondary'}`}>{status}</span>;
};

export default function Visits() {
  const [visits, setVisits] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ patient_id: '', visit_type: '', visit_date: new Date().toISOString().split('T')[0], status: 'pending', notes: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchVisits = async () => {
    setLoading(true);
    try {
      const res = await api.get('/visits', { params: { search } });
      setVisits(res.data.data || res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load visits.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchVisits(); }, [search]);

  useEffect(() => {
    if (showModal) {
      api.get('/patients', { params: { per_page: 200 } }).then((res) => setPatients(res.data.data || res.data)).catch(() => {});
    }
  }, [showModal]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/visits', form);
      setShowModal(false);
      setForm({ patient_id: '', visit_type: '', visit_date: new Date().toISOString().split('T')[0], status: 'pending', notes: '' });
      fetchVisits();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create visit.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/visits/${id}`, { status });
      fetchVisits();
    } catch (err) {
      alert('Failed to update status.');
    }
  };

  return (
    <div className="container-fluid">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="fw-bold mb-0">Visits</h4>
          <p className="text-muted small mb-0">Track patient visits</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <i className="bi bi-plus-lg me-1" />New Visit
        </button>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="mb-3">
            <div className="input-group">
              <span className="input-group-text"><i className="bi bi-search" /></span>
              <input type="text" className="form-control" placeholder="Search visits..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
          ) : visits.length === 0 ? (
            <p className="text-muted text-center py-4 mb-0">No visits found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Patient</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visits.map((v, idx) => (
                    <tr key={v.id}>
                      <td>{idx + 1}</td>
                      <td className="fw-medium">{v.patient?.name || v.patient_name || '-'}</td>
                      <td>{v.visit_type}</td>
                      <td className="small">{v.visit_date}</td>
                      <td>{statusBadge(v.status)}</td>
                      <td>
                        <div className="dropdown">
                          <button className="btn btn-sm btn-outline-secondary dropdown-toggle" data-bs-toggle="dropdown">Status</button>
                          <ul className="dropdown-menu">
                            <li><button className="dropdown-item" onClick={() => updateStatus(v.id, 'active')}>Set Active</button></li>
                            <li><button className="dropdown-item" onClick={() => updateStatus(v.id, 'completed')}>Complete</button></li>
                            <li><button className="dropdown-item" onClick={() => updateStatus(v.id, 'cancelled')}>Cancel</button></li>
                          </ul>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title"><i className="bi bi-clipboard-plus me-2" />New Visit</h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="mb-3">
                    <PatientSelect
                      patients={patients}
                      value={form.patient_id}
                      onChange={(val) => setForm({ ...form, patient_id: val })}
                      onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Visit Type <span className="text-danger">*</span></label>
                    <select className="form-select" value={form.visit_type} onChange={(e) => setForm({ ...form, visit_type: e.target.value })} required>
                      <option value="">Select type</option>
                      <option value="Outpatient">Outpatient</option>
                      <option value="Inpatient">Inpatient</option>
                      <option value="Emergency">Emergency</option>
                      <option value="Follow-up">Follow-up</option>
                      <option value="Consultation">Consultation</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Date</label>
                    <input type="date" className="form-control" value={form.visit_date} onChange={(e) => setForm({ ...form, visit_date: e.target.value })} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Notes</label>
                    <textarea className="form-control" rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Create Visit'}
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
