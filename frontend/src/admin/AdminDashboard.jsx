// src/admin/AdminDashboard.jsx - FULLY FIXED & OPTIMIZED

import React, { useState, useEffect } from 'react';
import { useNavigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import './AdminDashboard.css';

// Fixed: Typo corrected + proper naming
const adminLinks = [
  { path: 'dashboard', name: 'Dashboard' },
  { path: 'verification', name: 'User Verification Queue' },
  { path: 'organizers', name: 'Manage Organizers' },
  { path: 'complaints', name: 'User Complaints' },
];

const AdminDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Safety: Prevent hydration mismatch
  const [isMounted, setIsMounted] = useState(false);
  const [currentTitle, setCurrentTitle] = useState('Loading...');

  // 1. Mark as mounted after first render
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // 2. Update title based on current route
  useEffect(() => {
    if (!isMounted) return;

    const pathname = location.pathname;

    // Helper: Check if path includes admin base
    const isAdminPath = (segment) => pathname.includes(`/admin/${segment}`);

    const currentLink = adminLinks.find(link => {
      const fullPath = `/admin/${link.path}`;
      return pathname === fullPath || pathname.startsWith(`${fullPath}/`);
    });

    if (currentLink) {
      setCurrentTitle(currentLink.name);
    } else if (pathname === '/admin' || pathname === '/admin/') {
      setCurrentTitle('Dashboard Overview');
    } else if (isAdminPath('organizers') && pathname.split('/').length > 3) {
      setCurrentTitle('Organizer Events Detail');
    } else {
      setCurrentTitle('Admin Panel');
    }
  }, [isMounted, location.pathname]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    toast.info('Admin session logged out.');
    navigate('/admin/login');
  };

  // Active class helper
  const getLinkClass = ({ isActive }) =>
    `nav-link ${isActive ? 'active' : ''}`;

  // Prevent render until mounted
  if (!isMounted) {
    return (
      <div className="admin-layout" style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: '#f8f9fa'
      }}>
        <h1 style={{ color: '#555', fontWeight: '500' }}>
          Initializing Admin Panel...
        </h1>
      </div>
    );
  }

  return (
    <div className="admin-layout">

      {/* ==================== SIDEBAR ==================== */}
      <aside className="admin-sidebar">
        <div className="sidebar-header">
          <h2>Admin Portal</h2>
         
        </div>

        <nav className="sidebar-nav">
          {adminLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={getLinkClass}
              end // Critical: Prevents partial matching
            >
              {link.name}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button onClick={handleLogout} className="logout-btn">
            <i className="fas fa-sign-out-alt"></i> Logout
          </button>
        </div>
      </aside>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="admin-main-content">
        <header className="admin-header">
          <h1>{currentTitle}</h1>
        </header>

        <div className="admin-page-content">
          <Outlet /> {/* Child routes render here */}
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;