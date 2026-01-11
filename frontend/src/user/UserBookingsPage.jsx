import React, { useState, useEffect } from 'react';
import QRCode from 'react-qr-code'; // <--- CORRECT DEFAULT IMPORT FOR 'react-qr-code'
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { jwtDecode } from 'jwt-decode';
import NavbarUser from '../components/NavbarUser';
import './UserBookingsPage.css';
import {
  FiCheckCircle,
  FiClock,
  FiCalendar,
  FiMapPin,
  FiDollarSign,
  FiStar,
  FiPrinter, // <-- Required for the print button
} from 'react-icons/fi';

const UserBookingsPage = () => {
  const [bookings, setBookings] = useState([]);
  const [filteredBookings, setFilteredBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // all / upcoming / completed
  const [hoveredRatings, setHoveredRatings] = useState({}); // per-booking hover

  const token = localStorage.getItem('token');
  const navigate = useNavigate();

  // ---- Decode user id once (safe) ----
  let currentUserId = null;
  try {
    if (token) currentUserId = jwtDecode(token).id;
  } catch (e) {
    console.warn('Invalid token – will redirect to login');
  }

  /* ---------- FETCH BOOKINGS ---------- */
  useEffect(() => {
    if (!token || !currentUserId) {
      toast.error('Please log in to view bookings');
      navigate('/login');
      return;
    }

    const fetchBookings = async () => {
      try {
        const res = await axios.get('http://localhost:5000/api/users/bookings', {
          headers: { Authorization: `Bearer ${token}` },
        });

        // ---- Attach the rating the current user gave (if any) ----
        const enriched = res.data.map(b => ({
          ...b,
          userRating:
            b.ratings?.find(r => r.user_id === currentUserId)?.rating || 0,
        }));

        setBookings(enriched);
      } catch (err) {
        console.error('Fetch bookings error:', err);
        setError('Failed to load bookings. Please try again.');
        toast.error(err.response?.data?.error || 'Failed to load bookings');
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [token, currentUserId, navigate]);

  /* ---------- FILTER LOGIC ---------- */
  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const filtered = bookings.filter(booking => {
      const showDate = new Date(booking.show_date);
      showDate.setHours(0, 0, 0, 0);

      const isCompleted = booking.status?.toLowerCase() === 'completed';
      const isPast = showDate < today;

      if (filter === 'completed') return isCompleted || isPast;
      if (filter === 'upcoming') return !isCompleted && showDate >= today;
      return true;
    });

    setFilteredBookings(filtered);
  }, [bookings, filter]);

  /* ---------- STATUS ICON ---------- */
  const getStatusInfo = booking => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const showDate = new Date(booking.show_date);
    showDate.setHours(0, 0, 0, 0);

    const isCompleted = booking.status?.toLowerCase() === 'completed';
    const isPast = showDate < today;

    return isCompleted || isPast
      ? {
          icon: <FiCheckCircle className="status-icon completed" />,
          label: 'Completed',
          className: 'completed',
        }
      : {
          icon: <FiClock className="status-icon pending" />,
          label: 'Upcoming',
          className: 'pending',
        };
  };

  /* ---------- SUBMIT RATING ---------- */
  const handleRating = async (bookingId, eventId, rating) => {
    try {
      await axios.post(
        'http://localhost:5000/api/users/ratings',
        { bookingId, eventId, rating },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success('Rated successfully!');

      // Refetch to get fresh avg + your rating
      const res = await axios.get('http://localhost:5000/api/users/bookings', {
        headers: { Authorization: `Bearer ${token}` },
      });

      const enriched = res.data.map(b => ({
        ...b,
        userRating:
          b.ratings?.find(r => r.user_id === currentUserId)?.rating || 0,
      }));

      setBookings(enriched);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to rate');
    }
  };

  /* ---------- UI ---------- */
  if (loading) return <div className="loading">Loading your bookings...</div>;
  if (error) return <div className="error">{error}</div>;

  return (
    <div className="user-bookings-page">
      <NavbarUser />

      <div className="page-header">
        <h1>My Bookings</h1>

        <div className="filter-dropdown">
          <label htmlFor="booking-filter">Filter: </label>
          <select
            id="booking-filter"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Bookings</option>
            <option value="upcoming">Upcoming</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      <hr />

      {filteredBookings.length === 0 ? (
        <div className="no-bookings">
          <h2>
            {filter === 'all'
              ? 'No bookings found. Book your first ticket today!'
              : `No ${filter === 'upcoming' ? 'upcoming' : 'completed'} bookings found.`}
          </h2>
          <button
            onClick={() => navigate('/user/dashboard')}
            className="btn-primary"
          >
            Back to Dashboard
          </button>
        </div>
      ) : (
        <div className="bookings-list">
          {filteredBookings.map(booking => {
            // Critical check for minimum required data to prevent crashes
            if (!booking.event || !booking.venue || !booking.show) {
              console.warn('Skipping incomplete booking:', booking.id);
              return null; // Skip rendering broken/incomplete bookings
            }
            
            const status = getStatusInfo(booking);

            return (
              <div key={booking.id} className="booking-card">
                {/* Status badge */}
                <div className={`status-badge ${status.className}`}>
                  {status.icon}
                  <span>{status.label}</span>
                </div>

                {/* Event image */}
                {booking.event?.image && (
                  <img
                    src={booking.event.image}
                    alt={booking.event.name}
                    className="booking-image"
                  />
                )}

                <div className="booking-details">
                  <h3>{booking.event?.name}</h3>

                  {/* Average rating */}
                  {booking.event?.avgRating > 0 && (
                    <div className="avg-rating">
                      <FiStar className="filled" />
                      <span>
                        {booking.event.avgRating} (
                        {booking.event.ratingCount} ratings)
                      </span>
                    </div>
                  )}

                  {/* Basic info */}
                  <div className="info-row">
                    <FiCalendar className="info-icon" />
                    <span>
                      {new Date(booking.show_date).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="info-row">
                    <FiMapPin className="info-icon" />
                    <span>
                      {booking.venue.name}, {booking.venue.address || 'TBD'}
                    </span>
                  </div>

                  <div className="info-row">
                    <FiClock className="info-icon" />
                    <span>
                      {booking.show.start_time} - {booking.show.end_time}{' '}
                      {booking.show.am_pm}
                    </span>
                  </div>

                  {/* Seats */}
                  <div className="seats-info">
                    <h4>Seats Booked:</h4>
                    <ul>
                      {booking.seats?.map(seat => (
                        <li key={seat.id}>
                          {seat.seat_type} <strong>{seat.seat_id}</strong> - ₹
                          {seat.price}
                        </li>
                      ))}
                    </ul>

                    <div className="summary-row">
                      <FiDollarSign className="info-icon" />
                      <span>
                        <strong>Total:</strong> ₹{booking.total_amount} (
                        {booking.num_tickets} tickets)
                      </span>
                    </div>
                  </div>

                  {/* ---------- RATING SECTION ---------- */}
                  {status.className === 'completed' && (
                    <div className="rating-section">
                      <p>Rate this event:</p>

                      <div className="star-rating">
                        {[1, 2, 3, 4, 5].map(star => (
                          <FiStar
                            key={star}
                            className={`star ${
                              (booking.userRating >= star) ||
                              (hoveredRatings[booking.id] >= star)
                                ? 'filled'
                                : ''
                            }`}
                            onClick={() =>
                              handleRating(booking.id, booking.event.id, star)
                            }
                            onMouseEnter={() =>
                              setHoveredRatings(prev => ({
                                ...prev,
                                [booking.id]: star,
                              }))
                            }
                            onMouseLeave={() =>
                              setHoveredRatings(prev => ({
                                ...prev,
                                [booking.id]: 0,
                              }))
                            }
                          />
                        ))}
                      </div>

                      {/* Show your own rating */}
                      {booking.userRating > 0 && (
                        <p className="your-rating">
                          You rated:{' '}
                          <strong>
                            {booking.userRating} star
                            {booking.userRating > 1 ? 's' : ''}
                          </strong>
                        </p>
                      )}
                    </div>
                  )}
                </div>
                
                {/* ---------- QR CODE AND PRINT SECTION (NEW) ---------- */}
                <div className="ticket-actions">
                    {/* The QR code should only show if the booking ID exists */}
                    {booking.id && (
                        <div className="qr-code-box">
                            <QRCode
                                value={`BOOKING_ID:${booking.id}`} // Unique booking ID is the QR content
                                size={100} // Small size for the card view
                            />
                            <p className="qr-value-text">ID: {booking.id}</p>
                        </div>
                    )}
                    
                    <button 
                        className="btn-print"
                        onClick={() => window.print()} // Triggers the browser print dialog
                    >
                        <FiPrinter className="print-icon" /> Print Ticket
                    </button>
                </div>
                
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default UserBookingsPage;
