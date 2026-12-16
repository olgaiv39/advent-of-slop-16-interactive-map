import { sites } from './places';
import {
  citySize, landmarkPositions, route, streetNames, windows, riverside,
  smoke, walkers, carriageWay, dragonWay,
} from './city-layout';

type Camera = { x: number; y: number; z: number };
type Pointer = {x:number;y:number};
const {width:W,height:H}=citySize;
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const snow = Array.from({length:92},(_,i)=>({
  x:(i*0.61803398875)%1, y:(i*0.75487766)%1, z:(i%4+1)/4, phase:i*1.894,
}));
function glow(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,base:number) {
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,color);
  gradient.addColorStop(0.35,color);
  gradient.addColorStop(1,'#ffb75a00');
  ctx.globalAlpha=base;
  ctx.fillStyle=gradient;
  ctx.fillRect(x-r,y-r,2*r,2*r);
}
function lightRegion(ctx:CanvasRenderingContext2D,id:number,alpha:number,wind=0) {
  const [x,y]=landmarkPositions[id]!;
  ctx.save();
  ctx.globalCompositeOperation='screen';
  glow(ctx,x*W,y*H+22,id===0?135:id===5?116:86,sites[id]!.color,alpha*0.27);
  for (const [j,[nx,ny]] of windows[id]!.entries()) {
    const size=id===6?17:9+j%3*3;
    glow(ctx,nx*W,ny*H,size,'#ffbf6a',alpha*(0.63+Math.sin(wind*4+j)*0.08));
    ctx.globalAlpha=alpha*0.92;
    ctx.fillStyle=j%3===0?'#ffe9b0':'#ffd68a';
    ctx.fillRect(nx*W-1.6,ny*H-2.4,3.8,5.6);
  }
  ctx.restore();
}
function water(ctx:CanvasRenderingContext2D,level:number,time:number) {
  if(level<=0) return;
  ctx.save();
  ctx.globalCompositeOperation='screen';
  for(let i=0;i<29;i++){
    const [nx,ny]=riverside[i%riverside.length]!;
    const x=(nx+(i%5-2)*.012)*W;
    const y=(ny+(i%4)*.005)*H;
    ctx.globalAlpha=level*(0.13+0.09*Math.sin(time*1.7+i));
    ctx.fillStyle=i%4?'#d79359':'#ffd584';
    ctx.fillRect(x+Math.sin(time+i)*4,y,3+i%6*1.8,1.3);
  }
  ctx.restore();
}
function paintedCity(ctx:CanvasRenderingContext2D,img:HTMLImageElement,found:boolean[],level:number,time:number,reflections=true) {
  ctx.drawImage(img,0,0,W,H);
  ctx.fillStyle=`rgba(12,27,60,${0.27-0.19*level})`;
  ctx.fillRect(0,0,W,H);
  found.forEach((lit,i)=>{if(lit) lightRegion(ctx,i,1,time);});
  if(reflections) water(ctx,level,time);
}

export class WinterWorld {
  private ctx:CanvasRenderingContext2D;
  private image=new Image();
  private dragon=new Image();
  private still=document.createElement('canvas');
  private backdrop=document.createElement('canvas');
  private paintedKey='';
  private finalLight=6;
  private ready=false;
  private camera:Camera={x:W/2,y:H/2,z:1};
  private target:Camera={...this.camera};
  private framing:'opening'|'river'|undefined;
  private width=0;
  private height=0;
  private density=1;
  private fit=1;
  private last=0;
  private animation=0;
  private pointers=new Map<number,Pointer>();
  private ending=-1;
  private moving=false;
  private tiles:HTMLButtonElement[]=[];
  found:boolean[]=Array<boolean>(7).fill(false);
  calm=false;
  showStreetNames=false;
  active=true;
  onZoom?: (value:number)=>void;
  constructor(private canvas:HTMLCanvasElement,private area:HTMLElement) {
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx=ctx;
    this.image.src='./art/krakow.webp';
    this.image.onload=()=>{
      this.still.width=W;
      this.still.height=H;
      this.backdrop.width=255;
      this.backdrop.height=Math.round(255*H/W);
      this.backdrop.getContext('2d')?.drawImage(this.image,0,0,this.backdrop.width,this.backdrop.height);
      this.ready=true;
      this.paint(0);
      this.start();
    };
    new ResizeObserver(()=>this.resize()).observe(area);
    area.addEventListener('pointerdown',this.down);
    area.addEventListener('pointermove',this.move);
    area.addEventListener('pointerup',this.up);
    area.addEventListener('pointercancel',this.up);
    area.addEventListener('lostpointercapture',this.up);
    area.addEventListener('wheel',event=>{
      if(!area.classList.contains('interactive')) return;
      event.preventDefault();
      const bounds=area.getBoundingClientRect();
      this.zoom(Math.exp(-clamp(event.deltaY,-200,200)*.002),event.clientX-bounds.left,event.clientY-bounds.top);
    },{passive:false});
    area.addEventListener('keydown',event=>{
      if(event.target!==area || !area.classList.contains('interactive')) return;
      const direction:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if(direction[event.key]){
        const [x,y]=direction[event.key]!;
        this.target.x+=x*95/(this.fit*this.target.z);
        this.target.y+=y*95/(this.fit*this.target.z);
        this.bound();
      } else if(event.key==='+' || event.key==='=') this.zoom(1.24);
      else if(event.key==='-') this.zoom(0.80);
      else if(event.key==='0') this.overview();
      else return;
      event.preventDefault();
      this.start();
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) {cancelAnimationFrame(this.animation);this.animation=0;}
      else this.start();
    });
  }
  markers(nodes:HTMLButtonElement[]) {this.tiles=nodes;this.paint(performance.now());}
  private down=(event:PointerEvent)=>{
    if(!this.area.classList.contains('interactive') || (event.target as Element).closest('button') || event.button!==0) return;
    this.area.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    this.moving=true;
    this.area.classList.add('dragging');
  };
  private move=(event:PointerEvent)=>{
    const prior=this.pointers.get(event.pointerId);
    if(!prior) return;
    const others=[...this.pointers].filter(([id])=>id!==event.pointerId);
    if(others.length){
      const other=others[0]![1];
      const rect=this.area.getBoundingClientRect();
      const distance=Math.hypot(prior.x-other.x,prior.y-other.y);
      if(distance>5) this.zoom(Math.hypot(event.clientX-other.x,event.clientY-other.y)/distance,
        (event.clientX+other.x)/2-rect.left,(event.clientY+other.y)/2-rect.top,true);
    } else {
      this.target.x-=(event.clientX-prior.x)/(this.fit*this.target.z);
      this.target.y-=(event.clientY-prior.y)/(this.fit*this.target.z);
      this.bound();
      this.camera={...this.target};
    }
    this.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    this.start();
  };
  private up=(event:PointerEvent)=>{
    this.pointers.delete(event.pointerId);
    if(!this.pointers.size) {this.moving=false;this.area.classList.remove('dragging');}
  };
  private resize() {
    this.width=this.area.clientWidth;
    this.height=this.area.clientHeight;
    if(!this.width||!this.height) return;
    this.density=Math.min(devicePixelRatio||1,this.width<=820?1.33:1.55,
      Math.sqrt(2300000/(this.width*this.height)));
    this.canvas.width=Math.round(this.width*this.density);
    this.canvas.height=Math.round(this.height*this.density);
    this.fit=Math.min(this.width/W,this.height/H);
    if(this.framing) this.frameIllustration(true);
    else this.bound();
    this.paint(performance.now());
    this.start();
  }
  private bound() {
    const scale=this.fit*this.target.z;
    if(!scale) return;
    const halfWidth=this.width/(scale*2);
    const halfHeight=this.height/(scale*2);
    this.target.x=halfWidth>W/2 ? W/2 : clamp(this.target.x,halfWidth,W-halfWidth);
    this.target.y=halfHeight>H/2 ? H/2 : clamp(this.target.y,halfHeight,H-halfHeight);
  }
  title() {
    this.framing='opening';
    this.frameIllustration(true);
  }
  epilogue() {
    this.framing='river';
    this.frameIllustration(this.calm);
  }
  private frameIllustration(immediate:boolean) {
    if(!this.width || !this.height) return;
    const riverside=this.framing==='river';
    const wideOpening=this.width>780;
    if(riverside && this.width<1000) {
      this.target={x:W/2,y:H/2,z:1};
    } else {
      const cover=Math.max(this.width/W,this.height/H);
      const visibleHeight=this.height/cover;
      // Frame the Main Square from above the basilica roofs, or follow the bluff down to the river.
      const north=clamp(H*.294-visibleHeight/2,H*.122,H*.18);
      const y=riverside?H-visibleHeight/2:wideOpening?north+visibleHeight/2:H*.48;
      this.target={x:W/2,y,z:cover/this.fit*(wideOpening?1:1.02)};
      this.bound();
    }
    if(immediate) this.camera={...this.target};
    this.start();
  }
  overview(immediate=false) {
    this.framing=undefined;
    this.target={x:W/2,y:H/2,z:1};
    if(immediate) this.camera={...this.target};
    this.onZoom?.(this.target.z);
    this.start();
  }
  explore() {
    this.overview();
    if(!this.width || !this.height) return;
    const portrait=this.width < 610 && this.height > this.width*1.18;
    this.target={x:W*.49,y:H*.43,z:portrait?1.32:1.43};
    this.bound();
    if(this.calm) this.camera={...this.target};
    this.start();
  }
  focus(id:number) {
    this.framing=undefined;
    const [x,y]=landmarkPositions[id]!;
    this.target={x:x*W,y:y*H,z:clamp(Math.max(2.05,Math.max(this.width/W,this.height/H)/this.fit),2.05,3.3)};
    this.bound();
    this.onZoom?.(this.target.z);
    this.start();
  }
  zoom(factor:number,x=this.width/2,y=this.height/2,instant=false) {
    if(!this.fit) return;
    const now=this.target.z;
    const next=clamp(now*factor,1,3.35);
    this.target.x+=(x-this.width/2)/this.fit*(1/now-1/next);
    this.target.y+=(y-this.height/2)/this.fit*(1/now-1/next);
    this.target.z=next;
    this.bound();
    if(instant) this.camera={...this.target};
    this.onZoom?.(next);
    this.start();
  }
  finale(time:number,light=6) {
    this.ending=time;
    this.finalLight=light<0?6:light;
    if(time>=0 && !this.dragon.getAttribute('src')) this.dragon.src='./art/dragon.webp';
    this.start();
  }
  private start() {
    if(this.animation || document.hidden || !this.active) return;
    this.animation=requestAnimationFrame(this.frame);
  }
  update() {this.paint(performance.now());this.start();}
  private frame=(time:number)=>{
    this.animation=0;
    if(!this.active||document.hidden) return;
    const difference=Math.abs(this.camera.x-this.target.x)+Math.abs(this.camera.y-this.target.y)+Math.abs(this.camera.z-this.target.z)*150;
    if(time-this.last>=31 || this.moving || this.calm) {
      this.last=time;
      const ease=this.calm?1:0.16;
      this.camera.x+=(this.target.x-this.camera.x)*ease;
      this.camera.y+=(this.target.y-this.camera.y)*ease;
      this.camera.z+=(this.target.z-this.camera.z)*ease;
      if(difference<0.08) this.camera={...this.target};
      this.paint(time);
    }
    if(!this.calm || difference>0.08) this.start();
  };
  private paint(milliseconds:number) {
    if(!this.width||!this.height) return;
    const ctx=this.ctx;
    const time=this.calm?0:milliseconds/1000;
    const dramatic=this.ending>=0 && !this.calm;
    const elapsed=dramatic?(milliseconds-this.ending)/1000:0;
    const count=this.found.filter(Boolean).length;
    ctx.setTransform(this.density,0,0,this.density,0,0);
    ctx.fillStyle='#101e30';
    ctx.fillRect(0,0,this.width,this.height);
    if(!this.ready) return;
    const cover=Math.max(this.width/W,this.height/H);
    ctx.globalAlpha=.21;
    ctx.drawImage(this.backdrop,(this.width-W*cover)/2,(this.height-H*cover)/2,W*cover,H*cover);
    ctx.globalAlpha=1;
    const lightKey=this.found.join(',');
    if(this.paintedKey!==lightKey){
      const still=this.still.getContext('2d');
      if(still) paintedCity(still,this.image,this.found,count/7,0,false);
      this.paintedKey=lightKey;
    }
    const scale=this.fit*this.camera.z;
    const tx=this.width/2-this.camera.x*scale;
    const ty=this.height/2-this.camera.y*scale;
    ctx.save();
    ctx.translate(tx,ty);
    ctx.scale(scale,scale);
    ctx.drawImage(this.still,0,0);
    water(ctx,dramatic?clamp(elapsed/15,.3,1):count/7,time);
    ctx.strokeStyle='#e7c68870';
    ctx.lineWidth=1.2/scale;
    ctx.strokeRect(0,0,W,H);
    if(!this.calm){
      this.activity(ctx,time,count);
      if(dramatic) this.cinematic(ctx,elapsed);
    }
    ctx.restore();
    for(let i=0;i<this.tiles.length;i++){
      const tile=this.tiles[i]!;
      const [x,y]=landmarkPositions[i]!;
      const px=tx+x*W*scale;
      const py=ty+y*H*scale;
      tile.hidden=px<13||px>this.width-13||py<13||py>this.height-13;
      tile.style.transform=`translate3d(${px.toFixed(2)}px,${py.toFixed(2)}px,0) translate(-50%,-50%)`;
    }
    if(this.showStreetNames && this.area.classList.contains('interactive')) {
      this.drawStreetNames(ctx,tx,ty,scale);
    }
    if(!this.calm) this.flurries(ctx,time,dramatic);
  }
  private activity(ctx:CanvasRenderingContext2D,time:number,count:number) {
    ctx.save();
    smoke.forEach(([x,y],i)=>{
      for(let j=0;j<3;j++){
        const life=(time*0.24+i*.41+j/3)%1;
        ctx.globalAlpha=(1-life)*0.16;
        ctx.fillStyle='#d6e0e5';
        ctx.beginPath();
        ctx.ellipse(x!*W+life*31,y!*H-life*37,2+life*9,2+life*3,0.2,0,Math.PI*2);
        ctx.fill();
      }
    });
    ctx.globalAlpha=0.93;
    walkers.slice(0,3+Math.floor(count/3)).forEach((walker,i)=>{
      const cycle=(time*walker.speed+walker.phase)%2;
      const fraction=cycle>1?2-cycle:cycle;
      const x=(walker.from[0]!+(walker.to[0]!-walker.from[0]!)*fraction)*W;
      const y=(walker.from[1]!+(walker.to[1]!-walker.from[1]!)*fraction)*H;
      const stride=Math.sin(time*6+i)*2.1;
      ctx.strokeStyle='#253246';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+stride,y+1);ctx.moveTo(x,y-4);ctx.lineTo(x-stride,y);ctx.stroke();
      ctx.fillStyle=walker.coat;ctx.beginPath();ctx.moveTo(x-3,y-3);ctx.lineTo(x-1.7,y-10);ctx.lineTo(x+2,y-10);ctx.lineTo(x+3,y-3);ctx.fill();
      ctx.fillStyle='#e2ccad';ctx.beginPath();ctx.arc(x,y-11,1.65,0,Math.PI*2);ctx.fill();
      glow(ctx,x+5,y-6,9,'#ffd281',0.15);
      ctx.globalAlpha=0.93;
    });
    const journey=(time*.015+.35)%2;
    const distance=journey>1?2-journey:journey;
    const [departure,arrival]=carriageWay;
    const cx=(departure[0]+(arrival[0]-departure[0])*distance)*W;
    const cy=(departure[1]+(arrival[1]-departure[1])*distance)*H;
    ctx.translate(cx,cy);
    ctx.scale(journey>1?-1:1,1);
    ctx.fillStyle='#523c35';ctx.fillRect(-18,-10,17,9);
    ctx.fillStyle='#f7c37a';ctx.fillRect(-13,-8,6,5);
    ctx.strokeStyle='#252b36';ctx.lineWidth=1.5;
    for(const n of [-15,-4]) {ctx.beginPath();ctx.arc(n,0,3.5,0,Math.PI*2);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(-1,-4);ctx.lineTo(9,-5);ctx.stroke();
    ctx.fillStyle='#674a3f';ctx.beginPath();ctx.ellipse(12,-7,7,3.2,0,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.moveTo(14,-7);ctx.lineTo(18,-15);ctx.lineTo(21,-12);ctx.lineTo(20,-9);ctx.lineTo(17,-6);ctx.fill();
    ctx.strokeStyle='#563d34';
    for(let i=0;i<4;i++){const bend=Math.sin(time*7+i*Math.PI/2)*3;ctx.beginPath();ctx.moveTo(8+i*2.7,-6);ctx.lineTo(8+i*2.7+bend,-2);ctx.lineTo(8+i*2.7+bend*1.3,1);ctx.stroke();}
    ctx.restore();
    if(count){
      ctx.save();
      const region=count%7;
      const [x,y]=windows[region]![Math.floor(time/8)%windows[region]!.length]!;
      const openness=clamp((time%8-3)/2,0,1);
      ctx.fillStyle='rgba(255,215,140,.7)';
      ctx.fillRect(x*W-openness*2,y*H-3,openness*4,5);
      ctx.restore();
    }
    const progress=(time/22)%1;
    if(progress<0.60){
      ctx.save();
      ctx.strokeStyle='rgba(25,42,60,.55)';ctx.lineWidth=1.2;
      for(let i=0;i<4;i++){
        const x=(.24+progress*.54+i*.014)*W,y=(.20-progress*.14+i*.01)*H;
        const flap=1+Math.sin(time*11+i)*3;
        ctx.beginPath();ctx.moveTo(x-4,y-flap);ctx.quadraticCurveTo(x-2,y-3,x,y);ctx.quadraticCurveTo(x+2,y-3,x+4,y-flap);ctx.stroke();
      }
      ctx.restore();
    }
  }
  private cinematic(ctx:CanvasRenderingContext2D,elapsed:number) {
    ctx.save();
    const progress=clamp((elapsed-2)/11,0,1);
    const length=Math.floor(progress*(route.length-1))+1;
    ctx.beginPath();
    route.slice(0,length).forEach(([x,y],i)=>{if(i===0) ctx.moveTo(x!*W,y!*H);else ctx.lineTo(x!*W,y!*H);});
    const from=route[length-1]!;
    const to=route[length]??from;
    const mix=progress*(route.length-1)-length+1;
    const tip=[(from[0]!+(to[0]!-from[0]!)*mix)*W,(from[1]!+(to[1]!-from[1]!)*mix)*H];
    ctx.lineTo(tip[0]!,tip[1]!);
    ctx.globalCompositeOperation='screen';
    ctx.strokeStyle=`rgba(255,200,116,${(1-progress*.55)*.76})`;
    ctx.shadowColor='#ffad51';
    ctx.shadowBlur=15;
    ctx.lineWidth=4;
    ctx.stroke();
    if(progress>0 && progress<1) glow(ctx,tip[0]!,tip[1]!,35,'#ffd989',.78);
    const climb=clamp(elapsed/3,0,1);
    if(elapsed<4.2) {
      const [x,y]=landmarkPositions[this.finalLight]!;
      glow(ctx,x*W,y*H-climb*125,16+climb*10,'#ffe19b',0.95*(1-climb*.65));
    }
    ctx.restore();
    if(elapsed>9 && elapsed<19 && this.dragon.complete && this.dragon.naturalWidth) {
      const t=(elapsed-9)/10;
      const w=148;
      const h=w*this.dragon.naturalHeight/this.dragon.naturalWidth;
      ctx.globalAlpha=Math.min(1,t*8,(1-t)*7);
      const [start,control,end]=dragonWay;
      const inverse=1-t;
      const x=inverse*inverse*start[0]+2*inverse*t*control[0]+t*t*end[0];
      const y=inverse*inverse*start[1]+2*inverse*t*control[1]+t*t*end[1];
      ctx.drawImage(this.dragon,x*W-w/2,y*H-h/2,w,h);
      ctx.globalAlpha=1;
    }
  }
  private drawStreetNames(ctx:CanvasRenderingContext2D,tx:number,ty:number,scale:number) {
    ctx.save();
    ctx.font='600 11px system-ui, sans-serif';
    ctx.textBaseline='middle';
    const placed: {left:number;top:number;right:number;bottom:number}[]=[];
    for(const entry of streetNames){
      const x=tx+entry.at[0]*W*scale;
      const y=ty+entry.at[1]*H*scale;
      if(x<8||x>this.width-8||y<8||y>this.height-8) continue;
      const width=ctx.measureText(entry.name).width+14;
      const shelf=entry.side==='west' ? x-width-13 : x+13;
      const left=clamp(shelf,5,this.width-width-5);
      const top=clamp(y+entry.offset-10,4,this.height-23);
      const box={left,top,right:left+width,bottom:top+20};
      if(placed.some(p=>box.left<p.right+4&&box.right>p.left-4&&box.top<p.bottom+3&&box.bottom>p.top-3))continue;
      placed.push(box);
      ctx.strokeStyle='#e7c688ba';
      ctx.lineWidth=.85;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(entry.side==='west'?box.right:box.left,top+10);
      ctx.stroke();
      ctx.fillStyle='#122137e8';
      ctx.fillRect(left,top,width,20);
      ctx.strokeRect(left,top,width,20);
      ctx.fillStyle='#f8e9c6';
      ctx.fillText(entry.name,left+7,top+10);
    }
    ctx.restore();
  }
  private flurries(ctx:CanvasRenderingContext2D,time:number,denser:boolean) {
    const count=this.width<700?48:78;
    ctx.fillStyle='#fff4e2';
    for(const flake of snow.slice(0,denser?92:count)){
      const x=((flake.x+time*(0.011+flake.z*.012)+0.014*Math.sin(time*.60+flake.phase))%1+1)%1;
      const y=(flake.y+time*(.016+flake.z*.046))%1;
      ctx.beginPath();
      ctx.globalAlpha=flake.z*.51+.1;
      ctx.arc(x*this.width,y*this.height,flake.z*1.35+.2,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  async postcard(includeText:boolean) {
    await this.image.decode();
    const output=document.createElement('canvas');
    output.width=2400;
    output.height=1600;
    const c=output.getContext('2d');
    if(!c) return;
    const width=output.width;
    const height=output.height;
    const paper=c.createLinearGradient(0,0,width,height);
    paper.addColorStop(0,'#1d334c');
    paper.addColorStop(1,'#0c1829');
    c.fillStyle=paper;
    c.fillRect(0,0,width,height);
    const cover=Math.max(width/W,height/H);
    c.globalAlpha=.15;
    c.drawImage(this.backdrop,(width-W*cover)/2,(height-H*cover)/2,W*cover,H*cover);
    c.globalAlpha=1;
    const margin=64;
    const artScale=(height-margin*2)/H;
    const artWidth=W*artScale;
    const artLeft=includeText?margin:(width-artWidth)/2;
    c.save();
    c.translate(artLeft,margin);
    c.scale(artScale,artScale);
    paintedCity(c,this.image,Array<boolean>(7).fill(true),1,0);
    c.restore();
    c.strokeStyle='#e7c688';
    c.lineWidth=2;
    c.strokeRect(25,25,width-50,height-50);
    c.strokeRect(artLeft,margin,artWidth,height-margin*2);
    c.lineWidth=.85;
    c.strokeRect(35,35,width-70,height-70);
    c.strokeStyle='#efdbac';
    for(const [x,y] of [[47,47],[width-47,47],[47,height-47],[width-47,height-47]]){
      c.beginPath();c.moveTo(x!-9,y!);c.lineTo(x!,y!-12);c.lineTo(x!+9,y!);c.lineTo(x!,y!+12);c.closePath();c.stroke();
    }
    if(includeText) {
      const blank=width-artLeft-artWidth-margin;
      const center=artLeft+artWidth+blank/2;
      c.textAlign='center';
      c.fillStyle='#e7c688';
      c.font='23px Georgia';
      c.fillText('KRAKÓW · WINTER’S EVE',center,452);
      c.fillStyle='#f9ebce';
      c.font='105px Georgia';
      c.fillText('The Seven Lights',center,618,blank-100);
      c.font='italic 103px Georgia';
      c.fillText('of Kraków',center,725,blank-100);
      c.font='italic 42px Georgia';
      c.fillText('A Winter’s Tale',center,825);
      c.beginPath();c.moveTo(center-130,902);c.lineTo(center+130,902);c.stroke();
      c.fillStyle='#f3d9a1';
      c.font='italic 69px Georgia';
      c.fillText('Wesołych Świąt',center,1072,blank-100);
      c.font='21px Georgia';
      c.fillText('Advent of AI Slop · Day 16',center,1408);
    }
    return new Promise<Blob|undefined>(resolve=>output.toBlob(blob=>resolve(blob??undefined),'image/png'));
  }
}
