import { useState, useEffect } from 'react';
import api from '../services/api';

export default function DentalClinic() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        consultation_id: '', oral_hygiene: '', periodontal_status: '', caries_assessment: '',
        occlusion: '', diagnosis: '', treatment_plan: '', notes: ''
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/dental-exams');
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading dental exams');
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = () => {
        setEditing(null);
        setForm({ consultation_id: '', oral_hygiene: '', periodontal_status: '', caries_assessment: '', occlusion: '', diagnosis: '', treatment_plan: '', notes: '' });
        setShowModal(true);
    };

    const openEditModal = (exam) => {
        setEditing(exam.id);
        setForm({
            consultation_id: exam.consultation_id || '',
            oral_hygiene: exam.oral_hygiene || '',
            periodontal_status: exam.periodontal_status || '',
            caries_assessment: exam.caries_assessment || '',
            occlusion: exam.occlusion || '',
            diagnosis: exam.diagnosis || '',
            treatment_plan: exam.treatment_plan || '',
            notes: exam.notes || ''
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            if (editing) {
                await api.put(`/dental-exams/${editing}`, form);
            } else {
                await api.post('/dental-exams', form);
            }
            setShowModal(false);
            fetchData();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to save');
        } finally { setSubmitting(false); }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 className="fw-bold mb-0"><i className="bi bi-droplet-half me-2"></i>Dental Clinic</h4>
                <button className="btn btn-primary" onClick={openAddModal}>
                    <i className="bi bi-plus-lg me-1"></i>New Dental Exam
                </button>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>Patient</th>
                                    <th>Oral Hygiene</th>
                                    <th>Periodontal Status</th>
                                    <th>Diagnosis</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((e, i) => (
                                    <tr key={e.id}>
                                        <td>{i + 1}</td>
                                        <td>{e.patient?.name || e.consultation?.patient?.name || e.patient?.first_name} {e.patient?.last_name || ''}</td>
                                        <td className="small">{e.oral_hygiene || '-'}</td>
                                        <td className="small">{e.periodontal_status || '-'}</td>
                                        <td className="small">{e.diagnosis || '-'}</td>
                                        <td>
                                            <button className="btn btn-sm btn-outline-warning" onClick={() => openEditModal(e)}>
                                                <i className="bi bi-pencil"></i>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && <tr><td colSpan="6" className="text-center text-muted py-3">No dental exams</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {showModal && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-lg modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">{editing ? 'Edit Dental Exam' : 'New Dental Exam'}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="row g-3">
                                        <div className="col-md-6">
                                            <label className="form-label">Oral Hygiene</label>
                                            <select className="form-select" value={form.oral_hygiene} onChange={e => setForm({ ...form, oral_hygiene: e.target.value })}>
                                                <option value="">Select</option>
                                                <option value="Good">Good</option>
                                                <option value="Fair">Fair</option>
                                                <option value="Poor">Poor</option>
                                            </select>
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Periodontal Status</label>
                                            <select className="form-select" value={form.periodontal_status} onChange={e => setForm({ ...form, periodontal_status: e.target.value })}>
                                                <option value="">Select</option>
                                                <option value="Healthy">Healthy</option>
                                                <option value="Gingivitis">Gingivitis</option>
                                                <option value="Periodontitis">Periodontitis</option>
                                            </select>
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Caries Assessment</label>
                                            <textarea className="form-control" rows="2" value={form.caries_assessment} onChange={e => setForm({ ...form, caries_assessment: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Occlusion</label>
                                            <input type="text" className="form-control" value={form.occlusion} onChange={e => setForm({ ...form, occlusion: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Diagnosis</label>
                                            <input type="text" className="form-control" value={form.diagnosis} onChange={e => setForm({ ...form, diagnosis: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Treatment Plan</label>
                                            <textarea className="form-control" rows="2" value={form.treatment_plan} onChange={e => setForm({ ...form, treatment_plan: e.target.value })} />
                                        </div>
                                        <div className="col-12">
                                            <label className="form-label">Notes</label>
                                            <textarea className="form-control" rows="2" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
                                        </div>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                                        {submitting ? 'Saving...' : editing ? 'Update' : 'Save'}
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
