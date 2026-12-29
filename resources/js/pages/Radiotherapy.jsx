import { useState, useEffect } from 'react';
import api from '../services/api';

export default function Radiotherapy() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [showSessionModal, setShowSessionModal] = useState(false);
    const [selectedTreatment, setSelectedTreatment] = useState(null);
    const [sessions, setSessions] = useState([]);
    const [sessionForm, setSessionForm] = useState({ session_date: '', dose: '', notes: '' });

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/radiotherapy/treatments');
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading radiotherapy treatments');
        } finally { setLoading(false); }
    };

    const viewDetails = async (treatment) => {
        try {
            const res = await api.get(`/radiotherapy/treatments/${treatment.id}`);
            const t = res.data.data || res.data;
            setSelectedTreatment(t);
            setSessions(t.sessions || []);
        } catch (_) {
            setSelectedTreatment(treatment);
            setSessions([]);
        }
        setShowDetailModal(true);
    };

    const openSessionModal = () => {
        setSessionForm({ session_date: new Date().toISOString().split('T')[0], dose: '', notes: '' });
        setShowSessionModal(true);
    };

    const handleSessionSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post(`/radiotherapy/treatments/${selectedTreatment.id}/sessions`, sessionForm);
            setShowSessionModal(false);
            viewDetails(selectedTreatment);
        } catch (err) { alert(err.response?.data?.message || 'Failed to add session'); }
    };

    const updateStatus = async (id, status) => {
        try {
            await api.patch(`/radiotherapy/treatments/${id}/status`, { status });
            fetchData();
        } catch (err) { alert(err.response?.data?.message || 'Update failed'); }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 className="fw-bold mb-0"><i className="bi bi-radioactive me-2"></i>Radiotherapy</h4>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>Patient</th>
                                    <th>Diagnosis</th>
                                    <th>Tumor Site</th>
                                    <th>Sessions</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((t, i) => (
                                    <tr key={t.id}>
                                        <td>{i + 1}</td>
                                        <td>{t.patient?.name || t.patient?.first_name} {t.patient?.last_name || ''}</td>
                                        <td className="small">{t.diagnosis || '-'}</td>
                                        <td>{t.tumor_site || '-'}</td>
                                        <td>{t.completed_sessions || 0} / {t.total_sessions || '-'}</td>
                                        <td>
                                            <span className={`badge bg-${t.status === 'completed' ? 'success' : t.status === 'in_progress' ? 'info' : t.status === 'cancelled' ? 'danger' : 'warning'}`}>
                                                {t.status}
                                            </span>
                                        </td>
                                        <td>
                                            <button className="btn btn-sm btn-outline-info me-1" onClick={() => viewDetails(t)}>
                                                <i className="bi bi-eye"></i>
                                            </button>
                                            {t.status === 'pending' && (
                                                <button className="btn btn-sm btn-outline-success me-1" onClick={() => updateStatus(t.id, 'in_progress')}>
                                                    Start
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && <tr><td colSpan="7" className="text-center text-muted py-3">No treatments</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {showDetailModal && selectedTreatment && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-lg modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Treatment Detail</h5>
                                <button type="button" className="btn-close" onClick={() => setShowDetailModal(false)} />
                            </div>
                            <div className="modal-body">
                                <p><strong>Patient:</strong> {selectedTreatment.patient?.name || selectedTreatment.patient?.first_name} {selectedTreatment.patient?.last_name || ''}</p>
                                <p><strong>Diagnosis:</strong> {selectedTreatment.diagnosis}</p>
                                <p><strong>Tumor Site:</strong> {selectedTreatment.tumor_site || '-'}</p>
                                <p><strong>Status:</strong> <span className="badge bg-info">{selectedTreatment.status}</span></p>
                                <p><strong>Total Sessions:</strong> {selectedTreatment.total_sessions || '-'}</p>
                                <hr />
                                <div className="d-flex justify-content-between align-items-center">
                                    <h6 className="fw-bold mb-0">Sessions</h6>
                                    {selectedTreatment.status === 'in_progress' && (
                                        <button className="btn btn-sm btn-primary" onClick={openSessionModal}>
                                            <i className="bi bi-plus-lg me-1"></i>Add Session
                                        </button>
                                    )}
                                </div>
                                <table className="table table-sm mt-2">
                                    <thead>
                                        <tr><th>#</th><th>Date</th><th>Dose</th><th>Notes</th></tr>
                                    </thead>
                                    <tbody>
                                        {sessions.map((s, i) => (
                                            <tr key={s.id || i}>
                                                <td>{i + 1}</td>
                                                <td>{s.session_date}</td>
                                                <td>{s.dose || '-'}</td>
                                                <td className="small">{s.notes || '-'}</td>
                                            </tr>
                                        ))}
                                        {sessions.length === 0 && <tr><td colSpan="4" className="text-center text-muted py-2">No sessions recorded</td></tr>}
                                    </tbody>
                                </table>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowDetailModal(false)}>Close</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showSessionModal && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Add Session</h5>
                                <button type="button" className="btn-close" onClick={() => setShowSessionModal(false)} />
                            </div>
                            <form onSubmit={handleSessionSubmit}>
                                <div className="modal-body">
                                    <div className="mb-3">
                                        <label className="form-label">Session Date <span className="text-danger">*</span></label>
                                        <input type="date" className="form-control" value={sessionForm.session_date} onChange={e => setSessionForm({ ...sessionForm, session_date: e.target.value })} required />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Dose (Gy)</label>
                                        <input type="text" className="form-control" value={sessionForm.dose} onChange={e => setSessionForm({ ...sessionForm, dose: e.target.value })} />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Notes</label>
                                        <textarea className="form-control" rows="2" value={sessionForm.notes} onChange={e => setSessionForm({ ...sessionForm, notes: e.target.value })} />
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowSessionModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary">Add Session</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
