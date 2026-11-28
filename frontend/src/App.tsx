import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ColorPortalPage } from './pages/ColorPortalPage';
import { HomeLobbyPage } from './pages/HomeLobbyPage';
import { TravelerPortalPage } from './pages/TravelerPortalPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<HomeLobbyPage />} />
        <Route path="/color" element={<ColorPortalPage />} />
        <Route path="/traveler" element={<TravelerPortalPage />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
