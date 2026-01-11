import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import Navbar from './navbar';
import './SelectVenue.css';

const SeatMapDisplay = ({ venueId, selectedScreenId }) => {
  const [seatMaps, setSeatMaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const token = localStorage.getItem('token');

  useEffect(() => {
    const fetchSeatMaps = async () => {
      try {
        const { data } = await axios.get(`http://localhost:5000/api/screens/${venueId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setSeatMaps(data || []);
      } catch (err) {
        setError(err.response?.data?.error || err.message);
        toast.error(`Failed to fetch seat maps: ${err.response?.data?.error || err.message}`);
      } finally {
        setLoading(false);
      }
    };
    if (venueId) fetchSeatMaps();
  }, [venueId]);

  if (loading) return <p>Loading seat maps...</p>;
  if (error) return <p className="error-message">Error: {error}</p>;
  if (seatMaps.length === 0) return <p>No seat maps found. Add screens above.</p>;

  const selectedMap = seatMaps.find(sm => sm.id === selectedScreenId) || seatMaps[0];

  return (
    <div className="seat-map-container">
      <h3 className="venueLayout">
        Venue Layout for Screen {selectedMap.screen_number}
      </h3>
      {selectedMap.layout && selectedMap.layout.zones ? (
        selectedMap.layout.zones.map((zone, zoneIndex) => {
          const seatsByRow = zone.seats.reduce((acc, seat) => {
            const row = seat.row || 0;
            if (!acc[row]) acc[row] = [];
            acc[row].push(seat);
            return acc;
          }, {});
          const sortedRows = Object.keys(seatsByRow).sort((a, b) => Number(a) - Number(b));
          return (
            <div key={zoneIndex} className="zone">
              <h4 className="zoneTitle">{zone.name}</h4>
              {sortedRows.map((row) => (
                <div key={row} className="seatRow">
                  {seatsByRow[row]
                    .sort((a, b) => a.seatNumber - b.seatNumber)
                    .map((seat, idx) => (
                      <div
                        key={idx}
                        className={`seat ${seat.status === 'available' ? 'available' : 'booked'}`}
                      >
                        {seat.id}
                      </div>
                    ))}
                </div>
              ))}
            </div>
          );
        })
      ) : (
        <p>No layout for this screen.</p>
      )}
    </div>
  );
};

const SelectVenue = () => {
  const [venues, setVenues] = useState([]);
  const [screens, setScreens] = useState([]);
  const [currentVenueId, setCurrentVenueId] = useState(null);
  const [selectedScreenId, setSelectedScreenId] = useState(null);
  const [error, setError] = useState(null);
  const [screenNo, setScreenNo] = useState('');
  const [showLayoutBuilder, setShowLayoutBuilder] = useState(false);
  const [zones, setZones] = useState([]);
  const [currentType, setCurrentType] = useState('');
  const [rowInput, setRowInput] = useState('');
  const [colInput, setColInput] = useState('');
  const [showGrid, setShowGrid] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [rowsNum, setRowsNum] = useState(0);
  const [colsNum, setColsNum] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();
  const eventId = location.state?.eventId;
  const token = localStorage.getItem('token');

  useEffect(() => {
    const fetchVenues = async () => {
      try {
        const { data } = await axios.get('http://localhost:5000/api/venues/my-venues', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setVenues(data || []);
      } catch (err) {
        setError(err.response?.data?.error || err.message);
        toast.error(`Failed to fetch venues: ${err.response?.data?.error || err.message}`);
      }
    };
    fetchVenues();
  }, [token]);

  useEffect(() => {
    const fetchScreens = async () => {
      if (currentVenueId) {
        try {
          const { data } = await axios.get(`http://localhost:5000/api/screens/${currentVenueId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setScreens(data || []);
          if (selectedScreenId && !data.some(s => s.id === selectedScreenId)) {
            setSelectedScreenId(null);
          }
        } catch (err) {
          setError(err.response?.data?.error || err.message);
          toast.error(`Failed to fetch screens: ${err.response?.data?.error || err.message}`);
        }
      }
    };
    fetchScreens();
  }, [currentVenueId, token]);

  const handleSelectVenue = (e) => {
    const id = e.target.value;
    if (id) {
      setCurrentVenueId(id);
      setSelectedScreenId(null);
      setScreenNo('');
      setShowLayoutBuilder(false);
      setZones([]);
      toast.success('Venue selected. Now select or add a screen.');
    }
  };

  const handleStartLayout = () => {
    if (!screenNo) {
      toast.error('Please enter a screen number');
      return;
    }
    setShowLayoutBuilder(true);
    setZones([]);
    setRowInput('');
    setColInput('');
  };

  const handleAddZone = () => {
    const rNum = parseInt(rowInput);
    const cNum = parseInt(colInput);
    if (!currentType) {
      toast.error('Please select a seat type');
      return;
    }
    if (isNaN(rNum) || isNaN(cNum) || rNum <= 0 || cNum <= 0) {
      toast.error('Rows and columns must be positive numbers');
      return;
    }
    setRowsNum(rNum);
    setColsNum(cNum);
    setSelectedSeats(Array(rNum).fill().map(() => Array(cNum).fill(false)));
    setShowGrid(true);
    setRowInput('');
    setColInput('');
  };

  const handleSaveZone = () => {
    const prefix = currentType[0].toUpperCase();
    const zoneName = currentType.charAt(0).toUpperCase() + currentType.slice(1);
    let num = 1;
    const seats = [];
    for (let r = 0; r < rowsNum; r++) {
      for (let c = 0; c < colsNum; c++) {
        if (selectedSeats[r][c]) {
          seats.push({
            id: `${prefix}${num}`,
            row: r + 1,
            seatNumber: c + 1,
            status: 'available',
          });
          num++;
        }
      }
    }
    if (seats.length > 0) {
      setZones(prev => [...prev, { name: zoneName, seats }]);
    }
    setShowGrid(false);
    setCurrentType('');
  };

  const handleSaveLayout = async () => {
    try {
      console.log('Saving layout:', { venueId: currentVenueId, screenNumber: screenNo, layout: { zones } });
      const { data } = await axios.post('http://localhost:5000/api/screens/create', {
        venueId: currentVenueId,
        screenNumber: screenNo,
        layout: { zones },
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setScreens(prev => [...prev, { id: data.screenId, screenNumber: screenNo, layout: { zones } }]);
      setShowLayoutBuilder(false);
      setZones([]);
      setScreenNo('');
      toast.success('Screen layout saved');
      const { data: updatedScreens } = await axios.get(`http://localhost:5000/api/screens/${currentVenueId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setScreens(updatedScreens || []);
    } catch (err) {
      console.error('Layout save error:', err.response?.data || err);
      setError(err.response?.data?.error || err.message);
      toast.error(`Failed to save layout: ${err.response?.data?.error || 'Unknown error'}`);
    }
  };

  const handleAssign = async () => {
    if (!currentVenueId || !selectedScreenId) {
      toast.error('Please select both a venue and a screen');
      return;
    }
    try {
      await axios.put(`http://localhost:5000/api/events/${eventId}/assign-venue`, { venueId: currentVenueId }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      Swal.fire({
        title: 'Success!',
        text: 'Venue assigned to event! Proceed to set schedule.',
        icon: 'success',
        confirmButtonText: 'OK',
      }).then(() => {
        navigate('/events/schedule-setup', { state: { eventId, venueId: currentVenueId, screenId: selectedScreenId } });
      });
    } catch (err) {
      console.error('Assignment error:', err.response?.data || err);
      toast.error(`Failed to assign: ${err.response?.data?.error || 'Unknown error'}`);
    }
  };

// ... (imports and component logic remains the same)

// Only the JSX return part is shown for brevity.
// Replace the button classNames as shown below.

  return (
    <>
      <Navbar />
      <div className="bg">
        <div className="ce-top">
          {/* You can replace this with a relevant image if you have one */}
          {/* <img src="/path/to/your/image.jpg" alt="Event Creation Banner" className="header-image" /> */}
          <h2>Select Venue & Screen</h2>
        </div>
        <div className="selectVenue">
          <h2>Select Existing Venue</h2>
          {error && <p className="error-message">Error: {error}</p>}
          <select onChange={handleSelectVenue} className="venue-select">
            <option value="">Select a Venue</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>

          {currentVenueId && (
            <div className="screen-section">
              <h2>Select Screen for Event</h2>
              <select value={selectedScreenId || ''} onChange={(e) => setSelectedScreenId(e.target.value)} className="screen-select">
                <option value="">Select a Screen</option>
                {screens.map((s) => (
                  <option key={s.id} value={s.id}>
                    Screen {s.screen_number}
                  </option>
                ))}
              </select>

              <h3>Add New Screen</h3>
              <div className="add-screen-section">
                <input
                  placeholder="Screen Number (e.g., 1)"
                  value={screenNo}
                  onChange={(e) => setScreenNo(e.target.value)}
                  className="screen-input"
                />
                {/* 👇 CLASSNAME UPDATED HERE */}
                <button onClick={handleStartLayout} className="btn btn-primary" style={{alignSelf: 'flex-start'}}>
                  Add Layout for New Screen
                </button>
              </div>

              {showLayoutBuilder && (
                <div className="layout-builder">
                  <h3>Build Layout for Screen {screenNo}</h3>
                  <select value={currentType} onChange={(e) => setCurrentType(e.target.value)} className="seat-type-select">
                    <option value="">Select Seat Type</option>
                    <option value="gold">Gold</option>
                    <option value="silver">Silver</option>
                    <option value="platinum">Platinum</option>
                  </select>
                  <div className="row-col-inputs">
                    <input
                      type="number"
                      placeholder="Rows"
                      value={rowInput}
                      onChange={(e) => setRowInput(e.target.value)}
                      className="row-input"
                    />
                    <input
                      type="number"
                      placeholder="Columns"
                      value={colInput}
                      onChange={(e) => setColInput(e.target.value)}
                      className="col-input"
                    />
                  </div>
                   {/* 👇 CLASSNAME UPDATED HERE */}
                  <button onClick={handleAddZone} className="btn btn-primary">Add Zone</button>
                  {showGrid && (
                    <div className="grid-container">
                      <h4>Select Seats for {currentType}</h4>
                      {Array.from({ length: rowsNum }).map((_, r) => (
                        <div key={r} className="seat-row">
                          {Array.from({ length: colsNum }).map((_, c) => (
                            <div
                              key={c}
                              className={`grid-seat ${selectedSeats[r][c] ? 'selected' : ''}`}
                              onClick={() => {
                                const newSel = selectedSeats.map(row => [...row]);
                                newSel[r][c] = !newSel[r][c];
                                setSelectedSeats(newSel);
                              }}
                            />
                          ))}
                        </div>
                      ))}
                       {/* 👇 CLASSNAME UPDATED HERE */}
                      <button onClick={handleSaveZone} className="btn btn-primary" style={{marginTop: '1rem'}}>Save Zone</button>
                    </div>
                  )}
                  {zones.length > 0 && (
                    <div className="zones-list">
                      <h4>Added Zones: {zones.map(z => z.name).join(', ')}</h4>
                    </div>
                  )}
                   {/* 👇 CLASSNAME UPDATED HERE */}
                  <button onClick={handleSaveLayout} className="btn btn-primary">Save Layout</button>
                </div>
              )}

              <SeatMapDisplay venueId={currentVenueId} selectedScreenId={selectedScreenId} />
              
              <div className="action-buttons">
                 {/* 👇 CLASSNAME UPDATED HERE */}
                <button onClick={() => navigate('/events/my-events')} className="btn btn-danger">
                  Cancel
                </button>
                 {/* 👇 CLASSNAME UPDATED HERE */}
                <button onClick={handleAssign} disabled={!selectedScreenId} className="btn btn-primary">
                  Assign & Proceed
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default SelectVenue;