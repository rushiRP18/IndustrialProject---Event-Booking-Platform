import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import './EditEvent.css';
import Navbar from './navbar';

const EditEvent = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [event, setEvent] = useState(null);
    const [venues, setVenues] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState('details');
    const token = localStorage.getItem('token');
    const seatTypes = ['gold', 'platinum', 'silver'];

    useEffect(() => {
        const fetchEventAndVenues = async () => {
            if (!token) {
                navigate('/login');
                return;
            }
            try {
                const eventRes = await axios.get(`http://localhost:5000/api/events/${id}`, { headers: { Authorization: `Bearer ${token}` } });
                const eventData = eventRes.data;

                const venueRes = await axios.get('http://localhost:5000/api/venues/my-venues', { headers: { Authorization: `Bearer ${token}` } });
                setVenues(venueRes.data || []);

                const schedRes = await axios.get(`http://localhost:5000/api/schedules/${id}`, { headers: { Authorization: `Bearer ${token}` } });
                const schedules = await Promise.all(
                    (schedRes.data || []).map(async (schedule) => {
                        const showsRes = await axios.get(`http://localhost:5000/api/shows/${schedule.id}`, { headers: { Authorization: `Bearer ${token}` } });
                        const shows = await Promise.all(
                            (showsRes.data || []).map(async (show) => {
                                const pricesRes = await axios.get(`http://localhost:5000/api/prices/${show.id}`, { headers: { Authorization: `Bearer ${token}` } });
                                return {
                                    ...show,
                                    prices: (pricesRes.data || []).map(p => ({ ...p, price: parseInt(p.price) || 0 })),
                                };
                            })
                        );
                        return { ...schedule, shows };
                    })
                );

                setEvent({
                    name: eventData.name,
                    description: eventData.description || '',
                    category: eventData.category || 'movie',
                    venue_id: eventData.venue_id || '',
                    schedules,
                });
            } catch (err) {
                setError(err.response?.data?.error || err.message);
                toast.error(`Failed to fetch event details`);
            } finally {
                setLoading(false);
            }
        };
        fetchEventAndVenues();
    }, [id, token, navigate]);

    // --- STATE UPDATE HANDLERS ---
    const handleEventChange = (field, value) => setEvent(prev => ({ ...prev, [field]: value }));
    const handleScheduleChange = (index, field, value) => {
        const newSchedules = JSON.parse(JSON.stringify(event.schedules));
        newSchedules[index][field] = value;
        if (event.category !== 'movie' && field === 'start_date') {
            newSchedules[index]['end_date'] = value;
        }
        setEvent(prev => ({ ...prev, schedules: newSchedules }));
    };
    const handleShowChange = (schedIdx, showIdx, field, value) => {
        const newSchedules = JSON.parse(JSON.stringify(event.schedules));
        newSchedules[schedIdx].shows[showIdx][field] = value;
        setEvent(prev => ({ ...prev, schedules: newSchedules }));
    };
    const handlePriceChange = (schedIdx, showIdx, priceIdx, field, value) => {
        const newSchedules = JSON.parse(JSON.stringify(event.schedules));
        const priceValue = field === 'price' ? (parseInt(value) || 0) : value;
        newSchedules[schedIdx].shows[showIdx].prices[priceIdx][field] = priceValue;
        setEvent(prev => ({ ...prev, schedules: newSchedules }));
    };
    const addPrice = (scheduleIndex, showIndex) => {
        const newSchedules = JSON.parse(JSON.stringify(event.schedules));
        newSchedules[scheduleIndex].shows[showIndex].prices.push({ seat_type: seatTypes[0], price: 0, id: null });
        setEvent(prev => ({ ...prev, schedules: newSchedules }));
    };
    const removePrice = (scheduleIndex, showIndex, priceIndex) => {
        const newSchedules = JSON.parse(JSON.stringify(event.schedules));
        newSchedules[scheduleIndex].shows[showIndex].prices.splice(priceIndex, 1);
        setEvent(prev => ({ ...prev, schedules: newSchedules }));
    };

    // --- SUBMIT HANDLER ---
    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Update Event Details
            const formData = new FormData();
            formData.append('name', event.name);
            formData.append('description', event.description);
            formData.append('category', event.category);
            if (event.venue_id) formData.append('venue_id', event.venue_id);
            await axios.put(`http://localhost:5000/api/events/${id}/update`, formData, { headers: { Authorization: `Bearer ${token}` } });

            // Loop through and update schedules, shows, and prices individually
            for (const schedule of event.schedules) {
                if (schedule.id) {
                    await axios.put(`http://localhost:5000/api/schedules/${schedule.id}`, { start_date: schedule.start_date, end_date: schedule.end_date }, { headers: { Authorization: `Bearer ${token}` } });

                    for (const show of schedule.shows) {
                        if (show.id) {
                            await axios.put(`http://localhost:5000/api/shows/${show.id}`, { start_time: show.start_time, end_time: show.end_time, am_pm: show.am_pm }, { headers: { Authorization: `Bearer ${token}` } });
                            
                            for (const price of show.prices) {
                                const pricePayload = {
                                    show_id: show.id,
                                    seat_type: price.seat_type,
                                    price: parseInt(price.price),
                                };
                                if (price.id) {
                                    // Update existing price
                                    await axios.put(`http://localhost:5000/api/prices/${price.id}`, { price: pricePayload.price }, { headers: { Authorization: `Bearer ${token}` } });
                                } else {
                                    // Create new price
                                    await axios.post('http://localhost:5000/api/prices', pricePayload, { headers: { Authorization: `Bearer ${token}` } });
                                }
                            }
                        }
                    }
                }
            }
            toast.success('Event updated successfully');
            navigate(`/events/${id}`);
        } catch (err) {
            toast.error(`Update failed: ${err.response?.data?.error || err.message}`);
        }
    };

    if (loading) return <div className="bg"><p style={{color: 'white', textAlign: 'center'}}>Loading editor...</p></div>;
    if (error) return <div className="bg"><p style={{color: 'red', textAlign: 'center'}}>Error: {error}</p></div>;
    if (!event) return null;

    return (
        <div className="bg">
            <Navbar />
            <div className="ce-top">
                <h2>Edit Your Event</h2>
            </div>
            <div className="edit-event-container">
                <header className="edit-event-header">
                    <h2>Edit: {event.name}</h2>
                </header>
                
                <nav className="tab-navigation">
                    <button type="button" className={`tab-btn ${activeTab === 'details' ? 'active' : ''}`} onClick={() => setActiveTab('details')}>Details</button>
                    <button type="button" className={`tab-btn ${activeTab === 'schedules' ? 'active' : ''}`} onClick={() => setActiveTab('schedules')}>Schedules</button>
                    <button type="button" className={`tab-btn ${activeTab === 'pricing' ? 'active' : ''}`} onClick={() => setActiveTab('pricing')}>Pricing</button>
                </nav>

                <form onSubmit={handleSubmit}>
                    <div className="tab-content">
                        {activeTab === 'details' && (
                            <div>
                                <div className="form-group"><label>Event Name</label><input value={event.name} onChange={(e) => handleEventChange('name', e.target.value)} required /></div>
                                <div className="form-group"><label>Description</label><textarea value={event.description} onChange={(e) => handleEventChange('description', e.target.value)} /></div>
                                <div className="form-group">
                                    <label>Category</label>
                                    <select value={event.category} onChange={(e) => handleEventChange('category', e.target.value)}>
                                        <option value="movie">Movie</option><option value="concert">Concert</option><option value="play">Play</option><option value="sports">Sports</option><option value="other">Other</option>
                                    </select>
                                </div>
                            </div>
                        )}
                        {activeTab === 'schedules' && (
                            <div>
                                {event.schedules.map((schedule, schedIdx) => (
                                    <div key={schedule.id || schedIdx} className="schedule-block">
                                        <h4>Schedule {schedIdx + 1}</h4>
                                        <div className="form-group">
                                            <label>{event.category === 'movie' ? 'Start Date' : 'Event Date'}</label>
                                            <input type="date" value={schedule.start_date ? format(new Date(schedule.start_date), 'yyyy-MM-dd') : ''} onChange={(e) => handleScheduleChange(schedIdx, 'start_date', e.target.value)} required />
                                        </div>
                                        {event.category === 'movie' && (
                                            <div className="form-group">
                                                <label>End Date</label>
                                                <input type="date" value={schedule.end_date ? format(new Date(schedule.end_date), 'yyyy-MM-dd') : ''} onChange={(e) => handleScheduleChange(schedIdx, 'end_date', e.target.value)} required />
                                            </div>
                                        )}
                                        {schedule.shows.map((show, showIdx) => (
                                            <div key={show.id || showIdx} className="show-block">
                                                <h5>Show Time {showIdx + 1}</h5>
                                                <div className="form-group"><label>Start Time</label><input value={show.start_time || ''} onChange={(e) => handleShowChange(schedIdx, showIdx, 'start_time', e.target.value)} /></div>
                                                <div className="form-group"><label>End Time</label><input value={show.end_time || ''} onChange={(e) => handleShowChange(schedIdx, showIdx, 'end_time', e.target.value)} /></div>
                                                <div className="form-group"><label>AM/PM</label><select value={show.am_pm || 'PM'} onChange={(e) => handleShowChange(schedIdx, showIdx, 'am_pm', e.target.value)}><option value="AM">AM</option><option value="PM">PM</option></select></div>
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        )}
                        {activeTab === 'pricing' && (
                            <div>
                                {event.schedules.map((schedule, schedIdx) => (
                                    <div key={schedule.id || schedIdx} className="schedule-block">
                                        <h4>Prices for Schedule {schedIdx + 1}</h4>
                                        {schedule.shows.map((show, showIdx) => (
                                            <div key={show.id || showIdx} className="show-block">
                                                <h5>Show: {show.start_time} {show.am_pm}</h5>
                                                {show.prices.map((price, priceIdx) => (
                                                    <div key={price.id || priceIdx} className="price-item">
                                                        <div className="form-group">
                                                            <label>Seat Type</label>
                                                            <select value={price.seat_type} onChange={(e) => handlePriceChange(schedIdx, showIdx, priceIdx, 'seat_type', e.target.value)} disabled={!!price.id}>
                                                                <option value="">Select Type</option>
                                                                {seatTypes.map(type => <option key={type} value={type}>{type.charAt(0).toUpperCase() + type.slice(1)}</option>)}
                                                            </select>
                                                        </div>
                                                        <div className="form-group">
                                                            <label>Price ($)</label>
                                                            <input type="number" value={price.price} onChange={(e) => handlePriceChange(schedIdx, showIdx, priceIdx, 'price', e.target.value)} min="0" />
                                                        </div>
                                                        {!price.id && <button type="button" className="btn btn-remove" onClick={() => removePrice(schedIdx, showIdx, priceIdx)}>Remove</button>}
                                                    </div>
                                                ))}
                                                <button type="button" className="btn btn-add" onClick={() => addPrice(schedIdx, showIdx)}>Add Price Tier</button>
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="form-actions">
                        <button type="button" className="btn btn-cancel" onClick={() => navigate(`/events/${id}`)}>Cancel</button>
                        <button type="submit" className="btn btn-save">Save Changes</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditEvent;