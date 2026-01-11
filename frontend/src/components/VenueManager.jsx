import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';

const SeatMapDisplay = ({ venueId }) => {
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
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    if (venueId) fetchSeatMaps();
  }, [venueId]);

  if (loading) return <p>Loading seat maps...</p>;
  if (error) return <p>Error: {error}</p>;
  if (seatMaps.length === 0) return <p>No seat maps found. Add screens below.</p>;

  return (
    <div>
      <h2>Full Venue Layout</h2>
      {seatMaps.sort((a, b) => a.screen_number - b.screen_number).map((sm, smIndex) => (
        <div key={smIndex} style={{ marginBottom: '40px' }}>
          <h3>Screen {sm.screen_number}</h3>
          {sm.layout && sm.layout.zones ? (
            sm.layout.zones.map((zone, zoneIndex) => {
              const seatsByRow = zone.seats.reduce((acc, seat) => {
                const row = seat.row || 0;
                if (!acc[row]) acc[row] = [];
                acc[row].push(seat);
                return acc;
              }, {});
              const sortedRows = Object.keys(seatsByRow).sort((a, b) => Number(a) - Number(b));
              return (
                <div key={zoneIndex} style={{ marginBottom: '20px' }}>
                  <h4>{zone.name}</h4>
                  {sortedRows.map(row => (
                    <div key={row} style={{ display: 'flex', justifyContent: 'center', gap: '5px', marginBottom: '5px' }}>
                      {seatsByRow[row].sort((a, b) => a.seatNumber - b.seatNumber).map((seat, idx) => (
                        <div
                          key={idx}
                          style={{
                            width: '50px',
                            height: '50px',
                            backgroundColor: seat.status === 'available' ? 'gray' : 'green',
                            color: 'white',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: '1px solid black',
                          }}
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
      ))}
    </div>
  );
};

const VenueManager = ({ eventId, onProceed }) => {
  const [venues, setVenues] = useState([]);
  const [newVenue, setNewVenue] = useState({ name: '', address: '' });
  const [error, setError] = useState(null);
  const [currentVenueId, setCurrentVenueId] = useState(null);
  const [screens, setScreens] = useState([]);
  const [selectedScreenId, setSelectedScreenId] = useState(null);
  const [screenNo, setScreenNo] = useState('');
  const [currentScreen, setCurrentScreen] = useState(null);
  const [showLayoutBuilder, setShowLayoutBuilder] = useState(false);
  const [zones, setZones] = useState([]);
  const [currentType, setCurrentType] = useState('');
  const [rowInput, setRowInput] = useState('');
  const [colInput, setColInput] = useState('');
  const [showGrid, setShowGrid] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [rowsNum, setRowsNum] = useState(0);
  const [colsNum, setColsNum] = useState(0);
  const token = localStorage.getItem('token');

  useEffect(() => {
    const fetchVenues = async () => {
      try {
        const { data } = await axios.get('http://localhost:5000/api/venues/my-venues', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setVenues(data || []);
      } catch (err) {
        setError(err.message);
        setVenues([]);
      }
    };
    fetchVenues();
  }, []);

  useEffect(() => {
    const fetchScreens = async () => {
      if (currentVenueId) {
        try {
          const { data } = await axios.get(`http://localhost:5000/api/screens/${currentVenueId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setScreens(data || []);
        } catch (err) {
          toast.error('Failed to fetch screens');
        }
      }
    };
    fetchScreens();
  }, [currentVenueId]);

  const handleAddVenue = async () => {
    try {
      const { data } = await axios.post('http://localhost:5000/api/venues/create', newVenue, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const newId = data.venueId;
      setVenues(prev => [...prev, { id: newId, ...newVenue }]);
      setNewVenue({ name: '', address: '' });
      setCurrentVenueId(newId);
      toast.success('Venue added. Now add or select a screen.');
    } catch (err) {
      setError(err.message);
      toast.error('Failed to add venue');
    }
  };

  const handleSelectVenue = (e) => {
    const id = e.target.value;
    if (id) {
      setCurrentVenueId(id);
      setSelectedScreenId(null); // Reset screen selection
      toast.success('Venue selected. Now select a screen.');
    }
  };

  const assignToEvent = async () => {
    if (!currentVenueId || !selectedScreenId) return toast.error('Select venue and screen first');
    try {
      await axios.put(`http://localhost:5000/api/events/${eventId}/assign-venue`, { venueId: currentVenueId }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await axios.post('http://localhost:5000/api/schedules/create', { eventId, screenId: selectedScreenId }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Venue and screen assigned to event');
    } catch (err) {
      toast.error('Failed to assign');
    }
  };

  const handleStartLayout = () => {
    if (screenNo) {
      setCurrentScreen(screenNo);
      setShowLayoutBuilder(true);
      setZones([]);
      setScreenNo('');
    }
  };

  const handleAddZone = () => {
    const rNum = parseInt(rowInput);
    const cNum = parseInt(colInput);
    if (currentType && !isNaN(rNum) && !isNaN(cNum) && rNum > 0 && cNum > 0) {
      setRowsNum(rNum);
      setColsNum(cNum);
      setSelectedSeats(Array(rNum).fill().map(() => Array(cNum).fill(false)));
      setShowGrid(true);
      setRowInput('');
      setColInput('');
    }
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
      const { data } = await axios.post('http://localhost:5000/api/screens/create', {
        venueId: currentVenueId,
        screenNo: currentScreen,
        layout: { zones },
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setShowLayoutBuilder(false);
      setZones([]);
      setCurrentScreen(null);
      setScreens(prev => [...prev, { id: data.screenId, screenNumber: currentScreen, layout: { zones } }]);
      toast.success('Screen layout saved');
    } catch (err) {
      setError(err.message);
      toast.error('Failed to save layout');
    }
  };

  return (
    <div>
      <h2>Step 2: Choose Venue</h2>
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      <h3>Select Existing Venue</h3>
      <select onChange={handleSelectVenue}>
        <option value="">Select a Venue</option>
        {venues.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </select>
      <h3>Create New Venue</h3>
      <input
        placeholder="Venue Name"
        value={newVenue.name}
        onChange={(e) => setNewVenue({ ...newVenue, name: e.target.value })}
      />
      <input
        placeholder="Venue Address"
        value={newVenue.address}
        onChange={(e) => setNewVenue({ ...newVenue, address: e.target.value })}
      />
      <button onClick={handleAddVenue}>Create Venue</button>

      {currentVenueId && (
        <div>
          <SeatMapDisplay venueId={currentVenueId} />
          <h3>Select Screen for Event</h3>
          <select onChange={(e) => setSelectedScreenId(e.target.value)}>
            <option value="">Select a Screen</option>
            {screens.map((s) => (
              <option key={s.id} value={s.id}>
                Screen {s.screenNumber}
              </option>
            ))}
          </select>
          <button onClick={assignToEvent} disabled={!selectedScreenId}>Assign Venue and Screen to Event</button>
          <h3>Add New Screen (Optional)</h3>
          <input
            placeholder="Screen Number (e.g., 1)"
            value={screenNo}
            onChange={(e) => setScreenNo(e.target.value)}
          />
          <button onClick={handleStartLayout}>Add Layout for New Screen</button>
        </div>
      )}

      {showLayoutBuilder && (
        <div>
          <h3>Build Layout for Screen {currentScreen}</h3>
          <select value={currentType} onChange={(e) => setCurrentType(e.target.value)}>
            <option value="">Select Seat Type</option>
            <option value="gold">Gold</option>
            <option value="silver">Silver</option>
            <option value="platinum">Platinum</option>
          </select>
          <input
            type="number"
            placeholder="Rows"
            value={rowInput}
            onChange={(e) => setRowInput(e.target.value)}
          />
          <input
            type="number"
            placeholder="Columns"
            value={colInput}
            onChange={(e) => setColInput(e.target.value)}
          />
          <button onClick={handleAddZone}>Add Zone</button>

          {showGrid && (
            <div>
              <h4>Select Seats for {currentType}</h4>
              {Array.from({ length: rowsNum }).map((_, r) => (
                <div key={r} style={{ display: 'flex', justifyContent: 'center', gap: '5px', marginBottom: '5px' }}>
                  {Array.from({ length: colsNum }).map((_, c) => (
                    <div
                      key={c}
                      style={{
                        width: '50px',
                        height: '50px',
                        backgroundColor: selectedSeats[r][c] ? 'gray' : 'white',
                        border: '1px solid black',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        const newSel = selectedSeats.map(row => [...row]);
                        newSel[r][c] = !newSel[r][c];
                        setSelectedSeats(newSel);
                      }}
                    />
                  ))}
                </div>
              ))}
              <button onClick={handleSaveZone}>Save Zone</button>
            </div>
          )}

          {zones.length > 0 && (
            <div>
              <h4>Added Zones: {zones.map(z => z.name).join(', ')}</h4>
            </div>
          )}
          <button onClick={handleSaveLayout}>Save Layout</button>
        </div>
      )}

      <button onClick={onProceed}>Finish and View Events</button>
    </div>
  );
};

export default VenueManager;



