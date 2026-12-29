import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const statsRes = await api.get('/dashboard/overview');
        setStats(statsRes.data || {});
        setRecentActivity(Array.isArray(statsRes.data?.recent_activity) ? statsRes.data.recent_activity : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load dashboard data.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="text-center py-5"><div className="spinner-border text-primary" /></div>;
  if (error) return <div className="alert alert-danger">{error}</div>;

  const cards = [
    { label: 'Patients Today', value: stats?.patients_today || 0, icon: 'bi-people', color: 'primary' },
    { label: 'Visits Today', value: stats?.visits_today || 0, icon: 'bi-clipboard-check', color: 'success' },
    { label: 'Pending Lab Tests', value: stats?.pending_lab_requests ?? stats?.pending_lab ?? 0, icon: 'bi-flask', color: 'warning' },
    { label: 'Pending Pharmacy', value: stats?.pending_prescriptions ?? stats?.pending_pharmacy ?? 0, icon: 'bi-capsule', color: 'info' },
    { label: 'Today Appointments', value: stats?.appointments_today || 0, icon: 'bi-calendar-event', color: 'danger' },
    { label: 'Revenue Today', value: stats?.revenue_today || 0, icon: 'bi-cash-stack', color: 'success', prefix: '₦' },
  ];

  return (
    <div className="container-fluid">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="fw-bold mb-0">Dashboard</h4>
          <p className="text-muted small mb-0">Overview of hospital operations</p>
        </div>
      </div>

      <div className="row g-3 mb-4">
        {cards.map((card, idx) => (
          <div className="col-xl-2 col-lg-4 col-md-6" key={idx}>
            <div className={`card border-0 shadow-sm bg-${card.color} bg-opacity-10 h-100`}>
              <div className="card-body text-center">
                <i className={`bi ${card.icon} text-${card.color}`} style={{ fontSize: '2rem' }} />
                <h5 className={`mt-2 mb-0 text-${card.color} fw-bold`}>
                  {card.prefix || ''}{typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
                </h5>
                <small className="text-muted">{card.label}</small>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-md-8">
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white border-bottom d-flex justify-content-between align-items-center">
              <h6 className="fw-bold mb-0"><i className="bi bi-activity me-2" />Recent Activity</h6>
            </div>
            <div className="card-body p-0">
              {recentActivity.length === 0 ? (
                <p className="text-muted text-center py-4 mb-0">No recent activity</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Time</th>
                        <th>Action</th>
                        <th>User</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentActivity.map((item, idx) => (
                        <tr key={idx}>
                          <td className="small">{item.created_at}</td>
                          <td><span className="badge bg-primary bg-opacity-10 text-primary">{item.action}</span></td>
                          <td className="small">{item.user}</td>
                          <td className="small text-muted">{item.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white border-bottom">
              <h6 className="fw-bold mb-0"><i className="bi bi-bell me-2" />Quick Actions</h6>
            </div>
            <div className="card-body">
              <div className="d-grid gap-2">
                <button className="btn btn-outline-primary btn-sm text-start" onClick={() => navigate('/patients/create')}><i className="bi bi-plus-circle me-2" />New Patient</button>
                <button className="btn btn-outline-success btn-sm text-start" onClick={() => navigate('/appointments')}><i className="bi bi-calendar-plus me-2" />New Appointment</button>
                <button className="btn btn-outline-info btn-sm text-start" onClick={() => navigate('/laboratory/requests/create')}><i className="bi bi-flask me-2" />New Lab Request</button>
                <button className="btn btn-outline-warning btn-sm text-start" onClick={() => navigate('/pharmacy')}><i className="bi bi-capsule me-2" />Dispense Drugs</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
