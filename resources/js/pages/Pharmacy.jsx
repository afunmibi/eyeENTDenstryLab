import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Pharmacy() {
    const [drugs, setDrugs] = useState([]);
    const [meta, setMeta] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [showLowStock, setShowLowStock] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [showStockModal, setShowStockModal] = useState(false);
    const [selectedDrug, setSelectedDrug] = useState(null);
    const [form, setForm] = useState({ name: '', generic_name: '', code: '', unit: 'Pack', current_stock: '', minimum_stock: '10', cost_price: '', selling_price: '' });
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [stockForm, setStockForm] = useState({ type: 'in', quantity: '', reference: '', reason: '' });

    const fetchDrugs = async (page = 1) => {
        try {
            setLoading(true);
            const params = { page };
            if (showLowStock) params.low_stock = true;
            if (search) params.search = search;
            const res = await api.get('/pharmacy/drugs', { params });
            const parsed = extractPagination(res.data);
            setDrugs(parsed.items);
            setMeta(parsed.meta);
        } catch (err) {
            setError(err.response?.data?.message || 'Error loading drugs');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDrugs(1);
    }, [showLowStock, search]);

    const openEdit = (drug) => {
        setEditing(drug.id);
        setForm({
            name: drug.name,
            generic_name: drug.generic_name || '',
            code: drug.code || '',
            unit: drug.unit || 'Pack',
            current_stock: drug.current_stock,
            minimum_stock: drug.minimum_stock ?? 10,
            cost_price: drug.cost_price ?? 0,
            selling_price: drug.selling_price ?? 0,
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            if (editing) {
                await api.put(`/pharmacy/drugs/${editing}`, form);
            } else {
                await api.post('/pharmacy/drugs', form);
            }
            setShowModal(false);
            setForm({ name: '', generic_name: '', code: '', unit: 'Pack', current_stock: '', minimum_stock: '10', cost_price: '', selling_price: '' });
            setEditing(null);
            fetchDrugs();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to save drug');
        } finally { setSubmitting(false); }
    };

    const openStockModal = (drug) => {
        setSelectedDrug(drug);
        setStockForm({ type: 'in', quantity: '', reference: '', reason: '' });
        setShowStockModal(true);
    };

    const handleStockSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post(`/pharmacy/drugs/${selectedDrug.id}/stock`, stockForm);
            setShowStockModal(false);
            setSelectedDrug(null);
            fetchDrugs();
        } catch (err) {
            alert(err.response?.data?.message || 'Stock movement failed');
        }
    };

    const isLowStock = (drug) => parseInt(drug.current_stock, 10) <= parseInt(drug.minimum_stock ?? 0, 10);

    if (error) return <div className="alert alert-danger m-4">{error}</div>;

    return (
        <div className="container-fluid">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                    <h4 className="fw-bold mb-0"><i className="bi bi-capsule me-2"></i>Pharmacy Drugs</h4>
                    <p className="text-muted small mb-0">Manage drug catalog, pricing in Naira (₦), and stock levels</p>
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <input
                        type="search"
                        className="form-control form-control-sm"
                        style={{ width: 200 }}
                        placeholder="Search drug or code..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    <div className="form-check form-check-inline mb-0">
                        <input className="form-check-input" type="checkbox" id="lowStockFilter" checked={showLowStock} onChange={e => setShowLowStock(e.target.checked)} />
                        <label className="form-check-label small" htmlFor="lowStockFilter">Low Stock</label>
                    </div>
                    <ExportButtons
                        filename="pharmacy-drugs"
                        title="Pharmacy Drug Catalog"
                        columns={[
                            { header: 'Code', key: 'code' },
                            { header: 'Name', key: 'name' },
                            { header: 'Generic Name', key: 'generic_name' },
                            { header: 'Unit', key: 'unit' },
                            { header: 'Stock', key: 'current_stock' },
                            { header: 'Cost (₦)', accessor: (d) => fmtNaira(d.cost_price) },
                            { header: 'Selling (₦)', accessor: (d) => fmtNaira(d.selling_price) },
                        ]}
                        rows={drugs}
                    />
                    <Link to="/stock-management" className="btn btn-outline-primary btn-sm">
                        <i className="bi bi-boxes me-1"></i>Stock Management
                    </Link>
                    <button className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setForm({ name: '', generic_name: '', code: '', unit: 'Pack', current_stock: '0', minimum_stock: '10', cost_price: '0', selling_price: '' }); setShowModal(true); }}>
                        <i className="bi bi-plus-lg me-1"></i>Add Drug
                    </button>
                </div>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-0">
                    {loading ? (
                        <div className="text-center p-5"><div className="spinner-border text-primary" /></div>
                    ) : (
                        <div className="table-responsive">
                            <table className="table table-hover align-middle mb-0">
                                <thead className="table-light">
                                    <tr>
                                        <th>Code</th>
                                        <th>Name</th>
                                        <th>Generic Name</th>
                                        <th>Stock</th>
                                        <th>Min Stock</th>
                                        <th>Cost Price</th>
                                        <th>Selling Price</th>
                                        <th className="text-end">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {drugs.map((d) => (
                                        <tr key={d.id} className={d.current_stock <= 0 ? 'table-danger' : isLowStock(d) ? 'table-warning' : ''}>
                                            <td className="small text-muted">{d.code || '-'}</td>
                                            <td className="fw-medium">
                                                {d.name}
                                                {d.current_stock <= 0 ? (
                                                    <span className="badge bg-danger ms-1">Out</span>
                                                ) : isLowStock(d) ? (
                                                    <span className="badge bg-warning text-dark ms-1">Low</span>
                                                ) : null}
                                            </td>
                                            <td>{d.generic_name || '-'}</td>
                                            <td className={isLowStock(d) ? 'text-danger fw-bold' : 'fw-semibold'}>{d.current_stock} {d.unit || ''}</td>
                                            <td>{d.minimum_stock ?? 0}</td>
                                            <td>{fmtNaira(d.cost_price)}</td>
                                            <td className="fw-semibold">{fmtNaira(d.selling_price)}</td>
                                            <td className="text-end text-nowrap">
                                                <button className="btn btn-sm btn-outline-success me-1" onClick={() => openStockModal(d)}>
                                                    <i className="bi bi-box-seam me-1"></i>Stock
                                                </button>
                                                <button className="btn btn-sm btn-outline-warning" onClick={() => openEdit(d)} title="Edit">
                                                    <i className="bi bi-pencil"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {drugs.length === 0 && <tr><td colSpan="8" className="text-center text-muted py-4">No drugs found</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
                <Pagination meta={meta} onPageChange={(p) => fetchDrugs(p)} />
            </div>

            {showModal && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered modal-lg">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">{editing ? 'Edit Drug' : 'Add Drug'}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-body">
                                    <div className="row g-3">
                                        <div className="col-md-6">
                                            <label className="form-label">Name <span className="text-danger">*</span></label>
                                            <input type="text" className="form-control" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label">Generic Name</label>
                                            <input type="text" className="form-control" value={form.generic_name} onChange={e => setForm({ ...form, generic_name: e.target.value })} />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">SKU / Code</label>
                                            <input type="text" className="form-control" placeholder="Auto-generated if blank" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Unit</label>
                                            <input type="text" className="form-control" placeholder="Pack, Bottle, Tab" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Min Stock (Reorder) <span className="text-danger">*</span></label>
                                            <input type="number" min="0" className="form-control" value={form.minimum_stock} onChange={e => setForm({ ...form, minimum_stock: e.target.value })} required />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Current Stock <span className="text-danger">*</span></label>
                                            <input type="number" min="0" className="form-control" value={form.current_stock} onChange={e => setForm({ ...form, current_stock: e.target.value })} required />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Cost Price (₦) <span className="text-danger">*</span></label>
                                            <input type="number" step="0.01" min="0" className="form-control" value={form.cost_price} onChange={e => setForm({ ...form, cost_price: e.target.value })} required />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label">Selling Price (₦) <span className="text-danger">*</span></label>
                                            <input type="number" step="0.01" min="0" className="form-control" value={form.selling_price} onChange={e => setForm({ ...form, selling_price: e.target.value })} required />
                                        </div>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                                        {submitting ? 'Saving...' : editing ? 'Update' : 'Save'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {showStockModal && selectedDrug && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Stock Movement &mdash; {selectedDrug.name}</h5>
                                <button type="button" className="btn-close" onClick={() => setShowStockModal(false)} />
                            </div>
                            <form onSubmit={handleStockSubmit}>
                                <div className="modal-body">
                                    <p className="text-muted small">Current Stock: <strong>{selectedDrug.current_stock} {selectedDrug.unit || ''}</strong></p>
                                    <div className="mb-3">
                                        <label className="form-label">Movement Type</label>
                                        <select className="form-select" value={stockForm.type} onChange={e => setStockForm({ ...stockForm, type: e.target.value })}>
                                            <option value="in">Stock In (Restock / Purchase)</option>
                                            <option value="out">Stock Out (Issue / Expired / Damaged)</option>
                                            <option value="adjustment">Stock Count Adjustment (Set Exact Balance)</option>
                                        </select>
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">{stockForm.type === 'adjustment' ? 'New Exact Stock Balance' : 'Quantity'} <span className="text-danger">*</span></label>
                                        <input type="number" min={stockForm.type === 'adjustment' ? 0 : 1} className="form-control" value={stockForm.quantity} onChange={e => setStockForm({ ...stockForm, quantity: e.target.value })} required />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Reference (PO / Batch / Invoice #)</label>
                                        <input type="text" className="form-control" value={stockForm.reference} onChange={e => setStockForm({ ...stockForm, reference: e.target.value })} />
                                    </div>
                                    <div className="mb-0">
                                        <label className="form-label">Reason / Notes</label>
                                        <input type="text" className="form-control" value={stockForm.reason} onChange={e => setStockForm({ ...stockForm, reason: e.target.value })} />
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowStockModal(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-success">Record Movement</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
