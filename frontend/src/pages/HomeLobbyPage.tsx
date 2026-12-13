import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  DEFAULT_LOBBY_CONFIG,
  fetchHealth,
  fetchLobbyConfig,
} from '../api/lobbyApi';
import { LobbyCanvas } from '../components/LobbyCanvas';
import { POLICE_SIREN_DURATION, type LawyerChoice } from '../components/candyStallScene';
import { playLawyerTakeover, playMiguelCrying } from '../components/candyStallAudio';
import { HealthResponse, LobbyConfig, PortalInfo } from '../types/lobby';

interface LocationState {
  fromPortal?: string;
}

const MIGUEL_DIALOGUE = [
  '¡Ey! Soy Miguelito. ¿Querés un dulce?',
  '¡Shhh! En el aula está prohibido vender dulces. Si viene la profe, cierro la champita.',
  'Si cerramos la champita, ¿me ayudás con un reto? Tengo que visitar todos los pupitres y volver al mío por la ruta más corta.',
];

export const HomeLobbyPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;
  const [dialogue, setDialogue] = useState<number | null>(null);
  const [candySceneStarted, setCandySceneStarted] = useState(false);
  const [policeLights, setPoliceLights] = useState(false);
  const sceneAudioRef = useRef<AudioContext | null>(null);
  const [lawyerQuestion, setLawyerQuestion] = useState(false);
  const [lawyerChoice, setLawyerChoice] = useState<LawyerChoice | null>(null);

  const [config, setConfig] = useState<LobbyConfig>(DEFAULT_LOBBY_CONFIG);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [nearbyPortal, setNearbyPortal] = useState<PortalInfo | null>(null);
  const [requestedPortal, setRequestedPortal] = useState<PortalInfo | null>(
    null
  );
  const lobbyRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);

  useEffect(() => () => {
    const audio = sceneAudioRef.current;
    sceneAudioRef.current = null;
    if (audio && audio.state !== 'closed') void audio.close().catch(() => {});
  }, []);

  const startCandyScene = () => {
    setDialogue(null);
    if (candySceneStarted) return;
    setCandySceneStarted(true);

    // Unlock sound from the same click that completes the conversation.
    if (typeof window.AudioContext === 'function') {
      const audio = new AudioContext();
      sceneAudioRef.current = audio;
      void audio.resume().catch(() => {});
    }
  };

  const handlePoliceArrival = () => {
    setPoliceLights(true);
    const audio = sceneAudioRef.current;
    if (!audio || audio.state !== 'running') return;

    const start = audio.currentTime;
    const siren = audio.createOscillator();
    const volume = audio.createGain();
    siren.type = 'triangle';
    siren.frequency.setValueAtTime(570, start);
    const cycle = POLICE_SIREN_DURATION / 7;
    for (let index = 0; index < 7; index++) {
      const offset = index * cycle;
      siren.frequency.linearRampToValueAtTime(1060, start + offset + cycle / 2);
      siren.frequency.linearRampToValueAtTime(570, start + offset + cycle);
    }
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.16, start + 0.14);
    volume.gain.setValueAtTime(0.16, start + POLICE_SIREN_DURATION - 0.3);
    volume.gain.linearRampToValueAtTime(0, start + POLICE_SIREN_DURATION);
    siren.connect(volume);
    volume.connect(audio.destination);
    siren.addEventListener('ended', () => {
      siren.disconnect();
      volume.disconnect();
    }, { once: true });
    siren.start(start);
    siren.stop(start + POLICE_SIREN_DURATION);
  };

  const handleLawyerChoice = (choice: LawyerChoice) => {
    const audio = sceneAudioRef.current;
    if (audio?.state === 'suspended') void audio.resume().catch(() => {});
    setLawyerChoice(choice);
  };

  const handleLawyerArrival = () => {
    const audio = sceneAudioRef.current;
    if (!audio || audio.state !== 'running') return;

    // A bright major-key brass fanfare: two calls, a rise, then a triumphant C chord.
    const start = audio.currentTime;
    const chords = [
      { at: 0, duration: 0.42, notes: [48, 64, 67, 72] },
      { at: 0.52, duration: 0.42, notes: [48, 64, 67, 72] },
      { at: 1.04, duration: 0.64, notes: [53, 65, 69, 77] },
      { at: 1.78, duration: 0.54, notes: [55, 67, 71, 79] },
      { at: 2.42, duration: 1.65, notes: [48, 64, 67, 84] },
    ];
    const tone = audio.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    tone.Q.value = 0.7;
    tone.connect(audio.destination);
    let remainingVoices = chords.reduce((total, chord) => total + chord.notes.length, 0);

    for (const chord of chords) {
      for (const note of chord.notes) {
        const oscillator = audio.createOscillator();
        const volume = audio.createGain();
        const at = start + chord.at;
        const end = at + chord.duration;
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(0.12, at + 0.035);
        volume.gain.linearRampToValueAtTime(0.085, at + 0.14);
        volume.gain.setValueAtTime(0.085, end - 0.12);
        volume.gain.linearRampToValueAtTime(0, end);
        oscillator.connect(volume);
        volume.connect(tone);
        oscillator.addEventListener('ended', () => {
          oscillator.disconnect();
          volume.disconnect();
          if (--remainingVoices === 0) tone.disconnect();
        }, { once: true });
        oscillator.start(at);
        oscillator.stop(end);
      }
    }
  };

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === lobbyRef.current);
      setFullscreenError(false);
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    const lobby = lobbyRef.current;
    if (!lobby) return;

    setFullscreenError(false);
    try {
      if (document.fullscreenElement === lobby) {
        await document.exitFullscreen();
      } else {
        await lobby.requestFullscreen();
      }
    } catch {
      setFullscreenError(true);
    }
  };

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
    <div ref={lobbyRef} className="lobby-page">
      {policeLights && (
        <div className="classroom-police-lights" style={{ animationDuration: `${POLICE_SIREN_DURATION}s` }} aria-hidden="true" onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) setPoliceLights(false);
        }}>
          <span />
          <span />
        </div>
      )}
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
          {document.fullscreenEnabled && (
            <button
              type="button"
              className="lobby-fullscreen"
              aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              onClick={toggleFullscreen}
            >
              <span className={isFullscreen ? 'fullscreen-icon active' : 'fullscreen-icon'} aria-hidden="true" />
            </button>
          )}
          {fullscreenError && <span className="fullscreen-message" role="status">Pantalla completa no disponible</span>}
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
          onTalkToMiguel={() => setDialogue((line) => line ?? 0)}
          lawyerChoice={lawyerChoice}
          candySceneStarted={candySceneStarted}
          onPoliceArrival={handlePoliceArrival}
          onLawyerArrival={handleLawyerArrival}
          onMiguelArrest={() => {
            handlePoliceArrival();
            const audio = sceneAudioRef.current;
            if (audio) playMiguelCrying(audio);
          }}
          onLawyerTakeover={() => {
            const audio = sceneAudioRef.current;
            if (audio) playLawyerTakeover(audio);
          }}
          onLawyerQuestion={() => {
            setDialogue(null);
            setLawyerQuestion(true);
          }}
        />
        <div className="classroom-dialogue">
          {lawyerQuestion && lawyerChoice === null ? (
            <section className="miguel-bubble" aria-labelledby="lawyer-question">
              <strong>Miguelito</strong>
              <p id="lawyer-question" aria-live="polite">¡Miguel grande! ¿Vos creés que ocupo una abogada?</p>
              <div className="miguel-choices" aria-label="Respuesta de Miguel grande">
                <button type="button" className="miguel-next" onClick={() => handleLawyerChoice('yes')}>Sí, llamala</button>
                <button type="button" className="miguel-next" onClick={() => handleLawyerChoice('no')}>No</button>
              </div>
            </section>
          ) : lawyerChoice === 'yes' ? null : dialogue === null ? (
            <button type="button" className="classroom-talk" onClick={() => setDialogue(0)}>
              Hablar con Miguelito
            </button>
          ) : (
            <section className="miguel-bubble" aria-label="Diálogo de Miguelito">
              <header>
                <strong>Miguelito</strong>
                <button type="button" aria-label="Cerrar diálogo" onClick={() => setDialogue(null)}>×</button>
              </header>
              <p aria-live="polite">{MIGUEL_DIALOGUE[dialogue]}</p>
              <button
                type="button"
                className="miguel-next"
                onClick={() => {
                  if (dialogue + 1 < MIGUEL_DIALOGUE.length) setDialogue(dialogue + 1);
                  else startCandyScene();
                }}
              >
                {dialogue + 1 < MIGUEL_DIALOGUE.length ? 'Continuar' : 'Terminar'}
              </button>
            </section>
          )}
        </div>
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
