// src/admin/AdminProtectedRoute.jsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

const AdminProtectedRoute = ({ children }) => {
    const token = localStorage.getItem('token');

    if (!token) {
        // No token, redirect to admin login
        return <Navigate to="/admin/login" replace />;
    }

    try {
        const user = jwtDecode(token);
        const isExpired = user.exp * 1000 < Date.now();

        if (isExpired || user.role !== 'admin') {
            // Token expired or not an admin, redirect to admin login
            localStorage.removeItem('token');
            // If you store full user data: localStorage.removeItem('user');
            return <Navigate to="/admin/login" replace />;
        }

    } catch (error) {
        // Token is invalid, redirect to admin login
        localStorage.removeItem('token');
        return <Navigate to="/admin/login" replace />;
    }

    // Token is valid and role is 'admin', render the child component
    return children;
};

export default AdminProtectedRoute;