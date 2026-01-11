import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login';
import Signup from './components/Signup';
import Landing from './components/Landing';
import FeaturePage from './components/FeaturePage';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import Dashboard from './components/Dashboard';
import EventCreate from './components/EventCreate';
import MyEvents from './components/MyEvents';
import EventDetail from './components/EventDetail';
import SelectVenue from './components/SelectVenue';
import CreateVenue from './components/CreateVenue';
import ScheduleSetup from './components/ScheduleSetup';
import PriceSetup from './components/PriceSetup';
import EditEvent from './components/EditEvent';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// User components
import UserSignup from './user/UserSignup';
import UserDashboard from './user/UserDashboard';
import UserEventsPage from './user/UserEventsPage';
import UserMovieVenuesPage from './user/UserMovieVenuesPage';
import UserMovieVenueDetailsPage from './user/UserMovieVenueDetailsPage';
import UserOtherVenueDetailsPage from './user/UserOtherVenueDetailsPage';
import UserBookingsPage from './user/UserBookingsPage';

// Admin components
import AdminLogin from './admin/AdminLogin';
import AdminProtectedRoute from './admin/AdminProtectedRoute';
import AdminDashboard from './admin/AdminDashboard';
import UserVerification from './admin/UserVerification';
import AdminSignup from './admin/AdminSignup';
import ManageOrganizers from './admin/ManageOrganizers';
import OrganizerEvents from './admin/OrganizerEvents';
import AdminDashboardOverview from './admin/AdminDashboardOverview';
import UserComplaints from './admin/UserComplaints';

//Staff Components
// Staff components (NEW IMPORTS)
import StaffLogin from './staff/StaffLogin';
import StaffDashboard from './staff/StaffDashboard';
import StaffProtectedRoute from './staff/StaffProtectedRoute';
import StaffSignup from './staff/StaffSignup'; 

function App() {
  return (
    <Router>
      <ErrorBoundary>
        <Routes>
        {/* Shared/Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/signup/organizer" element={<Signup />} />
        <Route path="/signup/user" element={<UserSignup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/feature" element={<FeaturePage />} />

        {/* Organizer Protected Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requiredRole="organizer">
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/create"
          element={
            <ProtectedRoute requiredRole="organizer">
              <EventCreate />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/my-events"
          element={
            <ProtectedRoute requiredRole="organizer">
              <MyEvents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:id"
          element={
            <ProtectedRoute requiredRole="organizer">
              <EventDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:id/edit"
          element={
            <ProtectedRoute requiredRole="organizer">
              <EditEvent />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/select-venue"
          element={
            <ProtectedRoute requiredRole="organizer">
              <SelectVenue />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/create-venue"
          element={
            <ProtectedRoute requiredRole="organizer">
              <CreateVenue />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/schedule-setup"
          element={
            <ProtectedRoute requiredRole="organizer">
              <ScheduleSetup />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/price-setup"
          element={
            <ProtectedRoute requiredRole="organizer">
              <PriceSetup />
            </ProtectedRoute>
          }
        />

        {/* User Protected Routes */}
        <Route
          path="/user/dashboard"
          element={
            <ProtectedRoute requiredRole="user">
              <UserDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/events/:category"
          element={
            <ProtectedRoute requiredRole="user">
              <UserEventsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/events/:category/:eventId/venues"
          element={
            <ProtectedRoute requiredRole="user">
              <UserMovieVenuesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/events/:category/:eventId/venues/:venueId"
          element={
            <ProtectedRoute requiredRole="user">
              <UserMovieVenueDetailsPage />
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/user/events/:category/:eventId/venue"
          element={<Navigate to="/user/events/:category/:eventId/venues" replace />}
        />

{/* User Bookings Route */}
        <Route
          path="/user/bookings"
          element={
            <ProtectedRoute requiredRole="user">
              <UserBookingsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/user/events/:category/:eventId"
          element={
            <ProtectedRoute requiredRole="user">
              <UserOtherVenueDetailsPage />
            </ProtectedRoute>
          }
        />
        {/* ====================== STAFF ROUTES (New) ====================== */}
<Route path="/staff/signup" element={<StaffSignup />} /> {/* <--- MUST BE UNNESTED */}
<Route path="/staff/login" element={<StaffLogin />} />
<Route
  path="/staff/dashboard"
  element={
    <StaffProtectedRoute requiredRole="staff">
      <StaffDashboard />
    </StaffProtectedRoute>
  }
/>
{/* ====================== END STAFF ROUTES ====================== */}

     
       

        {/* ====================== ADMIN PUBLIC ====================== */}
        <Route path="/admin/signup" element={<AdminSignup />} />
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* ====================== ADMIN PROTECTED ====================== */}
        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminDashboard />
            </AdminProtectedRoute>
          }
        >
          {/* Default page when you land on /admin */}
          <Route index element={<AdminDashboardOverview />} />

          {/* Dashboard page – matches sidebar link */}
          <Route path="dashboard" element={<AdminDashboardOverview />} />

          {/* Other admin pages */}
          <Route path="verification" element={<UserVerification />} />
          <Route path="organizers" element={<ManageOrganizers />} />
          <Route path="organizers/:organizerId" element={<OrganizerEvents />} />
          <Route path="complaints" element={<UserComplaints />} />

          
        </Route>

        

        {/* Catch-all Route */}
        <Route path="*" element={<div>404: Page Not Found</div>} />
      </Routes>
      <ToastContainer position="top-right" autoClose={3000} />
      </ErrorBoundary>
    </Router>
  );
}

export default App;