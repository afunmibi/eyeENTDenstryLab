import React, { useEffect, useState } from 'react';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';
import Pagination, { extractPagination } from '../components/Pagination';

const fmtNaira = (v) => `₦${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const todayStr = () => new Date().toISOString().slice(0, 10);

export default function PharmacyPurchases() {
  const [tab, setTab] = useState('purchases');
  const [purchases, setPurchases] = useState([]);
  const [poMeta, setPoMeta] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [drugs, setDrugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Purchase modal
  const [showPO, setShowPO] = useState(false);
  const [poForm, setPoForm] = useState({
    supplier_id: '',
    invoice_number: '',
    purchase_date: todayStr(),
    discount: 0,
    notes: '',
    items: [{ drug_id: '', quantity: 10, unit_cost: 0, batch_number: '', expiry_date: '' }],
  });

  // Supplier form
  const [supForm, setSupForm] = useState({ name: '', contact_person: '', phone: '', email: '', address: '' });
  // Category form
  const [catForm, setCatForm] = useState({ name: '', description: '' });

  const loadAll = async (poPage = 1) => {
    setLoading(true);
    try {
      const [pRes, sRes, cRes, dRes] = await Promise.all([
        api.get('/pharmacy/purchases', { params: { page: poPage } }),
        api.get('/pharmacy/suppliers'),
        api.get('/pharmacy/categories'),
        api.get('/pharmacy/drugs', { params: { per_page: 200 } }),
      ]);
      const poParsed = extractPagination(pRes.data);
      setPurchases(poParsed.items);
      setPoMeta(poParsed.meta);
      setSuppliers(Array.isArray(sRes.data) ? sRes.data : sRes.data?.data || []);
      setCategories(Array.isArray(cRes.data) ? cRes.data : cRes.data?.data || []);
      setDrugs(Array.isArray(dRes.data) ? dRes.data : dRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load procurement data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const flash = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 4000);
  };

  const submitPO = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/pharmacy/purchases', {
        ...poForm,
        supplier_id: poForm.supplier_id ? Number(poForm.supplier_id) : null,
        discount: Number(poForm.discount || 0),
        items: poForm.items.map((i) => ({
          drug_id: Number(i.drug_id),
          quantity: Number(i.quantity),
          unit_cost: Number(i.unit_cost),
          batch_number: i.batch_number || null,
          expiry_date: i.expiry_date || null,
        })),
      });
      setShowPO(false);
      setPoForm({
        supplier_id: '', invoice_number: '', purchase_date: todayStr(), discount: 0, notes: '',
        items: [{ drug_id: '', quantity: 10, unit_cost: 0, batch_number: '', expiry_date: '' }],
      });
      flash('Purchase order received and drug stock updated.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save purchase order.');
    }
  };

  const submitSupplier = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/pharmacy/suppliers', supForm);
      setSupForm({ name: '', contact_person: '', phone: '', email: '', address: '' });
      flash('Supplier added.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add supplier.');
    }
  };

  const deleteSupplier = async (id) => {
    if (!confirm('Delete this supplier?')) return;
    await api.delete(`/pharmacy/suppliers/${id}`);
    loadAll();
  };

  const submitCategory = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/pharmacy/categories', catForm);
      setCatForm({ name: '', description: '' });
      flash('Drug category added.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add category.');
    }
  };

  const deleteCategory = async (id) => {
    if (!confirm('Delete this category?')) return;
    await api.delete(`/pharmacy/categories/${id}`);
    loadAll();
  };

  const updateItem = (idx, field, val) => {
    setPoForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => {
        if (i !== idx) return it;
        const next = { ...it, [field]: val };
        if (field === 'drug_id') {
          const found = drugs.find((d) => String(d.id) === String(val));
          if (found) next.unit_cost = Number(found.cost_price || 0);
        }
        return next;
      }),
    }));
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-truck me-2 text-primary" />Purchases, Suppliers &amp; Categories</h4>
          <p className="text-muted small mb-0">Receive supplier stock directly into inventory, manage suppliers and drug categories</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {tab === 'purchases' && (
            <>
              <ExportButtons
                filename="pharmacy-purchases"
                title="Pharmacy Purchase Orders"
                columns={[
                  { header: 'Invoice #', key: 'invoice_number' },
                  { header: 'Supplier', accessor: (p) => p.supplier?.name || 'Direct' },
                  { header: 'Date', accessor: (p) => p.purchase_date ? new Date(p.purchase_date).toLocaleDateString() : '—' },
                  { header: 'Items', accessor: (p) => p.items?.length || 0 },
                  { header: 'Total (₦)', accessor: (p) => fmtNaira(p.total) },
                  { header: 'Status', key: 'status' },
                ]}
                rows={purchases}
              />
              <button className="btn btn-primary btn-sm" onClick={() => setShowPO(true)}>
                <i className="bi bi-plus-lg me-1" />Receive Purchase Order
              </button>
            </>
          )}
          {tab === 'suppliers' && (
            <ExportButtons
              filename="pharmacy-suppliers"
              title="Pharmacy Suppliers Directory"
              columns={[
                { header: 'Supplier', key: 'name' },
                { header: 'Contact Person', key: 'contact_person' },
                { header: 'Phone', key: 'phone' },
                { header: 'Email', key: 'email' },
                { header: 'Address', key: 'address' },
                { header: 'Orders', key: 'purchases_count' },
              ]}
              rows={suppliers}
            />
          )}
          {tab === 'categories' && (
            <ExportButtons
              filename="drug-categories"
              title="Drug Categories"
              columns={[
                { header: 'Category', key: 'name' },
                { header: 'Description', key: 'description' },
                { header: 'Drugs Count', key: 'drugs_count' },
              ]}
              rows={categories}
            />
          )}
        </div>
      </div>

      {success && <div className="alert alert-success py-2 small">{success}</div>}
      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'purchases' ? 'active' : ''}`} onClick={() => setTab('purchases')}>
            Purchase Orders ({purchases.length})
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'suppliers' ? 'active' : ''}`} onClick={() => setTab('suppliers')}>
            Suppliers ({suppliers.length})
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'categories' ? 'active' : ''}`} onClick={() => setTab('categories')}>
            Drug Categories ({categories.length})
          </button>
        </li>
      </ul>

      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
      ) : tab === 'purchases' ? (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr><th>Invoice #</th><th>Supplier</th><th>Date</th><th>Items</th><th>Total</th><th>Recorded By</th><th>Status</th></tr>
              </thead>
              <tbody>
                {purchases.length === 0 && (
                  <tr><td colSpan={7} className="text-center text-muted py-4">No purchase orders recorded yet.</td></tr>
                )}
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="fw-semibold small">{p.invoice_number}</td>
                    <td>{p.supplier?.name || 'Direct / Unspecified'}</td>
                    <td className="small">{p.purchase_date ? new Date(p.purchase_date).toLocaleDateString() : '—'}</td>
                    <td className="small">{p.items?.length || 0} line(s)</td>
                    <td className="fw-semibold">{fmtNaira(p.total)}</td>
                    <td className="small">{p.user?.name || '—'}</td>
                    <td><span className="badge bg-success text-uppercase">{p.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={poMeta} onPageChange={(p) => loadAll(p)} />
        </div>
      ) : tab === 'suppliers' ? (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <form className="card border-0 shadow-sm" onSubmit={submitSupplier}>
              <div className="card-header bg-white fw-bold small">Add Supplier</div>
              <div className="card-body d-flex flex-column gap-2">
                <input className="form-control form-control-sm" required placeholder="Supplier Name *" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} />
                <input className="form-control form-control-sm" placeholder="Contact Person" value={supForm.contact_person} onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })} />
                <input className="form-control form-control-sm" placeholder="Phone" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} />
                <input className="form-control form-control-sm" type="email" placeholder="Email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} />
                <textarea className="form-control form-control-sm" rows={2} placeholder="Address" value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} />
                <button type="submit" className="btn btn-primary btn-sm">Save Supplier</button>
              </div>
            </form>
          </div>
          <div className="col-12 col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr><th>Supplier</th><th>Contact</th><th>Orders</th><th className="text-end">Action</th></tr>
                  </thead>
                  <tbody>
                    {suppliers.length === 0 && <tr><td colSpan={4} className="text-center text-muted py-4">No suppliers yet.</td></tr>}
                    {suppliers.map((s) => (
                      <tr key={s.id}>
                        <td><div className="fw-semibold">{s.name}</div><div className="small text-muted">{s.address}</div></td>
                        <td className="small">{s.contact_person}<div className="text-muted">{s.phone} {s.email}</div></td>
                        <td><span className="badge bg-info-subtle text-info">{s.purchases_count || 0}</span></td>
                        <td className="text-end">
                          <button className="btn btn-sm btn-outline-danger" onClick={() => deleteSupplier(s.id)}><i className="bi bi-trash" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <form className="card border-0 shadow-sm" onSubmit={submitCategory}>
              <div className="card-header bg-white fw-bold small">Add Drug Category</div>
              <div className="card-body d-flex flex-column gap-2">
                <input className="form-control form-control-sm" required placeholder="Category Name *" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
                <textarea className="form-control form-control-sm" rows={2} placeholder="Description" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} />
                <button type="submit" className="btn btn-primary btn-sm">Save Category</button>
              </div>
            </form>
          </div>
          <div className="col-12 col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr><th>Category</th><th>Description</th><th>Drugs</th><th className="text-end">Action</th></tr>
                  </thead>
                  <tbody>
                    {categories.length === 0 && <tr><td colSpan={4} className="text-center text-muted py-4">No categories yet.</td></tr>}
                    {categories.map((c) => (
                      <tr key={c.id}>
                        <td className="fw-semibold">{c.name}</td>
                        <td className="small text-muted">{c.description || '—'}</td>
                        <td><span className="badge bg-primary-subtle text-primary">{c.drugs_count || 0}</span></td>
                        <td className="text-end">
                          <button className="btn btn-sm btn-outline-danger" onClick={() => deleteCategory(c.id)}><i className="bi bi-trash" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Receive Purchase Order Modal */}
      {showPO && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15,23,42,.55)' }} onClick={(e) => { if (e.target === e.currentTarget) setShowPO(false); }}>
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <form className="modal-content border-0 shadow" onSubmit={submitPO}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Receive Supplier Purchase Order</h5>
                <button type="button" className="btn-close" onClick={() => setShowPO(false)} />
              </div>
              <div className="modal-body">
                <div className="row g-2 mb-3">
                  <div className="col-12 col-md-4">
                    <label className="form-label small fw-semibold">Supplier</label>
                    <select className="form-select form-select-sm" value={poForm.supplier_id} onChange={(e) => setPoForm({ ...poForm, supplier_id: e.target.value })}>
                      <option value="">Direct / Unspecified</option>
                      {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div className="col-6 col-md-4">
                    <label className="form-label small fw-semibold">Invoice # (optional)</label>
                    <input className="form-control form-control-sm" placeholder="Auto-generated" value={poForm.invoice_number} onChange={(e) => setPoForm({ ...poForm, invoice_number: e.target.value })} />
                  </div>
                  <div className="col-6 col-md-4">
                    <label className="form-label small fw-semibold">Purchase Date</label>
                    <input type="date" required className="form-control form-control-sm" value={poForm.purchase_date} onChange={(e) => setPoForm({ ...poForm, purchase_date: e.target.value })} />
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="small fw-semibold">Drugs Received</span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setPoForm((p) => ({ ...p, items: [...p.items, { drug_id: '', quantity: 10, unit_cost: 0, batch_number: '', expiry_date: '' }] }))}
                  >
                    + Add Line
                  </button>
                </div>

                {poForm.items.map((it, idx) => (
                  <div className="row g-2 align-items-end mb-2 border rounded p-2" key={idx}>
                    <div className="col-12 col-md-4">
                      <label className="form-label small mb-0">Drug *</label>
                      <select required className="form-select form-select-sm" value={it.drug_id} onChange={(e) => updateItem(idx, 'drug_id', e.target.value)}>
                        <option value="">Select drug...</option>
                        {drugs.map((d) => <option key={d.id} value={d.id}>{d.name} (Stock: {d.current_stock})</option>)}
                      </select>
                    </div>
                    <div className="col-4 col-md-2">
                      <label className="form-label small mb-0">Qty *</label>
                      <input type="number" min="1" required className="form-control form-control-sm" value={it.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} />
                    </div>
                    <div className="col-4 col-md-2">
                      <label className="form-label small mb-0">Unit Cost (₦)</label>
                      <input type="number" min="0" step="0.01" required className="form-control form-control-sm" value={it.unit_cost} onChange={(e) => updateItem(idx, 'unit_cost', e.target.value)} />
                    </div>
                    <div className="col-4 col-md-2">
                      <label className="form-label small mb-0">Batch #</label>
                      <input className="form-control form-control-sm" value={it.batch_number} onChange={(e) => updateItem(idx, 'batch_number', e.target.value)} />
                    </div>
                    <div className="col-10 col-md-2">
                      <label className="form-label small mb-0">Expiry</label>
                      <input type="date" className="form-control form-control-sm" value={it.expiry_date} onChange={(e) => updateItem(idx, 'expiry_date', e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowPO(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Receive Stock &amp; Save PO</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
