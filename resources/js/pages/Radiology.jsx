import { useState, useEffect } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import ClearanceControl, { isOrderCleared } from '../components/ClearanceControl';
import { exportDocumentPDF } from '../utils/exportUtils';

function RadiologyTests() {
    const [tests, setTests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', description: '', price: '' });
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const fetchTests = async () => {
        setLoading(true);
        try {
            const res = await api.get('/radiology/tests');
            setTests(res.data.data || res.data);
        } catch (_) {} finally { setLoading(false); }
    };

    useEffect(() => { fetchTests(); }, []);

    const openEdit = (test) => {
        setEditing(test.id);
        setForm({ name: test.name, description: test.description || '', price: test.price || '' });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            if (editing) {
                await api.put(`/radiology/tests/${editing}`, form);
            } else {
                await api.post('/radiology/tests', form);
            }
            setShowModal(false);
            setForm({ name: '', description: '', price: '' });
            setEditing(null);
            fetchTests();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed');
        } finally { setSubmitting(false); }
    };

    const handleDelete = async (id) => {
        if (!confirm('Delete this test?')) return;
        try {
            await api.delete(`/radiology/tests/${id}`);
            fetchTests();
        } catch (err) { alert(err.response?.data?.message || 'Delete failed'); }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;

    return (
        <>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h5 className="mb-0">Radiology Tests Catalog</h5>
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <ExportButtons
                        filename="radiology-tests"
                        title="Radiology Tests Catalog"
                        columns={[
                            { header: 'Name', key: 'name' },
                            { header: 'Description', key: 'description' },
                            { header: 'Price (₦)', accessor: (t) => t.price ? `₦${Number(t.price).toLocaleString()}` : '—' },
                        ]}
                        rows={tests}
                    />
                    <button className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setForm({ name: '', description: '', price: '' }); setShowModal(true); }}>
                        <i className="bi bi-plus-lg me-1"></i>Add Test
                    </button>
                </div>
            </div>
            <div className="table-responsive">
                <table className="table table-hover">
                    <thead className="table-light">
                        <tr>
                            <th>#</th>
                            <th>Name</th>
                            <th>Description</th>
                            <th>Price</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tests.map((t, i) => (
                            <tr key={t.id}>
                                <td>{i + 1}</td>
                                <td>{t.name}</td>
                                <td>{t.description || '-'}</td>
                                <td>{t.price ? `₦${Number(t.price).toLocaleString()}` : '-'}</td>
                                <td>
                                    <button className="btn btn-sm btn-outline-warning me-1" onClick={() => openEdit(t)}><i className="bi bi-pencil"></i></button>
                                    <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(t.id)}><i className="bi bi-trash"></i></button>
                                </td>
                            </tr>
                        ))}
                        {tests.length === 0 && <tr><td colSpan="5" className="text-center text-muted py-3">No tests</td></tr>}
                    </tbody>
                </table>
            </div>

            {showModal && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">{editing ? 'Edit Test' : 'Add Test'}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="mb-3">
                                        <label className="form-label">Name <span className="text-danger">*</span></label>
                                        <input type="text" className="form-control" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Description</label>
                                        <textarea className="form-control" rows="2" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Price</label>
                                        <input type="number" step="0.01" className="form-control" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} />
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
        </>
    );
}

function RadiologyRequests() {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [showResultModal, setShowResultModal] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [result, setResult] = useState('');

    const fetchRequests = async () => {
        setLoading(true);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            const res = await api.get('/radiology/requests', { params });
            setRequests(res.data.data || res.data);
        } catch (_) {} finally { setLoading(false); }
    };

    useEffect(() => { fetchRequests(); }, [statusFilter]);

    const updateStatus = async (id, status) => {
        try {
            await api.patch(`/radiology/requests/${id}/status`, { status });
            fetchRequests();
        } catch (err) { alert(err.response?.data?.message || 'Update failed'); }
    };

    const handleUploadResult = async (e) => {
        e.preventDefault();
        try {
            await api.post(`/radiology/requests/${selectedRequest.id}/result`, { result });
            setShowResultModal(false);
            setResult('');
            setSelectedRequest(null);
            fetchRequests();
        } catch (err) { alert(err.response?.data?.message || 'Failed'); }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;

    return (
        <>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h5 className="mb-0">Radiology Requests</h5>
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <ExportButtons
                        filename="radiology-requests-reports"
                        title="Radiology Requests & Reports"
                        columns={[
                            { header: 'Patient', accessor: (r) => `${r.patient?.first_name || r.patient?.name || ''} ${r.patient?.last_name || ''}`.trim() },
                            { header: 'Imaging / Test', accessor: (r) => r.test?.name || r.radiology_test_name || '—' },
                            { header: 'Doctor', accessor: (r) => `${r.doctor?.first_name || r.doctor?.name || ''} ${r.doctor?.last_name || ''}`.trim() },
                            { header: 'Status', key: 'status' },
                            { header: 'Findings', key: 'result' },
                        ]}
                        rows={requests}
                    />
                    <select className="form-select form-select-sm w-auto" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                        <option value="">All Status</option>
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>
            </div>
            <div className="table-responsive">
                <table className="table table-hover">
                    <thead className="table-light">
                        <tr>
                            <th>#</th>
                            <th>Patient</th>
                            <th>Test</th>
                            <th>Doctor</th>
                            <th>Status</th>
                            <th>Payment / PA</th>
                            <th>Findings</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {requests.map((r, i) => (
                            <tr key={r.id}>
                                <td>{i + 1}</td>
                                <td>{r.patient?.name || r.patient?.first_name} {r.patient?.last_name || ''}</td>
                                <td>{r.test?.name || r.radiology_test_name}</td>
                                <td>{r.doctor?.name || r.doctor?.first_name} {r.doctor?.last_name || ''}</td>
                                <td>
                                    <span className={`badge bg-${r.status === 'completed' ? 'success' : r.status === 'in_progress' ? 'info' : r.status === 'cancelled' ? 'danger' : 'warning'}`}>
                                        {r.status}
                                    </span>
                                </td>
                                <td>
                                    <ClearanceControl row={r} endpoint={`/radiology/requests/${r.id}/confirm-clearance`} onCleared={fetchRequests} />
                                </td>
                                <td className="small">{r.result || '-'}</td>
                                <td className="text-nowrap">
                                    <button
                                        className="btn btn-sm btn-outline-danger me-1"
                                        title="Download Radiology Report PDF"
                                        onClick={() => exportDocumentPDF(`radiology-report-${r.id}`, 'RADIOLOGY & IMAGING REPORT', {
                                            meta: [
                                                { label: 'Imaging Ref #', value: `RAD-${r.id}` },
                                                { label: 'Status', value: String(r.status || '').toUpperCase() },
                                                { label: 'Patient', value: `${r.patient?.first_name || r.patient?.name || ''} ${r.patient?.last_name || ''}`.trim() || '—' },
                                                { label: 'Referring Doctor', value: `${r.doctor?.first_name || r.doctor?.name || ''} ${r.doctor?.last_name || ''}`.trim() || '—' },
                                                { label: 'Procedure / Scan', value: r.test?.name || r.radiology_test_name || '—' },
                                                { label: 'Date', value: r.created_at ? new Date(r.created_at).toLocaleString() : '—' },
                                            ],
                                            sections: [
                                                { heading: 'Radiologist Findings & Impression', body: r.result || 'Report pending' },
                                                { heading: 'Clinical Notes', body: r.notes || '—' },
                                            ],
                                        })}
                                    >
                                        <i className="bi bi-file-earmark-pdf me-1"></i>PDF
                                    </button>
                                    {r.status === 'pending' && (
                                        <button
                                            className="btn btn-sm btn-outline-info me-1"
                                            disabled={!isOrderCleared(r)}
                                            title={isOrderCleared(r) ? 'Start radiology scan' : 'Confirm payment or PA code first'}
                                            onClick={() => updateStatus(r.id, 'in_progress')}
                                        >
                                            Start
                                        </button>
                                    )}
                                    {(r.status === 'pending' || r.status === 'in_progress') && (
                                        <button className="btn btn-sm btn-outline-success" onClick={() => { setSelectedRequest(r); setResult(r.result || ''); setShowResultModal(true); }}>
                                            <i className="bi bi-upload"></i> Result
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {requests.length === 0 && <tr><td colSpan="7" className="text-center text-muted py-3">No requests</td></tr>}
                    </tbody>
                </table>
            </div>

            {showResultModal && selectedRequest && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Upload Result / Findings</h5>
                                <button type="button" className="btn-close" onClick={() => setShowResultModal(false)} />
                            </div>
                            <form onSubmit={handleUploadResult}>
                                <div className="modal-body">
                                    <p><strong>Test:</strong> {selectedRequest.test?.name || selectedRequest.radiology_test_name}</p>
                                    <p><strong>Patient:</strong> {selectedRequest.patient?.name || selectedRequest.patient?.first_name} {selectedRequest.patient?.last_name || ''}</p>
                                    <div className="mb-3">
                                        <label className="form-label">Findings <span className="text-danger">*</span></label>
                                        <textarea className="form-control" rows="4" value={result} onChange={e => setResult(e.target.value)} required />
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowResultModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-success" onClick={() => updateStatus(selectedRequest.id, 'completed')}>Save & Complete</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default function Radiology() {
    const [activeTab, setActiveTab] = useState('tests');

    return (
        <div className="container-fluid p-4">
            <h4 className="fw-bold mb-3"><i className="bi bi-activity me-2"></i>Radiology</h4>
            <ul className="nav nav-tabs mb-3">
                <li className="nav-item">
                    <button className={`nav-link ${activeTab === 'tests' ? 'active' : ''}`} onClick={() => setActiveTab('tests')}>
                        <i className="bi bi-list-check me-1"></i>Radiology Tests Catalog
                    </button>
                </li>
                <li className="nav-item">
                    <button className={`nav-link ${activeTab === 'requests' ? 'active' : ''}`} onClick={() => setActiveTab('requests')}>
                        <i className="bi bi-clipboard-data me-1"></i>Radiology Requests
                    </button>
                </li>
            </ul>
            <div className="card border-0 shadow-sm">
                <div className="card-body">
                    {activeTab === 'tests' ? <RadiologyTests /> : <RadiologyRequests />}
                </div>
            </div>
        </div>
    );
}
