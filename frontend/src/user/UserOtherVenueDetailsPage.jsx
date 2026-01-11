// Updated UserOtherVenueDetailsPage.jsx with Razorpay Integration and Dynamic Seat Availability
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import './UserOtherVenueDetailsPage.css';
import NavbarUser from '../components/NavbarUser';

const UserOtherVenueDetailsPage = () => {
  const { category, eventId } = useParams();
  const isMovie = category === 'movie';

  const [event, setEvent] = useState(null);
  const [venueDetails, setVenueDetails] = useState(null);
  const [allVenues, setAllVenues] = useState([]); // merged venues across same movie instances
  const [movieInstanceIds, setMovieInstanceIds] = useState([parseInt(eventId)]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedShow, setSelectedShow] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [venues, setVenues] = useState([]);
  const [hasRzp, setHasRzp] = useState(false); // Track if Razorpay script is loaded
  const [bookedSeats, setBookedSeats] = useState({}); // Dynamic booked seats: key `${scheduleId}-${showId}-${date}`: array of seat_ids

  // ---- date handling ----
  const [selectedDate, setSelectedDate] = useState(''); // YYYY-MM-DD

  const token = localStorage.getItem('token');
  const navigate = useNavigate();

  const today = new Date().toISOString().split('T')[0]; // Current date: '2025-11-25'

  // Dynamic Razorpay script loader
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (hasRzp) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => {
        setHasRzp(true);
        resolve(true);
      };
      script.onerror = () => {
        resolve(false);
      };
      document.body.appendChild(script);
    });
  };

  // Fetch booked seats for a specific show and date
  const fetchBookedSeats = async (scheduleId, showId, date) => {
    try {
      const res = await axios.get(
        `http://localhost:5000/api/users/seat-availability?show_id=${showId}&show_date=${date}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBookedSeats(prev => ({
        ...prev,
        [`${scheduleId}-${showId}-${date}`]: res.data.booked || []
      }));
    } catch (err) {
      console.error('Failed to fetch booked seats:', err);
    }
  };

  /* --------------------------------------------------------------- */
  /* 1. FETCH EVENT + VENUES + FIRST VENUE DETAILS                  */
  /* --------------------------------------------------------------- */
  useEffect(() => {
    const fetchAll = async () => {
      if (!eventId || !token) {
        toast.error('Invalid request');
        navigate('/user/dashboard');
        return;
      }

      try {
        // 1. Event list
        const evRes = await axios.get(
          `http://localhost:5000/api/users/events?category=${category}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const fullEvent = evRes.data.find(e => e.id === parseInt(eventId));
        if (!fullEvent) throw new Error('Event not found');
        setEvent(fullEvent);

        // If this is a movie, detect other event instances with the same normalized name
        let instances = [parseInt(eventId)];
        if (isMovie) {
          const normalize = str => (str || '').toString().trim().toLowerCase();
          instances = evRes.data
            .filter(e => normalize(e.name) === normalize(fullEvent.name))
            .map(e => e.id);
          setMovieInstanceIds(instances.length ? instances : [parseInt(eventId)]);
        } else {
          setMovieInstanceIds([parseInt(eventId)]);
        }

        // 2. Fetch primary event's venues (for the details view)
        const primaryEventId = instances && instances.length ? instances[0] : parseInt(eventId);
        let primaryVenues = [];
        try {
          const pvRes = await axios.get(
            `http://localhost:5000/api/users/events/${primaryEventId}/venues`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          primaryVenues = pvRes.data || [];
        } catch (pvErr) {
          console.warn('Failed to fetch primary event venues:', pvErr?.response || pvErr);
        }
        setVenues(primaryVenues);

        // 2b. Also fetch merged venues across all instances when movie has multiple organizers
        let mergedVenues = [];
        if (isMovie && movieInstanceIds.length > 1) {
          try {
            const allVenuesPromises = movieInstanceIds.map(id =>
              axios.get(`http://localhost:5000/api/users/events/${id}/venues`, {
                headers: { Authorization: `Bearer ${token}` }
              }).then(r => r.data).catch(() => [])
            );
            const venueResponses = await Promise.all(allVenuesPromises);
            const raw = venueResponses.flatMap(r => r || []);
            mergedVenues = Array.from(new Map(raw.map(v => [v.id, v])).values());
          } catch (mergeErr) {
            console.warn('Failed to fetch merged venues:', mergeErr?.response || mergeErr);
            mergedVenues = [];
          }
        }
        setAllVenues(mergedVenues);

        // 3. First venue details: prefer primary event's first venue; if none, fall back to merged venues
        const firstVenueId = (primaryVenues && primaryVenues[0] && primaryVenues[0].id) || (mergedVenues && mergedVenues[0] && mergedVenues[0].id);
        if (!firstVenueId) throw new Error('No venues');

        const dRes = await axios.get(
          `http://localhost:5000/api/users/events/${primaryEventId}/venue/${firstVenueId}/details`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setVenueDetails(dRes.data);

        // ---- AUTO-SET DATE ----
        if (isMovie) {
          // movie → first schedule range
          const firstSch = dRes.data.schedules[0];
          if (firstSch) {
            const start = firstSch.start_date.split('T')[0];
            const effectiveStart = new Date(Math.max(new Date(start), new Date(today))).toISOString().split('T')[0];
            setSelectedDate(effectiveStart);
          }
        } else {
          // non-movie → use schedule date
          const firstSch = dRes.data.schedules[0];
          if (firstSch && firstSch.start_date) {
            const dateStr = firstSch.start_date.split('T')[0];
            setSelectedDate(dateStr);
          }
        }
      } catch (err) {
        console.error(err);
        setError(err.response?.data?.error || err.message || 'Failed to load');
        toast.error(err.response?.data?.error || 'Failed to load event');
      } finally {
        setLoading(false);
      }
      } 

    fetchAll();
  }, [category, eventId, token, navigate, isMovie]);

  /* --------------------------------------------------------------- */
  /* 2. RESET SELECTIONS                                            */
  /* --------------------------------------------------------------- */
  useEffect(() => {
    setSelectedSeats([]);
    setSelectedShow(null);
    setBookedSeats({}); // Reset booked seats on venue change
  }, [venueDetails]);

  /* --------------------------------------------------------------- */
  /* 3. SEAT CLICK                                                  */
  /* --------------------------------------------------------------- */
  const handleSeatClick = (seat, scheduleId, showId, zoneName) => {
    const date = isMovie ? selectedDate : venueDetails?.schedules?.find(s => s.id === scheduleId)?.start_date?.split('T')[0];
    const key = `${scheduleId}-${showId}-${date}`;
    const bookedList = bookedSeats[key] || [];
    const isBooked = bookedList.includes(seat.id);
    const displayStatus = isBooked ? 'booked' : seat.status;

    if (displayStatus !== 'available' || selectedSeats.length >= 10) return;

    const already = selectedSeats.some(s => s.id === seat.id);
    if (already) {
      setSelectedSeats(prev => prev.filter(s => s.id !== seat.id));
    } else {
      setSelectedSeats(prev => [
        ...prev,
        {
          id: seat.id,
          row: seat.row,
          seatNumber: seat.seatNumber,
          schedule_id: scheduleId,
          show_id: showId,
          type: zoneName.toLowerCase()
        }
      ]);
    }
  };

  /* --------------------------------------------------------------- */
  /* 4. SHOW SELECTOR                                               */
  /* --------------------------------------------------------------- */
  const handleShowSelect = (show, scheduleId) => {
    setSelectedShow({ ...show, schedule_id: scheduleId });
    setSelectedSeats([]);
    const date = isMovie ? selectedDate : venueDetails?.schedules?.find(s => s.id === scheduleId)?.start_date?.split('T')[0];
    if (date) {
      fetchBookedSeats(scheduleId, show.id, date);
    }
  };

  /* --------------------------------------------------------------- */
  /* 5. DATE CHANGE (movie only)                                    */
  /* --------------------------------------------------------------- */
  const handleDateChange = (scheduleId, dateStr) => {
    const schedule = venueDetails?.schedules.find(s => s.id === scheduleId);
    if (!schedule) return;

    const sel = new Date(dateStr);
    const start = new Date(schedule.start_date);
    const end = new Date(schedule.end_date);
    const todayDate = new Date(today);

    if (sel < todayDate) {
      toast.error('Cannot select past dates. Please choose a future date.');
      return;
    }

    if (sel < start || sel > end) {
      toast.error(`Date must be between ${start.toLocaleDateString()} and ${end.toLocaleDateString()}`);
      return;
    }
    setSelectedDate(dateStr);

    // Refetch booked seats if a show is selected
    if (selectedShow && selectedShow.schedule_id === scheduleId) {
      fetchBookedSeats(scheduleId, selectedShow.id, dateStr);
    }
  };

  /* --------------------------------------------------------------- */
  /* 6. CONFIRM BOOKING WITH RAZORPAY                               */
  /* --------------------------------------------------------------- */
  const handleConfirm = async () => {
    if (!selectedShow || selectedSeats.length === 0) {
      toast.warn('Please select a show and seats.');
      return;
    }
    
    // For movies, ensure date is selected
    if (isMovie && !selectedDate) {
      toast.warn('Please select a date for the movie show.');
      return;
    }

    // Calculate subtotal, GST, and total dynamically per seat
    const seatDetails = [];
    let subtotal = 0;
    let gst = 0;
    const seatsWithPrices = selectedSeats.map(seat => {
      const priceObj = selectedShow.prices?.find(p => p.seat_type.toLowerCase() === seat.type);
      const basePrice = priceObj ? priceObj.price : 0;
      const gstRate = basePrice > 100 ? 18 : 5;
      const seatGst = basePrice * (gstRate / 100);
      const seatTotal = basePrice + seatGst;

      subtotal += basePrice;
      gst += seatGst;

      seatDetails.push(`<li><strong>${seat.type.toUpperCase()}</strong> Seat ${seat.id} - ₹${basePrice} (GST: ${gstRate}% - ₹${seatGst.toFixed(2)})</li>`);

      return {
        seat_id: seat.id,
        seat_type: seat.type,
        base_price: basePrice,
        gst_rate: gstRate,
        gst_amount: seatGst,
        total_price: seatTotal
      };
    });

    const total = subtotal + gst;

    const swalResult = await Swal.fire({
      title: '<strong>Confirm Booking</strong>',
      icon: 'question',
      html: `
        <div style="text-align:left; font-size:15px;">
          <p><strong>Event:</strong> ${event?.name}</p>
          <p><strong>Venue:</strong> ${venueDetails.venue.name}</p>
          <p><strong>Date:</strong> ${new Date(selectedDate).toLocaleDateString()}</p>
          <p><strong>Show:</strong> ${selectedShow.start_time} - ${selectedShow.end_time} ${selectedShow.am_pm}</p>
          <hr style="margin:10px 0;">
          <p><strong>Subtotal:</strong> ₹${subtotal.toFixed(2)}</p>
          <p><strong>GST:</strong> ₹${gst.toFixed(2)}</p>
          <hr style="margin:10px 0;">
          <p><strong>Seats:</strong></p>
          <ul style="margin:8px 0; padding-left:20px;">${seatDetails.join('')}</ul>
          <p style="font-size:18px; font-weight:bold; margin-top:12px;">
            <strong>Total (incl. GST):</strong> <span style="color:#28a745;">₹${total.toFixed(2)}</span>
          </p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Confirm',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#28a745',
      cancelButtonColor: '#dc3545',
      width: '600px'
    });

    if (!swalResult.isConfirmed) return;

    try {
      // Load Razorpay script dynamically
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Failed to load payment gateway');
      }

      // Razorpay options
      const options = {
        key: 'rzp_test_RZjqCnpeJptLel', // Replace with your actual Razorpay test key_id
        amount: Math.round(total * 100), // Amount in paise (INR)
        currency: 'INR',
        name: 'Event Booking Platform',
        description: `Booking ${selectedSeats.length} seat(s) for ${event?.name}`,
        image: event?.image || undefined, // Optional: Use event image
        handler: async function (response) {
          try {
            // Payment successful - now confirm booking
            const seatsPayload = seatsWithPrices.map(seat => ({
              seat_id: seat.seat_id,
              seat_type: seat.seat_type,
              price: seat.total_price // Include total with GST for backend
            }));

            await axios.post(
              'http://localhost:5000/api/users/book-tickets',
              {
                event_id: parseInt(eventId),
                venue_id: venueDetails.venue.id,
                schedule_id: selectedShow.schedule_id,
                show_id: selectedShow.id,
                show_date: selectedDate,
                seats: seatsPayload,
                payment_id: response.razorpay_payment_id, // Pass payment ID to backend for verification if needed
                total_amount: total
              },
              { headers: { Authorization: `Bearer ${token}` } }
            );

            // Refetch booked seats to update UI immediately
            const bookingDate = selectedDate;
            fetchBookedSeats(selectedShow.schedule_id, selectedShow.id, bookingDate);

            toast.success('Payment and booking successful!');
            setSelectedSeats([]);
            setSelectedShow(null);
            navigate('/user/bookings');
          } catch (bookingErr) {
            console.error('Booking after payment failed:', bookingErr);
            toast.error('Payment succeeded but booking failed. Please contact support.');
          }
        },
        prefill: {
          // Prefill user details (fetch from token if needed, or leave empty)
          name: '',
          email: '',
          contact: ''
        },
        theme: {
          color: '#28a745'
        },
        modal: {
          ondismiss: function() {
            toast.info('Payment cancelled.');
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();

    } catch (err) {
      console.error('Payment initiation error:', err);
      toast.error(err.message || 'Payment failed. Please try again.');
    }
  };

  const handleViewAllVenues = () => {
    const primaryEventId = movieInstanceIds && movieInstanceIds.length ? movieInstanceIds[0] : parseInt(eventId);
    navigate(`/user/events/${category}/${primaryEventId}/venues`, { state: { eventIds: movieInstanceIds } });
  };

  /* --------------------------------------------------------------- */
  /* 7. RENDER                                                       */
  /* --------------------------------------------------------------- */
  if (loading) return <div className="loading">Loading…</div>;
  if (error) return <div className="error">{error}</div>;

  const { venue, schedules } = venueDetails;

  return (
    <>
      <NavbarUser />
      <div className="user-event-details-page">

        {/* ----- HEADER ----- */}
        <div className="user-event-details-page-top">
          <div className="user-event-details-page-left">
            {event?.image && <img src={event.image} alt={event.name} className="event-image" />}
          </div>
          <div className="user-event-details-page-right">
            <h1>{event?.name}</h1>
            <p><i className="fa-solid fa-location-dot"></i> {venue.name}</p>

            {/* DATE DISPLAY */}
            {isMovie ? (
              <p>
                <strong>Date Range:</strong>{' '}
                {schedules[0]?.start_date ? new Date(schedules[0].start_date).toLocaleDateString() : 'N/A'} –{' '}
                {schedules[0]?.end_date ? new Date(schedules[0].end_date).toLocaleDateString() : 'N/A'}
              </p>
            ) : (
              <p><strong>Date:</strong> {selectedDate ? new Date(selectedDate).toLocaleDateString() : 'N/A'}</p>
            )}

            <p><strong>Description:</strong> {event?.description || 'N/A'}</p>
            <p><strong>Address:</strong> {venue.address || 'TBD'}</p>
          </div>
        </div>

        {(isMovie ? allVenues.length > 1 : venues.length > 1) && (
          <p className="other-venues-note">
            (Other venues available.{' '}
            <button onClick={handleViewAllVenues} className="view-venues-button">
              View All Venues
            </button>)
          </p>
        )}

        {/* ----- SCHEDULES ----- */}
        {schedules.map(schedule => {
          const startISO = schedule.start_date.split('T')[0];
          const endISO = schedule.end_date.split('T')[0];
          const effectiveMin = new Date(Math.max(new Date(startISO), new Date(today))).toISOString().split('T')[0];
          const currentDate = isMovie ? selectedDate : startISO;
          const currentKey = selectedShow ? `${schedule.id}-${selectedShow.id}-${currentDate}` : null;
          const booked = currentKey ? bookedSeats[currentKey] || [] : [];

          return (
            <div key={schedule.id} className="schedule-section-uoe">

              {/* MOVIE DATE PICKER */}
              {isMovie && (
                <>
                  <h2>Schedule: {startISO} – {endISO}</h2>
                  <div className="date-selector">
                    <label>Select Date:</label>
                    <input
                      type="date"
                      min={effectiveMin}
                      max={endISO}
                      value={selectedDate}
                      onChange={e => handleDateChange(schedule.id, e.target.value)}
                    />
                  </div>
                </>
              )}

              {/* NON-MOVIE: Just show single date */}
              {!isMovie && <h2>Schedule: {startISO}</h2>}

              <p>Screen No: {schedule.screen?.screen_number || 'TBD'}</p>
              <p>Shows per Day: {schedule.num_of_shows_per_day}</p>

              {/* SHOW LIST */}
              <div className="shows-list">
                <h3>Select Show:</h3>
                <ul>
                  {schedule.shows?.map(show => (
                    <li
                      key={show.id}
                      onClick={() => handleShowSelect(show, schedule.id)}
                      className={`show-option ${selectedShow?.id === show.id ? 'selected' : ''}`}
                      style={{
                        cursor: 'pointer',
                        padding: '8px 12px',
                        margin: '4px 0',
                        border: selectedShow?.id === show.id ? '2px solid #007bff' : '1px solid #ccc',
                        borderRadius: '6px',
                        backgroundColor: selectedShow?.id === show.id ? '#e7f3ff' : 'transparent'
                      }}
                    >
                      {show.start_time} – {show.end_time} {show.am_pm}
                    </li>
                  )) || <p>No shows</p>}
                </ul>
              </div>

              {/* SEAT MAP */}
              {selectedShow?.schedule_id === schedule.id && (
                <div className="seat-layout">
                  <h3>Seat Map (Screen {schedule.screen?.screen_number || 'TBD'})</h3>
                  {schedule.screen?.layout?.zones ? (
                    <div className="seat-zones">
                      {schedule.screen.layout.zones.map((zone, zIdx) => {
                        const maxRow = Math.max(...zone.seats.map(s => s.row), 0);
                        return (
                          <div key={zIdx} className="seat-zone">
                            <h4>{zone.name} Zone</h4>
                            {Array.from({ length: maxRow }, (_, rIdx) => {
                              const row = rIdx + 1;
                              const rowSeats = zone.seats
                                .filter(s => s.row === row)
                                .sort((a, b) => a.seatNumber - b.seatNumber);
                              if (!rowSeats.length) return null;
                              return (
                                <div key={row} className="seat-row">
                                  <span className="row-label">Row {row}</span>
                                  {rowSeats.map(seat => {
                                    const isBooked = booked.includes(seat.id);
                                    const displayStatus = isBooked ? 'booked' : seat.status;
                                    return (
                                      <button
                                        key={seat.id}
                                        className={`seat ${displayStatus} ${
                                          selectedSeats.some(s => s.id === seat.id) ? 'selected' : ''
                                        }`}
                                        onClick={() =>
                                          handleSeatClick(seat, schedule.id, selectedShow.id, zone.name)
                                        }
                                        disabled={displayStatus !== 'available'}
                                      >
                                        {seat.id}
                                      </button>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p>No layout</p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* ----- FLOATING CONFIRM ----- */}
        {selectedSeats.length > 0 && (
          <div className="floating-confirm-button">
            <button onClick={handleConfirm} className="confirm-button">
              Confirm Booking ({selectedSeats.length} seat{selectedSeats.length > 1 ? 's' : ''} – ₹
              {selectedSeats.reduce((sum, seat) => {
                const priceObj = selectedShow?.prices?.find(p => p.seat_type.toLowerCase() === seat.type);
                return sum + (priceObj ? priceObj.price : 0);
              }, 0)})
            </button>
          </div>
        )}

        <button className="back-button" onClick={() => navigate('/user/dashboard')}>
          Back to Dashboard
        </button>
      </div>
    </>
  );
};

export default UserOtherVenueDetailsPage;