// backend/userRoutes.js - COMPLETE FILE

const express = require('express');
const router = express.Router();
// NOTE: Assuming your Supabase config path is correct
const { supabase } = require('./config/supabase');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Helper function: User Queuing Function 
// Copied here for self-containment, relying on globally defined bcrypt/supabase
const queueUserForVerification = async (userData) => {
  const { name, email, contact, password, role } = userData;
  try {
    const hash = await bcrypt.hash(password, 10);

    const { error: insertError } = await supabase
      .from('unverified_users')
      .insert([{ name, email, contact, password_hash: hash, role }]);

    if (insertError) {
      console.error('Queue Insertion Error:', insertError);
      throw insertError;
    }
    return { success: true };

  } catch (err) {
    console.error('Queuing error:', err);
    throw err;
  }
};


// JWT Generation (mirroring app.js)
const generateToken = (user) => {
  return jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
};

// Auth middleware: Verify JWT (updated to match app.js custom JWT system)
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // Attach decoded user to req
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// POST /api/users/signup (FIXED: Inserts directly into main_users)
router.post('/signup', async (req, res) => {
  const { name, email, contact, password } = req.body;

  // Validation Check
  if (!name || !email || !contact || !password) {
    return res.status(400).json({ error: 'Name, email, contact, and password are required' });
  }

  try {
    // 1. Check if email exists in main_users or unverified_users (prevent duplicates)
    const { count: existingMain } = await supabase.from('main_users').select('id', { count: 'exact', head: true }).eq('email', email);
    const { count: existingUnverified } = await supabase.from('unverified_users').select('id', { count: 'exact', head: true }).eq('email', email);

    if (existingMain > 0) {
      return res.status(400).json({ error: 'Email already exists in main database.' });
    }
    if (existingUnverified > 0) {
      return res.status(400).json({ error: 'Email is already pending organizer review.' });
    }

    // 2. Hash the password
    const hash = await bcrypt.hash(password, 10);
    
    // 3. Insert user directly into the main_users table
    const { data: userData, error: insertError } = await supabase
      .from('main_users')
      .insert([{ name, email, contact, password: hash, role: 'user' }])
      .select(); // Select the inserted user data

    if (insertError) {
      console.error('User direct insertion error:', insertError);
      return res.status(500).json({ error: 'Registration failed due to server error.' });
    }

    const newUser = userData[0];

    // 4. Generate JWT token for immediate login
    const token = generateToken(newUser);

    // 5. Return success and token for immediate login
    res.status(201).json({
      message: 'Signup successful! You are now logged in.',
      token,
      user: { id: newUser.id, email: newUser.email, name: newUser.name, role: newUser.role }
    });

  } catch (err) {
    console.error('User Signup error:', err.message);
    res.status(500).json({ error: 'Server error during signup.', details: err.message });
  }
});



// The rest of the User Routes follow here:

router.get('/events/latest', authMiddleware, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('events')
      .select(`
        *,
        venue:venue_id (
          id,
          name,
          address
        ),
        schedule (
          *,
          screen:screen_id (
            *,
            layout
          ),
          shows (
            *,
            prices (
              *
            )
          )
        )
      `)
      .order('created_at', { ascending: false })
      .limit(5); // Adjust limit as needed
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error('Error fetching latest events:', err);
    res.status(500).json({ error: err.message });
  }
});



// // routes/users/events.js
// router.get('/events', authMiddleware, async (req, res) => {
//   const { category } = req.query;
//   try {
//     const { data, error } = await supabase
//       .from('events')
//       .select(`
//         *,
//         venue:venue_id (
//           id,
//           name,
//           address
//         ),
//         schedule (
//           *,
//           screen:screen_id (
//             *,
//             layout
//           ),
//           shows (
//             *,
//             prices (
//               *
//             )
//           )
//         )
//       `)
//       .eq('category', category)
//       // Temporarily remove the date filter for testing
//       // .gte('schedule.end_date', '2025-10-15')
//       .order('created_at', { ascending: false });

//     if (error) throw error;
//     console.log('API Response Data:', data); // Debug log
//     res.json(data);
//   } catch (err) {
//     console.error('Error fetching events:', err);
//     res.status(500).json({ error: err.message });
//   }
// });


// routes/users/events.js
router.get('/events', authMiddleware, async (req, res) => {
  const { category } = req.query;
  try {
    const { data, error } = await supabase
      .from('events')
      .select(`
        *,
        venue:venue_id (
          id,
          name,
          address
        ),
        schedule (
          *,
          screen:screen_id (
            *,
            layout
          ),
          shows (
            *,
            prices (
              *
            )
          )
        )
      `)
      .eq('category', category)
      .order('created_at', { ascending: false });

    if (error) throw error;
    console.log('API Response Data:', data); // Debug log: Check data.length here
    res.json(data);
  } catch (err) {
    console.error('Error fetching events:', err);
    res.status(500).json({ error: err.message });
  }
});


// Backend route: GET /api/users/events/:eventId/venues
// Add this to your users routes file
router.get('/events/:eventId/venues', authMiddleware, async (req, res) => {
  const { eventId } = req.params;
  try {
    // Fetch schedules for the event
    const { data: schedules, error: scheduleError } = await supabase
      .from('schedule')
      .select('screen_id')
      .eq('event_id', eventId);

    if (scheduleError) {
      console.error('Supabase Schedule Query Error:', scheduleError);
      throw scheduleError;
    }

    if (!schedules || schedules.length === 0) {
      return res.json([]);
    }

    // Get unique screen_ids
    const uniqueScreenIds = [...new Set(schedules.map(s => s.screen_id))];

    // Fetch screens with venues
    const { data: screens, error: screenError } = await supabase
      .from('screens')
      .select(`
        id,
        venue:venue_id (
          id,
          name,
          address
        )
      `)
      .in('id', uniqueScreenIds);

    if (screenError) {
      console.error('Supabase Screens Query Error:', screenError);
      throw screenError;
    }

    // Extract unique venues
    const uniqueVenues = screens
      .map(screen => screen.venue)
      .filter(venue => venue) // Ensure venue exists
      .reduce((acc, venue) => {
        if (!acc.find(v => v.id === venue.id)) {
          acc.push(venue);
        }
        return acc;
      }, []);

    console.log(`Fetched ${uniqueVenues.length} unique venues for event ${eventId}`);
    res.json(uniqueVenues);
  } catch (err) {
    console.error('Route Error:', err);
    res.status(500).json({ error: err.message });
  }
});



// Backend route update: GET /api/users/events/:eventId/venue/:venueId/details
// Add this to your users routes file
router.get('/events/:eventId/venue/:venueId/details', authMiddleware, async (req, res) => {
  const { eventId, venueId } = req.params;
  try {
    // First, fetch schedules for the event
    const { data: schedules, error: scheduleError } = await supabase
      .from('schedule')
      .select(`
        *,
        shows!schedule_id (
          *,
          prices!show_id (
            seat_type,
            price
          )
        ),
        screen:screen_id (
          *,
          venue:venue_id (
            id,
            name,
            address
          )
        )
      `)
      .eq('event_id', eventId);

    if (scheduleError) {
      console.error('Supabase Schedule Query Error:', scheduleError);
      throw scheduleError;
    }

    // Filter schedules by venue_id (from screen.venue_id)
    const filteredSchedules = schedules.filter(schedule =>
      schedule.screen && schedule.screen.venue && schedule.screen.venue.id === venueId
    );

    if (filteredSchedules.length === 0) {
      return res.json({ venue: null, schedules: [] });
    }

    // Extract venue from the first schedule (assuming same venue for all)
    const venue = filteredSchedules[0].screen.venue;

    // Flatten and attach prices to shows
    filteredSchedules.forEach(schedule => {
      schedule.shows = schedule.shows || [];
      schedule.shows.forEach(show => {
        show.prices = show.prices || []; // Attach as 'prices' array
      });
    });

    console.log(`Fetched ${filteredSchedules.length} schedules for event ${eventId} at venue ${venueId}`);
    res.json({ venue, schedules: filteredSchedules });
  } catch (err) {
    console.error('Route Error:', err);
    res.status(500).json({ error: err.message });
  }
});


// ------------------- New Route Below ------------------- //

// // POST /api/users/book-tickets
router.post('/book-tickets', authMiddleware, async (req, res) => {
  const userId = req.user.id;
  const { event_id, venue_id, schedule_id, show_id, show_date, seats } = req.body;

  console.log('Received booking request:', { event_id, venue_id, schedule_id, show_id, show_date, seats });

  // Validation
  if (!seats || !Array.isArray(seats) || seats.length === 0 || seats.length > 10) {
    return res.status(400).json({ error: 'Select 1–10 seats' });
  }

  for (const s of seats) {
    if (!s.seat_id || typeof s.seat_id !== 'string' || s.seat_id.trim() === '') {
      return res.status(400).json({
        error: 'Each seat must have a valid seat_id (e.g., "G1")',
        received: s
      });
    }
    if (!s.seat_type || typeof s.seat_type !== 'string') {
      return res.status(400).json({ error: 'seat_type is required' });
    }
    if (isNaN(parseFloat(s.price)) || parseFloat(s.price) < 0) {
      return res.status(400).json({ error: 'Invalid price' });
    }
  }

  if (!show_date || isNaN(new Date(show_date).getTime())) {
    return res.status(400).json({ error: 'Invalid show_date' });
  }

  try {
    const { data: schedule, error: schError } = await supabase
      .from('schedule')
      .select('start_date, end_date')
      .eq('id', schedule_id)
      .single();

    if (schError || !schedule) {
      return res.status(404).json({ error: 'Invalid schedule' });
    }

    const selDate = new Date(show_date);
    const start = new Date(schedule.start_date);
    const end = new Date(schedule.end_date);

    if (selDate < start || selDate > end) {
      return res.status(400).json({
        error: `Date must be between ${start.toISOString().split('T')[0]} and ${end.toISOString().split('T')[0]}`
      });
    }

    const totalAmount = seats.reduce((sum, s) => sum + parseFloat(s.price), 0);

    const { data: booking, error: bookError } = await supabase
      .from('bookings')
      .insert([{
        user_id: userId,
        event_id,
        venue_id,
        schedule_id,
        show_id,
        show_date,
        num_tickets: seats.length,
        total_amount: totalAmount,
        status: 'confirmed'
      }])
      .select('id')
      .single();

    if (bookError) {
      console.error('Booking insert error:', bookError);
      return res.status(500).json({ error: 'Failed to create booking', details: bookError });
    }

    const seatsWithBookingId = seats.map(s => ({
      booking_id: booking.id,
      seat_id: String(s.seat_id).trim(),
      seat_type: String(s.seat_type).trim(),
      price: parseFloat(s.price)
    }));

    console.log('Inserting into booking_seats:', seatsWithBookingId);

    const { error: seatsError } = await supabase
      .from('booking_seats')
      .insert(seatsWithBookingId);

    if (seatsError) {
      await

        supabase.from('bookings').delete().eq('id', booking.id);
      console.error('Seats insert error:', seatsError);
      return res.status(500).json({ error: 'Failed to book seats', details: seatsError });
    }

    res.status(201).json({
      message: `Booked ${seats.length} seats for ${show_date}! Total: ₹${totalAmount}`,
      booking_id: booking.id
    });

  } catch (err) {
    console.error('Booking error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});



// GET /api/users/bookings   ←  **fixed**
// router.get('/bookings', authMiddleware, async (req, res) => {
//   const userId = req.user.id;

//   try {
//     const { data, error } = await supabase
//       .from('bookings')
//       .select(`
//         *,
//         event:events (
//           id, name, description, image, category
//         ),
//         venue:venues (
//           id, name, address
//         ),
//         schedule:schedule (
//           id, start_date, end_date
//         ),
//         show:shows (
//           id, start_time, end_time, am_pm
//         ),
//         seats:booking_seats (
//           id, seat_id, seat_type, price
//         )
//       `)
//       .eq('user_id', userId)
//       .eq('status', 'confirmed')
//       .order('booking_date', { ascending: false });

//     if (error) throw error;

//     // IMPORTANT: add **show_date** (it lives on the booking row)
//     const bookings = data.map(b => ({
//       ...b,
//       show_date: b.show_date,          // <-- this field is missing in the UI
//       event: b.event || {},
//       venue: b.venue || {},
//       schedule: b.schedule || {},
//       show: b.show || {},
//       seats: b.seats || []
//     }));

//     console.log(`Fetched ${bookings.length} bookings for user ${userId}`);
//     res.json(bookings);
//   } catch (err) {
//     console.error('GET /bookings error:', err);
//     res.status(500).json({ error: 'Failed to fetch bookings' });
//   }
// });

// GET /api/users/bookings   ←  **updated – now returns avgRating / ratingCount**
router.get('/bookings', authMiddleware, async (req, res) => {
  const userId = req.user.id;

  try {
    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        event:events (
          id, name, description, image, category, avgRating, ratingCount
        ),
        venue:venues (
          id, name, address
        ),
        schedule:schedule (
          id, start_date, end_date
        ),
        show:shows (
          id, start_time, end_time, am_pm
        ),
        seats:booking_seats (
          id, seat_id, seat_type, price
        ),
        ratings:ratings!booking_id (
          id, user_id, rating
        )
      `)
      .eq('user_id', userId)
      .eq('status', 'confirmed')
      .order('booking_date', { ascending: false });

    if (error) throw error;

    // Transform data: attach userRating + safe defaults
    const bookings = (data || []).map(b => ({
      ...b,
      show_date: b.show_date || '',
      event: b.event || {},
      venue: b.venue || {},
      schedule: b.schedule || {},
      show: b.show || {},
      seats: Array.isArray(b.seats) ? b.seats : [],
      ratings: Array.isArray(b.ratings) ? b.ratings : [],
      // Optional: pre-compute your own rating
      userRating: Array.isArray(b.ratings)
        ? b.ratings.find(r => r.user_id === userId)?.rating || 0
        : 0
    }));

    console.log(`Fetched ${bookings.length} bookings for user ${userId}`);
    res.json(bookings);
  } catch (err) {
    console.error('GET /bookings error:', err);
    res.status(500).json({ 
      error: 'Failed to fetch bookings',
      details: err.message 
    });
  }
});




// POST /api/users/ratings   ←  **new – submit rating**
router.post('/ratings', authMiddleware, async (req, res) => {
  const { bookingId, eventId, rating } = req.body;
  const userId = req.user.id;

  if (!bookingId || !eventId || !rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Invalid rating data' });
  }

  try {
    // 1. Verify booking belongs to user + is finished
    const { data: booking, error: bErr } = await supabase
      .from('bookings')
      .select('status, show_date')
      .eq('id', bookingId)
      .eq('user_id', userId)
      .single();

    if (bErr || !booking) return res.status(404).json({ error: 'Booking not found' });

    const isCompleted = booking.status.toLowerCase() === 'completed';
    const isPast = new Date(booking.show_date) < new Date();

    if (!isCompleted && !isPast) {
      return res.status(403).json({ error: 'Can only rate completed or past events' });
    }

    // 2. Prevent duplicate rating
    const { data: existing, error: eErr } = await supabase
      .from('ratings')
      .select('id')
      .eq('booking_id', bookingId)
      .eq('user_id', userId);

    if (eErr) throw eErr;
    if (existing?.length) return res.status(400).json({ error: 'You have already rated this event' });

    // 3. Insert rating
    const { error: insErr } = await supabase
      .from('ratings')
      .insert({ booking_id: bookingId, user_id: userId, event_id: eventId, rating });

    if (insErr) throw insErr;

    // 4. Recalculate event average
    const { data: allRatings, error: rErr } = await supabase
      .from('ratings')
      .select('rating')
      .eq('event_id', eventId);

    if (rErr) throw rErr;

    const count = allRatings.length;
    const avg = count ? (allRatings.reduce((s, r) => s + r.rating, 0) / count).toFixed(2) : 0;

    const { error: updErr } = await supabase
      .from('events')
      .update({ "avgRating": avg, "ratingCount": count })
      .eq('id', eventId);

    if (updErr) throw updErr;

    res.json({ message: 'Rating submitted', avgRating: avg });
  } catch (err) {
    console.error('Rating error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});





// GET /api/users/events/:eventId/venue-details
router.get('/events/:eventId/venue-details', authMiddleware, async (req, res) => {
  const { eventId } = req.params;
  try {
    const { data: schedules, error } = await supabase
      .from('schedule')
      .select(`
        *,
        shows!schedule_id (
          *,
          prices!show_id (seat_type, price)
        ),
        screen:screen_id (
          *,
          venue:venue_id (id, name, address),
          layout
        )
      `)
      .eq('event_id', eventId);

    if (error) throw error;
    if (!schedules.length) return res.json({ venue: null, schedules: [] });

    const venue = schedules[0].screen.venue;
    schedules.forEach(s => {
      s.shows.forEach(sh => (sh.prices = sh.prices || []));
    });

    // also fetch the event name/description for the header
    const { data: ev } = await supabase
      .from('events')
      .select('name, description, image')
      .eq('id', eventId)
      .single();

    res.json({ ...ev, venue, schedules });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});




// backend/userRoutes.js - Add this new route

// POST /api/users/submit-complaint
// Allows a logged-in user (role: 'user' or 'organizer') to submit a comment/complaint.
router.post('/submit-complaint', authMiddleware, async (req, res) => {
  // req.user is guaranteed to exist and be valid due to authMiddleware
  const userId = req.user.id;
  const { message } = req.body; // Assuming the frontend sends { message: '...' }

  if (!message || message.trim().length < 5) {
    return res.status(400).json({ error: 'Comment must be at least 5 characters long.' });
  }

  try {
    // NOTE: We will use a new table called 'user_complaints'
    const { data, error } = await supabase
      .from('user_complaints')
      .insert([{ user_id: userId, message: message }])
      .select('id');

    if (error) {
      console.error('Complaint submission error:', error);
      return res.status(500).json({ error: 'Failed to submit comment/complaint.', details: error.message });
    }

    res.status(201).json({ message: 'Comment submitted successfully and is under review.' });

  } catch (err) {
    console.error('Server error during complaint submission:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});


module.exports = router;