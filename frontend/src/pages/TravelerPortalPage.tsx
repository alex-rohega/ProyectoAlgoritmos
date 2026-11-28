import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchPortalStatus } from '../api/lobbyApi';
import { PortalStatusResponse } from '../types/lobby';

export const TravelerPortalPage: React.FC = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<PortalStatusResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPortalStatus('traveler').then((resp) => {
      if (!cancelled) setStatus(resp);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        navigate('/home', { state: { fromPortal: 'traveler' } });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [navigate]);

  return (
    <div className="portal-destination portal-traveler">
      <div className="portal-destination-card">
        <div className="destination-badge-row">
          <span className="route-pill accent-traveler">/traveler</span>
          <span className="status-chip">
            {status ? 'Connected to C++ Backend' : 'Module Placeholder'}
          </span>
        </div>

        <h1>Traveler (TSP) Portal</h1>
        <p className="destination-lead">
          {status?.message ??
            'Traveling Salesperson & Shortest Tour workspace. Ready to host your route optimization solver and map canvas.'}
        </p>

        <div className="destination-preview-grid">
          <div className="preview-box">
            <span>Problem Domain</span>
            <strong>Optimal Tour & Heuristics</strong>
          </div>
          <div className="preview-box">
            <span>Backend Endpoint</span>
            <strong>GET /api/traveler/status</strong>
          </div>
        </div>

        <button
          type="button"
          className="back-lobby-btn"
          onClick={() =>
            navigate('/home', { state: { fromPortal: 'traveler' } })
          }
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
