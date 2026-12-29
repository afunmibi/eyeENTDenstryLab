import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';

export default function Reports() {
    const [revenueData, setRevenueData] = useState(null);
    const [departmentData, setDepartmentData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    useEffect(() => {
        fetchData();
    }, [dateFrom, dateTo]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const params = {};
            if (dateFrom) params.from = dateFrom;
            if (dateTo) params.to = dateTo;
            const res = await api.get('/reports/revenue', { params });
            setRevenueData(res.data.data || res.data);
            setDepartmentData(res.data.departments || res.data.department_breakdown || []);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading reports');
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div className="text-center p-5"><div className="spinner-border"></div></div>;
    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    const summaryCards = [
        { label: 'Total Revenue', value: revenueData?.total_revenue || 0, icon: 'bi-cash-stack', color: 'primary', prefix: '₦' },
        { label: 'Paid Amount', value: revenueData?.paid_amount || 0, icon: 'bi-check-circle', color: 'success', prefix: '₦' },
        { label: 'Pending Amount', value: revenueData?.pending_amount || 0, icon: 'bi-clock', color: 'warning', prefix: '₦' },
        { label: 'Total Invoices', value: revenueData?.total_invoices || 0, icon: 'bi-file-text', color: 'info' },
    ];

    const chartData = departmentData.length > 0 ? departmentData.map(d => ({
        name: d.department || d.name || 'Unknown',
        revenue: parseFloat(d.revenue || d.total || 0),
    })) : [];

    return (
        <div className="container-fluid">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h4 className="fw-bold mb-0"><i className="bi bi-bar-chart-line me-2"></i>Reports</h4>
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <input type="date" className="form-control form-control-sm w-auto" value={dateFrom} onChange={e => setDateFrom(e.target.value)} aria-label="From date" />
                    <input type="date" className="form-control form-control-sm w-auto" value={dateTo} onChange={e => setDateTo(e.target.value)} aria-label="To date" />
                    <button className="btn btn-sm btn-outline-primary" onClick={fetchData} aria-label="Filter reports">
                        <i className="bi bi-search"></i>
                    </button>
                    <ExportButtons
                        filename="revenue-report"
                        title="Revenue by Department Report"
                        subtitle={dateFrom || dateTo ? `Period: ${dateFrom || 'Start'} to ${dateTo || 'Today'}` : 'All Time'}
                        columns={[
                            { header: 'Department', accessor: (d) => d.department || d.name || 'Unknown' },
                            { header: 'Revenue (₦)', accessor: (d) => `₦${parseFloat(d.revenue || d.total || 0).toLocaleString()}` },
                        ]}
                        rows={departmentData}
                        summary={[
                            { label: 'Total Revenue', value: `₦${Number(revenueData?.total_revenue || 0).toLocaleString()}` },
                            { label: 'Paid', value: `₦${Number(revenueData?.paid_amount || 0).toLocaleString()}` },
                            { label: 'Pending', value: `₦${Number(revenueData?.pending_amount || 0).toLocaleString()}` },
                            { label: 'Invoices', value: String(revenueData?.total_invoices || 0) },
                        ]}
                    />
                </div>
            </div>

            <div className="row g-3 mb-4">
                {summaryCards.map((card, idx) => (
                    <div className="col-6 col-xl-3" key={idx}>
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
                <div className="col-12 col-lg-8">
                    <div className="card border-0 shadow-sm">
                        <div className="card-header bg-white border-bottom">
                            <h6 className="fw-bold mb-0"><i className="bi bi-bar-chart me-2"></i>Revenue by Department</h6>
                        </div>
                        <div className="card-body">
                            {chartData.length > 0 ? (
                                <ResponsiveContainer width="100%" height={300}>
                                    <BarChart data={chartData}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="name" />
                                        <YAxis />
                                        <Tooltip formatter={(value) => `₦${value.toLocaleString()}`} />
                                        <Bar dataKey="revenue" fill="#0d6efd" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <p className="text-muted text-center py-4 mb-0">No department revenue data available</p>
                            )}
                        </div>
                    </div>
                </div>
                <div className="col-12 col-lg-4">
                    <div className="card border-0 shadow-sm">
                        <div className="card-header bg-white border-bottom">
                            <h6 className="fw-bold mb-0"><i className="bi bi-table me-2"></i>Department Breakdown</h6>
                        </div>
                        <div className="card-body p-0">
                            <div className="table-responsive">
                            <table className="table table-hover mb-0">
                                <thead className="table-light">
                                    <tr><th>Department</th><th className="text-end">Revenue</th></tr>
                                </thead>
                                <tbody>
                                    {departmentData.map((d, i) => (
                                        <tr key={i}>
                                            <td>{d.department || d.name}</td>
                                            <td className="text-end">₦{parseFloat(d.revenue || d.total || 0).toLocaleString()}</td>
                                        </tr>
                                    ))}
                                    {departmentData.length === 0 && (
                                        <tr><td colSpan="2" className="text-center text-muted py-3">No data</td></tr>
                                    )}
                                </tbody>
                            </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
