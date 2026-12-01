import React from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { CataloguePage } from './pages/CataloguePage';
import { FurnitureDetailsPage } from './pages/FurnitureDetailsPage';
import { RoomDesignerPage } from './pages/RoomDesignerPage';
import { MyDesignsPage } from './pages/MyDesignsPage';
import { MobileCameraPage } from './pages/MobileCameraPage';

export const App = () => {
  const location = useLocation();
  const isDesignerPage = location.pathname.startsWith('/designer');
  // Mobile AR page is full-bleed — no navbar or footer
  const isMobileARPage = location.pathname.startsWith('/ar-mobile');

  if (isMobileARPage) {
    return (
      <Routes>
        <Route path="/ar-mobile" element={<MobileCameraPage />} />
      </Routes>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-ivory text-charcoal font-sans antialiased">
      <Navbar />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/catalogue" element={<CataloguePage />} />
          <Route path="/furniture/:id" element={<FurnitureDetailsPage />} />
          <Route path="/designer" element={<RoomDesignerPage />} />
          
          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/designs"
            element={
              <ProtectedRoute>
                <MyDesignsPage />
              </ProtectedRoute>
            }
          />

          {/* Fallback route */}
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </main>

      {/* Footer displayed on all pages except the full-bleed designer studio */}
      {!isDesignerPage && <Footer />}
    </div>
  );
};

export default App;
