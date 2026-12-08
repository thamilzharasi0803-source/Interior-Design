import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext';
import { DesignProvider } from './context/DesignContext';
import './index.css';

const routerBasename = import.meta.env.BASE_URL.replace(/\/$/, '');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={routerBasename || undefined}>
      <AuthProvider>
        <DesignProvider>
          <App />
        </DesignProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
