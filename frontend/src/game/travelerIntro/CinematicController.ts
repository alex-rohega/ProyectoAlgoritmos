import { BOARDING,DIALOGUES, SCENE_LEAD, clamp } from './introConfig';

export interface IntroSnapshot {
  started: boolean;
  paused: boolean;
  scene: number;
  sceneTime: number;
  beatTime: number;
  dialogueIndex: number;
  text: string;
  visibleCharacters: number;
  dialogueVisible: boolean;
  typing: boolean;
  leaving: boolean;
  leavingTime: number;
  missionReady: boolean;
  reducedMotion: boolean;
  runTime: number;
  runId: number;
  flashMode: 'off' | 'reduced' | 'normal';
  reducedEffects: boolean;
}

/** Pure sequence clock. The canvas owns the single RAF; dialogs never auto-advance. */
export class CinematicController {
  private listeners = new Set<() => void>();
  private manualPause = false;
  private hidden = false;
  private publishTime = 0;
  private state: IntroSnapshot;
  private published: IntroSnapshot;
  constructor(reducedMotion = false) {
    this.state = this.initial(reducedMotion);
    this.published = { ...this.state };
  }
  private initial(reducedMotion: boolean): IntroSnapshot {
    return { started: false, paused: false, scene: 0, sceneTime: 0, beatTime: 0,
      dialogueIndex: 0, text: '', visibleCharacters: 0, dialogueVisible: false,
      typing: false, leaving: false, leavingTime: 0, missionReady: false, reducedMotion,runTime:0,runId:0,flashMode:'normal',reducedEffects:false };
  }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getSnapshot = () => this.published;
  getFrame = () => this.state;
  private publish() { this.published = { ...this.state }; this.listeners.forEach(fn => fn()); }
  start() { this.state.started = true; this.publish(); }
  restart() { const old=this.state;this.state = {...this.initial(old.reducedMotion),runId:old.runId+1,flashMode:old.flashMode,reducedEffects:old.reducedEffects}; this.manualPause = false; this.state.paused = this.hidden; this.start(); }
  setFlashMode(value:IntroSnapshot['flashMode']){this.state.flashMode=value;this.publish();}
  setReducedEffects(value:boolean){this.state.reducedEffects=value;this.publish();}
  setReducedMotion(value: boolean) { this.state.reducedMotion = value; this.publish(); }
  setPaused(value: boolean) { this.manualPause = value; this.syncPause(); }
  setHidden(value: boolean) { this.hidden = value; this.syncPause(); }
  private syncPause() { this.state.paused = this.manualPause || this.hidden; this.publish(); }
  private nextScene() {
    this.state.scene = Math.min(5, this.state.scene + 1);
    this.state.sceneTime = this.state.beatTime = this.state.visibleCharacters = 0;
    this.state.dialogueIndex = 0;
    this.state.dialogueVisible = this.state.typing = this.state.leaving = false;
    this.state.leavingTime = 0;
    this.state.text = '';
  }
  advance() {
    const s = this.state;
    if (!s.started || s.paused || !s.dialogueVisible) return;
    if (s.typing) { s.visibleCharacters = s.text.length; s.typing = false; }
    else if (s.dialogueIndex + 1 < DIALOGUES[s.scene].length) {
      s.dialogueIndex++; s.beatTime = 0; s.visibleCharacters = 0;
      s.text = DIALOGUES[s.scene][s.dialogueIndex]; s.typing = true;
    } else if (s.scene === 4) {
      s.dialogueVisible = false; s.leaving = true; s.leavingTime = 0;
    } else this.nextScene();
    this.publish();
  }
  step(delta: number) {
    const s = this.state;
    if (!s.started || s.paused || s.missionReady) return;
    const dt = clamp(delta, 0, 0.1); // Discard stalls rather than skipping unread dialog or choreography.
    s.sceneTime += dt;
    s.runTime += dt;
    if (s.leaving) {
      s.leavingTime += dt;
      if (s.leavingTime >= BOARDING.end) this.nextScene();
    } else if (s.sceneTime >= SCENE_LEAD[s.scene]) {
      if (s.scene === 0) this.nextScene();
      else if (s.scene === 5) { s.missionReady = true; this.publish(); return; }
      else {
        if (!s.dialogueVisible) { s.dialogueVisible = true; s.text = DIALOGUES[s.scene][s.dialogueIndex]; }
        s.beatTime += dt;
        s.visibleCharacters = Math.min(s.text.length, s.visibleCharacters + dt * 38);
        s.typing = s.visibleCharacters < s.text.length;
      }
    }
    this.publishTime += dt;
    if (this.publishTime >= 1 / 30) { this.publishTime = 0; this.publish(); }
  }
  dispose() { this.listeners.clear(); }
}
