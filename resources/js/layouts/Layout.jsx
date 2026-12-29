import React, { useEffect, useState } from 'react';
import { Outlet, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  getEffectiveSpecialties,
  getSpecialtyMeta,
  getHomePath,
  canAccessPath,
} from '../config/specialties';

// Sidebar organised by specialty / function. Each group is a dropdown.
const navGroups = [
  {
    id: 'front-desk', label: 'Front Desk', icon: 'bi-door-open',
    items: [
      { label: 'Patients', path: '/patients', icon: 'bi-people' },
      { label: 'Visits', path: '/visits', icon: 'bi-clipboard-check' },
      { label: 'Triage & Vitals', path: '/triage', icon: 'bi-thermometer-half' },
      { label: 'Appointments', path: '/appointments', icon: 'bi-calendar-event' },
      { label: 'Department Queues', path: '/queues', icon: 'bi-list-ol' },
    ],
  },
  {
    id: 'specialty', label: 'Specialty Clinics', icon: 'bi-heart-pulse',
    items: [
      { label: 'Eye Clinic', path: '/eye-clinic', icon: 'bi-eye' },
      { label: 'Optical Rx & Surgery', path: '/eye-clinic/optical-surgery', icon: 'bi-eyeglasses' },
      { label: 'ENT Clinic', path: '/ent-clinic', icon: 'bi-ear' },
      { label: 'Dental Clinic', path: '/dental-clinic', icon: 'bi-droplet-half' },
      { label: 'Dental Chart & Lab', path: '/dental-clinic/workspace', icon: 'bi-grid-3x3-gap' },
      { label: 'Cardiology', path: '/cardiology', icon: 'bi-heart-pulse' },
      { label: 'Psychiatry', path: '/psychiatry', icon: 'bi-emoji-smile' },
      { label: 'Physiotherapy', path: '/physiotherapy', icon: 'bi-activity' },
      { label: 'Radiotherapy', path: '/radiotherapy', icon: 'bi-bandaid' },
    ],
  },
  {
    id: 'clinical', label: 'Clinical Care', icon: 'bi-clipboard2-pulse',
    items: [
      { label: 'Consultations', path: '/consultations', icon: 'bi-chat-dots' },
      { label: 'Prescriptions', path: '/prescriptions', icon: 'bi-file-text' },
      { label: 'Admissions', path: '/admissions', icon: 'bi-hospital' },
    ],
  },
  {
    id: 'diagnostics', label: 'Diagnostics', icon: 'bi-eyedropper',
    items: [
      { label: 'Laboratory', path: '/laboratory', icon: 'bi-droplet' },
      { label: 'Radiology', path: '/radiology', icon: 'bi-radioactive' },
    ],
  },
  {
    id: 'pharmacy', label: 'Pharmacy & Stock', icon: 'bi-capsule',
    items: [
      { label: 'Pharmacy Drugs', path: '/pharmacy', icon: 'bi-capsule-pill' },
      { label: 'POS Sales', path: '/pharmacy/pos', icon: 'bi-cart-check' },
      { label: 'Purchases & Suppliers', path: '/pharmacy/purchases', icon: 'bi-truck' },
      { label: 'Stock Management', path: '/stock-management', icon: 'bi-boxes' },
    ],
  },
  {
    id: 'finance', label: 'Finance', icon: 'bi-cash-coin',
    items: [
      { label: 'Billing & Invoices', path: '/billing', icon: 'bi-receipt' },
      { label: 'NHIA & HMO', path: '/hmo-nhia', icon: 'bi-shield-plus' },
      { label: 'Service Prices', path: '/service-prices', icon: 'bi-tags' },
      { label: 'Reports', path: '/reports', icon: 'bi-graph-up' },
    ],
  },
  {
    id: 'admin', label: 'Administration', icon: 'bi-gear',
    items: [
      { label: 'Users', path: '/users', icon: 'bi-shield-lock' },
      { label: 'Messages & Schedules', path: '/messages', icon: 'bi-chat-left-text' },
      { label: 'Transactions & Audit', path: '/audit-logs', icon: 'bi-journal-check' },
      { label: 'Settings', path: '/settings', icon: 'bi-sliders' },
      { label: 'Subscription', path: '/subscription', icon: 'bi-credit-card' },
    ],
  },
];

const superAdminItems = [
  { label: 'Clinics', path: '/super-admin', icon: 'bi-buildings' },
  { label: 'Pricing & Banks', path: '/super-admin/pricing', icon: 'bi-tags' },
  { label: 'Payments', path: '/super-admin/payments', icon: 'bi-bank' },
  { label: 'Global Settings', path: '/super-admin/settings', icon: 'bi-sliders' },
];

const matchesPath = (pathname, path) =>
  pathname === path || pathname.startsWith(path + '/');

const getActiveNavPath = (pathname, allPaths) => {
  const matches = allPaths.filter((p) => matchesPath(pathname, p));
  if (matches.length === 0) return null;
  return matches.sort((a, b) => b.length - a.length)[0];
};

export default function Layout() {
  const { user, loading, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [open, setOpen] = useState(() => {
    try { return JSON.parse(localStorage.getItem('navOpen')) || {}; } catch { return {}; }
  });

  const specs = getEffectiveSpecialties(user);
  const homePath = getHomePath(user);

  const visibleGroups = user
    ? navGroups
        .map((g) => ({
          ...g,
          items: g.items.filter((i) => canAccessPath(user, i.path)),
        }))
        .filter((g) => g.items.length > 0)
    : [];

  const allVisiblePaths = user?.is_super_admin
    ? superAdminItems.map((i) => i.path)
    : [
        ...(specs.includes('all') ? ['/dashboard'] : []),
        ...visibleGroups.flatMap((g) => g.items.map((i) => i.path)),
      ];

  const activePath = getActiveNavPath(location.pathname, allVisiblePaths);

  // Auto-expand the group that contains the current page
  useEffect(() => {
    const g = visibleGroups.find((grp) => grp.items.some((i) => i.path === activePath));
    if (g && !open[g.id]) setOpen((o) => ({ ...o, [g.id]: true }));
    setMobileOpen(false);
  }, [location.pathname, activePath, specs.join(',')]);

  useEffect(() => {
    localStorage.setItem('navOpen', JSON.stringify(open));
  }, [open]);

  // Lock background scroll while mobile/tablet drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileOpen]);

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const toggleGroup = (id) => {
    if (collapsed) { setCollapsed(false); setOpen((o) => ({ ...o, [id]: true })); return; }
    setOpen((o) => ({ ...o, [id]: !o[id] }));
  };

  const sub = user.tenant;
  const daysLeft = sub?.trial_ends_at && !sub?.subscription_ends_at
    ? Math.max(0, Math.ceil((new Date(sub.trial_ends_at) - new Date()) / 86400000))
    : null;

  const link = (item, top = false) => {
    const isActive = item.path === activePath;
    return (
      <Link
        key={item.path}
        to={item.path}
        className={`hms-link ${top ? 'top' : ''} ${isActive ? 'active' : ''}`}
        title={collapsed ? item.label : undefined}
        aria-current={isActive ? 'page' : undefined}
      >
        <i className={`bi ${item.icon}`} aria-hidden="true" />
        <span className="hms-label">{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="d-flex" style={{ minHeight: '100vh' }}>
      {mobileOpen && (
        <div className="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-50" style={{ zIndex: 1039 }} onClick={() => setMobileOpen(false)} />
      )}

      <nav className={`hms-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="d-flex align-items-center justify-content-between p-3 border-bottom border-secondary border-opacity-25">
          <Link to={homePath} className="text-white text-decoration-none fw-bold fs-5">
            <i className="bi bi-hospital me-2" /><span className="hms-label">HMS</span>
          </Link>
          <button className="btn btn-sm btn-outline-light border-0 d-none d-lg-inline" onClick={() => setCollapsed(!collapsed)} aria-label="Collapse sidebar">
            <i className={`bi ${collapsed ? 'bi-chevron-double-right' : 'bi-chevron-double-left'}`} />
          </button>
          <button className="btn btn-sm btn-outline-light border-0 d-lg-none" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <div className="p-2">
          {user.is_super_admin ? (
            <>
              <div className="hms-group-btn" style={{ cursor: 'default' }}><i className="bi bi-shield-shaded" /><span className="hms-label">Platform</span></div>
              {superAdminItems.map((i) => link(i, true))}
            </>
          ) : (
            <>
              {specs.includes('all') && link({ label: 'Dashboard', path: '/dashboard', icon: 'bi-speedometer2' }, true)}
              {visibleGroups.map((g) => {
                const expanded = !!open[g.id];
                const hasActive = g.items.some((i) => i.path === activePath);
                return (
                  <div key={g.id} className="mt-2">
                    <button
                      type="button"
                      className="hms-group-btn"
                      aria-expanded={expanded}
                      aria-controls={`grp-${g.id}`}
                      onClick={() => toggleGroup(g.id)}
                      title={collapsed ? g.label : undefined}
                      style={hasActive && !expanded ? { color: '#fff' } : undefined}
                    >
                      <i className={`bi ${g.icon}`} style={{ fontSize: '1.05rem' }} aria-hidden="true" />
                      <span className="hms-label">{g.label}</span>
                      <i className="bi bi-chevron-right chev" aria-hidden="true" />
                    </button>
                    {expanded && !collapsed && <div id={`grp-${g.id}`}>{g.items.map((i) => link(i))}</div>}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </nav>

      <div className={`hms-main flex-grow-1 d-flex flex-column ${collapsed ? 'collapsed' : ''}`}>
        <header className="bg-body border-bottom shadow-sm px-2 px-sm-3 px-md-4 py-2 d-flex align-items-center justify-content-between gap-2 sticky-top" style={{ zIndex: 1025 }}>
          <div className="d-flex align-items-center gap-2 gap-md-3 min-w-0">
            <button className="btn btn-outline-secondary btn-sm d-lg-none flex-shrink-0" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <i className="bi bi-list" />
            </button>
            {user.is_super_admin ? (
              <span className="badge bg-warning text-dark text-truncate">Platform Super Admin</span>
            ) : sub ? (
              <div className="d-flex align-items-center gap-2 min-w-0 flex-wrap">
                <span className="fw-semibold text-truncate" style={{ maxWidth: 'min(260px, 46vw)' }}>
                  <i className="bi bi-building me-1 text-primary" />{sub.name}
                </span>
                <div className="d-none d-md-flex gap-1 flex-wrap">
                  {specs.map((s) => (
                    <span key={s} className="badge bg-primary-subtle text-primary border border-primary-subtle">
                      {getSpecialtyMeta(s)?.shortLabel || s}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            <button className="btn btn-outline-secondary btn-sm" onClick={toggleDarkMode} aria-label="Toggle dark mode">
              <i className={`bi ${darkMode ? 'bi-sun' : 'bi-moon'}`} />
            </button>
            <div className="dropdown">
              <button className="btn btn-outline-secondary btn-sm dropdown-toggle d-flex align-items-center gap-1" data-bs-toggle="dropdown" aria-expanded="false">
                <i className="bi bi-person-circle" />
                <span className="d-none d-md-inline">{user?.name || 'User'}</span>
              </button>
              <ul className="dropdown-menu dropdown-menu-end">
                {user.is_super_admin ? (
                  <li><Link to="/super-admin/settings" className="dropdown-item"><i className="bi bi-sliders me-2" />Global Settings</Link></li>
                ) : (
                  <>
                    <li><Link to="/subscription" className="dropdown-item"><i className="bi bi-credit-card me-2" />Subscription</Link></li>
                    <li><Link to="/settings" className="dropdown-item"><i className="bi bi-gear me-2" />Clinic Settings</Link></li>
                  </>
                )}
                <li><hr className="dropdown-divider" /></li>
                <li><button className="dropdown-item text-danger" onClick={handleLogout}><i className="bi bi-box-arrow-right me-2" />Logout</button></li>
              </ul>
            </div>
          </div>
        </header>

        {daysLeft !== null && daysLeft <= 7 && (
          <div className="alert alert-warning rounded-0 border-0 mb-0 py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span><i className="bi bi-hourglass-split me-2" />Your free trial ends in <strong>{daysLeft} day{daysLeft === 1 ? '' : 's'}</strong>.</span>
            <Link to="/subscription" className="btn btn-sm btn-dark">Choose a plan</Link>
          </div>
        )}

        <main className="hms-content flex-grow-1 bg-body-tertiary p-3 p-md-4">
          <Outlet />
        </main>

        <footer className="bg-body border-top px-4 py-2 text-center text-muted small">
          &copy; {new Date().getFullYear()} Hospital Management System
        </footer>
      </div>
    </div>
  );
}

