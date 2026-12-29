import { useState, useEffect } from 'react';
import api from '../services/api';

export default function Psychiatry() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        consultation_id: '', mood: '', affect: '', thought_process: '', thought_content: '',
        cognitive_assessment: '', suicide_risk: '', diagnosis: '', management_plan: '', notes: ''
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/psychiatry-exams');
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading psychiatry exams');
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = () => {
        setEditing(null);
        setForm({ consultation_id: '', mood: '', affect: '', thought_process: '', thought_content: '', cognitive_assessment: '', suicide_risk: '', diagnosis: '', management_plan: '', notes: '' });
        setShowModal(true);
    };

    const openEditModal = (exam) => {
        setEditing(exam.id);
        setForm({
            consultation_id: exam.consultation_id || '',
            mood: exam.mood || '',
            affect: exam.affect || '',
            thought_process: exam.thought_process || '',
            thought_content: exam.thought_content || '',
            cognitive_assessment: exam.cognitive_assessment || '',
            suicide_risk: exam.suicide_risk || '',
            diagnosis: exam.diagnosis || '',
            management_plan: exam.management_plan || '',
            notes: exam.notes || ''
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            if (editing) {
                await api.put(`/psychiatry-exams/${editing}`, form);
            } else {
                await api.post('/psychiatry-exams', form);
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
                <h4 className="fw-bold mb-0"><i className="bi bi-brain me-2"></i>Psychiatry</h4>
                <button className="btn btn-primary" onClick={openAddModal}>
                    <i className="bi bi-plus-lg me-1"></i>New Psychiatry Exam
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
                                    <th>Mood</th>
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
                                        <td>{e.mood || '-'}</td>
                                        <td className="small">{e.diagnosis || '-'}</td>
                                        <td className="small">{e.created_at}</td>
                                        <td>
                                            <button className="btn btn-sm btn-outline-warning" onClick={() => openEditModal(e)}>
                                                <i className="bi bi-pencil"></i>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && <tr><td colSpan="6" className="text-center text-muted py-3">No psychiatry exams</td></tr>}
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
                                <h5 className="modal-title">{editing ? 'Edit Psychiatry Exam' : 'New Psychiatry Exam'}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="row g-3">
                                        <div className="col-md-4">
                                            <label className="form-label">Mood</label>
                                            <select className="form-select" value={form.mood} onChange={e => setForm({ ...form, mood: e.target.value })}>
                                                <option value="">Select</option>
                                                <option value="Euthymic">Euthymic</option>
                                                <option value="Depressed">Depressed</option>
                                                <option value="Anxious">Anxious</option>
                                                <option value="Irritable">Irritable</option>
                                                <option value="Elevated">Elevated</option>
                                                <option value="Labile">Labile</option>
                                            </select>
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Affect</label>
                                            <select className="form-select" value={form.affect} onChange={e => setForm({ ...form, affect: e.target.value })}>
                                                <option value="">Select</option>
                                                <option value="Appropriate">Appropriate</option>
                                                <option value="Blunted">Blunted</option>
                                                <option value="Flat">Flat</option>
                                                <option value="Constricted">Constricted</option>
                                                <option value="Labile">Labile</option>
                                            </select>
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Suicide Risk</label>
                                            <select className="form-select" value={form.suicide_risk} onChange={e => setForm({ ...form, suicide_risk: e.target.value })}>
                                                <option value="">Select</option>
                                                <option value="None">None</option>
                                                <option value="Low">Low</option>
                                                <option value="Moderate">Moderate</option>
                                                <option value="High">High</option>
                                            </select>
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Thought Process</label>
                                            <textarea className="form-control" rows="2" value={form.thought_process} onChange={e => setForm({ ...form, thought_process: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Thought Content</label>
                                            <textarea className="form-control" rows="2" value={form.thought_content} onChange={e => setForm({ ...form, thought_content: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Cognitive Assessment</label>
                                            <textarea className="form-control" rows="2" value={form.cognitive_assessment} onChange={e => setForm({ ...form, cognitive_assessment: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Diagnosis</label>
                                            <input type="text" className="form-control" value={form.diagnosis} onChange={e => setForm({ ...form, diagnosis: e.target.value })} />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Management Plan</label>
                                            <textarea className="form-control" rows="2" value={form.management_plan} onChange={e => setForm({ ...form, management_plan: e.target.value })} />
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
