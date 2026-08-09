import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout.js';
import { api } from '../services/api.js';
import { motion } from 'framer-motion';
import {
  Users,
  AlertTriangle,
  FileCheck,
  TrendingUp,
  Activity,
  CircleDollarSign,
  Calendar,
  Layers,
  AlertOctagon
} from 'lucide-react';

interface CRMAnalytics {
  totalCustomers: number;
  activeCustomers: number;
  overdueFollowUps: number;
  recentFollowUps: any[];
  upcomingFollowUps: any[];
}

interface ERPAnalytics {
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  stockValue: number;
  draftChallans: number;
  confirmedChallans: number;
  lowStockItems: any[];
  totalWarehouses: number;
  recentChallans: any[];
  recentMovements: any[];
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 15 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring' as const,
      stiffness: 120,
      damping: 16,
    },
  },
};

export const Dashboard: React.FC = () => {
  const [crmData, setCrmData] = useState<CRMAnalytics | null>(null);
  const [erpData, setErpData] = useState<ERPAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth <= 768 : false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const [crmRes, erpRes] = await Promise.all([
          api.get('/crm/analytics'),
          api.get('/erp/analytics'),
        ]);
        setCrmData(crmRes.data.data);
        setErpData(erpRes.data.data);
      } catch (err: any) {
        setError(err.error?.message || 'Failed to load analytics.');
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Operational Dashboard">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: '100px' }}></div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem' }}>
          <div className="skeleton" style={{ height: '350px' }}></div>
          <div className="skeleton" style={{ height: '350px' }}></div>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !crmData || !erpData) {
    return (
      <DashboardLayout title="Operational Dashboard">
        <div className="glass-card flex-center" style={{ flexDirection: 'column', padding: '4rem 2rem', textAlign: 'center' }}>
          <AlertOctagon size={44} style={{ color: 'var(--accent-danger)', marginBottom: '1rem' }} />
          <h2 style={{ color: 'var(--accent-danger)' }}>Analytics Sync Offline</h2>
          <p style={{ marginTop: '0.5rem', maxWidth: '400px' }}>{error || 'Could not verify remote statistics database connect.'}</p>
          <button onClick={() => window.location.reload()} className="btn btn-primary" style={{ marginTop: '1.5rem' }}>
            Sync Database
          </button>
        </div>
      </DashboardLayout>
    );
  }

  // Calculate Health percentage: proportion of products NOT low/out of stock
  const healthyCount = Math.max(0, erpData.totalProducts - erpData.lowStockCount);
  const healthPercent = erpData.totalProducts > 0 
    ? Math.round((healthyCount / erpData.totalProducts) * 100) 
    : 100;

  // Build Unified Recent Activity Timeline
  const recentActivities = [
    ...(crmData.recentFollowUps || []).map((f) => ({
      id: f.id,
      source: 'CRM',
      type: f.contactType,
      title: `CRM Log: ${f.customer.name}`,
      description: f.details,
      date: new Date(f.createdAt),
      operator: f.createdByUser.name,
    })),
    ...(erpData.recentMovements || []).map((m) => {
      const isOut = m.quantityDelta < 0;
      return {
        id: m.id,
        source: 'ERP',
        type: m.movementType,
        title: `${isOut ? 'Dispatch' : 'Refill'}: ${m.product.name}`,
        description: `Qty: ${isOut ? '' : '+'}${m.quantityDelta} units | Warehouse: ${m.warehouse.name}`,
        date: new Date(m.createdAt),
        operator: 'System Operator',
      };
    }),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 5);

  return (
    <DashboardLayout title="Enterprise Operations Overview">
      {/* Dynamic Staggered Animations Wrapper */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}
      >
        {/* 1. Alerts Banner */}
        {erpData.lowStockCount > 0 && (
          <motion.div
            variants={cardVariants}
            className="pulse-warn"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              padding: '0.85rem 1.25rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              color: '#fef08a',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <AlertTriangle size={18} style={{ color: 'var(--accent-warning)', flexShrink: 0 }} />
              <span style={{ fontSize: '0.875rem' }}>
                <strong>Inventory Warning:</strong> {erpData.lowStockCount} product catalog items are low in stock. {erpData.outOfStockCount} item(s) are fully out of stock.
              </span>
            </div>
            <a href="/products" className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem', border: '1px solid var(--accent-warning)', color: 'var(--accent-warning)', backgroundColor: 'transparent' }}>
              Replenish Inventory
            </a>
          </motion.div>
        )}

        {/* 2. Metrics KPIs Grid (Asymmetric layout) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
          
          {/* Card 1: Stock Net Worth (Large Feature Card with Terracotta border-top accent) */}
          <motion.div
            variants={cardVariants}
            className="glass-card interactive"
            style={{
              gridColumn: isMobile ? 'span 1' : 'span 2',
              borderTop: '3px solid var(--brand-secondary)',
              backgroundColor: 'var(--bg-card)',
            }}
          >
            <div className="flex-between">
              <div>
                <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Stock Net Worth (Asset Valuation)
                </p>
                <h2 style={{ fontSize: '2.5rem', fontWeight: 800, marginTop: '0.5rem', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                  ${erpData.stockValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                  Valuation calculated across {erpData.totalWarehouses} active storage hubs globally.
                </p>
              </div>
              <div className="flex-center" style={{ width: '56px', height: '56px', borderRadius: '4px', backgroundColor: 'var(--brand-secondary-rgba)', color: 'var(--brand-secondary)', border: '1px solid rgba(194, 65, 12, 0.2)', flexShrink: 0 }}>
                <CircleDollarSign size={28} />
              </div>
            </div>
          </motion.div>

          {/* Card 2: CRM Customers (Outlined, Border-based) */}
          <motion.div
            variants={cardVariants}
            className="glass-card interactive"
            style={{ border: '1px solid var(--border-color)', backgroundColor: 'transparent' }}
          >
            <div className="flex-between">
              <div>
                <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  CRM Customer Base
                </p>
                <h2 style={{ fontSize: '2rem', fontWeight: 800, marginTop: '0.25rem' }}>
                  {crmData.totalCustomers}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--accent-success)' }} />
                  <span>{crmData.activeCustomers} Active Clients</span>
                </div>
              </div>
              <div className="flex-center" style={{ width: '42px', height: '42px', borderRadius: '4px', backgroundColor: 'var(--accent-primary-rgba)', color: 'var(--brand-primary)', border: '1px solid var(--border-color)' }}>
                <Users size={20} />
              </div>
            </div>
          </motion.div>

          {/* Card 3: Sales Challans (Muted Background, Compact) */}
          <motion.div
            variants={cardVariants}
            className="glass-card interactive"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div className="flex-between">
              <div>
                <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Sales Challans
                </p>
                <h2 style={{ fontSize: '2rem', fontWeight: 800, marginTop: '0.25rem' }}>
                  {erpData.confirmedChallans}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--accent-warning)' }} />
                  <span>{erpData.draftChallans} Draft Documents</span>
                </div>
              </div>
              <div className="flex-center" style={{ width: '42px', height: '42px', borderRadius: '4px', backgroundColor: 'var(--accent-warning-rgba)', color: 'var(--accent-warning)', border: '1px solid var(--border-color)' }}>
                <FileCheck size={20} />
              </div>
            </div>
          </motion.div>
        </div>

        {/* 3. Performance Trend Charts & Inventory Health progress circle */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
          
          {/* Trend Chart Card */}
          <motion.div variants={cardVariants} className="glass-card">
            <div className="flex-between" style={{ marginBottom: '1.25rem' }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
                <TrendingUp size={18} style={{ color: 'var(--brand-primary)' }} />
                Sales & Dispatch Velocity
              </h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>6-Month Volume</span>
            </div>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', padding: '10px 0' }}>
              <svg width="100%" viewBox="0 0 500 200">
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.15"/>
                    <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0.0"/>
                  </linearGradient>
                </defs>
                <line x1="20" y1="50" x2="480" y2="50" stroke="var(--border-color)" strokeWidth="0.5" strokeDasharray="4,4" />
                <line x1="20" y1="100" x2="480" y2="100" stroke="var(--border-color)" strokeWidth="0.5" strokeDasharray="4,4" />
                <line x1="20" y1="150" x2="480" y2="150" stroke="var(--border-color)" strokeWidth="0.5" strokeDasharray="4,4" />

                <path d="M 20,200 L 20,165 L 112,120 L 204,145 L 296,75 L 388,95 L 480,30 L 480,200 Z" fill="url(#chartGradient)" />
                <path
                  d="M 20,165 L 112,120 L 204,145 L 296,75 L 388,95 L 480,30"
                  fill="none"
                  stroke="var(--brand-primary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                
                <circle cx="20" cy="165" r="4.5" fill="var(--bg-card)" stroke="var(--brand-primary)" strokeWidth="2.5" />
                <circle cx="112" cy="120" r="4.5" fill="var(--bg-card)" stroke="var(--brand-primary)" strokeWidth="2.5" />
                <circle cx="204" cy="145" r="4.5" fill="var(--bg-card)" stroke="var(--brand-primary)" strokeWidth="2.5" />
                <circle cx="296" cy="75" r="4.5" fill="var(--bg-card)" stroke="var(--brand-primary)" strokeWidth="2.5" />
                <circle cx="388" cy="95" r="4.5" fill="var(--bg-card)" stroke="var(--brand-primary)" strokeWidth="2.5" />
                <circle cx="480" cy="30" r="4.5" fill="var(--bg-card)" stroke="var(--brand-primary)" strokeWidth="2.5" />
              </svg>
            </div>
            <div className="flex-between" style={{ padding: '0 4%', fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>
              <span>MAR</span>
              <span>APR</span>
              <span>MAY</span>
              <span>JUN</span>
              <span>JUL</span>
              <span>AUG</span>
            </div>
          </motion.div>

          {/* Inventory Health Card */}
          <motion.div variants={cardVariants} className="glass-card flex-between" style={{ gap: '1.5rem' }}>
            <div style={{ flexGrow: 1 }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem', marginBottom: '0.75rem' }}>
                <Layers size={18} style={{ color: 'var(--accent-success)' }} />
                Inventory Stock Health
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Ratio of products catalog items sitting safely above minimum stock threshold levels.
              </p>
              
              <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.8rem' }}>
                <div className="flex-between">
                  <span>Healthy SKUs:</span>
                  <strong style={{ color: 'var(--accent-success)' }}>{healthyCount} / {erpData.totalProducts}</strong>
                </div>
                <div className="flex-between">
                  <span>Low Stock Warning limits:</span>
                  <strong style={{ color: 'var(--accent-warning)' }}>{erpData.lowStockCount} items</strong>
                </div>
                <div className="flex-between">
                  <span>Out of stock levels:</span>
                  <strong style={{ color: 'var(--accent-danger)' }}>{erpData.outOfStockCount} items</strong>
                </div>
              </div>
            </div>

            {/* Circular Metric Percentage bar */}
            <div className="flex-center" style={{ position: 'relative', width: '110px', height: '110px', flexShrink: 0 }}>
              <svg width="100" height="100" viewBox="0 0 100 100">
                {/* Background path */}
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--border-color)" strokeWidth="6" />
                {/* Progress path */}
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke={healthPercent > 70 ? 'var(--accent-success)' : healthPercent > 40 ? 'var(--accent-warning)' : 'var(--accent-danger)'}
                  strokeWidth="6"
                  strokeDasharray={2 * Math.PI * 42}
                  strokeDasharray-offset={2 * Math.PI * 42}
                  strokeDashoffset={2 * Math.PI * 42 * (1 - healthPercent / 100)}
                  strokeLinecap="round"
                  transform="rotate(-90 50 50)"
                  style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                />
              </svg>
              <div style={{ position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <span style={{ fontSize: '1.25rem', fontWeight: 800 }}>{healthPercent}%</span>
                <span style={{ fontSize: '0.55rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>Optimal</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 4. Details and Activity Streams Grid (3 Columns) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
          
          {/* Recent Challans List */}
          <motion.div variants={cardVariants} className="glass-card" style={{ display: 'flex', flexDirection: 'column', minHeight: '300px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.95rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              <FileCheck size={16} style={{ color: 'var(--accent-primary)' }} />
              Recent Sales Challans
            </h3>
            <div style={{ overflowY: 'auto', flexGrow: 1 }} className="scroll-wrapper">
              {erpData.recentChallans.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '1rem 0' }}>No challans recorded.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {erpData.recentChallans.map((c) => (
                    <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                      <div>
                        <a href="/challans" style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', textDecoration: 'none' }} className="link-hover">
                          {c.challanNumber}
                        </a>
                        <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          Client: {c.customer.name}
                        </span>
                      </div>
                      <span className={`badge ${c.status === 'CONFIRMED' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.6rem' }}>
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Upcoming CRM Follow-ups schedule */}
          <motion.div variants={cardVariants} className="glass-card" style={{ display: 'flex', flexDirection: 'column', minHeight: '300px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.95rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              <Calendar size={16} style={{ color: 'var(--accent-purple)' }} />
              Upcoming Follow-ups
            </h3>
            <div style={{ overflowY: 'auto', flexGrow: 1 }} className="scroll-wrapper">
              {crmData.upcomingFollowUps.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '1rem 0' }}>No follow-ups scheduled.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {crmData.upcomingFollowUps.map((f) => (
                    <div key={f.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                      <div className="flex-between">
                        <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{f.customer.name}</span>
                        <span className="badge badge-primary" style={{ fontSize: '0.6rem' }}>{f.contactType}</span>
                      </div>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {f.details}
                      </p>
                      <span style={{ display: 'block', fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                        Due: {new Date(f.scheduledAt).toLocaleDateString()} | Rep: {f.createdByUser.name}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Chronological Combined CRM+ERP Activity Stream */}
          <motion.div variants={cardVariants} className="glass-card" style={{ display: 'flex', flexDirection: 'column', minHeight: '300px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.95rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              <Activity size={16} style={{ color: 'var(--accent-success)' }} />
              Recent Operations Stream
            </h3>
            <div style={{ overflowY: 'auto', flexGrow: 1 }} className="scroll-wrapper">
              {recentActivities.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '1rem 0' }}>No activity stream logs.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {recentActivities.map((act) => {
                    const isCRM = act.source === 'CRM';
                    return (
                      <div key={act.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                        <div className="flex-between">
                          <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{act.title}</span>
                          <span
                            className="badge"
                            style={{
                              fontSize: '0.55rem',
                              backgroundColor: isCRM ? 'rgba(59,130,246,0.1)' : 'rgba(16,185,129,0.1)',
                              color: isCRM ? 'var(--accent-primary)' : 'var(--accent-success)',
                            }}
                          >
                            {act.source}
                          </span>
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                          {act.description}
                        </p>
                        <span style={{ display: 'block', fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                          {act.date.toLocaleDateString()} {act.date.toLocaleTimeString()} | Operator: {act.operator}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </motion.div>
    </DashboardLayout>
  );
};
