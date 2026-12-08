import type { IntroSnapshot } from './CinematicController';
import { clamp, smooth } from './introConfig';
import { POSES, type BodyPose } from './PoseBlender';

export interface DialoguePerformance { expression: string; initialPose: string; gestures: {at: string; pose: string}[]; finalPose: string; cameraPreset: string }
export const PERFORMANCES: Record<string, DialoguePerformance> = {
  '1:0':{expression:'confident',initialPose:'laugh',gestures:[{at:'Te traigo',pose:'point'},{at:'si es que',pose:'proud'}],finalPose:'proud',cameraPreset:'challenge'},
  '2:0':{expression:'confident',initialPose:'watch',gestures:[{at:'viajero demasiado',pose:'present'},{at:'problema',pose:'point'},{at:'mi aerolínea',pose:'present'}],finalPose:'proud',cameraPreset:'collection'},
  '3:0':{expression:'think',initialPose:'think',gestures:[{at:'o como yo',pose:'point'},{at:'viajero frecuente',pose:'present'}],finalPose:'present',cameraPreset:'idea'},
  '3:1':{expression:'direct',initialPose:'present',gestures:[{at:'ciudades alrededor',pose:'point'},{at:'distancia',pose:'present'}],finalPose:'present',cameraPreset:'map'},
  '3:2':{expression:'direct',initialPose:'point',gestures:[{at:'visitar todos',pose:'present'},{at:'exactamente una vez',pose:'point'},{at:'regresar',pose:'present'}],finalPose:'point',cameraPreset:'route'},
  '3:3':{expression:'confident',initialPose:'think',gestures:[{at:'más corta posible',pose:'point'},{at:'fortuna',pose:'money'},{at:'recorrido mejor',pose:'present'}],finalPose:'proud',cameraPreset:'challenge'},
  '3:4':{expression:'direct',initialPose:'present',gestures:[{at:'Held-Karp',pose:'point'},{at:'Kenny Recursive',pose:'present'}],finalPose:'present',cameraPreset:'algorithms'},
  '3:5':{expression:'confident',initialPose:'point',gestures:[{at:'distancia recorrida',pose:'present'},{at:'tiempo de ejecución',pose:'watch'},{at:'recursos computacionales',pose:'present'}],finalPose:'proud',cameraPreset:'briefing'},
  '3:6':{expression:'confident',initialPose:'proud',gestures:[{at:'mejor ruta',pose:'present'},{at:'¡Demostrame',pose:'point'}],finalPose:'proud',cameraPreset:'briefing'},
  '4:0':{expression:'confident',initialPose:'jacket',gestures:[{at:'avión privado',pose:'present'},{at:'por el mundo',pose:'watch'},{at:'si funciona',pose:'wave'}],finalPose:'wave',cameraPreset:'farewell'},
  '4:1':{expression:'confident',initialPose:'laugh',gestures:[{at:'procurá',pose:'point'},{at:'tu explicación',pose:'wave'}],finalPose:'wave',cameraPreset:'challenge'},
};
export function performanceFor(s: IntroSnapshot) { return PERFORMANCES[`${s.scene}:${s.dialogueIndex}`] ?? {expression:'smile',initialPose:'idle',gestures:[],finalPose:'idle',cameraPreset:'wide'}; }
export class CharacterPerformance {
  progress = 0;
  private line = '';
  private idleTime=0;
  update(s: IntroSnapshot, dt: number) {
    const key = `${s.scene}:${s.dialogueIndex}`;
    if (this.line !== key) { this.progress = 0; this.line = key;this.idleTime=0; }
    this.idleTime=s.dialogueVisible&&!s.typing?this.idleTime+dt:0;
    const real = s.text.length ? s.visibleCharacters / s.text.length : 0;
    // Completing the text catches up through a brief recovery instead of teleporting hands.
    this.progress += (real - this.progress) * (1 - Math.exp(-dt * 5));
    const perf = performanceFor(s); let name = perf.initialPose;
    for (const gesture of perf.gestures) { const at = s.text.indexOf(gesture.at); if (at >= 0 && this.progress * s.text.length >= at) name = gesture.pose; }
    if (this.progress > .985) name = perf.finalPose;
    const result: BodyPose = {...(POSES[name] ?? POSES.idle)};
    const t = s.sceneTime;
    const emphasis = Math.sin(clamp(this.progress * 5 % 1) * Math.PI) * (s.typing ? 1 : .2);
    result.torso += Math.sin(t * 1.3) * .006;
    result.head += emphasis * .012 + Math.sin(t * .8) * .008;
    result.hip += Math.sin(t * .55) * 1.8;
    if (name === 'wave') result.rightElbow += Math.sin(t * 4.5) * .12;
    if (name === 'laugh') { const laugh = 1 - smooth(s.beatTime / 1.6); result.torso += Math.sin(t * 13) * .013 * laugh; result.head -= laugh * .035; }
    if (name === 'present' && s.scene === 3 && s.dialogueIndex === 2) result.rightShoulder += Math.sin(this.progress * Math.PI * 2) * .16;
    const relax=smooth((this.idleTime-1)/1.4);
    for(const key of Object.keys(result)as(keyof BodyPose)[])result[key]+=(POSES.proud[key]-result[key])*relax;
    if (!s.typing && Math.floor(t / 7) % 3 === 1 && t % 7 < 1.2) result.gaze += .25 * Math.sin(t % 7 / 1.2 * Math.PI);
    if(s.dialogueVisible&&this.idleTime>4.5&&this.idleTime<6.3){const fidget=['glasses','watch','jacket'][(s.scene+s.dialogueIndex)%3],weight=Math.sin((this.idleTime-4.5)/1.8*Math.PI);for(const key of Object.keys(result)as(keyof BodyPose)[])result[key]+=(POSES[fidget][key]-result[key])*weight;}
    return { pose: result, expression: perf.expression, camera: perf.cameraPreset, progress: this.progress, name };
  }
  reset() { this.line = ''; this.progress = 0;this.idleTime=0; }
}
