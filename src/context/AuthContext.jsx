import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('ar_interior_user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);

  // Validate token and fetch authentic user profile on app load
  useEffect(() => {
    const initializeAuth = async () => {
      const token = api.getToken();
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.getCurrentUser();
        if (response.success && response.user) {
          const profile = {
            id: response.user.id,
            name: response.user.fullName || response.user.name,
            fullName: response.user.fullName || response.user.name,
            email: response.user.email,
            role: 'Interior Architect',
            avatar: DEFAULT_AVATAR,
            createdAt: response.user.createdAt,
          };
          setUser(profile);
          localStorage.setItem('ar_interior_user', JSON.stringify(profile));
        }
      } catch (err) {
        console.warn('Existing token invalid or expired:', err.message);
        // Clear invalid token
        api.setToken(null);
        localStorage.removeItem('ar_interior_user');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Sync user state to localStorage
  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem('ar_interior_user', JSON.stringify(user));
      } else {
        localStorage.removeItem('ar_interior_user');
      }
    } catch (e) {
      console.error('Error saving user state', e);
    }
  }, [user]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const response = await api.login({ email, password });
      const loggedUser = {
        id: response.user.id,
        name: response.user.fullName || response.user.name,
        fullName: response.user.fullName || response.user.name,
        email: response.user.email,
        role: 'Interior Architect',
        avatar: DEFAULT_AVATAR,
        createdAt: response.user.createdAt,
      };
      setUser(loggedUser);
      return { success: true, user: loggedUser };
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const register = async (name, email, password) => {
    setLoading(true);
    try {
      const response = await api.register({ fullName: name, email, password });
      const newUser = {
        id: response.user.id,
        name: response.user.fullName || response.user.name,
        fullName: response.user.fullName || response.user.name,
        email: response.user.email,
        role: 'Interior Architect',
        avatar: DEFAULT_AVATAR,
        createdAt: response.user.createdAt,
      };
      setUser(newUser);
      return { success: true, user: newUser };
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    api.setToken(null);
    localStorage.removeItem('ar_interior_token');
    localStorage.removeItem('ar_interior_user');
    setUser(null);
  };

  const loginAsGuest = () => {
    const guest = {
      id: 'guest-' + Date.now(),
      name: 'Guest Designer',
      fullName: 'Guest Designer',
      email: 'guest@arinterior.design',
      role: 'Guest Architect',
      avatar: DEFAULT_AVATAR,
      isGuest: true,
    };
    setUser(guest);
    return guest;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        loading,
        login,
        register,
        logout,
        loginAsGuest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
