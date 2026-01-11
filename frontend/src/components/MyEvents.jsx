import { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import './MyEvents.css';
import Navbar from './navbar';
import './Navbar.css'

const MyEvents = () => {
  const [events, setEvents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredEvents, setFilteredEvents] = useState([]);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await axios.get('http://localhost:5000/api/events/my-events', {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        setEvents(res.data);
        setFilteredEvents(res.data);
      } catch (err) {
        alert('Error fetching events');
      }
    };
    fetchEvents();
  }, []);

  useEffect(() => {
    const filtered = events.filter(event =>
      event.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    setFilteredEvents(filtered);
  }, [searchQuery, events]);

  return (
    <>
    <Navbar />
    <div className="my-events">
      <div className="my-events-top">
        <h1>My Events</h1>
      </div>
      
      <div className="search-section">
        <div className="search-bar">
          <i className="fa-solid fa-search"></i>
          <input
            type="text"
            placeholder="Search events by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <i 
              className="fa-solid fa-times clear-search" 
              onClick={() => setSearchQuery('')}
            ></i>
          )}
        </div>
      </div>

      <h1 className='yle'>Your listed events</h1>
      
      {filteredEvents.length === 0 ? (
        <div className="no-events">
          <p>No events found{searchQuery && ` matching "${searchQuery}"`}</p>
        </div>
      ) : (
        <div className="events-container">
          {filteredEvents.map((event) => (
            <Link to={`/events/${event.id}`} key={event.id} className="event-card">
              <div className="event-card-top">
                <img src={event.image} alt={event.name} />
                <div className="event-date-bar">
                  Sunday, 23 Nov, 5:00 PM
                </div>
              </div>
              <div className="event-card-bottom">
                <h3>{event.name}</h3>
                <p>{event.category}</p>
              </div>
              <div className="event-manage">
               <i className="fa-solid fa-pen-to-square"></i> Manage 
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
    </>
  );
};

export default MyEvents;