import {drawSprite,spriteRatio,type IntroAssets} from './AssetLoader';
import type {PressActor} from './PaparazziDirector';
export class PressAnimator {
  constructor(private assets:IntroAssets){}
  cameraPosition(a:PressActor){
    const h=a.height,w=h*spriteRatio(this.assets,`press-body-${a.body}`),gw=h*.43,gh=gw/spriteRatio(this.assets,`press-gear-${a.body}`);
    const uv=[[.64,.05],[.66,.20],[.51,.035],[.63,.08]][a.body%4],gear=a.pan+(1-a.lift)*.12,body=a.lean+a.pan*.25;
    const gx=(uv[0]-.42)*gw,gy=(uv[1]-.6)*gh,lx=w*.03+Math.cos(gear)*gx-Math.sin(gear)*gy,ly=-h*(.22+a.lift*.16)+Math.sin(gear)*gx+Math.cos(gear)*gy;
    return {x:a.x+(a.mirror?-1:1)*(Math.cos(body)*lx-Math.sin(body)*ly),y:a.y-h*.34+Math.sin(body)*lx+Math.cos(body)*ly};
  }
  draw(ctx:CanvasRenderingContext2D,a:PressActor,time:number,reduced:boolean){
    const name=`press-body-${a.body}`,sprite=this.assets.sprites[name];if(!sprite)return;
    const img=this.assets.images[sprite.atlas];if(!img)return;
    const [sx,sy,sw,sh]=sprite.rect,h=a.height,w=h*sw/sh;
    const step=a.kind==='video'&&!reduced?Math.sin(time*.65+a.id)*3:0;
    ctx.save();ctx.translate(a.x,a.y);
    ctx.fillStyle='rgba(2,8,15,.35)';ctx.beginPath();ctx.ellipse(0,2,w*.43,h*.026,-.12,0,Math.PI*2);ctx.fill();
    // Foreground cropping and scale supply depth without repeated GPU filter passes.
    if(a.mirror)ctx.scale(-1,1);
    // Separate legs, torso and head allow operator sidesteps, head tracking and weight shifts.
    for(let leg=0;leg<2;leg++){ctx.save();ctx.translate((leg?1:-1)*w*.25,-h*.34);ctx.rotate((leg?1:-1)*step*.004);ctx.drawImage(img,sx+leg*sw/2,sy+sh*.64,sw/2,sh*.36,-w*.25,-1,w*.5,h*.36);ctx.restore();}
    ctx.save();ctx.translate(step*.5,-h*.34);ctx.rotate(a.lean+a.pan*.25);
    ctx.drawImage(img,sx,sy+sh*.2,sw,sh*.46,-w/2,-h*.46,w,h*.46+3);
    ctx.save();ctx.translate(0,-h*.46);ctx.rotate(a.pan*.55);ctx.drawImage(img,sx,sy,sw,sh*.23,-w/2,-h*.2,w,h*.23);ctx.restore();
    const gear=`press-gear-${a.body}`,gw=h*.43,gh=gw/spriteRatio(this.assets,gear);
    ctx.save();ctx.translate(w*.03,-h*(.22+a.lift*.16));ctx.rotate(a.pan+(1-a.lift)*.12);
    // Short illustrated sleeve connectors keep camera assemblies attached while they lift.
    for(const side of [-1,1]){ctx.save();ctx.translate(side*w*.23,-h*.19+a.lift*h*.08);ctx.rotate(side*.23);drawSprite(ctx,this.assets,side<0?'upper-left':'upper-right',-h*.035,0,h*.07,h*.17);ctx.restore();}
    drawSprite(ctx,this.assets,gear,-gw*.42,-gh*.6,gw,gh);ctx.restore();
    if(a.kind==='video'){ctx.fillStyle='#ed7067';ctx.globalAlpha=.6+Math.sin(time*2+a.id)*.2;ctx.fillRect(w*.22,-h*.41,3,2);}
    ctx.restore();ctx.restore();
  }
}
