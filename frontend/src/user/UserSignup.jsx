// UserSignup.jsx
import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
// import './components/Signup.css';  // Reuse the same CSS (or create UserSignup.css if needed)

const UserSignup = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate(); // Hook for navigation

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Send data to the backend for direct insertion into main_users
      const res = await axios.post('http://localhost:5000/api/users/signup', { name, email, contact, password });
      
      // *** CRITICAL CHANGE: DO NOT store token/user data here. ***
      // localStorage.setItem('token', res.data.token); // REMOVED
      // localStorage.setItem('user', JSON.stringify(res.data.user)); // REMOVED
      
      toast.success(res.data.message || 'Signup successful! Please log in.', {
        position: "top-right",
        autoClose: 3000,
      });
      
      // Redirect to the login page
      navigate('/login'); 
    } catch (err) {
      console.error('User Signup error:', err.response?.data?.error || err.message);
      toast.error('Signup failed: ' + (err.response?.data?.error || 'Unknown error'), {
        position: "top-right",
        autoClose: 4000,
      });
    }
  };


  return (
    <>
      <div className="signup">
        <div className="left_signup">
          <div className="ls-top">
            <h2>Bookmyshow</h2>
          </div>
          <div className="ls-bottom">
            <h1>Join as a User!</h1>
            <p>Sign up to book events and more on BookMyShow</p>
          </div>
        </div>
        <div className="right_signup">
          <h1>Create a User Account</h1>
          <form onSubmit={handleSubmit}>
            <label htmlFor="name">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your name" id='name' /> <br />
            <label htmlFor="email">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" id='email' /> <br />
            <label htmlFor="number">Contact No (Optional)</label>
            <input type="text" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Contact Number" id='number' /> <br />
            <label htmlFor="password">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Set Password" id='password' /> <br />
            <button type="submit">Signup</button>
          </form>

          <div className="rs-bottom">
            <div className="rs-bottom-btn">
              <button><i className="fa-brands fa-google"></i>Continue with Google</button>
              <button><i className="fa-brands fa-apple"></i>Continue with Apple</button>
            </div>

            <hr />
            <div className="ha">
              <p>Already have an account? <a href="/login">Login</a></p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default UserSignup;