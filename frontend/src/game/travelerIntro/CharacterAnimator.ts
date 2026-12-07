import { drawSprite, spriteRatio, type IntroAssets } from './AssetLoader';
import type { IntroSnapshot } from './CinematicController';
import { clamp, lerp, smooth } from './introConfig';

type Pose = 'walk' | 'exit' | 'adjust' | 'laugh' | 'proud' | 'think' | 'point' | 'wave' | 'board' | 'idle';
export class CharacterAnimator {
  constructor(private assets: IntroAssets) {}
  private bone(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, angle: number, length: number, width?: number) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    const w = width ?? length * spriteRatio(this.assets, name);
    drawSprite(ctx, this.assets, name, -w / 2, -7, w, length + 12);
    ctx.restore();
  }
  private leg(ctx: CanvasRenderingContext2D, side: string, hipX: number, hipY: number, footX: number, footY: number, bend: number) {
    const dx = footX - hipX, dy = footY - hipY, d = clamp(Math.hypot(dx, dy), 10, 177.8);
    const a = Math.atan2(dx, dy), b = Math.acos(clamp((88 * 88 + d * d - 90 * 90) / (176 * d), -1, 1)) * bend;
    const kneeX = hipX + Math.sin(a + b) * 88, kneeY = hipY + Math.cos(a + b) * 88;
    this.bone(ctx, `thigh-${side}`, hipX, hipY, -(a + b), 91, 53);
    this.bone(ctx, `shin-${side}`, kneeX, kneeY, Math.atan2(-(footX - kneeX), footY - kneeY), Math.hypot(footX - kneeX, footY - kneeY), 49);
  }
  draw(ctx: CanvasRenderingContext2D, s: IntroSnapshot) {
    let x = 1045, y = 985, height = 525, alpha = 1, pose: Pose = 'idle';
    const t = s.sceneTime;
    const turn = s.leaving ? smooth((s.leavingTime - .65) / .55) : 0;
    if (!s.started) { x = 1240; y = 1000; height = 625; pose = 'proud'; }
    else if (s.scene === 0) {
      if (t < 2.7) return;
      const walk = smooth((t - 4.2) / 2.6);
      x = lerp(1005, 1045, walk); y = lerp(955, 985, walk); height = lerp(415, 525, walk);
      alpha = clamp((t - 2.7) / 0.35);
      pose = t < 3.55 ? 'exit' : t < 4.2 ? 'adjust' : t < 6.8 ? 'walk' : 'idle';
    } else if (s.scene === 1) pose = t < 2.6 ? 'laugh' : 'point';
    else if (s.scene === 2) { pose = 'proud'; x = 1045; }
    else if (s.scene === 3) { x = 540; pose = s.dialogueIndex < 2 ? 'think' : s.dialogueIndex < 5 ? 'point' : 'proud'; }
    else if (s.scene === 4) {
      pose = 'wave';
      if (s.leaving) {
        const p = s.leavingTime;
        const walk = smooth((p - 1) / 3.5), board = smooth((p - 4.5) / 2.5);
        x = lerp(1045, 815, walk) - board * 41;
        y = lerp(985, 705, walk) - board * 130;
        height = lerp(525, 155, walk) - board * 60;
        pose = p < 1 ? 'wave' : p < 4.5 ? 'walk' : 'board';
        alpha = 1 - smooth((p - 6.5) / 0.5);
      }
    } else return;
    if (alpha <= 0) return;
    const phase = (s.leaving ? s.leavingTime : t) * 8;
    const walking = pose === 'walk' || pose === 'board';
    const breath = Math.sin(t * 2) * 1.1;
    const bounce = walking ? -Math.abs(Math.sin(phase)) * 3 : pose === 'laugh' ? Math.sin(t * 15) * 3 : breath;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(5,9,17,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 1, height * .18, height * .035, -.15, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, y); ctx.scale(height / 435, height / 435);
    if (turn) ctx.scale(1 - turn * .16, 1);
    if (pose === 'board') ctx.scale(.8, 1);
    const hipY = -176 + bounce + (pose === 'exit' ? (1 - smooth((t - 2.7) / .85)) * 35 : 0);
    const walkBlend = s.scene === 0 ? smooth((t - 4.2) / .25) * (1 - smooth((t - 6.45) / .35)) : 1;
    const stride = walking ? 29 * walkBlend : 0;
    this.leg(ctx, 'left', -27, hipY, -28 + Math.cos(phase) * stride, -Math.max(0, Math.sin(phase)) * (walking ? 19 : 0), -1);
    this.leg(ctx, 'right', 27, hipY, 28 - Math.cos(phase) * stride, -Math.max(0, -Math.sin(phase)) * (walking ? 19 : 0), 1);
    ctx.save(); ctx.translate(0, bounce);
    ctx.rotate(walking ? Math.sin(phase) * .012 : 0);
    const sway = walking ? Math.sin(phase) * .36 : Math.sin(t * 2.3) * .025;
    // Rear arm, torso, then foreground arm: overlapping joints keep the cutout seamless.
    if (pose !== 'proud' && pose !== 'adjust') this.arm(ctx, -57, -305, -.07 + sway, .06, 'left');
    ctx.save(); ctx.globalAlpha *= 1 - turn; drawSprite(ctx, this.assets, 'torso', -65, -322, 130, 166); ctx.restore();
    if (turn) { ctx.save(); ctx.globalAlpha *= turn; ctx.scale(-1, 1); drawSprite(ctx, this.assets, 'torso-profile', -65, -322, 130, 166); ctx.restore(); }
    if (pose === 'proud' || pose === 'adjust') this.arm(ctx, -57, -305, -.1, -1.65 + Math.sin(t * 1.6) * .04, 'left');
    let shoulder = .06 - sway, elbow = -.07;
    if (pose === 'point') { shoulder = -.65; elbow = -.9 + Math.sin(t * 2.6) * .1; }
    if (pose === 'think') { shoulder = s.dialogueIndex === 0 ? 1.1 : .42; elbow = s.dialogueIndex === 0 ? 1.75 : 2.45; }
    if (pose === 'proud' || pose === 'adjust') { shoulder = .1; elbow = 1.65 + Math.sin(t * 1.6) * .04; }
    if (pose === 'wave') { shoulder = -2.05; elbow = -.7 + Math.sin(t * 5) * .18; }
    this.arm(ctx, 57, -305, shoulder, elbow, 'right', pose === 'wave' ? 'wave' : pose === 'point' ? 'point' : undefined);
    const blinking = t % 4.3 > 4.12;
    let head = pose === 'laugh' ? 'head-laugh' : pose === 'think' ? 'head-think' : 'head-smile';
    if (this.assets.sprites['face-blink']) {
      head = blinking ? 'face-blink' : pose === 'laugh' ? 'face-laugh' : pose === 'think' ? 'face-think' : pose === 'proud' ? 'face-confident' : s.typing && Math.sin(s.beatTime * 22) > 0 ? 'face-speak' : 'face-smile';
    }
    ctx.save(); ctx.translate(0, -301); ctx.rotate(pose === 'laugh' ? -.08 + Math.sin(t * 12) * .035 : Math.sin(t * 1.6) * .018);
    const hw = 112 * spriteRatio(this.assets, head);
    ctx.save(); ctx.globalAlpha *= 1 - turn; drawSprite(ctx, this.assets, head, -hw / 2, -112, hw, 112); ctx.restore();
    if (turn) { ctx.save(); ctx.globalAlpha *= turn; ctx.scale(-1, 1); const pw = 112 * spriteRatio(this.assets, 'head-profile'); drawSprite(ctx, this.assets, 'head-profile', -pw / 2, -112, pw, 112); ctx.restore(); }
    ctx.restore(); ctx.restore(); ctx.restore();
  }
  private arm(ctx: CanvasRenderingContext2D, x: number, y: number, shoulder: number, elbow: number, side: string, gesture?: 'wave' | 'point') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(shoulder);
    this.bone(ctx, `upper-${side}`, 0, 0, 0, 76, 45);
    if (gesture) {
      ctx.save(); ctx.translate(0, 69); ctx.rotate(elbow + (gesture === 'wave' ? Math.PI : .8));
      drawSprite(ctx, this.assets, `hand-${gesture}`, gesture === 'wave' ? -31 : -8, gesture === 'wave' ? -98 : -80, gesture === 'wave' ? 66 : 110, gesture === 'wave' ? 103 : 90); ctx.restore();
    } else this.bone(ctx, `fore-${side}`, 0, 69, elbow, 98, 38);
    ctx.restore();
  }
}
