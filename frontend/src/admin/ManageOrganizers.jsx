// src/admin/ManageOrganizers.jsx - FINAL FIX FOR EVENT SEARCH

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import './ManageOrganizers.css'; 

// Custom Hook to fetch ALL events once (for client-side event name search)
const useAllEvents = () => {
    const [events, setEvents] = useState([]);
    const [eventsLoading, setEventsLoading] = useState(true);
    const API_URL = 'http://localhost:5000';
    const token = localStorage.getItem('token');

    useEffect(() => {
        const fetchEvents = async () => {
            if (!token) return;
            try {
                // Calls the new route to get ALL events needed for search indexing
                const response = await axios.get(`${API_URL}/api/admin/organizers/all-events`, { 
                    headers: { Authorization: `Bearer ${token}` },
                });
                
                setEvents(response.data || []);
            } catch (error) {
                console.warn('Could not fetch all events for Admin search filtering:', error.message);
                setEvents([]);
            } finally {
                setEventsLoading(false);
            }
        };
        fetchEvents();
    }, [token]); // Dependency array ensures it runs once on mount or token change

    return { events, eventsLoading };
};


const ManageOrganizers = () => {
    const [organizers, setOrganizers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const navigate = useNavigate();

    const { events, eventsLoading } = useAllEvents();
    const API_URL = 'http://localhost:5000';
    const token = localStorage.getItem('token');

    // --- Data Fetching for Organizers ---
    const fetchOrganizers = async () => {
        setLoading(true);
        if (!token) {
            setLoading(false);
            return;
        }

        try {
            const response = await axios.get(`${API_URL}/api/admin/organizers`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setOrganizers(response.data || []);
        } catch (error) {
            console.error('Failed to fetch organizers:', error.response?.data || error.message);
            toast.error('Failed to load organizers list.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrganizers();
    }, []);


    // --- Search and Filtering Logic (Smart Filtering) ---
    const filteredOrganizers = useMemo(() => {
        const query = searchTerm.toLowerCase().trim();
        if (!query) {
            return organizers;
        }

        // Map events to their organizer_id for efficient lookup
        const organizerEventMap = events.reduce((acc, event) => {
            if (event.name.toLowerCase().includes(query)) {
                acc[event.organizer_id] = true;
            }
            return acc;
        }, {});


        return organizers.filter(organizer => {
            // 1. Check Organizer Name or Email
            const profileMatch = organizer.name.toLowerCase().includes(query) ||
                                 organizer.email.toLowerCase().includes(query);

            if (profileMatch) {
                return true; // Match found on profile data
            }

            // 2. Check Event Name using the pre-computed map
            const eventNameMatch = organizerEventMap[organizer.id] === true;

            return eventNameMatch; 

        });
    }, [organizers, searchTerm, events]);


    // --- Navigation Handler ---
    const handleViewEvents = (organizerId) => {
        navigate(`/admin/organizers/${organizerId}`);
    };
    
    // --- Render ---
    return (
        <div className="organizer-management-container">
            <div className="search-bar-container">
                <input
                    type="text"
                    placeholder="Search by Name, Email, or Event Name..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                />
            </div>
            
            {loading || eventsLoading ? (
                <p>Loading management data...</p>
            ) : filteredOrganizers.length === 0 ? (
                <div className="empty-state-message">
                    <p>No organizers found matching your criteria.</p>
                </div>
            ) : (
                <table className="organizer-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Contact</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredOrganizers.map((organizer) => (
                            <tr key={organizer.id}>
                                <td>{organizer.id}</td>
                                <td>{organizer.name}</td>
                                <td>{organizer.email}</td>
                                <td>{organizer.contact || 'N/A'}</td>
                                <td className="action-cell">
                                    <button 
                                        className="btn-view-events"
                                        onClick={() => handleViewEvents(organizer.id)}
                                    >
                                        View Events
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

export default ManageOrganizers;