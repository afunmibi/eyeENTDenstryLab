import { useState, useEffect } from 'react';
import api from '../services/api';
import PatientSelect from '../components/PatientSelect';

export default function Appointments() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [statusFilter, setStatusFilter] = useState('');
    const [dateFilter, setDateFilter] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [patients, setPatients] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({ patient_id: '', doctor_id: '', appointment_date: '', appointment_time: '', reason: '' });

    useEffect(() => {
        fetchData();
    }, [statusFilter, dateFilter]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const params = {};
            if (statusFilter) params.status = statusFilter;
            if (dateFilter) params.date = dateFilter;
            const res = await api.get('/appointments', { params });
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading appointments');
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = async () => {
        try {
            const [pRes, dRes] = await Promise.all([
                api.get('/patients', { params: { limit: 1000 } }),
                api.get('/users', { params: { role: 'doctor', limit: 1000 } }),
            ]);
            setPatients(pRes.data.data || pRes.data);
            setDoctors(dRes.data.data || dRes.data);
        } catch (_) {}
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await api.post('/appointments', form);
            setShowModal(false);
            setForm({ patient_id: '', doctor_id: '', appointment_date: '', appointment_time: '', reason: '' });
            fetchData();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create appointment');
        } finally {
            setSubmitting(false);
        }
    };

    const updateStatus = async (id, status) => {
        try {
            await api.patch(`/appointments/${id}/status`, { status });
            fetchData();
        } catch (err) {
            alert(err.response?.data?.message || 'Update failed');
        }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 className="fw-bold mb-0"><i className="bi bi-calendar-event me-2"></i>Appointments</h4>
                <button className="btn btn-primary" onClick={openAddModal}>
                    <i className="bi bi-plus-lg me-1"></i>Add Appointment
                </button>
            </div>

            <div className="row g-2 mb-3">
                <div className="col-auto">
                    <select className="form-select form-select-sm" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                        <option value="">All Status</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>
                <div className="col-auto">
                    <input type="date" className="form-control form-control-sm" value={dateFilter} onChange={e => setDateFilter(e.target.value)} />
                </div>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>Appt No.</th>
                                    <th>Patient</th>
                                    <th>Doctor</th>
                                    <th>Date</th>
                                    <th>Time</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((item, idx) => (
                                    <tr key={item.id}>
                                        <td>{idx + 1}</td>
                                        <td><span className="badge bg-secondary">{item.appointment_number}</span></td>
                                        <td>{item.patient?.name || item.patient?.first_name} {item.patient?.last_name || ''}</td>
                                        <td>{item.doctor?.name || item.doctor?.first_name} {item.doctor?.last_name || ''}</td>
                                        <td>{item.appointment_date}</td>
                                        <td>{item.appointment_time}</td>
                                        <td>
                                            <span className={`badge bg-${item.status === 'completed' ? 'success' : item.status === 'cancelled' ? 'danger' : item.status === 'confirmed' ? 'info' : 'warning'}`}>
                                                {item.status}
                                            </span>
                                        </td>
                                        <td>
                                            {item.status === 'scheduled' && (
                                                <>
                                                    <button className="btn btn-sm btn-outline-success me-1" onClick={() => updateStatus(item.id, 'confirmed')}>
                                                        <i className="bi bi-check-circle"></i>
                                                    </button>
                                                    <button className="btn btn-sm btn-outline-danger me-1" onClick={() => updateStatus(item.id, 'cancelled')}>
                                                        <i className="bi bi-x-circle"></i>
                                                    </button>
                                                </>
                                            )}
                                            {item.status === 'confirmed' && (
                                                <button className="btn btn-sm btn-outline-success me-1" onClick={() => updateStatus(item.id, 'completed')}>
                                                    <i className="bi bi-check2"></i> Complete
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && (
                                    <tr><td colSpan="8" className="text-center text-muted py-4">No appointments found</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {showModal && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title"><i className="bi bi-calendar-plus me-2"></i>New Appointment</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="mb-3">
                                        <PatientSelect
                                            patients={patients}
                                            value={form.patient_id}
                                            onChange={(val) => setForm({ ...form, patient_id: val })}
                                            onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                                        />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Doctor <span className="text-danger">*</span></label>
                                        <select className="form-select" value={form.doctor_id} onChange={e => setForm({ ...form, doctor_id: e.target.value })} required>
                                            <option value="">Select Doctor</option>
                                            {doctors.map(d => (
                                                <option key={d.id} value={d.id}>{d.name || `${d.first_name} ${d.last_name}`}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="row g-2">
                                        <div className="col-md-6">
                                            <label className="form-label">Date <span className="text-danger">*</span></label>
                                            <input type="date" className="form-control" value={form.appointment_date} onChange={e => setForm({ ...form, appointment_date: e.target.value })} required />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Time <span className="text-danger">*</span></label>
                                            <input type="time" className="form-control" value={form.appointment_time} onChange={e => setForm({ ...form, appointment_time: e.target.value })} required />
                                        </div>
                                    </div>
                                    <div className="mb-3 mt-2">
                                        <label className="form-label">Reason</label>
                                        <textarea className="form-control" rows="2" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                                        {submitting ? 'Saving...' : 'Save Appointment'}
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
