import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
// import './Signup.css'; // Assuming you reuse the general Signup CSS

const AdminSignup = () => {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [contact, setContact] = useState('');
    const [password, setPassword] = useState('');
    const navigate = useNavigate();

    // NOTE: This handleSubmit sends data to a new, hypothetical backend route:
    // /api/auth/signup/admin, which must enforce the role='admin'
    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Using a new endpoint dedicated to creating admins
            const res = await axios.post('http://localhost:5000/api/auth/signup/admin', { 
                name, 
                email, 
                contact, 
                password 
            });
            
            // Note: We don't log the admin in immediately for security, 
            // we redirect them to the admin login page.
            toast.success('Admin account created! Please log in.', {
                position: "top-right",
                autoClose: 3000,
            });
            navigate('/admin/login'); // Redirect to the specific Admin Login page
            
        } catch (err) {
            console.error('Admin Signup error:', err.response?.data?.error || err.message);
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
                        <h2>Admin Portal</h2>
                    </div>
                    <div className="ls-bottom">
                        <h1>New Administrator Registration</h1>
                        <p>Register a new super-user account for system access.</p>
                    </div>
                </div>
                <div className="right_signup">
                    <h1>Register Admin Account</h1>
                    <form onSubmit={handleSubmit}>
                        <label htmlFor="name">Name</label>
                        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter full name" id='name' required /> <br />
                        
                        <label htmlFor="email">Email</label>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter admin email" id='email' required /> <br />
                        
                        <label htmlFor="number">Contact No</label>
                        <input type="text" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Contact Number" id='number' /> <br />
                        
                        <label htmlFor="password">Password</label>
                        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder=" Set Secure Password" id='password' required /> <br />
                        
                        <button type="submit">Create Admin Account</button>
                    </form>


                    <div className="rs-bottom">
                        <div className="rs-bottom-btn">
                            {/* Disabled external login buttons for Admin security */}
                            <button disabled style={{ opacity: 0.5 }}><i className="fa-brands fa-google"></i>Google</button>
                            <button disabled style={{ opacity: 0.5 }}><i className="fa-brands fa-apple"></i>Apple</button>
                        </div>

                        <hr />
                        <div className="ha">
                            <p>Already have an admin account? <a href="/admin/login">Admin Login</a></p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default AdminSignup;
