import type { IntroSnapshot } from './CinematicController';
import { BOARDING,ENGINEER_ENTRANCE_TIME,clamp, lerp, smooth } from './introConfig';
import { stairFeet, type Foot, type RootPlacement } from './FootPlacement';
export const ARRIVAL_END = 13.4;
export const BOARDING_END = BOARDING.end;
export interface CharacterMotion extends RootPlacement {visible:boolean;walking:boolean;turn:number;back:number;crouch:number;entry:number;stage:'idle'|'exit'|'walk'|'stairs'|'enter';feet?:[Foot,Foot];}
export function characterMotion(s:IntroSnapshot):CharacterMotion {
  const t=s.sceneTime;
  const m:CharacterMotion={x:1045,y:985,scale:525/435,visible:s.scene<5,walking:false,turn:0,back:0,crouch:0,entry:0,stage:'idle'};
  if(!s.started)return {...m,x:1240,y:1000,scale:625/435};
  if(s.scene===0){
    if(t<ENGINEER_ENTRANCE_TIME)return {...m,visible:false};
    if(t<6.75){
      const stand=smooth((t-5.45)/1.05);
      const first=smooth((t-4.15)/.7),second=smooth((t-5.05)/.7);
      const foot=(x:number,y:number,contact:boolean):Foot=>({x,y,lift:0,roll:0,planted:contact,contact:false,step:0});
      return {...m,x:lerp(855,915,smooth((t-5.1)/1.4)),y:lerp(930,970,smooth((t-4.05)/1.9)),scale:415/435,stage:'exit',crouch:(1-stand)*130,
        feet:[foot(lerp(825,890,second),lerp(910,970,second)-Math.sin(second*Math.PI)*18,second===1),foot(lerp(850,940,first),lerp(910,970,first)-Math.sin(first*Math.PI)*20,first===1)]};
    }
    const p=smooth((t-8.2)/4.2);
    return {...m,x:lerp(915,1045,p),y:lerp(970,985,p),scale:lerp(415,525,p)/435,walking:t>8.2&&t<12.4,stage:t>8.2&&t<12.4?'walk':'idle'};
  }
  if(s.scene===3)m.x=540;
  if(s.scene===4&&s.leaving){
    const p=s.leavingTime,walk=smooth((p-BOARDING.walkStart)/(BOARDING.walkEnd-BOARDING.walkStart));
    if(p<BOARDING.stairsStart)return {...m,x:lerp(1045,833,walk),y:lerp(985,710,walk),scale:lerp(525,132,walk)/435,walking:p>BOARDING.walkStart&&p<BOARDING.walkEnd,turn:smooth((p-.6)/.75),stage:p>BOARDING.walkStart?'walk':'idle'};
    const stairs=stairFeet(p),entry=smooth((p-BOARDING.entryStart)/(BOARDING.entryEnd-BOARDING.entryStart));
    const feet=entry>0?stairs.feet.map((f,i)=>{const q=smooth((entry-i*.18)/(1-i*.18));return {...f,x:f.x-42*q,y:f.y-5*q,lift:Math.sin(q*Math.PI)*7,planted:q===0||q===1};})as[Foot,Foot]:stairs.feet;
    return {...m,...stairs.root,x:stairs.root.x-entry*42,y:stairs.root.y-entry*5,walking:false,turn:1,back:smooth((p-(BOARDING.entryStart-.55))/.55),crouch:entry*18,feet,stage:p<BOARDING.entryStart?'stairs':'enter',entry,visible:entry<1};
  }
  return m;
}
export function doorwayClip(m:CharacterMotion){return {left:750,right:797,top:495,bottom:594,inside:clamp(m.entry)};}
