// backend/middleware.js

const jwt = require('jsonwebtoken');

// Define functions without 'module.exports'
const isLogged = (req, res, next) => {
  // ... (Your existing isLogged logic)
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'You must be logged in' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user; 
    next();
  });
};

const isAdmin = (req, res, next) => {
    // ... (Your existing isAdmin logic)
    if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied: Administrators only' });
    }
    next();
};

// <--- CRITICAL: Export both as properties of ONE object --->
module.exports = {
    isLogged,
    isAdmin
};