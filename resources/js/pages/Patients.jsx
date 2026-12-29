import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';
import { exportDocumentPDF, exportToCSV } from '../utils/exportUtils';

export default function Patients() {
  const [patients, setPatients] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', gender: '', dob: '', address: '', medical_record_number: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchPatients = async (page = 1) => {
    setLoading(true);
    try {
      const res = await api.get('/patients', { params: { search, page } });
      const parsed = extractPagination(res.data);
      setPatients(parsed.items);
      setMeta(parsed.meta);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients(1);
  }, [search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/patients', form);
      setShowModal(false);
      setForm({ name: '', email: '', phone: '', gender: '', dob: '', address: '', medical_record_number: '' });
      fetchPatients();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create patient.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this patient?')) return;
    try {
      await api.delete(`/patients/${id}`);
      fetchPatients();
    } catch (err) {
      alert(err.response?.data?.message || 'Delete failed.');
    }
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0">Patients</h4>
          <p className="text-muted small mb-0">Manage patient records</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <ExportButtons
            filename="patients"
            title="Patients Directory"
            columns={[
              { header: 'Patient ID', accessor: (p) => p.patient_id || p.medical_record_number || p.id },
              { header: 'Name', accessor: (p) => p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim() },
              { header: 'Gender', key: 'gender' },
              { header: 'DOB', accessor: (p) => p.date_of_birth || p.dob || '—' },
              { header: 'Phone', key: 'phone' },
              { header: 'Email', key: 'email' },
            ]}
            rows={patients}
          />
          <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
            <i className="bi bi-plus-lg me-1" />Add Patient
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="mb-3">
            <div className="input-group">
              <span className="input-group-text"><i className="bi bi-search" /></span>
              <input
                type="text"
                className="form-control"
                placeholder="Search by name, phone, or MRN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
          ) : patients.length === 0 ? (
            <p className="text-muted text-center py-4 mb-0">No patients found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>MRN</th>
                    <th>Name</th>
                    <th>Gender</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p, idx) => (
                    <tr key={p.id}>
                      <td>{idx + 1}</td>
                      <td><span className="badge bg-secondary">{p.hospital_id || p.medical_record_number || `HMS-${p.id}`}</span></td>
                      <td><Link to={`/patients/${p.id}/edit`} className="text-decoration-none fw-medium">{p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim()}</Link></td>
                      <td className="text-capitalize">{p.gender || '-'}</td>
                      <td>{p.phone || '-'}</td>
                      <td>{p.email || '-'}</td>
                      <td className="text-nowrap">
                        <button
                          className="btn btn-sm btn-outline-danger me-1"
                          title="Download Patient Details (PDF)"
                          onClick={() => {
                            const fullName = p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim();
                            exportDocumentPDF(`patient-${p.hospital_id || p.id}`, 'PATIENT RECORD SUMMARY', {
                              meta: [
                                { label: 'Hospital ID', value: p.hospital_id || p.medical_record_number || `HMS-${p.id}` },
                                { label: 'Full Name', value: fullName },
                                { label: 'Gender', value: p.gender || '—' },
                                { label: 'Date of Birth', value: p.date_of_birth || p.dob || '—' },
                                { label: 'Phone', value: p.phone || '—' },
                                { label: 'Email', value: p.email || '—' },
                                { label: 'Blood Group', value: p.blood_group || '—' },
                                { label: 'Genotype', value: p.genotype || '—' },
                                { label: 'NHIA / HMO', value: p.insurance_provider || 'Cash / Self-Pay' },
                                { label: 'Policy / Enrollee #', value: p.insurance_number || '—' },
                              ],
                              sections: [
                                { heading: 'Address', body: p.address || '—' },
                                { heading: 'Known Allergies', body: p.allergies || 'None recorded' },
                                { heading: 'Medical History', body: p.medical_history || 'None recorded' },
                              ],
                            });
                          }}
                        >
                          <i className="bi bi-file-earmark-pdf" />
                        </button>
                        <button
                          className="btn btn-sm btn-outline-success me-1"
                          title="Download Patient Details (CSV)"
                          onClick={() => exportToCSV(`patient-${p.hospital_id || p.id}`, [
                            { header: 'Hospital ID', accessor: (x) => x.hospital_id || x.medical_record_number || `HMS-${x.id}` },
                            { header: 'Full Name', accessor: (x) => x.name || `${x.first_name || ''} ${x.last_name || ''}`.trim() },
                            { header: 'Gender', key: 'gender' },
                            { header: 'Date of Birth', accessor: (x) => x.date_of_birth || x.dob || '' },
                            { header: 'Phone', key: 'phone' },
                            { header: 'Email', key: 'email' },
                            { header: 'Address', key: 'address' },
                            { header: 'Blood Group', key: 'blood_group' },
                            { header: 'Genotype', key: 'genotype' },
                            { header: 'NHIA/HMO Provider', key: 'insurance_provider' },
                            { header: 'Enrollee ID', key: 'insurance_number' },
                            { header: 'Allergies', key: 'allergies' },
                            { header: 'Medical History', key: 'medical_history' },
                          ], [p])}
                        >
                          <i className="bi bi-filetype-csv" />
                        </button>
                        <Link to={`/patients/${p.id}/edit`} className="btn btn-sm btn-outline-primary me-1" title="Edit Patient">
                          <i className="bi bi-pencil" />
                        </Link>
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => handleDelete(p.id)} title="Delete Patient">
                          <i className="bi bi-trash" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <Pagination meta={meta} onPageChange={(p) => fetchPatients(p)} />
      </div>

      {/* Add Patient Modal */}
      {showModal && (
        <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title"><i className="bi bi-person-plus me-2" />Add Patient</h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Full Name <span className="text-danger">*</span></label>
                      <input type="text" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">MRN</label>
                      <input type="text" className="form-control" value={form.medical_record_number} onChange={(e) => setForm({ ...form, medical_record_number: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Email</label>
                      <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Phone <span className="text-danger">*</span></label>
                      <input type="text" className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Gender <span className="text-danger">*</span></label>
                      <select className="form-select" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} required>
                        <option value="">Select</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Date of Birth <span className="text-danger">*</span></label>
                      <input type="date" className="form-control" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} required />
                    </div>
                    <div className="col-md-12">
                      <label className="form-label">Address</label>
                      <textarea className="form-control" rows="2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save Patient'}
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
