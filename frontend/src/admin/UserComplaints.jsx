// src/admin/UserComplaints.jsx

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import './ManageOrganizers.css'; // Reusing general management styling
import './UserComplaints.css';

const UserComplaints = () => {
    const [complaints, setComplaints] = useState([]);
    const [loading, setLoading] = useState(true);

    const API_URL = 'http://localhost:5000';
    const token = localStorage.getItem('token');

    const fetchComplaints = async () => {
        setLoading(true);
        try {
            // Calls the new route added to app.js
            const response = await axios.get(`${API_URL}/api/admin/complaints`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setComplaints(response.data || []);
        } catch (error) {
            console.error('Failed to fetch complaints:', error.response?.data || error.message);
            toast.error('Failed to load user complaints list.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchComplaints();
    }, []);

    const handleMarkAsReviewed = (id) => {
       
        setComplaints(prev => prev.filter(c => c.id !== id));
        toast.info(`Complaint ${id} marked as reviewed (removed from view).`);
    };

    if (loading) {
        return <div className="organizer-management-container"><p>Loading complaints...</p></div>;
    }

    return (
        <div className="organizer-management-container">
            <h2>User Complaints & Feedback</h2>
            <p>Total Submissions: {complaints.length}</p>

            {complaints.length === 0 ? (
                <div className="empty-state-message">
                    <p>The queue is empty. No user feedback pending!</p>
                </div>
            ) : (
                <table className="organizer-table">
                    <thead>
                        <tr>
                            <th>User Name</th>
                            <th>User Mail</th>
                            <th>Role</th>
                            <th>Submitted</th>
                            <th style={{ width: '50%' }}>Message</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {complaints.map((c) => (
                            <tr key={c.id}>
                                <td>{c.user?.name || 'N/A'}</td>
                                <td>{c.user.email}</td>
                                <td>
                                    <span className={`role-tag role-${c.user?.role || 'user'}`}>
                                        {(c.user?.role || 'User').toUpperCase()}
                                    </span>
                                </td>
                                <td>{new Date(c.submitted_at).toLocaleString()}</td>
                                <td style={{ whiteSpace: 'pre-wrap' }}>{c.message}</td>
                                <td className="action-cell">
                                    <button 
                                        className="btn-approve" // Reusing btn-approve style for marking reviewed
                                        onClick={() => handleMarkAsReviewed(c.id)}
                                    >
                                        Mark Reviewed
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
};

export default UserComplaints;