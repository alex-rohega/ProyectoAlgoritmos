import type { IntroSnapshot } from './CinematicController';
import { lerp, smooth } from './introConfig';

export class CameraController {
  apply(ctx: CanvasRenderingContext2D, s: IntroSnapshot) {
    const t = s.sceneTime;
    let zoom = 1, x = 960, y = 540;
    if (s.started && !s.reducedMotion) {
      if (s.scene === 0) { zoom = lerp(1, 1.12, smooth((t - 3) / 4)); x = lerp(960, 1050, smooth(t / 7)); }
      if (s.scene === 1) { zoom = 1.23; x = 1020; y = 500; }
      if (s.scene === 2) { zoom = lerp(1.23, 1, smooth(t / 3)); x = lerp(1020, 960, smooth(t / 3)); }
      if (s.scene === 3) { zoom = 1.02; x = 950; }
      if (s.scene === 5) { zoom = lerp(1, 1.08, smooth((t - 3) / 4)); x = lerp(960, 1050, smooth(t / 7)); y = lerp(540, 380, smooth((t - 4) / 5)); }
    }
    const shake = !s.reducedMotion && s.started && ((s.scene === 0 && t > 0.5 && t < 2) || (s.scene === 5 && t > 2 && t < 5)) ? Math.sin(t * 71) * 1.3 : 0;
    ctx.translate(960 + shake, 540);
    ctx.scale(zoom, zoom);
    ctx.translate(-x, -y);
  }
}
