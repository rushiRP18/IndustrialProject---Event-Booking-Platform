import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import Navbar from './navbar';
import './ScheduleSetup.css'

const ScheduleSetup = () => {
  const [category, setCategory] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventStartTime, setEventStartTime] = useState('');
  const [eventEndTime, setEventEndTime] = useState('');
  const [numShows, setNumShows] = useState(0);
  const [times, setTimes] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const { eventId, venueId, screenId } = location.state || {};
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!eventId || !venueId || !screenId) {
      setError('Missing required information.');
      setLoading(false);
      return;
    }
    const fetchEvent = async () => {
      try {
        const { data } = await axios.get(`http://localhost:5000/api/events/${eventId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCategory(data.category);
      } catch (err) {
        setError(err.response?.data?.error || err.message);
        toast.error(`Failed to fetch event: ${err.response?.data?.error || err.message}`);
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [eventId, venueId, screenId, token]);

  const handleNumShowsChange = (e) => {
    const num = parseInt(e.target.value) || 0;
    setNumShows(num);
    setTimes(Array.from({ length: num }, () => ({ start: '', end: '' })));
  };

  const handleTimeChange = (index, field, value) => {
    const newTimes = [...times];
    newTimes[index][field] = value;
    setTimes(newTimes);
  };

  const validateTimes = () => {
    const startTimes = times.map(t => t.start);
    const uniqueStarts = new Set(startTimes);
    if (uniqueStarts.size !== times.length) {
      return 'All show start times must be unique.';
    }

    for (let i = 0; i < times.length; i++) {
      const { start, end } = times[i];
      if (!start || !end) return 'All start and end times are required.';
      const startMin = parseInt(start.split(':')[0]) * 60 + parseInt(start.split(':')[1]);
      const endMin = parseInt(end.split(':')[0]) * 60 + parseInt(end.split(':')[1]);
      if (startMin >= endMin) return `Start time must be before end time for show ${i + 1}.`;
    }

    if (numShows === 2) {
      const amStart = parseInt(times[0].start.split(':')[0]);
      const pmStart = parseInt(times[1].start.split(':')[0]);
      if (amStart >= 12 || pmStart < 12) {
        return 'First show must be in AM and second in PM.';
      }
    }

    return null;
  };

  const validateNonMovieTimes = () => {
    if (!eventStartTime || !eventEndTime) return 'Start and end times are required.';
    const startMin = parseInt(eventStartTime.split(':')[0]) * 60 + parseInt(eventStartTime.split(':')[1]);
    const endMin = parseInt(eventEndTime.split(':')[0]) * 60 + parseInt(eventEndTime.split(':')[1]);
    if (startMin >= endMin) return 'Start time must be before end time.';
    return null;
  };

  const handleAddSchedule = async () => {
    let numOfShowsPerDay;
    let showTimes = [];
    if (category === 'movie') {
      if (!startDate || !endDate) {
        setError('Start and end dates are required for movies.');
        return;
      }
      const timeError = validateTimes();
      if (timeError) {
        setError(timeError);
        return;
      }
      numOfShowsPerDay = numShows;
      showTimes = times.map((t) => {
        const hour = parseInt(t.start.split(':')[0]);
        const amPm = hour < 12 ? 'AM' : 'PM';
        return { startTime: t.start, endTime: t.end, amPm };
      });
    } else {
      if (!eventDate) {
        setError('Date is required.');
        return;
      }
      const timeError = validateNonMovieTimes();
      if (timeError) {
        setError(timeError);
        return;
      }
      numOfShowsPerDay = 1;
      const hour = parseInt(eventStartTime.split(':')[0]);
      const amPm = hour < 12 ? 'AM' : 'PM';
      showTimes = [{ startTime: eventStartTime, endTime: eventEndTime, amPm }];
      setStartDate(eventDate);
      setEndDate(eventDate);
    }

    try {
      const { data: scheduleData } = await axios.post('http://localhost:5000/api/schedules/create', {
        eventId,
        screenId,
        numOfShowsPerDay,
        startDate: category === 'movie' ? startDate : eventDate,
        endDate: category === 'movie' ? endDate : eventDate,
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const scheduleId = scheduleData.scheduleId;

      const showsToInsert = showTimes.map(st => ({
        scheduleId,
        startTime: st.startTime,
        endTime: st.endTime,
        amPm: st.amPm,
      }));

      await axios.post('http://localhost:5000/api/shows/create', showsToInsert, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setStartDate('');
      setEndDate('');
      setEventDate('');
      setEventStartTime('');
      setEventEndTime('');
      setNumShows(0);
      setTimes([]);
      setError(null);
      Swal.fire({
        title: 'Success!',
        text: 'Schedule added successfully! Proceed to set prices.',
        icon: 'success',
        confirmButtonText: 'OK',
      }).then(() => {
        navigate('/events/price-setup', { state: { scheduleId, screenId } });
      });
    } catch (err) {
      setError(err.response?.data?.error || err.message);
      toast.error(`Failed: ${err.response?.data?.error || err.message}`);
    }
  };

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <>
      <Navbar />
      <div className='bg ss'>
        <div className="ce-top">
          <h2>Set Schedule</h2>
        </div>

        <div className="ss-bottom selectVenue">
          {error && <p style={{ color: 'red' }}>Error: {error}</p>}
          {category === 'movie' ? (
            <>
              <label>Start Date:</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <label>End Date:</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
              <label>Number of Shows per Day:</label>
              <input
                type="number"
                value={numShows}
                onChange={handleNumShowsChange}
              />
              {numShows === 2 ? (
                <div>
                  <label>AM Show Start Time:</label>
                  <input
                    type="time"
                    value={times[0]?.start || ''}
                    onChange={(e) => handleTimeChange(0, 'start', e.target.value)}
                  />
                  <label>AM Show End Time:</label>
                  <input
                    type="time"
                    value={times[0]?.end || ''}
                    onChange={(e) => handleTimeChange(0, 'end', e.target.value)}
                  />
                  <label>PM Show Start Time:</label>
                  <input
                    type="time"
                    value={times[1]?.start || ''}
                    onChange={(e) => handleTimeChange(1, 'start', e.target.value)}
                  />
                  <label>PM Show End Time:</label>
                  <input
                    type="time"
                    value={times[1]?.end || ''}
                    onChange={(e) => handleTimeChange(1, 'end', e.target.value)}
                  />
                </div>
              ) : (
                Array.from({ length: numShows }).map((_, i) => (
                  <div key={i}>
                    <label>Show {i + 1} Start Time:</label>
                    <input
                      type="time"
                      value={times[i]?.start || ''}
                      onChange={(e) => handleTimeChange(i, 'start', e.target.value)}
                    />
                    <label>Show {i + 1} End Time:</label>
                    <input
                      type="time"
                      value={times[i]?.end || ''}
                      onChange={(e) => handleTimeChange(i, 'end', e.target.value)}
                    />
                  </div>
                ))
              )}
            </>
          ) : (
            <>
              <label>Event Date:</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
              <label>Event Start Time:</label>
              <input
                type="time"
                value={eventStartTime}
                onChange={(e) => setEventStartTime(e.target.value)}
              />
              <label>Event End Time:</label>
              <input
                type="time"
                value={eventEndTime}
                onChange={(e) => setEventEndTime(e.target.value)}
              />
            </>
          )}
          <div className="ss-btns">
            <button onClick={handleAddSchedule}>Save </button>
          <button onClick={() => navigate('/events/my-events')}>Cancel</button>
          </div>
        </div>
      </div>
    </>


  );
};

export default ScheduleSetup;