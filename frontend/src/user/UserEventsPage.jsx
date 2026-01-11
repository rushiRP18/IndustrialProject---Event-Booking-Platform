import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import './UserEventsPage.css';
import Navbar from '../components/Navbar';
import NavbarUser from '../components/NavbarUser';

const UserEventsPage = () => {
  const { category } = useParams();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem('token');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchEventsByCategory = async () => {
      try {
        console.log(`Fetching events for category: ${category}`);
        const res = await axios.get(`http://localhost:5000/api/users/events?category=${category}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        console.log('Events API response:', res.data);
        const eventsData = res.data || [];
        if (category === 'movie') {
          // Aggregate events by normalized name to avoid duplicate movie entries created by multiple organizers
          const map = new Map();
          eventsData.forEach(ev => {
            const key = `${(ev.name || '').trim().toLowerCase()}|${category}`;
            if (!map.has(key)) {
              // create representative event and track all event ids that map to same movie
              map.set(key, {
                id: ev.id, // representative id (first seen)
                ids: [ev.id],
                name: ev.name,
                image: ev.image,
                description: ev.description,
                venue: ev.venue // keep first venue for preview
              });
            } else {
              const entry = map.get(key);
              if (!entry.ids.includes(ev.id)) entry.ids.push(ev.id);
              // if we don't have an image yet, prefer one
              if (!entry.image && ev.image) entry.image = ev.image;
              // prefer to show a venue name if we don't have one
              if ((!entry.venue || !entry.venue.name) && ev.venue) entry.venue = ev.venue;
            }
          });

          setEvents(Array.from(map.values()));
        } else {
          // non-movie categories: keep returned events as-is
          setEvents(eventsData);
        }
      } catch (err) {
        console.error('Error fetching events:', err);
        toast.error('Failed to load events');
      } finally {
        setLoading(false);
      }
    };
    fetchEventsByCategory();
  }, [category, token]);

  const capitalizedCategory = category.charAt(0).toUpperCase() + category.slice(1);

  if (loading) return <div className="loading">Loading {capitalizedCategory} events...</div>;

  if (category === 'movie') {
    return (
      <div className="user-events-page-um">
        <NavbarUser />
        <h1>Upcoming Movies</h1>

        {events.length === 0 ? (
          <p className="no-movies-message">No movies found.</p>
        ) : (
          <div className="events-grid-um">
            {events.map(event => (
              <Link
                key={event.id}
                to={`/user/events/${category}/${event.id}/venues`}
                state={{ eventIds: event.ids, 
                  eventData: {
                    id: event.id,
                    name: event.name,
                    image: event.image,
                    description: event.description
                  } }}
                className="event-card-link-um"
              >
                <div className="event-card-um">
                  <img src={event.image} alt={event.name} className="event-image-um" />
                  {/* Added a content wrapper for better text padding */}
                  <div className="event-card-content-um">
                    <h3>{event.name}</h3>
                    <p >{event.venue?.name || "TBD"}</p>
                    {event.ids.length > 1 && (
                      <small style={{ display: 'block', marginTop: 6 }}>{event.ids.length} organizer(s) — venues combined</small>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="user-events-page-ue">
      <NavbarUser />
      <h1>Upcoming {capitalizedCategory} Events</h1>
      <div className="events-grid-ue">
        {events.length === 0 && <p>No events found in this category.</p>}
        {events.map(event => {
          const showList = (() => {
            let showNum = 0;
            return event.schedule?.flatMap(schedule =>
              schedule.shows?.map(show => {
                showNum++;
                return (
                  <li key={show.id}>
                    Show {showNum}: {show.start_time} - {show.end_time} {show.am_pm} (Date: {schedule.start_date})
                  </li>
                );
              })
            ) || <p>No shows available</p>;
          })();

          const venueId = event.schedule?.[0]?.screen?.venue_id || event.venue?.id || null;

          const handleBookTicket = () => {
            if (!venueId) {
              console.error('No venue available for event:', event.name);
              toast.error('No venue available for booking');
              return;
            }
            navigate(`/user/events/${category}/${event.id}`);
          };

          return (
            <div key={event.id} className="event-card-ue" >
              <img src={event.image} alt={event.name} className="event-image-ue" />
              <h3>{event.name}</h3>
              {/* <p>Description: {event.description || 'No description available'}</p> */}
              <p>
                Venue:{' '}
                <Link to={`/user/events/${category}/${event.id}/`}>
                  {event.venue?.name || 'TBD'}
                </Link>
              </p>
              <div className="shows-section-ue">
                <h4>Upcoming Shows:</h4>
                <ul>{showList}</ul>
              </div>
              <button className="book-ticket-button-ue" onClick={handleBookTicket}>
                Book Ticket
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default UserEventsPage;