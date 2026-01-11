import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import './UserMovieVenuesPage.css';
import Navbar from '../components/Navbar';
import NavbarUser from '../components/NavbarUser';

const UserMovieVenuesPage = () => {
  const { category, eventId } = useParams();
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const token = localStorage.getItem('token');
  const navigate = useNavigate();
  const location = useLocation();
  const primaryEventId = (location.state && Array.isArray(location.state.eventIds) && location.state.eventIds[0]) || eventId;

  useEffect(() => {
    if (category !== 'movie') {
      toast.error('Venues page is only available for movies');
      navigate('/user/events');
      return;
    }
    const fetchVenuesForMovie = async () => {
      try {
        // If the previous page provided multiple eventIds in location.state, fetch venues for each and merge
        const state = location.state || {};
        const eventIds = state.eventIds && Array.isArray(state.eventIds) && state.eventIds.length > 0
          ? state.eventIds
          : [eventId];

        console.log('Fetching venues for eventIds:', eventIds);

        const requests = eventIds.map(id =>
          axios.get(`http://localhost:5000/api/users/events/${id}/venues`, {
            headers: { Authorization: `Bearer ${token}` }
          }).then(r => r.data).catch(err => {
            console.warn(`Failed to fetch venues for eventId ${id}:`, err.response || err);
            return [];
          })
        );

        const results = await Promise.all(requests);
        // flatten and dedupe venues by id (or name+address if id missing)
        const allVenues = results.flat();
        const venueMap = new Map();
        allVenues.forEach(v => {
          const key = v.id || `${(v.name||'').trim().toLowerCase()}|${(v.address||'').trim().toLowerCase()}`;
          if (!venueMap.has(key)) venueMap.set(key, v);
        });

        const merged = Array.from(venueMap.values());
        console.log('Merged venues:', merged);
        setVenues(merged);
        if (merged.length === 0) {
          console.warn('No venues returned for eventIds:', eventIds);
          toast.warn('No venues available for this movie.');
        }
      } catch (err) {
        console.error('Error fetching venues:', err.response || err);
        setError('Failed to load venues. Please try again later.');
        toast.error('Failed to load venues');
      } finally {
        setLoading(false);
      }
    };
    fetchVenuesForMovie();
  }, [category, eventId, token, navigate, location]);

  if (loading) return <div className="loading">Loading venues...</div>;

  if (error) return <div className="error">{error}</div>;

  return (
    <>
      <NavbarUser />
      <div className="user-movie-venues-page">

        <h1>Available Venues</h1>
        <hr />
        <div className="venues-grid">
          {venues.length === 0 && <p>No venues available for this movie.</p>}
          {venues.map(venue => {
            const venueKey = venue.id || `${(venue.name||'').trim().toLowerCase()}|${(venue.address||'').trim().toLowerCase()}`;
            return (
            <div key={venueKey} className="venue-card">

              <div className="venue-card-add">
                <i class="fa-solid fa-location-dot"></i>
                <div className="venue-card-add-info">
                  <h3>{venue.name}</h3>
                  <p>{venue.address || 'Address TBD'}</p>
                </div>

              </div>
              <div className="venue-card-btn">
                <Link
                  to={`/user/events/${category}/${primaryEventId}/venues/${venue.id || venueKey}`}
                  className="venue-card-link"
                >
                  <button>View Details</button>
                </Link>
              </div>
            </div>
          )})}

        </div>
      </div>
    </>
  );
};

export default UserMovieVenuesPage;