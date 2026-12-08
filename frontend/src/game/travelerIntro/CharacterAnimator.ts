import {drawSprite,spriteRatio,type IntroAssets} from './AssetLoader';
import type {IntroSnapshot} from './CinematicController';
import {BOARDING,clamp,lerp,smooth} from './introConfig';
import {characterMotion,type CharacterMotion} from './CharacterMotion';
import {FootPlacement,legJoints,type Foot} from './FootPlacement';
import {CharacterPerformance} from './CharacterPerformance';
import {PoseBlender,POSES,type BodyPose} from './PoseBlender';
import {FacialAnimator} from './FacialAnimator';

export class CharacterAnimator {
  private walking=new FootPlacement();
  private acting=new CharacterPerformance();
  private blender=new PoseBlender();
  readonly face:FacialAnimator;
  motion:CharacterMotion={x:1045,y:985,scale:1,visible:false,walking:false,turn:0,back:0,crouch:0,entry:0,stage:'idle'};
  feet:Foot[]=[];
  pose:BodyPose={...POSES.idle};
  expression='smile';gesture='idle';progress=0;speed=0;
  private previous:CharacterMotion|null=null;
  private bob=0;private coat=0;
  constructor(private assets:IntroAssets){this.face=new FacialAnimator(assets);}
  reset(){this.walking=new FootPlacement();this.acting.reset();this.blender.reset();this.face.reset();this.previous=null;this.bob=this.coat=0;}
  update(s:IntroSnapshot,dt:number){
    const m=characterMotion(s),old=this.previous;
    if(!old||Math.hypot(m.x-old.x,m.y-old.y)>180||old.stage==='exit'&&m.stage!=='exit')this.walking.reset(m);
    this.speed=old&&dt>0?Math.hypot(m.x-old.x,m.y-old.y)/dt:0;
    this.walking.update(m,m.walking,dt,m.turn>0?2.25:1);
    this.feet=m.feet??this.walking.feet;
    const act=this.acting.update(s,dt);
    let target={...act.pose},expression=act.expression;
    this.gesture=act.name;this.progress=act.progress;
    const phase=this.walking.distance/92*Math.PI*2;
    if(!s.started){this.blender.reset('proud');target={...POSES.proud};expression='confident';}
    else if(s.scene===0){
      expression='smile';
      if(s.sceneTime<6.75)target={...POSES.idle,leftShoulder:.55,leftElbow:-1.65,rightShoulder:.1,rightElbow:1.2,torso:-.95*(1-smooth((s.sceneTime-5.4)/1.1)),head:-.04};
      else if(s.sceneTime<8.15)target={...POSES.jacket};
      else if(!m.walking)target={...POSES.idle,head:-.018};
    }
    if(s.scene===1&&!s.dialogueVisible){target={...POSES.laugh,head:-.07-smooth(s.sceneTime/.4)*.06};expression=s.sceneTime<.3?'smile':'laugh';}
    if(s.scene===1&&s.dialogueVisible&&this.progress<.15)expression='laugh';
    if(m.walking){
      const amplitude=clamp(this.speed/200,.1,.29);
      target={...POSES.idle,leftShoulder:Math.sin(phase)*amplitude,rightShoulder:-Math.sin(phase)*amplitude,leftElbow:-.15,rightElbow:.15,torso:Math.sin(phase)*.012,head:-Math.sin(phase)*.009};
      if(s.scene===0){
        const greet=smooth((s.sceneTime-9.25)/.25)*(1-smooth((s.sceneTime-10.1)/.3));
        target.rightShoulder=lerp(target.rightShoulder,-.7,greet);target.rightElbow=lerp(target.rightElbow,-2.2,greet);target.wave=greet;
        target.gaze=-.5*Math.sin(clamp((s.sceneTime-10.3)/1.3)*Math.PI);
      }
    }
    if(s.scene===3&&s.dialogueIndex===1)target.gaze=.3+act.progress*.6;
    if(s.scene===3&&s.dialogueIndex===0&&act.progress>.6)expression='confident';
    if(s.scene===3&&s.dialogueIndex===3&&act.name==='money')expression='surprised';
    if(s.scene===3&&s.dialogueIndex===4){target.rightShoulder+=(Math.min(1,Math.floor(act.progress*2))-.5)*.065;target.gaze=.35+act.progress*.3;}
    if(s.scene===4&&s.leaving){
      if(s.leavingTime<1.3)target={...POSES.wave};
      if(s.leavingTime>=BOARDING.walkEnd)target={...POSES.rail,torso:.06};
      if(s.leavingTime>=BOARDING.entryStart)target={...POSES.jacket};
      if(s.leavingTime>BOARDING.entryStart-.55){const duck=smooth((s.leavingTime-(BOARDING.entryStart-.55))/.55);target.torso=-.85*duck;m.crouch=96*duck;}
      expression='smile';
    }
    if(!s.typing&&this.gesture==='laugh'&&s.beatTime>1.7)expression='confident';
    this.pose=this.blender.update(target,dt);
    this.expression=expression;this.face.update(s,expression,dt);
    const cycle=(phase/(Math.PI*2)%1+1)%1,keys=[0,2,0,-2,0,2,0,-2,0],i=Math.floor(cycle*8),u=cycle*8-i;
    const bounce=m.walking?lerp(keys[i],keys[i+1],smooth(u)):Math.sin(s.runTime*1.8)*.8;
    this.bob+=(bounce-this.bob)*(1-Math.exp(-dt*14));
    this.coat+=(this.pose.torso-this.coat)*(1-Math.exp(-dt*4));
    this.motion=m;this.previous={...m};
  }
  private bone(ctx:CanvasRenderingContext2D,name:string,x:number,y:number,angle:number,length:number,width:number){ctx.save();ctx.translate(x,y);ctx.rotate(angle);drawSprite(ctx,this.assets,name,-width/2,-5,width,length+9);ctx.restore();}
  private leg(ctx:CanvasRenderingContext2D,side:string,hipX:number,hipY:number,foot:Foot,bend:number){
    const m=this.motion,fx=(foot.x-m.x)/m.scale,fy=(foot.y-foot.lift-m.y)/m.scale,ankleY=fy-15;
    const {kneeX:kx,kneeY:ky}=legJoints(hipX,hipY,fx,ankleY,bend,m.turn);
    this.bone(ctx,`thigh-${side}`,hipX,hipY,Math.atan2(-(kx-hipX),ky-hipY),Math.hypot(kx-hipX,ky-hipY),43);
    this.bone(ctx,`calf-${side}`,kx,ky,Math.atan2(-(fx-kx),ankleY-ky),Math.hypot(fx-kx,ankleY-ky),34);
    ctx.save();ctx.translate(fx,fy);ctx.rotate(foot.roll);drawSprite(ctx,this.assets,`shoe-${side}`,-19,-25,38,26);ctx.restore();
  }
  private arm(ctx:CanvasRenderingContext2D,side:string,x:number,y:number,shoulder:number,elbow:number,point=0,wave=0,open=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(shoulder);
    this.bone(ctx,`upper-${side}`,0,0,0,76,45);
    ctx.save();ctx.translate(0,69);ctx.rotate(elbow);
    // Each sprite already contains its forearm. Draw one complete limb, with a common elbow pivot.
    if(point>.55){ctx.save();ctx.rotate(2.27);drawSprite(ctx,this.assets,'hand-point',-4,-60,78,63);ctx.restore();}
    else if(Math.max(wave,open)>.55){ctx.save();ctx.rotate(2.8);drawSprite(ctx,this.assets,'hand-wave',-14.5,-83.4,58,86);ctx.restore();}
    else this.bone(ctx,`fore-${side}`,0,0,0,98,38);
    ctx.restore();ctx.restore();
  }
  draw(ctx:CanvasRenderingContext2D,s:IntroSnapshot,light=0){
    const m=this.motion;if(!m.visible||!this.feet.length)return;
    const p=this.pose,offset=m.crouch+this.bob,hipX=Math.sin(this.walking.distance/92*Math.PI*2)*1.6+p.hip;
    ctx.save();
    if(m.stage!=='stairs'&&m.stage!=='enter'){ctx.fillStyle='rgba(4,9,15,.25)';ctx.beginPath();ctx.ellipse(m.x+35*m.scale,m.y+4,83*m.scale,13*m.scale,-.1,0,Math.PI*2);ctx.fill();}
    for(const foot of this.feet){if(foot.lift>2)continue;ctx.fillStyle='rgba(2,7,12,.35)';ctx.beginPath();ctx.ellipse(foot.x,foot.y+1,12*m.scale,3*m.scale,0,0,Math.PI*2);ctx.fill();}
    if(m.stage==='enter'||m.stage==='stairs'&&s.leavingTime>BOARDING.entryStart-.55){
      ctx.beginPath();ctx.rect(0,0,1920,493);ctx.rect(0,598,1920,482);ctx.rect(795,0,1125,1080);ctx.rect(751,493,44,105);ctx.clip();
    }
    ctx.translate(m.x,m.y);ctx.scale(m.scale,m.scale);
    const hipWidth=lerp(22,10,m.turn);
    let reach=-Infinity;
    for(let i=0;i<2;i++){const foot=this.feet[i],dx=(foot.x-m.x)/m.scale-((i?hipWidth:-hipWidth)+hipX),fy=(foot.y-foot.lift-m.y)/m.scale-15;reach=Math.max(reach,fy-Math.sqrt(Math.max(1,167.7**2-dx**2)));}
    const hipY=reach+Math.max(0,1.5+offset);
    this.leg(ctx,'left',-hipWidth+hipX,hipY,this.feet[0],m.walking?lerp(1,-1,m.turn):-1);
    this.leg(ctx,'right',hipWidth+hipX,hipY,this.feet[1],lerp(1,-1,m.turn));
    ctx.save();ctx.translate(hipX,hipY);ctx.rotate(p.torso);
    const shoulderShift=m.turn*12,armPhase=Math.sin(s.runTime*.9)*.006;
    this.arm(ctx,'left',-57+shoulderShift,-130,p.leftShoulder+armPhase,p.leftElbow);
    const torso=(name:string,alpha:number)=>{if(alpha<=0)return;ctx.save();ctx.globalAlpha*=alpha;ctx.rotate((this.coat-p.torso)*.22);drawSprite(ctx,this.assets,name,-65,-147,130,166);ctx.restore();};
    torso('torso',1-m.turn);torso('torso-left',m.turn*(1-m.back));torso('torso-back',m.turn*m.back);
    if(p.leftElbow<-1||!s.started)this.arm(ctx,'left',-57+shoulderShift,-130,p.leftShoulder,p.leftElbow);
    this.arm(ctx,'right',57-shoulderShift,-130,p.rightShoulder,p.rightElbow,p.point,p.wave,p.open);
    ctx.save();ctx.translate(p.gaze*2,-126);ctx.rotate(p.head-p.torso*.35);
    const lookBack=m.stage==='stairs'?Math.sin(clamp((s.leavingTime-(BOARDING.entryStart-1.05))/.8)*Math.PI)*.65:0,turn=m.turn*(1-lookBack);
    ctx.save();ctx.globalAlpha*=1-turn;this.face.draw(ctx,112,p.gaze);ctx.restore();
    for(const [name,alpha]of [['head-left',turn*(1-m.back)],['head-back',turn*m.back]]as const){if(!alpha)continue;ctx.save();ctx.globalAlpha*=alpha;const w=112*spriteRatio(this.assets,name);drawSprite(ctx,this.assets,name,-w/2,-112,w,112);ctx.restore();}
    if(light>0){ctx.save();ctx.globalCompositeOperation='screen';ctx.fillStyle=`rgba(232,246,255,${light*.6})`;ctx.fillRect(-23,-69,17,2);ctx.fillRect(9,-69,16,2);ctx.restore();}
    ctx.restore();ctx.restore();ctx.restore();
  }
  dispose(){this.face.dispose();}
}
