import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Plus,
  Phone,
  Mail,
  MapPin,
  Calendar,
  MessageSquare,
  AlertCircle,
  UserPlus,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  History,
  X
} from 'lucide-react';

interface Customer {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
  _count?: {
    followUps: number;
  };
}

interface FollowUp {
  id: string;
  contactType: 'CALL' | 'EMAIL' | 'MEETING';
  details: string;
  scheduledAt: string;
  createdAt: string;
  createdByUser: {
    name: string;
    email: string;
  };
}

interface CustomerDetails extends Customer {
  followUps: FollowUp[];
}

export const CRM: React.FC = () => {
  const { user } = useAuth();
  
  // Data States
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerDetails | null>(null);
  
  // UI Controls
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [sortField, setSortField] = useState<'name' | 'code' | 'logs'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  
  // Loading & Sync States
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Modals Visibility
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [showAddFollowUpModal, setShowAddFollowUpModal] = useState(false);

  // Form Creation States
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  
  const [followContactType, setFollowContactType] = useState<'CALL' | 'EMAIL' | 'MEETING'>('CALL');
  const [followDetails, setFollowDetails] = useState('');
  const [followScheduledAt, setFollowScheduledAt] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSalesOrAdmin = user?.role === 'Admin' || user?.role === 'Sales Representative';

  // 1. Fetch Customers Directory
  const fetchCustomers = async () => {
    try {
      setLoadingList(true);
      setListError(null);
      const res = await api.get('/crm/customers');
      setCustomers(res.data.data);
      if (res.data.data.length > 0 && !selectedCustomerId) {
        setSelectedCustomerId(res.data.data[0].id);
      }
    } catch (err: any) {
      setListError(err.error?.message || 'Connection lost. Failed to fetch customers directory.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // 2. Fetch Timeline details
  useEffect(() => {
    const fetchDetails = async () => {
      if (!selectedCustomerId) return;
      try {
        setLoadingDetails(true);
        const res = await api.get(`/crm/customers/${selectedCustomerId}`);
        setSelectedCustomer(res.data.data);
      } catch (err: any) {
        console.error('Timeline fetch error', err);
      } finally {
        setLoadingDetails(false);
      }
    };

    fetchDetails();
  }, [selectedCustomerId]);

  // 3. Create Customer profile
  const handleAddCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!newCustName || !newCustEmail || !newCustPhone || !newCustAddress) {
      setFormError('All fields are required.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post('/crm/customers', {
        name: newCustName,
        email: newCustEmail,
        phone: newCustPhone,
        address: newCustAddress,
      });

      setCustomers((prev) => [res.data.data, ...prev]);
      setSelectedCustomerId(res.data.data.id);
      setFormSuccess('Customer profile registered successfully.');

      setTimeout(() => {
        setNewCustName('');
        setNewCustEmail('');
        setNewCustPhone('');
        setNewCustAddress('');
        setShowAddCustomerModal(false);
        setFormSuccess(null);
      }, 1000);
    } catch (err: any) {
      setFormError(err.error?.message || 'Error occurred saving customer profile.');
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Create FollowUp Log
  const handleAddFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!followDetails || !followScheduledAt) {
      setFormError('Please fill in both the details and scheduled date.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post(`/crm/customers/${selectedCustomerId}/follow-ups`, {
        contactType: followContactType,
        details: followDetails,
        scheduledAt: new Date(followScheduledAt).toISOString(),
      });

      if (selectedCustomer) {
        setSelectedCustomer({
          ...selectedCustomer,
          followUps: [res.data.data, ...selectedCustomer.followUps],
        });
      }

      // Update counters
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === selectedCustomerId
            ? { ...c, _count: { followUps: (c._count?.followUps || 0) + 1 } }
            : c
        )
      );

      setFormSuccess('Follow-up logged successfully.');

      setTimeout(() => {
        setFollowContactType('CALL');
        setFollowDetails('');
        setFollowScheduledAt('');
        setShowAddFollowUpModal(false);
        setFormSuccess(null);
      }, 1000);
    } catch (err: any) {
      setFormError(err.error?.message || 'Error logging follow-up activity.');
    } finally {
      setSubmitting(false);
    }
  };

  // Sorting & Filtering logic
  const handleSort = (field: 'name' | 'code' | 'logs') => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const filteredCustomers = customers
    .filter((c) => {
      // 1. Search text match
      const txt = search.toLowerCase();
      const matchSearch =
        c.name.toLowerCase().includes(txt) ||
        c.code.toLowerCase().includes(txt) ||
        c.email.toLowerCase().includes(txt);

      // 2. Filter Status match (Active = at least 1 followup)
      const logs = c._count?.followUps || 0;
      if (filterType === 'ACTIVE') return matchSearch && logs > 0;
      if (filterType === 'INACTIVE') return matchSearch && logs === 0;

      return matchSearch;
    })
    .sort((a, b) => {
      const order = sortOrder === 'asc' ? 1 : -1;
      if (sortField === 'name') return a.name.localeCompare(b.name) * order;
      if (sortField === 'code') return a.code.localeCompare(b.code) * order;
      if (sortField === 'logs') {
        const aLogs = a._count?.followUps || 0;
        const bLogs = b._count?.followUps || 0;
        return (aLogs - bLogs) * order;
      }
      return 0;
    });

  // Client-side pagination
  const totalPages = Math.ceil(filteredCustomers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedCustomers = filteredCustomers.slice(startIndex, startIndex + itemsPerPage);

  const handlePrevPage = () => setCurrentPage((p) => Math.max(1, p - 1));
  const handleNextPage = () => setCurrentPage((p) => Math.min(totalPages, p + 1));

  return (
    <DashboardLayout title="Customer Relationship Management">
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '1.5rem', height: 'calc(100vh - 120px)', overflow: 'hidden' }}>
        
        {/* LEFT COLUMN: Customer directories & Filter lists */}
        <div className="glass-card flex-between" style={{ flexDirection: 'column', height: '100%', alignItems: 'stretch', overflow: 'hidden' }}>
          <div style={{ flexShrink: 0 }}>
            <div className="flex-between" style={{ marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Client Directory</h3>
              {isSalesOrAdmin && (
                <button onClick={() => setShowAddCustomerModal(true)} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}>
                  <Plus size={14} /> Add Customer
                </button>
              )}
            </div>

            {/* Inline search */}
            <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-input"
                style={{ padding: '0.45rem 0.75rem 0.45rem 2.25rem', fontSize: '0.85rem' }}
                placeholder="Search name, code, email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Quick status filters */}
            <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '1rem' }}>
              <button
                onClick={() => { setFilterType('ALL'); setCurrentPage(1); }}
                className={`btn btn-secondary ${filterType === 'ALL' ? 'active-filter' : ''}`}
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', flexGrow: 1 }}
              >
                All ({customers.length})
              </button>
              <button
                onClick={() => { setFilterType('ACTIVE'); setCurrentPage(1); }}
                className={`btn btn-secondary ${filterType === 'ACTIVE' ? 'active-filter' : ''}`}
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', flexGrow: 1 }}
              >
                Active
              </button>
              <button
                onClick={() => { setFilterType('INACTIVE'); setCurrentPage(1); }}
                className={`btn btn-secondary ${filterType === 'INACTIVE' ? 'active-filter' : ''}`}
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', flexGrow: 1 }}
              >
                Idle
              </button>
            </div>

            {/* Sorter triggers */}
            <div className="flex-between" style={{ padding: '0.35rem 0.5rem', backgroundColor: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', marginBottom: '0.75rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <span>Order By:</span>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <span onClick={() => handleSort('name')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem', color: sortField === 'name' ? 'var(--accent-primary)' : 'inherit' }}>
                  Name <ArrowUpDown size={12} />
                </span>
                <span onClick={() => handleSort('code')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem', color: sortField === 'code' ? 'var(--accent-primary)' : 'inherit' }}>
                  Code <ArrowUpDown size={12} />
                </span>
                <span onClick={() => handleSort('logs')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem', color: sortField === 'logs' ? 'var(--accent-primary)' : 'inherit' }}>
                  Logs <ArrowUpDown size={12} />
                </span>
              </div>
            </div>
          </div>

          {/* Directory list container */}
          <div style={{ overflowY: 'auto', flexGrow: 1, minHeight: '180px' }} className="scroll-wrapper">
            {loadingList ? (
              [1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="skeleton" style={{ height: '62px', marginBottom: '0.5rem', borderRadius: 'var(--radius-md)' }}></div>
              ))
            ) : listError ? (
              <div className="flex-center" style={{ height: '100%', flexDirection: 'column', color: 'var(--accent-danger)', textAlign: 'center', padding: '1rem' }}>
                <AlertCircle size={24} style={{ marginBottom: '0.5rem' }} />
                <span style={{ fontSize: '0.85rem' }}>{listError}</span>
              </div>
            ) : paginatedCustomers.length === 0 ? (
              <div className="flex-center" style={{ height: '100%', flexDirection: 'column', color: 'var(--text-muted)' }}>
                <p style={{ fontSize: '0.85rem' }}>No matching customer profiles.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {paginatedCustomers.map((cust) => (
                  <motion.div
                    key={cust.id}
                    layoutId={`cust-card-${cust.id}`}
                    onClick={() => setSelectedCustomerId(cust.id)}
                    style={{
                      padding: '0.85rem',
                      borderRadius: 'var(--radius-sm)',
                      background: selectedCustomerId === cust.id ? 'var(--accent-primary-rgba)' : 'transparent',
                      border: `1px solid ${selectedCustomerId === cust.id ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      cursor: 'pointer',
                      transition: 'background var(--transition-fast), border var(--transition-fast)',
                    }}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div className="flex-between">
                      <span style={{ fontWeight: 700, fontSize: '0.85rem', color: selectedCustomerId === cust.id ? 'var(--text-primary)' : 'var(--text-primary)' }}>
                        {cust.name}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                        {cust.code}
                      </span>
                    </div>
                    <div className="flex-between" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                      <span>{cust.email}</span>
                      <span className={`badge ${cust._count?.followUps ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.6rem', padding: '0.1rem 0.35rem' }}>
                        {cust._count?.followUps || 0} Logs
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          {/* Simple pagination buttons */}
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

        {/* RIGHT COLUMN: Profile directory details timeline */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
          {loadingDetails ? (
            <div className="flex-center" style={{ height: '100%', flexDirection: 'column', gap: '1rem' }}>
              <div className="skeleton" style={{ width: '40px', height: '40px', borderRadius: '50%' }}></div>
              <p style={{ fontSize: '0.85rem' }}>Loading relationship history...</p>
            </div>
          ) : !selectedCustomer ? (
            <div className="flex-center" style={{ height: '100%', flexDirection: 'column', color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
              <UserCheck size={36} style={{ color: 'var(--border-color)', marginBottom: '0.5rem' }} />
              <p style={{ fontSize: '0.875rem' }}>Select a client from the directory to review their contact history logs.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              
              {/* Profile Card Header */}
              <div style={{ paddingBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', marginBottom: '1.25rem', flexShrink: 0 }}>
                <div className="flex-between" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>{selectedCustomer.name}</h2>
                    <span style={{ fontFamily: 'monospace', color: 'var(--accent-primary)', fontSize: '0.8rem', fontWeight: 600 }}>
                      Code: {selectedCustomer.code}
                    </span>
                  </div>
                  {isSalesOrAdmin && (
                    <button onClick={() => setShowAddFollowUpModal(true)} className="btn btn-primary" style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem' }}>
                      <Plus size={14} /> Log Follow-up
                    </button>
                  )}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: '0.75rem',
                    marginTop: '1.25rem',
                    fontSize: '0.85rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Mail size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <span>{selectedCustomer.email}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Phone size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <span>{selectedCustomer.phone}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', gridColumn: 'span 2' }}>
                    <MapPin size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <span>{selectedCustomer.address}</span>
                  </div>
                </div>
              </div>

              {/* Timeline chronological wrapper */}
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                <History size={16} style={{ color: 'var(--accent-primary)' }} />
                Relationship History Timelines
              </h3>

              <div style={{ overflowY: 'auto', flexGrow: 1, paddingRight: '0.5rem' }} className="scroll-wrapper">
                {selectedCustomer.followUps.length === 0 ? (
                  <div className="flex-center" style={{ height: '140px', flexDirection: 'column', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
                    <MessageSquare size={20} style={{ marginBottom: '0.5rem' }} />
                    <p style={{ fontSize: '0.85rem' }}>No communications logged with this customer.</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', position: 'relative', paddingLeft: '1.5rem' }}>
                    <div
                      style={{
                        position: 'absolute',
                        left: '5px',
                        top: '10px',
                        bottom: '10px',
                        width: '2px',
                        backgroundColor: 'var(--border-color)',
                      }}
                    />

                    {selectedCustomer.followUps.map((log, idx) => (
                      <motion.div
                        key={log.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        style={{ position: 'relative' }}
                      >
                        {/* Dot indicator */}
                        <div
                          style={{
                            position: 'absolute',
                            left: '-20px',
                            top: '4px',
                            width: '12px',
                            height: '12px',
                            borderRadius: '50%',
                            backgroundColor: log.contactType === 'CALL' ? 'var(--brand-primary)' : log.contactType === 'EMAIL' ? 'var(--brand-secondary)' : 'var(--accent-success)',
                            border: '3px solid var(--bg-card)',
                          }}
                        />

                        <div
                          style={{
                            padding: '0.85rem 1rem',
                            backgroundColor: 'transparent',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--radius-sm)',
                          }}
                        >
                          <div className="flex-between">
                            <span className="badge" style={{
                              fontSize: '0.6rem',
                              backgroundColor: log.contactType === 'CALL' ? 'var(--accent-primary-rgba)' : log.contactType === 'EMAIL' ? 'rgba(139,92,246,0.12)' : 'var(--accent-success-rgba)',
                              color: log.contactType === 'CALL' ? 'var(--accent-primary)' : log.contactType === 'EMAIL' ? 'var(--accent-purple)' : 'var(--accent-success)'
                            }}>
                              {log.contactType}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {new Date(log.createdAt).toLocaleString()}
                            </span>
                          </div>

                          <p style={{ fontSize: '0.85rem', margin: '0.5rem 0', color: 'var(--text-primary)' }}>
                            {log.details}
                          </p>

                          <div className="flex-between" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', borderTop: '1px solid rgba(255,255,255,0.02)', paddingTop: '0.4rem', marginTop: '0.4rem' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <Calendar size={12} />
                              Due: {new Date(log.scheduledAt).toLocaleDateString()}
                            </span>
                            <span>Rep: {log.createdByUser.name}</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODALS IN AN ANIMATE PRESENCE WRAPPER */}
      <AnimatePresence>
        {/* ADD CUSTOMER MODAL */}
        {showAddCustomerModal && (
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
                  <UserPlus size={20} style={{ color: 'var(--accent-primary)' }} />
                  Add Customer Profile
                </h2>
                <button onClick={() => setShowAddCustomerModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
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

              <form onSubmit={handleAddCustomerSubmit}>
                <div className="form-group">
                  <label className="form-label">Full Name / Company Name</label>
                  <input type="text" className="form-input" value={newCustName} onChange={(e) => setNewCustName(e.target.value)} placeholder="e.g. Globex Corp" />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input type="email" className="form-input" value={newCustEmail} onChange={(e) => setNewCustEmail(e.target.value)} placeholder="e.g. procurement@globex.com" />
                </div>
                <div className="form-group">
                  <label className="form-label">Direct Phone</label>
                  <input type="text" className="form-input" value={newCustPhone} onChange={(e) => setNewCustPhone(e.target.value)} placeholder="e.g. +1-555-0301" />
                </div>
                <div className="form-group">
                  <label className="form-label">Registered Office Address</label>
                  <textarea className="form-textarea" value={newCustAddress} onChange={(e) => setNewCustAddress(e.target.value)} placeholder="e.g. 505 Broadway Ave, NY 10001"></textarea>
                </div>

                <div className="flex-between" style={{ marginTop: '2rem', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button type="button" onClick={() => setShowAddCustomerModal(false)} className="btn btn-secondary" style={{ padding: '0.5rem 1rem' }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" style={{ padding: '0.5rem 1.25rem' }} disabled={submitting}>
                    {submitting ? 'Saving...' : 'Register Customer'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* LOG FOLLOW-UP MODAL */}
        {showAddFollowUpModal && selectedCustomer && (
          <div className="modal-overlay">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="modal-content"
              style={{ padding: '2rem' }}
            >
              <div className="flex-between" style={{ marginBottom: '1.25rem' }}>
                <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Plus size={20} style={{ color: 'var(--accent-primary)' }} />
                  Log Relationship Activity
                </h2>
                <button onClick={() => setShowAddFollowUpModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  <X size={18} />
                </button>
              </div>

              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                Logging follow-up details against: <strong>{selectedCustomer.name}</strong>
              </p>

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

              <form onSubmit={handleAddFollowUpSubmit}>
                <div className="form-group">
                  <label className="form-label">Contact Medium</label>
                  <select className="form-select" value={followContactType} onChange={(e) => setFollowContactType(e.target.value as any)}>
                    <option value="CALL">Phone Call</option>
                    <option value="EMAIL">Email Correspondence</option>
                    <option value="MEETING">In-person/Online Meeting</option>
                  </select>
                </div>
                
                <div className="form-group">
                  <label className="form-label">Next Scheduled Contact</label>
                  <input type="datetime-local" className="form-input" value={followScheduledAt} onChange={(e) => setFollowScheduledAt(e.target.value)} />
                </div>
                
                <div className="form-group">
                  <label className="form-label">Discussion Details</label>
                  <textarea className="form-textarea" value={followDetails} onChange={(e) => setFollowDetails(e.target.value)} placeholder="Document key takeaways, issues raised, or pricing agreements..."></textarea>
                </div>

                <div className="flex-between" style={{ marginTop: '2rem', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button type="button" onClick={() => setShowAddFollowUpModal(false)} className="btn btn-secondary" style={{ padding: '0.5rem 1rem' }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" style={{ padding: '0.5rem 1.25rem' }} disabled={submitting}>
                    {submitting ? 'Saving...' : 'Log Activity'}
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
