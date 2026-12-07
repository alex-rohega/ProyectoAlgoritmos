import type { IntroSnapshot } from './CinematicController';

export interface AudioLevels { muted: boolean; music: number; effects: number }
/** Original synthesized score and foley. No recordings, commercial tracks or voice cloning. */
export class AudioManager {
  private context: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private effectsBus: GainNode | null = null;
  private nodes = new Set<OscillatorNode | AudioBufferSourceNode>();
  private levels: AudioLevels = { muted: false, music: .45, effects: .65 };
  private nextNote = 0;
  private note = 0;
  private scene = -1;
  private cues = new Set<string>();
  private lastType = 0;
  private lastStep = 0;
  private nextAmbient = 0;
  private disposed = false;
  async unlock() {
    if (this.disposed) return;
    if (!this.context) {
      this.context = new AudioContext();
      this.musicBus = this.context.createGain(); this.effectsBus = this.context.createGain();
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -18; compressor.ratio.value = 5;
      this.musicBus.connect(compressor); this.effectsBus.connect(compressor); compressor.connect(this.context.destination);
      this.setLevels(this.levels);
    }
    await this.context.resume(); this.nextNote = this.context.currentTime + .03;
  }
  setLevels(levels: AudioLevels) {
    this.levels = levels;
    if (this.context) {
      this.musicBus?.gain.setTargetAtTime(levels.muted ? 0 : levels.music * .22, this.context.currentTime, .035);
      this.effectsBus?.gain.setTargetAtTime(levels.muted ? 0 : levels.effects * .36, this.context.currentTime, .035);
    }
  }
  setPaused(paused: boolean) {
    const c = this.context;
    if (!c || c.state === 'closed') return;
    if (paused) void c.suspend().catch(() => {});
    else void c.resume().catch(() => {});
  }
  private tone(frequency: number, duration: number, amplitude: number, type: OscillatorType = 'sine', music = false, delay = 0, endFrequency = frequency) {
    const c = this.context, bus = music ? this.musicBus : this.effectsBus;
    if (!c || !bus || this.disposed) return;
    const osc = c.createOscillator(), gain = c.createGain(), start = c.currentTime + delay;
    osc.type = type; osc.frequency.setValueAtTime(frequency, start); osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    gain.gain.setValueAtTime(.0001, start); gain.gain.exponentialRampToValueAtTime(Math.max(.0002, amplitude), start + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.connect(gain); gain.connect(bus); this.nodes.add(osc);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); this.nodes.delete(osc); };
    osc.start(start); osc.stop(start + duration + .02);
  }
  private noise(duration: number, amplitude: number, cutoff: number) {
    const c = this.context;
    if (!c || !this.effectsBus || this.disposed) return;
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * duration), c.sampleRate), data = buffer.getChannelData(0);
    // Seeded noise makes the foley reproducible without external assets.
    let seed = 1287;
    for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = (seed / 1073741823.5 - 1) * (1 - i / data.length); }
    const source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    source.buffer = buffer; filter.type = 'lowpass'; filter.frequency.value = cutoff; gain.gain.value = amplitude;
    source.connect(filter); filter.connect(gain); gain.connect(this.effectsBus); this.nodes.add(source);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); this.nodes.delete(source); };
    source.start();
  }
  cue(name: string) {
    if (name === 'engine') { this.tone(62, 2.1, .65, 'sawtooth', false, 0, 145); this.tone(124, 2, .2, 'triangle', false, 0, 290); this.noise(1.8, .12, 600); }
    else if (name === 'brake') { this.noise(.65, .3, 2800); this.tone(780, .4, .12, 'triangle', false, 0, 220); }
    else if (name === 'door') { this.noise(.12, .3, 1000); this.tone(130, .23, .18, 'sine'); }
    else if (name === 'laugh') { [0, .19, .4, .65].forEach((d, i) => { this.tone(280 - i * 24, .2, .23, 'triangle', false, d, 180 - i * 12); this.tone(640 - i * 30, .12, .05, 'sine', false, d); }); }
    else if (name === 'step') this.noise(.075, .15, 580);
    else if (name === 'flash') { this.noise(.035, .11, 6200); this.tone(1600, .04, .045); }
    else if (name === 'jet') { this.noise(5.7, .3, 2100); this.tone(46, 5.5, .4, 'sawtooth', false, 0, 190); }
    else if (name === 'type') this.tone(600 + (this.note % 4) * 55, .035, .045, 'sine');
    else { this.noise(.3, .08, 2200); this.tone(440, .25, .12, 'sine'); this.tone(880, .4, .09, 'sine', false, .1); }
  }
  update(s: IntroSnapshot) {
    const c = this.context;
    if (!c || !s.started || s.paused || this.disposed || c.state !== 'running') return;
    if (this.scene !== s.scene) { this.scene = s.scene; this.cues.clear(); this.cue(s.scene === 1 ? 'laugh' : s.scene === 5 ? 'jet' : 'transition'); }
    const once = (key: string, time: number, cue: string) => { if (s.sceneTime >= time && !this.cues.has(key)) { this.cues.add(key); this.cue(cue); } };
    if (s.scene === 0) { once('arrival', .05, 'engine'); once('brake', 1.8, 'brake'); once('door', 2.3, 'door'); once('flash1', 4.5, 'flash'); once('flash2', 5.3, 'flash'); }
    if (s.scene === 4) { once('door', .3, 'door'); for (let i = 0; i < 6; i++) once(`car${i}`, i * .36, 'engine'); if (s.leavingTime > 7.2 && !this.cues.has('closed')) { this.cues.add('closed'); this.cue('door'); } }
    if (c.currentTime >= this.nextAmbient) { this.noise(7, .035, 420); this.nextAmbient = c.currentTime + 6; }
    const walking = (s.scene === 0 && s.sceneTime > 4.2 && s.sceneTime < 6.8) || (s.scene === 4 && s.leavingTime > 1 && s.leavingTime < 6.9);
    if (walking && c.currentTime - this.lastStep > .33) { this.lastStep = c.currentTime; this.cue('step'); }
    if (s.typing && c.currentTime - this.lastType > .075) { this.lastType = c.currentTime; this.cue('type'); }
    if (c.currentTime >= this.nextNote) {
      const progression = [[146.83, 174.61, 220], [130.81, 164.81, 196], [116.54, 146.83, 174.61], [130.81, 164.81, 220]];
      const chord = progression[Math.floor(this.note / 8) % progression.length];
      const duck = s.scene === 3 ? .47 : 1;
      this.tone(chord[this.note % 3] * (this.note % 4 === 0 ? 1 : 2), .8, .15 * duck, 'triangle', true);
      if (this.note % 8 === 0) chord.forEach(f => this.tone(f / 2, 3, .12 * duck, 'sine', true));
      this.note++; this.nextNote = c.currentTime + (s.scene === 5 ? .24 : .36);
    }
  }
  restart() { for (const n of this.nodes) { try { n.stop(); } catch { /* ended */ } } this.nodes.clear(); this.scene = -1; this.cues.clear(); this.note = 0; this.nextNote = 0; }
  dispose() { this.disposed = true; this.restart(); if (this.context) void this.context.close().catch(() => {}); this.context = null; this.musicBus = this.effectsBus = null; }
}
