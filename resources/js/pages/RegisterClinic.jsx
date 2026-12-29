import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import {
  SPECIALTIES,
  INDIVIDUAL_SPECIALTIES,
  formatSpecialtiesLabel,
  getHomePath,
  getSpecialtyMeta,
} from '../config/specialties';

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export default function RegisterClinic() {
  const { registerClinic } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    specialties: [],
    clinic_name: '',
    clinic_email: '',
    clinic_phone: '',
    clinic_address: '',
    admin_name: '',
    admin_email: '',
    password: '',
    password_confirmation: '',
  });
  const [pricePreview, setPricePreview] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (form.specialties.length === 0) {
      setPricePreview(null);
      return;
    }
    let cancelled = false;
    api
      .get('/pricing', { params: { specialties: form.specialties.join(',') } })
      .then((res) => {
        if (!cancelled) setPricePreview(res.data || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [form.specialties.join(',')]);

  const toggleSpecialty = (key) => {
    setForm((prev) => {
      if (key === 'all') {
        return { ...prev, specialties: prev.specialties.includes('all') ? [] : ['all'] };
      }
      const withoutAll = prev.specialties.filter((k) => k !== 'all');
      const exists = withoutAll.includes(key);
      let next = exists ? withoutAll.filter((k) => k !== key) : [...withoutAll, key];
      if (next.length === INDIVIDUAL_SPECIALTIES.length) {
        next = ['all'];
      }
      return { ...prev, specialties: next };
    });
    if (error === 'Please select at least one specialty to continue.') setError('');
  };

  const selectedMeta = form.specialties.length === 1 ? getSpecialtyMeta(form.specialties[0]) : null;
  const packageLabel = form.specialties.length > 0 ? formatSpecialtiesLabel(form.specialties) : '';
  const monthlyPlan = pricePreview?.plans?.find((p) => p.key === 'monthly');
  const annualPlan = pricePreview?.plans?.find((p) => p.key === 'annual');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.specialties.length === 0) {
      setError('Please select at least one specialty to continue.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        specialty: form.specialties[0],
        specialties: form.specialties,
      };
      const data = await registerClinic(payload);
      navigate(getHomePath(data?.user), { replace: true });
    } catch (err) {
      const validationErrors = err.response?.data?.errors;
      if (validationErrors) {
        const firstMsg = Object.values(validationErrors).flat()[0];
        setError(firstMsg || 'Please check the form fields.');
      } else {
        setError(err.response?.data?.message || 'Registration failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light py-5 px-3">
      <div className="card shadow-lg border-0" style={{ maxWidth: '860px', width: '100%' }}>
        <div className="card-body p-4 p-md-5">
          <div className="text-center mb-4">
            <i className="bi bi-hospital text-primary" style={{ fontSize: '2.75rem' }} />
            <h3 className="mt-2 fw-bold">Register Your Clinic</h3>
            <p className="text-muted mb-0">
              Select one specialty, combine multiple (e.g. Pharmacy + Dental), or choose Full Multi-Specialty Hospital
            </p>
          </div>

          {error && (
            <div className="alert alert-danger d-flex align-items-center gap-2 py-2">
              <i className="bi bi-exclamation-triangle" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="alert alert-success d-flex align-items-start gap-2">
              <i className="bi bi-gift fs-5" />
              <div>
                <strong>{pricePreview?.trial_days ?? 14}-day free trial, full access to your selected package.</strong>
                <div className="small">No card needed. After the trial pick 1, 3, 6 or 12 months and pay by bank transfer.</div>
              </div>
            </div>

            <h6 className="fw-bold text-uppercase text-muted small mb-2">
              1. Select Your Specialty Package * <span className="text-lowercase fw-normal">(click one or more to bundle together)</span>
            </h6>
            <div className="row g-2 mb-3">
              {SPECIALTIES.map((spec) => {
                const isSelected = form.specialties.includes(spec.key);
                return (
                  <div className="col-6 col-md-4" key={spec.key}>
                    <button
                      type="button"
                      onClick={() => toggleSpecialty(spec.key)}
                      aria-pressed={isSelected}
                      className={`card h-100 w-100 text-start p-3 border position-relative ${
                        isSelected
                          ? 'border-primary border-2 bg-primary bg-opacity-10'
                          : 'border-secondary-subtle'
                      }`}
                    >
                      {isSelected && (
                        <i
                          className="bi bi-check-circle-fill text-primary position-absolute top-0 end-0 m-2"
                          aria-hidden="true"
                        />
                      )}
                      <i
                        className={`bi ${spec.icon} fs-4 ${isSelected ? 'text-primary' : 'text-secondary'}`}
                        aria-hidden="true"
                      />
                      <div className="fw-semibold mt-2 small">{spec.shortLabel}</div>
                      {spec.key === 'all' && (
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>All modules (Admin)</div>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {form.specialties.length > 0 && (
              <div className="alert alert-primary bg-primary bg-opacity-10 border-primary-subtle d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4 py-2">
                <div>
                  <div className="small text-muted">Selected Package</div>
                  <div className="fw-bold">
                    {packageLabel}
                    {form.specialties.length > 1 && pricePreview?.bundle_discount_percent > 0 && (
                      <span className="badge bg-success ms-2">{pricePreview.bundle_discount_percent}% bundle discount</span>
                    )}
                  </div>
                </div>
                {monthlyPlan && (
                  <div className="text-end small">
                    <div className="fw-bold text-primary fs-6">{fmtNaira(monthlyPlan.price)} <span className="fw-normal text-muted">/ 1 Mo</span></div>
                    {annualPlan && <div className="text-muted">or {fmtNaira(annualPlan.price)} / 12 Mo</div>}
                  </div>
                )}
              </div>
            )}

            <h6 className="fw-bold text-uppercase text-muted small mb-3">2. Facility Details</h6>
            <div className="row g-3 mb-4">
              <div className="col-md-6">
                <label className="form-label">Clinic / Hospital Name *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder={selectedMeta?.placeholder || 'e.g. City Care Pharmacy & Dental Clinic'}
                  value={form.clinic_name}
                  onChange={(e) => setForm({ ...form, clinic_name: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Clinic Phone</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="+234 800 000 0000"
                  value={form.clinic_phone}
                  onChange={(e) => setForm({ ...form, clinic_phone: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Clinic Email</label>
                <input
                  type="email"
                  className="form-control"
                  placeholder="info@yourclinic.com"
                  value={form.clinic_email}
                  onChange={(e) => setForm({ ...form, clinic_email: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Clinic Address</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="City, Street"
                  value={form.clinic_address}
                  onChange={(e) => setForm({ ...form, clinic_address: e.target.value })}
                />
              </div>
            </div>

            <h6 className="fw-bold text-uppercase text-muted small mb-3">3. Administrator Account</h6>
            <div className="row g-3 mb-4">
              <div className="col-md-6">
                <label className="form-label">Admin Full Name *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Dr. Jane Doe"
                  value={form.admin_name}
                  onChange={(e) => setForm({ ...form, admin_name: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Admin Email *</label>
                <input
                  type="email"
                  className="form-control"
                  placeholder="admin@yourclinic.com"
                  value={form.admin_email}
                  onChange={(e) => setForm({ ...form, admin_email: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Password * (min 8 chars)</label>
                <input
                  type="password"
                  className="form-control"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  minLength={8}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Confirm Password *</label>
                <input
                  type="password"
                  className="form-control"
                  value={form.password_confirmation}
                  onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
                  minLength={8}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-100 py-2 fw-semibold" disabled={submitting}>
              {submitting ? (
                <><span className="spinner-border spinner-border-sm me-2" />Creating Workspace...</>
              ) : (
                packageLabel ? `Create ${packageLabel} Workspace` : 'Create Clinic Workspace'
              )}
            </button>
          </form>

          <p className="text-center text-muted mt-4 mb-0 small">
            Already have a clinic account? <Link to="/login" className="fw-semibold text-decoration-none">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
