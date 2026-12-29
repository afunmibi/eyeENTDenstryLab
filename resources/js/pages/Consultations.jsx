import React, { useState, useEffect } from 'react';
import api from '../services/api';
import PatientSelect from '../components/PatientSelect';

export default function Consultations() {
  const [consultations, setConsultations] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ patient_id: '', visit_id: '', diagnosis: '', treatment_plan: '', notes: '', doctor_id: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/consultations', { params: { search } });
      setConsultations(res.data.data || res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load consultations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [search]);

  useEffect(() => {
    if (showModal) {
      api.get('/patients', { params: { per_page: 200 } }).then((r) => setPatients(r.data.data || r.data)).catch(() => {});
    }
  }, [showModal]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/consultations', form);
      setShowModal(false);
      setForm({ patient_id: '', visit_id: '', diagnosis: '', treatment_plan: '', notes: '', doctor_id: '' });
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create consultation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-fluid">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="fw-bold mb-0">Consultations</h4>
          <p className="text-muted small mb-0">Manage medical consultations</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <i className="bi bi-plus-lg me-1" />New Consultation
        </button>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="mb-3">
            <div className="input-group">
              <span className="input-group-text"><i className="bi bi-search" /></span>
              <input type="text" className="form-control" placeholder="Search consultations..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
          ) : consultations.length === 0 ? (
            <p className="text-muted text-center py-4 mb-0">No consultations found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Diagnosis</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {consultations.map((c, idx) => (
                    <tr key={c.id}>
                      <td>{idx + 1}</td>
                      <td className="fw-medium">{c.patient?.name || c.patient_name || '-'}</td>
                      <td>{c.doctor?.name || c.doctor_name || '-'}</td>
                      <td style={{ maxWidth: '200px' }} className="text-truncate">{c.diagnosis}</td>
                      <td className="small">{c.created_at}</td>
                      <td>
                        <button className="btn btn-sm btn-outline-info" onClick={() => alert(JSON.stringify(c, null, 2))}>
                          <i className="bi bi-eye" />
                        </button>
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
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title"><i className="bi bi-chat-plus me-2" />New Consultation</h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <PatientSelect
                        patients={patients}
                        value={form.patient_id}
                        onChange={(val) => setForm({ ...form, patient_id: val })}
                        onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Doctor ID</label>
                      <input type="number" className="form-control" value={form.doctor_id} onChange={(e) => setForm({ ...form, doctor_id: e.target.value })} />
                    </div>
                    <div className="col-md-12">
                      <label className="form-label">Diagnosis <span className="text-danger">*</span></label>
                      <textarea className="form-control" rows="3" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} required />
                    </div>
                    <div className="col-md-12">
                      <label className="form-label">Treatment Plan</label>
                      <textarea className="form-control" rows="3" value={form.treatment_plan} onChange={(e) => setForm({ ...form, treatment_plan: e.target.value })} />
                    </div>
                    <div className="col-md-12">
                      <label className="form-label">Notes</label>
                      <textarea className="form-control" rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Create Consultation'}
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
