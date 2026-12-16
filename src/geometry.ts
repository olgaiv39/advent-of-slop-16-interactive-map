const edges = [[0,1],[1,2],[2,3],[1,5],[5,4],[4,8],[5,6],[6,7],[6,10],[10,9],[8,12],[12,13],[10,14],[14,15],[7,11]];
const directions = [-4,1,4,-1];
const masks = Array<number>(16).fill(0);
for (const [a,b] of edges) {
  const d = directions.indexOf(b!-a!);
  masks[a!]! |= 1<<d;
  masks[b!]! |= 1<<((d+2)%4);
}
export function net(turns: number[]) {
  const ports=masks.map((mask,i)=>{
    const rotation=turns[i] ?? 0;
    return ((mask<<rotation)|(mask>>(4-rotation)))&15;
  });
  const neighbor=(i:number,d:number)=>{
    if ((d===1 && i%4===3)||(d===3 && i%4===0)) return -1;
    return i+directions[d]!;
  };
  const joined=(i:number,d:number)=>Boolean((ports[neighbor(i,d)] ?? 0)&(1<<((d+2)%4)));
  const lit=new Set([0]);
  for (const i of lit) {
    directions.forEach((_,d)=>{if ((ports[i]!&(1<<d)) && joined(i,d)) lit.add(neighbor(i,d));});
  }
  const done=lit.size===16 && ports.every((mask,i)=>directions.every((_,d)=>!(mask&(1<<d))||joined(i,d)));
  return {ports,lit,done};
}

export const centers = [31,86,145,199,248];
export const radii = [0,24,30,35];
export const gearNames = ['Empty','Small','Medium','Large'];
export function gears(values: number[]) {
  const sizes=[20,...values.map(i=>radii[i]!),19];
  const velocity=[1,0,0,0,0];
  for(let i=1;i<sizes.length;i++){
    const current=sizes[i]!;
    const prior=sizes[i-1]!;
    const distance=centers[i]!-centers[i-1]!;
    if(current && prior && Math.abs(distance-prior-current)<=0.25) velocity[i]=-velocity[i-1]!*prior/current;
  }
  return {sizes,velocity,done:Boolean(velocity[4])};
}

export type Point = [number,number];
export const mirrorPoints: Point[] = [[103,58],[103,147],[224,147],[224,66]];
export const beamStart: Point = [20,58];
export const beamTarget: Point = [308,66];
const cross=(a:Point,b:Point)=>a[0]*b[1]-a[1]*b[0];
export const mirrorVector=(turn:number):Point=>[Math.cos(turn*Math.PI/4),Math.sin(turn*Math.PI/4)];
export function beam(turns:number[]) {
  let origin=beamStart;
  let direction:Point=[1,0];
  let last=-1;
  const points:Point[]=[origin];
  const visited:number[]=[];
  for(let bounces=0;bounces<9;bounces++){
    let distance=Infinity;
    let hit=-1;
    const boundaries = [direction[0]>0?(340-origin[0])/direction[0]:-origin[0]/direction[0],
      direction[1]>0?(205-origin[1])/direction[1]:-origin[1]/direction[1]];
    distance=Math.min(...boundaries.filter(value=>Number.isFinite(value)&&value>=0));
    const dx=beamTarget[0]-origin[0];
    const dy=beamTarget[1]-origin[1];
    const along=dx*direction[0]+dy*direction[1];
    const across=Math.abs(cross([dx,dy],direction));
    const targetDistance=along>0 && across<=8 ? along : Infinity;
    mirrorPoints.forEach((center,i)=>{
      if(i===last) return;
      const tangent=mirrorVector(turns[i] ?? 0);
      const determinant=cross(direction,tangent);
      if(Math.abs(determinant)<1e-8) return;
      const delta:Point=[center[0]-origin[0],center[1]-origin[1]];
      const t=cross(delta,tangent)/determinant;
      const u=cross(delta,direction)/determinant;
      if(t>0.15 && t<distance && Math.abs(u)<=18) {distance=t;hit=i;}
    });
    if(targetDistance<distance) {
      points.push(beamTarget);
      return {points,visited,done:visited.join(',')==='0,1,2,3'};
    }
    const p:Point=[origin[0]+distance*direction[0],origin[1]+distance*direction[1]];
    points.push(p);
    if(hit<0) break;
    visited.push(hit);
    const tangent=mirrorVector(turns[hit] ?? 0);
    const dot=direction[0]*tangent[0]+direction[1]*tangent[1];
    direction=[2*dot*tangent[0]-direction[0],2*dot*tangent[1]-direction[1]];
    direction=direction.map(value=>Math.abs(value)<1e-8?0:value) as Point;
    origin=p;
    last=hit;
  }
  return {points,visited,done:false};
}
