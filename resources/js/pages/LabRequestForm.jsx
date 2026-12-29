import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import PatientSelect from '../components/PatientSelect';

export default function LabRequestForm() {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEdit = Boolean(id);
    const [form, setForm] = useState({
        patient_id: '', visit_id: '', lab_test_id: '', clinical_notes: '', priority: 'routine'
    });
    const [patients, setPatients] = useState([]);
    const [labTests, setLabTests] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchPatients();
        fetchLabTests();
        if (isEdit) fetchRequest();
    }, [id]);

    const fetchPatients = async () => {
        const res = await api.get('/patients', { params: { per_page: 200 } });
        const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setPatients(list);
    };

    const fetchLabTests = async () => {
        const res = await api.get('/lab/tests');
        const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setLabTests(list);
    };

    const fetchRequest = async () => {
        const res = await api.get(`/lab/requests/${id}`);
        const d = res.data?.data || res.data;
        if (d) setForm({ patient_id: d.patient_id, visit_id: d.visit_id, lab_test_id: d.lab_test_id, clinical_notes: d.clinical_notes || '', priority: d.priority || 'routine' });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            if (isEdit) {
                await api.put(`/lab/requests/${id}`, form);
            } else {
                await api.post('/lab/requests', form);
            }
            navigate('/laboratory');
        } catch (err) {
            setError(err.response?.data?.message || 'Error saving lab request');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="container-fluid p-4">
            <div className="card">
                <div className="card-header">
                    <h5 className="mb-0">{isEdit ? 'Edit Lab Request' : 'New Lab Request'}</h5>
                </div>
                <div className="card-body">
                    {error && <div className="alert alert-danger">{error}</div>}
                    <form onSubmit={handleSubmit}>
                        <div className="row g-3">
                            <div className="col-md-6">
                                <PatientSelect
                                    patients={patients}
                                    value={form.patient_id}
                                    onChange={(val) => setForm({ ...form, patient_id: val })}
                                    onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                                />
                            </div>
                            <div className="col-md-6">
                                <label className="form-label">Lab Test</label>
                                <select className="form-select" value={form.lab_test_id} onChange={e => setForm({...form, lab_test_id: e.target.value})} required>
                                    <option value="">Select Test</option>
                                    {labTests.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                                </select>
                            </div>
                            <div className="col-md-6">
                                <label className="form-label">Priority</label>
                                <select className="form-select" value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}>
                                    <option value="routine">Routine</option>
                                    <option value="urgent">Urgent</option>
                                    <option value="stat">STAT</option>
                                </select>
                            </div>
                            <div className="col-12">
                                <label className="form-label">Clinical Notes</label>
                                <textarea className="form-control" rows="3" value={form.clinical_notes} onChange={e => setForm({...form, clinical_notes: e.target.value})} />
                            </div>
                        </div>
                        <div className="mt-4 d-flex gap-2">
                            <button type="submit" className="btn btn-primary" disabled={loading}>
                                {loading ? 'Saving...' : (isEdit ? 'Update' : 'Create Request')}
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={() => navigate('/laboratory')}>Cancel</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
