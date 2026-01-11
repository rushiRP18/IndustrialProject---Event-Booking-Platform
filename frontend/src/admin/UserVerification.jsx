import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import './UserVerification.css';
import { jwtDecode } from 'jwt-decode';

// State definition for the confirmation modal
const initialState = {
    isOpen: false,
    user: null,
    action: null, // 'approve' or 'reject'
};

const UserVerification = () => {
    const [queue, setQueue] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalState, setModalState] = useState(initialState);

    const API_URL = 'http://localhost:5000';

    // --- Data Fetching ---
    const fetchQueue = async () => {
        setLoading(true);
        const token = localStorage.getItem('token');
        if (!token) return;

        try {
            const response = await axios.get(`${API_URL}/api/admin/verification/queue`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setQueue(response.data || []);
        } catch (error) {
            console.error('Failed to fetch queue:', error.response?.data || error.message);
            toast.error('Failed to load verification queue.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQueue();
    }, []);

    // --- Modal Handlers ---
    const openModal = (user, action) => {
        setModalState({ isOpen: true, user, action });
    };

    const closeModal = () => {
        setModalState(initialState);
    };

    // --- API Action Handler (Approve/Reject) ---
    const handleVerificationAction = async () => {
        if (!modalState.user || !modalState.action) return;

        const { user, action } = modalState;
        const token = localStorage.getItem('token');

        try {
            const response = await axios.post(`${API_URL}/api/admin/verification/action`, {
                action: action,
                userId: user.id,
                name: user.name,
                email: user.email,
                contact: user.contact,
                password_hash: user.password_hash, // Use the hash from the queue table
                role: user.role,
            }, {
                headers: { Authorization: `Bearer ${token}` },
            });

            toast.success(response.data.message);
            // Refresh the queue list and close the modal
            fetchQueue();
            closeModal();

        } catch (error) {
            console.error('Verification Action Failed:', error.response?.data || error.message);
            toast.error('Action failed: ' + (error.response?.data?.error || 'Server Error.'));
        }
    };

    // --- Helper Component: Confirmation Modal ---
    const ConfirmationModal = () => {
        if (!modalState.isOpen) return null;

        const { user, action } = modalState;
        const isApprove = action === 'approve';

        return (
            <div className="modal-overlay">
                <div className="modal-content">
                    <h2 style={{ color: isApprove ? '#28a745' : '#dc3545' }}>
                        {isApprove ? 'Confirm Approval' : 'Confirm Rejection'}
                    </h2>
                    <p>Are you sure you want to **{action.toUpperCase()}** the following user?</p>
                    
                    <div className="user-details">
                        <strong>Name:</strong> {user.name} <br/>
                        <strong>Role:</strong> <span className={`role-${user.role}`}>{user.role.toUpperCase()}</span> <br/>
                        <strong>Email:</strong> {user.email}
                    </div>

                    <div className="modal-actions">
                        <button 
                            className="btn-cancel" 
                            onClick={closeModal}
                        >
                            Cancel
                        </button>
                        <button 
                            className={isApprove ? 'btn-approve' : 'btn-reject'} 
                            onClick={handleVerificationAction}
                        >
                            {isApprove ? 'Yes, Approve' : 'Yes, Reject'}
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    // --- Main Render ---
    return (
        <div className="user-verification-container">
            <h1>User Verification Queue</h1>
            <p>Review and approve new Organizer and standard User registrations.</p>

            <ConfirmationModal />

            {loading ? (
                <p>Loading pending users...</p>
            ) : queue.length === 0 ? (
                <div className="empty-queue-message">
                    <p> All clear! No pending users requiring verification.</p>
                </div>
            ) : (
                <table className="verification-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Contact</th>
                            <th>Queued At</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {queue.map((user) => (
                            <tr key={user.id}>
                                <td>{user.id}</td>
                                <td>{user.name}</td>
                                <td>{user.email}</td>
                                <td>
                                    <span className={`role-tag role-${user.role}`}>
                                        {user.role.toUpperCase()}
                                    </span>
                                </td>
                                <td>{user.contact || 'N/A'}</td>
                                <td>{new Date(user.queued_at).toLocaleString()}</td>
                                <td className="action-buttons">
                                    <button 
                                        className="btn-approve" 
                                        onClick={() => openModal(user, 'approve')}
                                    >
                                        Approve
                                    </button>
                                    <button 
                                        className="btn-reject" 
                                        onClick={() => openModal(user, 'reject')}
                                    >
                                        Reject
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

export default UserVerification;