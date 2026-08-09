import React, { useEffect, useState } from 'react';

export const ThemeToggle: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const stored = localStorage.getItem('theme');
    if (stored === 'light' || stored === 'dark') return stored;
    return 'dark'; // default is dark
  });

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light-theme');
      localStorage.setItem('theme', 'light');
    } else {
      document.documentElement.classList.remove('light-theme');
      localStorage.setItem('theme', 'dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div
      onClick={toggleTheme}
      className={`theme-switch-container ${theme}`}
      style={{ scale: 0.95 }}
      title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
    >
      {/* Moving Dial element */}
      <div className="theme-switch-dial" />

      {/* Cloud SVGs for Light Sky */}
      <div className="theme-switch-clouds">
        <svg width="18" height="10" viewBox="0 0 24 16" fill="#ffffff">
          <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" />
        </svg>
      </div>

      {/* Glowing Stars for Space Dark */}
      <div className="theme-switch-stars">
        <span style={{ fontSize: '7px', color: '#fef08a' }}>★</span>
        <span style={{ fontSize: '4px', color: '#ffffff', opacity: 0.5, marginTop: '3px' }}>★</span>
      </div>
    </div>
  );
};
