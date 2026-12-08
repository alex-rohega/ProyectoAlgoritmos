import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import ts from 'typescript';
const base=new URL('../src/game/travelerIntro/',import.meta.url),cache=new Map();
const url=text=>`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`;
// Texture I/O is a browser boundary; these tests exercise the real motion/acting code.
const textureStub=url('export const drawSprite=()=>{throw new Error("No canvas in physics test")};export const spriteRatio=()=>1;');
async function moduleUrl(name){
 if(name==='AssetLoader')return textureStub;
 if(cache.has(name))return cache.get(name);
 let code=ts.transpileModule(await readFile(new URL(name+'.ts',base),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
 for(const match of [...code.matchAll(/from\s+['"]\.\/([^'"]+)['"]/g)])code=code.replace(match[0],`from '${await moduleUrl(match[1])}'`);
 const result=url(code);cache.set(name,result);return result;
}
const load=async name=>import(await moduleUrl(name));
const {FootPlacement,stairFeet,STAIRS,legJoints}=await load('FootPlacement');
const {arrivalMotion,departureMotion,CAR_STOP,CAR_PARK_X}=await load('VehiclePhysics');
const {BOARDING,DIALOGUES}=await load('introConfig');
const {CinematicController}=await load('CinematicController');
const {CharacterPerformance,PERFORMANCES}=await load('CharacterPerformance');
const {PoseBlender,POSES}=await load('PoseBlender');
const {textViseme}=await load('FacialAnimator');
const {ParticleSystem}=await load('ParticleSystem');
const {PaparazziDirector}=await load('PaparazziDirector');
const {characterMotion}=await load('CharacterMotion');
const {aircraftMotion}=await load('AircraftAnimator');
const snapshot=()=>({...new CinematicController().getFrame(),started:true});

test('support feet stay fixed in world coordinates; cadence follows distance at 30, 60 and 144 Hz',()=>{
 const outcomes=[];
 for(const hz of [30,60,144]){
  const gait=new FootPlacement();gait.reset({x:0,y:900,scale:1});let checked=0;
  for(let frame=1;frame<=hz*6;frame++){
   const before=gait.feet.map(f=>({...f}));gait.update({x:frame/hz*70,y:900,scale:1},true,1/hz);
   gait.feet.forEach((f,i)=>{if(before[i].planted&&f.planted&&!f.contact){assert.equal(f.x,before[i].x);assert.equal(f.y,before[i].y);checked++;}});
  }
  assert.ok(checked>hz*2);outcomes.push(gait.distance);
 }
 assert.ok(Math.max(...outcomes)-Math.min(...outcomes)<1e-8);
});
test('stopping recovers an airborne foot gradually instead of dropping it instantly',()=>{
 const gait=new FootPlacement();gait.reset({x:0,y:900,scale:1});let root;
 for(let i=1;i<100;i++){root={x:i,y:900,scale:1};gait.update(root,true,1/60);if(gait.feet.some(f=>f.lift>5))break;}
 const index=gait.feet.findIndex(f=>f.lift>5),lift=gait.feet[index].lift;
 gait.update(root,false,1/60);assert.ok(gait.feet[index].lift>0&&gait.feet[index].lift<lift);
 for(let i=0;i<120;i++)gait.update(root,false,1/60);
 assert.equal(gait.feet[index].planted,true);assert.equal(gait.feet[index].lift,0);
});
test('arrival ends with a relaxed stance under the hips, recovering one foot at a time',()=>{
 const s={...snapshot(),scene:0},gait=new FootPlacement();s.sceneTime=8.2;gait.reset(characterMotion(s));
 let root;
 for(let frame=1;frame<=360;frame++){
  s.sceneTime=8.2+frame/60;root=characterMotion(s);gait.update(root,root.walking,1/60);
  assert.ok(gait.feet.some(f=>f.planted),'one support remains during stopping');
 }
 gait.feet.forEach((foot,i)=>{assert.equal(foot.planted,true);assert.equal(foot.lift,0);assert.ok(Math.abs(foot.x-(root.x+(i?20:-20)*root.scale))<1e-8);assert.equal(foot.y,root.y);});
});
test('front-facing knee flexion projects into depth instead of a bow-legged silhouette',()=>{
 for(const x of [-15,0,15])for(const y of [140,150,160])for(const pole of [-1,1]){
  const k=legJoints(0,0,x,y,pole,0),axis=x*86/Math.hypot(x,y);
  assert.ok(Math.abs(k.kneeX-axis)<8);assert.ok(k.kneeY>0&&k.kneeY<y);
  assert.ok(Math.hypot(k.kneeX,k.kneeY)<=86.01);
  assert.ok(Math.hypot(x-k.kneeX,y-k.kneeY)<=82.01);
 }
});
test('stair climbing always has support on a real tread and constant scale',()=>{
 let previous=null;
 for(let t=BOARDING.stairsStart;t<BOARDING.entryStart;t+=1/144){
  const now=stairFeet(t);assert.ok(now.feet.some(f=>f.planted));assert.equal(now.root.scale,132/435);
  now.feet.forEach((f,i)=>{if(f.planted){assert.ok(STAIRS.some(step=>Math.abs(step.y-f.y)<1e-8));if(previous?.feet[i].planted)assert.ok(Math.abs(previous.feet[i].y-f.y)<1e-8);}});
  previous=now;
 }
});
test('car braking obeys its analytical velocity/acceleration and settles at rest',()=>{
 let last=-Infinity;
 for(let t=.7;t<CAR_STOP-.001;t+=.01){const m=arrivalMotion(t);assert.ok(m.x>=last);last=m.x;assert.ok(m.velocity>=0);const h=1e-4;
  assert.ok(Math.abs((arrivalMotion(t+h).x-arrivalMotion(t-h).x)/(2*h)-m.velocity)<.001);
  assert.ok(Math.abs((arrivalMotion(t+h).velocity-arrivalMotion(t-h).velocity)/(2*h)-m.acceleration)<.001);
 }
 const rest=arrivalMotion(CAR_STOP+2);assert.equal(rest.x,CAR_PARK_X);assert.equal(rest.velocity,0);assert.equal(rest.acceleration,0);assert.ok(Math.abs(rest.pitch)<1e-6);
 const starts=Array.from({length:6},(_,i)=>departureMotion(.5,i,0).ignition);assert.ok(starts[0]>0);assert.equal(starts[1],0);
 for(let i=0;i<6;i++)assert.equal(departureMotion(15,i,240+i*345).departed,true);
});
test('smoke survives at its emission position, advances with its own velocity, and reuses a bounded pool',()=>{
 const particles=new ParticleSystem(),identities=[...particles.pool];particles.emit(50,900,'smoke',600);
 const first=particles.pool[0],x=first.x,vx=first.vx;particles.update(.1);assert.ok(Math.abs(first.x-(x+vx*.1))<1e-8);
 particles.emit(1500,900,'smoke',600);assert.ok(first.x<100);const age=first.age;particles.update(0);assert.equal(first.age,age);
 for(let i=0;i<1000;i++)particles.emit(i,0,'dust',1);assert.equal(particles.pool.length,160);assert.ok(particles.pool.every((p,i)=>p===identities[i]));
 particles.reset();assert.ok(particles.pool.every(p=>!p.active));
});
test('flash director enforces a global cooldown and honors reduction while the crew keeps moving',()=>{
 const director=new PaparazziDirector(),s={...snapshot(),scene:1},times=[];
 director.projectCamera=a=>({x:a.x+17,y:a.y-55});
 for(let i=0;i<144*30;i++){s.runTime=i/144;s.sceneTime=s.runTime;const f=director.update(s,1/144,{x:1045,y:985});if(f){times.push(s.runTime);assert.equal(f.x,director.actors[f.actor].x+17);}}
 assert.ok(times.length>10);for(let i=1;i<times.length;i++)assert.ok(times[i]-times[i-1]>=.92);
 for(const t of times)assert.ok(times.filter(x=>x>=t&&x<t+1).length<=2);
 s.flashMode='off';let hidden=0;for(let i=0;i<500;i++){s.runTime+=1/60;const f=director.update(s,1/60,{x:1045,y:985});if(f){assert.equal(f.visible,false);hidden++;}}assert.ok(hidden>0);
 s.reducedMotion=true;s.flashMode='normal';for(let i=0;i<200;i++){s.runTime+=1/60;const f=director.update(s,1/60,{x:1045,y:985});if(f)assert.equal(f.visible,false);}
 assert.ok(director.actors.some(a=>a.lift>0));
});
test('every unchanged dialog has a performance; instant completion settles through interpolated gestures',()=>{
 for(let scene=0;scene<DIALOGUES.length;scene++)for(let i=0;i<DIALOGUES[scene].length;i++)assert.ok(PERFORMANCES[`${scene}:${i}`]);
 const acting=new CharacterPerformance(),s={...snapshot(),scene:3,dialogueIndex:3,text:DIALOGUES[3][3],typing:true,visibleCharacters:12};
 acting.update(s,.1);const before=acting.progress;s.visibleCharacters=s.text.length;s.typing=false;acting.update(s,1/60);
 assert.ok(acting.progress>before&&acting.progress<.5);
 const poses=new PoseBlender(),angle=poses.value.rightShoulder;poses.update(POSES.wave,1/60);assert.ok(poses.value.rightShoulder!==angle&&poses.value.rightShoulder!==POSES.wave.rightShoulder);
});
test('mouth articulation is independent of thinking, pride and laughter, with punctuation rests',()=>{
 for(const emotion of ['think','confident','laugh']){assert.equal(textViseme('O',1,true,emotion),'o');assert.equal(textViseme('A',1,true,emotion),'a');assert.equal(textViseme('i',1,true,emotion),'e');assert.equal(textViseme('.',1,true,emotion),'closed');}
});
test('finished dialog relaxes the arm instead of holding an extended gesture indefinitely',()=>{
 const acting=new CharacterPerformance(),s={...snapshot(),scene:3,dialogueIndex:1,dialogueVisible:true,text:DIALOGUES[3][1],visibleCharacters:DIALOGUES[3][1].length,typing:false};
 let result;for(let frame=0;frame<240;frame++){s.sceneTime=frame/60;result=acting.update(s,1/60);}
 assert.ok(Math.abs(result.pose.rightShoulder-POSES.proud.rightShoulder)<.01);assert.equal(result.pose.open,0);assert.equal(result.pose.point,0);
});
test('engineer enters the doorway without an opacity fade and the door waits for both feet',()=>{
 const s={...snapshot(),scene:4,sceneTime:30,leaving:true};
 for(let t=BOARDING.entryStart;t<BOARDING.entryEnd-.001;t+=.02){s.leavingTime=t;const actor=characterMotion(s);assert.equal(actor.visible,true);assert.ok(!('alpha'in actor));assert.equal(aircraftMotion(s).door,1);}
 s.leavingTime=BOARDING.entryEnd;const inside=characterMotion(s);assert.equal(inside.visible,false);assert.ok(inside.feet.every(f=>f.x<751));assert.equal(aircraftMotion(s).door,1);
 s.leavingTime=BOARDING.doorClose+1;assert.equal(aircraftMotion(s).door,0);
});
test('restart resets the shared clock and identity but retains user flash preferences',()=>{
 const c=new CinematicController();c.setFlashMode('off');c.setReducedEffects(true);c.start();c.step(.1);const old=c.getFrame().runId;
 c.restart();assert.equal(c.getFrame().runTime,0);assert.equal(c.getFrame().runId,old+1);assert.equal(c.getFrame().flashMode,'off');assert.equal(c.getFrame().reducedEffects,true);
 c.setPaused(true);c.step(.1);assert.equal(c.getFrame().runTime,0);
});
