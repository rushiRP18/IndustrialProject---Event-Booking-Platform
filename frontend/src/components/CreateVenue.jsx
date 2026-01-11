import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import Navbar from './navbar';


const SeatMapDisplay = ({ venueId }) => {
    const [seatMaps, setSeatMaps] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const token = localStorage.getItem('token');

    useEffect(() => {
        const fetchSeatMaps = async () => {
            try {
                // Mocking API call for demonstration as we don't have the backend
                // const { data } = await axios.get(`http://localhost:5000/api/screens/${venueId}`, {
                //   headers: { Authorization: `Bearer ${token}` },
                // });
                // setSeatMaps(data || []);
                console.log("Fetching seat maps for venue:", venueId);
                // Mock data
                const mockData = [
                    {
                        screenNumber: 1,
                        layout: {
                            zones: [
                                { name: "Platinum", seats: Array.from({length: 10}, (_, i) => ({id: `P${i+1}`, row: 1, seatNumber: i+1, status: 'available'})) },
                                { name: "Gold", seats: Array.from({length: 20}, (_, i) => ({id: `G${i+1}`, row: 2, seatNumber: i+1, status: 'available'})) },
                                { name: "Silver", seats: Array.from({length: 20}, (_, i) => ({id: `S${i+1}`, row: 3, seatNumber: i+1, status: 'booked'})) },
                            ]
                        }
                    }
                ];
                setSeatMaps(mockData);
            } catch (err) {
                const errorMessage = err.response?.data?.error || err.message;
                setError(errorMessage);
                toast.error(`Failed to fetch seat maps: ${errorMessage}`);
            } finally {
                setLoading(false);
            }
        };
        if (venueId) fetchSeatMaps();
    }, [venueId, token]);

    if (loading) return <p>Loading seat maps...</p>;
    if (error) return <p className="error-message">Error: {error}</p>;
    if (seatMaps.length === 0) return <p>No seat maps found. Add a screen below.</p>;

    return (
        <div className="venue-layout-display">
            <h2>Venue Layout</h2>
            {seatMaps.sort((a, b) => a.screenNumber - b.screenNumber).map((sm, smIndex) => (
                <div key={smIndex} className="screen-display">
                    <h3>Screen {sm.screenNumber}</h3>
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
                                <div key={zoneIndex} className="zone-display">
                                    <h4>{zone.name}</h4>
                                    {sortedRows.map(row => (
                                        <div key={row} className="seat-row">
                                            {seatsByRow[row].sort((a, b) => a.seatNumber - b.seatNumber).map((seat, idx) => (
                                                <div key={idx} className={`seat ${seat.status} ${zone.name.toLowerCase()}`}>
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


const CreateVenue = () => {
    const [newVenue, setNewVenue] = useState({ name: '', address: '' });
    const [currentVenueId, setCurrentVenueId] = useState(null);
    const [screens, setScreens] = useState([]);
    const [selectedScreenId, setSelectedScreenId] = useState(null);
    const [screenNumber, setScreenNumber] = useState('');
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
    const [error, setError] = useState(null);
    const navigate = useNavigate();
    const location = useLocation();
    const eventId = location.state?.eventId;
    const token = localStorage.getItem('token');

    useEffect(() => {
        const fetchScreens = async () => {
            if (currentVenueId) {
                try {
                    // const { data } = await axios.get(`http://localhost:5000/api/screens/${currentVenueId}`, {
                    //     headers: { Authorization: `Bearer ${token}` },
                    // });
                    // setScreens(data || []);
                    const mockScreens = [{ id: 'screen1', screen_number: 1 }];
                    setScreens(mockScreens);
                } catch (err) {
                    const errorMessage = err.response?.data?.error || err.message;
                    setError(errorMessage);
                    toast.error(`Failed to fetch screens: ${errorMessage}`);
                }
            }
        };
        fetchScreens();
    }, [currentVenueId, token]);

    const handleAddVenue = async () => {
        if (!newVenue.name) {
            toast.error('Venue name is required');
            return;
        }
        try {
            // const { data } = await axios.post('http://localhost:5000/api/venues/create', newVenue, {
            //     headers: { Authorization: `Bearer ${token}` },
            // });
            // setCurrentVenueId(data.venueId);
            setCurrentVenueId('venue123'); // Mock venue ID
            setNewVenue({ name: '', address: '' });
            toast.success('Venue created! Add a screen next.');
        } catch (err) {
            const errorMessage = err.response?.data?.error || 'Unknown error';
            console.error('Venue creation error:', err.response?.data || err);
            setError(errorMessage);
            toast.error(`Failed to create venue: ${errorMessage}`);
        }
    };

    const handleStartLayout = () => {
        if (!screenNumber) {
            toast.error('Please enter a screen number');
            return;
        }
        setCurrentScreen(screenNumber);
        setShowLayoutBuilder(true);
        setZones([]);
        setScreenNumber('');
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
        if (seats.length === 0) {
            toast.error('Please select at least one seat');
            return;
        }
        setZones(prev => [...prev, { name: zoneName, seats }]);
        setShowGrid(false);
        setCurrentType('');
        toast.success('Zone added');
    };

    const handleSaveLayout = async () => {
        if (!currentVenueId) {
            toast.error('No venue selected. Create a venue first.');
            return;
        }
        if (zones.length === 0) {
            toast.error('Add at least one zone before saving');
            return;
        }
        try {
            console.log('Saving layout:', { venueId: currentVenueId, screenNumber: currentScreen, layout: { zones } });
            // const { data } = await axios.post('http://localhost:5000/api/screens/create', {
            //     venueId: currentVenueId,
            //     screenNumber: currentScreen,
            //     layout: { zones },
            // }, {
            //     headers: { Authorization: `Bearer ${token}` },
            // });
            const data = { screenId: `screen${Math.random()}` }; // Mock response
            setScreens(prev => [...prev, { id: data.screenId, screenNumber: currentScreen, layout: { zones } }]);
            setSelectedScreenId(data.screenId);
            setShowLayoutBuilder(false);
            setZones([]);
            setCurrentScreen(null);
            toast.success('Screen layout saved');
        } catch (err) {
            const errorMessage = err.response?.data?.error || 'Unknown error';
            console.error('Layout save error:', err.response?.data || err);
            setError(errorMessage);
            toast.error(`Failed to save layout: ${errorMessage}`);
        }
    };

    const handleAssign = async () => {
        if (!eventId || !currentVenueId || !selectedScreenId) {
            console.error('Missing fields:', { eventId, currentVenueId, selectedScreenId });
            toast.error('Please select both a venue and a screen');
            return;
        }
        try {
            // Simulating API calls
            console.log('Assigning venue to event...');
            console.log('Creating schedule...');
            toast.success('Venue and screen assigned! Proceeding to schedule setup.');
            navigate('/events/schedule-setup', { state: { eventId, venueId: currentVenueId, screenId: selectedScreenId } });

        } catch (err) {
            const errorMessage = err.response?.data?.error || 'Unknown error';
            console.error('Assignment error:', err.response?.data || err);
            toast.error(`Failed to assign: ${errorMessage}`);
        }
    };

    return (
        <>
        <style>{`
            /* --- Global Variables --- */
            :root {
              --bg-dark: #121212;
              --bg-surface: #1E1E1E;
              --primary: #6a5acd; /* SlateBlue */
              --primary-hover: #5a4abd;
              --secondary: #444;
              --secondary-hover: #555;
              --success: #28a745;
              --success-hover: #218838;
              --text-light: #f0f0f0;
              --text-muted: #a0a0a0;
              --border-color: #383838;
              --gold: #ffd700;
              --silver: #c0c0c0;
              --platinum: #e5e4e2;
              --booked: #dc3545; /* Red for booked seats */
            }

            /* --- Base Styles --- */
            .createVenue {
              background-color: var(--bg-dark);
              color: var(--text-light);
              padding: 2rem 1rem;
              min-height: 100vh;
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            }

            .venue-content-wrapper {
              max-width: 900px;
              margin: 0 auto;
              display: flex;
              flex-direction: column;
              gap: 2rem;
            }

            /* --- Card --- */
            .card {
              background-color: var(--bg-surface);
              border: 1px solid var(--border-color);
              border-radius: 12px;
              padding: 2rem;
              box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            }

            .card h2, .card h3 {
              color: var(--text-light);
              border-bottom: 2px solid var(--primary);
              padding-bottom: 0.75rem;
              margin-top: 0;
              margin-bottom: 1.5rem;
            }

            .form-divider {
                height: 1px;
                background-color: var(--border-color);
                margin: 2rem 0;
            }

            /* --- Forms --- */
            .form-group {
              display: flex;
              flex-direction: column;
              gap: 0.5rem;
              margin-bottom: 1.25rem;
            }

            .form-group label {
              text-align: left;
              font-weight: 600;
              color: var(--text-muted);
              font-size: 0.9rem;
            }

            .form-group input, .form-group select {
              width: 100%;
              padding: 0.8rem 1rem;
              border: 1px solid var(--border-color);
              border-radius: 8px;
              background-color: #2a2a2a;
              color: var(--text-light);
              font-size: 1rem;
              transition: border-color 0.3s, box-shadow 0.3s;
              box-sizing: border-box;
            }

            .form-group input:focus, .form-group select:focus {
              outline: none;
              border-color: var(--primary);
              box-shadow: 0 0 0 3px rgba(106, 90, 205, 0.3);
            }

            /* --- Buttons --- */
            .btn {
              padding: 0.75rem 1.5rem;
              border: none;
              border-radius: 8px;
              font-size: 1rem;
              font-weight: 600;
              cursor: pointer;
              transition: all 0.2s ease-in-out;
              text-align: center;
              display: inline-block;
              width: 100%;
              box-sizing: border-box;
              margin-top: 0.5rem;
            }

            .btn:hover {
              transform: translateY(-2px);
              box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
            }

            .btn-primary { background-color: var(--primary); color: white; }
            .btn-primary:hover { background-color: var(--primary-hover); }

            .btn-secondary { background-color: var(--secondary); color: var(--text-light); }
            .btn-secondary:hover { background-color: var(--secondary-hover); }

            .btn-success { background-color: var(--success); color: white; }
            .btn-success:hover { background-color: var(--success-hover); }

            .btn:disabled {
              background-color: #333;
              cursor: not-allowed;
              transform: none;
              box-shadow: none;
              opacity: 0.6;
            }

            /* --- Layout Builder --- */
            .layout-builder-controls {
              display: grid;
              grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
              gap: 1rem;
              align-items: end;
              margin-bottom: 1.5rem;
            }
            .layout-builder-controls .btn { margin-top: 0; }
            .layout-actions {
                display: flex;
                gap: 1rem;
                margin-top: 2rem;
            }

            /* --- Seat Grid --- */
            .seat-grid {
              margin-top: 1.5rem;
              padding: 1.5rem;
              background-color: var(--bg-dark);
              border-radius: 8px;
              display: flex;
              flex-direction: column;
              align-items: center;
            }
            .seat-grid h4 { margin-bottom: 1rem; color: var(--text-muted); }

            .seat-row {
              display: flex;
              justify-content: center;
              gap: 8px;
              margin-bottom: 8px;
            }

            .seat {
              width: 35px;
              height: 35px;
              border-radius: 6px;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 0.7rem;
              font-weight: bold;
              transition: all 0.2s;
              user-select: none;
              color: var(--bg-dark);
              position: relative;
            }
            .seat.selectable {
                cursor: pointer;
                background-color: #444; /* Unselected */
            }
            .seat.selectable.selected {
                background-color: var(--primary);
                transform: scale(1.1);
                border: 2px solid var(--text-light);
            }

            /* --- Seat Display --- */
            .venue-layout-display h2 { margin-bottom: 1.5rem; }
            .screen-display { margin-bottom: 2rem; }
            .zone-display { margin-bottom: 1.5rem; }
            .zone-display h4 {
                color: var(--text-muted);
                font-style: italic;
                margin-bottom: 1rem;
                text-align: center;
                font-weight: 400;
            }

            .seat.available { background-color: var(--secondary); color: white; }
            .seat.booked { background-color: var(--booked); color: white; }

            /* Zone Colors - applied as a subtle border highlight */
            .seat.platinum { border: 2px solid var(--platinum); }
            .seat.gold { border: 2px solid var(--gold); }
            .seat.silver { border: 2px solid var(--silver); }

            .added-zones {
                margin-top: 1.5rem;
                padding: 1rem 1.5rem;
                background-color: #2a2a2a;
                border-radius: 8px;
                border-left: 4px solid var(--primary);
            }

            .error-message {
                color: var(--booked);
                background-color: rgba(220, 53, 69, 0.1);
                padding: 1rem;
                border-radius: 8px;
                text-align: center;
            }
        `}</style>
        <div className="createVenue">
            <Navbar />
            <div className="ce-top">
                <h2>Edit Your Event</h2>
            </div>
            
            <div className="venue-content-wrapper">
                {error && <p className="error-message">Error: {error}</p>}

                {!currentVenueId && (
                    <div className="card">
                        <h2>Create Your Venue</h2>
                        <div className="form-group">
                            <label htmlFor="venueName">Venue Name</label>
                            <input
                                id="venueName"
                                placeholder="e.g., Downtown Metroplex"
                                value={newVenue.name}
                                onChange={(e) => setNewVenue({ ...newVenue, name: e.target.value })}
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="venueAddress">Venue Address</label>
                            <input
                                id="venueAddress"
                                placeholder="e.g., 123 Movie Lane"
                                value={newVenue.address}
                                onChange={(e) => setNewVenue({ ...newVenue, address: e.target.value })}
                            />
                        </div>
                        <button onClick={handleAddVenue} className="btn btn-primary">Create Venue</button>
                    </div>
                )}

                {currentVenueId && (
                    <div className="card">
                        <SeatMapDisplay venueId={currentVenueId} />

                        <div className="form-divider"></div>
                        
                        <h3>Assign to Event</h3>
                        <div className="form-group">
                            <label htmlFor="screenSelect">Select Screen</label>
                            <select id="screenSelect" onChange={(e) => setSelectedScreenId(e.target.value)} value={selectedScreenId || ''}>
                                <option value="">Select a Screen</option>
                                {screens.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        Screen {s.screen_number}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button onClick={handleAssign} disabled={!selectedScreenId} className="btn btn-success">Assign Venue and Screen</button>

                         <div className="form-divider"></div>

                        <h3>Add New Screen</h3>
                        <div className="form-group">
                             <label htmlFor="screenNumber">Screen Number</label>
                            <input
                                id="screenNumber"
                                type="number"
                                placeholder="e.g., 1"
                                value={screenNumber}
                                onChange={(e) => setScreenNumber(e.target.value)}
                            />
                        </div>
                        <button onClick={handleStartLayout} className="btn btn-primary">Add Layout for New Screen</button>
                    </div>
                )}

                {showLayoutBuilder && (
                    <div className="card">
                        <h3>Build Layout for Screen {currentScreen}</h3>
                        <div className="layout-builder-controls">
                            <div className="form-group">
                                <label>Seat Type</label>
                                <select value={currentType} onChange={(e) => setCurrentType(e.target.value)}>
                                    <option value="">Select Type</option>
                                    <option value="platinum">Platinum</option>
                                    <option value="gold">Gold</option>
                                    <option value="silver">Silver</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Rows</label>
                                <input type="number" placeholder="No. of Rows" value={rowInput} onChange={(e) => setRowInput(e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label>Columns</label>
                                <input type="number" placeholder="No. of Columns" value={colInput} onChange={(e) => setColInput(e.target.value)} />
                            </div>
                            <button onClick={handleAddZone} className="btn btn-secondary">Add Zone Grid</button>
                        </div>

                        {showGrid && (
                            <div className="seat-grid">
                                <h4>Select Seats for {currentType} Zone</h4>
                                {Array.from({ length: rowsNum }).map((_, r) => (
                                    <div key={r} className="seat-row">
                                        {Array.from({ length: colsNum }).map((_, c) => (
                                            <div
                                                key={c}
                                                className={`seat selectable ${selectedSeats[r][c] ? 'selected' : ''}`}
                                                onClick={() => {
                                                    const newSel = selectedSeats.map(row => [...row]);
                                                    newSel[r][c] = !newSel[r][c];
                                                    setSelectedSeats(newSel);
                                                }}
                                            />
                                        ))}
                                    </div>
                                ))}
                                <button onClick={handleSaveZone} className="btn btn-primary" style={{marginTop: '1rem'}}>Confirm Zone Seats</button>
                            </div>
                        )}
                        
                        {zones.length > 0 && (
                            <div className="added-zones">
                                <h4>Added Zones: {zones.map(z => z.name).join(', ')}</h4>
                            </div>
                        )}
                        
                        <div className="layout-actions">
                            <button onClick={() => setShowLayoutBuilder(false)} className="btn btn-secondary">Cancel</button>
                            <button onClick={handleSaveLayout} className="btn btn-success">Save Full Layout</button>
                        </div>
                    </div>
                )}

                 {currentVenueId && !showLayoutBuilder &&
                    <button onClick={() => navigate('/events/my-events')} className="btn btn-secondary">Back to My Events</button>
                 }

            </div>
        </div>
        </>
    );
};

export default CreateVenue;

