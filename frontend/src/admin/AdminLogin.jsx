import { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom'; // <-- ADD Link HERE
// NOTE: You will need to copy the CSS styles from Login.css 
// and potentially rename it or reuse the classes in a dedicated AdminLogin.css
// import './AdminLogin.css'; 
import { toast } from 'react-toastify';
// No need for ToastContainer import here, as it's typically in App.jsx


const AdminLogin = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.post('http://localhost:5000/api/auth/login', { email, password });
            
            const { token, user } = res.data;

            if (user.role === 'admin') {
                // Successful admin login
                localStorage.setItem('token', token);
                localStorage.setItem('user', JSON.stringify(user));

                toast.success(`Welcome, Administrator ${user.name || ''}!`, {
                    position: "top-right",
                    autoClose: 3000,
                });
                navigate('/admin');

            } else {
                // User authenticated, but their role is NOT admin (e.g., 'organizer' or 'user')
                toast.error('Access Denied: Not an authorized Admin account.', {
                    position: "top-right",
                    autoClose: 4000,
                });
                // Note: The token is still valid, so you might clear it or redirect to the correct user dashboard
                navigate('/login'); 
            }

        } catch (err) {
            console.error('Admin Login error:', err.response?.data?.error || err.message);
            toast.error('Login failed: ' + (err.response?.data?.error || 'Unknown authentication error'), {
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
                        <h1>System Control Center</h1>
                        <p>Manage all users, events, and venues for BookMyShow.</p>
                    </div>
                </div>
                
                <div className="right_signup">
                    <h1>Admin Log In</h1>
                    <form onSubmit={handleSubmit}>
                        <label htmlFor="email">Email</label>
                        <input 
                            type="email" 
                            value={email} 
                            onChange={(e) => setEmail(e.target.value)} 
                            placeholder="Enter your admin email" 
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
                        <button type="submit">Log In to Admin Panel</button>
                    </form>


                    <div className="rs-bottom">
                        <hr />
                        <div className="ha">
                            {/* FIX 1: Change <a> to <Link> and href to to */}
                            <p>Need an Admin account? <Link to="/admin/signup">Register Here</Link></p>
                            {/* FIX 2: Change <a> to <Link> and href to to */}
                            <p>Not an Admin? <Link to="/login">Go to Public Login</Link></p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default AdminLogin;