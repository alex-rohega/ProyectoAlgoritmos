import { drawSprite, spriteRatio, type IntroAssets } from './AssetLoader';
import type { IntroSnapshot } from './CinematicController';
import { BOARDING,clamp, lerp, smooth } from './introConfig';

export function aircraftMotion(s:IntroSnapshot){
  const t=s.sceneTime,flight=s.started&&s.scene===5;
  const roll=flight?clamp(t-1.1,0,3.3):0,fly=flight?smooth((t-4.6)/4.2):0;
  return {x:520+80*roll*roll+fly*260,y:663-fly*650,width:lerp(880,650,fly),altitude:fly*650,
    velocity:flight?160*roll:0,angle:flight?-.14*smooth((t-3.6)/1.2):0,rpm:flight?smooth(t/2)*(.4+.6*smooth((t-1)/4)):0,
    door:s.scene===4?smooth((t-.3)/1.35)*(s.leaving?1-smooth((s.leavingTime-BOARDING.doorClose)/.85):1):0};
}

export class AircraftAnimator {
  constructor(private assets: IntroAssets) {}
  draw(ctx: CanvasRenderingContext2D, s: IntroSnapshot) {
    const flight=aircraftMotion(s);
    const {x,width,angle}=flight;
    const y=flight.y+(s.scene===5&&flight.altitude===0?Math.sin(s.sceneTime*22)*Math.min(1.3,flight.velocity/400):0);
    const t = s.sceneTime;
    const height = width / spriteRatio(this.assets, 'jet-side');
    const door = flight.door;
    ctx.save();ctx.globalAlpha*=1-smooth(flight.altitude/600);ctx.fillStyle='rgba(4,9,17,.25)';ctx.beginPath();ctx.ellipse(x+flight.altitude*.15,668,width*.42*(1-flight.altitude/1200),width*.025,0,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.save(); ctx.translate(x, y);
    ctx.rotate(angle);
    drawSprite(ctx, this.assets, 'jet-side', -width / 2, -height, width, height);
    if(s.scene===5&&s.started){ctx.save();ctx.strokeStyle='#d9c995';ctx.lineWidth=1.4;for(const px of [-.1,-.064,.388]){ctx.save();ctx.translate(width*px,-height*.065);ctx.rotate((x-520)/(height*.045));for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*height*.036,Math.sin(a)*height*.036);ctx.stroke();}ctx.restore();}ctx.restore();}
    if (door > 0) {
      const dx = width * .289, dy = -height * .39;
      ctx.save(); ctx.translate(dx, dy);
      ctx.fillStyle = '#171b20'; ctx.beginPath(); ctx.roundRect(-width * .024, -height * .11, width * .048, height * .22, 5); ctx.fill();
      ctx.fillStyle = `rgba(255,207,117,${door * .38})`; ctx.fillRect(-width * .018, height * .075, width * .036, height * .025);
      ctx.save(); ctx.translate(-width*.024*door,0);ctx.scale(Math.max(.06, 1 - door), 1);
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
