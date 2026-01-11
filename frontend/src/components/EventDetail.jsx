import { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import { format } from 'date-fns';
import './EventDetail.css';
import Navbar from './navbar';

const SeatMapDisplay = ({ venueId, selectedScreenId }) => {
    const [seatMaps, setSeatMaps] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const token = localStorage.getItem('token');

    useEffect(() => {
        const fetchSeatMaps = async () => {
            if (!venueId) {
                setLoading(false);
                return;
            }
            try {
                const { data } = await axios.get(`http://localhost:5000/api/screens/${venueId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setSeatMaps(data || []);
            } catch (err) {
                const errorMsg = err.response?.data?.error || err.message;
                setError(errorMsg);
                toast.error(`Failed to fetch seat maps: ${errorMsg}`);
            } finally {
                setLoading(false);
            }
        };
        fetchSeatMaps();
    }, [venueId, token]);

    if (loading) return <p>Loading seat maps...</p>;
    if (error) return <p>Error: {error}</p>;
    if (!selectedScreenId) return <p>No screen assigned to this schedule.</p>;

    const selectedScreen = seatMaps.find(s => s.id === selectedScreenId);

    if (!selectedScreen) return <p>Layout for the assigned screen could not be found.</p>;

    return (
        <div className="seat-map-container">
            <h4>Screen {selectedScreen.screen_number} Layout</h4>
            {selectedScreen.layout && selectedScreen.layout.zones ? (
                selectedScreen.layout.zones.map((zone, zoneIndex) => {
                    const seatsByRow = zone.seats.reduce((acc, seat) => {
                        const row = seat.row || 0;
                        if (!acc[row]) acc[row] = [];
                        acc[row].push(seat);
                        return acc;
                    }, {});
                    const sortedRows = Object.keys(seatsByRow).sort((a, b) => Number(a) - Number(b));
                    return (
                        <div key={zoneIndex} style={{ marginBottom: '20px' }}>
                            <h5>{zone.name}</h5>
                            {sortedRows.map(row => (
                                <div key={row} className="seat-row">
                                    {seatsByRow[row].sort((a, b) => a.seatNumber - b.seatNumber).map((seat, idx) => (
                                        <div key={idx} className={`seat ${seat.status === 'available' ? 'available' : 'booked'}`}>
                                            {seat.id}
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    );
                })
            ) : (
                <p>No layout defined for this screen.</p>
            )}
        </div>
    );
};


const EventDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [event, setEvent] = useState(null);
    const [venue, setVenue] = useState(null);
    const [schedules, setSchedules] = useState([]);
    const [shows, setShows] = useState([]);
    const [prices, setPrices] = useState([]);
    const [screenNos, setScreenNos] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const token = localStorage.getItem('token');

    useEffect(() => {
        const fetchEvent = async () => {
            if (!token) {
                navigate('/login');
                return;
            }
            try {
                const eventRes = await axios.get(`http://localhost:5000/api/events/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setEvent(eventRes.data);

                if (eventRes.data.venue_id) {
                    const venueRes = await axios.get('http://localhost:5000/api/venues/my-venues', {
                        headers: { Authorization: `Bearer ${token}` },
                    });
                    setVenue(venueRes.data.find(v => v.id === eventRes.data.venue_id));
                }

                const schedRes = await axios.get(`http://localhost:5000/api/schedules/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setSchedules(schedRes.data || []);

                const allShows = [], allPrices = [], screenNosTemp = {};
                for (const schedule of schedRes.data) {
                    if (schedule.screen_id) {
                        try {
                            const screenRes = await axios.get(`http://localhost:5000/api/screens/id/${schedule.screen_id}`, { headers: { Authorization: `Bearer ${token}` } });
                            screenNosTemp[schedule.id] = screenRes.data.screen_number || 'Unknown';
                        } catch { screenNosTemp[schedule.id] = 'Unknown'; }
                    }
                    const showsRes = await axios.get(`http://localhost:5000/api/shows/${schedule.id}`, { headers: { Authorization: `Bearer ${token}` } });
                    allShows.push(...showsRes.data.map(show => ({ ...show, scheduleId: schedule.id })));
                    for (const show of showsRes.data) {
                        const pricesRes = await axios.get(`http://localhost:5000/api/prices/${show.id}`, { headers: { Authorization: `Bearer ${token}` } });
                        allPrices.push(...pricesRes.data.map(price => ({ ...price, showId: show.id })));
                    }
                }
                setShows(allShows); setPrices(allPrices); setScreenNos(screenNosTemp);
            } catch (err) {
                const errorMsg = err.response?.data?.error || err.message;
                setError(errorMsg);
                toast.error(`Failed to fetch event details: ${errorMsg}`);
            } finally {
                setLoading(false);
            }
        };
        fetchEvent();
    }, [id, token, navigate]);

    const handleDelete = async () => {
        const result = await Swal.fire({
            title: 'Are you sure?',
            text: "This will delete the event and all associated data. You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Yes, delete it!',
        });
        if (result.isConfirmed) {
            try {
                await axios.delete(`http://localhost:5000/api/events/${id}/delete`, { headers: { Authorization: `Bearer ${token}` } });
                Swal.fire('Deleted!', 'Your event has been deleted.', 'success');
                navigate('/events/my-events');
            } catch (err) {
                const errorMsg = err.response?.data?.error || 'Failed to delete event';
                toast.error(errorMsg);
                Swal.fire('Error', errorMsg, 'error');
            }
        }
    };

    const handleAddVenue = () => navigate('/events/select-venue', { state: { eventId: id } });
    const handleAddSchedule = () => navigate('/events/schedule-setup', { state: { eventId: id, venueId: event.venue_id } });
    const handleAddPricing = (scheduleId, screenId) => navigate('/events/price-setup', { state: { eventId: id, scheduleId, screenId } });

    if (loading) return <div className="bg"><p>Loading event details...</p></div>;
    if (error) return <div className="bg"><p>Error: {error}</p></div>;
    if (!event) return <div className="bg"><p>No event data available.</p></div>;

    return (
        <div className='bg'>
            <Navbar />
            <div className="ce-top ce-top-img2">
                <h2>Event Management</h2>
            </div>

            <div className="event-detail-container">
                <header className="event-header">
                    {event.image && (
                        <div className="event-poster">
                            <img src={event.image} alt={event.name} />
                        </div>
                    )}
                    <div className="event-header-info">
                        <h2>{event.name}</h2>
                        <p>{venue ? `${venue.name}, ${venue.city}` : 'No venue assigned'}</p>
                    </div>
                </header>

                <main className="event-detail-content">
                    <div className="detail-group">
                        <label>Event Name</label>
                        <div className="detail-value">{event.name}</div>
                    </div>
                    <div className="detail-group">
                        <label>Description</label>
                        <div className="detail-value">{event.description || 'No description provided.'}</div>
                    </div>
                    <div className="detail-group">
                        <label>Category</label>
                        <div className="detail-value">{event.category}</div>
                    </div>

                    <div className="action-buttons">
                        <button className="btn btn-danger" onClick={handleDelete}>Delete Event</button>
                        <button className="btn btn-primary" onClick={() => navigate(`/events/${id}/edit`)}>Edit Event</button>
                    </div>
                </main>
            </div>

            <div className="additional-details-container">
                {!venue && (
                    <div className="section-card">
                        <button className="btn btn-secondary" onClick={handleAddVenue}>Add Venue</button>
                    </div>
                )}
                {venue && (
                    <div className="section-card">
                        <h3>Venue & Layout</h3>
                        <SeatMapDisplay venueId={venue.id} selectedScreenId={schedules[0]?.screen_id} />
                    </div>
                )}

                <div className="section-card">
                    <h3>Schedules & Pricing</h3>
                    {schedules.length > 0 ? (
                        schedules.map((schedule) => (
                            <div key={schedule.id} className="schedule-item">
                                <p><strong>Screen:</strong> {screenNos[schedule.id] || 'N/A'}</p>
                                <p><strong>Dates:</strong> {format(new Date(schedule.start_date), 'MMM d')} - {format(new Date(schedule.end_date), 'MMM d, yyyy')}</p>
                                {shows.filter(show => show.scheduleId === schedule.id).map(show => (
                                    <div key={show.id} className="show-item">
                                        <p><strong>Show Time:</strong> {show.start_time} - {show.end_time} {show.am_pm}</p>
                                        <div className="price-list">
                                            {prices.filter(price => price.showId === show.id).length > 0 ? (
                                                prices.filter(p => p.showId === show.id).map(p => <p key={p.id}>{p.seat_type}: ${p.price}</p>)
                                            ) : (
                                                <button className="btn btn-secondary" onClick={() => handleAddPricing(schedule.id, schedule.screen_id)}>Add Pricing</button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ))
                    ) : (
                        <p>No schedules added yet.</p>
                    )}
                    {venue && <button className="btn btn-secondary" onClick={handleAddSchedule}>Add Schedule</button>}
                </div>
            </div>
        </div>
    );
};

export default EventDetail;