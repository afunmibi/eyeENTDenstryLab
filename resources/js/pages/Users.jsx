import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { getSpecialtyMeta, normalizeSpecialties } from '../config/specialties';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';

const ALL_ROLES = [
    { slug: 'admin', label: 'Admin (Full Clinic Control)', desc: 'Full access to all subscribed modules, staff, settings & subscription' },
    { slug: 'doctor', label: 'Doctor', desc: 'Clinical exams, consultations, prescriptions, appointments & reports' },
    { slug: 'nurse', label: 'Nurse', desc: 'Patient queues, triage, visits, admissions & prescriptions' },
    { slug: 'accountant', label: 'Accountant / Finance', desc: 'Billing, invoices, service prices, revenue reports & transactions' },
    { slug: 'desk-officer', label: 'Front Desk Officer', desc: 'Patient registration, visits, appointments, queues & billing' },
    { slug: 'receptionist', label: 'Receptionist', desc: 'Patient registration, visits, appointments, queues & billing' },
    { slug: 'cashier', label: 'Cashier', desc: 'Billing payments, transactions & Pharmacy POS checkout' },
    { slug: 'pharmacist', label: 'Pharmacist', desc: 'Pharmacy drugs, POS sales, purchases, stock & prescriptions' },
    { slug: 'dentist', label: 'Dentist', desc: 'Dental clinic exams, 32-tooth chart, treatment plans & lab cases' },
    { slug: 'optometrist', label: 'Optometrist', desc: 'Eye clinic exams, optical prescriptions & eye surgeries' },
    { slug: 'ent-specialist', label: 'ENT Specialist', desc: 'ENT clinic exams & clinical care' },
    { slug: 'lab-technician', label: 'Lab Technician', desc: 'Laboratory tests, requests & results' },
    { slug: 'radiologist', label: 'Radiologist', desc: 'Radiology imaging tests, requests & reports' },
    { slug: 'physiotherapist', label: 'Physiotherapist', desc: 'Physiotherapy exams & therapy sessions' },
    { slug: 'psychiatrist', label: 'Psychiatrist', desc: 'Psychiatry exams & consultations' },
    { slug: 'cardiologist', label: 'Cardiologist', desc: 'Cardiology exams & clinical care' },
    { slug: 'oncologist', label: 'Oncologist', desc: 'Radiotherapy & oncology treatments' },
];

const GENERAL_ROLE_SLUGS = ['admin', 'doctor', 'nurse', 'accountant', 'desk-officer', 'receptionist', 'cashier'];

export default function Users() {
    const { user: currentUser } = useAuth();
    const [data, setData] = useState([]);
    const [meta, setMeta] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({ name: '', email: '', password: '', password_confirmation: '', role: '' });

    const tenantSpecs = normalizeSpecialties(
        currentUser?.tenant?.specialties,
        currentUser?.tenant?.specialty || 'all'
    );
    const hasAllSpecs = Boolean(currentUser?.is_super_admin) || tenantSpecs.includes('all');
    const allowedRoleSlugs = hasAllSpecs
        ? ALL_ROLES.map((r) => r.slug)
        : [
            ...GENERAL_ROLE_SLUGS,
            ...tenantSpecs.map((sk) => getSpecialtyMeta(sk)?.roleSlug).filter(Boolean),
        ];

    const isSingleSpecialty = !hasAllSpecs && tenantSpecs.length === 1;
    const allowedRoleSlug = isSingleSpecialty ? getSpecialtyMeta(tenantSpecs[0])?.roleSlug : null;

    const roles = hasAllSpecs
        ? ALL_ROLES
        : ALL_ROLES.filter((r) => allowedRoleSlugs.includes(r.slug));

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async (page = 1) => {
        try {
            setLoading(true);
            const res = await api.get('/users', { params: { page } });
            const parsed = extractPagination(res.data);
            setData(parsed.items);
            setMeta(parsed.meta);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading users');
        } finally {
            setLoading(false);
        }
    };

    const openAddModal = () => {
        setEditing(null);
        setForm({ name: '', email: '', password: '', password_confirmation: '', role: allowedRoleSlug || '' });
        setShowModal(true);
    };

    const openEditModal = (user) => {
        setEditing(user.id);
        const roleSlug = user.role?.slug || (typeof user.role === 'string' ? user.role : '');
        setForm({ name: user.name, email: user.email, password: '', password_confirmation: '', role: roleSlug });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const payload = { ...form };
            if (!payload.password) delete payload.password;
            if (!payload.password_confirmation) delete payload.password_confirmation;
            if (isSingleSpecialty) {
                payload.specialty = tenantSpecs[0];
            }
            if (editing) {
                await api.put(`/users/${editing}`, payload);
            } else {
                await api.post('/users', payload);
            }
            setShowModal(false);
            fetchData();
        } catch (err) {
            const validationErrors = err.response?.data?.errors;
            const firstMsg = validationErrors ? Object.values(validationErrors).flat()[0] : null;
            alert(firstMsg || err.response?.data?.message || 'Failed to save');
        } finally {
            setSubmitting(false);
        }
    };

    const assignRole = async (userId, role) => {
        try {
            await api.put(`/users/${userId}`, { role });
            fetchData();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to assign role');
        }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border text-primary"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                    <h4 className="fw-bold mb-0"><i className="bi bi-people me-2"></i>Clinic Staff &amp; Users</h4>
                    <p className="text-muted small mb-0">Add Doctors, Admins, Nurses, Accountants/Finance, Front Desk Officers, Cashiers &amp; Specialists</p>
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <ExportButtons
                        filename="clinic-staff"
                        title="Clinic Staff Directory"
                        columns={[
                            { header: 'Name', key: 'name' },
                            { header: 'Email', key: 'email' },
                            { header: 'Role', accessor: (u) => u.role?.name || u.role || '—' },
                            { header: 'Status', accessor: (u) => u.is_active === false ? 'Inactive' : 'Active' },
                        ]}
                        rows={data}
                    />
                    <button className="btn btn-primary btn-sm" onClick={openAddModal}>
                        <i className="bi bi-plus-lg me-1"></i>Add Staff Member
                    </button>
                </div>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Role</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((u, i) => {
                                    const roleSlug = u.role?.slug || (typeof u.role === 'string' ? u.role : '');
                                    return (
                                        <tr key={u.id}>
                                            <td>{i + 1}</td>
                                            <td className="fw-medium">{u.name}</td>
                                            <td>{u.email}</td>
                                            <td>
                                                <select
                                                    className="form-select form-select-sm"
                                                    value={roleSlug}
                                                    onChange={e => assignRole(u.id, e.target.value)}
                                                    style={{ width: 'auto' }}
                                                >
                                                    {!roleSlug && <option value="">Select Role</option>}
                                                    {roles.map(r => (
                                                        <option key={r.slug} value={r.slug}>{r.label}</option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td>
                                                <button className="btn btn-sm btn-outline-warning" onClick={() => openEditModal(u)}>
                                                    <i className="bi bi-pencil"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {data.length === 0 && <tr><td colSpan="5" className="text-center text-muted py-3">No users found</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
                <Pagination meta={meta} onPageChange={(p) => fetchData(p)} />
            </div>

            {showModal && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">{editing ? 'Edit User' : 'Add User'}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="mb-3">
                                        <label className="form-label">Name <span className="text-danger">*</span></label>
                                        <input type="text" className="form-control" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Email <span className="text-danger">*</span></label>
                                        <input type="email" className="form-control" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Password {!editing && <span className="text-danger">*</span>}</label>
                                        <input type="password" className="form-control" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder={editing ? 'Leave blank to keep current' : ''} required={!editing} />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Confirm Password {!editing && <span className="text-danger">*</span>}</label>
                                        <input type="password" className="form-control" value={form.password_confirmation} onChange={e => setForm({ ...form, password_confirmation: e.target.value })} required={!editing} />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Role <span className="text-danger">*</span></label>
                                        <select className="form-select" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} required>
                                            <option value="">Select Role</option>
                                            {roles.map(r => (
                                                <option key={r.slug} value={r.slug}>{r.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                                        {submitting ? 'Saving...' : editing ? 'Update' : 'Create'}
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
