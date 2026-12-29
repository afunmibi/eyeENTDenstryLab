import { useState, useEffect } from 'react';
import api from '../services/api';

export default function Queues() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [departmentFilter, setDepartmentFilter] = useState('');

    useEffect(() => {
        fetchData();
    }, [departmentFilter]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const params = {};
            if (departmentFilter) params.department = departmentFilter;
            const res = await api.get('/queues', { params });
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading queues');
        } finally {
            setLoading(false);
        }
    };

    const updateStatus = async (id, status) => {
        try {
            await api.patch(`/queues/${id}/status`, { status });
            fetchData();
        } catch (err) {
            alert(err.response?.data?.message || 'Update failed');
        }
    };

    const departments = [
        'General', 'Eye Clinic', 'ENT Clinic', 'Dental', 'Physiotherapy',
        'Psychiatry', 'Cardiology', 'Laboratory', 'Radiology', 'Pharmacy'
    ];

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 className="fw-bold mb-0"><i className="bi bi-list-ol me-2"></i>Patient Queues</h4>
                <div>
                    <select className="form-select form-select-sm" value={departmentFilter} onChange={e => setDepartmentFilter(e.target.value)}>
                        <option value="">All Departments</option>
                        {departments.map(d => (
                            <option key={d} value={d}>{d}</option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="row g-3">
                {data.map((queue) => {
                    const currentPosition = queue.current_position || 0;
                    const isCurrent = queue.position === currentPosition;
                    return (
                        <div className="col-md-6 col-lg-4" key={queue.id}>
                            <div className={`card border-0 shadow-sm h-100 ${isCurrent ? 'border-success border-2' : ''}`}>
                                <div className="card-body">
                                    <div className="d-flex justify-content-between align-items-start mb-2">
                                        <div>
                                            <h6 className="fw-bold mb-1">
                                                {queue.patient?.name || queue.patient?.first_name} {queue.patient?.last_name || ''}
                                            </h6>
                                            <small className="text-muted">{queue.department}</small>
                                        </div>
                                        <span className={`badge bg-${queue.status === 'completed' ? 'success' : queue.status === 'in_progress' ? 'info' : queue.status === 'skipped' ? 'danger' : 'warning'} fs-6`}>
                                            #{queue.position}
                                        </span>
                                    </div>
                                    <p className="small text-muted mb-2">
                                        <i className="bi bi-clock me-1"></i> {queue.created_at}
                                    </p>
                                    <div className="d-flex gap-1">
                                        {queue.status === 'waiting' && (
                                            <>
                                                <button className="btn btn-sm btn-outline-success" onClick={() => updateStatus(queue.id, 'in_progress')}>
                                                    <i className="bi bi-play-fill"></i> Start
                                                </button>
                                                <button className="btn btn-sm btn-outline-danger" onClick={() => updateStatus(queue.id, 'skipped')}>
                                                    <i className="bi bi-skip-forward"></i> Skip
                                                </button>
                                            </>
                                        )}
                                        {queue.status === 'in_progress' && (
                                            <button className="btn btn-sm btn-outline-success" onClick={() => updateStatus(queue.id, 'completed')}>
                                                <i className="bi bi-check-lg"></i> Complete
                                            </button>
                                        )}
                                        {queue.status === 'waiting' && (
                                            <button className="btn btn-sm btn-outline-warning" onClick={() => { if (confirm('Call patient?')) updateStatus(queue.id, 'called'); }}>
                                                <i className="bi bi-megaphone"></i> Call
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
                {data.length === 0 && (
                    <div className="col-12">
                        <div className="card border-0 shadow-sm">
                            <div className="card-body text-center text-muted py-5">No patients in queue</div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
