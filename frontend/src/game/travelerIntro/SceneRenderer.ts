import worldMap from '../../assets/traveler/world-map.geojson?raw';
import { drawSprite, spriteRatio, type IntroAssets } from './AssetLoader';
import { AircraftAnimator,aircraftMotion } from './AircraftAnimator';
import { CameraController } from './CameraController';
import { CharacterAnimator } from './CharacterAnimator';
import { VehicleAnimator } from './VehicleAnimator';
import type { IntroSnapshot } from './CinematicController';
import { BOARDING,ALGORITHM_NAMES, DEMO_CITIES, DEMO_TOURS, clamp, smooth } from './introConfig';
import {arrivalMotion,departureMotion,CAR_PARK_X,CAR_STOP} from './VehiclePhysics';
import {ParticleSystem} from './ParticleSystem';
import {PaparazziDirector} from './PaparazziDirector';
import {PressAnimator} from './PressAnimator';
import type {SceneSignals,AnimationSound} from './SceneSignals';

type Feature = { geometry: { type: string; coordinates: number[][][] | number[][][][] } };
export class SceneRenderer {
  private camera = new CameraController();
  private character: CharacterAnimator;
  private vehicles: VehicleAnimator;
  private aircraft: AircraftAnimator;
  private countries = new Path2D();
  readonly particles=new ParticleSystem();
  readonly press=new PaparazziDirector();
  private pressArt:PressAnimator;
  readonly signals:SceneSignals={events:[],cars:[],jetRpm:0};
  private previousTime=0;private run=-1;private cueKeys=new Set<string>();private soundId=0;private emission=0;private stairStep=-1;
  private discs=new Map<string,HTMLCanvasElement>();
  private disc(name:string,color:string){let c=this.discs.get(name);if(!c){c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!,gradient=g.createRadialGradient(128,128,0,128,128,128);gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');g.fillStyle=gradient;g.fillRect(0,0,256,256);this.discs.set(name,c);}return c;}
  private vignette(){let c=this.discs.get('vignette');if(!c){c=document.createElement('canvas');c.width=1920;c.height=1080;const g=c.getContext('2d')!,v=g.createRadialGradient(960,450,280,960,500,1120);v.addColorStop(0,'transparent');v.addColorStop(1,'rgba(1,6,15,.66)');g.fillStyle=v;g.fillRect(0,0,1920,1080);this.discs.set('vignette',c);}return c;}
  constructor(private assets: IntroAssets) {
    this.character = new CharacterAnimator(assets); this.vehicles = new VehicleAnimator(assets); this.aircraft = new AircraftAnimator(assets);
    this.pressArt=new PressAnimator(assets);
    this.press.projectCamera=a=>this.pressArt.cameraPosition(a);
    const data = JSON.parse(worldMap) as { features: Feature[] };
    for (const f of data.features) {
      const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : f.geometry.coordinates as number[][][][];
      for (const poly of polygons) for (const ring of poly) ring.forEach(([lon, lat], i) => { const x = (lon + 180) / 360 * 760, y = (90 - lat) / 180 * 310; if (i === 0) this.countries.moveTo(x, y); else this.countries.lineTo(x, y); });
    }
  }
  update(s:IntroSnapshot){
    if(this.run!==s.runId||s.runTime<this.previousTime){this.run=s.runId;this.previousTime=s.runTime;this.cueKeys.clear();this.soundId=0;this.stairStep=-1;this.emission=0;this.particles.reset();this.press.reset();this.character.reset();this.camera.reset();}
    const dt=clamp(s.runTime-this.previousTime,0,.1);this.previousTime=s.runTime;
    this.signals.events.length=0;
    if(s.flashMode==='off'||s.reducedMotion)for(const flash of this.press.flashes)flash.visible=false;
    this.character.update(s,dt);
    this.signals.cars=Array.from({length:6},(_,i)=>{
      const parked=i===5?CAR_PARK_X:240+i*345;
      if(s.scene>=4){const m=departureMotion(s.scene===5?99:s.sceneTime,i,parked);if(i===5)m.distance+=1580;return m;}
      return i===5&&s.started&&s.scene===0?arrivalMotion(s.sceneTime):{...arrivalMotion(CAR_STOP),x:parked,distance:i===5?1580:0,ignition:s.scene===2?1:0};
    });
    const main=this.signals.cars[5];this.camera.update(s,dt,this.character.motion,main);
    this.particles.update(dt);
    if(!s.started||s.paused||dt===0)return;
    const emit=(kind:AnimationSound['kind'],variant=0,volume=1)=>this.signals.events.push({id:++this.soundId,kind,variant,volume});
    const once=(key:string,test:boolean,kind:AnimationSound['kind'],variant=0)=>{if(test&&!this.cueKeys.has(key)){this.cueKeys.add(key);emit(kind,variant);}};
    const flash=this.press.update(s,dt,this.character.motion);if(flash)emit('flash',flash.actor,.45);
    for(let i=0;i<this.character.feet.length;i++)if(this.character.feet[i].contact&&this.character.motion.stage!=='stairs')emit('step',i,.7);
    if(this.character.motion.stage==='stairs'){const step=Math.floor(clamp((s.leavingTime-BOARDING.stairsStart)/BOARDING.stepDuration+.45,0,7));if(step!==this.stairStep){this.stairStep=step;emit('stair',step,.7);}}
    once('brake',s.scene===0&&s.sceneTime>1.45,'brake');once('open',s.scene===0&&s.sceneTime>3.45,'door');once('exitFoot',s.scene===0&&s.sceneTime>4.85,'step');once('exitFoot2',s.scene===0&&s.sceneTime>5.75,'step',1);
    once('closed',s.scene===0&&s.sceneTime>7.25,'door',1);once('jacket',s.scene===0&&s.sceneTime>7.6,'cloth');once('laugh',s.scene===1&&s.sceneTime>.3,'laugh');
    once('jetOpen',s.scene===4&&s.sceneTime>.3,'door',2);once('jetClosed',s.scene===4&&s.leavingTime>BOARDING.doorClose+.6,'door',3);
    this.emission+=dt;
    if(this.emission>.065){this.emission=0;for(let i=0;i<6;i++){const car=this.signals.cars[i];const braking=s.scene===0&&i===5&&car.braking>.25&&car.velocity>40;const accelerating=s.scene===4&&car.acceleration>0&&car.velocity<850;
      if(braking||accelerating){const width=i===5?700:345,ground=i===5?920:765+(i%2)*25;this.particles.emit(car.x-width*.31,ground,'smoke',Math.abs(car.acceleration),s.reducedEffects);if(!s.reducedEffects)this.particles.emit(car.x+width*.29,ground,'dust',Math.abs(car.acceleration),false);}
    }}
    this.signals.jetRpm=aircraftMotion(s).rpm;
  }
  get diagnostics(){return {stage:this.character.motion.stage,viseme:this.character.face.viseme,emotion:this.character.expression,gesture:this.character.gesture,particles:this.particles.pool.filter(p=>p.active).length,flashes:this.press.flashes.filter(f=>f.visible).length};}
  dispose(){this.character.dispose();this.particles.dispose();for(const c of this.discs.values())c.width=c.height=0;this.discs.clear();}
  draw(ctx: CanvasRenderingContext2D, s: IntroSnapshot) {
    const t = s.started ? s.sceneTime : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1920, 1080); ctx.clip();
    ctx.save(); this.camera.apply(ctx);
    const bg = this.assets.images.airport;
    const pan = s.reducedMotion ? 0 : s.scene === 0 ? smooth(t / 7) * 36 : s.scene === 2 ? (1 - smooth(t / 3)) * 36 : s.scene === 5 ? -smooth(t / 8) * 65 : 0;
    if (bg) {
      const split = bg.naturalHeight * .56;
      ctx.drawImage(bg, 0, 0, bg.naturalWidth, split, -40 + pan * .1, -25, 2000, 1130 * .56);
      ctx.drawImage(bg, 0, split, bg.naturalWidth, bg.naturalHeight - split, -40 + pan * .65, -25 + 1130 * .56, 2000, 1130 * .44);
    }
    this.atmosphere(ctx, s, false);
    const layer = (name: string, x: number, bottom: number, width: number, depth: number) => {
      const height = width / spriteRatio(this.assets, name);
      drawSprite(ctx, this.assets, name, x - width / 2 + pan * depth, bottom - height, width, height);
    };
    ctx.save(); ctx.globalAlpha = .24; layer('mountains', 850, 607, 2050, .22); ctx.restore();
    layer('terminal', 210, 625, 840, .45);
    layer('hangar', 1550, 655, 1100, .7);
    layer('carpet', 1110, 1210, 940, 1.05);
    ctx.fillStyle = s.scene === 3 ? 'rgba(3,13,29,.64)' : 'rgba(7,13,25,.13)'; ctx.fillRect(-300, -300, 2520, 1680);
    this.aircraft.draw(ctx, s);
    const names=['car-yellow','car-black','car-blue','car-white','car-gold','car-red'];
    const reflection=s.flashMode==='off'||s.reducedMotion?0:this.press.reflectedLight;
    const exit=this.character.motion.stage==='exit';
    const items:{depth:number;draw:()=>void}[]=[];
    if(s.scene<5)for(let i=0;i<6;i++){const car=this.signals.cars[i];if(!car||car.departed)continue;const ground=i===5?920:765+(i%2)*25;items.push({depth:ground,draw:()=>{
      this.vehicles.draw(ctx,names[i],car.x,ground,i===5?700:345,t+i,car.velocity>2,i===5&&s.scene===0?this.vehicles.door(t):0,s.scene===2||car.ignition>.2,car,reflection);
      if(i===5&&exit){ctx.save();const clipX=1000-170*smooth((t-5.45)/1.3);ctx.beginPath();ctx.rect(clipX,0,1920-clipX,1080);ctx.clip();this.character.draw(ctx,s,reflection);ctx.restore();}
    }});}
    for(const actor of this.press.actors)items.push({depth:actor.y,draw:()=>this.pressArt.draw(ctx,actor,s.runTime,s.reducedEffects||s.reducedMotion)});
    items.push({depth:exit?919:Math.max(664,this.character.motion.y),draw:()=>this.character.draw(ctx,s,reflection)});
    items.sort((a,b)=>a.depth-b.depth);for(const item of items)item.draw();
    if(this.character.motion.stage==='stairs'||this.character.motion.stage==='enter'){ctx.strokeStyle='#c5a771';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(801,584);ctx.lineTo(847,691);ctx.stroke();}
    this.particles.draw(ctx);if(s.flashMode!=='off'&&!s.reducedMotion)this.press.drawFlashes(ctx);
    if (s.scene === 3 && s.started) this.hologram(ctx, s);
    if (s.scene === 2 && t < 4.6) {
      const index = Math.min(2, Math.floor(t / 1.45));
      const word = ['EMPRESARIO', 'PLAYBOY', 'FILÁNTROPO'][index];
      ctx.save(); ctx.globalAlpha = Math.sin(clamp((t - index * 1.45) / 1.45) * Math.PI);
      ctx.shadowColor = '#f6c56b'; ctx.shadowBlur = 24; ctx.fillStyle = '#ffe6aa'; ctx.font = '800 78px system-ui'; ctx.textAlign = 'center'; ctx.fillText(word, 960, 235); ctx.restore();
    }
    this.atmosphere(ctx, s, true);
    ctx.restore();
    ctx.drawImage(this.vignette(),0,0);
    if (s.started && s.scene === 0 && t < .9) { ctx.fillStyle = `rgba(3,7,14,${1 - smooth(t / .9)})`; ctx.fillRect(0, 0, 1920, 1080); }
    if (s.started && s.scene === 5 && t > 7) this.cloudTransition(ctx, smooth((t - 7) / 3), t, s.reducedMotion);
    ctx.restore();
  }
  private atmosphere(ctx: CanvasRenderingContext2D, s: IntroSnapshot, front: boolean) {
    const t = s.reducedMotion ? 0 : s.sceneTime;
    if (!front) {
      // Slow cloud wisps and a warm moving reflection have separate depth from the apron.
      for (let i = 0; i < 4; i++) {
        const x = ((i * 580 + t * 6) % 2500) - 300;
        ctx.drawImage(this.disc('warm','rgba(246,199,171,.07)'),x-230,130+i*38-230,460,460);
      }
      return;
    }
    for (let i = 0; i < (s.reducedEffects?16:38); i++) {
      const x = (i * 431 + t * (5 + i % 5)) % 1920, y = 260 + ((i * 197 - t * 13) % 720 + 720) % 720;
      ctx.fillStyle = `rgba(255,218,148,${.12 + Math.sin(t + i) * .09})`; ctx.beginPath(); ctx.arc(x, y, 1 + i % 3 * .5, 0, Math.PI * 2); ctx.fill();
    }
    const light = ctx.createLinearGradient(0, 300, 1600, 1000);
    light.addColorStop(0, 'rgba(255,185,91,.09)'); light.addColorStop(.55, 'transparent'); light.addColorStop(1, 'rgba(30,96,125,.09)'); ctx.fillStyle = light; ctx.fillRect(0, 0, 1920, 1080);
  }
  private hologramBase(){
    const cached=this.discs.get('hologram');if(cached)return cached;
    const canvas=document.createElement('canvas');canvas.width=956;canvas.height=586;
    const ctx=canvas.getContext('2d')!,width=860,height=490;
    ctx.translate(48,48);
    ctx.fillStyle = 'rgba(4,23,40,.88)'; ctx.strokeStyle = 'rgba(93,223,227,.5)'; ctx.lineWidth = 2;
    ctx.shadowColor = '#57d7d9'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.roundRect(0, 0, width, height, 20); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#80e8e7'; ctx.font = '600 15px system-ui'; ctx.fillText('TRAVELING SALESPERSON PROBLEM', 32, 38);
    ctx.font = '500 12px system-ui'; ctx.fillStyle = '#a8c6cf'; ctx.fillText('EJEMPLO ILUSTRATIVO', 660, 38);
    ctx.font = '800 45px system-ui'; ctx.fillStyle = '#f9e7b5'; ctx.fillText('TSP', 32, 94);
    ctx.font = '500 17px system-ui'; ctx.fillStyle = '#9cb5c6'; ctx.fillText('UN ORIGEN. TODOS LOS DESTINOS. UNA SOLA RUTA.', 152, 78);
    ctx.save(); ctx.translate(50, 115);
    ctx.strokeStyle = 'rgba(84,184,195,.12)'; ctx.lineWidth = 1;
    for (let gx = 0; gx <= 760; gx += 76) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 310); ctx.stroke(); }
    for (let gy = 0; gy <= 310; gy += 62) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(760, gy); ctx.stroke(); }
    ctx.fillStyle = 'rgba(83,170,181,.2)'; ctx.strokeStyle = 'rgba(115,209,209,.25)'; ctx.fill(this.countries); ctx.stroke(this.countries);
    ctx.restore();this.discs.set('hologram',canvas);return canvas;
  }
  private hologram(ctx: CanvasRenderingContext2D, s: IntroSnapshot) {
    ctx.save();ctx.translate(835,265);ctx.drawImage(this.hologramBase(),-48,-48);
    ctx.save();ctx.translate(50,115);
    const points = DEMO_CITIES.map(c => [(c.lon + 180) / 360 * 760, (90 - c.lat) / 180 * 310]);
    const progress=this.character.progress;
    const count = s.dialogueIndex === 0 ? 1 : s.dialogueIndex === 1 ? Math.min(6, Math.floor(progress*6) + 1) : 6;
    if (s.dialogueIndex >= 2) {
      if (s.dialogueIndex === 3) this.route(ctx, points, DEMO_TOURS.long, '#eb8886', progress*8, s.reducedMotion);
      this.route(ctx, points, DEMO_TOURS.short, '#f0cd76', progress*8-(s.dialogueIndex===3?1:0), s.reducedMotion);
    }
    points.slice(0, count).forEach(([px, py], i) => {
      ctx.fillStyle = i === 0 ? '#f3cd79' : '#88ebef'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(px, py, i === 0 ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.font = '600 14px system-ui'; ctx.fillText(DEMO_CITIES[i].name, px - 13, py - 16 - (i % 2) * 6);
    }); ctx.restore();
    ctx.font = '500 15px system-ui'; ctx.fillStyle = '#a8c6cf';
    const label = s.dialogueIndex === 3 ? 'ROJO: MÁS LARGA    ·    DORADO: MÁS CORTA    ·    MISMOS DESTINOS' : s.dialogueIndex === 2 ? 'VISITAR UNA VEZ  →  REGRESAR AL ORIGEN' : 'EJEMPLO ILUSTRATIVO · INDEPENDIENTE DE LOS RESULTADOS REALES';
    ctx.fillText(label, 32, 461);
    if (s.dialogueIndex >= 4) {
      ctx.fillStyle = 'rgba(4,19,34,.95)'; ctx.fillRect(26, 112, 808, 310);
      if (s.dialogueIndex === 4) ALGORITHM_NAMES.slice(0,Math.min(ALGORITHM_NAMES.length,Math.floor(progress*ALGORITHM_NAMES.length)+1)).forEach((name, i) => { ctx.fillStyle = '#f1cf82'; ctx.font = '700 22px system-ui'; ctx.fillText(`0${i + 1}`, 54, 151 + i * 100); ctx.fillStyle = '#e3f2f3'; ctx.font = '500 23px system-ui'; ctx.fillText(name, 112, 151 + i * 100);ctx.fillStyle=i===0?'#f0cd76':'#78d4d5';ctx.font='600 12px system-ui';ctx.fillText(i===0?'EXACTO':'HEURÍSTICO',640,151+i*100); });
      else ['DISTANCIA', 'TIEMPO', 'CALIDAD DE LA SOLUCIÓN'].forEach((name, i) => { ctx.fillStyle = '#73dcde'; ctx.font = '600 16px system-ui'; ctx.fillText(`0${i + 1} / ${name}`, 54, 162 + i * 89); ctx.fillStyle = '#e7edee'; ctx.font = '500 22px system-ui'; ctx.fillText(['Recorrer menos kilómetros', 'Comparar el tiempo de cálculo', 'Óptimo demostrado o solución heurística'][i], 54, 195 + i * 89); });
    }
    ctx.restore();
  }
  private route(ctx: CanvasRenderingContext2D, points: number[][], tour: number[], color: string, time: number, reduced: boolean) {
    const amount = reduced ? 6 : clamp(time * .9, 0, 6);
    ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.shadowColor = color; ctx.shadowBlur = 7;
    for (let i = 0; i < 6; i++) {
      const p = clamp(amount - i); if (!p) continue;
      const a = points[tour[i]], b = points[tour[i + 1]];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p); ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }
  private cloudTransition(ctx: CanvasRenderingContext2D, amount: number, time: number, reduced: boolean) {
    ctx.save(); ctx.globalAlpha = amount;
    const sky = ctx.createLinearGradient(0, 0, 0, 1080); sky.addColorStop(0, '#091a31'); sky.addColorStop(1, '#142e46'); ctx.fillStyle = sky; ctx.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 14; i++) {
      const radius=250+i%3*70,x = (i * 411 + (reduced ? 0 : time * (40+i%3*30))) % 2500 - 300, y = 110 + (i * 239) % 1000;
      ctx.drawImage(this.disc('cloud','rgba(131,171,194,.16)'),x-radius,y-radius,radius*2,radius*2);
    }
    ctx.restore();
  }
}
