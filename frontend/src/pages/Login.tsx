import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { LayoutDashboard, Lock, Mail, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ThemeToggle } from '../components/ThemeToggle.js';

export const Login: React.FC = () => {
  const { login, isAuthenticated, error: authError } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Vault animation stages: 'locked', 'unlocking', 'open'
  const [vaultState, setVaultState] = useState<'locked' | 'unlocking' | 'open'>('locked');

  // Watch screen size dynamically for responsive split layout
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      setVaultState('unlocking');
      const timerDial = setTimeout(() => {
        setVaultState('open');
        const timerRedirect = setTimeout(() => {
          navigate('/');
        }, 1500);
        return () => clearTimeout(timerRedirect);
      }, 1000);
      return () => clearTimeout(timerDial);
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!email || !password) {
      setValidationError('Please enter both email and password.');
      return;
    }

    try {
      setLoading(true);
      await login(email, password);
    } catch (err: any) {
      console.error(err);
      setVaultState('locked');
    } finally {
      setLoading(false);
    }
  };

  const autofillRole = (roleEmail: string) => {
    setEmail(roleEmail);
    setPassword('password123');
  };

  const isMobile = windowWidth <= 768;

  return (
    <div
      className="flex-center"
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg-app)',
        padding: '1.5rem',
        position: 'relative',
      }}
    >
      {/* Floating Theme Toggle */}
      <div style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', zIndex: 100 }}>
        <ThemeToggle />
      </div>
      {/* UNIFIED SPLIT OPERATIONS LOGIN CONSOLE */}
      <div
        style={{
          width: '100%',
          maxWidth: '880px',
          padding: 0,
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '1.05fr 0.95fr',
          overflow: 'hidden',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
          backgroundColor: 'var(--bg-card)',
        }}
      >
        
        {/* LEFT SIDE: ABSTRACT GEOMETRIC OPERATIONS GRAPHIC */}
        <div
          style={{
            position: 'relative',
            height: isMobile ? '220px' : '520px',
            backgroundColor: '#132226', /* Deep Petrol */
            borderRight: isMobile ? 'none' : '1px solid var(--border-color)',
            borderBottom: isMobile ? '1px solid var(--border-color)' : 'none',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '2.5rem',
            overflow: 'hidden',
          }}
        >
          {/* Abstract Grid Background Overlay */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundImage: `
                linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)
              `,
              backgroundSize: '30px 30px',
              zIndex: 1,
            }}
          />

          {/* Decorative geometric shapes representing warehouse units and customer nodes */}
          <div
            style={{
              position: 'absolute',
              top: '20%',
              right: '-10%',
              width: '280px',
              height: '280px',
              border: '2px solid rgba(255, 255, 255, 0.04)',
              borderRadius: '50%',
              zIndex: 2,
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '10%',
              right: '15%',
              width: '80px',
              height: '80px',
              backgroundColor: '#c2410c', /* Terracotta */
              borderRadius: '8px',
              opacity: 0.15,
              transform: 'rotate(15deg)',
              zIndex: 2,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '15%',
              right: '25%',
              width: '50px',
              height: '50px',
              backgroundColor: '#d97706', /* Mustard Amber */
              borderRadius: '50%',
              opacity: 0.12,
              zIndex: 2,
            }}
          />

          {/* Top Branding Section */}
          <div style={{ zIndex: 5, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <LayoutDashboard size={22} style={{ color: '#2dd4bf' }} />
            <span style={{ fontSize: '0.8rem', fontWeight: 800, letterSpacing: '0.15em', color: '#f4f4f5', textTransform: 'uppercase' }}>
              PORTAL <span style={{ color: '#2dd4bf' }}>ERP+CRM</span>
            </span>
          </div>

          {/* Mid Section: Confident Typography */}
          <div style={{ zIndex: 5, marginTop: '2.5rem', marginBottom: '2.5rem' }}>
            <h1
              style={{
                fontSize: isMobile ? '1.5rem' : '2.2rem',
                fontWeight: 800,
                color: '#ffffff',
                lineHeight: 1.15,
                letterSpacing: '-0.02em',
                marginBottom: '1rem',
              }}
            >
              Enterprise operations console.
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#9cc2c9', lineHeight: 1.5, maxWidth: '320px' }}>
              Integrated ledger controls, instant dispatch tracking, and centralized customer intelligence pipelines.
            </p>
          </div>

          {/* Bottom Branding / Footprint */}
          <div style={{ zIndex: 5, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#2dd4bf' }} />
              <span style={{ fontSize: '0.7rem', color: '#9cc2c9', fontWeight: 600, letterSpacing: '0.05em' }}>
                SYSTEM ONLINE
              </span>
            </div>
            <span style={{ fontSize: '0.62rem', color: '#628a94' }}>
              © 2026 Mini ERP & CRM. All rights reserved.
            </span>
          </div>

          {/* Success Reveal Mask overlay */}
          <AnimatePresence>
            {vaultState === 'open' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: '#111317',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  zIndex: 20,
                }}
              >
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 150, damping: 15 }}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}
                >
                  <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'rgba(4, 120, 87, 0.1)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#047857' }} />
                  </div>
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#047857', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Access Verified
                  </span>
                  <span style={{ fontSize: '0.65rem', color: '#a1a1aa' }}>Launching secure workspace...</span>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* RIGHT SIDE: SIGN IN INPUT FORM */}
        <div
          style={{
            padding: isMobile ? '2rem 1.5rem' : '3rem 2.5rem',
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          {/* Header */}
          <div style={{ marginBottom: '1.75rem', textAlign: 'left' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: 'var(--brand-primary)',
                marginBottom: '0.5rem',
              }}
            >
              <LayoutDashboard size={20} />
              <span style={{ fontWeight: 800, fontSize: '0.8rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                Portal Operations
              </span>
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Sign In</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
              Authenticate to access safe storage levels.
            </p>
          </div>

          {/* Validation errors */}
          {(validationError || authError) && (
            <div
              style={{
                backgroundColor: 'var(--accent-danger-rgba)',
                border: '1px solid var(--accent-danger)',
                borderRadius: 'var(--radius-md)',
                padding: '0.65rem 0.85rem',
                marginBottom: '1.25rem',
                display: 'flex',
                gap: '0.5rem',
                alignItems: 'center',
                fontSize: '0.8rem',
                color: 'var(--accent-danger)',
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0, color: 'var(--accent-danger)' }} />
              <div>{validationError || authError}</div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Email Address
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="email"
                  className="form-input"
                  style={{
                    paddingLeft: '2.4rem',
                    fontSize: '0.85rem',
                    backgroundColor: 'var(--input-bg)',
                    border: '1px solid var(--border-color)',
                    paddingTop: '0.55rem',
                    paddingBottom: '0.55rem',
                  }}
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setValidationError(null);
                  }}
                />
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="password"
                  className="form-input"
                  style={{
                    paddingLeft: '2.4rem',
                    fontSize: '0.85rem',
                    backgroundColor: 'var(--input-bg)',
                    border: '1px solid var(--border-color)',
                    paddingTop: '0.55rem',
                    paddingBottom: '0.55rem',
                  }}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setValidationError(null);
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{
                width: '100%',
                padding: '0.75rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                marginTop: '0.5rem',
                backgroundColor: 'var(--brand-primary)',
                border: 'none',
                boxShadow: 'none',
              }}
              disabled={loading || vaultState !== 'locked'}
            >
              {vaultState === 'unlocking' ? 'Verifying Credentials...' : vaultState === 'open' ? 'Welcome!' : loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Quick autofill logins */}
          <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '0.5rem' }}>
              Autofill Seeding Credentials:
            </p>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.4rem' }}>
              {[
                { label: 'System Admin', email: 'admin@erp.com', color: '#c2410c' },
                { label: 'Warehouse Manager', email: 'manager@erp.com', color: '#0f766e' },
                { label: 'Sales Representative', email: 'sales@erp.com', color: '#d97706' }
              ].map((role) => (
                <button
                  key={role.email}
                  onClick={() => autofillRole(role.email)}
                  type="button"
                  className="btn btn-secondary"
                  style={{
                    fontSize: '0.72rem',
                    padding: '0.35rem 0.6rem',
                    justifyContent: 'flex-start',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-secondary)',
                    transition: 'all 0.2s',
                  }}
                  disabled={vaultState !== 'locked'}
                >
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: role.color,
                      marginRight: '0.4rem',
                      display: 'inline-block'
                    }}
                  />
                  <strong>{role.label}</strong>
                  <span style={{ color: 'var(--text-muted)', marginLeft: 'auto', fontSize: '0.65rem' }}>{role.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
