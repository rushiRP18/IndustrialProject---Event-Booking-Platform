import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';

const StaffSignup = () => {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [contact, setContact] = useState('');
    const [password, setPassword] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // HITS THE BACKEND ROUTE THAT INSERTS DIRECTLY TO main_users (role: staff)
            const res = await axios.post('http://localhost:5000/api/auth/signup/staff', { 
                name, 
                email, 
                contact, 
                password 
            });
            
            // Clear form
            setName('');
            setEmail('');
            setContact('');
            setPassword('');
            
            toast.success(res.data.message || 'Staff Account Created! Please log in.', {
                position: "top-right",
                autoClose: 3000,
            });
            
            // Redirect immediately to the Staff Login page
            navigate('/staff/login'); 
            
        } catch (err) {
            console.error('Staff Signup error:', err.response?.data?.error || err.message);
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
                        <h2>Staff Portal</h2>
                    </div>
                    <div className="ls-bottom">
                        <h1>Staff Registration</h1>
                        <p>Register an internal account for ticket validation access.</p>
                    </div>
                </div>
                <div className="right_signup">
                    <h1>Register Staff Account</h1>
                    <form onSubmit={handleSubmit}>
                        <label htmlFor="name">Name</label>
                        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter full name" id='name' required /> <br />
                        
                        <label htmlFor="email">Email</label>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter staff email" id='email' required /> <br />
                        
                        <label htmlFor="number">Contact No</label>
                        <input type="text" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Contact Number" id='number' /> <br />
                        
                        <label htmlFor="password">Password</label>
                        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder=" Set Secure Password" id='password' required /> <br />
                        
                        <button type="submit">Create Staff Account</button>
                    </form>


                    <div className="rs-bottom">
                        <hr />
                        <div className="ha">
                            <p>Already registered? <Link to="/staff/login">Staff Login</Link></p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default StaffSignup;