import { drawSprite, spriteRatio, type IntroAssets } from './AssetLoader';
import { clamp, easeOut, smooth } from './introConfig';

export class VehicleAnimator {
  constructor(private assets: IntroAssets) {}
  draw(ctx: CanvasRenderingContext2D, name: string, centerX: number, ground: number, width: number, time: number, moving = false, door = 0, lights = false) {
    if (centerX > 2500 || centerX < -900) return;
    const height = width / spriteRatio(this.assets, name);
    const wheelY = ground - height * .2;
    ctx.save(); ctx.translate(centerX - width / 2, ground - height);
    ctx.fillStyle = 'rgba(3,7,13,.42)'; ctx.beginPath(); ctx.ellipse(width / 2, height * .98, width * .48, height * .11, 0, 0, Math.PI * 2); ctx.fill();
    const wheelXs = name === 'car-blue' ? [.205, .828] : [.185, .789];
    for (const pos of wheelXs) {
      const radius = height * .36;
      ctx.save(); ctx.translate(width * pos, wheelY - (ground - height));
      ctx.rotate(centerX / radius); // Rotation derives from distance: wheels slow down with the body.
      const tire = ctx.createRadialGradient(0, 0, radius * .6, 0, 0, radius);
      tire.addColorStop(0, '#171e29'); tire.addColorStop(.82, '#080b11'); tire.addColorStop(1, '#292a2c');
      ctx.fillStyle = tire; ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c6bba5'; ctx.lineWidth = radius * .05;
      ctx.beginPath(); ctx.arc(0, 0, radius * .65, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 10; i++) { const a = i * Math.PI * 2 / 10; ctx.beginPath(); ctx.moveTo(Math.cos(a + .1) * radius * .2, Math.sin(a + .1) * radius * .2); ctx.lineTo(Math.cos(a) * radius * .63, Math.sin(a) * radius * .63); ctx.stroke(); }
      ctx.fillStyle = '#d6ae58'; ctx.beginPath(); ctx.arc(0, 0, radius * .15, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.translate(0, moving ? Math.sin(time * 26) * 1.2 : 0);
    drawSprite(ctx, this.assets, name, 0, 0, width, height);
    if (door > 0) {
      // The closed panel is masked by the cabin while its textured cutout pivots on its hinge.
      ctx.fillStyle = '#111820'; ctx.beginPath(); ctx.moveTo(width * .39, height * .25); ctx.lineTo(width * .65, height * .4); ctx.lineTo(width * .65, height * .89); ctx.lineTo(width * .4, height * .89); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(width * .63, height * .44); ctx.rotate(door * 1.04);
      ctx.beginPath(); ctx.moveTo(-width * .24, -height * .19); ctx.lineTo(width * .02, -height * .04); ctx.lineTo(width * .02, height * .45); ctx.lineTo(-width * .23, height * .45); ctx.closePath(); ctx.clip();
      drawSprite(ctx, this.assets, name, -width * .63, -height * .44, width, height); ctx.restore();
    }
    const glint = ((time * .15) % 1.6) - .3;
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    const shine = ctx.createLinearGradient(width * glint, 0, width * (glint + .12), height);
    shine.addColorStop(0, 'transparent'); shine.addColorStop(.5, 'rgba(255,236,185,.16)'); shine.addColorStop(1, 'transparent');
    // Clip to the body silhouette rather than painting a rectangular sheen.
    ctx.beginPath(); ctx.ellipse(width * .52, height * .58, width * .4, height * .28, 0, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = shine; ctx.fillRect(0, 0, width, height); ctx.restore();
    if (lights || moving) {
      ctx.globalCompositeOperation = 'screen';
      const glow = ctx.createRadialGradient(width * .94, height * .52, 0, width * .94, height * .52, width * .15);
      glow.addColorStop(0, 'rgba(199,237,255,.55)'); glow.addColorStop(1, 'transparent'); ctx.fillStyle = glow; ctx.fillRect(width * .75, 0, width * .4, height);
    }
    ctx.restore(); ctx.restore();
  }
  arrivalX(t: number) { return -650 + 1580 * easeOut(t / 2.25); }
  door(t: number) { return smooth((t - 2.25) / .65) * (1 - smooth((t - 3.65) / .45)); }
  departureX(t: number, i: number) { const p = clamp((t - i * .36) / 1.5); return p * p * 2450; }
}
