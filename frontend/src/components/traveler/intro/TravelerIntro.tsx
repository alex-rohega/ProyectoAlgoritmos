import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CinematicController } from '../../../game/travelerIntro/CinematicController';
import { INTRO_ASSET_COUNT,loadIntroAssets, type IntroAssets } from '../../../game/travelerIntro/AssetLoader';
import { AudioManager, type AudioLevels } from '../../../game/travelerIntro/AudioManager';
import { DIALOGUES, SCENE_NAMES } from '../../../game/travelerIntro/introConfig';
import { CinematicCanvas } from './CinematicCanvas';
import { CinematicControls } from './CinematicControls';
import { DialogueBox } from './DialogueBox';
import { CinematicLoader } from './CinematicLoader';
import { MissionTitle } from './MissionTitle';
import './traveler-intro.css';
const portrait = new URL('../../../assets/traveler/intro/sprites/head-smile.png', import.meta.url).href;
const laughing = new URL('../../../assets/traveler/intro/sprites/head-laugh.png', import.meta.url).href;

export function TravelerIntro({ onFinish }: { onFinish: () => void }) {
  const [controller] = useState(() => new CinematicController(window.matchMedia('(prefers-reduced-motion: reduce)').matches));
  const s = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [assets, setAssets] = useState<IntroAssets | null>(null);
  const [progress, setProgress] = useState([0, INTRO_ASSET_COUNT]);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [levels, setLevels] = useState<AudioLevels>({ muted: false, music: .45, effects: .65 });
  const [skipOpen, setSkipOpen] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const audio = useRef<AudioManager | null>(null);
  const beginRef = useRef<HTMLButtonElement>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);
  const wasPaused = useRef(false);
  const finish = useCallback(() => { audio.current?.dispose(); onFinish(); }, [onFinish]);
  const start = useCallback(() => {
    void audio.current?.unlock().catch(() => setAudioError(true)); controller.start();
  }, [controller]);
  useEffect(() => {
    const manager = new AudioManager(); audio.current = manager;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => controller.setReducedMotion(media.matches);
    const visibility = () => { controller.setHidden(document.hidden); manager.setPaused(controller.getFrame().paused); };
    media.addEventListener('change', motion); document.addEventListener('visibilitychange', visibility); visibility();
    return () => { manager.dispose(); media.removeEventListener('change', motion); document.removeEventListener('visibilitychange', visibility); controller.dispose(); };
  }, [controller]);
  useEffect(() => { audio.current?.setLevels(levels); }, [levels]);
  useEffect(() => { audio.current?.setPaused(s.paused); }, [s.paused]);
  useEffect(() => {
    const abort = new AbortController(); setProgress([0, INTRO_ASSET_COUNT]); setError('');
    void loadIntroAssets((count, total) => { if (!abort.signal.aborted) setProgress([count, total]); }, abort.signal)
      .then(next => { if (!abort.signal.aborted) setAssets(next); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudieron cargar las ilustraciones.'); });
    return () => abort.abort();
  }, [attempt]);
  useEffect(() => () => { if (assets) Object.values(assets.images).forEach(image => image?.removeAttribute('src')); }, [assets]);
  useEffect(() => { if (assets && !s.started) beginRef.current?.focus(); }, [assets, s.started]);
  const closeSkip = useCallback(() => { setSkipOpen(false); controller.setPaused(wasPaused.current); }, [controller]);
  useEffect(() => {
    if (skipOpen) { wasPaused.current = controller.getFrame().paused; controller.setPaused(true); resumeRef.current?.focus(); }
  }, [skipOpen, controller]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopImmediatePropagation();
        if (skipOpen) closeSkip(); else setSkipOpen(true);
        return;
      }
      if (skipOpen || !assets || event.repeat) return;
      const target = event.target as HTMLElement;
      if (target.closest('button, input, select, textarea, summary')) return;
      if (event.code === 'Space' || event.key === 'Enter') {
        event.preventDefault(); event.stopImmediatePropagation();
        if (!s.started) start(); else controller.advance();
      } else if (event.key.toLowerCase() === 'p' && s.started) controller.setPaused(!s.paused);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [assets, controller, s.started, s.paused, skipOpen, closeSkip, start]);
  return <main className={`traveler-intro ${s.reducedMotion ? 'ti-reduced' : ''} ${s.reducedEffects?'ti-effects-reduced':''} ${s.missionReady ? 'ti-final' : ''}`} aria-label="Introducción de Traveler">
    <div className="ti-content" inert={skipOpen || undefined}>
      {assets ? <>
        <div className="ti-stage" onClick={() => controller.advance()}><CinematicCanvas assets={assets} controller={controller} audio={audio} /></div>
        <div className="ti-letterbox ti-letterbox-top" /><div className="ti-letterbox ti-letterbox-bottom" />
        <header className="ti-header"><div className="ti-brand"><span aria-hidden="true">✦</span><div>TRAVELER<small>THE FREQUENT FLYER CHALLENGE</small></div></div>
          <CinematicControls started={s.started} paused={s.paused} levels={levels} onLevels={setLevels} flashMode={s.flashMode} onFlashes={mode=>controller.setFlashMode(mode)} reducedEffects={s.reducedEffects} onReducedEffects={value=>controller.setReducedEffects(value)} onPause={() => controller.setPaused(!s.paused)} onRestart={() => { audio.current?.restart(); controller.restart(); }} onSkip={finish} />
        </header>
        {!s.started && <section className="ti-gate">
          <p className="ti-eyebrow"><span /> UNA MISIÓN FUERA DE LO COMÚN</p><h1>EL MUNDO<br />ES SUYO.<br /><em>La ruta es tuya.</em></h1>
          <p className="ti-gate-description">Un ingeniero. Una aerolínea.<br />Y un problema que ni todo su dinero puede resolver.</p>
          <button ref={beginRef} className="ti-primary" onClick={start}>PRESIONÁ PARA COMENZAR <span>→</span></button>
          <p className="ti-fineprint"><span aria-hidden="true">♪</span> UNA EXPERIENCIA CON SONIDO <i /> ENTER PARA COMENZAR</p>
        </section>}
        {s.started && !s.missionReady && <div className="ti-chapter"><span>SECUENCIA {String(s.scene + 1).padStart(2, '0')} <i /> 06</span><strong>{SCENE_NAMES[s.scene]}</strong><div>{SCENE_NAMES.map((name, i) => <span key={name} className={i <= s.scene ? 'is-reached' : ''} />)}</div></div>}
        {s.started && s.dialogueVisible && !s.missionReady && <DialogueBox key={`${s.scene}-${s.dialogueIndex}`} speaker="INGENIERO" portrait={s.scene === 1 && s.sceneTime < 2.6 ? laughing : portrait} text={s.text} visibleCharacters={s.visibleCharacters} typing={s.typing} label={s.scene === 3 ? 'TU MISIÓN' : 'FREQUENT FLYER CLUB'} index={s.dialogueIndex} total={DIALOGUES[s.scene].length} onAdvance={() => controller.advance()} />}
        {s.missionReady && <MissionTitle onBegin={finish} />}
        {!s.started && <footer className="ti-gate-footer"><span>PRIVATE TERMINAL <i /> GUATEMALA</span><span>01 / EL RETO DEL VIAJERO FRECUENTE</span></footer>}
        {s.paused && !skipOpen && <div className="ti-paused"><p className="ti-eyebrow">CINEMÁTICA EN PAUSA</p><button className="ti-primary" onClick={() => controller.setPaused(false)}>CONTINUAR <span>▷</span></button></div>}
        {audioError && <button className="ti-audio-error" onClick={() => { void audio.current?.unlock().then(() => setAudioError(false)); }}>Activar audio</button>}
      </> : <CinematicLoader loaded={progress[0]} total={progress[1]} error={error} onRetry={() => setAttempt(n => n + 1)} onSkip={finish} />}
    </div>
    {skipOpen && <div className="ti-modal-shade"><section role="dialog" aria-modal="true" aria-labelledby="ti-skip-title" className="ti-skip-dialog" onKeyDown={e => {
      if (e.key === 'Tab') { const buttons = e.currentTarget.querySelectorAll('button'); const first = buttons[0], last = buttons[buttons.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    }}><p className="ti-eyebrow">TU MISIÓN TE ESPERA</p><h2 id="ti-skip-title">¿Vamos directo al reto?</h2><p>Podés repetir la introducción desde Traveler.</p><button ref={resumeRef} className="ti-primary" onClick={closeSkip}>SEGUIR VIENDO</button><button className="ti-text-button" onClick={finish}>OMITIR Y ENTRAR A TRAVELER →</button></section></div>}
  </main>;
}
