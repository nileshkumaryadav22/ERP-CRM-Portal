import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  Package,
  FileText,
  LogOut,
  Menu,
  X,
  User as UserIcon
} from 'lucide-react';
import './DashboardLayout.css';
import { ThemeToggle } from '../components/ThemeToggle.js';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title: string;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children, title }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
  const closeSidebar = () => setIsSidebarOpen(false);

  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  const navItems = [
    {
      name: 'Dashboard',
      path: '/',
      icon: <LayoutDashboard size={18} />,
      roles: ['Admin', 'Warehouse Manager', 'Sales Representative'],
    },
    {
      name: 'CRM Directory',
      path: '/crm',
      icon: <Users size={18} />,
      roles: ['Admin', 'Sales Representative', 'Warehouse Manager'],
    },
    {
      name: 'Products & Stock',
      path: '/products',
      icon: <Package size={18} />,
      roles: ['Admin', 'Warehouse Manager', 'Sales Representative'],
    },
    {
      name: 'Sales Challans',
      path: '/challans',
      icon: <FileText size={18} />,
      roles: ['Admin', 'Warehouse Manager', 'Sales Representative'],
    },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const filteredNavItems = navItems.filter(
    (item) => !user || item.roles.includes(user.role)
  );

  return (
    <div className="dashboard-container">
      {/* Mobile Sidebar Overlay (Framer Motion) */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeSidebar}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(5, 8, 16, 0.7)',
              backdropFilter: 'blur(4px)',
              zIndex: 90,
            }}
          />
        )}
      </AnimatePresence>

      {/* Persistent Sidebar for Desktop, Animated for Mobile */}
      {/* Desktop Sidebar */}
      <aside className="sidebar desktop-only-sidebar">
        <div className="sidebar-header">
          <LayoutDashboard size={22} style={{ color: 'var(--accent-primary)' }} />
          <span>PORTAL<span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginLeft: '0.4rem', fontWeight: 500 }}>ERP + CRM</span></span>
        </div>

        {user && (
          <div className="sidebar-user">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                className="flex-center"
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-card-hover)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--accent-primary)',
                }}
              >
                <UserIcon size={18} />
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div className="user-name">{user.name}</div>
                <span className="badge badge-primary" style={{ fontSize: '0.62rem', padding: '0.08rem 0.35rem' }}>
                  {user.role}
                </span>
              </div>
            </div>
          </div>
        )}

        <ul className="nav-list">
          {filteredNavItems.map((item) => (
            <li
              key={item.path}
              className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
            >
              <Link to={item.path}>
                {item.icon}
                <span>{item.name}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)' }}>
          <button
            onClick={handleLogout}
            className="btn btn-secondary"
            style={{ width: '100%', justifyContent: 'flex-start', padding: '0.6rem 1rem', fontSize: '0.85rem' }}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer (Framer Motion) */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.aside
            initial={{ translateX: '-100%' }}
            animate={{ translateX: 0 }}
            exit={{ translateX: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="sidebar mobile-sidebar"
            style={{ position: 'fixed', top: 0, bottom: 0, left: 0, zIndex: 100 }}
          >
            <div className="sidebar-header flex-between">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <LayoutDashboard size={22} style={{ color: 'var(--accent-primary)' }} />
                <span>PORTAL</span>
              </div>
              <button onClick={closeSidebar} style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            {user && (
              <div className="sidebar-user">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div
                    className="flex-center"
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-card-hover)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <UserIcon size={18} />
                  </div>
                  <div>
                    <div className="user-name">{user.name}</div>
                    <span className="badge badge-primary" style={{ fontSize: '0.62rem', padding: '0.08rem 0.35rem' }}>
                      {user.role}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <ul className="nav-list">
              {filteredNavItems.map((item) => (
                <li
                  key={item.path}
                  className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
                  onClick={closeSidebar}
                >
                  <Link to={item.path}>
                    {item.icon}
                    <span>{item.name}</span>
                  </Link>
                </li>
              ))}
            </ul>

            <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)' }}>
              <button
                onClick={handleLogout}
                className="btn btn-secondary"
                style={{ width: '100%', justifyContent: 'flex-start', padding: '0.6rem 1rem', fontSize: '0.85rem' }}
              >
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className="main-content">
        <header className="top-header">
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button className="menu-toggle" onClick={toggleSidebar}>
              <Menu size={20} />
            </button>
            <h1 className="page-title">{title}</h1>
          </div>

          <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }} className="desktop-only">
              Status: <span style={{ color: 'var(--accent-success)', fontWeight: 'bold' }}>Enterprise Online</span>
            </span>
            <ThemeToggle />
          </div>
        </header>

        {/* Content Body with Page Mount Animations */}
        <section className="content-body">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </section>
      </main>
    </div>
  );
};
