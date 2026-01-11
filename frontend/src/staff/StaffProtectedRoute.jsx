import React from 'react';
import { Navigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

const StaffProtectedRoute = ({ children }) => {
    const token = localStorage.getItem('token');

    if (!token) {
        // Not logged in, redirect to staff login
        return <Navigate to="/staff/login" replace />;
    }

    try {
        const user = jwtDecode(token);
        if (user.role !== 'staff') {
            // Logged in but wrong role, redirect to unauthorized or main login
            return <Navigate to="/login" replace />;
        }
        // User is correct role, render the component
        return children;
    } catch (e) {
        // Invalid token, redirect to staff login
        console.error("Token decoding failed:", e);
        return <Navigate to="/staff/login" replace />;
    }
};

export default StaffProtectedRoute;