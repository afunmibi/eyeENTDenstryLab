import React, { useEffect, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import PatientSelect from '../components/PatientSelect';
import Pagination, { extractPagination } from '../components/Pagination';
import { exportToPDF } from '../utils/exportUtils';

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export default function EyeOpticalAndSurgery() {
  const [tab, setTab] = useState('optical');
  const [patients, setPatients] = useState([]);
  const [rxList, setRxList] = useState([]);
  const [rxMeta, setRxMeta] = useState(null);
  const [surgeries, setSurgeries] = useState([]);
  const [surgMeta, setSurgMeta] = useState(null);
  const [printRx, setPrintRx] = useState(null);
  const [showRxModal, setShowRxModal] = useState(false);
  const [showSurgModal, setShowSurgModal] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [rxForm, setRxForm] = useState({
    patient_id: '', od_sphere: '', od_cylinder: '', od_axis: '', od_add: '',
    os_sphere: '', os_cylinder: '', os_axis: '', os_add: '',
    pd_distance: '', pd_near: '', lens_type: 'single_vision', frame_notes: '', notes: '',
  });

  const [surgForm, setSurgForm] = useState({
    patient_id: '', surgery_type: 'Cataract Extraction + IOL', eye_side: 'OD',
    scheduled_date: new Date().toISOString().slice(0, 16), iol_power: '', anesthesia_type: 'Topical',
    cost: 0, pre_op_notes: '',
  });

  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };

  const loadAll = async (rxPage = 1, sPage = 1) => {
    try {
      const [pRes, rRes, sRes] = await Promise.all([
        api.get('/patients', { params: { per_page: 200 } }),
        api.get('/eye/optical-prescriptions', { params: { page: rxPage } }),
        api.get('/eye/surgeries', { params: { page: sPage } }),
      ]);
      setPatients(Array.isArray(pRes.data) ? pRes.data : pRes.data?.data || []);
      const rxParsed = extractPagination(rRes.data);
      const sParsed = extractPagination(sRes.data);
      setRxList(rxParsed.items);
      setRxMeta(rxParsed.meta);
      setSurgeries(sParsed.items);
      setSurgMeta(sParsed.meta);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load eye care records.');
    }
  };

  useEffect(() => { loadAll(); }, []);

  const submitRx = async (e) => {
    e.preventDefault();
    try {
      await api.post('/eye/optical-prescriptions', { ...rxForm, patient_id: Number(rxForm.patient_id) });
      setShowRxModal(false);
      flash('Optical prescription saved.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save optical prescription.');
    }
  };

  const submitSurg = async (e) => {
    e.preventDefault();
    try {
      await api.post('/eye/surgeries', { ...surgForm, patient_id: Number(surgForm.patient_id), cost: Number(surgForm.cost || 0) });
      setShowSurgModal(false);
      flash('Eye surgery scheduled.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to schedule surgery.');
    }
  };

  const updateRxStatus = async (id, status) => {
    await api.put(`/eye/optical-prescriptions/${id}/status`, { status });
    loadAll();
  };

  const updateSurgStatus = async (id, status) => {
    await api.put(`/eye/surgeries/${id}/status`, { status });
    loadAll();
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-eyeglasses me-2 text-primary" />Optical Prescriptions &amp; Eye Surgeries</h4>
          <p className="text-muted small mb-0">OD/OS spectacle refraction prescriptions, lens dispensing, and ophthalmic surgery scheduling</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {tab === 'optical' ? (
            <>
              <ExportButtons
                filename="optical-prescriptions"
                title="Optical Prescriptions"
                columns={[
                  { header: 'Rx #', key: 'prescription_number' },
                  { header: 'Patient', accessor: (r) => `${r.patient?.first_name || ''} ${r.patient?.last_name || ''}`.trim() },
                  { header: 'OD (SPH/CYL/AX)', accessor: (r) => `${r.od_sphere || '-'} / ${r.od_cylinder || '-'} / ${r.od_axis || '-'}` },
                  { header: 'OS (SPH/CYL/AX)', accessor: (r) => `${r.os_sphere || '-'} / ${r.os_cylinder || '-'} / ${r.os_axis || '-'}` },
                  { header: 'PD', key: 'pd_distance' },
                  { header: 'Lens', key: 'lens_type' },
                  { header: 'Status', key: 'status' },
                ]}
                rows={rxList}
              />
              <button className="btn btn-primary btn-sm" onClick={() => setShowRxModal(true)}>
                <i className="bi bi-plus-lg me-1" />New Optical Prescription
              </button>
            </>
          ) : (
            <>
              <ExportButtons
                filename="eye-surgeries"
                title="Eye Surgeries Schedule"
                columns={[
                  { header: 'Patient', accessor: (s) => `${s.patient?.first_name || ''} ${s.patient?.last_name || ''}`.trim() },
                  { header: 'Procedure', key: 'surgery_type' },
                  { header: 'Eye', key: 'eye_side' },
                  { header: 'Scheduled', accessor: (s) => s.scheduled_date ? new Date(s.scheduled_date).toLocaleString() : '—' },
                  { header: 'IOL Power', key: 'iol_power' },
                  { header: 'Cost (₦)', accessor: (s) => fmtNaira(s.cost) },
                  { header: 'Status', key: 'status' },
                ]}
                rows={surgeries}
              />
              <button className="btn btn-primary btn-sm" onClick={() => setShowSurgModal(true)}>
                <i className="bi bi-plus-lg me-1" />Schedule Eye Surgery
              </button>
            </>
          )}
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'optical' ? 'active' : ''}`} onClick={() => setTab('optical')}>
            Optical Prescriptions ({rxList.length})
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'surgery' ? 'active' : ''}`} onClick={() => setTab('surgery')}>
            Eye Surgeries ({surgeries.length})
          </button>
        </li>
      </ul>

      {tab === 'optical' ? (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Rx #</th><th>Patient</th><th>OD (Right)</th><th>OS (Left)</th><th>PD / Lens</th><th>Status</th><th className="text-end">Print</th></tr>
              </thead>
              <tbody>
                {rxList.length === 0 && <tr><td colSpan={7} className="text-center text-muted py-4">No optical prescriptions yet.</td></tr>}
                {rxList.map((r) => (
                  <tr key={r.id}>
                    <td className="fw-semibold small">{r.prescription_number}</td>
                    <td>{r.patient?.first_name} {r.patient?.last_name}</td>
                    <td className="small">SPH {r.od_sphere || '—'} / CYL {r.od_cylinder || '—'} / AX {r.od_axis || '—'} {r.od_add ? `ADD ${r.od_add}` : ''}</td>
                    <td className="small">SPH {r.os_sphere || '—'} / CYL {r.os_cylinder || '—'} / AX {r.os_axis || '—'} {r.os_add ? `ADD ${r.os_add}` : ''}</td>
                    <td className="small">{r.pd_distance || '—'} mm • {r.lens_type}</td>
                    <td>
                      <select className="form-select form-select-sm w-auto" value={r.status} onChange={(e) => updateRxStatus(r.id, e.target.value)}>
                        <option value="prescribed">Prescribed</option>
                        <option value="ordered">Ordered</option>
                        <option value="dispensed">Dispensed</option>
                      </select>
                    </td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-primary" onClick={() => setPrintRx(r)}><i className="bi bi-printer" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={rxMeta} onPageChange={(p) => loadAll(p, surgMeta?.current_page || 1)} />
        </div>
      ) : (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Patient</th><th>Procedure</th><th>Eye</th><th>Scheduled</th><th>IOL Power</th><th>Cost</th><th>Status</th></tr>
              </thead>
              <tbody>
                {surgeries.length === 0 && <tr><td colSpan={7} className="text-center text-muted py-4">No eye surgeries scheduled yet.</td></tr>}
                {surgeries.map((s) => (
                  <tr key={s.id}>
                    <td>{s.patient?.first_name} {s.patient?.last_name}</td>
                    <td className="fw-semibold">{s.surgery_type}</td>
                    <td><span className="badge bg-info text-dark">{s.eye_side}</span></td>
                    <td className="small">{s.scheduled_date ? new Date(s.scheduled_date).toLocaleString() : '—'}</td>
                    <td className="small">{s.iol_power || '—'}</td>
                    <td className="small fw-semibold">{fmtNaira(s.cost)}</td>
                    <td>
                      <select className="form-select form-select-sm w-auto" value={s.status} onChange={(e) => updateSurgStatus(s.id, e.target.value)}>
                        <option value="scheduled">Scheduled</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={surgMeta} onPageChange={(p) => loadAll(rxMeta?.current_page || 1, p)} />
        </div>
      )}

      {/* Optical Rx Modal */}
      {showRxModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget) setShowRxModal(false); }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <form className="modal-content border-0 shadow" onSubmit={submitRx}>
              <div className="modal-header"><h5 className="modal-title fw-bold">New Optical Prescription</h5><button type="button" className="btn-close" onClick={() => setShowRxModal(false)} /></div>
              <div className="modal-body row g-2">
                <div className="col-md-6">
                  <PatientSelect
                    size="sm"
                    patients={patients}
                    value={rxForm.patient_id}
                    onChange={(val) => setRxForm({ ...rxForm, patient_id: val })}
                    onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Lens Type</label>
                  <select className="form-select form-select-sm" value={rxForm.lens_type} onChange={(e) => setRxForm({ ...rxForm, lens_type: e.target.value })}>
                    <option value="single_vision">Single Vision</option>
                    <option value="bifocal">Bifocal</option>
                    <option value="progressive">Progressive</option>
                    <option value="photochromic">Photochromic</option>
                    <option value="blue_cut">Blue-Cut</option>
                  </select>
                </div>
                <div className="col-12 small fw-bold mt-2 text-primary">Right Eye (OD)</div>
                <div className="col-3"><input className="form-control form-control-sm" placeholder="Sphere (-1.50)" value={rxForm.od_sphere} onChange={(e) => setRxForm({ ...rxForm, od_sphere: e.target.value })} /></div>
                <div className="col-3"><input className="form-control form-control-sm" placeholder="Cylinder" value={rxForm.od_cylinder} onChange={(e) => setRxForm({ ...rxForm, od_cylinder: e.target.value })} /></div>
                <div className="col-3"><input className="form-control form-control-sm" placeholder="Axis (90°)" value={rxForm.od_axis} onChange={(e) => setRxForm({ ...rxForm, od_axis: e.target.value })} /></div>
                <div className="col-3"><input className="form-control form-control-sm" placeholder="Add (+2.00)" value={rxForm.od_add} onChange={(e) => setRxForm({ ...rxForm, od_add: e.target.value })} /></div>
                <div className="col-12 small fw-bold mt-2 text-primary">Left Eye (OS)</div>
                <div className="col-3"><input className="form-control form-control-sm" placeholder="Sphere" value={rxForm.os_sphere} onChange={(e) => setRxForm({ ...rxForm, os_sphere: e.target.value })} /></div>
                <div className="col-3"><input className="form-control form-control-sm" placeholder="Cylinder" value={rxForm.os_cylinder} onChange={(e) => setRxForm({ ...rxForm, os_cylinder: e.target.value })} /></div>
                <div className="col-3"><input className="form-control form-control-sm" placeholder="Axis" value={rxForm.os_axis} onChange={(e) => setRxForm({ ...rxForm, os_axis: e.target.value })} /></div>
                <div className="col-3"><input className="form-control form-control-sm" placeholder="Add" value={rxForm.os_add} onChange={(e) => setRxForm({ ...rxForm, os_add: e.target.value })} /></div>
                <div className="col-4"><input className="form-control form-control-sm" placeholder="PD Distance (mm)" value={rxForm.pd_distance} onChange={(e) => setRxForm({ ...rxForm, pd_distance: e.target.value })} /></div>
                <div className="col-4"><input className="form-control form-control-sm" placeholder="PD Near (mm)" value={rxForm.pd_near} onChange={(e) => setRxForm({ ...rxForm, pd_near: e.target.value })} /></div>
                <div className="col-4"><input className="form-control form-control-sm" placeholder="Frame Notes" value={rxForm.frame_notes} onChange={(e) => setRxForm({ ...rxForm, frame_notes: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowRxModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Save Prescription</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Surgery Modal */}
      {showSurgModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget) setShowSurgModal(false); }}>
          <div className="modal-dialog modal-dialog-centered">
            <form className="modal-content border-0 shadow" onSubmit={submitSurg}>
              <div className="modal-header"><h5 className="modal-title fw-bold">Schedule Eye Surgery</h5><button type="button" className="btn-close" onClick={() => setShowSurgModal(false)} /></div>
              <div className="modal-body row g-2">
                <div className="col-12">
                  <PatientSelect
                    size="sm"
                    patients={patients}
                    value={surgForm.patient_id}
                    onChange={(val) => setSurgForm({ ...surgForm, patient_id: val })}
                    onPatientCreated={(p) => setPatients((prev) => [p, ...prev])}
                  />
                </div>
                <div className="col-8"><label className="form-label small fw-semibold">Surgery Type *</label><input required className="form-control form-control-sm" value={surgForm.surgery_type} onChange={(e) => setSurgForm({ ...surgForm, surgery_type: e.target.value })} /></div>
                <div className="col-4">
                  <label className="form-label small fw-semibold">Eye Side</label>
                  <select className="form-select form-select-sm" value={surgForm.eye_side} onChange={(e) => setSurgForm({ ...surgForm, eye_side: e.target.value })}>
                    <option value="OD">OD (Right)</option>
                    <option value="OS">OS (Left)</option>
                    <option value="OU">OU (Both)</option>
                  </select>
                </div>
                <div className="col-6"><label className="form-label small fw-semibold">Scheduled Date *</label><input type="datetime-local" required className="form-control form-control-sm" value={surgForm.scheduled_date} onChange={(e) => setSurgForm({ ...surgForm, scheduled_date: e.target.value })} /></div>
                <div className="col-6"><label className="form-label small fw-semibold">Cost (₦)</label><input type="number" min="0" className="form-control form-control-sm" value={surgForm.cost} onChange={(e) => setSurgForm({ ...surgForm, cost: e.target.value })} /></div>
                <div className="col-6"><label className="form-label small fw-semibold">IOL Power</label><input className="form-control form-control-sm" placeholder="+21.0 D" value={surgForm.iol_power} onChange={(e) => setSurgForm({ ...surgForm, iol_power: e.target.value })} /></div>
                <div className="col-6"><label className="form-label small fw-semibold">Anesthesia</label><input className="form-control form-control-sm" value={surgForm.anesthesia_type} onChange={(e) => setSurgForm({ ...surgForm, anesthesia_type: e.target.value })} /></div>
                <div className="col-12"><label className="form-label small fw-semibold">Pre-Op Notes</label><textarea rows={2} className="form-control form-control-sm" value={surgForm.pre_op_notes} onChange={(e) => setSurgForm({ ...surgForm, pre_op_notes: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowSurgModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Schedule Surgery</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Optical Rx */}
      {printRx && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget) setPrintRx(null); }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header"><h5 className="modal-title fw-bold">Optical Rx — {printRx.prescription_number}</h5><button type="button" className="btn-close" onClick={() => setPrintRx(null)} /></div>
              <div className="modal-body small">
                <p className="mb-2"><strong>Patient:</strong> {printRx.patient?.first_name} {printRx.patient?.last_name} &nbsp;|&nbsp; <strong>Lens:</strong> {printRx.lens_type}</p>
                <table className="table table-bordered table-sm text-center">
                  <thead className="table-light"><tr><th>Eye</th><th>SPH</th><th>CYL</th><th>AXIS</th><th>ADD</th></tr></thead>
                  <tbody>
                    <tr><td><strong>OD (Right)</strong></td><td>{printRx.od_sphere || '—'}</td><td>{printRx.od_cylinder || '—'}</td><td>{printRx.od_axis || '—'}</td><td>{printRx.od_add || '—'}</td></tr>
                    <tr><td><strong>OS (Left)</strong></td><td>{printRx.os_sphere || '—'}</td><td>{printRx.os_cylinder || '—'}</td><td>{printRx.os_axis || '—'}</td><td>{printRx.os_add || '—'}</td></tr>
                  </tbody>
                </table>
                <p className="mb-0"><strong>PD Distance:</strong> {printRx.pd_distance || '—'} mm &nbsp;|&nbsp; <strong>PD Near:</strong> {printRx.pd_near || '—'} mm</p>
              </div>
              <div className="modal-footer">
                <button className="btn btn-outline-secondary btn-sm" onClick={() => setPrintRx(null)}>Close</button>
                <button
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => exportToPDF(
                    `optical-rx-${printRx.prescription_number}`,
                    `Optical Prescription — ${printRx.prescription_number}`,
                    [
                      { header: 'Eye', key: 'eye' },
                      { header: 'SPH', key: 'sph' },
                      { header: 'CYL', key: 'cyl' },
                      { header: 'AXIS', key: 'axis' },
                      { header: 'ADD', key: 'add' },
                    ],
                    [
                      { eye: 'OD (Right)', sph: printRx.od_sphere || '-', cyl: printRx.od_cylinder || '-', axis: printRx.od_axis || '-', add: printRx.od_add || '-' },
                      { eye: 'OS (Left)', sph: printRx.os_sphere || '-', cyl: printRx.os_cylinder || '-', axis: printRx.os_axis || '-', add: printRx.os_add || '-' },
                    ],
                    { subtitle: `Patient: ${printRx.patient?.first_name || ''} ${printRx.patient?.last_name || ''} | Lens: ${printRx.lens_type} | PD: ${printRx.pd_distance || '-'} mm` }
                  )}
                >
                  <i className="bi bi-file-earmark-pdf me-1" />Download PDF
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => window.print()}><i className="bi bi-printer me-1" />Print Rx</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
