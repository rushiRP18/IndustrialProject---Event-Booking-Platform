// src/admin/OrganizerEvents.jsx - FINAL VERSION WITH MODAL

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import './ManageOrganizers.css'; // Reusing the general organizer CSS
import './OrganizerEvents.css'; // Specific styles for this component

// Helper component for displaying event details in a modal
const EventDetailModal = ({ event, onClose }) => {
    if (!event) return null;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content large-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>{event.name} ({event.category.toUpperCase()})</h2>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>
                
                <div className="modal-body">
                    <p className="event-description"><strong>Description:</strong> {event.description}</p>
                    
                    {event.image && (
                        <div className="event-image-container">
                            <img src={event.image} alt={event.name} className="event-modal-image" />
                        </div>
                    )}

                    <div className="detail-section">
                        <h3>Venue Details</h3>
                        {event.venue ? (
                            <p><strong>Name:</strong> {event.venue.name} | <strong>Address:</strong> {event.venue.address}</p>
                        ) : (
                            <p>No venue assigned yet.</p>
                        )}
                    </div>

                    <div className="detail-section">
                        <h3>Schedule & Pricing</h3>
                        {(event.schedule && event.schedule.length > 0) ? (
                            event.schedule.map((schedule, schIndex) => (
                                <div key={schIndex} className="schedule-block">
                                    <h4>Schedule {schIndex + 1}</h4>
                                    <p>Screen: {schedule.screen?.screen_number || 'N/A'}</p>
                                    <p>Dates: {new Date(schedule.start_date).toLocaleDateString()} to {new Date(schedule.end_date).toLocaleDateString()}</p>
                                    
                                    <div className="shows-list">
                                        {schedule.shows.map((show, showIndex) => (
                                            <div key={showIndex} className="show-time-card">
                                                <strong>{show.start_time} {show.am_pm}</strong>
                                                <ul className="price-list">
                                                    {show.prices.map((price, priceIndex) => (
                                                        <li key={priceIndex}>
                                                            {price.seat_type}: ₹{price.price}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p>No schedule or pricing setup found.</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};


const OrganizerEvents = () => {
    const { organizerId } = useParams(); // Get the ID from the URL: /admin/organizers/:organizerId
    const navigate = useNavigate();
    
    const [organizerData, setOrganizerData] = useState(null);
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    // State for the modal window
    const [selectedEventDetails, setSelectedEventDetails] = useState(null);

    const API_URL = 'http://localhost:5000';
    const token = localStorage.getItem('token');

    // --- Data Fetching ---
    const fetchOrganizerDetails = async () => {
        setLoading(true);
        setError(null);
        
        try {
            const response = await axios.get(`${API_URL}/api/admin/organizers/${organizerId}/events`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            
            // NOTE: Removed created_at reference
            setOrganizerData(response.data.organizer);
            setEvents(response.data.events);

        } catch (err) {
            console.error('Failed to fetch organizer details:', err.response?.data || err.message);
            setError(err.response?.data?.error || 'Failed to load organizer data.');
            toast.error('Error: Could not load organizer details.');
        } finally {
            setLoading(false);
        }
    };

    // --- Modal Logic ---
    const handleViewEvent = async (eventId) => {
        try {
            const response = await axios.get(`${API_URL}/api/admin/events/${eventId}/details`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setSelectedEventDetails(response.data);
        } catch (err) {
            console.error('Failed to fetch event details:', err.response?.data || err.message);
            toast.error('Failed to fetch full event details.');
        }
    };

    // --- Event Removal Logic ---
    const handleRemoveEvent = async (eventId, eventName) => {
        const result = await Swal.fire({
            title: `Remove Event: ${eventName}?`,
            text: "This action is permanent and will delete the event and all associated data (schedules, prices).",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc3545',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'Yes, Delete it'
        });

        if (result.isConfirmed) {
            try {
                // CRITICAL FIX: Calling ONLY the NEW Admin-specific delete route
                await axios.delete(`${API_URL}/api/admin/events/${eventId}/delete`, {
                    headers: { Authorization: `Bearer ${token}` },
                });

                // Success Toast
                toast.success(`Event "${eventName}" successfully removed by Admin.`, { autoClose: 3000 });
                
                // Refresh the events list after deletion
                setEvents(prevEvents => prevEvents.filter(e => e.id !== eventId));

            } catch (err) {
                // Only show a generic failure message if the Admin delete failed
                console.error('Deletion failed:', err.response?.data || err.message);
                toast.error('Deletion failed: Access Denied or Event Not Found.');
            }
        }
        // NOTE: No duplicate code follows here.
    };

    useEffect(() => {
        if (organizerId) {
            fetchOrganizerDetails();
        }
    }, [organizerId]);


    if (loading) {
        return <div className="organizer-management-container"><p>Loading organizer data...</p></div>;
    }

    if (error) {
        return <div className="organizer-management-container"><p style={{color: 'red'}}>{error}</p></div>;
    }

    return (
        <div className="organizer-management-container">
            <button className="btn-back" onClick={() => navigate('/admin/organizers')}>
                Back to Organizers List
            </button>
            
            <div className="organizer-profile-card">
                <h2>{organizerData.name}'s Profile</h2>
                <div className="profile-details">
                    <p><strong>Role:</strong> ORGANIZER</p>
                    <p><strong>Email:</strong> {organizerData.email}</p>
                    <p><strong>Contact:</strong> {organizerData.contact || 'N/A'}</p>
                </div>
            </div>

            <h3 className="event-list-header">Events Managed by {organizerData.name} ({events.length})</h3>

            {events.length === 0 ? (
                <div className="empty-state-message">
                    <p>This organizer has not created any events yet.</p>
                </div>
            ) : (
                <table className="organizer-table">
                    <thead>
                        <tr>
                            <th>Event ID</th>
                            <th>Name</th>
                            <th>Category</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {events.map((event) => (
                            <tr key={event.id}>
                                <td>{event.id}</td>
                                <td>{event.name}</td>
                                <td>{event.category.toUpperCase()}</td>
                                <td className="action-cell">
                                    <button 
                                        className="btn-view-events" 
                                        onClick={() => handleViewEvent(event.id)}
                                        style={{ marginRight: '8px' }}
                                    >
                                        View Event
                                    </button>
                                    <button 
                                        className="btn-reject" 
                                        onClick={() => handleRemoveEvent(event.id, event.name)}
                                    >
                                        Remove 
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            {/* Render Modal */}
            <EventDetailModal 
                event={selectedEventDetails} 
                onClose={() => setSelectedEventDetails(null)} 
            />
        </div>
    );
};

export default OrganizerEvents;