import { createContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    console.log('AuthContext: Token found:', token);
    if (token) {
      try {
        const decoded = jwtDecode(token);
        console.log('AuthContext: Decoded token:', decoded);
        if (decoded.exp * 1000 > Date.now()) {
          setUser(decoded);
          navigate(`/${decoded.role}-dashboard`);
        } else {
          console.log('AuthContext: Token expired');
          localStorage.removeItem('token');
        }
      } catch (err) {
        console.error('AuthContext: Token decode error:', err);
        localStorage.removeItem('token');
      }
    } else {
      console.log('AuthContext: No token found');
    }
  }, [navigate]);

  const login = (token) => {
    localStorage.setItem('token', token);
    const decoded = jwtDecode(token);
    console.log('AuthContext: Login with user:', decoded);
    setUser(decoded);
    navigate(`/${decoded.role}-dashboard`);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    navigate('/login');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};