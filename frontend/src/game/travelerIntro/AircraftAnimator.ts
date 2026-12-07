import { drawSprite, spriteRatio, type IntroAssets } from './AssetLoader';
import type { IntroSnapshot } from './CinematicController';
import { clamp, lerp, smooth } from './introConfig';

export class AircraftAnimator {
  constructor(private assets: IntroAssets) {}
  draw(ctx: CanvasRenderingContext2D, s: IntroSnapshot) {
    let x = 520, y = 663, width = 880, angle = 0;
    const t = s.sceneTime;
    if (s.scene === 5 && s.started) {
      const taxi = clamp(t / 4.5), fly = smooth((t - 4.5) / 4.7);
      x += taxi * taxi * 460 + fly * 350;
      y -= fly * 650;
      width = lerp(880, 430, fly);
      angle = -.17 * smooth((t - 3.8) / 1.5);
    }
    const height = width / spriteRatio(this.assets, 'jet-side');
    const door = s.scene === 4 ? smooth((t - .2) / 1.4) * (s.leaving ? 1 - smooth((s.leavingTime - 7.1) / .9) : 1) : 0;
    ctx.save(); ctx.translate(x, y);
    ctx.save();
    if (s.scene === 5) ctx.globalAlpha *= 1 - smooth((t - 4.5) / 2);
    ctx.fillStyle = 'rgba(4,9,17,.25)'; ctx.beginPath(); ctx.ellipse(0, 5, width * .42, width * .025, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.rotate(angle);
    drawSprite(ctx, this.assets, 'jet-side', -width / 2, -height, width, height);
    if (door > 0) {
      const dx = width * .289, dy = -height * .39;
      ctx.save(); ctx.translate(dx, dy);
      ctx.fillStyle = '#322619'; ctx.beginPath(); ctx.roundRect(-width * .024, -height * .11, width * .048, height * .22, 5); ctx.fill();
      ctx.fillStyle = `rgba(255,207,117,${door * .72})`; ctx.fillRect(-width * .018, -height * .09, width * .036, height * .19);
      ctx.save(); ctx.scale(Math.max(.06, 1 - door), 1);
      drawSprite(ctx, this.assets, 'jet-door', -width * .023, -height * .11, width * .046, height * .22); ctx.restore();
      ctx.translate(0, height * .11); ctx.rotate((1 - door) * -.8); ctx.globalAlpha *= door;
      drawSprite(ctx, this.assets, 'jet-stairs', -width * .028, 0, width * .12, height * .42); ctx.restore();
    }
    const blink = .45 + Math.sin(t * 5) * .45;
    for (const [lx, ly, color] of [[-.48, -.63, '255,80,75'], [.38, -.26, '167,255,209']] as const) {
      const light = ctx.createRadialGradient(width * lx, height * ly, 0, width * lx, height * ly, 14);
      light.addColorStop(0, `rgba(${color},${blink})`); light.addColorStop(1, 'transparent');
      ctx.fillStyle = light; ctx.fillRect(width * lx - 14, height * ly - 14, 28, 28);
    }
    if (s.scene === 5) {
      const glow = ctx.createRadialGradient(-width * .31, -height * .45, 0, -width * .31, -height * .45, 90);
      glow.addColorStop(0, 'rgba(130,198,255,.28)'); glow.addColorStop(1, 'transparent'); ctx.fillStyle = glow; ctx.fillRect(-width * .31 - 90, -height * .45 - 90, 180, 180);
    }
    ctx.restore();
  }
}
