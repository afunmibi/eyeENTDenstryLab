import React, { useState } from 'react';
import api from '../services/api';

export function isOrderCleared(row) {
  if (!row) return false;
  if (['paid', 'private_exempt', 'corporate_exempt'].includes(row.payment_clearance)) return true;
  if (row.payment_clearance === 'hmo_cleared' && row.pa_code && row.pa_code_verified_at) return true;
  if (['private', 'corporate', 'staff'].includes(String(row.billing_type || '').toLowerCase())) return true;
  return false;
}

export default function ClearanceControl({ row, endpoint, onCleared }) {
  const [open, setOpen] = useState(false);
  const [billingType, setBillingType] = useState(row?.billing_type || 'cash');
  const [paCode, setPaCode] = useState(row?.pa_code || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const cleared = isOrderCleared(row);
  const needsPa = billingType === 'nhia' || billingType === 'hmo';

  const submit = async (e) => {
    e.preventDefault();
    if (needsPa && !paCode.trim()) {
      setErr('PA Code is required for NHIA/HMO clearance.');
      return;
    }
    setSaving(true);
    setErr('');
    try {
      await api.post(endpoint, {
        billing_type: billingType,
        pa_code: needsPa ? paCode.trim() : null,
      });
      setOpen(false);
      if (typeof onCleared === 'function') onCleared();
    } catch (error) {
      setErr(error.response?.data?.message || 'Failed to confirm clearance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="d-inline-flex flex-column gap-1">
        {cleared ? (
          row.payment_clearance === 'hmo_cleared' ? (
            <span className="badge bg-info text-dark">
              {String(row.billing_type || 'HMO').toUpperCase()} • PA: {row.pa_code}
            </span>
          ) : row.payment_clearance === 'private_exempt' || ['private', 'corporate', 'staff'].includes(row.billing_type) ? (
            <span className="badge bg-primary">PRIVATE / EXEMPT</span>
          ) : (
            <span className="badge bg-success">PAID</span>
          )
        ) : (
          <div className="d-inline-flex align-items-center gap-1 flex-wrap">
            <span className="badge bg-danger">
              {['nhia', 'hmo'].includes(row.billing_type) ? 'PA CODE REQUIRED' : 'UNPAID'}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-outline-warning py-0 px-2"
              style={{ fontSize: '.75rem' }}
              onClick={() => {
                setBillingType(row.billing_type || 'cash');
                setPaCode(row.pa_code || '');
                setErr('');
                setOpen(true);
              }}
            >
              Confirm Pay / PA
            </button>
          </div>
        )}
      </div>

      {open && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget && !saving) setOpen(false); }}>
          <div className="modal-dialog modal-dialog-centered">
            <form className="modal-content border-0 shadow" onSubmit={submit}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Confirm Payment or NHIA/HMO PA Code</h5>
                <button type="button" className="btn-close" disabled={saving} onClick={() => setOpen(false)} />
              </div>
              <div className="modal-body d-flex flex-column gap-3">
                {err && <div className="alert alert-danger py-2 small mb-0">{err}</div>}
                <div>
                  <label className="form-label small fw-semibold">Billing / Coverage Type</label>
                  <select className="form-select form-select-sm" value={billingType} onChange={(e) => setBillingType(e.target.value)}>
                    <option value="cash">Cash / Self-Pay (Confirm Payment Received)</option>
                    <option value="nhia">NHIA (Requires Verified PA Code)</option>
                    <option value="hmo">Private HMO (Requires Verified PA Code)</option>
                    <option value="private">Private / VIP (Exempt from upfront gate)</option>
                    <option value="corporate">Corporate Retainership (Exempt)</option>
                  </select>
                </div>
                {needsPa && (
                  <div>
                    <label className="form-label small fw-semibold">Pre-Authorization (PA) Code <span className="text-danger">*</span></label>
                    <input
                      type="text"
                      required
                      className="form-control form-control-sm"
                      placeholder="e.g. PA-NHIA-2026-88412"
                      value={paCode}
                      onChange={(e) => setPaCode(e.target.value)}
                    />
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" disabled={saving} onClick={() => setOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-success btn-sm" disabled={saving}>
                  {saving ? 'Confirming...' : (needsPa ? 'Verify PA Code & Clear' : 'Confirm Clearance')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
