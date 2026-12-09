import type { IntroSnapshot } from './CinematicController';
import { clamp, smooth } from './introConfig';
export interface PressActor {id:number;body:number;x:number;y:number;height:number;mirror:boolean;foreground:boolean;kind:'photo'|'video'|'reporter';lift:number;lean:number;pan:number;cameraX:number;cameraY:number;}
export interface CameraFlash {x:number;y:number;age:number;energy:number;visible:boolean;actor:number;serial:number}
const PLACES=[
  [220,1000,355,2,0],[635,900,225,1,0],[1460,875,220,2,1],[1580,990,350,3,1],[35,1140,570,1,0],
  [370,1060,390,4,0],[1840,1110,500,5,1],[1450,1040,360,6,1],[750,1020,345,7,0],
];
export class PaparazziDirector {
  projectCamera:((actor:PressActor)=>{x:number;y:number})|null=null;
  actors:PressActor[]=PLACES.map(([x,y,height,body,mirror],id)=>({id,x,y,height,body,mirror:!!mirror,foreground:y>1045,kind:id<5?'photo':id<7?'video':'reporter',lift:0,lean:0,pan:0,cameraX:x,cameraY:y-height*.7}));
  readonly flashes:CameraFlash[]=[];
  private lastFlash=-10;
  private serial=0;
  reset(){this.flashes.length=0;this.lastFlash=-10;this.serial=0;}
  update(s:IntroSnapshot,dt:number,target:{x:number;y:number}):CameraFlash|undefined{
    for(let i=this.flashes.length-1;i>=0;i--){this.flashes[i].age+=dt;if(this.flashes[i].age>.18)this.flashes.splice(i,1);}
    for(const a of this.actors){
      const period=5.7+a.id*.31,cycle=(s.runTime+a.id*1.37)%period;
      a.lift=a.kind==='photo'?smooth(cycle/.55)*(1-smooth((cycle-2.8)/.65)):a.kind==='video'?.9:.25;
      a.lean=Math.sin(s.runTime*(.55+a.id*.03)+a.id)*.022;
      a.pan=clamp((target.x-a.x)/1000,-1,1)*.09;
      a.cameraX=a.x+(a.mirror?-1:1)*a.height*.13;
      a.cameraY=a.y-a.height*(.59+a.lift*.17);
      if(this.projectCamera){const p=this.projectCamera(a);a.cameraX=p.x;a.cameraY=p.y;}
    }
    const action=s.scene===0&&s.sceneTime>3.2&&s.sceneTime<13||s.scene===1||s.scene===2&&s.sceneTime<5||s.scene===4&&(!s.leaving||s.leavingTime<6.4);
    if(!s.started||!action||s.runTime-this.lastFlash<.92)return;
    const actor=this.actors.filter(a=>a.kind==='photo'&&a.lift>.65).sort((a,b)=>Math.abs(a.id-this.serial%5)-Math.abs(b.id-this.serial%5))[0];
    if(!actor)return;
    this.lastFlash=s.runTime;
    const flash={x:actor.cameraX,y:actor.cameraY,age:0,energy:s.flashMode==='reduced'?.25:.7,visible:!s.reducedMotion&&s.flashMode!=='off',actor:actor.id,serial:++this.serial};
    this.flashes.push(flash);return flash;
  }
  get reflectedLight(){return this.flashes.reduce((v,f)=>v+(f.visible?Math.max(0,1-f.age/.16)*f.energy:0),0);}
  drawFlashes(ctx:CanvasRenderingContext2D){
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const f of this.flashes){if(!f.visible)continue;const a=(1-f.age/.18)*f.energy,r=26;
      ctx.globalAlpha=a;const g=ctx.createRadialGradient(f.x,f.y,0,f.x,f.y,r);g.addColorStop(0,'#fff7de');g.addColorStop(.15,'rgba(225,245,255,.85)');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(f.x-r,f.y-r,r*2,r*2);
      ctx.strokeStyle='#e5f7ff';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(f.x-38,f.y);ctx.lineTo(f.x+38,f.y);ctx.moveTo(f.x,f.y-15);ctx.lineTo(f.x,f.y+15);ctx.stroke();
      ctx.globalAlpha=a*.22;ctx.fillStyle='#c8e8fa';ctx.beginPath();ctx.ellipse(f.x,f.y+(this.actors[f.actor].height*.7),60,8,0,0,Math.PI*2);ctx.fill();
    }ctx.restore();
  }
}
