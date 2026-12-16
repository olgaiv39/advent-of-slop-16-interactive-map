import { landmarkPositions, sites } from './places';

type Camera = { x: number; y: number; z: number };
type Pointer = {x:number;y:number};
const W=1536;
const H=1024;
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
// Registered against the painted master, in fractions of the original canvas.
const windows: [number,number][][] = [
  [[.209,.538],[.22,.54],[.236,.559],[.25,.573],[.275,.567],[.297,.583],[.31,.597],[.22,.602],[.267,.606]],
  [[.33,.53],[.356,.537],[.381,.543],[.414,.549],[.446,.551],[.49,.556],[.527,.565],[.554,.57],[.58,.565]],
  [[.701,.356],[.697,.384],[.699,.418],[.727,.407],[.727,.442],[.731,.481],[.741,.535],[.761,.497],[.789,.473]],
  [[.844,.218],[.851,.233],[.842,.237],[.803,.282],[.787,.302],[.769,.319],[.752,.342],[.824,.248]],
  [[.873,.091],[.889,.1],[.906,.108],[.918,.114],[.929,.114],[.942,.106],[.951,.079],[.88,.063]],
  [[.269,.767],[.293,.778],[.343,.749],[.361,.791],[.404,.761],[.444,.765],[.476,.781],[.51,.788],[.534,.756],[.581,.778]],
  [[.126,.925],[.11,.945],[.097,.952],[.074,.943],[.165,.947],[.189,.957],[.242,.968],[.338,.978]],
];
const streets=[[.895,.11],[.849,.21],[.778,.32],[.718,.495],[.602,.592],[.474,.631],[.366,.64],[.271,.719],[.251,.839],[.14,.91]];
const snow = Array.from({length:92},(_,i)=>({
  x:(i*0.61803398875)%1, y:(i*0.75487766)%1, z:(i%4+1)/4, phase:i*1.894,
}));
const smoke=[[.161,.457],[.231,.395],[.388,.317],[.565,.285],[.83,.396],[.548,.696],[.383,.687],[.195,.758],[.865,.318]];
const walkers=[
  { from:[.18,.564], to:[.382,.639], speed:0.023, phase:.23, coat:'#722f36' },
  { from:[.606,.592], to:[.709,.559], speed:0.019, phase:.71, coat:'#394b57' },
  { from:[.751,.528], to:[.805,.449], speed:0.032, phase:.03, coat:'#405443' },
  { from:[.306,.718], to:[.246,.856], speed:0.025, phase:.53, coat:'#7b5b3e' },
  { from:[.808,.266], to:[.862,.231], speed:0.031, phase:.57, coat:'#604558' },
];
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
    const x=(((i*0.6180339)%1)*0.78+0.125)*W;
    const y=H*(1-0.155*(x/W)+(i%5)*0.009);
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
  private entrance=false;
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
      this.backdrop.height=170;
      this.backdrop.getContext('2d')?.drawImage(this.image,0,0,255,170);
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
    if(this.entrance) this.title();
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
    this.entrance=true;
    if(!this.fit) return;
    const wide=this.width>720;
    this.target={x:W*(wide?.44:.56),y:H*.48,z:Math.max(this.width/W,this.height/H)/this.fit*(wide?1.16:1.04)};
    this.bound();
    this.camera={...this.target};
    this.start();
  }
  overview(immediate=false) {
    this.entrance=false;
    this.target={x:W/2,y:H/2,z:1};
    if(immediate) this.camera={...this.target};
    this.onZoom?.(this.target.z);
    this.start();
  }
  explore() {
    this.overview();
    if(this.width < 610 && this.height > this.width*1.18) {
      this.target={x:W*.43,y:H*.53,z:2.25};
      this.bound();
      this.camera={...this.target};
    }
    this.start();
  }
  focus(id:number) {
    this.entrance=false;
    const [x,y]=landmarkPositions[id]!;
    this.target={x:x*W,y:y*H,z:clamp(Math.max(1.9,Math.max(this.width/W,this.height/H)/this.fit),1.9,2.7)};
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
    if(!this.dragon.getAttribute('src')) this.dragon.src='./art/dragon.webp';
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
    const cx=(.333+distance*.21)*W;
    const cy=(.645-distance*.035)*H;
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
        const x=(.31+progress*.55+i*.014)*W,y=(.24-progress*.16+i*.01)*H;
        const flap=1+Math.sin(time*11+i)*3;
        ctx.beginPath();ctx.moveTo(x-4,y-flap);ctx.quadraticCurveTo(x-2,y-3,x,y);ctx.quadraticCurveTo(x+2,y-3,x+4,y-flap);ctx.stroke();
      }
      ctx.restore();
    }
  }
  private cinematic(ctx:CanvasRenderingContext2D,elapsed:number) {
    ctx.save();
    const progress=clamp((elapsed-2)/11,0,1);
    const length=Math.floor(progress*(streets.length-1))+1;
    ctx.beginPath();
    streets.slice(0,length).forEach(([x,y],i)=>{if(i===0) ctx.moveTo(x!*W,y!*H);else ctx.lineTo(x!*W,y!*H);});
    const from=streets[length-1]!;
    const to=streets[length]??from;
    const mix=progress*(streets.length-1)-length+1;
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
      ctx.drawImage(this.dragon,(.12+t*.65)*W,(.68-Math.sin(t*Math.PI)*.17-t*.14)*H,w,h);
      ctx.globalAlpha=1;
    }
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
    c.scale(2400/W,1600/H);
    paintedCity(c,this.image,Array<boolean>(7).fill(true),1,0);
    const border=c.createLinearGradient(0,0,0,H);
    border.addColorStop(0,'#14223bd1');
    border.addColorStop(.24,'#14223b00');
    border.addColorStop(.75,'#14223b00');
    border.addColorStop(1,'#121c32e5');
    c.fillStyle=border;
    c.fillRect(0,0,W,H);
    c.strokeStyle='#e7c688';
    c.lineWidth=2;
    c.strokeRect(23,23,W-46,H-46);
    c.lineWidth=.85;
    c.strokeRect(31,31,W-62,H-62);
    c.strokeStyle='#efdbac';
    for(const [x,y] of [[48,48],[W-48,48],[48,H-48],[W-48,H-48]]){
      c.beginPath();c.moveTo(x!-9,y!);c.lineTo(x!,y!-12);c.lineTo(x!+9,y!);c.lineTo(x!,y!+12);c.closePath();c.stroke();
    }
    if(includeText) {
      c.textAlign='center';
      c.shadowColor='#14213b';
      c.shadowBlur=12;
      c.fillStyle='#f9ebce';
      c.font='56px Georgia';
      c.fillText('The Seven Lights of Kraków',W/2,106);
      c.font='italic 31px Georgia';
      c.fillText('Wesołych Świąt',W/2,H-66);
      c.font='13px Georgia';
      c.fillText('A Winter’s Tale · Advent of AI Slop 2026',W/2,H-43);
    }
    return new Promise<Blob|undefined>(resolve=>output.toBlob(blob=>resolve(blob??undefined),'image/png'));
  }
}
