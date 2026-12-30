import assert from 'node:assert/strict';
import test from 'node:test';
import { beam, beamStart, beamTarget, centers, gears, mirrorPoints, mirrorVector, net, radii } from '../src/geometry.ts';
import { beginnings } from '../src/puzzle-model.ts';

const cardinal=['N','E','S','W'];
const offsets={N:[-1,0],E:[0,1],S:[1,0],W:[0,-1]};
const opposite={N:'S',E:'W',S:'N',W:'E'};
const authored=['E','ESW','EW','W','ES','NEW','ESW','SW','NS','E','NSW','N','NE','W','NE','W'];
const tileCount=authored.length;
const rotate=(ports,turn)=>new Set([...ports].map(port=>cardinal[(cardinal.indexOf(port)+turn)%4]));
function neighbor(i,port){
  const [dy,dx]=offsets[port];
  const row=Math.floor(i/4)+dy, column=i%4+dx;
  return row>=0&&row<4&&column>=0&&column<4?row*4+column:null;
}
const encode=ports=>[...ports].reduce((mask,port)=>mask+2**cardinal.indexOf(port),0);
function lanternReference(ports){
  const queue=[0], reached=new Set(queue);
  let loose=0;
  ports.forEach((connections,i)=>{
    for(const port of connections){
      const j=neighbor(i,port);
      if(j===null||!ports[j].has(opposite[port]))loose++;
    }
  });
  for(let head=0;head<queue.length;head++){
    const i=queue[head];
    for(const port of ports[i]){
      const j=neighbor(i,port);
      if(j!==null&&!reached.has(j)&&ports[j].has(opposite[port])){
        reached.add(j);queue.push(j);
      }
    }
  }
  return {reached,loose,done:reached.size===tileCount&&loose===0};
}
function compareNetwork(state){
  const ports=authored.map((shape,i)=>rotate(shape,state[i]));
  const expected=lanternReference(ports),actual=net(state);
  assert.deepEqual(actual.ports,ports.map(encode));
  assert.deepEqual(actual.lit,expected.reached);
  assert.equal(actual.done,expected.done);
  return expected;
}
function enumerateNetworks(){
  const candidates=authored.map(shape=>cardinal.map((_,turn)=>rotate(shape,turn)));
  const rotations=[],ports=[],solutions=[];
  let examined=0;
  function search(i){
    if(i===tileCount){
      if(lanternReference(ports).done)solutions.push([...rotations]);
      return;
    }
    for(const [turn,tile] of candidates[i].entries()){
      examined++;
      const compatible=cardinal.every(port=>{
        const j=neighbor(i,port);
        return j===null?!tile.has(port):j>=i||tile.has(port)===ports[j].has(opposite[port]);
      });
      if(!compatible)continue;
      rotations.push(turn);ports.push(tile);search(i+1);rotations.pop();ports.pop();
    }
  }
  search(0);
  return {solutions,examined};
}
function* combinations(width){
  const values=Array(width).fill(0);
  for(let i=0;i<4**width;i++){
    yield [...values];
    for(let j=width-1;j>=0;j--){
      values[j]=(values[j]+1)%4;
      if(values[j]!==0)break;
    }
  }
}

test('the initial sixteen fittings are unsolved and reciprocal connectivity matches a coordinate grid',()=>{
  const initial=beginnings[0],expected=compareNetwork(initial);
  assert.equal(initial.length,16);
  assert.equal(expected.done,false);
  assert.ok(expected.loose>0);
  assert.ok(expected.reached.size<16);

  const base=Array(16).fill(0);
  for(let i=0;i<16;i++){
    for(let rotation=1;rotation<4;rotation++){
      const changed=[...base];changed[i]=rotation;
      const result=compareNetwork(changed);
      if(result.loose)assert.equal(result.done,false);
    }
  }
  // Opposite edges of adjacent rows are not horizontal neighbors.
  const wrap=[...base];wrap[0]=1;wrap[3]=2;wrap[4]=2;
  assert.equal(neighbor(3,'E'),null);
  assert.equal(neighbor(4,'W'),null);
  assert.deepEqual([...compareNetwork(wrap).reached],[0,4]);
});

test('the directed grid matches the reference for deterministic mixed rotations and disconnected islands',()=>{
  let seed=707;
  for(let i=0;i<512;i++){
    const state=authored.map(()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed>>>30;
    });
    compareNetwork(state);
  }
  const isolated=Array(16).fill(0);
  isolated[0]=1;
  const result=compareNetwork(isolated);
  assert.deepEqual([...result.reached],[0]);
  assert.ok(result.loose>0);
});

test('pruned network enumeration finds four rotations of one connected physical arrangement',()=>{
  const {solutions,examined}=enumerateNetworks();
  const physical=new Set(solutions.map(state=>state.map((turn,i)=>encode(rotate(authored[i],turn))).join(',')));
  assert.equal(solutions.length,4);
  assert.equal(physical.size,1);
  assert.ok(examined<4096);
  assert.deepEqual(authored.flatMap((shape,i)=>encode(rotate(shape,0))===encode(rotate(shape,2))?[i]:[]),[2,8]);
  for(const solution of solutions){
    assert.equal(compareNetwork(solution).reached.size,16);
    assert.equal(net(solution).done,true);
  }
  assert.equal(net(Array(16).fill(0)).done,true);
});

const gearCenters=[31,86,145,199,248], availableRadii=[0,24,30,35];
function gearReference(configuration){
  const sizes=[20,...configuration.map(n=>availableRadii[n]),19];
  let reached=0;
  for(let i=1;i<sizes.length;i++){
    const separation=gearCenters[i]-gearCenters[i-1];
    if(sizes[i]===0||Math.abs(separation-(sizes[i-1]+sizes[i]))>.25)break;
    reached=i;
  }
  return {sizes,reached,done:reached===4,velocity:sizes.map((r,i)=>i<=reached?(-1)**i*20/r:0)};
}

test('all 64 gear trains match independent contact and conserved tangential speed',()=>{
  assert.deepEqual(centers,gearCenters);
  assert.deepEqual(radii,availableRadii);
  const accepted=[];
  for(const state of combinations(3)){
    const expected=gearReference(state),actual=gears(state);
    assert.deepEqual(actual.sizes,expected.sizes);
    assert.equal(actual.done,expected.done);
    actual.velocity.forEach((v,i)=>{
      assert.ok(Number.isFinite(v));
      assert.ok(Math.abs(v-expected.velocity[i])<=1e-12);
      if(i<=expected.reached){
        assert.equal(Math.sign(v),(-1)**i);
        assert.ok(Math.abs(Math.abs(v)*actual.sizes[i]-20)<=1e-12);
      }else assert.ok(v===0);
    });
    if(actual.done)accepted.push(state);
  }
  assert.equal(accepted.length,1);
  assert.equal(gears(beginnings[4]).done,false);
});

const centers2=[[103,58],[103,147],[224,147],[224,66]];
const source=[20,58], target=[308,66], bounds=[340,205];
const rays=[[1,0],[0,1],[-1,0],[0,-1]];
const diag=18/Math.sqrt(2);
const halfMirrors=[[18,0],[diag,diag],[0,18],[-diag,diag]];

function mirrorReference(turns){
  let origin=source, heading=0, previous=-1;
  const points=[origin], visited=[];
  for(let step=0;step<9;step++){
    const axis=heading%2, fixed=1-axis, sign=rays[heading][axis];
    const edge=sign===1?bounds[axis]:0;
    const edgeHit=(edge-origin[axis])*sign;
    const hits=[];
    for(const [i,center] of centers2.entries()){
      if(i===previous)continue;
      const half=halfMirrors[turns[i]];
      if(half[fixed]===0)continue; // Mirror and ray are parallel.
      const offset=(origin[fixed]-center[fixed])/half[fixed];
      if(Math.abs(offset)>1)continue;
      const at=center[axis]+offset*half[axis];
      const travel=(at-origin[axis])*sign;
      if(travel>.15 && travel<edgeHit)hits.push({travel,index:i,at});
    }
    hits.sort((a,b)=>a.travel-b.travel||a.index-b.index);
    const first=hits[0], distance=first?.travel??edgeHit;
    const toTarget=(target[axis]-origin[axis])*sign;
    if(toTarget>0&&toTarget<distance&&Math.abs(target[fixed]-origin[fixed])<=8){
      points.push(target);
      return {points,visited,done:visited.length===4&&visited.every((mirror,i)=>mirror===i),atTarget:true};
    }
    const point=[...origin];
    point[axis]=first?.at??edge;
    points.push(point);
    if(!first)break;
    previous=first.index;
    visited.push(previous);
    origin=point;
    heading=(turns[previous]-heading+4)%4;
  }
  return {points,visited,done:false,atTarget:false};
}

test('mirror directions and every ray match an independent compass-heading tracer',()=>{
  assert.deepEqual(mirrorPoints,centers2);
  assert.deepEqual(beamStart,source);
  assert.deepEqual(beamTarget,target);
  for(const turn of [0,1,2,3]){
    const v=mirrorVector(turn);
    assert.ok(Math.abs(Math.hypot(...v)-1)<1e-12);
    v.forEach((n,i)=>assert.ok(Math.abs(n-halfMirrors[turn][i]/18)<1e-12));
  }
  const counts={solutions:0,shortcuts:0,cycles:0,exits:0,bounded:0};
  let maxBounces=0;
  for(const state of combinations(4)){
    const expected=mirrorReference(state),actual=beam(state);
    assert.equal(actual.done,expected.done);
    assert.deepEqual(actual.visited,expected.visited);
    assert.equal(actual.points.length,expected.points.length);
    assert.ok(actual.points.length<=10);
    maxBounces=Math.max(maxBounces,actual.visited.length);
    for(const [i,point] of actual.points.entries()){
      const [x,y]=point;
      assert.ok(point.every(Number.isFinite));
      assert.ok(x>=-1e-8 && x<=340+1e-8 && y>=-1e-8 && y<=205+1e-8);
      assert.ok(point.every((n,j)=>Math.abs(n-expected.points[i][j])<=1e-8));
      // The final target point is a drawing snap to the lantern center.
      if(i>0&&!(expected.atTarget&&i===actual.points.length-1)){
        const [px,py]=actual.points[i-1];
        assert.ok((Math.abs(x-px)<=1e-8)!==(Math.abs(y-py)<=1e-8));
      }
    }
    if(actual.done)counts.solutions++;
    else if(expected.atTarget)counts.shortcuts++;
    if(new Set(actual.visited).size<actual.visited.length)counts.cycles++;
    if(actual.visited.length===9)counts.bounded++;
    if(!expected.atTarget&&actual.visited.length<9)counts.exits++;
  }
  assert.equal(counts.solutions,1);
  assert.ok(counts.shortcuts>0&&counts.cycles>0&&counts.exits>0);
  assert.ok(maxBounces<=9);
  assert.equal(beam(beginnings[6]).done,false);
});
