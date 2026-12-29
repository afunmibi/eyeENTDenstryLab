import React, { useState } from 'react';
import api from '../services/api';

const formatPatientLabel = (p) => {
  if (!p) return '';
  const name = p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || `Patient #${p.id}`;
  const code = p.hospital_id || p.patient_id || p.medical_record_number;
  return code ? `${name} (${code})` : name;
};

/**
 * Reusable Patient dropdown with built-in "+ Quick Add Patient" inline form.
 */
export default function PatientSelect({
  patients = [],
  value,
  onChange,
  onPatientCreated,
  label = 'Patient',
  required = true,
  placeholder = 'Select Patient',
  size = '',
}) {
  const [showQuick, setShowQuick] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quick, setQuick] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    gender: 'male',
    date_of_birth: '1990-01-01',
  });

  const handleQuickSave = async () => {
    if (!quick.first_name.trim() || !quick.last_name.trim() || !quick.phone.trim()) {
      alert('Please enter First Name, Last Name, and Phone.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/patients', quick);
      const created = res.data;
      if (typeof onPatientCreated === 'function') {
        onPatientCreated(created);
      }
      onChange(String(created.id));
      setQuick({ first_name: '', last_name: '', phone: '', gender: 'male', date_of_birth: '1990-01-01' });
      setShowQuick(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      alert(errs ? Object.values(errs).flat()[0] : (err.response?.data?.message || 'Failed to create patient'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-1">
        <label className={`form-label mb-0 ${size === 'sm' ? 'small fw-semibold' : ''}`}>
          {label} {required && <span className="text-danger">*</span>}
        </label>
        <button
          type="button"
          className="btn btn-link btn-sm p-0 text-decoration-none"
          onClick={() => setShowQuick((v) => !v)}
        >
          <i className={`bi ${showQuick ? 'bi-dash-circle' : 'bi-person-plus'} me-1`} />
          {showQuick ? 'Hide Quick Add' : '+ Quick Add Patient'}
        </button>
      </div>

      <select
        className={`form-select ${size === 'sm' ? 'form-select-sm' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      >
        <option value="">
          {patients.length === 0 ? 'No patients yet — click + Quick Add Patient' : placeholder}
        </option>
        {patients.map((p) => (
          <option key={p.id} value={p.id}>
            {formatPatientLabel(p)}
          </option>
        ))}
      </select>

      {showQuick && (
        <div className="border rounded bg-light p-2 mt-2">
          <div className="small fw-semibold mb-2 text-primary">Quick Add Patient</div>
          <div className="row g-2">
            <div className="col-6 col-md-4">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="First Name *"
                value={quick.first_name}
                onChange={(e) => setQuick({ ...quick, first_name: e.target.value })}
              />
            </div>
            <div className="col-6 col-md-4">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Last Name *"
                value={quick.last_name}
                onChange={(e) => setQuick({ ...quick, last_name: e.target.value })}
              />
            </div>
            <div className="col-12 col-md-4">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Phone *"
                value={quick.phone}
                onChange={(e) => setQuick({ ...quick, phone: e.target.value })}
              />
            </div>
            <div className="col-6 col-md-4">
              <select
                className="form-select form-select-sm"
                value={quick.gender}
                onChange={(e) => setQuick({ ...quick, gender: e.target.value })}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="col-6 col-md-4">
              <input
                type="date"
                className="form-control form-control-sm"
                value={quick.date_of_birth}
                onChange={(e) => setQuick({ ...quick, date_of_birth: e.target.value })}
              />
            </div>
            <div className="col-12 col-md-4">
              <button
                type="button"
                className="btn btn-sm btn-success w-100"
                disabled={saving}
                onClick={handleQuickSave}
              >
                {saving ? 'Saving...' : 'Save & Select'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
