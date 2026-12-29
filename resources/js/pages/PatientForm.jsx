import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';

export default function PatientForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [form, setForm] = useState({
    name: '', email: '', phone: '', gender: '', dob: '', address: '',
    medical_record_number: '', emergency_contact: '', blood_group: '', allergies: '',
  });
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isEdit) {
      const fetchPatient = async () => {
        try {
          const res = await api.get(`/patients/${id}`);
          setForm(res.data);
        } catch (err) {
          setError('Failed to load patient data.');
        } finally {
          setLoading(false);
        }
      };
      fetchPatient();
    }
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (isEdit) {
        await api.put(`/patients/${id}`, form);
      } else {
        await api.post('/patients', form);
      }
      navigate('/patients');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save patient.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-center py-5"><div className="spinner-border text-primary" /></div>;

  return (
    <div className="container-fluid">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="fw-bold mb-0">{isEdit ? 'Edit Patient' : 'New Patient'}</h4>
          <p className="text-muted small mb-0">{isEdit ? 'Update patient information' : 'Register a new patient'}</p>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Full Name <span className="text-danger">*</span></label>
                <input type="text" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="col-md-6">
                <label className="form-label">Medical Record Number</label>
                <input type="text" className="form-control" value={form.medical_record_number} onChange={(e) => setForm({ ...form, medical_record_number: e.target.value })} />
              </div>
              <div className="col-md-4">
                <label className="form-label">Email</label>
                <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="col-md-4">
                <label className="form-label">Phone <span className="text-danger">*</span></label>
                <input type="text" className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              </div>
              <div className="col-md-4">
                <label className="form-label">Emergency Contact</label>
                <input type="text" className="form-control" value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} />
              </div>
              <div className="col-md-3">
                <label className="form-label">Gender</label>
                <select className="form-select" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label">Date of Birth</label>
                <input type="date" className="form-control" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
              </div>
              <div className="col-md-3">
                <label className="form-label">Blood Group</label>
                <select className="form-select" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
                  <option value="">Select</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label">Allergies</label>
                <input type="text" className="form-control" value={form.allergies} placeholder="List allergies" onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
              </div>
              <div className="col-md-12">
                <label className="form-label">Address</label>
                <textarea className="form-control" rows="2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
            </div>
            <div className="mt-4 d-flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? <><span className="spinner-border spinner-border-sm me-1" />Saving...</> : (isEdit ? 'Update Patient' : 'Create Patient')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate('/patients')}>Cancel</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
