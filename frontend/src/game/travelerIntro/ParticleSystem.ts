export interface Particle {active:boolean;x:number;y:number;vx:number;vy:number;age:number;life:number;size:number;rotation:number;kind:'smoke'|'dust'|'spark';seed:number}
export class ParticleSystem {
  readonly pool: Particle[] = Array.from({length:160},(_,seed)=>({active:false,x:0,y:0,vx:0,vy:0,age:0,life:1,size:1,rotation:0,kind:'smoke',seed}));
  private cursor=0;
  private texture: HTMLCanvasElement | null = null;
  reset(){for(const p of this.pool)p.active=false;this.cursor=0;}
  emit(x:number,y:number,kind:Particle['kind'],strength:number,reduced=false){
    const p=this.pool[this.cursor++ % (reduced?64:this.pool.length)], n=p.seed*2.39996;
    Object.assign(p,{active:true,x,y,vx:Math.cos(n)*12-strength*.025,vy:-12-Math.abs(Math.sin(n))*18,age:0,life:kind==='spark'?.32:1.8+(p.seed%5)*.15,size:kind==='dust'?5:9,rotation:n,kind});
  }
  update(dt:number){for(const p of this.pool){if(!p.active)continue;p.age+=dt;if(p.age>=p.life){p.active=false;continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.exp(-dt*.8);p.size+=dt*12;p.rotation+=dt*.1;}}
  draw(ctx:CanvasRenderingContext2D){
    if(!this.texture){this.texture=document.createElement('canvas');this.texture.width=this.texture.height=64;const c=this.texture.getContext('2d')!;const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(206,208,215,.5)');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(0,0,64,64);}
    ctx.save();for(const p of this.pool){if(!p.active)continue;ctx.globalAlpha=(1-p.age/p.life)*.55;ctx.drawImage(this.texture,p.x-p.size,p.y-p.size,p.size*2,p.size*2);}ctx.restore();
  }
  dispose(){this.reset();if(this.texture)this.texture.width=this.texture.height=0;this.texture=null;}
}
