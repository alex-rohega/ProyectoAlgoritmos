import type {IntroSnapshot} from './CinematicController';
import type {CharacterMotion} from './CharacterMotion';
import type {VehicleMotion} from './VehiclePhysics';
import {clamp,lerp,smooth} from './introConfig';
export class CameraController {
  private x=960;private y=540;private zoom=1;private shake=0;
  reset(){this.x=960;this.y=540;this.zoom=1;this.shake=0;}
  update(s:IntroSnapshot,dt:number,actor:CharacterMotion,car:VehicleMotion){
    const t=s.sceneTime;let x=960,y=540,zoom=1;
    if(s.started){
      if(s.scene===0){const walk=smooth((t-7.5)/5.8);x=lerp(900+clamp(car.x-450,-150,300)*.12,1045,walk);y=lerp(580,535,walk);zoom=lerp(1.04,1.17,walk);}
      if(s.scene===1){x=1025;y=500;zoom=1.18+smooth(s.visibleCharacters/Math.max(1,s.text.length))*.065;}
      if(s.scene===2){zoom=lerp(1.2,1,smooth(t/3.2));x=lerp(1020,960,smooth(t/3.2));}
      if(s.scene===3){x=950;y=530;zoom=1.02+(s.dialogueIndex===3?smooth(s.visibleCharacters/Math.max(1,s.text.length))*.025:0);}
      if(s.scene===4&&s.leaving){const follow=smooth((s.leavingTime-1.3)/5.8);x=lerp(960,actor.x+70,follow);y=lerp(540,530,follow);zoom=lerp(1,1.32,follow);}
      if(s.scene===5){x=lerp(950,1130,smooth(t/7));y=lerp(540,360,smooth((t-3.5)/5));zoom=lerp(1.05,1.09,smooth(t/5));}
    }
    if(s.reducedMotion){x=960;y=540;zoom=1;}
    const blend=1-Math.exp(-dt*4.5);this.x=lerp(this.x,x,blend);this.y=lerp(this.y,y,blend);this.zoom=lerp(this.zoom,zoom,blend);
    const energy=s.scene===0?Math.abs(car.acceleration)/900:s.scene===5&&t<5?smooth((t-1)/3)*.5:0;
    this.shake=s.reducedMotion?0:Math.sin(s.runTime*49)*Math.min(1.4,energy);
  }
  apply(ctx:CanvasRenderingContext2D){ctx.translate(960+this.shake,540);ctx.scale(this.zoom,this.zoom);ctx.translate(-this.x,-this.y);}
}
