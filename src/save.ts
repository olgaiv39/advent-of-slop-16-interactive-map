import { beginnings, validPuzzle } from './puzzle-model.ts';

export const key = 'krakow-seven-lights-v1';
export type Settings = { sound: boolean; music: boolean; volume: number; calm: boolean };
export type Progress = {
  found: boolean[];
  seen: number[][];
  puzzles: number[][];
  visited: boolean[];
  location: number;
  ending: boolean;
  started: boolean;
  settings: Settings;
};
export function fresh(settings?: Settings): Progress {
  return {
    found:Array<boolean>(7).fill(false), seen:Array.from({length:7},()=>[]),
    puzzles:beginnings.map(entry=>[...entry]), visited:Array<boolean>(7).fill(false),
    location:-1, ending:false, started:false,
    settings:settings ?? {sound:false,music:false,volume:0.52,calm:false},
  };
}
export function collectLight(progress:Progress,index:number) {
  if(!Number.isInteger(index) || index<0 || index>=beginnings.length || progress.found[index]!==false) return false;
  progress.found[index]=true;
  return true;
}
export function readyToEnd(progress:Progress) {
  return progress.found.length===beginnings.length && progress.found.filter(value=>value===true).length===beginnings.length;
}
export function resetPuzzle(progress:Progress,index:number) {
  const beginning=beginnings[index];
  if(!Number.isInteger(index) || !beginning) return false;
  progress.puzzles[index]=[...beginning];
  return true;
}

export function loadProgress(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Progress>;
    const data = fresh();
    data.found = data.found.map((_,i)=>raw.found?.[i] === true);
    data.visited = data.visited.map((_,i)=>data.found[i] || raw.visited?.[i] === true);
    data.puzzles = data.puzzles.map((beginning,i)=>{
      const state=raw.puzzles?.[i];
      return validPuzzle(i,state)?state:beginning;
    });
    data.seen = data.seen.map((_,i)=>{
      const entries = raw.seen?.[i];
      return Array.isArray(entries) ? [...new Set(entries.filter(n=>Number.isInteger(n) && n>=0 && n<(i===3?5:3)))] : [];
    });
    data.location = Number.isInteger(raw.location) && raw.location! >= -1 && raw.location! < 7 ? raw.location! : -1;
    data.ending = readyToEnd(data) && raw.ending === true;
    data.started = raw.started === true;
    const volume=raw.settings?.volume;
    data.settings = {sound:raw.settings?.sound===true,music:raw.settings?.music===true,
      volume:typeof volume==='number' && Number.isFinite(volume) ? Math.min(1,Math.max(0,volume)) : data.settings.volume,
      calm:raw.settings?.calm===true};
    return data;
  } catch {
    return fresh();
  }
}
export function persist(progress: Progress) {
  try {localStorage.setItem(key,JSON.stringify(progress));} catch { /* Play remains available for this visit. */ }
}
