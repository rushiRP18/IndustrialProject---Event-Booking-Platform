
// backend/app.js - COMPLETE AND FINAL MERGED CODE

require('dotenv').config();
const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const middleware = require('./middleware'); 
const isLogged = middleware.isLogged; 
const isAdmin = middleware.isAdmin;  

const app = express();
app.use(cors());
app.use(express.json());
app.use(passport.initialize());

// Configure Multer
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png/;
    const mimetype = filetypes.test(file.mimetype);
    if (mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only JPEG/PNG images are allowed'));
  },
});

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Supabase Connection
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);


// User/Organizer Verification Queuing Function (Step 1.1)
const queueUserForVerification = async (userData) => {
    const { name, email, contact, password, role } = userData;
    try {
        // 1. Securely Hash the password
        const hash = await bcrypt.hash(password, 10);
        
        // 2. Insert into the verification queue table (unverified_users)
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

// Passport Configuration
passport.use(
  new LocalStrategy(
    {
      usernameField: 'email',
      passwordField: 'password',
    },
    async (email, password, done) => {
      try {
        // NOTE: Only checking main_users for login
        const { data: users, error } = await supabase.from('main_users').select('*').eq('email', email);
        if (error) return done(error);
        if (users.length === 0) return done(null, false, { message: 'Incorrect email' });

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return done(null, false, { message: 'Incorrect password' });
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    }
  )
);

// JWT Generation
const generateToken = (user) => {
  return jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
};

// Middleware to verify organizer role
const isOrganizer = (req, res, next) => {
  if (req.user.role !== 'organizer') {
    return res.status(403).json({ error: 'Access denied: Organizers only' });
  }
  next();
};

// --- START OF AUTH & ADMIN ROUTES ---

// Organizer Signup (Queues for verification - Step 1.2)
app.post('/api/auth/signup/organizer', async (req, res) => {
    const { name, email, contact, password } = req.body;
    if (!name || !email || !contact || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    try {
        const { count: mainCount, error: mainError } = await supabase
            .from('main_users')
            .select('id', { head: true, count: 'exact' })
            .eq('email', email);

        if (mainError) throw mainError;
        if (mainCount > 0) {
            return res.status(400).json({ error: 'Email already exists in main database.' });
        }
        
        await queueUserForVerification({ name, email, contact, password, role: 'organizer' });

        res.status(202).json({ 
            message: 'Registration successful! Your organizer account is pending admin verification.' 
        });
    } catch (err) {
        if (err.code === '23505') {
             return res.status(400).json({ error: 'Email is already in the verification queue.' });
        }
        console.error('Organizer Signup Queuing Error:', err);
        res.status(500).json({ error: 'Registration failed due to server error.', details: err.message });
    }
});

// Admin Signup (Bypasses queue - goes directly to main_users)
app.post('/api/auth/signup/admin', async (req, res) => {
    const { name, email, contact, password } = req.body;
    
    if (!name || !email || !contact || !password) { 
        return res.status(400).json({ error: 'Name, email, contact, and password are required' });
    }
    
    try {
        const hash = await bcrypt.hash(password, 10);
        
        const { data, error } = await supabase
            .from('main_users')
            .insert([{ name, email, contact, password: hash, role: 'admin' }]) 
            .select();
            
        if (error) {
            if (error.code === '23505') {
                return res.status(400).json({ error: 'Email already exists' });
            }
            console.error('Admin user creation failed:', error);
            return res.status(500).json({ error: 'Admin user creation failed', details: error.message });
        }
        
        res.status(201).json({ message: 'Admin account created successfully' });
    } catch (err) {
        console.error('Admin registration failed:', err);
        res.status(500).json({ error: 'Admin registration failed due to server error.' });
    }
});

// Optional: Add a route to check login status
app.get('/api/auth/check', isLogged, (req, res) => {
  res.json({ message: 'User is logged in', user: { id: req.user.id, email: req.user.email, role: req.user.role, name: req.user.name } });
});

// Unified Login Route
app.post('/api/auth/login', passport.authenticate('local', { session: false }), (req, res) => {
    const token = generateToken(req.user);
    res.json({ token, user: { id: req.user.id, email: req.user.email, name: req.user.name, role: req.user.role } });
});

// Admin Routes for Verification

// 1. Fetch the queue list (Step 1.4)
app.get('/api/admin/verification/queue', isLogged, isAdmin, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('unverified_users')
            .select('*')
            .order('queued_at', { ascending: true }); 

        if (error) {
            console.error('Supabase Fetch Queue Error:', error);
            return res.status(500).json({ error: 'Failed to fetch verification queue.', details: error.message });
        }

        res.json(data || []);
    } catch (err) {
        console.error('Server error fetching verification queue:', err);
        res.status(500).json({ error: 'Server error fetching verification queue.' });
    }
});

// 2. Approve or Reject Action (Phase 2)
app.post('/api/admin/verification/action', isLogged, isAdmin, async (req, res) => {
    const { action, userId, name, email, contact, password_hash, role } = req.body;
    
    if (action === 'approve') {
        // 1. Insert user into main_users table using the hashed password
        // NOTE: We rely on main_users to generate a new, correct ID for the user.
        const { data: userData, error: insertError } = await supabase
            .from('main_users')
            .insert([{ 
                name, 
                email, 
                contact, 
                password: password_hash, // CRITICAL: Use the hash stored in the queue
                role 
            }])
            .select();

        if (insertError) {
            console.error('Verification Approval Insert Error:', insertError);
            if (insertError.code !== '23505') { // 23505 is duplicate key
                return res.status(500).json({ error: 'Failed to finalize user registration.', details: insertError.message });
            }
            // If it is a duplicate key, we still need to ensure the queue entry is removed.
        }
        
        // 2. Delete user from the unverified_users queue (regardless of main_users insert outcome)
        const { error: deleteError } = await supabase
            .from('unverified_users')
            .delete()
            .eq('id', userId);

        if (deleteError) {
             console.warn('Failed to delete user from queue after main registration attempt:', deleteError);
        }

        return res.json({ message: `User ${email} approved and registered as ${role}.` });

    } else if (action === 'reject') {
        // Only need to delete from the unverified_users queue
        const { error } = await supabase
            .from('unverified_users')
            .delete()
            .eq('id', userId);

        if (error) {
            return res.status(500).json({ error: 'Failed to delete user from queue.', details: error.message });
        }
        return res.json({ message: `User ${email} rejected and removed from queue.` });

    } else {
        return res.status(400).json({ error: 'Invalid verification action.' });
    }
});

//  Fetch All Organizers, on your "Manage Organizers"

app.get('/api/admin/organizers', isLogged, isAdmin, async (req, res) => {
    try {
        // Fetch all users whose role is 'organizer'
        // FIX: Removed 'created_at' as it does not exist in the schema.
        const { data: organizers, error } = await supabase
            .from('main_users')
            .select('id, name, email, contact, role') // Select only existing, non-sensitive fields
            .eq('role', 'organizer')
            .order('name', { ascending: true });

        if (error) {
            console.error('Failed to fetch organizers:', error);
            return res.status(500).json({ error: 'Failed to fetch organizers.', details: error.message });
        }
        
        // Frontend component must be updated to NOT look for 'created_at'
        res.json(organizers || []);

    } catch (err) {
        console.error('Server error fetching organizers:', err);
        res.status(500).json({ error: 'Server error fetching organizers.' });
    }
});

// Fetch Specific Organizer Events, on your "Manage Organizers"

// backend/app.js - Final Fix for Organizer Events Fetch

app.get('/api/admin/organizers/:organizerId/events', isLogged, isAdmin, async (req, res) => {
    // Ensure the ID is parsed as an INTEGER, as the database column (SERIAL) expects it.
    const organizerId = parseInt(req.params.organizerId, 10);

    if (isNaN(organizerId)) {
        return res.status(400).json({ error: 'Invalid Organizer ID format.' });
    }

    try {
        // 1. Fetch Organizer Details from main_users
        // FIX: Removed 'created_at' and ensured the query strictly enforces role and ID.
        const { data: organizerData, error: organizerError } = await supabase
            .from('main_users')
            .select('id, name, email, contact') // Select only existing columns
            .eq('id', organizerId)
            .eq('role', 'organizer') // CRITICAL: Must be an organizer
            .single(); // Fails if not found

        if (organizerError || !organizerData) {
            // This 404 is the error you were seeing, likely because the ID was not found with role='organizer'.
            return res.status(404).json({ error: 'Organizer not found or role is incorrect.' });
        }

        // 2. Fetch all Events associated with this Organizer ID
        const { data: eventsData, error: eventsError } = await supabase
            .from('events')
            .select('id, organizer_id, name, category, created_at, image, description, venue_id') // Select specific fields
            .eq('organizer_id', organizerId)
            .order('created_at', { ascending: false });

        if (eventsError) {
            console.error('Fetch Events Error:', eventsError);
            return res.status(500).json({ error: 'Failed to fetch organizer events.', details: eventsError.message });
        }

        // 3. Combine and return the data
        res.json({
            organizer: organizerData,
            events: eventsData || []
        });

    } catch (err) {
        console.error('Server error fetching organizer details:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

// event Search Filtering

app.get('/api/admin/organizers/all-events', isLogged, isAdmin, async (req, res) => {
    try {
        // Fetch event data (ID, Name, Organizer ID) needed for client-side search indexing
        const { data: events, error } = await supabase
            .from('events')
            .select('id, name, organizer_id');

        if (error) {
            console.error('Failed to fetch ALL events for search:', error);
            return res.status(500).json({ error: 'Failed to retrieve event index.' });
        }

        res.json(events || []);

    } catch (err) {
        console.error('Server error fetching event index:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});
// fetch evetn details

app.get('/api/admin/events/:eventId/details', isLogged, isAdmin, async (req, res) => {
    const eventId = parseInt(req.params.eventId, 10);

    if (isNaN(eventId)) {
        return res.status(400).json({ error: 'Invalid Event ID format.' });
    }

    try {
        // Fetch the event along with all its related schedules, shows, and prices.
        const { data: eventDetails, error } = await supabase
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
                        *
                    ),
                    shows (
                        *,
                        prices (
                            seat_type,
                            price
                        )
                    )
                )
            `)
            .eq('id', eventId)
            .single();

        if (error) {
            console.error('Supabase Fetch Event Error:', error);
            return res.status(500).json({ error: 'Failed to fetch event details.', details: error.message });
        }

        if (!eventDetails) {
            return res.status(404).json({ error: 'Event not found.' });
        }
        
        // Success: Return the rich event data structure
        res.json(eventDetails);

    } catch (err) {
        console.error('Server error fetching event details:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});
// event Delete Route

app.delete('/api/admin/events/:id/delete', isLogged, isAdmin, async (req, res) => {
    const eventId = parseInt(req.params.id, 10);

    if (isNaN(eventId)) {
        return res.status(400).json({ error: 'Invalid event ID: must be an integer' });
    }

    try {
        // NOTE: This uses isAdmin middleware, so we don't check organizer_id.
        // It simply deletes the event based on ID.
        const { error, count } = await supabase
            .from('events')
            .delete()
            .eq('id', eventId);

        if (error) {
            console.error('Admin Delete event error:', error);
            return res.status(500).json({ error: 'Delete failed', details: error.message });
        }
        
        if (count === 0) {
            return res.status(404).json({ error: 'Event not found.' });
        }
        
        res.json({ message: 'Event deleted successfully by Admin.' });
    } catch (err) {
        res.status(500).json({ error: 'Delete failed', details: err.message });
    }
});

// backend/app.js - Phase 3: Add Fetch Complaints Route

app.get('/api/admin/complaints', isLogged, isAdmin, async (req, res) => {
    try {
        // Fetch complaints from user_complaints table, joining with main_users
        // to get the user's name and email.
        const { data: complaints, error } = await supabase
            .from('user_complaints')
            .select(`
                id,
                message,
                submitted_at,
                user:user_id (
                    id,
                    name,
                    email,
                    role
                )
            `)
            .order('submitted_at', { ascending: false }); // Show newest first

        if (error) {
            console.error('Supabase Fetch Complaints Error:', error);
            return res.status(500).json({ error: 'Failed to fetch complaints list.', details: error.message });
        }

        // Return the structured data
        res.json(complaints || []);

    } catch (err) {
        console.error('Server error fetching complaints:', err);
        res.status(500).json({ error: 'Server error fetching complaints.' });
    }
});

// ADMIN STATS 

app.get('/api/admin/stats', isLogged, isAdmin, async (req, res) => {
    try {
        // Fetch total events
        const { count: totalEvents, error: eventError } = await supabase
            .from('events')
            .select('id', { count: 'exact', head: true });

        // Fetch total public users (role: 'user')
        const { count: totalUsers, error: userError } = await supabase
            .from('main_users')
            .select('id', { count: 'exact', head: true })
            .eq('role', 'user');

        // Fetch total organizers (role: 'organizer')
        const { count: totalOrganizers, error: organizerError } = await supabase
            .from('main_users')
            .select('id', { count: 'exact', head: true })
            .eq('role', 'organizer');
            
        // Fetch pending verification count
        const { count: pendingVerification, error: queueError } = await supabase
            .from('unverified_users')
            .select('id', { count: 'exact', head: true });

        if (eventError || userError || organizerError || queueError) {
             console.error('Admin Stats Fetch Error:', eventError || userError || organizerError || queueError);
             throw new Error('Database query failed');
        }

        res.json({
            totalEvents: totalEvents || 0,
            totalUsers: totalUsers || 0,
            totalOrganizers: totalOrganizers || 0,
            pendingVerification: pendingVerification || 0,
        });

    } catch (err) {
        // Send 500 status on crash
        res.status(500).json({ error: 'Failed to fetch dashboard statistics due to backend error.' });
    }
}); 

// --- END OF AUTH & ADMIN ROUTES ---

// --- START STAFF ROUTES (New) ---

// Middleware to verify staff role (CRITICAL for security)
const isStaff = (req, res, next) => {
  if (req.user.role !== 'staff') {
    return res.status(403).json({ error: 'Access denied: Staff only' });
  }
  next();
};

// POST /api/staff/validate-ticket - Checks the ticket ID and updates status
app.post('/api/staff/validate-ticket', isLogged, isStaff, async (req, res) => {
    const { bookingId } = req.body;
    const id = parseInt(bookingId, 10);

    if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid booking ID format.' });
    }

    try {
        // 1. Fetch the booking record
        const { data: booking, error } = await supabase
            .from('bookings')
            .select('status, event:event_id(name)')
            .eq('id', id)
            .single();

        if (error || !booking) {
            // If the ticket ID doesn't exist
            return res.status(404).json({ error: 'REJECTED: Ticket not found or invalid.' });
        }

        // 2. Check current status
        if (booking.status === 'checked_in') {
            return res.status(409).json({ 
                error: `REJECTED: Ticket ID ${id} for ${booking.event.name} already checked in.` 
            });
        }
        
        if (booking.status !== 'confirmed') {
            return res.status(403).json({ 
                error: `REJECTED: Ticket status is '${booking.status}'. Must be 'confirmed'.` 
            });
        }

        // 3. Mark the ticket as checked-in
        const { error: updateError } = await supabase
            .from('bookings')
            .update({ status: 'checked_in' })
            .eq('id', id);

        if (updateError) {
            console.error('Check-in update failed:', updateError);
            return res.status(500).json({ error: 'Validation failed due to database error.' });
        }

        // 4. Success message
        res.json({ 
            message: `APPROVED: Ticket ${id} for ${booking.event.name} checked in successfully!`
        });

    } catch (err) {
        console.error('Ticket validation server error:', err);
        res.status(500).json({ error: 'Internal server error during validation.' });
    }
});


// Staff Signup (Bypasses queue - goes directly to main_users)
app.post('/api/auth/signup/staff', async (req, res) => {
    const { name, email, contact, password } = req.body;
    
    if (!name || !email || !contact || !password) { 
        return res.status(400).json({ error: 'Name, email, contact, and password are required' });
    }
    
    try {
        const hash = await bcrypt.hash(password, 10);
        
        const { data, error } = await supabase
            .from('main_users')
            .insert([{ name, email, contact, password: hash, role: 'staff' }]) // CRITICAL: Role is 'staff'
            .select();
            
        if (error) {
            if (error.code === '23505') {
                return res.status(400).json({ error: 'Email already exists' });
            }
            console.error('Staff user creation failed:', error);
            return res.status(500).json({ error: 'Staff user creation failed', details: error.message });
        }
        
        res.status(201).json({ message: 'Staff account created successfully' });
    } catch (err) {
        console.error('Staff registration failed:', err);
        res.status(500).json({ error: 'Staff registration failed due to server error.' });
    }
});

// --- END STAFF ROUTES ---
// Event Routes
// --- START OF RESTORED ORGANIZER ROUTES ---

// 1. Create Event Route
app.post('/api/events/create', isLogged, isOrganizer, upload.single('image'), async (req, res) => {
    const { name, description, category } = req.body;
    
    if (!name || !category) {
        return res.status(400).json({ error: 'Name and category are required' });
    }

    let imageUrl = null;
    if (req.file) {
        try {
            const result = await new Promise((resolve, reject) => {
                cloudinary.uploader.upload_stream({ folder: 'events' }, (error, result) => {
                    if (error) {
                        console.error('Cloudinary upload error details:', error);
                        reject(error);
                    } else {
                        resolve(result);
                    }
                }).end(req.file.buffer);
            });
            imageUrl = result.secure_url;
        } catch (error) {
            console.error('Cloudinary upload error:', error.message, error);
            return res.status(500).json({ error: 'Image upload failed', details: error.message });
        }
    }

    try {
        const { data, error } = await supabase
            .from('events')
            .insert([{ organizer_id: req.user.id, name, description, category, image: imageUrl }])
            .select();
            
        if (error) {
            console.error('Database error:', error);
            return res.status(500).json({ error: 'Event creation failed', details: error.message });
        }
        
        res.status(201).json({ message: 'Event created', eventId: data[0].id });
        
    } catch (err) {
        console.error('Event creation failed:', err.message);
        res.status(500).json({ error: 'Event creation failed', details: err.message });
    }
});

// 2. Fetch My Events Route
app.get('/api/events/my-events', isLogged, isOrganizer, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('events')
            .select('*')
            .eq('organizer_id', req.user.id);
            
        if (error) {
            console.error('Failed to fetch events:', error);
            return res.status(500).json({ error: 'Failed to fetch events', details: error.message });
        }
        
        res.json(data);
    } catch (err) {
        console.error('Failed to fetch events:', err);
        res.status(500).json({ error: 'Failed to fetch events', details: err.message });
    }
});


// GET /api/events/:id (EventDetail)
app.get('/api/events/:id', isLogged, isOrganizer, async (req, res) => {
  const eventId = parseInt(req.params.id, 10);
  if (isNaN(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID: must be an integer' });
  }
  try {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('id', eventId)
      .eq('organizer_id', req.user.id);
    if (error) return res.status(500).json({ error: 'Failed to fetch event', details: error.message });
    if (data.length === 0) return res.status(404).json({ error: 'Event not found or not yours' });
    res.json(data[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch event', details: err.message });
  }
});


// PUT /api/events/:id/update
app.put('/api/events/:id/update', isLogged, isOrganizer, upload.single('image'), async (req, res) => {
  const eventId = parseInt(req.params.id, 10);
  if (isNaN(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID: must be an integer' });
  }
  const { name, description, category, venue_id } = req.body;
  let imageUrl = null;
  if (req.file) {
    try {
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream({ folder: 'events' }, (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }).end(req.file.buffer);
      });
      imageUrl = result.secure_url;
    } catch (error) {
      return res.status(500).json({ error: 'Image upload failed', details: error.message });
    }
  }
  const updates = {};
  if (name) updates.name = name;
  if (description) updates.description = description;
  if (category) updates.category = category;
  if (venue_id) updates.venue_id = venue_id;
  if (imageUrl) updates.image = imageUrl;
  if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'No fields to update' });

  try {
    const { error, count } = await supabase
      .from('events')
      .update(updates)
      .eq('id', eventId)
      .eq('organizer_id', req.user.id);
    if (error) return res.status(500).json({ error: 'Update failed', details: error.message });
    if (count === 0) return res.status(404).json({ error: 'Event not found or not yours' });
    res.json({ message: 'Event updated' });
  } catch (err) {
    res.status(500).json({ error: 'Update failed', details: err.message });
  }
});

// Optional: PUT /api/events/:eventId/schedules (to update all schedules for an event)
app.put('/api/events/:eventId/schedules', isLogged, isOrganizer, async (req, res) => {
  const eventId = parseInt(req.params.eventId, 10);
  if (isNaN(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID: must be an integer' });
  }
  const updates = req.body; // Expect { schedules: [{ id: ..., start_date: ..., end_date: ... }, ...] }
  if (!updates.schedules || !Array.isArray(updates.schedules)) {
    return res.status(400).json({ error: 'Invalid format: expect { schedules: [...] }' });
  }

  try {
    // Ownership check
    const { data: eventData, error: eventErr } = await supabase
      .from('events')
      .select('organizer_id')
      .eq('id', eventId)
      .single();
    if (eventErr || !eventData || eventData.organizer_id !== req.user.id) {
      return res.status(404).json({ error: 'Event not found or not yours' });
    }

    let successCount = 0;
    const errors = [];
    for (const schedUpdate of updates.schedules) {
      if (!schedUpdate.id) continue;
      const schedId = parseInt(schedUpdate.id, 10);
      const schedUpdates = {};
      if (schedUpdate.start_date !== undefined) schedUpdates.start_date = schedUpdate.start_date;
      if (schedUpdate.end_date !== undefined) schedUpdates.end_date = schedUpdate.end_date;
      if (Object.keys(schedUpdates).length === 0) continue;

      try {
        const { error: updateErr, count } = await supabase
          .from('schedule')
          .update(schedUpdates)
          .eq('id', schedId)
          .eq('event_id', eventId); // Additional safety check
        if (updateErr) {
          errors.push({ id: schedId, error: updateErr.message });
        } else if (count > 0) {
          successCount++;
        }
      } catch (err) {
        errors.push({ id: schedId, error: err.message });
      }
    }

    if (successCount === 0 && errors.length > 0) {
      return res.status(400).json({ error: 'No schedules updated', details: errors });
    }
    res.json({ message: `${successCount} schedules updated`, errors });
  } catch (err) {
    res.status(500).json({ error: 'Update failed', details: err.message });
  }
}); 

// DELETE /api/events/:id/delete
app.delete('/api/events/:id/delete', isLogged, isOrganizer, async (req, res) => {
  const eventId = parseInt(req.params.id, 10);
  if (isNaN(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID: must be an integer' });
  }
  console.log(`Attempting to delete event ID: ${eventId} for organizer ID: ${req.user.id}`);
  try {
    const { error, count } = await supabase
      .from('events')
      .delete()
      .eq('id', eventId)
      .eq('organizer_id', req.user.id);
    if (error) {
      console.error('Delete event error:', error);
      return res.status(500).json({ error: 'Delete failed', details: error.message });
    }
    if (count === 0) {
      console.log(`Event ID: ${eventId} not found or not owned by organizer ID: ${req.user.id}`);
      return res.status(404).json({ error: 'Event not found or not yours' });
    }
    console.log(`Event ID: ${eventId} deleted successfully`);
    res.json({ message: 'Event deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed', details: err.message });
  }
});

// GET /api/events/search - Search events by name
app.get('/api/events/search', isLogged, isOrganizer, async (req, res) => {
  const { q } = req.query; // Get search query from query parameters
  
  if (!q || q.trim() === '') {
    return res.status(400).json({ error: 'Search query is required' });
  }

  try {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('organizer_id', req.user.id)
      .ilike('name', `%${q}%`) // Case-insensitive search
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Search events error:', error);
      return res.status(500).json({ error: 'Failed to search events', details: error.message });
    }

    res.json(data || []);
  } catch (err) {
    console.error('Search events catch error:', err);
    res.status(500).json({ error: 'Failed to search events', details: err.message });
  }
});

// Venue Routes (CreateVenue.jsx, SelectVenue.jsx)
app.post('/api/venues/create', isLogged, isOrganizer, async (req, res) => {
  const { name, address } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });
  try {
    const { data, error } = await supabase
      .from('venues')
      .insert([{ organizer_id: req.user.id, name, address }])
      .select();
    if (error) {
      console.error('Venue creation error:', error);
      return res.status(500).json({ error: 'Venue creation failed', details: error.message });
    }
    res.status(201).json({ venueId: data[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Venue creation failed', details: err.message });
  }
});

app.get('/api/venues/my-venues', isLogged, isOrganizer, async (req, res) => {
  try {
    const { data, error } = await supabase.from('venues').select('*').eq('organizer_id', req.user.id);
    if (error) return res.status(500).json({ error: 'Failed to fetch venues', details: error.message });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch venues', details: err.message });
  }
});


// Assign venue to event
app.put('/api/events/:id/assign-venue', isLogged, isOrganizer, async (req, res) => {
  const eventId = parseInt(req.params.id, 10);
  if (isNaN(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID: must be an integer' });
  }
  const { venueId } = req.body;
  if (!venueId) return res.status(400).json({ error: 'Venue ID required' });
  try {
    const { error, count } = await supabase
      .from('events')
      .update({ venue_id: venueId })
      .eq('id', eventId)
      .eq('organizer_id', req.user.id);
    if (error) return res.status(500).json({ error: 'Assign failed', details: error.message });
    if (count === 0) return res.status(404).json({ error: 'Event not found or not yours' });
    res.json({ message: 'Venue assigned' });
  } catch (err) {
    res.status(500).json({ error: 'Assign failed', details: err.message });
  }
});

// Screen Routes (Used in venue setup)
app.post('/api/screens/create', isLogged, isOrganizer, async (req, res) => {
  const venueId = req.body.venueId || req.body.venue_id || req.body.venue;
  const screenNumber = req.body.screenNumber || req.body.screen_number || req.body.screen;
  const layout = req.body.layout || req.body.Layout || req.body.lay;
  if (!venueId || !screenNumber || !layout) return res.status(400).json({ error: 'Venue ID, Screen Number, and Layout required' });
  try {
    const { data: venues, error: venueError } = await supabase
      .from('venues')
      .select('id')
      .eq('id', venueId)
      .eq('organizer_id', req.user.id);
    if (venueError || venues.length === 0) return res.status(404).json({ error: 'Venue not found or not yours' });

    console.log('Creating screen with:', { venueId, screenNumber, layout });
    const { data, error } = await supabase
      .from('screens')
      .insert([{ venue_id: venueId, screen_number: screenNumber, layout }])
      .select();
    if (error) {
      console.error('Screen creation error:', error);
      return res.status(500).json({ error: 'Screen creation failed', details: error.message });
    }
    res.status(201).json({ screenId: data[0].id });
  } catch (error) {
    console.error('Screen creation error:', error);
    res.status(500).json({ error: 'Screen creation failed', details: error.message });
  }
});

app.get('/api/screens/:venueId', isLogged, isOrganizer, async (req, res) => {
  try {
    const { data: venues, error: venueError } = await supabase
      .from('venues')
      .select('id')
      .eq('id', req.params.venueId)
      .eq('organizer_id', req.user.id);
    if (venueError || venues.length === 0) return res.status(404).json({ error: 'Venue not found or not yours' });

    const { data, error } = await supabase.from('screens').select('*').eq('venue_id', req.params.venueId);
    if (error) return res.status(500).json({ error: 'Failed to fetch screens', details: error.message });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch screens', details: err.message });
  }
});

app.get('/api/screens/id/:screenId', isLogged, isOrganizer, async (req, res) => {
  const screenId = req.params.screenId;
  try {
    const { data, error } = await supabase
      .from('screens')
      .select('*, venue:venue_id (organizer_id)')
      .eq('id', screenId)
      .single();
    if (error) {
      console.error('Fetch screen error:', error);
      return res.status(500).json({ error: 'Failed to fetch screen', details: error.message });
    }
    if (!data || data.venue.organizer_id !== req.user.id) {
      return res.status(404).json({ error: 'Screen not found or not yours' });
    }
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch screen', details: err.message });
  }
});

// Schedule Routes (ScheduleSetup.jsx)
app.get('/api/schedules/:eventId', isLogged, isOrganizer, async (req, res) => {
  const eventId = parseInt(req.params.eventId, 10);
  if (isNaN(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID: must be an integer' });
  }
  try {
    // Ownership check
    const { data: eventData, error: eventErr } = await supabase
      .from('events')
      .select('organizer_id')
      .eq('id', eventId)
      .single();
    if (eventErr || !eventData || eventData.organizer_id !== req.user.id) {
      return res.status(404).json({ error: 'Event not found or not yours' });
    }

    const { data, error } = await supabase.from('schedule').select('*').eq('event_id', eventId);
    if (error) return res.status(500).json({ error: 'Failed to fetch schedules', details: error.message });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch schedules', details: err.message });
  }
});

app.post('/api/schedules/create', isLogged, isOrganizer, async (req, res) => {
  const { eventId, screenId, numOfShowsPerDay, startDate, endDate } = req.body;
  if (!eventId || !screenId || !numOfShowsPerDay || !startDate || !endDate) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  try {
    const { data, error } = await supabase
      .from('schedule')
      .insert([{ event_id: eventId, screen_id: screenId, num_of_shows_per_day: numOfShowsPerDay, start_date: startDate, end_date: endDate }])
      .select();
    if (error) {
      console.error('Schedule creation error:', error);
      return res.status(500).json({ error: 'Schedule creation failed', details: error.message });
    }
    res.status(201).json({ scheduleId: data[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Schedule creation failed', details: err.message });
  }
});

// PUT /api/schedules/:id (for updating individual schedule)
app.put('/api/schedules/:id', isLogged, isOrganizer, async (req, res) => {
  const schedId = parseInt(req.params.id, 10);
  if (isNaN(schedId)) {
    return res.status(400).json({ error: 'Invalid schedule ID: must be an integer' });
  }
  const { start_date, end_date } = req.body;
  const updates = {};
  if (start_date !== undefined) updates.start_date = start_date;
  if (end_date !== undefined) updates.end_date = end_date;
  if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'No fields to update' });

  try {
    // Ownership check via event (correct join syntax)
    const { data: sched, error: fetchErr } = await supabase
      .from('schedule')
      .select('*, events:event_id(organizer_id)')
      .eq('id', schedId)
      .single();
    if (fetchErr || !sched || sched.events.organizer_id !== req.user.id) {
      return res.status(404).json({ error: 'Schedule not found or not yours' });
    }

    const { error, count } = await supabase
      .from('schedule')
      .update(updates)
      .eq('id', schedId);
    if (error) return res.status(500).json({ error: 'Update failed', details: error.message });
    if (count === 0) return res.status(404).json({ error: 'Schedule not found' });
    res.json({ message: 'Schedule updated' });
    } catch (err) {
    res.status(500).json({ error: 'Update failed', details: err.message });
  }
});

// Shows Routes (Part of Schedule Setup)
app.get('/api/shows/:scheduleId', isLogged, isOrganizer, async (req, res) => {
  const scheduleId = parseInt(req.params.scheduleId, 10);
  if (isNaN(scheduleId)) {
    return res.status(400).json({ error: 'Invalid schedule ID: must be an integer' });
  }
  try {
    // Ownership check (via schedule -> event)
    const { data: sched, error: schedErr } = await supabase
      .from('schedule')
      .select('*, events:event_id(organizer_id)')
      .eq('id', scheduleId)
      .single();
    if (schedErr || !sched || sched.events.organizer_id !== req.user.id) {
      return res.status(404).json({ error: 'Schedule not found or not yours' });
    }

    const { data, error } = await supabase.from('shows').select('*').eq('schedule_id', scheduleId);
    if (error) return res.status(500).json({ error: 'Failed to fetch shows', details: error.message });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch shows', details: err.message });
  }
});

app.post('/api/shows/create', isLogged, isOrganizer, async (req, res) => {
  const shows = req.body; // Expecting an array of { scheduleId, startTime, endTime, amPm }
  if (!Array.isArray(shows) || shows.length === 0) {
    return res.status(400).json({ error: 'Invalid shows data: must be a non-empty array' });
  }
  const insertData = shows.map(s => {
    const scheduleId = parseInt(s.scheduleId, 10);
    if (isNaN(scheduleId)) {
      throw new Error(`Invalid schedule ID: ${s.scheduleId} must be an integer`);
    }
    return {
      schedule_id: scheduleId,
      start_time: s.startTime,
      end_time: s.endTime,
      am_pm: s.amPm
    };
  });
  try {
    const { error, count } = await supabase.from('shows').insert(insertData);
    if (error) {
      console.error('Shows creation error:', error);
      return res.status(500).json({ error: 'Failed to create shows', details: error.message });
    }
    res.status(201).json({ message: 'Shows created successfully', inserted: count });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create shows', details: err.message });
  }
});

app.put('/api/shows/:id', isLogged, isOrganizer, async (req, res) => {
  console.log('PUT /api/shows/:id body:', req.body);
  const showId = parseInt(req.params.id, 10);
  if (isNaN(showId)) return res.status(400).json({ error: 'Invalid show id' });

  const { start_time, end_time, am_pm, prices } = req.body;

  try {
    // Build update object
    const updates = {};
    if (start_time !== undefined) updates.start_time = start_time;
    if (end_time !== undefined) updates.end_time = end_time;
    if (am_pm !== undefined) updates.am_pm = am_pm;

    // Update show times if there are any updates
    let showData = null;
    if (Object.keys(updates).length > 0) {
      const { data, error: showError } = await supabase
        .from('shows')
        .update(updates)
        .eq('id', showId)
        .select()
        .single();

      if (showError) {
        console.error('Show update error:', showError);
        return res.status(500).json({ error: 'Failed to update show', details: showError.message });
      }
      showData = data;
    }

    // Upsert prices if provided
    let priceResult = null;
    if (Array.isArray(prices) && prices.length > 0) {
      const rows = prices.map(p => ({
        show_id: showId,
        seat_type: p.seat_type,
        price: parseInt(p.price)
      }));

      const { data: priceData, error: priceError } = await supabase
        .from('prices')
        .upsert(rows, { onConflict: 'show_id,seat_type' })
        .select();

      if (priceError) {
        console.error('Price upsert error:', priceError);
        return res.status(500).json({ error: 'Failed to upsert prices', details: priceError.message });
      }
      priceResult = priceData;
    }

    return res.json({ 
      message: 'Show updated successfully',
      show: showData, 
      prices: priceResult 
    });
  } catch (err) {
    console.error('Unexpected error updating show:', err);
    return res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// Prices Routes (PriceSetup.jsx)
app.get('/api/prices/:showId', isLogged, isOrganizer, async (req, res) => {
  const showId = parseInt(req.params.showId, 10);
  if (isNaN(showId)) {
    return res.status(400).json({ error: 'Invalid show ID: must be an integer' });
  }
  try {
    const { data, error } = await supabase.from('prices').select('*').eq('show_id', showId);
    if (error) {
      console.error('Fetch prices error:', error);
      return res.status(500).json({ error: 'Failed to fetch prices', details: error.message });
    }
    res.json(data);
  } catch (err) {
    console.error('Fetch prices catch error:', err);
    res.status(500).json({ error: 'Failed to fetch prices', details: err.message });
  }
});

app.post('/api/prices/create', isLogged, isOrganizer, async (req, res) => {
  const prices = req.body; // Expecting an array of { showId, seatType, price }
  
  console.log('Received prices data:', prices);
  
  if (!Array.isArray(prices) || prices.length === 0) {
    return res.status(400).json({ error: 'Invalid prices data: must be a non-empty array' });
  }

  try {
    // Validate and prepare data
    const upsertData = prices.map((p, index) => {
      const showId = parseInt(p.showId, 10);
      const price = parseFloat(p.price);
      
      if (isNaN(showId)) {
        throw new Error(`Invalid show ID at index ${index}: ${p.showId} must be an integer`);
      }
      if (isNaN(price) || price < 0) {
        throw new Error(`Invalid price at index ${index}: ${p.price} must be a valid positive number`);
      }
      if (!p.seatType || typeof p.seatType !== 'string') {
        throw new Error(`Invalid seat type at index ${index}: ${p.seatType}`);
      }

      return {
        show_id: showId,
        seat_type: p.seatType.trim(),
        price: price
      };
    });

    console.log('Prepared upsert data:', upsertData);

    // First, try to insert/update the prices
    const { data, error } = await supabase
      .from('prices')
      .upsert(upsertData, { 
        onConflict: 'show_id,seat_type'
      })
      .select();

    if (error) {
      console.error('Prices upsert error:', error);
      
      // Check if it's a constraint error
      if (error.code === '23505' || error.message.includes('duplicate')) {
        return res.status(409).json({ 
          error: 'Duplicate price entry', 
          details: error.message 
        });
      }
      
      // Check if it's a foreign key error
      if (error.code === '23503' || error.message.includes('foreign key')) {
        return res.status(400).json({ 
          error: 'Invalid show_id: Show does not exist', 
          details: error.message 
        });
      }
      
      return res.status(500).json({ 
        error: 'Failed to create/update prices', 
        details: error.message,
        code: error.code 
      });
    }

    console.log('Upsert successful, data:', data);

    // Handle null data case
    const affectedCount = data ? data.length : 0;

    res.status(201).json({ 
      message: 'Prices created/updated successfully', 
      affected: affectedCount,
      data: data || []
    });

  } catch (err) {
    console.error('Prices creation catch error:', err);
    res.status(400).json({ 
      error: 'Failed to create/update prices', 
      details: err.message 
    });
  }
});

app.put('/api/prices/:id', isLogged, isOrganizer, async (req, res) => {
  const priceId = parseInt(req.params.id, 10);
  if (isNaN(priceId)) {
    return res.status(400).json({ error: 'Invalid price ID: must be an integer' });
  }
  const { price: newPrice, seat_type } = req.body;
  const updates = {};
  if (newPrice !== undefined) updates.price = parseInt(newPrice);
  if (seat_type !== undefined) updates.seat_type = seat_type;
  if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'No fields to update' });

  try {
    // Ownership check (via price -> show -> schedule -> event)
    const { data: pr, error: fetchErr } = await supabase
      .from('prices')
      .select(`
        *,
        show:show_id (
          *,
          schedule:schedule_id (
            *,
            events:event_id(organizer_id)
          )
        )
      `)
      .eq('id', priceId)
      .single();
    if (fetchErr || !pr || !pr.show || !pr.show.schedule || !pr.show.schedule.events || pr.show.schedule.events.organizer_id !== req.user.id) {
      return res.status(404).json({ error: 'Price not found or not yours' });
    }

    const { error, count } = await supabase
      .from('prices')
      .update(updates)
      .eq('id', priceId);
    if (error) return res.status(500).json({ error: 'Update failed', details: error.message });
    if (count === 0) return res.status(404).json({ error: 'Price not found' });
    res.json({ message: 'Price updated' });
  } catch (err) {
    res.status(500).json({ error: 'Update failed', details: err.message });
  }
});

app.delete('/api/prices/:id', isLogged, isOrganizer, async (req, res) => {
  const priceId = parseInt(req.params.id, 10);
  if (isNaN(priceId)) {
    return res.status(400).json({ error: 'Invalid price ID: must be an integer' });
  }
  try {
    // Ownership check (same as above)
    const { data: pr, error: fetchErr } = await supabase
      .from('prices')
      .select(`
        *,
        show:show_id (
          *,
          schedule:schedule_id (
            *,
            events:event_id(organizer_id)
          )
        )
      `)
      .eq('id', priceId)
      .single();
    if (fetchErr || !pr || !pr.show || !pr.show.schedule || !pr.show.schedule.events || pr.show.schedule.events.organizer_id !== req.user.id) {
      return res.status(404).json({ error: 'Price not found or not yours' });
    }

    const { error, count } = await supabase
      .from('prices')
      .delete()
      .eq('id', priceId);
    if (error) return res.status(500).json({ error: 'Delete failed', details: error.message });
    if (count === 0) return res.status(404).json({ error: 'Price not found' });
    res.json({ message: 'Price deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed', details: err.message });
  }
});

// --- END OF RESTORED ORGANIZER ROUTES ---

// Ratings Route (New)
app.post('/api/ratings', isLogged, async (req, res) => {
  const { bookingId, eventId, rating } = req.body;
  const userId = req.user.id;

  if (!bookingId || !eventId || !rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Invalid rating data' });
  }

  try {
    const { data: booking, error: bookingErr } = await supabase
      .from('bookings')
      .select('status, show_date')
      .eq('id', bookingId)
      .eq('user_id', userId)
      .single();

    if (bookingErr || !booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const isCompleted = booking.status.toLowerCase() === 'completed';
    const isPast = new Date(booking.show_date) < new Date();

    if (!isCompleted && !isPast) {
      return res.status(403).json({ error: 'Can only rate completed or past events' });
    }

    const { data: existing, error: existErr } = await supabase
      .from('ratings')
      .select('id')
      .eq('booking_id', bookingId)
      .eq('user_id', userId);

    if (existErr) throw existErr;
    if (existing && existing.length > 0) {
      return res.status(400).json({ error: 'You have already rated this event' });
    }

    const { error: insertErr } = await supabase
      .from('ratings')
      .insert({ booking_id: bookingId, user_id: userId, event_id: eventId, rating });

    if (insertErr) throw insertErr;

    const { data: ratings, error: statsErr } = await supabase
      .from('ratings')
      .select('rating')
      .eq('event_id', eventId);

    if (statsErr) throw statsErr;

    const count = ratings.length;
    const avg = count > 0 ? ratings.reduce((sum, r) => sum + r.rating, 0) / count : 0;

    const { error: updateErr } = await supabase
      .from('events')
      .update({ "avgRating": avg.toFixed(2), "ratingCount": count })
      .eq('id', eventId);

    if (updateErr) throw updateErr;

    res.json({ message: 'Rating submitted successfully', avgRating: avg.toFixed(2) });
  } catch (err) {
    console.error('Rating error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// User Routes
const userRoutes = require('./userRoutes');
app.use('/api/users', userRoutes);



const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));