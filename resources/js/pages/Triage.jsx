import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import PatientSelect from '../components/PatientSelect';
import Pagination, { extractPagination } from '../components/Pagination';
import { exportDocumentPDF } from '../utils/exportUtils';

const PRIORITY_BADGE = {
  emergency: 'danger',
  urgent: 'warning text-dark',
  normal: 'success',
};

function computeBmi(weightKg, heightCm) {
  const w = Number(weightKg);
  const h = Number(heightCm);
  if (!w || !h || h < 20) return null;
  const hm = h / 100;
  const bmi = w / (hm * hm);
  let label = 'Normal';
  let color = 'success';
  if (bmi < 18.5) { label = 'Underweight'; color = 'info text-dark'; }
  else if (bmi >= 30) { label = 'Obese'; color = 'danger'; }
  else if (bmi >= 25) { label = 'Overweight'; color = 'warning text-dark'; }
  return { value: bmi.toFixed(1), label, color };
}

function getClinicalAlerts(v) {
  const alerts = [];
  const temp = v.temperature !== '' && v.temperature !== null ? Number(v.temperature) : null;
  const sbp = v.blood_pressure_systolic !== '' && v.blood_pressure_systolic !== null ? Number(v.blood_pressure_systolic) : null;
  const dbp = v.blood_pressure_diastolic !== '' && v.blood_pressure_diastolic !== null ? Number(v.blood_pressure_diastolic) : null;
  const pulse = v.pulse_rate !== '' && v.pulse_rate !== null ? Number(v.pulse_rate) : null;
  const spo2 = v.oxygen_saturation !== '' && v.oxygen_saturation !== null ? Number(v.oxygen_saturation) : null;
  const pain = v.pain_level !== '' && v.pain_level !== null ? Number(v.pain_level) : null;

  if (spo2 !== null && spo2 < 92) alerts.push({ level: 'danger', text: `Critical Hypoxia (SpO₂ ${spo2}%)` });
  else if (spo2 !== null && spo2 < 95) alerts.push({ level: 'warning', text: `Low SpO₂ (${spo2}%)` });

  if ((sbp !== null && sbp >= 180) || (dbp !== null && dbp >= 120)) alerts.push({ level: 'danger', text: `Hypertensive Crisis (${sbp || '?'}/${dbp || '?'} mmHg)` });
  else if ((sbp !== null && sbp >= 140) || (dbp !== null && dbp >= 90)) alerts.push({ level: 'warning', text: `Elevated BP (${sbp || '?'}/${dbp || '?'} mmHg)` });
  else if (sbp !== null && sbp < 90) alerts.push({ level: 'danger', text: `Hypotension (SBP ${sbp} mmHg)` });

  if (temp !== null && temp >= 39.0) alerts.push({ level: 'danger', text: `High Fever (${temp}°C)` });
  else if (temp !== null && temp >= 38.0) alerts.push({ level: 'warning', text: `Fever (${temp}°C)` });
  else if (temp !== null && temp < 35.5) alerts.push({ level: 'danger', text: `Hypothermia (${temp}°C)` });

  if (pulse !== null && (pulse > 120 || pulse < 50)) alerts.push({ level: 'danger', text: `Abnormal Pulse (${pulse} bpm)` });
  if (pain !== null && pain >= 8) alerts.push({ level: 'danger', text: `Severe Pain (${pain}/10)` });

  return alerts;
}

const emptyForm = {
  patient_id: '',
  visit_id: '',
  temperature: '',
  blood_pressure_systolic: '',
  blood_pressure_diastolic: '',
  pulse_rate: '',
  respiratory_rate: '',
  oxygen_saturation: '',
  weight: '',
  height: '',
  pain_level: '',
  priority: 'normal',
  symptoms: '',
  notes: '',
  send_to_queue: true,
};

export default function Triage() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [summary, setSummary] = useState({ today_total: 0, emergency_count: 0, urgent_count: 0, normal_count: 0 });
  const [patients, setPatients] = useState([]);
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [prioritize, setPrioritize] = useState(true);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(''), 4000); };

  const loadAll = async (page = 1) => {
    setLoading(true);
    try {
      const [listRes, sumRes, patRes] = await Promise.all([
        api.get('/triage', {
          params: {
            priority: priorityFilter || undefined,
            search: search.trim() || undefined,
            prioritize: prioritize ? 1 : 0,
            page,
          },
        }),
        api.get('/triage/summary'),
        api.get('/patients', { params: { per_page: 200 } }),
      ]);
      const parsed = extractPagination(listRes.data);
      setRows(parsed.items);
      setMeta(parsed.meta);
      if (sumRes.data) setSummary(sumRes.data);
      setPatients(Array.isArray(patRes.data) ? patRes.data : patRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load triage records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(1); }, [priorityFilter, prioritize]);

  const liveBmi = useMemo(() => computeBmi(form.weight, form.height), [form.weight, form.height]);
  const liveAlerts = useMemo(() => getClinicalAlerts(form), [
    form.temperature, form.blood_pressure_systolic, form.blood_pressure_diastolic,
    form.pulse_rate, form.oxygen_saturation, form.pain_level,
  ]);
  const hasCritical = liveAlerts.some((a) => a.level === 'danger');

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEdit = (rec) => {
    setEditingId(rec.id);
    setForm({
      patient_id: String(rec.patient_id || ''),
      visit_id: String(rec.visit_id || ''),
      temperature: rec.temperature ?? '',
      blood_pressure_systolic: rec.blood_pressure_systolic ?? '',
      blood_pressure_diastolic: rec.blood_pressure_diastolic ?? '',
      pulse_rate: rec.pulse_rate ?? '',
      respiratory_rate: rec.respiratory_rate ?? '',
      oxygen_saturation: rec.oxygen_saturation ?? '',
      weight: rec.weight ?? '',
      height: rec.height ?? '',
      pain_level: rec.pain_level ?? '',
      priority: rec.priority || 'normal',
      symptoms: rec.symptoms || '',
      notes: rec.notes || '',
      send_to_queue: false,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...form,
        patient_id: Number(form.patient_id),
        visit_id: form.visit_id ? Number(form.visit_id) : null,
        temperature: form.temperature === '' ? null : Number(form.temperature),
        blood_pressure_systolic: form.blood_pressure_systolic === '' ? null : Number(form.blood_pressure_systolic),
        blood_pressure_diastolic: form.blood_pressure_diastolic === '' ? null : Number(form.blood_pressure_diastolic),
        pulse_rate: form.pulse_rate === '' ? null : Number(form.pulse_rate),
        respiratory_rate: form.respiratory_rate === '' ? null : Number(form.respiratory_rate),
        oxygen_saturation: form.oxygen_saturation === '' ? null : Number(form.oxygen_saturation),
        weight: form.weight === '' ? null : Number(form.weight),
        height: form.height === '' ? null : Number(form.height),
        pain_level: form.pain_level === '' ? null : Number(form.pain_level),
      };

      if (editingId) {
        await api.put(`/triage/${editingId}`, payload);
        flash('Triage & vitals updated.');
      } else {
        await api.post('/triage', payload);
        flash(form.send_to_queue ? 'Vitals recorded and patient queued for doctor.' : 'Triage & vitals recorded.');
      }
      setShowModal(false);
      loadAll(1);
    } catch (err) {
      const errs = err.response?.data?.errors;
      setError(errs ? Object.values(errs).flat()[0] : (err.response?.data?.message || 'Failed to save triage record.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-thermometer-half me-2 text-danger" />Nurse Triage &amp; Vitals</h4>
          <p className="text-muted small mb-0">Record patient vitals, automatic BMI &amp; early-warning alerts, and route directly to Doctor Queue</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <ExportButtons
            filename="triage-vitals"
            title="Nurse Triage & Vitals Log"
            columns={[
              { header: 'Patient', accessor: (r) => r.patient ? `${r.patient.first_name} ${r.patient.last_name}` : '—' },
              { header: 'Priority', key: 'priority' },
              { header: 'Temp (°C)', key: 'temperature' },
              { header: 'BP (mmHg)', accessor: (r) => r.blood_pressure_systolic ? `${r.blood_pressure_systolic}/${r.blood_pressure_diastolic || '-'}` : '—' },
              { header: 'Pulse', key: 'pulse_rate' },
              { header: 'SpO2 (%)', key: 'oxygen_saturation' },
              { header: 'Symptoms', key: 'symptoms' },
              { header: 'Nurse', accessor: (r) => r.nurse?.name || '—' },
              { header: 'Time', accessor: (r) => r.created_at ? new Date(r.created_at).toLocaleString() : '—' },
            ]}
            rows={rows}
            summary={[
              { label: "Today's Triaged", value: String(summary.today_total) },
              { label: 'Emergency', value: String(summary.emergency_count) },
              { label: 'Urgent', value: String(summary.urgent_count) },
            ]}
          />
          <button className="btn btn-primary btn-sm" onClick={openNew}>
            <i className="bi bi-plus-lg me-1" />Record Vitals / Triage
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3"><div className="card border-0 shadow-sm h-100"><div className="card-body py-3">
          <div className="small text-muted">Triaged Today</div>
          <div className="h5 fw-bold text-primary mb-0">{summary.today_total}</div>
        </div></div></div>
        <div className="col-6 col-xl-3"><div className="card border-0 shadow-sm h-100"><div className="card-body py-3">
          <div className="small text-muted">Emergency (Red)</div>
          <div className="h5 fw-bold text-danger mb-0">{summary.emergency_count}</div>
        </div></div></div>
        <div className="col-6 col-xl-3"><div className="card border-0 shadow-sm h-100"><div className="card-body py-3">
          <div className="small text-muted">Urgent (Amber)</div>
          <div className="h5 fw-bold text-warning mb-0">{summary.urgent_count}</div>
        </div></div></div>
        <div className="col-6 col-xl-3"><div className="card border-0 shadow-sm h-100"><div className="card-body py-3">
          <div className="small text-muted">Normal (Green)</div>
          <div className="h5 fw-bold text-success mb-0">{summary.normal_count}</div>
        </div></div></div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-2 d-flex flex-wrap gap-2 justify-content-between align-items-center">
          <div className="input-group input-group-sm" style={{ maxWidth: 320 }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search patient, ID, or symptoms..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className="btn btn-outline-primary" onClick={() => loadAll(1)}><i className="bi bi-search" /></button>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="form-check form-switch mb-0 small">
              <input className="form-check-input" type="checkbox" id="prioSwitch" checked={prioritize} onChange={(e) => setPrioritize(e.target.checked)} />
              <label className="form-check-label" htmlFor="prioSwitch">Emergencies First</label>
            </div>
            <select className="form-select form-select-sm w-auto" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="">All Priorities</option>
              <option value="emergency">Emergency</option>
              <option value="urgent">Urgent</option>
              <option value="normal">Normal</option>
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr><th>Patient / Visit</th><th>Priority</th><th>Vitals (T / BP / HR / SpO₂)</th><th>BMI</th><th>Symptoms &amp; Alerts</th><th>Nurse / Time</th><th className="text-end">Action</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="text-center py-4"><div className="spinner-border spinner-border-sm text-primary" /></td></tr>}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={7} className="text-center text-muted py-4">No triage records yet. Click &ldquo;Record Vitals / Triage&rdquo; to begin.</td></tr>
              )}
              {!loading && rows.map((r) => {
                const bmi = computeBmi(r.weight, r.height);
                const alerts = getClinicalAlerts(r);
                return (
                  <tr key={r.id} className={r.priority === 'emergency' ? 'table-danger bg-opacity-25' : ''}>
                    <td className="small">
                      <div className="fw-semibold">{r.patient ? `${r.patient.first_name} ${r.patient.last_name}` : '—'}</div>
                      <div className="text-muted">{r.patient?.hospital_id || ''} {r.visit?.visit_number ? `• ${r.visit.visit_number}` : ''}</div>
                    </td>
                    <td><span className={`badge bg-${PRIORITY_BADGE[r.priority] || 'secondary'} text-uppercase`}>{r.priority}</span></td>
                    <td className="small">
                      <div>
                        {r.temperature ? `${r.temperature}°C` : '—'} • {r.blood_pressure_systolic ? `${r.blood_pressure_systolic}/${r.blood_pressure_diastolic}` : '—'} mmHg
                      </div>
                      <div className="text-muted">
                        HR: {r.pulse_rate || '—'} bpm • SpO₂: {r.oxygen_saturation ? `${r.oxygen_saturation}%` : '—'} {r.pain_level !== null && r.pain_level !== undefined ? `• Pain ${r.pain_level}/10` : ''}
                      </div>
                    </td>
                    <td className="small">
                      {bmi ? (
                        <>
                          <div className="fw-semibold">{bmi.value}</div>
                          <span className={`badge bg-${bmi.color}`}>{bmi.label}</span>
                        </>
                      ) : '—'}
                    </td>
                    <td className="small">
                      <div>{r.symptoms || '—'}</div>
                      {alerts.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mt-1">
                          {alerts.map((a, idx) => (
                            <span key={idx} className={`badge bg-${a.level === 'danger' ? 'danger' : 'warning text-dark'}`}>{a.text}</span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="small">
                      <div>{r.nurse?.name || '—'}</div>
                      <div className="text-muted">{r.created_at ? new Date(r.created_at).toLocaleString() : ''}</div>
                    </td>
                    <td className="text-end text-nowrap">
                      <button
                        className="btn btn-sm btn-outline-danger me-1"
                        title="Download Triage & Vitals Slip (PDF)"
                        onClick={() => exportDocumentPDF(`triage-${r.id}`, 'NURSE TRIAGE & VITALS SLIP', {
                          meta: [
                            { label: 'Patient', value: r.patient ? `${r.patient.first_name} ${r.patient.last_name}` : '—' },
                            { label: 'Hospital ID', value: r.patient?.hospital_id || '—' },
                            { label: 'Visit #', value: r.visit?.visit_number || '—' },
                            { label: 'Priority', value: String(r.priority || 'normal').toUpperCase() },
                            { label: 'Recorded By', value: r.nurse?.name || '—' },
                            { label: 'Date / Time', value: r.created_at ? new Date(r.created_at).toLocaleString() : '—' },
                          ],
                          columns: [
                            { header: 'Temp (°C)', key: 'temp' },
                            { header: 'BP (mmHg)', key: 'bp' },
                            { header: 'Pulse (bpm)', key: 'pulse' },
                            { header: 'Resp (/min)', key: 'rr' },
                            { header: 'SpO2 (%)', key: 'spo2' },
                            { header: 'BMI', key: 'bmi' },
                            { header: 'Pain (/10)', key: 'pain' },
                          ],
                          rows: [{
                            temp: r.temperature ?? '—',
                            bp: r.blood_pressure_systolic ? `${r.blood_pressure_systolic}/${r.blood_pressure_diastolic}` : '—',
                            pulse: r.pulse_rate ?? '—',
                            rr: r.respiratory_rate ?? '—',
                            spo2: r.oxygen_saturation ?? '—',
                            bmi: bmi ? `${bmi.value} (${bmi.label})` : '—',
                            pain: r.pain_level ?? '—',
                          }],
                          sections: [
                            { heading: 'Presenting Symptoms / Chief Complaint', body: r.symptoms || '—' },
                            { heading: 'Nurse Observations / Notes', body: r.notes || '—' },
                          ],
                        })}
                      >
                        <i className="bi bi-file-earmark-pdf" />
                      </button>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => openEdit(r)}>
                        <i className="bi bi-pencil me-1" />Re-triage
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination meta={meta} onPageChange={(p) => loadAll(p)} />
      </div>

      {/* Record / Edit Triage Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget && !submitting) setShowModal(false); }}>
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <form className="modal-content border-0 shadow" onSubmit={handleSubmit}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">{editingId ? 'Update / Re-triage Vitals' : 'Record Patient Triage & Vitals'}</h5>
                <button type="button" className="btn-close" disabled={submitting} onClick={() => setShowModal(false)} />
              </div>
              <div className="modal-body">
                <div className="row g-2">
                  {!editingId && (
                    <div className="col-12">
                      <PatientSelect
                        size="sm"
                        patients={patients}
                        value={form.patient_id}
                        onChange={(val) => setForm({ ...form, patient_id: val })}
                        onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                      />
                    </div>
                  )}

                  {liveAlerts.length > 0 && (
                    <div className="col-12">
                      <div className={`alert alert-${hasCritical ? 'danger' : 'warning'} py-2 mb-0 small`}>
                        <strong><i className="bi bi-exclamation-triangle-fill me-1" />Clinical Alert:</strong>{' '}
                        {liveAlerts.map((a) => a.text).join(' • ')}
                        {hasCritical && form.priority !== 'emergency' && (
                          <button type="button" className="btn btn-sm btn-danger ms-2 py-0" onClick={() => setForm({ ...form, priority: 'emergency' })}>
                            Set Emergency Priority
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-0">Temp (°C)</label>
                    <input type="number" step="0.1" min="30" max="45" className="form-control form-control-sm" placeholder="36.8" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })} />
                  </div>
                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-0">BP Systolic</label>
                    <input type="number" min="40" max="300" className="form-control form-control-sm" placeholder="120" value={form.blood_pressure_systolic} onChange={(e) => setForm({ ...form, blood_pressure_systolic: e.target.value })} />
                  </div>
                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-0">BP Diastolic</label>
                    <input type="number" min="20" max="200" className="form-control form-control-sm" placeholder="80" value={form.blood_pressure_diastolic} onChange={(e) => setForm({ ...form, blood_pressure_diastolic: e.target.value })} />
                  </div>
                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-0">Pulse (bpm)</label>
                    <input type="number" min="20" max="250" className="form-control form-control-sm" placeholder="76" value={form.pulse_rate} onChange={(e) => setForm({ ...form, pulse_rate: e.target.value })} />
                  </div>

                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-0">Resp. Rate (/m)</label>
                    <input type="number" min="5" max="80" className="form-control form-control-sm" placeholder="18" value={form.respiratory_rate} onChange={(e) => setForm({ ...form, respiratory_rate: e.target.value })} />
                  </div>
                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-0">SpO₂ (%)</label>
                    <input type="number" step="0.1" min="40" max="100" className="form-control form-control-sm" placeholder="98" value={form.oxygen_saturation} onChange={(e) => setForm({ ...form, oxygen_saturation: e.target.value })} />
                  </div>
                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-0">Weight (kg)</label>
                    <input type="number" step="0.1" min="0.5" max="400" className="form-control form-control-sm" placeholder="70" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
                  </div>
                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-0">Height (cm)</label>
                    <input type="number" step="0.1" min="20" max="260" className="form-control form-control-sm" placeholder="172" value={form.height} onChange={(e) => setForm({ ...form, height: e.target.value })} />
                  </div>

                  <div className="col-6 col-md-4">
                    <label className="form-label small mb-0">Pain Level (0–10)</label>
                    <input type="number" min="0" max="10" className="form-control form-control-sm" placeholder="0" value={form.pain_level} onChange={(e) => setForm({ ...form, pain_level: e.target.value })} />
                  </div>
                  <div className="col-6 col-md-4">
                    <label className="form-label small mb-0">Triage Priority *</label>
                    <select className="form-select form-select-sm" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                      <option value="normal">Normal (Green)</option>
                      <option value="urgent">Urgent (Amber)</option>
                      <option value="emergency">Emergency (Red)</option>
                    </select>
                  </div>
                  <div className="col-12 col-md-4 d-flex align-items-end">
                    <div className="bg-light rounded px-2 py-1 w-100 small">
                      BMI: {liveBmi ? <><strong>{liveBmi.value}</strong> <span className={`badge bg-${liveBmi.color}`}>{liveBmi.label}</span></> : <span className="text-muted">Enter weight &amp; height</span>}
                    </div>
                  </div>

                  <div className="col-12">
                    <label className="form-label small mb-0">Chief Complaint / Presenting Symptoms</label>
                    <textarea rows={2} className="form-control form-control-sm" placeholder="e.g. Blurred vision, headache for 3 days, known hypertensive..." value={form.symptoms} onChange={(e) => setForm({ ...form, symptoms: e.target.value })} />
                  </div>
                  <div className="col-12">
                    <label className="form-label small mb-0">Nurse Observations / Notes</label>
                    <textarea rows={2} className="form-control form-control-sm" placeholder="Allergies noted, immediate first aid given..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>

                  {!editingId && (
                    <div className="col-12">
                      <div className="form-check form-switch">
                        <input className="form-check-input" type="checkbox" id="queueSwitch" checked={form.send_to_queue} onChange={(e) => setForm({ ...form, send_to_queue: e.target.checked })} />
                        <label className="form-check-label small fw-semibold" htmlFor="queueSwitch">
                          Auto-create Visit (if needed) &amp; send patient to Doctor Queue immediately
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" disabled={submitting} onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={submitting || (!editingId && !form.patient_id)}>
                  {submitting ? 'Saving...' : (editingId ? 'Update Vitals' : 'Save Triage Record')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
