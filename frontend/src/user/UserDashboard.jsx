"use client"

// src/user/UserDashboard.jsx - UPDATED WITH CAROUSEL AND CARD STYLING

import { useState, useEffect } from "react"
import { Link, useNavigate } from "react-router-dom"
import axios from "axios"
import { toast } from "react-toastify"
import "./UserDashboard.css"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import NavbarUser from "../components/NavbarUser"

const UserDashboard = () => {
    const [latestEvents, setLatestEvents] = useState([])
    const [loading, setLoading] = useState(true)
    const [currentSlide, setCurrentSlide] = useState(0) // State for carousel
    const token = localStorage.getItem("token")
    const navigate = useNavigate()

    const [commentMessage, setCommentMessage] = useState("")
    const [commentLoading, setCommentLoading] = useState(false)
    const API_URL = "http://localhost:5000"

    useEffect(() => {
        const fetchLatestEvents = async () => {
            try {
                const res = await axios.get("http://localhost:5000/api/users/events/latest", {
                    headers: { Authorization: `Bearer ${token}` },
                })
                setLatestEvents(res.data)
            } catch (err) {
                console.error("Error fetching latest events:", err)
                toast.error("Failed to load events")
            } finally {
                setLoading(false)
            }
        }
        fetchLatestEvents()
    }, [token])

    // Deduplicate movie entries (keep first occurrence) but preserve other categories
    const getDedupedLatest = () => {
        const seenMovieNames = new Set()
        return latestEvents.filter(e => {
            if (e.category === 'movie') {
                const key = (e.name || '')?.toString().toLowerCase().trim()
                if (!key) return true
                if (seenMovieNames.has(key)) return false
                seenMovieNames.add(key)
                return true
            }
            return true
        })
    }

    const dedupedLatestEvents = getDedupedLatest()

    // Get first 5 events for the carousel (from deduped list)
    const carouselEvents = dedupedLatestEvents.slice(0, 5)

    // Automatic carousel effect
    useEffect(() => {
        if (carouselEvents.length === 0) return

        const timer = setInterval(() => {
            setCurrentSlide((prev) => (prev + 1) % carouselEvents.length)
        }, 5000) // Change slide every 5 seconds

        return () => clearInterval(timer) // Cleanup interval on unmount
    }, [carouselEvents.length])

    const categories = ["movie", "concert", "play", "sports", "other"]

    if (loading) return <div className="loading">Loading your dashboard...</div>

    const handleCategoryClick = (cat) => {
        navigate(`/user/events/${cat}`)
    }

    const handleSubmitComment = async (e) => {
        e.preventDefault()
        setCommentLoading(true)

        if (!commentMessage.trim()) {
            toast.warn("Please enter a comment before submitting.")
            setCommentLoading(false)
            return
        }

        try {
            await axios.post(
                `${API_URL}/api/users/submit-complaint`,
                { message: commentMessage },
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            )

            toast.success("Comment submitted! Thank you for your feedback.", { autoClose: 3000 })
            setCommentMessage("")
        } catch (error) {
            console.error("Comment submission failed:", error.response?.data || error.message)
            toast.error(`Submission Failed: ${error.response?.data?.error || "Server Error."}`)
        } finally {
            setCommentLoading(false)
        }
    }

    return (
        <div className="user-dashboard">
            <NavbarUser />
            {/* Hero Section Carousel */}
            {carouselEvents.length > 0 && (
                <section className="hero-section">
                    <div
                        className="hero-slider-wrapper"
                        style={{ transform: `translateX(-${currentSlide * 100}%)` }}
                    >
                        {carouselEvents.map((event) => (
                            <div className="hero-slide" key={event.id}>
                                <div
                                    className="hero-slide-top"
                                    style={{
                                        backgroundImage: `url(${event.image || "/placeholder.svg?height=400&width=600&query=event"})`,
                                    }}
                                ></div>

                                <div className="hero-content">
                                    <div className="hero-image">
                                        <img
                                            src={event.image || "/placeholder.svg?height=400&width=600&query=event"}
                                            alt={event.name}
                                        />
                                    </div>
                                    <div className="hero-info">
                                        <h1>{event.name}</h1>
                                        <p className="hero-venue">{event.venue?.name || "TBD"}</p>
                                        
                                        <Link to={`/user/events/${event.category}/${event.id}`} className="hero-btn">
                                            View Details
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                    {/* Carousel Dots */}
                    <div className="carousel-dots">
                        {carouselEvents.map((_, index) => (
                            <span
                                key={index}
                                className={`dot ${index === currentSlide ? "active" : ""}`}
                                onClick={() => setCurrentSlide(index)} // Allow manual dot navigation
                            />
                        ))}
                    </div>
                </section>
            )}

            {/* Upcoming Events Section */}
            <section className="upcoming-events">
                <h2>Upcoming Events</h2>
                <div className="events-grid">
                    {dedupedLatestEvents.length === 0 && <p>No events available at the moment.</p>}
                    {dedupedLatestEvents.slice(0, 4).map((event) => (
                        <div key={event.id} className="event-card-UD">
                            <div className="event-image">
                                <img src={event.image || "/placeholder.svg?height=300&width=250&query=event"} alt={event.name} />
                            </div>
                            <div className="event-details">
                                {/* Added date formatting - adjust as needed */}
                                <h3>{event.name}</h3>
                                <p className="event-venue">{event.venue?.name || "Venue TBD"}</p>
                                <Link to={`/user/events/${event.category}/${event.id}`} className="event-link">
                                    View Details
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Browse by Category Section */}
            <section className="browse-category">
                <h2>Browse by Category</h2>
                <div className="category-buttons">
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            onClick={() => handleCategoryClick(cat)}
                            className="category-btn"
                            title={`Browse all ${cat}s`}
                        >
                            <span className="category-icon">
                                {cat === "movie" && "🎬"}
                                {cat === "concert" && "🎵"}
                                {cat === "play" && "🎭"}
                                {cat === "sports" && "⚽"}
                                {cat === "other" && "🎪"}
                            </span>
                            <span className="category-name">{cat.charAt(0).toUpperCase() + cat.slice(1)}</span>
                        </button>
                    ))}
                </div>
            </section>

            

            {/* Comment Submission Section */}
            <section className="comment-submission">
                <h2>Submit Complaint</h2>
                <p>Your comments help us improve the platform.</p>
                <form onSubmit={handleSubmitComment}>
                    <textarea
                        value={commentMessage}
                        onChange={(e) => setCommentMessage(e.target.value)}
                        placeholder="Type your comment or issue here..."
                        rows="2"
                        disabled={commentLoading}
                        required
                    />
                    <button type="submit" disabled={commentLoading} className="submit-btn">
                        {commentLoading ? "Submitting..." : "Submit Complaint"}
                    </button>
                </form>
            </section>
            <Footer/>
        </div>
    )
}

export default UserDashboard