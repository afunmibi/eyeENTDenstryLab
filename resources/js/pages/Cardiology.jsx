import { useState, useEffect } from 'react';
import api from '../services/api';

export default function Cardiology() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        consultation_id: '', ecg_findings: '', echocardiogram: '', stress_test: '',
        blood_pressure: '', heart_rate: '', diagnosis: '', treatment_plan: '', notes: ''
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/cardiology-exams');
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading cardiology exams');
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = () => {
        setEditing(null);
        setForm({ consultation_id: '', ecg_findings: '', echocardiogram: '', stress_test: '', blood_pressure: '', heart_rate: '', diagnosis: '', treatment_plan: '', notes: '' });
        setShowModal(true);
    };

    const openEditModal = (exam) => {
        setEditing(exam.id);
        setForm({
            consultation_id: exam.consultation_id || '',
            ecg_findings: exam.ecg_findings || '',
            echocardiogram: exam.echocardiogram || '',
            stress_test: exam.stress_test || '',
            blood_pressure: exam.blood_pressure || '',
            heart_rate: exam.heart_rate || '',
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
                await api.put(`/cardiology-exams/${editing}`, form);
            } else {
                await api.post('/cardiology-exams', form);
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
                <h4 className="fw-bold mb-0"><i className="bi bi-heart-pulse me-2"></i>Cardiology</h4>
                <button className="btn btn-primary" onClick={openAddModal}>
                    <i className="bi bi-plus-lg me-1"></i>New Cardiology Exam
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
                                    <th>ECG Findings</th>
                                    <th>Diagnosis</th>
                                    <th>Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((e, i) => (
                                    <tr key={e.id}>
                                        <td>{i + 1}</td>
                                        <td>{e.patient?.name || e.consultation?.patient?.name || e.patient?.first_name} {e.patient?.last_name || ''}</td>
                                        <td className="small">{e.ecg_findings || '-'}</td>
                                        <td className="small">{e.diagnosis || '-'}</td>
                                        <td className="small">{e.created_at}</td>
                                        <td>
                                            <button className="btn btn-sm btn-outline-warning" onClick={() => openEditModal(e)}>
                                                <i className="bi bi-pencil"></i>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && <tr><td colSpan="6" className="text-center text-muted py-3">No cardiology exams</td></tr>}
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
                                <h5 className="modal-title">{editing ? 'Edit Cardiology Exam' : 'New Cardiology Exam'}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="row g-3">
                                        <div className="col-md-4">
                                            <label className="form-label">Blood Pressure</label>
                                            <input type="text" className="form-control" placeholder="e.g. 120/80" value={form.blood_pressure} onChange={e => setForm({ ...form, blood_pressure: e.target.value })} />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Heart Rate</label>
                                            <input type="text" className="form-control" placeholder="e.g. 72 bpm" value={form.heart_rate} onChange={e => setForm({ ...form, heart_rate: e.target.value })} />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Diagnosis</label>
                                            <input type="text" className="form-control" value={form.diagnosis} onChange={e => setForm({ ...form, diagnosis: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">ECG Findings</label>
                                            <textarea className="form-control" rows="3" value={form.ecg_findings} onChange={e => setForm({ ...form, ecg_findings: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Echocardiogram</label>
                                            <textarea className="form-control" rows="3" value={form.echocardiogram} onChange={e => setForm({ ...form, echocardiogram: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Stress Test</label>
                                            <textarea className="form-control" rows="2" value={form.stress_test} onChange={e => setForm({ ...form, stress_test: e.target.value })} />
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
