import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Plus,
  Printer,
  CheckCircle,
  AlertTriangle,
  Clipboard,
  Trash2,
  X,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface ChallanItem {
  id: string;
  productId: string;
  quantity: number;
  unitPriceSnapshot: number;
  productNameSnapshot: string;
  productSkuSnapshot: string;
  product?: {
    sku: string;
    name: string;
  };
}

interface Challan {
  id: string;
  challanNumber: string;
  customerId: string;
  warehouseId: string;
  createdByUserId: string;
  confirmedByUserId: string | null;
  status: 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
  confirmedAt: string | null;
  createdAt: string;
  customer: { name: string; code: string };
  warehouse: { name: string };
  createdByUser: { name: string };
  confirmedByUser?: { name: string } | null;
  items?: ChallanItem[];
}

interface Customer {
  id: string;
  name: string;
}

interface Warehouse {
  id: string;
  name: string;
}

interface Product {
  id: string;
  name: string;
  sku: string;
  unitPrice: number;
}

export const Challans: React.FC = () => {
  const { user } = useAuth();
  
  // Lists
  const [challans, setChallans] = useState<Challan[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  
  // Active Details View
  const [selectedChallan, setSelectedChallan] = useState<Challan | null>(null);

  // UI state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'CONFIRMED'>('ALL');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Loading States
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  
  // Errors
  const [formError, setFormError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Draft Creation Form States
  const [newCustomerId, setNewCustomerId] = useState('');
  const [newWarehouseId, setNewWarehouseId] = useState('');
  const [draftItems, setDraftItems] = useState<{ productId: string; quantity: number; price: number }[]>([]);
  const [selectedItemProductId, setSelectedItemProductId] = useState('');
  const [selectedItemQty, setSelectedItemQty] = useState('1');
  const [selectedItemPrice, setSelectedItemPrice] = useState('');

  const handleProductChange = (prodId: string) => {
    setSelectedItemProductId(prodId);
    const prod = products.find((p) => p.id === prodId);
    if (prod) {
      setSelectedItemPrice(prod.unitPrice.toString());
    } else {
      setSelectedItemPrice('');
    }
  };

  const isSalesOrAdmin = user?.role === 'Admin' || user?.role === 'Sales Representative';
  const isWarehouseOrAdmin = user?.role === 'Admin' || user?.role === 'Warehouse Manager';

  // 1. Fetch Challans & Select Info
  const fetchChallans = async () => {
    try {
      setLoading(true);
      const [chalRes, custRes, WHRes, prodRes] = await Promise.all([
        api.get('/erp/challans'),
        api.get('/crm/customers'),
        api.get('/erp/warehouses'),
        api.get('/erp/products'),
      ]);
      setChallans(chalRes.data.data);
      setCustomers(custRes.data.data);
      setWarehouses(WHRes.data.data);
      setProducts(prodRes.data.data);

      if (chalRes.data.data.length > 0 && !selectedChallan) {
        fetchChallanDetails(chalRes.data.data[0].id);
      }
    } catch (err: any) {
      setGeneralError(err.error?.message || 'Failed to connect and read Challans.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChallans();
  }, []);

  // 2. Fetch specific Challan detail
  const fetchChallanDetails = async (id: string) => {
    try {
      setLoadingDetails(true);
      const res = await api.get(`/erp/challans/${id}`);
      setSelectedChallan(res.data.data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoadingDetails(false);
    }
  };

  // 3. Add Item Row to local draft builder
  const addDraftItemRow = () => {
    if (!selectedItemProductId || !selectedItemQty || !selectedItemPrice) return;
    const qtyInt = parseInt(selectedItemQty);
    const priceNum = parseFloat(selectedItemPrice);
    if (isNaN(qtyInt) || qtyInt <= 0) {
      alert('Quantity must be a positive integer.');
      return;
    }
    if (isNaN(priceNum) || priceNum < 0) {
      alert('Price must be a valid positive number.');
      return;
    }

    const exists = draftItems.find((i) => i.productId === selectedItemProductId);
    if (exists) {
      setDraftItems((prev) =>
        prev.map((i) =>
          i.productId === selectedItemProductId ? { ...i, quantity: i.quantity + qtyInt, price: priceNum } : i
        )
      );
    } else {
      setDraftItems((prev) => [...prev, { productId: selectedItemProductId, quantity: qtyInt, price: priceNum }]);
    }

    setSelectedItemProductId('');
    setSelectedItemQty('1');
    setSelectedItemPrice('');
  };

  // 4. Remove Item from draft builder
  const removeDraftItemRow = (prodId: string) => {
    setDraftItems((prev) => prev.filter((i) => i.productId !== prodId));
  };

  // 5. Submit Draft Challan to API
  const handleCreateChallanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newCustomerId || !newWarehouseId || draftItems.length === 0) {
      setFormError('Customer, Warehouse, and at least one item are required.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post('/erp/challans', {
        customerId: newCustomerId,
        warehouseId: newWarehouseId,
        items: draftItems,
      });

      await fetchChallans();
      fetchChallanDetails(res.data.data.id);

      setNewCustomerId('');
      setNewWarehouseId('');
      setDraftItems([]);
      setShowAddModal(false);
    } catch (err: any) {
      setFormError(err.error?.message || 'Error occurred saving draft challan.');
    } finally {
      setSubmitting(false);
    }
  };

  // 6. Confirms Challan (Transaction Stock checks)
  const handleConfirmChallan = async (id: string) => {
    setGeneralError(null);
    try {
      setLoadingDetails(true);
      const res = await api.post(`/erp/challans/${id}/confirm`);
      
      setSelectedChallan(res.data.data);
      
      setChallans((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: 'CONFIRMED' } : c))
      );
      
      fetchChallanDetails(id);
    } catch (err: any) {
      setGeneralError(err.error?.message || 'Stock allocation transaction failure.');
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCancelChallan = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this challan? This will revert warehouse inventory levels immediately.')) {
      return;
    }
    setGeneralError(null);
    try {
      setLoadingDetails(true);
      const res = await api.post(`/erp/challans/${id}/cancel`);
      setSelectedChallan(res.data.data);
      setChallans((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: 'CANCELLED' } : c))
      );
    } catch (err: any) {
      setGeneralError(err.error?.message || 'Failed to cancel challan.');
    } finally {
      setLoadingDetails(false);
    }
  };

  const getStatusBadgeClass = (status: string) => {
    if (status === 'CONFIRMED') return 'badge-success';
    if (status === 'DRAFT') return 'badge-warning';
    return 'badge-danger';
  };

  const filteredChallans = challans
    .filter((c) => {
      const matchSearch =
        c.challanNumber.toLowerCase().includes(search.toLowerCase()) ||
        c.customer.name.toLowerCase().includes(search.toLowerCase());

      const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;

      return matchSearch && matchStatus;
    })
    .sort((a, b) => {
      const order = sortOrder === 'desc' ? -1 : 1;
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * order;
    });

  const totalPages = Math.ceil(filteredChallans.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedChallans = filteredChallans.slice(startIndex, startIndex + itemsPerPage);

  const handlePrevPage = () => setCurrentPage((p) => Math.max(1, p - 1));
  const handleNextPage = () => setCurrentPage((p) => Math.min(totalPages, p + 1));

  return (
    <DashboardLayout title="Sales Challans Workstation">
      {generalError && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.85rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--accent-danger-rgba)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            color: '#fca5a5',
            fontSize: '0.85rem',
            marginBottom: '1.5rem',
          }}
        >
          <AlertTriangle size={18} style={{ color: 'var(--accent-danger)', flexShrink: 0 }} />
          <div>{generalError}</div>
        </div>
      )}

      {/* Grid: 2 Columns */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '1.5rem', height: 'calc(100vh - 120px)', overflow: 'hidden' }}>
        
        {/* LEFT COLUMN: Datagrid listing of challans */}
        <div className="glass-card flex-between" style={{ flexDirection: 'column', height: '100%', alignItems: 'stretch', overflow: 'hidden' }}>
          <div style={{ flexShrink: 0 }}>
            <div className="flex-between" style={{ marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Challans Log</h3>
              {isSalesOrAdmin && (
                <button onClick={() => setShowAddModal(true)} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}>
                  <Plus size={14} /> Create Challan
                </button>
              )}
            </div>

            {/* search */}
            <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-input"
                style={{ padding: '0.4rem 0.75rem 0.4rem 2rem', fontSize: '0.85rem' }}
                placeholder="Search number or client..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Status filters */}
            <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '1rem' }}>
              <button
                onClick={() => { setStatusFilter('ALL'); setCurrentPage(1); }}
                className={`btn btn-secondary ${statusFilter === 'ALL' ? 'active-filter' : ''}`}
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', flexGrow: 1 }}
              >
                All
              </button>
              <button
                onClick={() => { setStatusFilter('DRAFT'); setCurrentPage(1); }}
                className={`btn btn-secondary ${statusFilter === 'DRAFT' ? 'active-filter' : ''}`}
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', flexGrow: 1 }}
              >
                Drafts
              </button>
              <button
                onClick={() => { setStatusFilter('CONFIRMED'); setCurrentPage(1); }}
                className={`btn btn-secondary ${statusFilter === 'CONFIRMED' ? 'active-filter' : ''}`}
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', flexGrow: 1 }}
              >
                Confirmed
              </button>
            </div>

            {/* sorting toggle */}
            <div className="flex-between" style={{ padding: '0.35rem 0.5rem', backgroundColor: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', marginBottom: '0.75rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <span>Sorted by Date:</span>
              <span
                onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem', color: 'var(--accent-primary)', fontWeight: 600 }}
              >
                {sortOrder === 'desc' ? 'Newest First' : 'Oldest First'} <ArrowUpDown size={12} />
              </span>
            </div>
          </div>

          {/* Chronological logs */}
          <div style={{ overflowY: 'auto', flexGrow: 1, minHeight: '180px' }} className="scroll-wrapper">
            {loading ? (
              [1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton" style={{ height: '72px', marginBottom: '0.5rem', borderRadius: 'var(--radius-md)' }}></div>
              ))
            ) : paginatedChallans.length === 0 ? (
              <div className="flex-center" style={{ height: '100%', flexDirection: 'column', color: 'var(--text-muted)' }}>
                <p style={{ fontSize: '0.85rem' }}>No challans recorded.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {paginatedChallans.map((chal) => (
                  <motion.div
                    key={chal.id}
                    onClick={() => {
                      setGeneralError(null);
                      fetchChallanDetails(chal.id);
                    }}
                    style={{
                      padding: '0.85rem',
                      borderRadius: 'var(--radius-md)',
                      background: selectedChallan?.id === chal.id ? 'var(--accent-primary-rgba)' : 'rgba(255,255,255,0.01)',
                      border: `1px solid ${selectedChallan?.id === chal.id ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      cursor: 'pointer',
                      transition: 'all var(--transition-fast)',
                    }}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div className="flex-between">
                      <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{chal.challanNumber}</span>
                      <span className={`badge ${getStatusBadgeClass(chal.status)}`} style={{ fontSize: '0.6rem' }}>
                        {chal.status}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                      Client: <strong>{chal.customer.name}</strong>
                    </div>

                    <div className="flex-between" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                      <span>Warehouse: {chal.warehouse.name}</span>
                      <span>{new Date(chal.createdAt).toLocaleDateString()}</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          {/* pagination */}
          {totalPages > 1 && (
            <div className="flex-between" style={{ marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', flexShrink: 0 }}>
              <button onClick={handlePrevPage} disabled={currentPage === 1} className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem' }}>
                <ChevronLeft size={14} /> Prev
              </button>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Page {currentPage} of {totalPages}
              </span>
              <button onClick={handleNextPage} disabled={currentPage === totalPages} className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem' }}>
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Interactive Workstation detail views */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
          {loadingDetails ? (
            <div className="flex-center" style={{ height: '100%', flexDirection: 'column', gap: '1rem' }}>
              <div className="skeleton" style={{ width: '40px', height: '40px', borderRadius: '50%' }}></div>
              <p style={{ fontSize: '0.85rem' }}>Loading challan detail...</p>
            </div>
          ) : !selectedChallan ? (
            <div className="flex-center" style={{ height: '100%', flexDirection: 'column', color: 'var(--text-muted)', padding: '2rem', textAlign: 'center' }}>
              <Clipboard size={36} style={{ color: 'var(--border-color)', marginBottom: '0.5rem' }} />
              <p style={{ fontSize: '0.875rem' }}>Select a sales challan from the log to view item details and run dispatch verification.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              
              {/* Header profile */}
              <div style={{ paddingBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', marginBottom: '1.25rem', flexShrink: 0 }}>
                <div className="flex-between">
                  <div>
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>{selectedChallan.challanNumber}</h2>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Date Created: {new Date(selectedChallan.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <a
                      href={`${api.defaults.baseURL}/erp/challans/${selectedChallan.id}/pdf?token=${localStorage.getItem('accessToken')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary"
                      style={{ padding: '0.45rem 0.75rem', fontSize: '0.8rem' }}
                    >
                      <Printer size={14} /> Print Receipt
                    </a>

                    {selectedChallan.status === 'DRAFT' && isWarehouseOrAdmin && (
                      <button
                        onClick={() => handleConfirmChallan(selectedChallan.id)}
                        className="btn btn-success"
                        style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem' }}
                      >
                        <CheckCircle size={14} /> Confirm & Dispatch
                      </button>
                    )}

                    {selectedChallan.status !== 'CANCELLED' && (
                      <button
                        onClick={() => handleCancelChallan(selectedChallan.id)}
                        className="btn btn-secondary"
                        style={{
                          padding: '0.45rem 0.85rem',
                          fontSize: '0.8rem',
                          backgroundColor: 'transparent',
                          border: '1px solid var(--accent-danger)',
                          color: 'var(--accent-danger)'
                        }}
                      >
                        <Trash2 size={14} /> Cancel Challan
                      </button>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '0.75rem',
                    marginTop: '1.25rem',
                    fontSize: '0.85rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <div>
                    <p style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.15rem' }}>Client Customer</p>
                    <strong>{selectedChallan.customer.name}</strong> ({selectedChallan.customer.code})
                  </div>
                  <div>
                    <p style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.15rem' }}>Dispatch Location</p>
                    <strong>{selectedChallan.warehouse.name}</strong>
                  </div>
                  <div>
                    <p style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.15rem' }}>Workflow Operator</p>
                    Created: <strong>{selectedChallan.createdByUser.name}</strong>
                    {selectedChallan.confirmedByUser && (
                      <span style={{ display: 'block', fontSize: '0.8rem' }}>
                        Confirmed: <strong>{selectedChallan.confirmedByUser.name}</strong>
                      </span>
                    )}
                  </div>
                  <div>
                    <p style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.15rem' }}>Approval status</p>
                    <span className={`badge ${getStatusBadgeClass(selectedChallan.status)}`} style={{ marginTop: '0.2rem' }}>
                      {selectedChallan.status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Items Grid */}
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.75rem', flexShrink: 0 }}>Itemized Items</h3>
              <div style={{ overflowY: 'auto', flexGrow: 1 }} className="scroll-wrapper">
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Product Name</th>
                        <th>Qty</th>
                        <th>Unit Price</th>
                        <th>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedChallan.items?.map((item) => (
                        <tr key={item.id}>
                          <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                            {selectedChallan.status === 'CONFIRMED' ? item.productSkuSnapshot : item.product?.sku}
                          </td>
                          <td style={{ fontSize: '0.85rem' }}>
                            <strong>
                              {selectedChallan.status === 'CONFIRMED' ? item.productNameSnapshot : item.product?.name}
                            </strong>
                          </td>
                          <td style={{ fontSize: '0.85rem' }}>{item.quantity} units</td>
                          <td style={{ fontSize: '0.85rem' }}>
                            ${Number(item.unitPriceSnapshot).toFixed(2)}
                          </td>
                          <td style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                            ${(Number(item.unitPriceSnapshot) * item.quantity).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                
                <div style={{ textAlign: 'right', marginTop: '1.5rem', fontWeight: 800, fontSize: '1rem' }}>
                  Total Valuation:{' '}
                  <span style={{ color: 'var(--accent-primary)', fontSize: '1.15rem' }}>
                    $
                    {selectedChallan.items
                      ?.reduce((sum, item) => sum + Number(item.unitPriceSnapshot) * item.quantity, 0)
                      .toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ANIMATE MODALS */}
      <AnimatePresence>
        {/* CREATE DRAFT CHALLAN MODAL */}
        {showAddModal && (
          <div className="modal-overlay">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="modal-content"
              style={{ padding: '2rem', maxWidth: '700px' }}
            >
              <div className="flex-between" style={{ marginBottom: '1.25rem' }}>
                <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileText size={20} style={{ color: 'var(--accent-primary)' }} />
                  Create Sales Challan (Draft)
                </h2>
                <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  <X size={18} />
                </button>
              </div>

              {formError && (
                <div style={{ backgroundColor: 'var(--accent-danger-rgba)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', color: '#fca5a5', fontSize: '0.8rem', marginBottom: '1rem', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
                  {formError}
                </div>
              )}

              <form onSubmit={handleCreateChallanSubmit}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Client Customer</label>
                    <select className="form-select" value={newCustomerId} onChange={(e) => setNewCustomerId(e.target.value)}>
                      <option value="">-- Choose Customer --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Dispatch Location Hub</label>
                    <select className="form-select" value={newWarehouseId} onChange={(e) => setNewWarehouseId(e.target.value)}>
                      <option value="">-- Choose Warehouse --</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Inline item builder */}
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(0,0,0,0.15)',
                    border: '1px solid var(--border-color)',
                    marginBottom: '1.25rem',
                  }}
                >
                  <h4 style={{ fontSize: '0.85rem', marginBottom: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Add Items</h4>
                  
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end' }}>
                    <div style={{ flexGrow: 1 }}>
                      <label className="form-label" style={{ fontSize: '0.7rem', marginBottom: '0.25rem' }}>Choose Product</label>
                      <select className="form-select" style={{ fontSize: '0.85rem' }} value={selectedItemProductId} onChange={(e) => handleProductChange(e.target.value)}>
                        <option value="">-- Choose Product --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ width: '110px' }}>
                      <label className="form-label" style={{ fontSize: '0.7rem', marginBottom: '0.25rem' }}>Unit Price ($)</label>
                      <input
                        type="number"
                        className="form-input"
                        style={{ fontSize: '0.85rem', padding: '0.7rem 0.5rem' }}
                        min="0"
                        step="0.01"
                        value={selectedItemPrice}
                        onChange={(e) => setSelectedItemPrice(e.target.value)}
                        placeholder="Price"
                      />
                    </div>
                    
                    <div style={{ width: '90px' }}>
                      <label className="form-label" style={{ fontSize: '0.7rem', marginBottom: '0.25rem' }}>Quantity</label>
                      <input type="number" className="form-input" style={{ fontSize: '0.85rem', padding: '0.7rem 0.5rem' }} min="1" value={selectedItemQty} onChange={(e) => setSelectedItemQty(e.target.value)} placeholder="Qty" />
                    </div>

                    <button type="button" onClick={addDraftItemRow} className="btn btn-secondary" style={{ padding: '0.7rem 1rem', fontSize: '0.85rem', flexShrink: 0 }}>
                      Add Item
                    </button>
                  </div>
                </div>

                {/* Item List builder grid */}
                <h4 style={{ fontSize: '0.85rem', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>Selected Products Checklist</h4>
                <div className="table-container" style={{ maxHeight: '200px', overflowY: 'auto', marginBottom: '1.5rem' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Product SKU & Title</th>
                        <th style={{ width: '110px' }}>Unit Price</th>
                        <th style={{ width: '100px' }}>Quantity</th>
                        <th>Subtotal</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftItems.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', padding: '1rem' }}>
                            Add items using the selection panel above.
                          </td>
                        </tr>
                      ) : (
                        draftItems.map((item) => {
                          const prod = products.find((p) => p.id === item.productId);
                          return (
                            <tr key={item.productId}>
                              <td style={{ fontSize: '0.85rem' }}>
                                {prod ? (
                                  <span>
                                    <strong>{prod.name}</strong>{' '}
                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>({prod.sku})</span>
                                  </span>
                                ) : (
                                  'Unknown'
                                )}
                              </td>
                              <td>
                                <input
                                  type="number"
                                  className="form-input"
                                  style={{ padding: '0.35rem 0.5rem', fontSize: '0.8rem', width: '90px' }}
                                  min="0"
                                  step="0.01"
                                  value={item.price}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    if (!isNaN(val)) {
                                      setDraftItems((prev) =>
                                        prev.map((i) => (i.productId === item.productId ? { ...i, price: val } : i))
                                      );
                                    }
                                  }}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  className="form-input"
                                  style={{ padding: '0.35rem 0.5rem', fontSize: '0.8rem', width: '80px' }}
                                  min="1"
                                  value={item.quantity}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value);
                                    if (!isNaN(val) && val > 0) {
                                      setDraftItems((prev) =>
                                        prev.map((i) => (i.productId === item.productId ? { ...i, quantity: val } : i))
                                      );
                                    }
                                  }}
                                />
                              </td>
                              <td style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                ${(item.price * item.quantity).toFixed(2)}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  onClick={() => removeDraftItemRow(item.productId)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--accent-danger)',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex-between" style={{ justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-secondary">Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting || draftItems.length === 0}>
                    {submitting ? 'Creating...' : 'Save Draft Challan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
};
