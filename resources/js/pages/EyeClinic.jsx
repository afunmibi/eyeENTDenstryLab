import { useState, useEffect } from 'react';
import api from '../services/api';

export default function EyeClinic() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [consultations, setConsultations] = useState([]);
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        consultation_id: '', visual_acuity: '', intraocular_pressure: '', refraction: '',
        slit_lamp: '', fundoscopy: '', diagnosis: '', notes: ''
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/eye-exams');
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading eye exams');
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = async () => {
        try {
            const cRes = await api.get('/consultations', { params: { limit: 1000 } });
            setConsultations(cRes.data.data || cRes.data);
        } catch (_) {}
        setEditing(null);
        setForm({ consultation_id: '', visual_acuity: '', intraocular_pressure: '', refraction: '', slit_lamp: '', fundoscopy: '', diagnosis: '', notes: '' });
        setShowModal(true);
    };

    const openEditModal = async (exam) => {
        try {
            const cRes = await api.get('/consultations', { params: { limit: 1000 } });
            setConsultations(cRes.data.data || cRes.data);
        } catch (_) {}
        setEditing(exam.id);
        setForm({
            consultation_id: exam.consultation_id || '',
            visual_acuity: exam.visual_acuity || '',
            intraocular_pressure: exam.intraocular_pressure || '',
            refraction: exam.refraction || '',
            slit_lamp: exam.slit_lamp || '',
            fundoscopy: exam.fundoscopy || '',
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
                await api.put(`/eye-exams/${editing}`, form);
            } else {
                await api.post('/eye-exams', form);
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
                <h4 className="fw-bold mb-0"><i className="bi bi-eye me-2"></i>Eye Clinic</h4>
                <button className="btn btn-primary" onClick={openAddModal}>
                    <i className="bi bi-plus-lg me-1"></i>New Eye Exam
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
                                    <th>Visual Acuity</th>
                                    <th>IOP</th>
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
                                        <td>{e.visual_acuity || '-'}</td>
                                        <td>{e.intraocular_pressure || '-'}</td>
                                        <td className="small">{e.diagnosis || '-'}</td>
                                        <td className="small">{e.created_at}</td>
                                        <td>
                                            <button className="btn btn-sm btn-outline-warning" onClick={() => openEditModal(e)}>
                                                <i className="bi bi-pencil"></i>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && <tr><td colSpan="7" className="text-center text-muted py-3">No eye exams</td></tr>}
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
                                <h5 className="modal-title">{editing ? 'Edit Eye Exam' : 'New Eye Exam'}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="mb-3">
                                        <label className="form-label">Linked Consultation</label>
                                        <select className="form-select" value={form.consultation_id} onChange={e => setForm({ ...form, consultation_id: e.target.value })}>
                                            <option value="">Select Consultation (optional)</option>
                                            {consultations.map(c => (
                                                <option key={c.id} value={c.id}>
                                                    {c.patient?.name || c.patient?.first_name} {c.patient?.last_name || ''} - {c.created_at}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="row g-3">
                                        <div className="col-md-6">
                                            <label className="form-label">Visual Acuity</label>
                                            <input type="text" className="form-control" placeholder="e.g. 6/6" value={form.visual_acuity} onChange={e => setForm({ ...form, visual_acuity: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Intraocular Pressure (IOP)</label>
                                            <input type="text" className="form-control" placeholder="e.g. 16 mmHg" value={form.intraocular_pressure} onChange={e => setForm({ ...form, intraocular_pressure: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Refraction</label>
                                            <input type="text" className="form-control" value={form.refraction} onChange={e => setForm({ ...form, refraction: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Slit Lamp Examination</label>
                                            <input type="text" className="form-control" value={form.slit_lamp} onChange={e => setForm({ ...form, slit_lamp: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Fundoscopy</label>
                                            <input type="text" className="form-control" value={form.fundoscopy} onChange={e => setForm({ ...form, fundoscopy: e.target.value })} />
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
