import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ColorPortalPage } from './pages/ColorPortalPage';
import { HomeLobbyPage } from './pages/HomeLobbyPage';
import { TravelerEntryPage } from './pages/TravelerEntryPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<HomeLobbyPage />} />
        <Route path="/color" element={<ColorPortalPage />} />
        <Route path="/traveler" element={<TravelerEntryPage />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
