import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Package,
  Plus,
  Warehouse as WarehouseIcon,
  AlertTriangle,
  ClipboardList,
  Settings,
  Search,
  ArrowUpDown,
  X,
  PlusCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  unitPrice: number;
  minStockThreshold: number;
  category: { name: string; id: string };
  totalStock: number;
  isLowStock: boolean;
}

interface Warehouse {
  id: string;
  name: string;
  location: string;
}

interface StockItem {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  product: {
    sku: string;
    name: string;
    unitPrice: number;
    minStockThreshold: number;
  };
}

interface Category {
  id: string;
  name: string;
}

const getProductImage = (sku: string) => {
  if (sku === 'PROD-LAPTOP-01') return '/images/laptop.jpg';
  if (sku === 'PROD-PHONE-01') return '/images/phone.jpg';
  if (sku === 'PROD-MONITOR-01') return '/images/monitor.jpg';
  return ''; // Return empty string for fallback
};

export const Products: React.FC = () => {
  const { user } = useAuth();
  
  // Lists
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const [warehouseStock, setWarehouseStock] = useState<StockItem[]>([]);

  // UI state
  const [search, setSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('');
  const [stockSortField, setStockSortField] = useState<'sku' | 'name' | 'stock'>('name');
  const [stockSortOrder, setStockSortOrder] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Loading States
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingStock, setLoadingStock] = useState(false);
  
  // Modals Visibility
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [showAdjustStockModal, setShowAdjustStockModal] = useState(false);

  // Forms States
  const [newProductName, setNewProductName] = useState('');
  const [newProductSku, setNewProductSku] = useState('');
  const [newProductDesc, setNewProductDesc] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductThreshold, setNewProductThreshold] = useState('5');
  const [newProductCategoryId, setNewProductCategoryId] = useState('');

  const [adjustProductId, setAdjustProductId] = useState('');
  const [adjustWarehouseId, setAdjustWarehouseId] = useState('');
  const [adjustDelta, setAdjustDelta] = useState('');
  const [adjustType, setAdjustType] = useState<'PURCHASE' | 'ADJUSTMENT'>('PURCHASE');

  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isWarehouseOrAdmin = user?.role === 'Admin' || user?.role === 'Warehouse Manager';

  // 1. Fetch Catalog & Infrastructure lists
  const fetchInitialData = async () => {
    try {
      setLoadingProducts(true);
      const [prodRes, WHRes, CatRes] = await Promise.all([
        api.get('/erp/products'),
        api.get('/erp/warehouses'),
        api.get('/erp/categories'),
      ]);
      setProducts(prodRes.data.data);
      setWarehouses(WHRes.data.data);
      setCategories(CatRes.data.data);

      if (WHRes.data.data.length > 0 && !selectedWarehouseId) {
        setSelectedWarehouseId(WHRes.data.data[0].id);
      }
    } catch (err) {
      console.error('Failed to load initial inventory catalog', err);
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  // 2. Fetch Stock counts for Selected Warehouse
  const fetchWarehouseStock = async () => {
    if (!selectedWarehouseId) return;
    try {
      setLoadingStock(true);
      const res = await api.get(`/erp/warehouses/${selectedWarehouseId}/stock`);
      setWarehouseStock(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStock(false);
    }
  };

  useEffect(() => {
    fetchWarehouseStock();
  }, [selectedWarehouseId]);

  // 3. Create Product
  const handleAddProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!newProductName || !newProductSku || !newProductPrice || !newProductCategoryId) {
      setFormError('Please fill in Name, SKU, Price, and Category fields.');
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/erp/products', {
        name: newProductName,
        sku: newProductSku,
        description: newProductDesc,
        unitPrice: parseFloat(newProductPrice),
        minStockThreshold: parseInt(newProductThreshold),
        categoryId: newProductCategoryId,
      });

      setFormSuccess('Product created successfully.');

      setTimeout(() => {
        fetchInitialData();
        setNewProductName('');
        setNewProductSku('');
        setNewProductDesc('');
        setNewProductPrice('');
        setNewProductThreshold('5');
        setNewProductCategoryId('');
        setShowAddProductModal(false);
        setFormSuccess(null);
      }, 1000);
    } catch (err: any) {
      setFormError(err.error?.message || 'Error occurred while saving product.');
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Adjust Inventory Stock
  const handleAdjustStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!adjustProductId || !adjustWarehouseId || !adjustDelta) {
      setFormError('Please select Product, Warehouse, and specify Delta.');
      return;
    }

    const deltaInt = parseInt(adjustDelta);
    if (isNaN(deltaInt)) {
      setFormError('Delta quantity must be a non-zero integer.');
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/erp/stock/adjust', {
        productId: adjustProductId,
        warehouseId: adjustWarehouseId,
        quantityDelta: deltaInt,
        movementType: adjustType,
      });

      setFormSuccess('Inventory level adjusted successfully.');

      setTimeout(() => {
        fetchInitialData();
        fetchWarehouseStock();
        setAdjustProductId('');
        setAdjustDelta('');
        setShowAdjustStockModal(false);
        setFormSuccess(null);
      }, 1000);
    } catch (err: any) {
      setFormError(err.error?.message || 'Error executing stock adjustment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSort = (field: 'sku' | 'name' | 'stock') => {
    if (stockSortField === field) {
      setStockSortOrder(stockSortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setStockSortOrder('asc');
    }
  };

  const setSortField = (field: 'sku' | 'name' | 'stock') => {
    setStockSortField(field);
  };

  // Filters & Sorting logic
  const filteredProducts = products
    .filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase());

      const matchCategory = selectedCategoryFilter === '' || p.category.id === selectedCategoryFilter;

      return matchSearch && matchCategory;
    })
    .sort((a, b) => {
      const order = stockSortOrder === 'asc' ? 1 : -1;
      if (stockSortField === 'name') return a.name.localeCompare(b.name) * order;
      if (stockSortField === 'sku') return a.sku.localeCompare(b.sku) * order;
      if (stockSortField === 'stock') return (a.totalStock - b.totalStock) * order;
      return 0;
    });

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedProducts = filteredProducts.slice(startIndex, startIndex + itemsPerPage);

  const handlePrevPage = () => setCurrentPage((p) => Math.max(1, p - 1));
  const handleNextPage = () => setCurrentPage((p) => Math.min(totalPages, p + 1));

  return (
    <DashboardLayout title="Catalog & Storage Manager">
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 0.9fr', gap: '1.5rem', height: 'calc(100vh - 120px)', overflow: 'hidden' }}>
        
        {/* LEFT COLUMN: Catalog listings */}
        <div className="glass-card flex-between" style={{ flexDirection: 'column', height: '100%', alignItems: 'stretch', overflow: 'hidden' }}>
          <div style={{ flexShrink: 0 }}>
            <div className="flex-between" style={{ marginBottom: '1.25rem' }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.05rem', fontWeight: 700 }}>
                <Package size={18} style={{ color: 'var(--accent-primary)' }} />
                System Product Catalog
              </h3>
              {isWarehouseOrAdmin && (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => setShowAdjustStockModal(true)} className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}>
                    <Settings size={14} /> Adjust Stock
                  </button>
                  <button onClick={() => setShowAddProductModal(true)} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}>
                    <Plus size={14} /> New Product
                  </button>
                </div>
              )}
            </div>

            {/* Filters bar */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flexGrow: 1, minWidth: '180px' }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="form-input"
                  style={{ padding: '0.4rem 0.75rem 0.4rem 2rem', fontSize: '0.85rem' }}
                  placeholder="Search name or SKU..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <select
                className="form-select"
                style={{ width: '180px', padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                value={selectedCategoryFilter}
                onChange={(e) => {
                  setSelectedCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Table Container */}
          <div style={{ overflowY: 'auto', flexGrow: 1, minHeight: '220px' }} className="scroll-wrapper">
            {loadingProducts ? (
              <div className="flex-center" style={{ height: '100%', flexDirection: 'column', gap: '1rem' }}>
                <div className="skeleton" style={{ width: '40px', height: '40px', borderRadius: '50%' }}></div>
                <p style={{ fontSize: '0.85rem' }}>Fetching product list...</p>
              </div>
            ) : paginatedProducts.length === 0 ? (
              <div className="flex-center" style={{ height: '100%', flexDirection: 'column', color: 'var(--text-muted)' }}>
                <p style={{ fontSize: '0.85rem' }}>No catalog products found.</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th onClick={() => handleSort('sku')} style={{ cursor: 'pointer' }}>
                        SKU <ArrowUpDown size={12} style={{ marginLeft: '0.25rem' }} />
                      </th>
                      <th onClick={() => handleSort('name')} style={{ cursor: 'pointer' }}>
                        Product Name <ArrowUpDown size={12} style={{ marginLeft: '0.25rem' }} />
                      </th>
                      <th>Category</th>
                      <th>Unit Price</th>
                      <th onClick={() => handleSort('stock')} style={{ cursor: 'pointer' }}>
                        Stock Count <ArrowUpDown size={12} style={{ marginLeft: '0.25rem' }} />
                      </th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedProducts.map((prod) => (
                      <tr key={prod.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: '0.8rem' }}>{prod.sku}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            {getProductImage(prod.sku) ? (
                              <img
                                src={getProductImage(prod.sku)}
                                alt={prod.name}
                                style={{
                                  width: '40px',
                                  height: '40px',
                                  borderRadius: '6px',
                                  objectFit: 'cover',
                                  backgroundColor: 'var(--bg-card-hover)',
                                  border: '1px solid var(--border-color)',
                                  flexShrink: 0
                                }}
                              />
                            ) : (
                              <div
                                className="flex-center"
                                style={{
                                  width: '40px',
                                  height: '40px',
                                  borderRadius: 'var(--radius-sm)',
                                  backgroundColor: 'var(--accent-primary-rgba)',
                                  color: 'var(--accent-primary)',
                                  border: '1px solid var(--border-color)',
                                  flexShrink: 0
                                }}
                              >
                                <Package size={18} />
                              </div>
                            )}
                            <div>
                              <strong>{prod.name}</strong>
                              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{prod.description}</span>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontSize: '0.85rem' }}>{prod.category.name}</td>
                        <td style={{ fontSize: '0.85rem' }}>${Number(prod.unitPrice).toFixed(2)}</td>
                        <td style={{ fontWeight: 700, fontSize: '0.85rem' }}>{prod.totalStock} units</td>
                        <td>
                          {prod.isLowStock ? (
                            <span className="badge badge-danger" style={{ display: 'flex', gap: '0.25rem', alignItems: 'center', width: 'fit-content' }}>
                              <AlertTriangle size={10} /> Low
                            </span>
                          ) : (
                            <span className="badge badge-success">Optimal</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pagination */}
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

        {/* RIGHT COLUMN: Physical warehouse stock levels */}
        <div className="glass-card flex-between" style={{ flexDirection: 'column', height: '100%', alignItems: 'stretch', overflow: 'hidden' }}>
          <div style={{ flexShrink: 0, marginBottom: '1rem' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              <WarehouseIcon size={18} style={{ color: 'var(--accent-purple)' }} />
              Warehouse Stock View
            </h3>

            <label className="form-label" style={{ fontSize: '0.7rem' }}>Choose Hub Location</label>
            <select
              className="form-select"
              value={selectedWarehouseId}
              onChange={(e) => setSelectedWarehouseId(e.target.value)}
              style={{ fontSize: '0.85rem', padding: '0.45rem' }}
            >
              {warehouses.map((wh) => (
                <option key={wh.id} value={wh.id}>
                  {wh.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ overflowY: 'auto', flexGrow: 1 }} className="scroll-wrapper">
            {loadingStock ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="skeleton" style={{ height: '54px', marginBottom: '0.5rem', borderRadius: 'var(--radius-md)' }}></div>
              ))
            ) : warehouseStock.length === 0 ? (
              <div className="flex-center" style={{ height: '100%', flexDirection: 'column', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-md)', padding: '2rem', textAlign: 'center' }}>
                <ClipboardList size={24} style={{ color: 'var(--border-color)', marginBottom: '0.5rem' }} />
                <p style={{ fontSize: '0.8rem' }}>No products inventoried in this warehouse hub.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {warehouseStock.map((item) => {
                  const isLow = item.quantity <= item.product.minStockThreshold;
                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      style={{
                        padding: '0.75rem 0.85rem',
                        borderRadius: 'var(--radius-sm)',
                        background: 'transparent',
                        border: '1px solid var(--border-color)',
                      }}
                      whileHover={{ scale: 1.01 }}
                    >
                      <div className="flex-between">
                        <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{item.product.name}</span>
                        <span style={{ fontWeight: 800, fontSize: '0.9rem', color: isLow ? 'var(--accent-warning)' : 'var(--text-primary)' }}>
                          {item.quantity} units
                        </span>
                      </div>
                      <div className="flex-between" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                        <span>SKU: {item.product.sku}</span>
                        <span>Threshold: {item.product.minStockThreshold}</span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ANImATE MODALS */}
      <AnimatePresence>
        {/* ADD PRODUCT MODAL */}
        {showAddProductModal && (
          <div className="modal-overlay">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="modal-content"
              style={{ padding: '2rem' }}
            >
              <div className="flex-between" style={{ marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <PlusCircle size={20} style={{ color: 'var(--accent-primary)' }} />
                  Add Product to Catalog
                </h2>
                <button onClick={() => setShowAddProductModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  <X size={18} />
                </button>
              </div>

              {formError && (
                <div style={{ backgroundColor: 'var(--accent-danger-rgba)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', color: '#fca5a5', fontSize: '0.8rem', marginBottom: '1rem', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div style={{ backgroundColor: 'var(--accent-success-rgba)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', color: '#a7f3d0', fontSize: '0.8rem', marginBottom: '1rem', border: '1px solid rgba(16, 185, 129, 0.15)' }}>
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handleAddProductSubmit}>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-select" value={newProductCategoryId} onChange={(e) => setNewProductCategoryId(e.target.value)}>
                    <option value="">-- Choose Category --</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Product Name</label>
                  <input type="text" className="form-input" value={newProductName} onChange={(e) => setNewProductName(e.target.value)} placeholder="e.g. Developer Monitor 27-inch" />
                </div>

                <div className="form-group">
                  <label className="form-label">SKU Identifier</label>
                  <input type="text" className="form-input" value={newProductSku} onChange={(e) => setNewProductSku(e.target.value)} placeholder="e.g. PROD-MON-27" />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Unit Price ($)</label>
                    <input type="number" step="0.01" className="form-input" value={newProductPrice} onChange={(e) => setNewProductPrice(e.target.value)} placeholder="e.g. 299.99" />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Min Alert Threshold</label>
                    <input type="number" className="form-input" value={newProductThreshold} onChange={(e) => setNewProductThreshold(e.target.value)} placeholder="5" />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Technical Description</label>
                  <textarea className="form-textarea" value={newProductDesc} onChange={(e) => setNewProductDesc(e.target.value)} placeholder="Hardware specs and details..."></textarea>
                </div>

                <div className="flex-between" style={{ marginTop: '2rem', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button type="button" onClick={() => setShowAddProductModal(false)} className="btn btn-secondary">Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Creating...' : 'Register Product'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* ADJUST STOCK LEVEL MODAL */}
        {showAdjustStockModal && (
          <div className="modal-overlay">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="modal-content"
              style={{ padding: '2rem' }}
            >
              <div className="flex-between" style={{ marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Settings size={20} style={{ color: 'var(--accent-primary)' }} />
                  Adjust Inventory Stock
                </h2>
                <button onClick={() => setShowAdjustStockModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  <X size={18} />
                </button>
              </div>

              {formError && (
                <div style={{ backgroundColor: 'var(--accent-danger-rgba)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', color: '#fca5a5', fontSize: '0.8rem', marginBottom: '1rem', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div style={{ backgroundColor: 'var(--accent-success-rgba)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', color: '#a7f3d0', fontSize: '0.8rem', marginBottom: '1rem', border: '1px solid rgba(16, 185, 129, 0.15)' }}>
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handleAdjustStockSubmit}>
                <div className="form-group">
                  <label className="form-label">Product Item</label>
                  <select className="form-select" value={adjustProductId} onChange={(e) => setAdjustProductId(e.target.value)}>
                    <option value="">-- Select Product --</option>
                    {products.map((prod) => (
                      <option key={prod.id} value={prod.id}>{prod.name} ({prod.sku})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Warehouse Location</label>
                  <select className="form-select" value={adjustWarehouseId} onChange={(e) => setAdjustWarehouseId(e.target.value)}>
                    <option value="">-- Choose Warehouse --</option>
                    {warehouses.map((wh) => (
                      <option key={wh.id} value={wh.id}>{wh.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Adjustment Type</label>
                  <select className="form-select" value={adjustType} onChange={(e) => setAdjustType(e.target.value as any)}>
                    <option value="PURCHASE">Purchase/Refill (+)</option>
                    <option value="ADJUSTMENT">Quantity Adjustment (+/-)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Delta (e.g. 20 for refill, -5 for loss)</label>
                  <input type="number" className="form-input" value={adjustDelta} onChange={(e) => setAdjustDelta(e.target.value)} placeholder="10" />
                </div>

                <div className="flex-between" style={{ marginTop: '2rem', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button type="button" onClick={() => setShowAdjustStockModal(false)} className="btn btn-secondary">Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Executing...' : 'Post Adjustment'}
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
