import { beam, gears, net } from './geometry.ts';
import { notes, phrase } from './audio.ts';

export const beginnings: number[][] = [
  [1,3,2,2,1,1,3,2,3,2,1,1,2,3,1,3],
  [-1,-1,-1,-1,-1,-1,1,3,2,0,3,1],
  [],
  [],
  [0,0,0],
  [2,0,3,0,1,2,0,3,2],
  [0,0,0,0],
];
export const mosaicTurns = [3,0,1,2,3,0];
const glassSolution = [0,1,0,2,3,2,0,1,0];
export const memory = [0,1,2,3,4];

const inRange = (value:unknown,min:number,max:number):value is number=>
  typeof value==='number' && Number.isInteger(value) && value>=min && value<=max;
export const isMosaicPiece = (value:unknown):value is number=>inRange(value,0,mosaicTurns.length-1);
const same = (state:number[],answer:readonly number[])=>state.length===answer.length && answer.every((value,i)=>value===state[i]);

export const sequence = (site:number) => site===2 ? phrase : site===3 ? memory : undefined;
const lastSymbol = (site:number) => (site===2 ? notes.length : memory.length)-1;

export function validPuzzle(site:number,value:unknown):value is number[] {
  const beginning=beginnings[site];
  if(!beginning||!Array.isArray(value)) return false;
  const answer=sequence(site);
  if(answer) return value.length<=answer.length && [...value].every(item=>inRange(item,0,lastSymbol(site)));
  if(value.length!==beginning.length) return false;
  if(site===1){
    const slots=value.slice(0,mosaicTurns.length);
    const occupied=slots.filter(item=>item>=0);
    return [...slots].every(item=>inRange(item,-1,mosaicTurns.length-1)) && new Set(occupied).size===occupied.length &&
      [...value.slice(mosaicTurns.length)].every(item=>inRange(item,0,3));
  }
  return [...value].every(item=>inRange(item,0,3));
}

export function puzzleComplete(site:number,state:number[]) {
  if(!validPuzzle(site,state)) return false;
  switch(site){
    case 0: return net(state).done;
    case 1: return mosaicTurns.every((angle,i)=>state[i]===i && state[i+mosaicTurns.length]===angle);
    case 2: return same(state,phrase);
    case 3: return same(state,memory);
    case 4: return gears(state).done;
    case 5: return same(state,glassSolution);
    case 6: return beam(state).done;
    default: return false;
  }
}

// Workbenches share their arrays with progress. These transitions only change the selected entry.
export function turnSetting(state:number[],index:number) {
  if(!inRange(index,0,state.length-1) || !inRange(state[index],0,3)) return false;
  state[index]=(state[index]!+1)%4;
  return true;
}

export function placeShard(state:number[],piece:number,slot:number) {
  if(state.length!==2*mosaicTurns.length || !isMosaicPiece(piece) || !(slot===-1 || isMosaicPiece(slot))) return false;
  if(slot!==-1){
    const occupant=state.slice(0,mosaicTurns.length).indexOf(slot);
    if(occupant>=0 && occupant!==piece) state[occupant]=state[piece]!;
  }
  state[piece]=slot;
  return true;
}

export function enterSymbol(site:number,state:number[],symbol:number) {
  const answer=sequence(site);
  if(!answer || !inRange(symbol,0,lastSymbol(site))) return 'invalid';
  if(state.length>=answer.length) return 'full';
  state.push(symbol);
  return 'added';
}

export function undoSymbol(site:number,state:number[]) {
  if(sequence(site)) state.pop();
}
