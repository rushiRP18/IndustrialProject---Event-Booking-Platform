import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import Navbar from './navbar';
import './PriceSetup.css'

const PriceSetup = () => {
  const [shows, setShows] = useState([]);
  const [seatTypes, setSeatTypes] = useState([]);
  const [prices, setPrices] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const { scheduleId, screenId } = location.state || {};
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!scheduleId || !screenId) {
      setError('Missing required information.');
      setLoading(false);
      return;
    }
    const fetchData = async () => {
      try {
        const { data: showsData } = await axios.get(`http://localhost:5000/api/shows/${scheduleId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setShows(showsData || []);

        const { data: screenData } = await axios.get(`http://localhost:5000/api/screens/id/${screenId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        let layout = screenData.layout;
        if (typeof layout === 'string') {
          layout = JSON.parse(layout);
        }
        if (layout && layout.zones) {
          const types = [...new Set(layout.zones.map(zone => zone.name.toLowerCase()))];
          setSeatTypes(types);
          const initialPrices = {};
          types.forEach(type => {
            initialPrices[type] = '';
          });
          setPrices(initialPrices);
        } else {
          setError('No layout found for this screen.');
        }
      } catch (err) {
        setError(err.response?.data?.error || err.message);
        toast.error(`Failed: ${err.response?.data?.error || err.message}`);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [scheduleId, screenId, token]);

  const handlePriceChange = (seatType, value) => {
    setPrices(prev => ({
      ...prev,
      [seatType]: parseInt(value) || '',
    }));
  };

  const validatePrices = () => {
    for (const type of seatTypes) {
      if (!prices[type] || prices[type] <= 0) {
        return `Price for ${type} must be a positive integer.`;
      }
    }
    return null;
  };

  const handleAddPrices = async () => {
    const priceError = validatePrices();
    if (priceError) {
      setError(priceError);
      return;
    }
    if (shows.length === 0) {
      setError('No shows found for this schedule.');
      return;
    }

    try {
      const pricesToInsert = [];
      shows.forEach(show => {
        seatTypes.forEach(type => {
          pricesToInsert.push({
            showId: show.id,
            seatType: type,
            price: prices[type],
          });
        });
      });

      await axios.post('http://localhost:5000/api/prices/create', pricesToInsert, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setPrices({});
      setSeatTypes([]);
      setError(null);
      Swal.fire({
        title: 'Success!',
        text: 'Prices added successfully! Event creation complete.',
        icon: 'success',
        confirmButtonText: 'View Events',
      }).then(() => {
        navigate('/events/my-events');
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
<div className='bg-ps'>
      <div className="ce-top">
        <h2>Create Your Event</h2>
      </div>
      <div className='selectVenue ps'>
        <h2>Set Prices for Seat Types</h2>
        {seatTypes.map((type) => (
          <div key={type}>
            <label>{type.charAt(0).toUpperCase() + type.slice(1)} Price:</label>
            <input
              type="number"
              value={prices[type] || ''}
              onChange={(e) => handlePriceChange(type, e.target.value)}
            />
          </div>
        ))}
        <button onClick={handleAddPrices}>Save </button>
        <button onClick={() => navigate('/events/my-events')}>Cancel</button>
      </div>
      </div>
    </>
  );
};

export default PriceSetup;