import React from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { DashboardPage } from './pages/DashboardPage';
import { CataloguePage } from './pages/CataloguePage';
import { FurnitureDetailsPage } from './pages/FurnitureDetailsPage';
import { RoomDesignerPage } from './pages/RoomDesignerPage';
import { MyDesignsPage } from './pages/MyDesignsPage';
import { MobileCameraPage } from './pages/MobileCameraPage';

export const App = () => {
  const location = useLocation();
  const isDesignerPage = location.pathname.startsWith('/designer');
  const isMobileARPage  = location.pathname.startsWith('/ar-mobile');

  // Mobile AR page is full-bleed — no navbar or footer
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
          <Route path="/"          element={<DashboardPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/catalogue" element={<CataloguePage />} />
          <Route path="/furniture/:id" element={<FurnitureDetailsPage />} />
          <Route path="/designer"  element={<RoomDesignerPage />} />
          <Route path="/designs"   element={<MyDesignsPage />} />
          {/* Fallback */}
          <Route path="*" element={<DashboardPage />} />
        </Routes>
      </main>

      {!isDesignerPage && <Footer />}
    </div>
  );
};

export default App;
