import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  DEFAULT_LOBBY_CONFIG,
  fetchHealth,
  fetchLobbyConfig,
} from '../api/lobbyApi';
import { LobbyCanvas } from '../components/LobbyCanvas';
import { HealthResponse, LobbyConfig, PortalInfo } from '../types/lobby';

interface LocationState {
  fromPortal?: string;
}

export const HomeLobbyPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const [config, setConfig] = useState<LobbyConfig>(DEFAULT_LOBBY_CONFIG);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [nearbyPortal, setNearbyPortal] = useState<PortalInfo | null>(null);
  const [requestedPortal, setRequestedPortal] = useState<PortalInfo | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchHealth(), fetchLobbyConfig()]).then(
      ([healthResp, lobbyResp]) => {
        if (cancelled) return;
        setHealth(healthResp);
        setConfig(lobbyResp.config);
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const handleEnterPortal = useCallback(
    (portal: PortalInfo) => {
      navigate(portal.route);
    },
    [navigate]
  );

  const handleConsumeTargetPortal = useCallback(() => {
    setRequestedPortal(null);
  }, []);

  return (
    <div className="lobby-page">
      <header className="lobby-topbar">
        <div className="brand-group">
          <span className="brand-logo" aria-hidden="true">
            ◆
          </span>
          <div>
            <h1 className="brand-title">Proyecto Algoritmos</h1>
            <p className="brand-subtitle">Hub Interactivo de Algoritmos</p>
          </div>
          <span className="route-pill">/home</span>
        </div>

        <div className="status-group">
          <div
            className={`backend-badge ${health ? 'online' : 'offline'}`}
            title={
              health
                ? `${health.service} v${health.version}`
                : 'Backend C++ no detectado en /api/health — ejecutando en vista previa local'
            }
          >
            <span className="status-dot" />
            <span>
              {health ? 'Backend C++ En Línea' : 'Modo Vista Previa'}
            </span>
          </div>
        </div>
      </header>

      <main className="lobby-stage">
        <LobbyCanvas
          config={config}
          initialFromPortal={state?.fromPortal}
          requestedTargetPortal={requestedPortal}
          onConsumeTargetPortal={handleConsumeTargetPortal}
          onNearbyPortalChange={setNearbyPortal}
          onEnterPortal={handleEnterPortal}
        />
      </main>

      <footer className="lobby-dock">
        <div className="controls-legend">
          <span className="control-item">
            <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd>
            <span className="muted">o Flechas</span> Moverse
          </span>
          <span className="control-divider" />
          <span className="control-item">
            <kbd>Clic</kbd> Caminar aquí
          </span>
          <span className="control-divider" />
          <span className="control-item">
            <kbd>E</kbd> / <kbd>Enter</kbd> Entrar al portal
          </span>
        </div>

        <div className="portal-cards">
          {config.portals.map((portal) => {
            const isNearby = nearbyPortal?.id === portal.id;
            return (
              <button
                key={portal.id}
                type="button"
                className={`portal-card ${isNearby ? 'nearby' : ''}`}
                style={
                  {
                    '--portal-accent': portal.accentColor,
                    '--portal-secondary': portal.secondaryColor,
                  } as React.CSSProperties
                }
                onClick={() => {
                  if (isNearby) {
                    handleEnterPortal(portal);
                  } else {
                    setRequestedPortal(portal);
                  }
                }}
              >
                <span className="portal-card-dot" />
                <span className="portal-card-text">
                  <strong>{portal.title}</strong>
                  <small>{portal.route}</small>
                </span>
                <span className="portal-card-action">
                  {isNearby ? 'Entrar →' : 'Caminar →'}
                </span>
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
