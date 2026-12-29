import React, { useEffect, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import PatientSelect from '../components/PatientSelect';
import Pagination, { extractPagination } from '../components/Pagination';

const UPPER_RIGHT = ['18', '17', '16', '15', '14', '13', '12', '11'];
const UPPER_LEFT = ['21', '22', '23', '24', '25', '26', '27', '28'];
const LOWER_RIGHT = ['48', '47', '46', '45', '44', '43', '42', '41'];
const LOWER_LEFT = ['31', '32', '33', '34', '35', '36', '37', '38'];

const CONDITIONS = [
  { key: 'healthy', label: 'Healthy', cls: 'btn-outline-secondary' },
  { key: 'caries', label: 'Caries / Decay', cls: 'btn-danger' },
  { key: 'filled', label: 'Filled', cls: 'btn-primary' },
  { key: 'crown', label: 'Crown', cls: 'btn-warning text-dark' },
  { key: 'root_canal', label: 'Root Canal', cls: 'btn-info text-dark' },
  { key: 'implant', label: 'Implant', cls: 'btn-success' },
  { key: 'extraction_needed', label: 'Extraction Needed', cls: 'btn-dark' },
  { key: 'fractured', label: 'Fractured', cls: 'btn-outline-danger' },
  { key: 'missing', label: 'Missing', cls: 'btn-secondary opacity-50' },
];

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const todayStr = () => new Date().toISOString().slice(0, 10);

export default function DentalWorkspace() {
  const [tab, setTab] = useState('chart');
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [teeth, setTeeth] = useState({});
  const [selectedTooth, setSelectedTooth] = useState(null);
  const [toothForm, setToothForm] = useState({ condition: 'healthy', surface: '', notes: '' });

  const [plans, setPlans] = useState([]);
  const [plansMeta, setPlansMeta] = useState(null);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planForm, setPlanForm] = useState({
    patient_id: '', title: '', notes: '',
    items: [{ tooth_number: '', procedure_name: '', cost: 0 }],
  });

  const [labCases, setLabCases] = useState([]);
  const [casesMeta, setCasesMeta] = useState(null);
  const [showCaseModal, setShowCaseModal] = useState(false);
  const [caseForm, setCaseForm] = useState({
    patient_id: '', lab_name: '', case_type: 'Crown', tooth_numbers: '', shade: 'A2',
    sent_date: todayStr(), due_date: '', cost: 0, instructions: '',
  });

  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const flash = (text) => { setMsg(text); setTimeout(() => setMsg(''), 3500); };

  const loadBase = async (plPage = 1, lcPage = 1) => {
    try {
      const [pRes, plRes, lcRes] = await Promise.all([
        api.get('/patients', { params: { per_page: 200 } }),
        api.get('/dental/treatment-plans', { params: { page: plPage } }),
        api.get('/dental/lab-cases', { params: { page: lcPage } }),
      ]);
      const pList = Array.isArray(pRes.data) ? pRes.data : pRes.data?.data || [];
      setPatients(pList);
      if (!patientId && pList.length > 0) setPatientId(String(pList[0].id));
      const plParsed = extractPagination(plRes.data);
      const lcParsed = extractPagination(lcRes.data);
      setPlans(plParsed.items);
      setPlansMeta(plParsed.meta);
      setLabCases(lcParsed.items);
      setCasesMeta(lcParsed.meta);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dental workspace.');
    }
  };

  useEffect(() => { loadBase(); }, []);

  const loadChart = async (pid) => {
    if (!pid) { setTeeth({}); return; }
    try {
      const res = await api.get(`/dental/chart/${pid}`);
      setTeeth(res.data?.teeth || {});
    } catch {
      setTeeth({});
    }
  };

  useEffect(() => { loadChart(patientId); }, [patientId]);

  const pickTooth = (num) => {
    const cur = teeth[num];
    setSelectedTooth(num);
    setToothForm({
      condition: cur?.condition || 'healthy',
      surface: cur?.surface || '',
      notes: cur?.notes || '',
    });
  };

  const saveTooth = async (e) => {
    e.preventDefault();
    if (!patientId || !selectedTooth) return;
    try {
      await api.put(`/dental/chart/${patientId}/tooth`, {
        tooth_number: selectedTooth,
        ...toothForm,
      });
      flash(`Tooth #${selectedTooth} updated.`);
      loadChart(patientId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save tooth.');
    }
  };

  const submitPlan = async (e) => {
    e.preventDefault();
    try {
      await api.post('/dental/treatment-plans', {
        ...planForm,
        patient_id: Number(planForm.patient_id),
        items: planForm.items.map((i) => ({ ...i, cost: Number(i.cost || 0) })),
      });
      setShowPlanModal(false);
      setPlanForm({ patient_id: '', title: '', notes: '', items: [{ tooth_number: '', procedure_name: '', cost: 0 }] });
      flash('Dental treatment plan created.');
      loadBase();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create treatment plan.');
    }
  };

  const togglePlanItem = async (planId, itemId) => {
    await api.post(`/dental/treatment-plans/${planId}/items/${itemId}/toggle`);
    loadBase();
  };

  const submitLabCase = async (e) => {
    e.preventDefault();
    try {
      await api.post('/dental/lab-cases', {
        ...caseForm,
        patient_id: Number(caseForm.patient_id),
        cost: Number(caseForm.cost || 0),
      });
      setShowCaseModal(false);
      setCaseForm({
        patient_id: '', lab_name: '', case_type: 'Crown', tooth_numbers: '', shade: 'A2',
        sent_date: todayStr(), due_date: '', cost: 0, instructions: '',
      });
      flash('Dental lab case created.');
      loadBase();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create lab case.');
    }
  };

  const updateCaseStatus = async (id, status) => {
    await api.put(`/dental/lab-cases/${id}/status`, { status });
    loadBase();
  };

  const renderToothRow = (nums) => (
    <div className="d-flex flex-wrap gap-1 justify-content-center">
      {nums.map((num) => {
        const rec = teeth[num];
        const cond = CONDITIONS.find((c) => c.key === (rec?.condition || 'healthy')) || CONDITIONS[0];
        const isSel = selectedTooth === num;
        return (
          <button
            type="button"
            key={num}
            onClick={() => pickTooth(num)}
            className={`btn btn-sm ${cond.cls} ${isSel ? 'border-3 border-primary shadow' : ''}`}
            style={{ width: 46, height: 46, fontSize: '.78rem', padding: 2 }}
            title={`Tooth #${num}: ${cond.label}`}
          >
            <div className="fw-bold">{num}</div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-grid-3x3-gap me-2 text-primary" />Dental Chart, Treatment Plans &amp; Lab Cases</h4>
          <p className="text-muted small mb-0">Interactive 32-tooth FDI odontogram, multi-step treatment plans, and dental lab tracking</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {tab === 'plans' && (
            <>
              <ExportButtons
                filename="dental-treatment-plans"
                title="Dental Treatment Plans"
                columns={[
                  { header: 'Title', key: 'title' },
                  { header: 'Patient', accessor: (p) => `${p.patient?.first_name || ''} ${p.patient?.last_name || ''}`.trim() },
                  { header: 'Procedures', accessor: (p) => (p.items || []).map((i) => i.procedure_name).join('; ') },
                  { header: 'Total Cost (₦)', accessor: (p) => fmtNaira(p.total_cost) },
                  { header: 'Status', key: 'status' },
                ]}
                rows={plans}
              />
              <button className="btn btn-primary btn-sm" onClick={() => { setPlanForm((p) => ({ ...p, patient_id: patientId || '' })); setShowPlanModal(true); }}>
                <i className="bi bi-plus-lg me-1" />New Treatment Plan
              </button>
            </>
          )}
          {tab === 'lab' && (
            <>
              <ExportButtons
                filename="dental-lab-cases"
                title="Dental Lab Cases"
                columns={[
                  { header: 'Case #', key: 'case_number' },
                  { header: 'Patient', accessor: (c) => `${c.patient?.first_name || ''} ${c.patient?.last_name || ''}`.trim() },
                  { header: 'Lab', key: 'lab_name' },
                  { header: 'Type', key: 'case_type' },
                  { header: 'Teeth', key: 'tooth_numbers' },
                  { header: 'Shade', key: 'shade' },
                  { header: 'Cost (₦)', accessor: (c) => fmtNaira(c.cost) },
                  { header: 'Status', key: 'status' },
                ]}
                rows={labCases}
              />
              <button className="btn btn-primary btn-sm" onClick={() => { setCaseForm((p) => ({ ...p, patient_id: patientId || '' })); setShowCaseModal(true); }}>
                <i className="bi bi-plus-lg me-1" />New Lab Case
              </button>
            </>
          )}
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'chart' ? 'active' : ''}`} onClick={() => setTab('chart')}>
            <i className="bi bi-grid me-1" />Interactive 32-Tooth Chart
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'plans' ? 'active' : ''}`} onClick={() => setTab('plans')}>
            <i className="bi bi-list-check me-1" />Treatment Plans ({plans.length})
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'lab' ? 'active' : ''}`} onClick={() => setTab('lab')}>
            <i className="bi bi-box-seam me-1" />Dental Lab Cases ({labCases.length})
          </button>
        </li>
      </ul>

      {tab === 'chart' && (
        <div className="row g-3">
          <div className="col-12 col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
                <span className="fw-bold small">Patient Odontogram (FDI Notation)</span>
                <select className="form-select form-select-sm w-auto" value={patientId} onChange={(e) => { setPatientId(e.target.value); setSelectedTooth(null); }}>
                  <option value="">Select patient...</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.patient_id})</option>
                  ))}
                </select>
              </div>
              <div className="card-body">
                <div className="text-center small text-muted mb-2">Upper Arch (Right 18–11 | Left 21–28)</div>
                <div className="d-flex flex-wrap justify-content-center gap-3 mb-3 pb-3 border-bottom">
                  {renderToothRow(UPPER_RIGHT)}
                  {renderToothRow(UPPER_LEFT)}
                </div>
                <div className="d-flex flex-wrap justify-content-center gap-3 mb-2">
                  {renderToothRow(LOWER_RIGHT)}
                  {renderToothRow(LOWER_LEFT)}
                </div>
                <div className="text-center small text-muted mb-3">Lower Arch (Right 48–41 | Left 31–38)</div>

                <div className="d-flex flex-wrap gap-2 justify-content-center border-top pt-2">
                  {CONDITIONS.map((c) => (
                    <span key={c.key} className={`badge ${c.cls.replace('btn-', 'bg-').replace('outline-', '')} border`}>
                      {c.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-4">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white fw-bold small">
                {selectedTooth ? `Edit Tooth #${selectedTooth}` : 'Select a Tooth'}
              </div>
              <div className="card-body">
                {!selectedTooth ? (
                  <p className="text-muted small mb-0">Click any tooth on the chart to inspect or update its condition, surface, and clinical notes.</p>
                ) : (
                  <form onSubmit={saveTooth} className="d-flex flex-column gap-2">
                    <div>
                      <label className="form-label small fw-semibold">Condition</label>
                      <select className="form-select form-select-sm" value={toothForm.condition} onChange={(e) => setToothForm({ ...toothForm, condition: e.target.value })}>
                        {CONDITIONS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="form-label small fw-semibold">Surface (e.g. MOD, Buccal, Occlusal)</label>
                      <input className="form-control form-control-sm" value={toothForm.surface} onChange={(e) => setToothForm({ ...toothForm, surface: e.target.value })} />
                    </div>
                    <div>
                      <label className="form-label small fw-semibold">Clinical Notes</label>
                      <textarea rows={3} className="form-control form-control-sm" value={toothForm.notes} onChange={(e) => setToothForm({ ...toothForm, notes: e.target.value })} />
                    </div>
                    <button type="submit" className="btn btn-primary btn-sm">Save Tooth #{selectedTooth}</button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'plans' && (
        <div className="row g-3">
          {plans.length === 0 && (
            <div className="col-12"><div className="card border-0 shadow-sm p-4 text-center text-muted">No dental treatment plans yet.</div></div>
          )}
          {plans.map((pl) => (
            <div className="col-12 col-lg-6" key={pl.id}>
              <div className="card border-0 shadow-sm h-100">
                <div className="card-header bg-white d-flex justify-content-between align-items-center">
                  <div>
                    <div className="fw-bold">{pl.title}</div>
                    <div className="small text-muted">{pl.patient?.first_name} {pl.patient?.last_name} • Total: <strong>{fmtNaira(pl.total_cost)}</strong></div>
                  </div>
                  <span className="badge bg-primary text-uppercase">{pl.status}</span>
                </div>
                <div className="card-body p-0">
                  <ul className="list-group list-group-flush">
                    {(pl.items || []).map((it) => (
                      <li key={it.id} className="list-group-item d-flex justify-content-between align-items-center gap-2">
                        <div className="form-check mb-0">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            checked={it.status === 'completed'}
                            onChange={() => togglePlanItem(pl.id, it.id)}
                          />
                          <label className={`form-check-label small ${it.status === 'completed' ? 'text-decoration-line-through text-muted' : ''}`}>
                            {it.tooth_number ? <strong>#{it.tooth_number} </strong> : ''}{it.procedure_name}
                          </label>
                        </div>
                        <span className="small fw-semibold">{fmtNaira(it.cost)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'lab' && (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Case #</th><th>Patient</th><th>Lab</th><th>Type / Teeth</th><th>Shade</th><th>Due Date</th><th>Cost</th><th>Status</th></tr>
              </thead>
              <tbody>
                {labCases.length === 0 && <tr><td colSpan={8} className="text-center text-muted py-4">No dental lab cases yet.</td></tr>}
                {labCases.map((c) => (
                  <tr key={c.id}>
                    <td className="fw-semibold small">{c.case_number}</td>
                    <td>{c.patient?.first_name} {c.patient?.last_name}</td>
                    <td>{c.lab_name}</td>
                    <td className="small">{c.case_type}{c.tooth_numbers ? ` (#${c.tooth_numbers})` : ''}</td>
                    <td className="small">{c.shade || '—'}</td>
                    <td className="small">{c.due_date ? new Date(c.due_date).toLocaleDateString() : '—'}</td>
                    <td className="small fw-semibold">{fmtNaira(c.cost)}</td>
                    <td>
                      <select className="form-select form-select-sm w-auto" value={c.status} onChange={(e) => updateCaseStatus(c.id, e.target.value)}>
                        <option value="pending">Pending</option>
                        <option value="sent">Sent to Lab</option>
                        <option value="received">Received</option>
                        <option value="fitted">Fitted</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={casesMeta} onPageChange={(p) => loadBase(plansMeta?.current_page || 1, p)} />
        </div>
      )}

      {/* Treatment Plan Modal */}
      {showPlanModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget) setShowPlanModal(false); }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <form className="modal-content border-0 shadow" onSubmit={submitPlan}>
              <div className="modal-header"><h5 className="modal-title fw-bold">New Dental Treatment Plan</h5><button type="button" className="btn-close" onClick={() => setShowPlanModal(false)} /></div>
              <div className="modal-body">
                <div className="row g-2 mb-3">
                  <div className="col-md-6">
                    <PatientSelect
                      size="sm"
                      patients={patients}
                      value={planForm.patient_id}
                      onChange={(val) => setPlanForm({ ...planForm, patient_id: val })}
                      onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Plan Title *</label>
                    <input required className="form-control form-control-sm" placeholder="e.g. Full Mouth Rehabilitation" value={planForm.title} onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })} />
                  </div>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="small fw-semibold">Procedures</span>
                  <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setPlanForm((p) => ({ ...p, items: [...p.items, { tooth_number: '', procedure_name: '', cost: 0 }] }))}>+ Add Procedure</button>
                </div>
                {planForm.items.map((it, idx) => (
                  <div className="row g-2 mb-2" key={idx}>
                    <div className="col-3"><input className="form-control form-control-sm" placeholder="Tooth #" value={it.tooth_number} onChange={(e) => setPlanForm((p) => ({ ...p, items: p.items.map((x, i) => i === idx ? { ...x, tooth_number: e.target.value } : x) }))} /></div>
                    <div className="col-6"><input required className="form-control form-control-sm" placeholder="Procedure (e.g. Root Canal)" value={it.procedure_name} onChange={(e) => setPlanForm((p) => ({ ...p, items: p.items.map((x, i) => i === idx ? { ...x, procedure_name: e.target.value } : x) }))} /></div>
                    <div className="col-3"><input required type="number" min="0" className="form-control form-control-sm" placeholder="Cost (₦)" value={it.cost} onChange={(e) => setPlanForm((p) => ({ ...p, items: p.items.map((x, i) => i === idx ? { ...x, cost: e.target.value } : x) }))} /></div>
                  </div>
                ))}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowPlanModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Save Treatment Plan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lab Case Modal */}
      {showCaseModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget) setShowCaseModal(false); }}>
          <div className="modal-dialog modal-dialog-centered">
            <form className="modal-content border-0 shadow" onSubmit={submitLabCase}>
              <div className="modal-header"><h5 className="modal-title fw-bold">New Dental Lab Case</h5><button type="button" className="btn-close" onClick={() => setShowCaseModal(false)} /></div>
              <div className="modal-body row g-2">
                <div className="col-12">
                  <PatientSelect
                    size="sm"
                    patients={patients}
                    value={caseForm.patient_id}
                    onChange={(val) => setCaseForm({ ...caseForm, patient_id: val })}
                    onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                  />
                </div>
                <div className="col-6"><label className="form-label small fw-semibold">Lab Name *</label><input required className="form-control form-control-sm" value={caseForm.lab_name} onChange={(e) => setCaseForm({ ...caseForm, lab_name: e.target.value })} /></div>
                <div className="col-6"><label className="form-label small fw-semibold">Case Type *</label><input required className="form-control form-control-sm" value={caseForm.case_type} onChange={(e) => setCaseForm({ ...caseForm, case_type: e.target.value })} /></div>
                <div className="col-4"><label className="form-label small fw-semibold">Teeth</label><input className="form-control form-control-sm" placeholder="11, 21" value={caseForm.tooth_numbers} onChange={(e) => setCaseForm({ ...caseForm, tooth_numbers: e.target.value })} /></div>
                <div className="col-4"><label className="form-label small fw-semibold">Shade</label><input className="form-control form-control-sm" value={caseForm.shade} onChange={(e) => setCaseForm({ ...caseForm, shade: e.target.value })} /></div>
                <div className="col-4"><label className="form-label small fw-semibold">Cost (₦)</label><input type="number" min="0" className="form-control form-control-sm" value={caseForm.cost} onChange={(e) => setCaseForm({ ...caseForm, cost: e.target.value })} /></div>
                <div className="col-6"><label className="form-label small fw-semibold">Sent Date</label><input type="date" className="form-control form-control-sm" value={caseForm.sent_date} onChange={(e) => setCaseForm({ ...caseForm, sent_date: e.target.value })} /></div>
                <div className="col-6"><label className="form-label small fw-semibold">Due Date</label><input type="date" className="form-control form-control-sm" value={caseForm.due_date} onChange={(e) => setCaseForm({ ...caseForm, due_date: e.target.value })} /></div>
                <div className="col-12"><label className="form-label small fw-semibold">Instructions</label><textarea rows={2} className="form-control form-control-sm" value={caseForm.instructions} onChange={(e) => setCaseForm({ ...caseForm, instructions: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowCaseModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Create Lab Case</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
