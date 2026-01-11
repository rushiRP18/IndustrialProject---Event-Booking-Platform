// Login.jsx
import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import './Login.css';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';


const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate(); // Hook for navigation

  // Login.jsx
  // const handleSubmit = async (e) => {
  //   e.preventDefault();
  //   try {
  //     const res = await axios.post('http://localhost:5000/api/auth/login', { email, password });
  //     localStorage.setItem('token', res.data.token);
  //     localStorage.setItem('user', JSON.stringify(res.data.user));
  //     toast.success('Login successful', {
  //       position: "top-right",
  //       autoClose: 3000,
  //     });
  //     navigate('/dashboard'); // Already set, but confirm
  //   } catch (err) {
  //     console.error('Login error:', err.response?.data?.message || err.message);
  //     toast.error('Login failed: ' + (err.response?.data?.message || 'Unknown error'), {
  //       position: "top-right",
  //       autoClose: 4000,
  //     });
  //   }
  const handleSubmit = async (e) => {
  e.preventDefault();
  try {
    const res = await axios.post('http://localhost:5000/api/auth/login', { email, password });
    localStorage.setItem('token', res.data.token);
    localStorage.setItem('user', JSON.stringify(res.data.user));
    toast.success('Login successful', {
      position: "top-right",
      autoClose: 3000,
    });
    
    // NEW: Role-based redirect
    const userRole = res.data.user.role;
    if (userRole === 'organizer') {
      navigate('/dashboard');
    } else if (userRole === 'user') {
      navigate('/user/dashboard');
    } else {
      toast.error('Unknown role');
      navigate('/');  // Fallback to home
    }
  } catch (err) {
    console.error('Login error:', err.response?.data?.message || err.message);
    toast.error('Login failed: ' + (err.response?.data?.message || 'Unknown error'), {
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
            <h1>Join Us Today!</h1>
            <p>Partner with us & get listed on BookMyShow</p>
          </div>
        </div>
        <div className="right_signup">
          <h1>Get Started</h1>
          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" id='email' /> <br />
            <label htmlFor="password">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder=" Enter Password" id='password' /> <br />
            <button type="submit">Login</button>
          </form>


          <div className="rs-bottom">
            <div className="rs-bottom-btn">
              <button><i className="fa-brands fa-google"></i>Continue with Google</button>
              <button><i className="fa-brands fa-apple"></i>Continue with Apple</button>
            </div>

            <hr />
            <div className="ha">
              <p>Don't have an account? <a href="/signup/organizer">Signup</a></p>
            </div>
          </div>
        </div>
      </div>

    </>

  );
};

export default Login;