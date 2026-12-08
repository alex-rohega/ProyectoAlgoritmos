import { BOARDING,clamp, lerp, smooth } from './introConfig';
export interface RootPlacement { x: number; y: number; scale: number; turn?:number }
export interface Foot { x: number; y: number; lift: number; roll: number; planted: boolean; contact: boolean; step: number }
interface TrackedFoot extends Foot { fromX: number; fromY: number; toX: number; toY: number; phase: number }
const makeFoot = (x: number, y: number): TrackedFoot => ({x,y,lift:0,roll:0,planted:true,contact:false,step:0,fromX:x,fromY:y,toX:x,toY:y,phase:0});
/** World-space support anchors. Contact/down/passing/up repeat every distance-driven stride. */
export class FootPlacement {
  feet: [TrackedFoot, TrackedFoot] = [makeFoot(0,0), makeFoot(0,0)];
  private root: RootPlacement | null = null;
  distance = 0;
  private wasWalking=false;
  private recovery:{order:number[];elapsed:number;from:Foot;targetX:number;targetY:number}|null=null;
  reset(root: RootPlacement) {
    this.root = {...root}; this.distance = 0;this.wasWalking=false;this.recovery=null;
    const stance=lerp(20,9,root.turn??0)*root.scale;
    this.feet = [makeFoot(root.x - stance,root.y),makeFoot(root.x + stance,root.y)];
    this.feet[1].phase = .5;
  }
  update(root: RootPlacement, walking: boolean, delta=1/60,depthWeight=1) {
    if (!this.root) this.reset(root);
    const previous = this.root!;
    const dx = root.x - previous.x, dy = root.y - previous.y, distance = Math.hypot(dx,dy*depthWeight);
    const stride = 92;
    if(this.wasWalking&&!walking){
      const first=this.feet[0].planted?1:0;
      this.recovery={order:[first,1-first],elapsed:0,from:{...this.feet[first]},targetX:0,targetY:0};
      this.prepareRecovery(root);
    }
    if(walking)this.recovery=null;
    this.wasWalking=walking;
    if(!walking&&this.recovery){
      for(const foot of this.feet){foot.contact=false;foot.roll*=Math.exp(-delta*10);}
      const recovery=this.recovery,foot=this.feet[recovery.order[0]];
      recovery.elapsed+=delta;const u=clamp(recovery.elapsed/.32),p=smooth(u);
      foot.x=lerp(recovery.from.x,recovery.targetX,p);foot.y=lerp(recovery.from.y,recovery.targetY,p);
      foot.lift=recovery.from.lift>.4?recovery.from.lift*(1-p):Math.sin(u*Math.PI)*7*root.scale;foot.planted=u===1;
      if(u===1){foot.lift=0;foot.contact=true;foot.step++;recovery.order.shift();
        if(recovery.order.length){recovery.elapsed=0;recovery.from={...this.feet[recovery.order[0]]};this.prepareRecovery(root);}else this.recovery=null;
      }
      this.root={...root};return this.feet;
    }
    if (walking) this.distance += distance / Math.max(.2,root.scale);
    const directionX = distance > .001 ? dx / distance : 1, directionY = distance > .001 ? dy / distance : 0;
    for (let i=0;i<2;i++) {
      const foot = this.feet[i], phase = (this.distance / stride + i * .5) % 1;
      foot.contact = false;
      if (!walking) {
        if(!foot.planted){const blend=1-Math.exp(-delta*12);foot.x=lerp(foot.x,foot.toX,blend);foot.y=lerp(foot.y,foot.toY,blend);foot.lift*=1-blend;if(foot.lift<.4){foot.planted=true;foot.contact=true;foot.lift=0;foot.step++;}}
        foot.roll*=Math.exp(-delta*10);continue;
      }
      const side = (i ? 1 : -1) * lerp(20,9,root.turn??0) * root.scale;
      if (phase < .62) {
        if (!foot.planted) { foot.x = foot.toX; foot.y = foot.toY; foot.contact = true; foot.step++; }
        foot.planted = true; foot.lift = 0;
        foot.roll = phase < .1 ? .16 * (1 - phase / .1) : phase > .49 ? -.22 * smooth((phase - .49) / .13) : 0;
      } else {
        if (foot.planted) {
          foot.fromX = foot.x; foot.fromY = foot.y;
          foot.toX = root.x + side + directionX * stride * .6 * root.scale;
          foot.toY = root.y + directionY * stride * .6 * root.scale;
        }
        foot.planted = false;
        const swing = (phase - .62) / .38;
        foot.x = lerp(foot.fromX,foot.toX,smooth(swing)); foot.y = lerp(foot.fromY,foot.toY,smooth(swing));
        foot.lift = Math.sin(swing * Math.PI) ** 1.2 * 13 * root.scale;
        foot.roll = lerp(-.22,.16,smooth(swing));
      }
      foot.phase = phase;
    }
    this.root = {...root};
    return this.feet;
  }
  private prepareRecovery(root:RootPlacement){
    const r=this.recovery!;r.targetX=root.x+(r.order[0]?1:-1)*lerp(20,9,root.turn??0)*root.scale;r.targetY=root.y;
  }
}
/** Project knee flexion into depth in a frontal view, instead of spreading both knees sideways. */
export function legJoints(hipX:number,hipY:number,ankleX:number,ankleY:number,pole:number,turn:number){
  const dx=ankleX-hipX,dy=ankleY-hipY,d=clamp(Math.hypot(dx,dy),8,167.8),a=Math.atan2(dx,dy);
  const b=Math.acos(clamp((86*86+d*d-82*82)/(172*d),-1,1))*pole;
  const alongX=hipX+dx*86/d,kneeX=lerp(alongX,hipX+Math.sin(a+b)*86,lerp(.12,.6,turn));
  return {kneeX,kneeY:hipY+Math.cos(a+b)*86};
}
export const STAIRS = Array.from({length:8},(_,i)=>({x:833-i*8.4,y:710-i*18.7}));
export function stairFeet(time: number): {root: RootPlacement; feet: [Foot,Foot]; inside: number; step: number} {
  const progress = clamp((time - BOARDING.stairsStart) / BOARDING.stepDuration,0,7), step = Math.floor(progress), p = progress-step;
  const ground = STAIRS[Math.min(7,step)], next = STAIRS[Math.min(7,step+1)];
  const moving = step % 2, feet = [0,1].map(i=>{
    const u = i===moving ? smooth(p/.55) : smooth((p-.55)/.45);
    const swing=i===moving?clamp(p/.55):clamp((p-.55)/.45);
    return {x:lerp(ground.x,next.x,u)+(i?4:-4),y:lerp(ground.y,next.y,u),lift:Math.sin(swing*Math.PI)*(i===moving?13:8),roll:0,planted:i===moving?p>=.55:p<=.55,contact:false,step};
  }) as [Foot,Foot];
  if(step===7)for(const f of feet){f.planted=true;f.lift=0;}
  return {root:{x:lerp(ground.x,next.x,smooth((p-.48)/.52)),y:lerp(ground.y,next.y,smooth((p-.48)/.52)),scale:132/435},feet,inside:smooth((time-BOARDING.entryStart)/(BOARDING.entryEnd-BOARDING.entryStart)),step};
}
