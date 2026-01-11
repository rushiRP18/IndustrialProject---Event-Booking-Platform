import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import './EventCreate.css';
import Swal from 'sweetalert2';
import Navbar from './navbar';
import 'react-toastify/dist/ReactToastify.css';

const EventCreate = () => {
  const [step, setStep] = useState(1);
  const [eventId, setEventId] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('movie');
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.startStep) setStep(location.state.startStep);
    if (location.state?.eventId) setEventId(location.state.eventId);
  }, [location]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!/image\/(jpeg|png)/.test(file.type)) {
        Swal.fire('Error', 'Only JPEG or PNG images are allowed', 'error');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        Swal.fire('Error', 'Image size must be less than 5MB', 'error');
        return;
      }
      setImage(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleBasicSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData();
    formData.append('name', name);
    formData.append('description', description);
    formData.append('category', category);
    if (image) {
      formData.append('image', image);
    }

    try {
      const response = await axios.post('http://localhost:5000/api/events/create', formData, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'multipart/form-data',
        },
      });
      setEventId(response.data.eventId);
      Swal.fire('Success', 'Event basics saved! Choose a venue next.', 'success');
      setStep(2);
    } catch (err) {
      console.error('Event creation error:', err.response?.data || err);
      Swal.fire('Error', `Failed to save event: ${err.response?.data?.error || 'Unknown error'}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVenueSelection = () => {
    navigate('/events/select-venue', { state: { eventId } });
  };

  const handleVenueCreation = () => {
    navigate('/events/create-venue', { state: { eventId } });
  };

  const handleProceed = () => {
    Swal.fire({
      title: 'Event Created!',
      text: 'Your event has been successfully created. View it now?',
      icon: 'success',
      showCancelButton: true,
      confirmButtonText: 'View Events',
      cancelButtonText: 'Create Another',
    }).then((result) => {
      if (result.isConfirmed) {
        navigate('/events/my-events');
      } else {
        setStep(1);
        setEventId(null);
        setName('');
        setDescription('');
        setCategory('movie');
        setImage(null);
        setImagePreview('');
      }
    });
  };

  return (
    <div className="create-event">
      <Navbar />
      <div className="ce-top">
        <h2>Create Your Event</h2>
      </div>
      <div className="ce-bottom">
        {step === 1 && (
          <>
            
            <div className="ce-form">
              <form onSubmit={handleBasicSubmit}>
                <label htmlFor="event-name">Event Name</label>
                <input
                  type="text"
                  id="event-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter event name"
                  required
                  aria-label="Event name"
                  autoComplete="off"
                  disabled={loading}
                />
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter event description"
                  aria-label="Event description"
                  autoComplete="off"
                  disabled={loading}
                />
                <label htmlFor="category">Category</label>
                <select
                  id="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                  aria-label="Event category"
                  autoComplete="off"
                  disabled={loading}
                >
                  <option value="movie">Movie</option>
                  <option value="concert">Concert</option>
                  <option value="play">Play</option>
                  <option value="sports">Sports</option>
                  <option value="other">Other</option>
                </select>
                <label htmlFor="image">Event Image</label>
                <input
                  type="file"
                  id="image"
                  accept="image/jpeg,image/png"
                  onChange={handleImageChange}
                  aria-label="Event image"
                  autoComplete="off"
                  disabled={loading}
                />
                {imagePreview && (
                  <div>
                    <img src={imagePreview} alt="Image preview" style={{ width: '200px', marginTop: '10px' }} />
                  </div>
                )}
                <button type="submit" disabled={loading}>
                  {loading ? <span className="loader"></span> : 'Save Basics & Next'}
                </button>
              </form>
            </div>
           
          </>
        )}
        {step === 2 && (
          <div className='step2'>
            <h3>Choose Venue</h3>
            <div className="step2-container">
              <div className="step2-container-cards stp2-card">
                <button onClick={handleVenueSelection}>
                  <img src="/src/assets/vecteezy_venue-vector-icon-design_16952320 1.png" alt="" />
                  <p>Select Existing Venue</p>
                </button>
              </div>
              <div className="step2-container-cards stp2-card">
                <button onClick={handleVenueCreation}>
                  <img src="/src/assets/location_on.png" alt="" />
                  <p>Create New Venue</p>
                </button>
              </div>
              <div className="step2-container-cards stp2-btn">
                <button onClick={handleProceed}>Skip</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EventCreate;