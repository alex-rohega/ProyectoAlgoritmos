import {drawSprite,spriteRatio,type IntroAssets} from './AssetLoader';
import type {IntroSnapshot} from './CinematicController';
import {clamp} from './introConfig';

/** Text-driven mouth shapes, not audio analysis or phonetic lip sync. */
export function textViseme(text:string,characters:number,typing:boolean,emotion:string){
  if(!typing)return emotion==='laugh'?'laugh':emotion==='think'||emotion==='neutral'?'closed':'smile';
  const char=text[Math.max(0,Math.floor(characters)-1)]?.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()??'';
  if(/[\s.,;:!?¡¿]/.test(char)||/[mbp]/.test(char))return 'closed';
  if(char==='a')return 'a';if(/[ei]/.test(char))return 'e';if(/[ou]/.test(char))return 'o';return 'parted';
}
export class FacialAnimator {
  private masks=new Map<string,HTMLCanvasElement>();
  private emotion='smile';private previousEmotion='smile';private blend=1;
  private mouth='smile';private previousMouth='smile';private mouthBlend=1;
  private mouthHold=0;private speechWeight=0;
  private nextBlink=3.2;private blink=0;private blinkCount=0;
  constructor(private assets:IntroAssets){}
  reset(){this.emotion=this.previousEmotion='smile';this.blend=1;this.nextBlink=3.2;this.blink=this.blinkCount=0;this.mouth=this.previousMouth='smile';this.mouthBlend=1;this.mouthHold=this.speechWeight=0;}
  update(s:IntroSnapshot,emotion:string,dt:number){
    if(emotion!==this.emotion){this.previousEmotion=this.emotion;this.emotion=emotion;this.blend=0;}
    this.blend=clamp(this.blend+dt*4.5);
    const mouth=textViseme(s.text,s.visibleCharacters,s.typing,emotion);this.mouthHold-=dt;
    if(mouth!==this.mouth&&(this.mouthHold<=0||!s.typing)){this.previousMouth=this.mouth;this.mouth=mouth;this.mouthBlend=0;this.mouthHold=.09;}
    this.mouthBlend=clamp(this.mouthBlend+dt*12);
    this.speechWeight+=((s.typing?1:0)-this.speechWeight)*(1-Math.exp(-dt*10));
    if(s.runTime>=this.nextBlink){this.blink=.14;this.nextBlink=s.runTime+3.2+(this.blinkCount++*7%17)/10;}
    this.blink=Math.max(0,this.blink-dt);
  }
  private mask(name:string){
    let canvas=this.masks.get(name);if(canvas)return canvas;
    canvas=document.createElement('canvas');canvas.width=180;canvas.height=116;
    const c=canvas.getContext('2d')!;
    // Reuse lips from the original portrait: identical skin, scale and identity.
    // The generated mouth atlas has much wider smiles and exaggerated pursed lips.
    const mouthSource=name==='closed'?'face-closed':['e','smile','laugh'].includes(name)?'face-smile':'face-speak';
    const drawMouth=(spriteName:string,scaleY=1)=>{
      const sprite=this.assets.sprites[spriteName],image=this.assets.images[sprite.atlas];if(!image)return;
      const [x,y,w,h]=sprite.rect;c.save();c.translate(90,58);c.scale(1,scaleY);
      c.drawImage(image,x+w*.25,y+h*.55,w*.5,h*.18,-90,-58,180,116);c.restore();
    };
    drawMouth('face-closed');drawMouth(mouthSource,name==='parted'?.6:name==='a'?.85:name==='o'?.72:1);
    c.globalCompositeOperation='destination-in';c.save();c.translate(90,58);c.scale(1,.64);
    const g=c.createRadialGradient(0,0,58,0,0,89);g.addColorStop(0,'#fff');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(-90,-92,180,184);c.restore();
    this.masks.set(name,canvas);return canvas;
  }
  private baseFace(emotion:string){return ['think','neutral','direct','surprised'].includes(emotion)?'face-closed':'face-smile';}
  draw(ctx:CanvasRenderingContext2D,height:number,gaze:number){
    const base=this.baseFace(this.emotion),width=height*spriteRatio(this.assets,base);
    ctx.save();
    if(this.blend<1){ctx.globalAlpha*=1-this.blend;drawSprite(ctx,this.assets,this.baseFace(this.previousEmotion),-width/2,-height,width,height);ctx.restore();ctx.save();ctx.globalAlpha*=this.blend;}
    drawSprite(ctx,this.assets,base,-width/2,-height,width,height);ctx.restore();
    // Emotion stays in cheeks/eyes/brows; independently composited mouth shapes keep it speaking.
    ctx.save();ctx.globalAlpha*=this.speechWeight;
    const mw=width*.5,mh=height*.18,mx=-mw/2,my=-height*(base==='face-smile'?.477:.45);
    if(this.mouthBlend<1){ctx.globalAlpha*=1-this.mouthBlend;ctx.drawImage(this.mask(this.previousMouth),mx,my,mw,mh);ctx.restore();ctx.save();ctx.globalAlpha*=this.mouthBlend;}
    ctx.drawImage(this.mask(this.mouth),mx,my,mw,mh);ctx.restore();
    for(const side of [-1,1]){
      ctx.save();ctx.beginPath();ctx.ellipse(side*width*.205,-height*.595,width*.175,height*.044,0,0,Math.PI*2);ctx.clip();
      drawSprite(ctx,this.assets,this.blink?'face-blink':base,-width/2+gaze*.75,-height,width,height);ctx.restore();
    }
  }
  get viseme(){return this.mouth;}
  dispose(){for(const c of this.masks.values())c.width=c.height=0;this.masks.clear();}
}
