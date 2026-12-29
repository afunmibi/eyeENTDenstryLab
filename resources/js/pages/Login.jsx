import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getHomePath } from '../config/specialties';

const HIGHLIGHTS = [
  { icon: 'bi-heart-pulse', title: 'Multi-Specialty Clinical Suite', desc: 'Eye, ENT, Dental 32-Tooth Chart, Lab, Radiology & Pharmacy POS' },
  { icon: 'bi-shield-plus', title: 'NHIA, HMO & Naira (₦) Billing', desc: 'Invoices, PA codes, co-pay splits, PDF & CSV financial reports' },
  { icon: 'bi-people', title: 'Role-Scoped Staff Workspaces', desc: 'Dedicated views for Admins, Doctors, Nurses, Finance & Front Desk' },
  { icon: 'bi-lock', title: 'Isolated Multi-Tenant Security', desc: 'Every clinic runs in its own private, encrypted workspace' },
];

export default function Login() {
  const { user, login, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const homeHref = `${(window.__APP_BASE__ || '').replace(/\/$/, '')}/`;

  if (!authLoading && user) {
    return <Navigate to={getHomePath(user)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(form.email, form.password);
      navigate(getHomePath(data?.user), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100 bg-light">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  return (
    <div className="hms-auth-shell">
      <div className="hms-auth-card shadow-lg">
        {/* Left Brand / Value Panel (Desktop) */}
        <div className="hms-auth-brand d-none d-lg-flex flex-column justify-content-between">
          <div>
            <a href={homeHref} className="d-inline-flex align-items-center gap-2 text-white text-decoration-none mb-4">
              <span className="hms-auth-logo">
                <i className="bi bi-hospital" />
              </span>
              <span className="fw-bold fs-5 tracking-tight">HMS</span>
            </a>

            <span className="badge rounded-pill bg-white bg-opacity-10 text-white fw-normal px-3 py-2 mb-3 d-inline-block">
              <i className="bi bi-stars me-1 text-warning" /> Cloud Healthcare SaaS
            </span>

            <h2 className="fw-bold text-white mb-3" style={{ fontSize: '1.85rem', lineHeight: 1.25 }}>
              Run your entire clinic from one secure workspace.
            </h2>
            <p className="text-white-50 mb-4" style={{ fontSize: '.95rem' }}>
              Designed for specialist clinics, pharmacies, diagnostic labs, and full multi-specialty hospitals.
            </p>

            <div className="d-flex flex-column gap-3 mt-2">
              {HIGHLIGHTS.map((h) => (
                <div className="d-flex align-items-start gap-3" key={h.title}>
                  <span className="hms-auth-feat-icon flex-shrink-0">
                    <i className={`bi ${h.icon}`} />
                  </span>
                  <div>
                    <div className="fw-semibold text-white small">{h.title}</div>
                    <div className="text-white-50" style={{ fontSize: '.8rem' }}>{h.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-top border-white border-opacity-10 d-flex justify-content-between align-items-center small text-white-50">
            <span><i className="bi bi-check-circle-fill text-info me-1" />14-day free trial</span>
            <span><i className="bi bi-shield-lock-fill text-info me-1" />256-bit TLS</span>
          </div>
        </div>

        {/* Right Sign-In Form Panel */}
        <div className="hms-auth-form-panel d-flex flex-column justify-content-center">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <a href={homeHref} className="d-inline-flex align-items-center gap-1 small text-muted text-decoration-none hms-auth-back">
              <i className="bi bi-arrow-left" /> Back to Home
            </a>
            <div className="d-lg-none d-inline-flex align-items-center gap-2 fw-bold text-primary">
              <i className="bi bi-hospital fs-5" />
              <span>HMS</span>
            </div>
          </div>

          <div className="mb-4">
            <h1 className="h3 fw-bold text-dark mb-1">Welcome back</h1>
            <p className="text-muted small mb-0">
              Sign in with your clinic staff or platform admin credentials.
            </p>
          </div>

          {error && (
            <div className="alert alert-danger d-flex align-items-center gap-2 py-2 px-3 small rounded-3" role="alert">
              <i className="bi bi-exclamation-circle-fill flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
            <div>
              <label htmlFor="loginEmail" className="form-label small fw-semibold text-secondary mb-1">
                Email Address
              </label>
              <div className="input-group hms-auth-input-group">
                <span className="input-group-text bg-white border-end-0 text-muted">
                  <i className="bi bi-envelope" />
                </span>
                <input
                  id="loginEmail"
                  type="email"
                  autoComplete="email"
                  className="form-control border-start-0 ps-1"
                  placeholder="name@clinic.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="loginPassword" className="form-label small fw-semibold text-secondary mb-1">
                Password
              </label>
              <div className="input-group hms-auth-input-group">
                <span className="input-group-text bg-white border-end-0 text-muted">
                  <i className="bi bi-lock" />
                </span>
                <input
                  id="loginPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="form-control border-start-0 border-end-0 ps-1"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary bg-white border-start-0 text-muted"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn hms-auth-submit text-white w-100 py-2 fw-semibold mt-1"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In to Workspace <i className="bi bi-arrow-right ms-1" />
                </>
              )}
            </button>
          </form>

          <div className="hms-auth-divider my-4">
            <span>New to HMS?</span>
          </div>

          <Link
            to="/register"
            className="btn btn-outline-primary w-100 py-2 fw-semibold d-flex align-items-center justify-content-center gap-2 rounded-3"
          >
            <i className="bi bi-building-add" />
            Register Your Clinic — Start Free Trial
          </Link>

          <p className="text-center text-muted mt-4 mb-0" style={{ fontSize: '.78rem' }}>
            <i className="bi bi-shield-check text-success me-1" />
            Protected with encrypted tokens &amp; role-based access control
          </p>
        </div>
      </div>
    </div>
  );
}
