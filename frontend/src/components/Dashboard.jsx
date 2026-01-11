import { Link } from 'react-router-dom';
import './Dashboard.css';
import Navbar from './navbar';

const Dashboard = () => {
  return (
    <>
    
    <div className="dashboard">
      <div className="dashboard-top">
          <Navbar/>
          <h1>My Dashboard</h1>
      </div>
      
      <div className="link-container">
        
          <Link to="/events/create" className='link-container-card'><div className="lcc-inside"><i className="fa-solid fa-plus"></i>Create Event</div></Link>
        
          <Link to="/events/my-events"  className='link-container-card me'><div className="lcc-inside">My Events</div> </Link>

      </div>
    </div>
    </>
  );
};

export default Dashboard;