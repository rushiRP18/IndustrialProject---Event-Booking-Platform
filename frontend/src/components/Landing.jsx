// Landing.jsx - RESTORES ORIGINAL ORGANIZER FLOW

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode'; // Required for client-side role check
import Navbar from './navbar';
import './landing.css';
import Footer from './Footer';

function Landing() {
    const [wordIndex, setWordIndex] = useState(0);
    const navigate = useNavigate();

    const words = ['List', 'Manage', 'Analyse'];

    // Function to check token and redirect based on role
    // This function is the core of the multi-role redirection system
    const redirectUserByRole = (token) => {
        try {
            const user = jwtDecode(token);
            const userRole = user.role;

            // Navigate based on role
            if (userRole === 'admin') {
                navigate('/admin'); // Admin goes to the base path, which loads the Dashboard Overview
            } else if (userRole === 'organizer') {
                navigate('/dashboard'); // Organizer dashboard
            } else if (userRole === 'user') {
                navigate('/user/dashboard'); // Standard User dashboard
            } else {
                return false; // Unknown role, treat as unauthenticated flow
            }
            return true;
        } catch (error) {
            // Token expired or invalid, clear token and fail redirect
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            return false;
        }
    };


    const handleAuthCheckAndRedirect = async (defaultRedirect) => {
        const token = localStorage.getItem('token');
        if (!token) {
            // If no token, use the default redirect path (e.g., /signup/organizer)
            navigate(defaultRedirect);
            return;
        }

        // 1. Check if the token is valid with a quick API call
        try {
            const res = await axios.get('http://localhost:5000/api/auth/check', {
                headers: { Authorization: `Bearer ${token}` },
            });

            // 2. If the API confirms the token is valid, use the client-side role check for immediate redirection
            if (res.data.user?.role) {
                redirectUserByRole(token);
            } else {
                navigate(defaultRedirect);
            }

        } catch (err) {
            // Token is invalid/expired, clear it and redirect to the default link
            console.error('Auth check failed:', err.response?.data?.error || err.message);
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            navigate(defaultRedirect);
        }
    };

    // --- RESTORED ORIGINAL FLOW ---
    const handleListYourShow = () => {
        handleAuthCheckAndRedirect('/signup/organizer');
    };

    const handleGetStarted = () => {
        // Original behavior: If authenticated (Admin/Org/User), redirect to dashboard.
        // If not authenticated, default to the Organizer signup flow.
        handleAuthCheckAndRedirect('/signup/organizer');
    };
    // --- END RESTORED ORIGINAL FLOW ---

    useEffect(() => {
        const totalDuration = 3000;
        const interval = setInterval(() => {
            setWordIndex((prev) => (prev + 1) % words.length);
        }, totalDuration);
        return () => clearInterval(interval);
    }, [words.length]);

    return (
        <div>
            <Navbar />
            <div className="home">
                <div className="left-home">
                    <h1>
                        <div className="word-container">
                            {words.map((word, idx) => (
                                <span
                                    key={idx}
                                    className={`word ${wordIndex === idx ? 'visible' : ''}`}
                                >
                                    {word}
                                </span>
                            ))}
                        </div>
                        <span className="static-text">Events Online</span>
                    </h1>
                    <button onClick={handleGetStarted}>Get Started <i class="fa-solid fa-arrow-right"></i></button>
                </div>
                <div className="right-home">
                    <img src="/src/assets/rightImg.png" alt="cinemas_img" />
                </div>
            </div>
            <div className="wuh-container">
                <div className="wuh-white-bg"></div>
                <h1>What can you host</h1>
                <p>Our platform empowers you to host events effortlessly, offering complete support from setup to success</p>
                <div className="wuh-cards">
                    <div className="wuh-card">
                        <div className="card-left">
                            <h2>MUSIC</h2>
                        </div>
                        <div className="card-right">
                            <img src="/src/assets/1.jpg" alt="Music Event" />
                        </div>
                    </div>
                    <div className="wuh-card">
                        <div className="card-left">
                            <h2>PERFORMANCE</h2>
                        </div>
                        <div className="card-right">
                            <img src="/src/assets/2.jpg" alt="Performance Event" />
                        </div>
                    </div>
                    <div className="wuh-card">
                        <div className="card-left">
                            <h2>SPORTS</h2>
                        </div>
                        <div className="card-right">
                            <img src="/src/assets/3.jpg" alt="Sports Event" />
                        </div>
                    </div>
                    <div className="wuh-card">
                        <div className="card-left">
                            <h2>CONCERTS</h2>
                        </div>
                        <div className="card-right">
                            <img src="/src/assets/4.jpg" alt="Concerts Event" />
                        </div>
                    </div>
                </div>
                <button onClick={handleListYourShow}>List Your Show</button>
            </div>
            <Footer/>
        </div>
    );
}

export default Landing;