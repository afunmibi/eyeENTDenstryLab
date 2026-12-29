import { useState, useEffect } from 'react';
import api from '../services/api';
import ClearanceControl, { isOrderCleared } from '../components/ClearanceControl';
import { exportDocumentPDF } from '../utils/exportUtils';

export default function Prescriptions() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [selected, setSelected] = useState(null);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/prescriptions');
            setData(res.data.data || res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading prescriptions');
        } finally {
            setLoading(false);
        }
    };

    const viewDetails = async (prescription) => {
        try {
            const res = await api.get(`/prescriptions/${prescription.id}`);
            setSelected(res.data.data || res.data);
        } catch (_) {
            setSelected(prescription);
        }
        setShowDetailModal(true);
    };

    const updateStatus = async (id, status) => {
        try {
            await api.patch(`/prescriptions/${id}/status`, { status });
            fetchData();
        } catch (err) {
            alert(err.response?.data?.message || 'Update failed');
        }
    };

    const dispense = async (id) => {
        try {
            await api.post(`/prescriptions/${id}/dispense`);
            fetchData();
        } catch (err) {
            alert(err.response?.data?.message || 'Dispense failed');
        }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 className="fw-bold mb-0"><i className="bi bi-file-text me-2"></i>Prescriptions</h4>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>Patient</th>
                                    <th>Doctor</th>
                                    <th>Status</th>
                                    <th>Payment / PA</th>
                                    <th>Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((p, i) => (
                                    <tr key={p.id}>
                                        <td>{p.id}</td>
                                        <td>{p.patient?.name || p.patient?.first_name} {p.patient?.last_name || ''}</td>
                                        <td>{p.doctor?.name || p.doctor?.first_name} {p.doctor?.last_name || ''}</td>
                                        <td>
                                            <span className={`badge bg-${p.status === 'dispensed' ? 'success' : p.status === 'cancelled' ? 'danger' : 'warning'}`}>
                                                {p.status}
                                            </span>
                                        </td>
                                        <td>
                                            <ClearanceControl row={p} endpoint={`/prescriptions/${p.id}/confirm-clearance`} onCleared={fetchData} />
                                        </td>
                                        <td>{p.created_at}</td>
                                        <td className="text-nowrap">
                                            <button
                                                className="btn btn-sm btn-outline-danger me-1"
                                                title="Download Prescription PDF"
                                                onClick={() => exportDocumentPDF(`prescription-${p.id}`, `MEDICAL PRESCRIPTION #${p.id}`, {
                                                    meta: [
                                                        { label: 'Rx #', value: `RX-${p.id}` },
                                                        { label: 'Status', value: String(p.status || '').toUpperCase() },
                                                        { label: 'Patient', value: `${p.patient?.first_name || p.patient?.name || ''} ${p.patient?.last_name || ''}`.trim() || '—' },
                                                        { label: 'Prescribing Doctor', value: `${p.doctor?.first_name || p.doctor?.name || ''} ${p.doctor?.last_name || ''}`.trim() || '—' },
                                                        { label: 'Date', value: p.created_at ? new Date(p.created_at).toLocaleString() : '—' },
                                                    ],
                                                    columns: [
                                                        { header: 'Medication', accessor: (it) => it.drug?.name || it.drug_name || '—' },
                                                        { header: 'Dosage', key: 'dosage' },
                                                        { header: 'Frequency', key: 'frequency' },
                                                        { header: 'Duration', key: 'duration' },
                                                        { header: 'Qty', key: 'quantity' },
                                                    ],
                                                    rows: p.items || p.prescription_items || [],
                                                    sections: p.notes ? [{ heading: 'Instructions / Notes', body: p.notes }] : [],
                                                })}
                                            >
                                                <i className="bi bi-file-earmark-pdf"></i>
                                            </button>
                                            <button className="btn btn-sm btn-outline-info me-1" onClick={() => viewDetails(p)}>
                                                <i className="bi bi-eye"></i>
                                            </button>
                                            {p.status === 'active' && (
                                                <>
                                                    <button
                                                        className="btn btn-sm btn-outline-success me-1"
                                                        disabled={!isOrderCleared(p)}
                                                        title={isOrderCleared(p) ? 'Dispense medication' : 'Confirm payment or PA code first'}
                                                        onClick={() => dispense(p.id)}
                                                    >
                                                        <i className="bi bi-capsule"></i> Dispense
                                                    </button>
                                                    <button className="btn btn-sm btn-outline-danger" onClick={() => updateStatus(p.id, 'cancelled')}>
                                                        <i className="bi bi-x-circle"></i>
                                                    </button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {data.length === 0 && <tr><td colSpan="6" className="text-center text-muted py-3">No prescriptions</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {showDetailModal && selected && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Prescription #{selected.id}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowDetailModal(false)} />
                            </div>
                            <div className="modal-body">
                                <p><strong>Patient:</strong> {selected.patient?.name || selected.patient?.first_name} {selected.patient?.last_name || ''}</p>
                                <p><strong>Doctor:</strong> {selected.doctor?.name || selected.doctor?.first_name} {selected.doctor?.last_name || ''}</p>
                                <p><strong>Status:</strong> <span className={`badge bg-${selected.status === 'dispensed' ? 'success' : 'warning'}`}>{selected.status}</span></p>
                                <p><strong>Date:</strong> {selected.created_at}</p>
                                <hr />
                                <h6>Prescription Items</h6>
                                <table className="table table-sm">
                                    <thead>
                                        <tr>
                                            <th>Drug</th>
                                            <th>Dosage</th>
                                            <th>Frequency</th>
                                            <th>Duration</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(selected.items || selected.prescription_items || []).map((item, i) => (
                                            <tr key={i}>
                                                <td>{item.drug?.name || item.drug_name}</td>
                                                <td>{item.dosage}</td>
                                                <td>{item.frequency}</td>
                                                <td>{item.duration}</td>
                                            </tr>
                                        ))}
                                        {(!selected.items && !selected.prescription_items) && (
                                            <tr><td colSpan="4" className="text-muted text-center">No items</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowDetailModal(false)}>Close</button>
                                {selected.status === 'active' && (
                                    <button type="button" className="btn btn-success" onClick={() => { dispense(selected.id); setShowDetailModal(false); }}>
                                        <i className="bi bi-capsule me-1"></i>Dispense
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
