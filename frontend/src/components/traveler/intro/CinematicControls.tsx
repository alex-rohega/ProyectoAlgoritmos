import type { AudioLevels } from '../../../game/travelerIntro/AudioManager';

export function CinematicControls({ started, paused, levels, onPause, onRestart, onSkip, onLevels,flashMode,onFlashes,reducedEffects,onReducedEffects }: {
  started: boolean; paused: boolean; levels: AudioLevels;
  onPause: () => void; onRestart: () => void; onSkip: () => void; onLevels: (next: AudioLevels) => void;
  flashMode:'off'|'reduced'|'normal';onFlashes:(value:'off'|'reduced'|'normal')=>void;reducedEffects:boolean;onReducedEffects:(value:boolean)=>void;
}) {
  return <nav className="ti-controls" aria-label="Controles de la cinemática">
    {started && <><button onClick={onPause} aria-pressed={paused} aria-label={paused ? 'Continuar cinemática' : 'Pausar cinemática'}><span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span><span className="ti-control-label">{paused ? 'CONTINUAR' : 'PAUSAR'}</span></button><button onClick={onRestart} aria-label="Reiniciar introducción"><span aria-hidden="true">↻</span></button></>}
    <details className="ti-sound"><summary aria-label="Ajustes de sonido"><span aria-hidden="true">{levels.muted ? '♪̸' : '♪'}</span><span className="ti-control-label">SONIDO</span></summary><div className="ti-sound-panel">
      <button aria-label={levels.muted ? 'Activar sonido' : 'Silenciar sonido'} aria-pressed={levels.muted} onClick={() => onLevels({ ...levels, muted: !levels.muted })}>{levels.muted ? 'ACTIVAR SONIDO' : 'SILENCIAR'}</button>
      <label>Música <output>{Math.round(levels.music * 100)}%</output><input aria-label="Volumen de música" type="range" min="0" max="1" step=".01" value={levels.music} onChange={e => onLevels({ ...levels, music: Number(e.target.value) })} /></label>
      <label>Efectos <output>{Math.round(levels.effects * 100)}%</output><input aria-label="Volumen de efectos" type="range" min="0" max="1" step=".01" value={levels.effects} onChange={e => onLevels({ ...levels, effects: Number(e.target.value) })} /></label>
    </div></details>
    <details className="ti-sound ti-effects"><summary aria-label="Ajustes de efectos visuales"><span aria-hidden="true">✧</span></summary><div className="ti-sound-panel"><label>Flashes fotográficos<select aria-label="Flashes fotográficos" value={flashMode} onChange={e=>onFlashes(e.target.value as typeof flashMode)}><option value="normal">Normales</option><option value="reduced">Suaves</option><option value="off">Desactivados</option></select></label><label className="ti-effects-checkbox"><input type="checkbox" checked={reducedEffects} onChange={e=>onReducedEffects(e.target.checked)}/> Efectos reducidos</label><p>Los fotógrafos siguen actuando al desactivar los destellos.</p></div></details>
    <button onClick={onSkip} className="ti-skip">OMITIR <span aria-hidden="true">↗</span></button>
  </nav>;
}
