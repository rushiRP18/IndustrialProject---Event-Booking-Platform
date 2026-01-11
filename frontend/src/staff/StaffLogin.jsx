import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { jwtDecode } from 'jwt-decode';

const StaffLogin = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Use the unified login endpoint
            const res = await axios.post('http://localhost:5000/api/auth/login', { email, password });
            
            const { token, user } = res.data;

            if (user.role === 'staff') {
                // Successful staff login
                localStorage.setItem('token', token);
                localStorage.setItem('user', JSON.stringify(user));

                toast.success(`Welcome back, Staff Member ${user.name || ''}!`, {
                    position: "top-right",
                    autoClose: 3000,
                });
                navigate('/staff/dashboard'); // Redirect to the scanner dashboard

            } else {
                // User authenticated, but their role is NOT staff
                toast.error('Access Denied: Not an authorized Staff account.', {
                    position: "top-right",
                    autoClose: 4000,
                });
                // Clear token/redirect to prevent unauthorized access
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                navigate('/login'); 
            }

        } catch (err) {
            console.error('Staff Login error:', err.response?.data?.message || err.message);
            toast.error('Login failed: Check credentials or ensure account role is Staff.');
        }
    };

    return (
        <>
            <div className="signup">
                <div className="left_signup">
                    <div className="ls-top">
                        <h2>Staff Portal</h2>
                    </div>
                    <div className="ls-bottom">
                        <h1>Entry Validation Scanner</h1>
                        <p>Authenticate and validate tickets for event entry.</p>
                    </div>
                </div>
                
                <div className="right_signup">
                    <h1>Staff Log In</h1>
                    <form onSubmit={handleSubmit}>
                        <label htmlFor="email">Email</label>
                        <input 
                            type="email" 
                            value={email} 
                            onChange={(e) => setEmail(e.target.value)} 
                            placeholder="Enter your staff email" 
                            id='email' 
                            required
                        /> <br />
                        <label htmlFor="password">Password</label>
                        <input 
                            type="password" 
                            value={password} 
                            onChange={(e) => setPassword(e.target.value)} 
                            placeholder="Enter Password" 
                            id='password' 
                            required
                        /> <br />
                        <button type="submit">Log In to Scanner</button>
                    </form>


                    <div className="rs-bottom">
                        <hr />
                        <div className="ha">
                            {/* Staff Signup link for internal use */}
                            <p>Need a Staff account? <Link to="/staff/signup">Register Here</Link></p>
                            {/* Link back to public login */}
                            <p>Not Staff? <Link to="/login">Go to Public Login</Link></p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default StaffLogin;