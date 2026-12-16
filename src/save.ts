export const beginnings: number[][] = [
  [1,3,2,2,1,1,3,2,3,2,1,1,2,3,1,3],
  [-1,-1,-1,-1,-1,-1,1,3,2,0,3,1],
  [],
  [],
  [0,0,0],
  [2,0,3,0,1,2,0,3,2],
  [0,0,0,0],
];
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
const limits: [number, number, number][] = [[16,0,3],[12,-1,5],[7,0,4],[5,0,4],[3,0,3],[9,0,3],[4,0,3]];
function puzzle(value: unknown, index: number) {
  const [size, min, max] = limits[index]!;
  const variable = index === 2 || index === 3;
  if (!Array.isArray(value) || (variable ? value.length > size : value.length !== size) ||
      value.some(item=>!Number.isInteger(item) || item < min || item > max)) return [...beginnings[index]!];
  if (index === 1) {
    const placed = value.slice(0,6).filter(item=>item>=0);
    if (new Set(placed).size !== placed.length || value.slice(6).some(item=>item<0 || item>3)) return [...beginnings[index]!];
  }
  return value as number[];
}
export function loadProgress(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Progress>;
    const data = fresh();
    data.found = data.found.map((_,i)=>raw.found?.[i] === true);
    data.visited = data.visited.map((_,i)=>data.found[i] || raw.visited?.[i] === true);
    data.puzzles = data.puzzles.map((_,i)=>puzzle(raw.puzzles?.[i],i));
    data.seen = data.seen.map((_,i)=>{
      const entries = raw.seen?.[i];
      return Array.isArray(entries) ? [...new Set(entries.filter(n=>Number.isInteger(n) && n>=0 && n<(i===3?5:3)))] : [];
    });
    data.location = Number.isInteger(raw.location) && raw.location! >= -1 && raw.location! < 7 ? raw.location! : -1;
    data.ending = data.found.every(Boolean) && raw.ending === true;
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
