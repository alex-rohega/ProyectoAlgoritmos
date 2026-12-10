import type { IntroSnapshot } from './CinematicController';
import type {SceneSignals} from './SceneSignals';
import { ENGINEER_ENTRANCE_TIME } from './introConfig';

const entranceMusicUrl = new URL('../../assets/traveler/intro/audio/back-in-black.mp3', import.meta.url).href;

export interface AudioLevels { muted: boolean; music: number; effects: number }
/** Synthesized foley and the entrance song supplied by the user. */
export class AudioManager {
  private context: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private effectsBus: GainNode | null = null;
  private nodes = new Set<OscillatorNode | AudioBufferSourceNode>();
  private levels: AudioLevels = { muted: false, music: .45, effects: .65 };
  private nextNote = 0;
  private note = 0;
  private scene = -1;
  private lastType = 0;
  private nextAmbient = 0;
  private nextCrowd=0;
  private engines=new Map<number,{osc:OscillatorNode;gain:GainNode}>();
  private noiseBuffers=new Map<number,AudioBuffer>();
  private lastEvent=0;
  private disposed = false;
  private entranceBuffer: AudioBuffer | null = null;
  private entranceLoad: Promise<void> | null = null;
  private entranceStarted = false;
  private entranceGain: GainNode | null = null;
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
    if (!this.entranceLoad) {
      const context = this.context;
      this.entranceLoad = fetch(entranceMusicUrl)
        .then(response => {
          if (!response.ok) throw new Error('No se pudo cargar la música de entrada.');
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes))
        .then(buffer => { if (!this.disposed) this.entranceBuffer = buffer; })
        .catch(error => { this.entranceLoad = null; throw error; });
    }
    await this.entranceLoad;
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
    let buffer=this.noiseBuffers.get(duration);
    if(!buffer){buffer=c.createBuffer(1,Math.ceil(c.sampleRate*duration),c.sampleRate);const data=buffer.getChannelData(0);let seed=1287;for(let i=0;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=(seed/1073741823.5-1)*(1-i/data.length);}this.noiseBuffers.set(duration,buffer);}
    const source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    source.buffer = buffer; filter.type = 'lowpass'; filter.frequency.value = cutoff; gain.gain.value = amplitude;
    source.connect(filter); filter.connect(gain); gain.connect(this.effectsBus); this.nodes.add(source);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); this.nodes.delete(source); };
    source.start();
  }
  cue(name: string,variant=0,volume=1) {
    if (name === 'engine') { this.tone(62, 2.1, .65, 'sawtooth', false, 0, 145); this.tone(124, 2, .2, 'triangle', false, 0, 290); this.noise(1.8, .12, 600); }
    else if (name === 'brake') { this.noise(.65, .3, 2800); this.tone(780, .4, .12, 'triangle', false, 0, 220); }
    else if (name === 'door') { this.noise(.12, .3, 1000); this.tone(130, .23, .18, 'sine'); }
    else if (name === 'laugh') { [0, .19, .4, .65].forEach((d, i) => { this.tone(280 - i * 24, .2, .23, 'triangle', false, d, 180 - i * 12); this.tone(640 - i * 30, .12, .05, 'sine', false, d); }); }
    else if (name === 'step'||name==='stair') this.noise(.075,.15*volume,name==='stair'?1400:480+variant*90);
    else if (name === 'flash') { this.noise(.035,.11*volume,4200+variant*450); this.tone(1300+variant*120,.04,.035*volume); }
    else if(name==='cloth')this.noise(.12,.09,1700);
    else if (name === 'jet') { this.noise(5.7, .3, 2100); this.tone(46, 5.5, .4, 'sawtooth', false, 0, 190); }
    else if (name === 'type') this.tone(600 + (this.note % 4) * 55, .035, .045, 'sine');
    else { this.noise(.3, .08, 2200); this.tone(440, .25, .12, 'sine'); this.tone(880, .4, .09, 'sine', false, .1); }
  }
  private engine(index:number,rpm:number,volume:number){
    const c=this.context;if(!c||!this.effectsBus)return;
    let engine=this.engines.get(index);
    if(!engine&&volume>.001){const osc=c.createOscillator(),gain=c.createGain();osc.type=index===99?'triangle':'sawtooth';gain.gain.value=0;osc.connect(gain);gain.connect(this.effectsBus);osc.start();this.nodes.add(osc);engine={osc,gain};this.engines.set(index,engine);}
    if(engine){engine.osc.frequency.setTargetAtTime(38+index%6*5+rpm*(index===99?240:130),c.currentTime,.07);engine.gain.gain.setTargetAtTime(volume,c.currentTime,.09);}
  }
  update(s: IntroSnapshot,signals:SceneSignals) {
    const c = this.context;
    if (!c || !s.started || s.paused || this.disposed || c.state !== 'running') return;
    if (!this.entranceStarted && this.entranceBuffer && this.musicBus &&
      (s.scene > 0 || s.sceneTime >= ENGINEER_ENTRANCE_TIME)) {
      const source = c.createBufferSource(), gain = c.createGain();
      source.buffer = this.entranceBuffer;
      source.connect(gain); gain.connect(this.musicBus);
      gain.gain.value = 3;
      this.entranceGain = gain; this.entranceStarted = true;
      this.nodes.add(source);
      source.onended = () => { source.disconnect(); gain.disconnect(); this.nodes.delete(source); };
      source.start();
    }
    // Lower the song during the explanation while retaining the music controls.
    this.entranceGain?.gain.setTargetAtTime(s.scene === 3 ? 1.2 : 3, c.currentTime, .25);
    if (this.scene !== s.scene) { this.scene = s.scene; this.cue(s.scene === 5 ? 'jet' : 'transition'); }
    for(const event of signals.events){if(event.id<=this.lastEvent)continue;this.lastEvent=event.id;this.cue(event.kind,event.variant,event.volume);}
    signals.cars.forEach((car,i)=>{
      let volume=0,rpm=0;
      if(s.scene===0&&i===5&&s.sceneTime<4){rpm=s.sceneTime<.65?.9:Math.min(1,car.velocity/1250);volume=s.sceneTime<.65?.025+.08*s.sceneTime/.65:Math.max(.018,.13*rpm);}
      if(s.scene===4){rpm=Math.min(1,car.velocity/1000);volume=car.departed?0:car.ignition*(.025+rpm*.11)*Math.max(0,1-(car.x-1700)/1200);}
      this.engine(i,rpm,volume);
    });
    this.engine(99,signals.jetRpm,s.scene===5&&!s.missionReady?signals.jetRpm*.13*Math.max(0,1-(s.sceneTime-7)/3):0);
    if (c.currentTime >= this.nextAmbient) { this.noise(7, .035, 420); this.nextAmbient = c.currentTime + 6; }
    if(s.scene!==3&&s.scene<5&&c.currentTime>=this.nextCrowd){this.noise(.8,.025,900);this.tone(150+(this.note%5)*14,.55,.012,'triangle');this.nextCrowd=c.currentTime+1.7+(this.note%4)*.31;}
    if (s.typing && /[\p{L}]/u.test(s.text[Math.max(0,Math.floor(s.visibleCharacters)-1)]??'') && c.currentTime - this.lastType > .075) { this.lastType = c.currentTime; this.cue('type'); }
    if (!this.entranceStarted && c.currentTime >= this.nextNote) {
      const progression = [[146.83, 174.61, 220], [130.81, 164.81, 196], [116.54, 146.83, 174.61], [130.81, 164.81, 220]];
      const chord = progression[Math.floor(this.note / 8) % progression.length];
      const duck = s.scene === 3 ? .47 : 1;
      this.tone(chord[this.note % 3] * (this.note % 4 === 0 ? 1 : 2), .8, .15 * duck, 'triangle', true);
      if (this.note % 8 === 0) chord.forEach(f => this.tone(f / 2, 3, .12 * duck, 'sine', true));
      this.note++; this.nextNote = c.currentTime + (s.scene === 5 ? .24 : .36);
    }
  }
  restart() { for (const n of this.nodes) { try { n.stop(); } catch { /* ended */ } } this.nodes.clear();for(const e of this.engines.values()){e.osc.disconnect();e.gain.disconnect();}this.engines.clear(); this.entranceGain?.disconnect();this.entranceGain=null;this.entranceStarted=false; this.scene = -1;this.lastEvent=0; this.note = 0; this.nextNote=this.nextAmbient=this.nextCrowd=0; }
  dispose() { this.disposed = true; this.restart();this.noiseBuffers.clear(); if (this.context) void this.context.close().catch(() => {}); this.context = null; this.musicBus = this.effectsBus = null; }
}
