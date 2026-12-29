import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import PatientSelect from '../components/PatientSelect';
import Pagination, { extractPagination } from '../components/Pagination';

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const todayStr = () => new Date().toISOString().slice(0, 10);

const SCHEME_LABELS = {
  nhia: 'NHIA',
  private_hmo: 'Private HMO',
  state_scheme: 'State Health Scheme',
  corporate: 'Corporate Retainership',
};

const CLAIM_BADGE = {
  draft: 'secondary',
  submitted: 'info text-dark',
  approved: 'primary',
  paid: 'success',
  rejected: 'danger',
};

export default function HmoNhia() {
  const [tab, setTab] = useState('claims');
  const [summary, setSummary] = useState({
    active_providers: 0, active_enrollees: 0, total_claimed: 0,
    pending_claims_amount: 0, approved_claims_amount: 0, paid_claims_amount: 0, total_copay: 0,
  });
  const [providers, setProviders] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [enrMeta, setEnrMeta] = useState(null);
  const [claims, setClaims] = useState([]);
  const [clmMeta, setClmMeta] = useState(null);
  const [patients, setPatients] = useState([]);
  const [providerFilter, setProviderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  // Modals
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimForm, setClaimForm] = useState({
    patient_id: '', hmo_provider_id: '', enrollment_id: '', pa_code: '',
    diagnosis: '', service_description: '', service_date: todayStr(),
    total_amount: '', coverage_percent: 90, status: 'submitted', notes: '',
  });

  const [enrollForm, setEnrollForm] = useState({
    patient_id: '', hmo_provider_id: '', enrollee_id: '', plan_name: 'NHIA Formal Sector',
    relationship: 'principal', valid_from: todayStr(), valid_until: '', status: 'active',
  });

  const [provForm, setProvForm] = useState({
    name: '', code: '', scheme_type: 'nhia', coverage_percent: 90,
    contact_person: '', phone: '', email: '', address: '',
  });

  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(''), 4000); };

  const loadAll = async (clmPage = 1, enrPage = 1) => {
    setLoading(true);
    try {
      const [sumRes, provRes, enrRes, clmRes, patRes] = await Promise.all([
        api.get('/hmo/summary'),
        api.get('/hmo/providers'),
        api.get('/hmo/enrollments', { params: { page: enrPage } }),
        api.get('/hmo/claims', {
          params: {
            hmo_provider_id: providerFilter || undefined,
            status: statusFilter || undefined,
            page: clmPage,
          },
        }),
        api.get('/patients', { params: { per_page: 200 } }),
      ]);
      if (sumRes.data) setSummary(sumRes.data);
      setProviders(Array.isArray(provRes.data) ? provRes.data : provRes.data?.data || []);
      const enrParsed = extractPagination(enrRes.data);
      const clmParsed = extractPagination(clmRes.data);
      setEnrollments(enrParsed.items);
      setEnrMeta(enrParsed.meta);
      setClaims(clmParsed.items);
      setClmMeta(clmParsed.meta);
      setPatients(Array.isArray(patRes.data) ? patRes.data : patRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load NHIA & HMO data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, [providerFilter, statusFilter]);

  const seedDefaults = async () => {
    setError('');
    try {
      const res = await api.post('/hmo/providers/seed-defaults');
      flash(res.message || 'Loaded Nigerian NHIA & HMO schemes.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load defaults.');
    }
  };

  const handleClaimPatientPick = (pid) => {
    const enr = enrollments.find((e) => String(e.patient_id) === String(pid) && e.status === 'active');
    const prov = enr ? providers.find((p) => p.id === enr.hmo_provider_id) : null;
    setClaimForm((prev) => ({
      ...prev,
      patient_id: pid,
      enrollment_id: enr ? String(enr.id) : '',
      hmo_provider_id: enr ? String(enr.hmo_provider_id) : prev.hmo_provider_id,
      coverage_percent: prov ? Number(prov.coverage_percent) : prev.coverage_percent,
    }));
  };

  const handleClaimProviderPick = (provId) => {
    const prov = providers.find((p) => String(p.id) === String(provId));
    setClaimForm((prev) => ({
      ...prev,
      hmo_provider_id: provId,
      coverage_percent: prov ? Number(prov.coverage_percent) : prev.coverage_percent,
    }));
  };

  const claimPreview = useMemo(() => {
    const total = Number(claimForm.total_amount || 0);
    const cov = Math.min(100, Math.max(0, Number(claimForm.coverage_percent || 0)));
    const hmo = Math.round(total * (cov / 100) * 100) / 100;
    const copay = Math.max(0, Math.round((total - hmo) * 100) / 100);
    return { hmo, copay };
  }, [claimForm.total_amount, claimForm.coverage_percent]);

  const submitClaim = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/hmo/claims', {
        ...claimForm,
        patient_id: Number(claimForm.patient_id),
        hmo_provider_id: Number(claimForm.hmo_provider_id),
        enrollment_id: claimForm.enrollment_id ? Number(claimForm.enrollment_id) : null,
        total_amount: Number(claimForm.total_amount),
        coverage_percent: Number(claimForm.coverage_percent),
      });
      setShowClaimModal(false);
      setClaimForm({
        patient_id: '', hmo_provider_id: '', enrollment_id: '', pa_code: '',
        diagnosis: '', service_description: '', service_date: todayStr(),
        total_amount: '', coverage_percent: 90, status: 'submitted', notes: '',
      });
      flash('NHIA / HMO claim recorded.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record claim.');
    }
  };

  const updateClaimStatus = async (claim, nextStatus) => {
    let rejection_reason;
    if (nextStatus === 'rejected') {
      rejection_reason = prompt('Reason for claim rejection:');
      if (rejection_reason === null) return;
    }
    await api.put(`/hmo/claims/${claim.id}/status`, { status: nextStatus, rejection_reason });
    flash(`Claim ${claim.claim_number} marked as ${nextStatus}.`);
    loadAll();
  };

  const submitEnrollment = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/hmo/enrollments', {
        ...enrollForm,
        patient_id: Number(enrollForm.patient_id),
        hmo_provider_id: Number(enrollForm.hmo_provider_id),
      });
      setEnrollForm({
        patient_id: '', hmo_provider_id: '', enrollee_id: '', plan_name: 'NHIA Formal Sector',
        relationship: 'principal', valid_from: todayStr(), valid_until: '', status: 'active',
      });
      flash('Patient enrolled into NHIA/HMO scheme.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to enroll patient.');
    }
  };

  const submitProvider = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/hmo/providers', {
        ...provForm,
        coverage_percent: Number(provForm.coverage_percent),
      });
      setProvForm({
        name: '', code: '', scheme_type: 'nhia', coverage_percent: 90,
        contact_person: '', phone: '', email: '', address: '',
      });
      flash('NHIA/HMO provider added.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add provider.');
    }
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-shield-plus me-2 text-primary" />NHIA &amp; HMO Management</h4>
          <p className="text-muted small mb-0">Manage Nigerian NHIA &amp; HMO schemes, enrollee IDs, PA authorization codes, co-pay splits (₦), and claims</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {tab === 'claims' && (
            <>
              <ExportButtons
                filename="nhia-hmo-claims"
                title="NHIA & HMO Claims Schedule"
                columns={[
                  { header: 'Claim #', key: 'claim_number' },
                  { header: 'PA Code', key: 'pa_code' },
                  { header: 'Scheme / HMO', accessor: (c) => c.provider?.name || '—' },
                  { header: 'Patient', accessor: (c) => `${c.patient?.first_name || ''} ${c.patient?.last_name || ''}`.trim() },
                  { header: 'Enrollee ID', accessor: (c) => c.enrollment?.enrollee_id || '—' },
                  { header: 'Service Date', accessor: (c) => c.service_date ? new Date(c.service_date).toLocaleDateString() : '—' },
                  { header: 'Total (₦)', accessor: (c) => fmtNaira(c.total_amount) },
                  { header: 'HMO Share (₦)', accessor: (c) => fmtNaira(c.hmo_amount) },
                  { header: 'Co-Pay (₦)', accessor: (c) => fmtNaira(c.copay_amount) },
                  { header: 'Status', key: 'status' },
                ]}
                rows={claims}
                summary={[
                  { label: 'Total Claimed', value: fmtNaira(summary.total_claimed) },
                  { label: 'Paid', value: fmtNaira(summary.paid_claims_amount) },
                  { label: 'Pending', value: fmtNaira(summary.pending_claims_amount) },
                ]}
              />
              <button className="btn btn-primary btn-sm" onClick={() => setShowClaimModal(true)}>
                <i className="bi bi-plus-lg me-1" />New Claim / PA Code
              </button>
            </>
          )}
          {tab === 'enrollees' && (
            <ExportButtons
              filename="nhia-hmo-enrollees"
              title="NHIA & HMO Enrollees Directory"
              columns={[
                { header: 'Patient', accessor: (e) => `${e.patient?.first_name || ''} ${e.patient?.last_name || ''}`.trim() },
                { header: 'Enrollee ID', key: 'enrollee_id' },
                { header: 'Provider / Scheme', accessor: (e) => e.provider?.name || '—' },
                { header: 'Plan', key: 'plan_name' },
                { header: 'Relationship', key: 'relationship' },
                { header: 'Status', key: 'status' },
              ]}
              rows={enrollments}
            />
          )}
          {tab === 'providers' && (
            <>
              <ExportButtons
                filename="nhia-hmo-providers"
                title="NHIA & HMO Providers"
                columns={[
                  { header: 'Provider', key: 'name' },
                  { header: 'Code', key: 'code' },
                  { header: 'Scheme Type', accessor: (p) => SCHEME_LABELS[p.scheme_type] || p.scheme_type },
                  { header: 'Coverage %', accessor: (p) => `${p.coverage_percent}%` },
                  { header: 'Phone', key: 'phone' },
                  { header: 'Enrollees', key: 'enrollments_count' },
                  { header: 'Claims', key: 'claims_count' },
                ]}
                rows={providers}
              />
              <button className="btn btn-outline-primary btn-sm" onClick={seedDefaults}>
                <i className="bi bi-magic me-1" />Load Nigerian NHIA/HMO Defaults
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100"><div className="card-body py-3">
            <div className="small text-muted">Total HMO/NHIA Claimed</div>
            <div className="h5 fw-bold text-primary mb-0">{fmtNaira(summary.total_claimed)}</div>
          </div></div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100"><div className="card-body py-3">
            <div className="small text-muted">Paid by HMO/NHIA</div>
            <div className="h5 fw-bold text-success mb-0">{fmtNaira(summary.paid_claims_amount)}</div>
          </div></div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100"><div className="card-body py-3">
            <div className="small text-muted">Pending / Submitted</div>
            <div className="h5 fw-bold text-warning mb-0">{fmtNaira(summary.pending_claims_amount)}</div>
          </div></div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100"><div className="card-body py-3">
            <div className="small text-muted">Active Enrollees / Schemes</div>
            <div className="h5 fw-bold mb-0">{summary.active_enrollees} <span className="small text-muted fw-normal">/ {summary.active_providers}</span></div>
          </div></div>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'claims' ? 'active' : ''}`} onClick={() => setTab('claims')}>
            Claims &amp; PA Codes ({claims.length})
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'enrollees' ? 'active' : ''}`} onClick={() => setTab('enrollees')}>
            Enrollees ({enrollments.length})
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'providers' ? 'active' : ''}`} onClick={() => setTab('providers')}>
            NHIA &amp; HMO Providers ({providers.length})
          </button>
        </li>
      </ul>

      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
      ) : tab === 'claims' ? (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-2 d-flex flex-wrap gap-2 justify-content-between align-items-center">
            <div className="d-flex flex-wrap gap-2">
              <select className="form-select form-select-sm w-auto" value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)}>
                <option value="">All NHIA / HMOs</option>
                {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select className="form-select form-select-sm w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
                <option value="approved">Approved</option>
                <option value="paid">Paid</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Claim # / PA Code</th><th>Patient</th><th>Scheme</th><th>Service</th><th>Total</th><th>HMO Share</th><th>Co-Pay</th><th>Status</th><th className="text-end">Action</th></tr>
              </thead>
              <tbody>
                {claims.length === 0 && (
                  <tr><td colSpan={9} className="text-center text-muted py-4">No NHIA/HMO claims recorded yet.</td></tr>
                )}
                {claims.map((c) => (
                  <tr key={c.id}>
                    <td className="small">
                      <div className="fw-semibold">{c.claim_number}</div>
                      {c.pa_code && <div className="text-primary">PA: {c.pa_code}</div>}
                    </td>
                    <td className="small">
                      <div className="fw-semibold">{c.patient?.first_name} {c.patient?.last_name}</div>
                      {c.enrollment?.enrollee_id && <div className="text-muted">{c.enrollment.enrollee_id}</div>}
                    </td>
                    <td className="small">{c.provider?.name}</td>
                    <td className="small">
                      <div>{c.service_description}</div>
                      {c.diagnosis && <div className="text-muted">Dx: {c.diagnosis}</div>}
                    </td>
                    <td className="small fw-semibold">{fmtNaira(c.total_amount)}</td>
                    <td className="small text-primary fw-semibold">{fmtNaira(c.hmo_amount)} ({Number(c.coverage_percent)}%)</td>
                    <td className="small text-muted">{fmtNaira(c.copay_amount)}</td>
                    <td><span className={`badge bg-${CLAIM_BADGE[c.status] || 'secondary'} text-uppercase`}>{c.status}</span></td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        {c.status === 'draft' && <button className="btn btn-outline-info" onClick={() => updateClaimStatus(c, 'submitted')}>Submit</button>}
                        {c.status === 'submitted' && <button className="btn btn-outline-primary" onClick={() => updateClaimStatus(c, 'approved')}>Approve</button>}
                        {(c.status === 'submitted' || c.status === 'approved') && <button className="btn btn-success" onClick={() => updateClaimStatus(c, 'paid')}>Mark Paid</button>}
                        {c.status !== 'paid' && c.status !== 'rejected' && <button className="btn btn-outline-danger" onClick={() => updateClaimStatus(c, 'rejected')}>Reject</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={clmMeta} onPageChange={(p) => loadAll(p, enrMeta?.current_page || 1)} />
        </div>
      ) : tab === 'enrollees' ? (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <form className="card border-0 shadow-sm" onSubmit={submitEnrollment}>
              <div className="card-header bg-white fw-bold small">Enroll Patient into NHIA / HMO</div>
              <div className="card-body d-flex flex-column gap-2">
                <PatientSelect
                  size="sm"
                  patients={patients}
                  value={enrollForm.patient_id}
                  onChange={(val) => setEnrollForm({ ...enrollForm, patient_id: val })}
                  onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                />
                <select required className="form-select form-select-sm" value={enrollForm.hmo_provider_id} onChange={(e) => setEnrollForm({ ...enrollForm, hmo_provider_id: e.target.value })}>
                  <option value="">Select NHIA / HMO Provider *</option>
                  {providers.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.coverage_percent}%)</option>)}
                </select>
                <input required className="form-control form-control-sm" placeholder="Enrollee ID / NHIA Policy # *" value={enrollForm.enrollee_id} onChange={(e) => setEnrollForm({ ...enrollForm, enrollee_id: e.target.value })} />
                <input className="form-control form-control-sm" placeholder="Plan Name (e.g. NHIA Formal, Gold)" value={enrollForm.plan_name} onChange={(e) => setEnrollForm({ ...enrollForm, plan_name: e.target.value })} />
                <select className="form-select form-select-sm" value={enrollForm.relationship} onChange={(e) => setEnrollForm({ ...enrollForm, relationship: e.target.value })}>
                  <option value="principal">Principal</option>
                  <option value="spouse">Spouse</option>
                  <option value="child">Child</option>
                  <option value="dependent">Dependent</option>
                </select>
                <div className="row g-2">
                  <div className="col-6"><label className="form-label small mb-0">Valid From</label><input type="date" className="form-control form-control-sm" value={enrollForm.valid_from} onChange={(e) => setEnrollForm({ ...enrollForm, valid_from: e.target.value })} /></div>
                  <div className="col-6"><label className="form-label small mb-0">Valid Until</label><input type="date" className="form-control form-control-sm" value={enrollForm.valid_until} onChange={(e) => setEnrollForm({ ...enrollForm, valid_until: e.target.value })} /></div>
                </div>
                <button type="submit" className="btn btn-primary btn-sm">Save Enrollee</button>
              </div>
            </form>
          </div>
          <div className="col-12 col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light"><tr><th>Patient</th><th>Enrollee ID</th><th>Scheme</th><th>Plan / Type</th><th>Status</th></tr></thead>
                  <tbody>
                    {enrollments.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-4">No patients enrolled yet.</td></tr>}
                    {enrollments.map((e) => (
                      <tr key={e.id}>
                        <td className="fw-semibold small">{e.patient?.first_name} {e.patient?.last_name}</td>
                        <td className="small fw-semibold text-primary">{e.enrollee_id}</td>
                        <td className="small">{e.provider?.name}</td>
                        <td className="small">{e.plan_name || '—'} ({e.relationship})</td>
                        <td><span className={`badge bg-${e.status === 'active' ? 'success' : 'secondary'} text-uppercase`}>{e.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={enrMeta} onPageChange={(p) => loadAll(clmMeta?.current_page || 1, p)} />
            </div>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <form className="card border-0 shadow-sm" onSubmit={submitProvider}>
              <div className="card-header bg-white fw-bold small">Add NHIA / HMO Provider</div>
              <div className="card-body d-flex flex-column gap-2">
                <input required className="form-control form-control-sm" placeholder="Provider Name (e.g. NHIA, Hygeia HMO) *" value={provForm.name} onChange={(e) => setProvForm({ ...provForm, name: e.target.value })} />
                <div className="row g-2">
                  <div className="col-6"><input className="form-control form-control-sm" placeholder="Code (e.g. NHIA)" value={provForm.code} onChange={(e) => setProvForm({ ...provForm, code: e.target.value })} /></div>
                  <div className="col-6">
                    <select className="form-select form-select-sm" value={provForm.scheme_type} onChange={(e) => setProvForm({ ...provForm, scheme_type: e.target.value })}>
                      <option value="nhia">NHIA</option>
                      <option value="private_hmo">Private HMO</option>
                      <option value="state_scheme">State Scheme</option>
                      <option value="corporate">Corporate</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="form-label small mb-0">Default Coverage % (NHIA is typically 90% = 10% co-pay)</label>
                  <input type="number" min="0" max="100" step="0.5" required className="form-control form-control-sm" value={provForm.coverage_percent} onChange={(e) => setProvForm({ ...provForm, coverage_percent: e.target.value })} />
                </div>
                <input className="form-control form-control-sm" placeholder="Phone" value={provForm.phone} onChange={(e) => setProvForm({ ...provForm, phone: e.target.value })} />
                <input className="form-control form-control-sm" type="email" placeholder="Claims Email" value={provForm.email} onChange={(e) => setProvForm({ ...provForm, email: e.target.value })} />
                <button type="submit" className="btn btn-primary btn-sm">Save Provider</button>
              </div>
            </form>
          </div>
          <div className="col-12 col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light"><tr><th>Provider</th><th>Scheme</th><th>Coverage / Co-Pay</th><th>Enrollees</th><th>Claims</th></tr></thead>
                  <tbody>
                    {providers.length === 0 && (
                      <tr><td colSpan={5} className="text-center text-muted py-4">No providers yet. Click &ldquo;Load Nigerian NHIA/HMO Defaults&rdquo; above to add NHIA, Hygeia, Reliance, AXA, Leadway &amp; Avon in 1 click!</td></tr>
                    )}
                    {providers.map((p) => (
                      <tr key={p.id}>
                        <td><div className="fw-semibold">{p.name}</div><div className="small text-muted">{p.code} {p.phone}</div></td>
                        <td className="small"><span className="badge bg-info-subtle text-info">{SCHEME_LABELS[p.scheme_type] || p.scheme_type}</span></td>
                        <td className="small"><strong>{Number(p.coverage_percent)}%</strong> HMO / {Math.max(0, 100 - Number(p.coverage_percent))}% Co-Pay</td>
                        <td>{p.enrollments_count || 0}</td>
                        <td>{p.claims_count || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Claim Modal */}
      {showClaimModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget) setShowClaimModal(false); }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <form className="modal-content border-0 shadow" onSubmit={submitClaim}>
              <div className="modal-header"><h5 className="modal-title fw-bold">New NHIA / HMO Claim &amp; PA Code</h5><button type="button" className="btn-close" onClick={() => setShowClaimModal(false)} /></div>
              <div className="modal-body row g-2">
                <div className="col-md-6">
                  <PatientSelect
                    size="sm"
                    patients={patients}
                    value={claimForm.patient_id}
                    onChange={(val) => handleClaimPatientPick(val)}
                    onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">NHIA / HMO Provider *</label>
                  <select required className="form-select form-select-sm" value={claimForm.hmo_provider_id} onChange={(e) => handleClaimProviderPick(e.target.value)}>
                    <option value="">Select provider...</option>
                    {providers.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.coverage_percent}%)</option>)}
                  </select>
                </div>
                <div className="col-md-4"><label className="form-label small fw-semibold">PA / Auth Code</label><input className="form-control form-control-sm" placeholder="e.g. PA-2026-9912" value={claimForm.pa_code} onChange={(e) => setClaimForm({ ...claimForm, pa_code: e.target.value })} /></div>
                <div className="col-md-4"><label className="form-label small fw-semibold">Service Date *</label><input type="date" required className="form-control form-control-sm" value={claimForm.service_date} onChange={(e) => setClaimForm({ ...claimForm, service_date: e.target.value })} /></div>
                <div className="col-md-4"><label className="form-label small fw-semibold">Diagnosis</label><input className="form-control form-control-sm" placeholder="e.g. Malaria, Cataract" value={claimForm.diagnosis} onChange={(e) => setClaimForm({ ...claimForm, diagnosis: e.target.value })} /></div>
                <div className="col-12"><label className="form-label small fw-semibold">Service / Procedures Provided *</label><textarea required rows={2} className="form-control form-control-sm" placeholder="Consultation, Lab Tests, Drugs dispensed..." value={claimForm.service_description} onChange={(e) => setClaimForm({ ...claimForm, service_description: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label small fw-semibold">Total Bill Amount (₦) *</label><input type="number" min="0" step="0.01" required className="form-control form-control-sm" value={claimForm.total_amount} onChange={(e) => setClaimForm({ ...claimForm, total_amount: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label small fw-semibold">HMO Coverage %</label><input type="number" min="0" max="100" step="0.5" required className="form-control form-control-sm" value={claimForm.coverage_percent} onChange={(e) => setClaimForm({ ...claimForm, coverage_percent: e.target.value })} /></div>
                <div className="col-12">
                  <div className="bg-light rounded p-2 small d-flex flex-wrap justify-content-between gap-2">
                    <span>HMO / NHIA Pays: <strong className="text-primary">{fmtNaira(claimPreview.hmo)}</strong></span>
                    <span>Patient Co-Pay ({Math.max(0, 100 - Number(claimForm.coverage_percent || 0))}%): <strong className="text-success">{fmtNaira(claimPreview.copay)}</strong></span>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowClaimModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Submit Claim</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
