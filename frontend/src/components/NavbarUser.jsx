import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './Navbar.css';

function NavbarUser() {
  const [user, setUser] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      axios.get('http://localhost:5000/api/auth/check', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => {
          setUser(res.data.user);
          localStorage.setItem('user', JSON.stringify(res.data.user)); // Update localStorage if needed
        })
        .catch((err) => {
          console.error('Auth check failed:', err);
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        });
    }
  }, []);


 const handleMyBookings = () => {
    navigate('/user/bookings');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setShowDropdown(false);
    navigate('/');
  };

  return (
    <>
      <div className="nav">
        <div className='left-nav'>
          <p>BookMyShow</p>
          <span>
            <a onClick={handleMyBookings} style={{ cursor: 'pointer' }}>My Bookings</a>
            {/* <a href="#">Corporate</a> */}
          </span>
        </div>
        <div className='right-nav'>
          <select className="location">
            <option>Pune</option>
          </select>
          {user ? (
            <div className="user-profile" onClick={() => setShowDropdown(!showDropdown)}>
              <i className="fa-regular fa-circle-user"></i>
              <p>Hello, {user.name}</p>
              {showDropdown && (
                <div className="dropdown">
                  <button onClick={handleLogout}>Logout</button>
                </div>
              )}
            </div>
          ) : (
            <button onClick={() => navigate('/signup/organizer')}>Get Started</button>
          )}
        </div>
      </div>
    </>
  );
}

export default NavbarUser;