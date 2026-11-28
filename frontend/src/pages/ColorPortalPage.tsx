import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchPortalStatus } from '../api/lobbyApi';
import { PortalStatusResponse } from '../types/lobby';

export const ColorPortalPage: React.FC = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<PortalStatusResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPortalStatus('color').then((resp) => {
      if (!cancelled) setStatus(resp);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        navigate('/home', { state: { fromPortal: 'color' } });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [navigate]);

  return (
    <div className="portal-destination portal-color">
      <div className="portal-destination-card">
        <div className="destination-badge-row">
          <span className="route-pill accent-color">/color</span>
          <span className="status-chip">
            {status ? 'Connected to C++ Backend' : 'Module Placeholder'}
          </span>
        </div>

        <h1>Graph Coloring Portal</h1>
        <p className="destination-lead">
          {status?.message ??
            'Chromatic Number & Vertex Coloring workspace. Ready to host your graph coloring solver and interactive visualization.'}
        </p>

        <div className="destination-preview-grid">
          <div className="preview-box">
            <span>Palette Mode</span>
            <strong>Chromatic k-Coloring</strong>
          </div>
          <div className="preview-box">
            <span>Backend Endpoint</span>
            <strong>GET /api/color/status</strong>
          </div>
        </div>

        <button
          type="button"
          className="back-lobby-btn"
          onClick={() => navigate('/home', { state: { fromPortal: 'color' } })}
        >
          ← Back to Lobby (/home)
        </button>
        <p className="esc-hint">
          Tip: Press <kbd>Esc</kbd> anytime to return to the lobby.
        </p>
      </div>
    </div>
  );
};
