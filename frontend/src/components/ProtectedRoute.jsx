// ProtectedRoute.jsx - COMPLETE CODE

import React from 'react';
import { Navigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode'; // <-- CRITICAL IMPORT

const ProtectedRoute = ({ children, requiredRole }) => {
    const token = localStorage.getItem('token');

    if (!token) {
        // 1. Check 1: No token found. User must log in.
        // Redirects to the main login page for organizer/user/admin choice
        return <Navigate to="/login" replace />; 
    }

    try {
        const user = jwtDecode(token);
        const currentTime = Date.now() / 1000; // Current time in seconds

        // 2. Check 2: Token expired
        if (user.exp < currentTime) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            return <Navigate to="/login" replace />; 
        }

        // 3. Check 3: Role validation
        if (user.role !== requiredRole) {
            // If an Admin token tries to access a route requiring 'organizer', deny access.
            
            // Optional: Redirect the user to their appropriate dashboard if they have a valid token
            if (user.role === 'admin') {
                return <Navigate to="/admin/verification" replace />;
            }
            if (user.role === 'user') {
                return <Navigate to="/user/dashboard" replace />;
            }
            // If none match, deny access and force re-login
            localStorage.removeItem('token');
            return <Navigate to="/login" replace />;
        }

    } catch (error) {
        // Token is invalid/corrupted (e.g., failed to decode)
        console.error("Token decoding failed:", error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        return <Navigate to="/login" replace />;
    }

    // All checks passed: Render the protected component
    return children;
};

export default ProtectedRoute;