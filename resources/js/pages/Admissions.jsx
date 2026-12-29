import { useState, useEffect } from 'react';
import api from '../services/api';
import PatientSelect from '../components/PatientSelect';
import ClearanceControl from '../components/ClearanceControl';
import { exportDocumentPDF } from '../utils/exportUtils';

export default function Admissions() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [beds, setBeds] = useState([]);
    const [patients, setPatients] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({ patient_id: '', bed_id: '', doctor_id: '', reason: '', billing_type: 'cash', pa_code: '', payment_confirmed: false });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/admissions');
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading admissions');
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = async () => {
        try {
            const [pRes, dRes, bRes] = await Promise.all([
                api.get('/patients', { params: { per_page: 200 } }),
                api.get('/users', { params: { role: 'doctor', per_page: 200 } }),
                api.get('/admissions/available-beds'),
            ]);
            setPatients(pRes.data.data || pRes.data);
            setDoctors(dRes.data.data || dRes.data);
            setBeds(bRes.data.data || bRes.data);
        } catch (_) {}
        setForm({ patient_id: '', bed_id: '', doctor_id: '', reason: '', billing_type: 'cash', pa_code: '', payment_confirmed: false });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await api.post('/admissions', form);
            setShowModal(false);
            fetchData();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to admit patient');
        } finally { setSubmitting(false); }
    };

    const discharge = async (id) => {
        if (!confirm('Discharge this patient?')) return;
        try {
            await api.post(`/admissions/${id}/discharge`);
            fetchData();
        } catch (err) {
            alert(err.response?.data?.message || 'Discharge failed');
        }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 className="fw-bold mb-0"><i className="bi bi-hospital me-2"></i>Admissions</h4>
                <div>
                    <span className="badge bg-success me-2 fs-6">{beds.filter(b => b.is_available !== false).length || '?'} Available Beds</span>
                    <button className="btn btn-primary" onClick={openAddModal}>
                        <i className="bi bi-plus-lg me-1"></i>Admit Patient
                    </button>
                </div>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>Patient</th>
                                    <th>Bed</th>
                                    <th>Ward</th>
                                    <th>Doctor</th>
                                    <th>Payment / PA</th>
                                    <th>Admitted At</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((a, i) => (
                                    <tr key={a.id}>
                                        <td>{i + 1}</td>
                                        <td>{a.patient?.name || a.patient?.first_name} {a.patient?.last_name || ''}</td>
                                        <td>{a.bed?.bed_number || a.bed_number || '-'}</td>
                                        <td>{a.bed?.ward?.name || a.ward_name || '-'}</td>
                                        <td>{a.admitting_doctor?.name || a.doctor?.name || a.doctor?.first_name || '—'}</td>
                                        <td>
                                            <ClearanceControl row={a} endpoint={`/admissions/${a.id}/confirm-clearance`} onCleared={fetchData} />
                                        </td>
                                        <td className="small">{a.admitted_at ? new Date(a.admitted_at).toLocaleString() : '—'}</td>
                                        <td>
                                            <span className={`badge bg-${a.status === 'admitted' || a.status === 'active' ? 'success' : 'secondary'} text-uppercase`}>
                                                {a.status}
                                            </span>
                                        </td>
                                        <td className="text-nowrap">
                                            <button
                                                className="btn btn-sm btn-outline-danger me-1"
                                                title="Download Admission / Discharge Summary PDF"
                                                onClick={() => exportDocumentPDF(`admission-${a.id}`, a.status === 'discharged' ? 'OFFICIAL DISCHARGE SUMMARY' : 'INPATIENT ADMISSION RECORD', {
                                                    meta: [
                                                        { label: 'Admission #', value: `ADM-${a.id}` },
                                                        { label: 'Status', value: String(a.status || '').toUpperCase() },
                                                        { label: 'Patient', value: `${a.patient?.first_name || a.patient?.name || ''} ${a.patient?.last_name || ''}`.trim() || '—' },
                                                        { label: 'Doctor', value: a.admitting_doctor?.name || '—' },
                                                        { label: 'Ward / Bed', value: `${a.bed?.ward?.name || '—'} / ${a.bed?.bed_number || '—'}` },
                                                        { label: 'Billing / PA', value: a.pa_code ? `${String(a.billing_type).toUpperCase()} (PA: ${a.pa_code})` : String(a.payment_clearance || 'cash').toUpperCase() },
                                                        { label: 'Admitted At', value: a.admitted_at ? new Date(a.admitted_at).toLocaleString() : '—' },
                                                        { label: 'Discharged At', value: a.discharged_at ? new Date(a.discharged_at).toLocaleString() : 'Inpatient' },
                                                    ],
                                                    sections: [
                                                        { heading: 'Diagnosis / Reason', body: a.diagnosis || a.reason || '—' },
                                                        { heading: 'Treatment / Discharge Summary', body: a.treatment_summary || a.discharge_notes || '—' },
                                                    ],
                                                })}
                                            >
                                                <i className="bi bi-file-earmark-pdf" />
                                            </button>
                                            {(a.status === 'admitted' || a.status === 'active') && (
                                                <button className="btn btn-sm btn-outline-danger" onClick={() => discharge(a.id)}>
                                                    <i className="bi bi-box-arrow-right me-1"></i>Discharge
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && <tr><td colSpan="8" className="text-center text-muted py-3">No admissions</td></tr>}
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
                                <h5 className="modal-title"><i className="bi bi-person-plus me-2"></i>Admit Patient</h5>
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
                                        <label className="form-label">Bed <span className="text-danger">*</span></label>
                                        <select className="form-select" value={form.bed_id} onChange={e => setForm({ ...form, bed_id: e.target.value })} required>
                                            <option value="">Select Bed</option>
                                            {beds.map(b => (
                                                <option key={b.id} value={b.id}>{b.bed_number} - {b.ward?.name || b.ward_name} {b.is_available === false ? '(Occupied)' : ''}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Attending Doctor</label>
                                        <select className="form-select" value={form.doctor_id} onChange={e => setForm({ ...form, doctor_id: e.target.value })}>
                                            <option value="">Select Doctor</option>
                                            {doctors.map(d => (
                                                <option key={d.id} value={d.id}>{d.name || `${d.first_name} ${d.last_name}`}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Reason for Admission</label>
                                        <textarea className="form-control" rows="2" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
                                    </div>
                                    <div className="row g-2 mb-2">
                                        <div className="col-md-6">
                                            <label className="form-label small fw-semibold">Billing / Coverage Type</label>
                                            <select className="form-select form-select-sm" value={form.billing_type} onChange={e => setForm({ ...form, billing_type: e.target.value })}>
                                                <option value="cash">Cash (Deposit / Payment Required)</option>
                                                <option value="nhia">NHIA (PA Code Required)</option>
                                                <option value="hmo">Private HMO (PA Code Required)</option>
                                                <option value="private">Private / VIP (Exempt)</option>
                                                <option value="corporate">Corporate Retainership (Exempt)</option>
                                            </select>
                                        </div>
                                        {(form.billing_type === 'nhia' || form.billing_type === 'hmo') && (
                                            <div className="col-md-6">
                                                <label className="form-label small fw-semibold">PA Authorization Code <span className="text-danger">*</span></label>
                                                <input type="text" required className="form-control form-control-sm" placeholder="PA-2026-..." value={form.pa_code} onChange={e => setForm({ ...form, pa_code: e.target.value })} />
                                            </div>
                                        )}
                                        {form.billing_type === 'cash' && (
                                            <div className="col-md-6 d-flex align-items-end">
                                                <div className="form-check form-switch">
                                                    <input className="form-check-input" type="checkbox" id="admPayConfirm" checked={form.payment_confirmed} onChange={e => setForm({ ...form, payment_confirmed: e.target.checked })} />
                                                    <label className="form-check-label small fw-semibold" htmlFor="admPayConfirm">Admission Deposit Paid / Confirmed</label>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                                        {submitting ? 'Admitting...' : 'Admit Patient'}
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
