import { useState, useEffect } from 'react';
import api from '../services/api';

export default function ENTClinic() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        consultation_id: '', ear_exam: '', nose_exam: '', throat_exam: '', hearing_test: '', diagnosis: '', notes: ''
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/ent-exams');
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading ENT exams');
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = () => {
        setEditing(null);
        setForm({ consultation_id: '', ear_exam: '', nose_exam: '', throat_exam: '', hearing_test: '', diagnosis: '', notes: '' });
        setShowModal(true);
    };

    const openEditModal = (exam) => {
        setEditing(exam.id);
        setForm({
            consultation_id: exam.consultation_id || '',
            ear_exam: exam.ear_exam || '',
            nose_exam: exam.nose_exam || '',
            throat_exam: exam.throat_exam || '',
            hearing_test: exam.hearing_test || '',
            diagnosis: exam.diagnosis || '',
            notes: exam.notes || ''
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            if (editing) {
                await api.put(`/ent-exams/${editing}`, form);
            } else {
                await api.post('/ent-exams', form);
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
                <h4 className="fw-bold mb-0"><i className="bi bi-ear me-2"></i>ENT Clinic</h4>
                <button className="btn btn-primary" onClick={openAddModal}>
                    <i className="bi bi-plus-lg me-1"></i>New ENT Exam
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
                                    <th>Ear Exam</th>
                                    <th>Nose Exam</th>
                                    <th>Throat Exam</th>
                                    <th>Diagnosis</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((e, i) => (
                                    <tr key={e.id}>
                                        <td>{i + 1}</td>
                                        <td>{e.patient?.name || e.consultation?.patient?.name || e.patient?.first_name} {e.patient?.last_name || ''}</td>
                                        <td className="small">{e.ear_exam || '-'}</td>
                                        <td className="small">{e.nose_exam || '-'}</td>
                                        <td className="small">{e.throat_exam || '-'}</td>
                                        <td className="small">{e.diagnosis || '-'}</td>
                                        <td>
                                            <button className="btn btn-sm btn-outline-warning" onClick={() => openEditModal(e)}>
                                                <i className="bi bi-pencil"></i>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && <tr><td colSpan="7" className="text-center text-muted py-3">No ENT exams</td></tr>}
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
                                <h5 className="modal-title">{editing ? 'Edit ENT Exam' : 'New ENT Exam'}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="row g-3">
                                        <div className="col-md-6">
                                            <label className="form-label">Ear Examination</label>
                                            <textarea className="form-control" rows="3" placeholder="Otoscopy, tympanic membrane findings..." value={form.ear_exam} onChange={e => setForm({ ...form, ear_exam: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Nose Examination</label>
                                            <textarea className="form-control" rows="3" placeholder="Rhinoscopy, nasal mucosa, septum..." value={form.nose_exam} onChange={e => setForm({ ...form, nose_exam: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Throat Examination</label>
                                            <textarea className="form-control" rows="3" placeholder="Oropharynx, tonsils, larynx..." value={form.throat_exam} onChange={e => setForm({ ...form, throat_exam: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Hearing Test</label>
                                            <textarea className="form-control" rows="3" placeholder="Rinne, Weber, audiometry results..." value={form.hearing_test} onChange={e => setForm({ ...form, hearing_test: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Diagnosis</label>
                                            <input type="text" className="form-control" value={form.diagnosis} onChange={e => setForm({ ...form, diagnosis: e.target.value })} />
                                        </div>
                                        <div className="col-12">
                                            <label className="form-label">Notes</label>
                                            <textarea className="form-control" rows="3" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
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
