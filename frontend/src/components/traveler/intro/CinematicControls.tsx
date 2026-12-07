import type { AudioLevels } from '../../../game/travelerIntro/AudioManager';

export function CinematicControls({ started, paused, levels, onPause, onRestart, onSkip, onLevels }: {
  started: boolean; paused: boolean; levels: AudioLevels;
  onPause: () => void; onRestart: () => void; onSkip: () => void; onLevels: (next: AudioLevels) => void;
}) {
  return <nav className="ti-controls" aria-label="Controles de la cinemática">
    {started && <><button onClick={onPause} aria-pressed={paused} aria-label={paused ? 'Continuar cinemática' : 'Pausar cinemática'}><span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span><span className="ti-control-label">{paused ? 'CONTINUAR' : 'PAUSAR'}</span></button><button onClick={onRestart} aria-label="Reiniciar introducción"><span aria-hidden="true">↻</span></button></>}
    <details className="ti-sound"><summary aria-label="Ajustes de sonido"><span aria-hidden="true">{levels.muted ? '♪̸' : '♪'}</span><span className="ti-control-label">SONIDO</span></summary><div className="ti-sound-panel">
      <button aria-label={levels.muted ? 'Activar sonido' : 'Silenciar sonido'} aria-pressed={levels.muted} onClick={() => onLevels({ ...levels, muted: !levels.muted })}>{levels.muted ? 'ACTIVAR SONIDO' : 'SILENCIAR'}</button>
      <label>Música <output>{Math.round(levels.music * 100)}%</output><input aria-label="Volumen de música" type="range" min="0" max="1" step=".01" value={levels.music} onChange={e => onLevels({ ...levels, music: Number(e.target.value) })} /></label>
      <label>Efectos <output>{Math.round(levels.effects * 100)}%</output><input aria-label="Volumen de efectos" type="range" min="0" max="1" step=".01" value={levels.effects} onChange={e => onLevels({ ...levels, effects: Number(e.target.value) })} /></label>
    </div></details>
    <button onClick={onSkip} className="ti-skip">OMITIR <span aria-hidden="true">↗</span></button>
  </nav>;
}
