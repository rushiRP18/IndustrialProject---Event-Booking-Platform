// Updated UserMovieVenueDetailsPage.jsx with Razorpay Integration, Dynamic Seat Availability, and Date Restrictions
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import './UserMovieVenueDetailsPage.css'; // Optional CSS
import Navbar from '../components/Navbar';

const UserMovieVenueDetailsPage = () => {
  const { category, eventId, venueId } = useParams();
  const [venueDetails, setVenueDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedShow, setSelectedShow] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [selectedDates, setSelectedDates] = useState({});  // Per schedule: { scheduleId: dateString }
  const [hasRzp, setHasRzp] = useState(false); // Track if Razorpay script is loaded
  const [bookedSeats, setBookedSeats] = useState({}); // Dynamic booked seats: key `${scheduleId}-${showId}-${date}`: array of seat_ids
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

  useEffect(() => {
    if (category !== 'movie') {
      toast.error('This page is only available for movies');
      navigate('/user/events');
      return;
    }

    const fetchVenueDetails = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/api/users/events/${eventId}/venue/${venueId}/details`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setVenueDetails(res.data);
      } catch (err) {
        console.error('Error fetching venue details:', err);
        toast.error('Failed to load venue details');
      } finally {
        setLoading(false);
      }
    };
    fetchVenueDetails();
  }, [category, eventId, venueId, token, navigate]);

  useEffect(() => {
    setSelectedSeats([]);
    setSelectedShow(null);
    setSelectedDates({});  // Reset dates too
    setBookedSeats({}); // Reset booked seats
  }, [venueDetails]);

  const handleDateChange = (scheduleId, date) => {
    const parsedDate = new Date(date);
    const schedule = venueDetails?.schedules.find(s => s.id === scheduleId);
    if (schedule) {
      const start = new Date(schedule.start_date);
      const end = new Date(schedule.end_date);
      const todayDate = new Date(today);
      if (parsedDate < todayDate) {
        toast.error('Cannot select past dates. Please choose a future date.');
        return;
      }
      if (parsedDate < start || parsedDate > end) {
        toast.error(`Date must be between ${start.toLocaleDateString()} and ${end.toLocaleDateString()}`);
        return;
      }
    }
    setSelectedDates(prev => ({ ...prev, [scheduleId]: date }));

    // Refetch booked seats if a show is selected for this schedule
    if (selectedShow && selectedShow.schedule_id === scheduleId) {
      fetchBookedSeats(scheduleId, selectedShow.id, date);
    }
  };

  const handleSeatClick = (seat, scheduleId, showId, seatType) => {
    const date = selectedDates[scheduleId];
    if (!date) return; // No date selected

    const key = `${scheduleId}-${showId}-${date}`;
    const bookedList = bookedSeats[key] || [];
    const isBooked = bookedList.includes(seat.id);
    const displayStatus = isBooked ? 'booked' : seat.status;

    if (displayStatus !== 'available' || selectedSeats.length >= 10) return;

    const isSelected = selectedSeats.some(s => s.id === seat.id); // ← Use seat.id!

    if (isSelected) {
      setSelectedSeats(selectedSeats.filter(s => s.id !== seat.id));
    } else {
      setSelectedSeats([...selectedSeats, { 
        id: seat.id,           // ← Explicitly include
        row: seat.row,
        seatNumber: seat.seatNumber,
        status: seat.status,
        schedule_id: scheduleId, 
        show_id: showId, 
        type: seatType.toLowerCase()
      }]);
    }
  };

  const handleShowSelect = (show, scheduleId) => {
    console.log('Selected show prices:', show.prices);
    setSelectedShow({ ...show, schedule_id: scheduleId });
    setSelectedSeats([]);

    // Fetch booked seats for the selected date if available
    const date = selectedDates[scheduleId];
    if (date) {
      fetchBookedSeats(scheduleId, show.id, date);
    }
  };

  const handleConfirm = async () => {
    if (selectedSeats.length === 0 || !selectedShow || !selectedDates[selectedShow.schedule_id]) {
      toast.error('Please select a date, show, and at least one seat');
      return;
    }

    // Calculate subtotal, GST, and total dynamically per seat
    const seatDetails = [];
    let subtotal = 0;
    let gst = 0;
    const seatsWithPrices = selectedSeats.map(seat => {
      const priceObj = selectedShow?.prices?.find(p => 
        p.seat_type.toLowerCase() === seat.type.toLowerCase()
      );
      const basePrice = priceObj ? priceObj.price : 0;
      const gstRate = basePrice > 100 ? 18 : 5;
      const seatGst = basePrice * (gstRate / 100);
      const seatTotal = basePrice + seatGst;

      subtotal += basePrice;
      gst += seatGst;

      seatDetails.push(`<li>${seat.type.toUpperCase()} Seat ${seat.id} - ₹${basePrice} (GST: ${gstRate}% - ₹${seatGst.toFixed(2)})</li>`);

      return {
        seat_id: seat.id,           // ← "G1", "S5"
        seat_type: seat.type,
        base_price: basePrice,
        gst_rate: gstRate,
        gst_amount: seatGst,
        total_price: seatTotal
      };
    }).filter(Boolean); // Remove nulls

    if (seatsWithPrices.length === 0) return;

    const total = subtotal + gst;

    // Show confirmation with GST details (updated Swal for transparency)
    const swalResult = await Swal.fire({
      title: '<strong>Confirm Movie Ticket Booking</strong>',
      icon: 'question',
      html: `
        <div style="text-align:left; font-size:15px;">
          <p><strong>Venue:</strong> ${venueDetails.venue.name}</p>
          <p><strong>Address:</strong> ${venueDetails.venue.address || 'N/A'}</p>
          <p><strong>Date:</strong> ${new Date(selectedDates[selectedShow.schedule_id]).toLocaleDateString()}</p>
          <p><strong>Show:</strong> ${selectedShow.start_time} - ${selectedShow.end_time} ${selectedShow.am_pm}</p>
          <hr style="margin:10px 0;">
          <p><strong>Subtotal:</strong> ₹${subtotal.toFixed(2)}</p>
          <p><strong>GST:</strong> ₹${gst.toFixed(2)}</p>
          <hr style="margin:10px 0;">
          <p><strong>Selected Seats:</strong></p>
          <ul style="margin:8px 0; padding-left:20px;">${seatDetails.join('')}</ul>
          <p style="font-size:18px; font-weight:bold; margin-top:12px;">
            <strong>Total (incl. GST):</strong> <span style="color:#28a745;">₹${total.toFixed(2)}</span>
          </p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Proceed to Payment',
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
        name: 'Movie Booking Platform',
        description: `Booking ${selectedSeats.length} ticket(s) for ${venueDetails.venue.name}`,
        // image: '/logo.png', // Optional
        handler: async function (response) {
          try {
            // Payment successful - now confirm booking
            const seatsPayload = seatsWithPrices.map(seat => ({
              seat_id: seat.seat_id,
              seat_type: seat.seat_type,
              price: seat.total_price // Include total with GST for backend
            }));

            await axios.post('http://localhost:5000/api/users/book-tickets', {
              event_id: parseInt(eventId),
              venue_id: venueId,
              schedule_id: selectedShow.schedule_id,
              show_id: selectedShow.id,
              show_date: selectedDates[selectedShow.schedule_id],
              seats: seatsPayload,
              payment_id: response.razorpay_payment_id, // Pass payment ID to backend for verification if needed
              total_amount: total
            }, {
              headers: { Authorization: `Bearer ${token}` }
            });

            // Refetch booked seats to update UI immediately
            const bookingDate = selectedDates[selectedShow.schedule_id];
            fetchBookedSeats(selectedShow.schedule_id, selectedShow.id, bookingDate);

            toast.success('Payment and booking successful!');
            setSelectedSeats([]);
            setSelectedShow(null);
            setSelectedDates({});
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

  if (loading) return <div className="loading">Loading venue details...</div>;

  if (!venueDetails || venueDetails.schedules.length === 0) {
    return (
      <div className="user-movie-venue-details-page">
        <Navbar />
        <h1>No shows available for this venue</h1>
      </div>
    );
  }

  const { venue, schedules } = venueDetails;

  return (
    <div className="user-movie-venue-details-page">
      <Navbar />
      <h1>Show Details at {venue.name}</h1>
      <p>Address: {venue.address || 'TBD'}</p>
      {schedules.map(schedule => {
        const scheduleDate = selectedDates[schedule.id];
        const hasDate = !!scheduleDate;
        const start = new Date(schedule.start_date).toISOString().split('T')[0];
        const end = new Date(schedule.end_date).toISOString().split('T')[0];
        // Effective min: max of today and schedule start
        const effectiveMin = new Date(Math.max(new Date(start), new Date(today))).toISOString().split('T')[0];
        const currentDate = scheduleDate;
        const currentKey = selectedShow ? `${schedule.id}-${selectedShow.id}-${currentDate}` : null;
        const booked = currentKey ? bookedSeats[currentKey] || [] : [];

        return (
          <div key={schedule.id} className="schedule-section">
            <h2>Schedule: {schedule.start_date} to {schedule.end_date}</h2>
            <p>Screen No: {schedule.screen?.screen_number || 'TBD'}</p>
            <p>Number of Shows per Day: {schedule.num_of_shows_per_day}</p>
            <div className="date-selector">
              <label>Select Date:</label>
              <input
                type="date"
                min={effectiveMin}
                max={end}
                value={scheduleDate || ''}
                onChange={(e) => handleDateChange(schedule.id, e.target.value)}
              />
              {!hasDate && <p style={{ color: 'red' }}>Date required to view seats</p>}
            </div>
            <div className="shows-list">
              <h3>Select a Show:</h3>
              <ul>
                {schedule.shows?.map(show => (
                  <li
                    key={show.id}
                    onClick={() => handleShowSelect(show, schedule.id)}
                    className={`show-option ${selectedShow?.id === show.id ? 'selected' : ''}`}
                    style={{ cursor: 'pointer', padding: '5px', border: selectedShow?.id === show.id ? '2px solid blue' : '1px solid gray' }}
                  >
                    {show.start_time} - {show.end_time} {show.am_pm}
                  </li>
                )) || <p>No shows available</p>}
              </ul>
            </div>
            {hasDate && selectedShow && selectedShow.schedule_id === schedule.id && (
              <div className="seat-layout">
                <h3>Seat Map Layout (Screen {schedule.screen?.screen_number || 'TBD'}) for {new Date(scheduleDate).toLocaleDateString()}</h3>
                {schedule.screen?.layout?.zones ? (
                  <div className="seat-zones">
                    {schedule.screen.layout.zones.map((zone, zoneIndex) => {
                      const maxRow = Math.max(...zone.seats.map(s => s.row), 0);
                      return (
                        <div key={zoneIndex} className="seat-zone">
                          <h4>{zone.name} Zone</h4>
                          {Array.from({ length: maxRow }, (_, rowIndex) => {
                            const currentRow = rowIndex + 1;
                            const rowSeats = zone.seats
                              .filter(seat => seat.row === currentRow)
                              .sort((a, b) => a.seatNumber - b.seatNumber);
                            if (rowSeats.length === 0) return null;
                            return (
                              <div key={currentRow} className="seat-row">
                                <span className="row-label">Row {currentRow}</span>
                                {rowSeats.map(seat => {
                                  const isBooked = booked.includes(seat.id);
                                  const displayStatus = isBooked ? 'booked' : seat.status;
                                  return (
                                    <button
                                      key={seat.id}
                                      className={`seat ${displayStatus} ${
                                        selectedSeats.some(s => s.id === seat.id) ? 'selected' : ''
                                      }`}
                                      onClick={() => handleSeatClick(seat, schedule.id, selectedShow.id, zone.name)}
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
                  <p>No seat layout available</p>
                )}
              </div>
            )}
          </div>
        );
      })}
      {selectedSeats.length > 0 && selectedShow && selectedDates[selectedShow.schedule_id] && (
        <footer className="booking-footer">
          <div className="selected-seats-info">
            <h4>Selected Seats ({selectedSeats.length}/10) on {new Date(selectedDates[selectedShow.schedule_id]).toLocaleDateString()}:</h4>
            <ul>
              {selectedSeats.map(seat => {
                const priceObj = selectedShow?.prices?.find(p => p.seat_type.toLowerCase() === seat.type.toLowerCase());
                const price = priceObj ? priceObj.price : 0;
                return (
                  <li key={seat.id}>
                    {seat.type} Seat {seat.id} - ₹{price}
                  </li>
                );
              })}
            </ul>
            <p>
              <strong>Total: ₹{selectedSeats.reduce((sum, seat) => {
                const priceObj = selectedShow?.prices?.find(p => p.seat_type.toLowerCase() === seat.type.toLowerCase());
                return sum + (priceObj ? priceObj.price : 0);
              }, 0)}</strong>
            </p>
            <button onClick={handleConfirm} className="confirm-button">
              Confirm Booking
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};

export default UserMovieVenueDetailsPage;