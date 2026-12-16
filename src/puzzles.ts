import { net, gears, centers, gearNames, beam, beamStart, beamTarget, mirrorPoints, mirrorVector } from './geometry';
import { notes, phrase, type WinterAudio } from './audio';

const glyphPaths = [
  'M12 2l2.5 6.7 7 .3-5.3 4.5 1.8 7-6-4-6 4 1.8-7L2.5 9l7-.3z',
  'M12 22V4m0 12c-5 0-7-3-7-6 4 0 7 3 7 6Zm0-4c0-4 3-7 7-7 0 4-3 7-7 7Z',
  'M7 8h10v13H7zM10 3h4l3 5H7zm0 8v7m4-7v7',
  'M5 18h14l-2-3V9a5 5 0 0 0-10 0v6zm5 3h4M12 3V1',
  'M18 18A9 9 0 0 1 7 7a9 9 0 1 0 11 11Z',
  'M12 2c-2 4-7 10-7 14a7 7 0 0 0 14 0c0-4-5-10-7-14Z',
  'M4 17c3-4 5-6 8-7 0-4 6-5 8-2l-3 2c-1 5-3 8-8 8H4m8-8L8 4m0 14-2 3',
  'M12 5c4-5 8 1 4 5 6-1 7 6 1 6 0 5-6 5-7 0-6 1-7-6-1-6-3-4 0-7 3-5Z',
];
export const glyphNames=['Star','Sprig','Lantern','Bell','Moon','Drop','Bird','Rosette'];
export function glyph(index:number, extra='') {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}><path d="${glyphPaths[index]}"/></svg>`;
}
const mosaicMotifs=[6,1,0,5,4,7];
const mosaicTurns=[3,0,1,2,3,0];
const glassMotifs=[5,4,1,0];
const glassSolution=[0,1,0,2,3,2,0,1,0];
const memory=[0,1,2,3,4];
const directionNames=['up','right','down','left'];
const matches=(state:number[],answer:number[])=>state.length===answer.length && answer.every((value,i)=>value===state[i]);
export type PuzzleContext = {state: number[]; save: () => void; solve: () => void; audio: WinterAudio};
const say=(label:string)=>`<p class="puzzle-status" role="status">${label}</p>`;
const action=(label:string, id:string)=>`<button type="button" class="button small-button" data-do="${id}">${label}</button>`;
function drawGear(radius:number) {
  const teeth=Math.round(radius/3);
  const path=Array.from({length:teeth*4},(_,i)=>{
    const angle=i/(teeth*4)*Math.PI*2;
    const r=radius+(i%4===1||i%4===2?2:-2);
    return (i===0?'M':'L')+(Math.cos(angle)*r).toFixed(2)+' '+(Math.sin(angle)*r).toFixed(2);
  }).join(' ')+'Z';
  return `<path d="${path}" fill="var(--wheel)" stroke="#d7a862" stroke-width=".8"/><circle r="${radius-7}" fill="none" stroke="#67472f"/><path d="M${-radius+8} 0H${radius-8}M0 ${-radius+8}V${radius-8}" stroke="#69492c" stroke-width="2.4"/><circle r="4" fill="#eed096" stroke="#6b4c32"/>`;
}
function lanternSVG(mask:number) {
  const ports=['M20 20V1','M20 20H39','M20 20V39','M20 20H1'];
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${ports.filter((_,d)=>mask&(1<<d)).join(' ')}" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 14l5 6-5 6-5-6z" fill="#252436" stroke="currentColor"/></svg>`;
}
const toneCells=(values:number[])=>values.map((n,i)=>`<span class="score-note" style="--lift:${n}" data-score="${i}"><i></i><b>${notes[n]}</b></span>`).join('');
const socketsLabel=['top left','top center','top right','bottom left','bottom center','bottom right'];

export function mountPuzzle(host:HTMLElement, site:number, context:PuzzleContext) {
  const {state,audio}=context;
  let selected=0;
  let message='';
  let previewTimer:number | undefined;
  let pointer:{id:number;x:number;y:number;piece:number;moved:boolean}|undefined;
  const place=(piece:number,slot:number)=>{
    const occupant=state.slice(0,6).indexOf(slot);
    const prior=state[piece]!;
    if(occupant>=0 && occupant!==piece) state[occupant]=prior;
    state[piece]=slot;
    selected=piece;
  };
  function render(focus?:string) {
    let html='';
    if(site===0){
      const {ports,lit}=net(state);
      html=`<div class="net-board" role="group" aria-label="Rotatable lantern network">${ports.map((mask,i)=>{
        const connections=directionNames.filter((_,d)=>mask&(1<<d)).join(', ');
        return `<button type="button" data-do="tile-${i}" class="net-cell ${lit.has(i)?'lit':''} ${i===0?'source-cell':''}" aria-label="Fitting row ${Math.floor(i/4)+1} column ${i%4+1}, ${connections}${lit.has(i)?', lit':''}">${lanternSVG(mask)}</button>`;
      }).join('')}</div>`+say(`${lit.size} of 16 fittings lit`);
    } else if(site===1){
      html=`<div class="mosaic-board" aria-label="Amber frame">${mosaicMotifs.map((g,i)=>{
        const piece=state.slice(0,6).indexOf(i);
        const turn=mosaicTurns[i]!;
        return `<button type="button" class="socket" data-do="slot-${i}" data-slot="${i}" ${piece>=0?`data-piece="${piece}"`:''} aria-label="${socketsLabel[i]} ${glyphNames[g]} slot, notch ${directionNames[turn]}${piece>=0?', occupied by '+glyphNames[mosaicMotifs[piece]!]:', empty'}"><span class="socket-pattern">${glyph(g)}</span><i class="amber-dot" style="--turn:${turn}"></i>${piece<0?'':shard(piece)}</button>`;
      }).join('')}</div>
      <div class="mosaic-tray" role="group" aria-label="Select an amber shard">${mosaicMotifs.map((g,i)=>`<button type="button" class="tray-piece ${selected===i?'selected':''}" data-do="piece-${i}" data-piece="${i}" aria-pressed="${selected===i}" aria-label="${glyphNames[g]} shard, dot ${directionNames[state[i+6]!]}${state[i]!>=0?', in the frame':''}">${shard(i)}</button>`).join('')}</div>
      <div class="puzzle-buttons">${action('Turn shard ↻','rotate')}${action('Lift shard','lift')}</div>`
      +say(message||`Selected: ${glyphNames[mosaicMotifs[selected]!]} · ${directionNames[state[selected+6]!]} notch`);
    } else if(site===2){
      html=`<div class="score" aria-label="Winter call: ${phrase.map(n=>notes[n]).join(' ')}">${toneCells(phrase)}</div>
      <div class="player-slots" aria-label="Your notes">${phrase.map((_,i)=>`<span>${state[i]===undefined?'·':notes[state[i]!]}</span>`).join('')}</div>
      <div class="music-keys">${notes.map((n,i)=>`<button type="button" data-do="note-${i}" aria-label="Play ${n}"><span>${n}</span></button>`).join('')}</div>
      <div class="puzzle-buttons">${action('Preview phrase','listen')}${action('Undo note','undo')}${action('Check phrase','check')}</div>`+say(message||'Read the score, or follow its highlights.');
    } else if(site===3){
      html=`<p class="manuscript">From the <b>lintel</b> to the <b>stone bench</b>, past the <b>iron hook</b> and the <b>cobblestone</b>, then up to the <b>watch window</b>.</p>
      <div class="player-slots rune-slots" aria-label="Your sequence">${memory.map((_,i)=>`<span aria-label="${state[i]===undefined?'Empty':glyphNames[state[i]!]}">${state[i]===undefined?'·':glyph(state[i]!)}</span>`).join('')}</div>
      <div class="rune-keys">${[4,2,0,3,1].map(n=>`<button type="button" data-do="rune-${n}">${glyph(n)}<span>${glyphNames[n]}</span></button>`).join('')}</div>
      <div class="puzzle-buttons">${action('Undo mark','undo')}${action('Check sequence','check')}</div>`+say(message||'Inspect the gate to find what each place holds.');
    } else if(site===4){
      const result=gears(state);
      html=`<svg class="gear-board" viewBox="0 0 280 112" role="img" aria-label="Gear train, ${result.velocity.filter(v=>v!==0).length} wheels moving">
      <path d="M18 56H264" stroke="#8a6e53" stroke-dasharray="2 3" fill="none"/>
      ${centers.map((x,i)=>`<g transform="translate(${x} 56)">${result.sizes[i]?`<g class="gear ${result.velocity[i]?'turning':''} ${(result.velocity[i]??0)<0?'reverse':''}" style="--pace:${4/Math.max(0.1,Math.abs(result.velocity[i]!))}s;--wheel:${result.velocity[i]?'#b47a3e':'#634d46'}">${drawGear(result.sizes[i]!)}</g>`:'<circle r="8" fill="none" stroke="#e2bb79" stroke-dasharray="3 2"/>'}<text y="47" text-anchor="middle">${['KEY','I','II','III','DIAL'][i]}</text></g>`).join('')}</svg>
      <div class="gear-controls">${state.map((n,i)=>action(`Axle ${['I','II','III'][i]} · ${gearNames[n]}`,'gear-'+i)).join('')}</div>`+say(message||'Turn each axle control to fit a wheel. Radii: Small 24 · Medium 30 · Large 35.');
    } else if(site===5){
      html=`<div class="glass-board" role="group" aria-label="Nine stained-glass panes">${state.map((value,i)=>`<button type="button" class="glass-pane glass-${value}" data-do="pane-${i}" aria-label="Pane row ${Math.floor(i/3)+1} column ${i%3+1}: ${glyphNames[glassMotifs[value]!]}">${glyph(glassMotifs[value]!)}</button>`).join('')}</div>
      <div class="glass-legend">${glassMotifs.map((g,i)=>`<span class="glass-${i}">${glyph(g)}${glyphNames[g]}</span>`).join('')}</div>`+say('Select a pane to change its symbol. Look for echoes in the room.');
    } else {
      const result=beam(state);
      html=`<svg class="beam-board" viewBox="0 0 340 205" role="img" aria-label="Light path touching ${result.visited.length} mirrors">
       <path d="M10 58H330M10 147H330M103 10V195M224 10V195" stroke="#3b5560" fill="none" stroke-dasharray="2 4"/>
       <polyline points="${result.points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#b98347" opacity=".3" stroke-width="9"/>
       <polyline points="${result.points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#ffe0a2" stroke-width="2"/>
       <circle cx="${beamStart[0]}" cy="${beamStart[1]}" r="6" fill="#ffce78"/><path d="M300 58h16v16h-16Z" fill="${result.done?'#ffc16f':'#25343e'}" stroke="#d5aa6f"/>
       ${mirrorPoints.map(([x,y],i)=>{
         const [dx,dy]=mirrorVector(state[i]!);
         return `<g transform="translate(${x} ${y})"><circle r="12" fill="#15232e" stroke="#b59162"/><line x1="${-dx*18}" y1="${-dy*18}" x2="${dx*18}" y2="${dy*18}" stroke="#d9e3de" stroke-width="3"/><text y="26" text-anchor="middle">${i+1}</text></g>`;
       }).join('')}</svg>
      <div class="gear-controls mirror-controls">${state.map((n,i)=>action(`Mirror ${i+1} · ${['—','╲','│','╱'][n]}`,'mirror-'+i)).join('')}</div>`+say(`Beam reflected by ${new Set(result.visited).size} of 4 mirrors.`);
    }
    host.innerHTML=html;
    if(focus) host.querySelector<HTMLElement>(`[data-do="${focus}"]`)?.focus({preventScroll:true});
  }
  function shard(piece:number) {
    const turn=state[piece+6]!;
    return `<span class="shard amber-${piece}" style="--turn:${turn}">${glyph(mosaicMotifs[piece]!)}<i class="amber-dot"></i></span>`;
  }
  function correct() {
    return site===0 ? net(state).done
      : site===1 ? mosaicTurns.every((angle,i)=>state[i]===i && state[i+6]===angle)
      : site===4 ? gears(state).done
      : site===5 ? matches(state,glassSolution)
      : site===6 && beam(state).done;
  }
  function finish(command?:string) {
    context.save();
    render(command);
    if(correct()) context.solve();
  }
  function handle(event:MouseEvent) {
    const btn=(event.target as Element).closest<HTMLButtonElement>('[data-do]');
    if(!btn) return;
    const command=btn.dataset.do!;
    const [type,raw]=command.split('-');
    const index=Number(raw);
    message='';
    if(type==='tile') state[index]=(state[index]!+1)%4;
    else if(type==='pane') state[index]=(state[index]!+1)%4;
    else if(type==='gear') state[index]=(state[index]!+1)%4;
    else if(type==='mirror') state[index]=(state[index]!+1)%4;
    else if(type==='piece') selected=index;
    else if(type==='slot') {
      const occupant=state.slice(0,6).indexOf(index);
      if(occupant!==-1 && state[selected]===index) selected=occupant;
      else place(selected,index);
    }
    else if(type==='rotate') state[selected+6]=(state[selected+6]!+1)%4;
    else if(type==='lift') state[selected]=-1;
    else if(type==='note'||type==='rune') {
      const limit=site===2 ? phrase.length : memory.length;
      if(state.length>=limit) {message='The line is full. Check it or undo the last entry.';render(command);return;}
      if(type==='note') audio.note(index);
      state.push(index);
    } else if(type==='undo') state.pop();
    else if(type==='check') {
      const answer=site===2?phrase:memory;
      if(matches(state,answer)){context.save();context.solve();return;}
      message=state.length<answer.length?'There are still empty places in the line.':'A few places disagree with the clues. You can undo entries or reset the line.';
    } else if(type==='listen') {
      if(previewTimer!==undefined) window.clearTimeout(previewTimer);
      let i=0;
      const preview=()=>{
        host.querySelector('.playing')?.classList.remove('playing');
        if(i>=phrase.length){previewTimer=undefined;return;}
        host.querySelector(`[data-score="${i}"]`)?.classList.add('playing');
        audio.note(phrase[i++]!);
        previewTimer=window.setTimeout(preview,i===phrase.length?240:380);
      };
      preview();
      return;
    }
    finish(command);
  }
  function down(event:PointerEvent) {
    const element=(event.target as Element).closest<HTMLButtonElement>('[data-piece]');
    if(!element || site!==1) return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,piece:Number(element.dataset.piece),moved:false};
  }
  function move(event:PointerEvent) {
    if(!pointer || pointer.id!==event.pointerId) return;
    if(!pointer.moved && Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>7) {
      pointer.moved=true;
      host.setPointerCapture(event.pointerId);
    }
    if(!pointer.moved) return;
    const target=nearest(event.clientX,event.clientY);
    host.querySelector('.snap')?.classList.remove('snap');
    target?.classList.add('snap');
  }
  function nearest(x:number,y:number) {
    let best:HTMLElement | undefined;
    let distance=Infinity;
    for(const slot of host.querySelectorAll<HTMLElement>('[data-slot]')){
      const r=slot.getBoundingClientRect();
      const d=Math.hypot(r.left+r.width/2-x,r.top+r.height/2-y);
      if(d<r.width*0.68 && d<distance){best=slot;distance=d;}
    }
    return best;
  }
  function up(event:PointerEvent) {
    if(!pointer || pointer.id!==event.pointerId) return;
    const drag=pointer;
    pointer=undefined;
    if(host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId);
    if(event.type==='pointercancel') {host.querySelector('.snap')?.classList.remove('snap');return;}
    if(drag.moved) {
      const target=nearest(event.clientX,event.clientY);
      if(target) place(drag.piece,Number(target.dataset.slot));
      finish();
    }
  }
  host.onclick=handle;
  host.onpointerdown=down;
  host.onpointermove=move;
  host.onpointerup=up;
  host.onpointercancel=up;
  render();
  return ()=>{if(previewTimer!==undefined) window.clearTimeout(previewTimer);host.onclick=null;};
}
