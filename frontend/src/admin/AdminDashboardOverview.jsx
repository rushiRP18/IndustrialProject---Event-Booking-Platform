// src/admin/AdminDashboardOverview.jsx

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
// NOTE: Reusing the management CSS for basic styling
import './ManageOrganizers.css'; 

const AdminDashboardOverview = () => {
    const [stats, setStats] = useState({ 
        totalEvents: 0, 
        totalUsers: 0, 
        totalOrganizers: 0,
        pendingVerification: 0 
    });
    const [loading, setLoading] = useState(true);
    const API_URL = 'http://localhost:5000';

    const fetchAdminStats = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;

        try {
            // Fetch aggregated stats (assuming /api/admin/stats is created)
            const statsResponse = await axios.get(`${API_URL}/api/admin/stats`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            
            // Fetch pending verification count
            const queueResponse = await axios.get(`${API_URL}/api/admin/verification/queue`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            setStats({
                ...statsResponse.data,
                pendingVerification: queueResponse.data.length || 0,
            });

        } catch (error) {
            console.error('Failed to fetch admin stats:', error.response?.data || error.message);
            // We avoid redirecting here to prevent crashing the whole dashboard layout
            toast.error('Failed to load dashboard statistics.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAdminStats();
    }, []);

    // Inline styling for stat cards (based on ManageOrganizers.css principles)
    const statCardStyle = {
        padding: '20px',
        border: '1px solid #e0e0e0',
        borderRadius: '10px',
        backgroundColor: 'white',
        boxShadow: '0 4px 10px rgba(0, 0, 0, 0.05)',
        textAlign: 'center',
        flexGrow: 1,
        minWidth: '200px',
    };
    const statGridStyle = {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '20px',
        marginTop: '20px',
    };

    return (
        <div className="admin-management-container">
            <h2 style={{ marginBottom: '25px', color: '#333' }}>Platform Summary</h2>
            
            {loading ? (
                <p>Loading key metrics...</p>
            ) : (
                <div style={statGridStyle}>
                    
                    <div style={{...statCardStyle, backgroundColor: '#e9f7ef'}}>
                        <h3 style={{ color: '#000000ff' }}>Pending Verification</h3>
                        <p style={{ fontSize: '2.5em', fontWeight: 'bold', color: '#28a745' }}>
                            {stats.pendingVerification}
                        </p>
                        <p>Items in Queue</p>
                    </div>

                    <div style={statCardStyle}>
                        <h3 style={{ color: '#000000ff' }} >Total Organizers</h3>
                        <p style={{ fontSize: '2.5em', fontWeight: 'bold', color: '#007bff' }}>
                            {stats.totalOrganizers}
                        </p>
                        <p>Verified Accounts</p>
                    </div>

                    <div style={statCardStyle}>
                        <h3 style={{ color: '#000000ff' }}>Total Events</h3>
                        <p style={{ fontSize: '2.5em', fontWeight: 'bold', color: '#ffc107' }}>
                            {stats.totalEvents}
                        </p>
                        <p>Live & Draft Events</p>
                    </div>

                    <div style={statCardStyle}>
                        <h3 style={{ color: '#000000ff' }} >Total Public Users</h3>
                        <p style={{ fontSize: '2.5em', fontWeight: 'bold', color: '#6c757d' }}>
                            {stats.totalUsers}
                        </p>
                        <p>Standard Accounts</p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDashboardOverview;