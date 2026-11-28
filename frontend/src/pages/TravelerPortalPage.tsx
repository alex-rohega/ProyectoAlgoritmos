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
            {status ? 'Conectado al Backend C++' : 'Módulo en Construcción'}
          </span>
        </div>

        <h1>Portal El Viajero (TSP)</h1>
        <p className="destination-lead">
          {status?.message ??
            'Espacio de trabajo para el Problema del Agente Viajero y Recorrido Más Corto. Listo para alojar tu solucionador de rutas y mapa interactivo.'}
        </p>

        <div className="destination-preview-grid">
          <div className="preview-box">
            <span>Dominio del Problema</span>
            <strong>Recorrido Óptimo y Heurísticas</strong>
          </div>
          <div className="preview-box">
            <span>Endpoint Backend</span>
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
          ← Volver al Lobby (/home)
        </button>
        <p className="esc-hint">
          Consejo: Presiona <kbd>Esc</kbd> en cualquier momento para regresar al lobby.
        </p>
      </div>
    </div>
  );
};
