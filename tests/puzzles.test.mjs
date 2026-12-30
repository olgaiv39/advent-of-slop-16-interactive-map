import assert from 'node:assert/strict';
import test from 'node:test';
import { notes, phrase, WinterAudio } from '../src/audio.ts';
import { beginnings, enterSymbol, placeShard, puzzleComplete, turnSetting, undoSymbol, validPuzzle } from '../src/puzzle-model.ts';
import { glyphNames, mountPuzzle } from '../src/puzzles.ts';
import { collectLight, fresh, key, loadProgress, persist, readyToEnd, resetPuzzle } from '../src/save.ts';
import { sites } from '../src/places.ts';
import fixtures from './puzzle-fixtures.cjs';

const solvedStates=[fixtures.nets,[0,1,2,3,4,5,...fixtures.mosaics],phrase,fixtures.gates,
  fixtures.gears,fixtures.panes,fixtures.mirrors];
const turnTo=(state,index,wanted)=>{
  const turns=(wanted-state[index]+4)%4;
  for(let i=0;i<turns;i++)assert.equal(turnSetting(state,index),true);
};
const unchanged=(state,act)=>{
  const before=structuredClone(state);
  act();
  assert.deepEqual(state,before);
};

test('a fresh game has seven independent unsolved workbenches and silent defaults',()=>{
  const game=fresh(), other=fresh();
  assert.deepEqual(game.found,Array(7).fill(false));
  assert.deepEqual(game.visited,game.found);
  assert.deepEqual(game.puzzles,beginnings);
  assert.equal(readyToEnd(game),false);
  assert.equal(game.location,-1);
  assert.equal(game.started,false);
  assert.equal(game.ending,false);
  assert.equal(game.settings.sound,false);
  assert.equal(game.settings.music,false);
  game.puzzles.forEach((state,index)=>{
    assert.equal(validPuzzle(index,state),true);
    assert.equal(puzzleComplete(index,state),false);
    assert.notEqual(state,other.puzzles[index]);
  });
});

test('each authored solution can be reached using legal transitions and only its own state',()=>{
  const game=fresh();
  for(const [site,target] of solvedStates.entries()){
    const otherStates=structuredClone(game.puzzles);
    const state=game.puzzles[site];
    if(site===1){
      for(let piece=0;piece<6;piece++){
        assert.ok(placeShard(state,piece,piece));
        turnTo(state,piece+6,target[piece+6]);
      }
    }else if(site===2||site===3){
      for(const entry of target)assert.equal(enterSymbol(site,state,entry),'added');
    }else target.forEach((value,i)=>turnTo(state,i,value));
    assert.deepEqual(state,target);
    assert.equal(puzzleComplete(site,state),true);
    assert.equal(collectLight(game,site),true);
    assert.equal(collectLight(game,site),false);
    assert.equal(game.found.filter(Boolean).length,site+1);
    game.puzzles.forEach((other,i)=>{if(i!==site)assert.deepEqual(other,otherStates[i]);});
    assert.equal(readyToEnd(game),site===6);
  }
  assert.equal(game.ending,false); // The epilogue records that the ending was seen.
});

test('ordered four-turn cycles restore network tiles, gears, glass and mirrors',()=>{
  for(const site of [0,4,5,6]){
    const state=[...beginnings[site]];
    state.forEach((_,index)=>{for(let turn=0;turn<4;turn++)assert.ok(turnSetting(state,index));});
    assert.deepEqual(state,beginnings[site]);
    for(const index of [-1,state.length,NaN,Infinity,1.5]){
      unchanged(state,()=>assert.equal(turnSetting(state,index),false));
    }
  }
  const invalid=[NaN,4,-1];
  invalid.forEach((_,index)=>unchanged(invalid,()=>assert.equal(turnSetting(invalid,index),false)));
});

test('mosaic placement swaps occupied sockets, lifts pieces and rejects invalid moves',()=>{
  const state=[...beginnings[1]];
  assert.deepEqual(state.slice(0,6),Array(6).fill(-1));
  assert.deepEqual(state.slice(6),[1,3,2,0,3,1]);
  assert.ok(placeShard(state,0,1));
  assert.ok(placeShard(state,1,1)); // An unplaced shard takes the socket and lifts the old one.
  assert.deepEqual(state.slice(0,2),[-1,1]);
  assert.ok(placeShard(state,0,0));
  assert.ok(placeShard(state,0,1)); // Two placed shards trade sockets.
  assert.deepEqual(state.slice(0,2),[1,0]);
  assert.ok(placeShard(state,1,-1));
  assert.ok(placeShard(state,1,1));
  assert.deepEqual(state.slice(0,2),[-1,1]);
  for(const [piece,slot] of [[6,0],[-1,0],[0,6],[0,-2],[0,NaN]]){
    unchanged(state,()=>assert.equal(placeShard(state,piece,slot),false));
  }
  for(let i=0;i<6;i++)assert.ok(placeShard(state,i,i));
  assert.equal(new Set(state.slice(0,6)).size,6);
  assert.equal(validPuzzle(1,state),true);
  assert.equal(puzzleComplete(1,state),false);
  const facing=state.slice(6);
  for(let i=6;i<12;i++)for(let turn=0;turn<4;turn++)assert.ok(turnSetting(state,i));
  assert.deepEqual(state.slice(6),facing);
  for(const [i,target] of fixtures.mosaics.entries())turnTo(state,i+6,target);
  assert.equal(puzzleComplete(1,state),true);
  for(let i=0;i<6;i++){
    const wrong=[...state];
    turnSetting(wrong,i+6);
    assert.equal(puzzleComplete(1,wrong),false);
    placeShard(wrong,i,-1);
    assert.equal(puzzleComplete(1,wrong),false);
  }
});

test('the written score and gate objects independently describe their answers',()=>{
  const hint=sites[2].hints[2];
  const written=hint.slice(0,hint.indexOf('.')).match(/\b[A-G]\b/g);
  assert.deepEqual(phrase.map(index=>notes[index]),written);
  const names=sites[3].objects.map(object=>glyphNames.findIndex(name=>new RegExp(`\\b${name}\\b`).test(object.detail)));
  assert.deepEqual(names,fixtures.gates);
  assert.equal(puzzleComplete(2,written.map(note=>notes.indexOf(note))),true);
  assert.equal(puzzleComplete(3,names),true);
});

for (const [site,answer] of [[2,phrase],[3,fixtures.gates]]){
  test(`site ${site+1} rejects wrong, incomplete and extra entries and supports undo and reset`,()=>{
    const game=fresh(), state=game.puzzles[site];
    assert.deepEqual(state,[]);
    const wrong=[answer[1],answer[0],...answer.slice(2)];
    wrong.forEach(symbol=>assert.equal(enterSymbol(site,state,symbol),'added'));
    assert.equal(puzzleComplete(site,state),false);
    assert.equal(puzzleComplete(site,answer.slice(0,-1)),false);
    assert.equal(puzzleComplete(site,[...answer,0]),false);
    const wrongElement=[...answer];wrongElement[0]=(answer[0]+1)%5;
    assert.equal(puzzleComplete(site,wrongElement),false);
    unchanged(state,()=>assert.equal(enterSymbol(site,state,0),'full'));
    undoSymbol(site,state);
    assert.deepEqual(state,wrong.slice(0,-1));
    for(const value of [-1,5,NaN,3.5])unchanged(state,()=>assert.equal(enterSymbol(site,state,value),'invalid'));
    assert.ok(resetPuzzle(game,site));
    assert.deepEqual(game.puzzles[site],[]);
    undoSymbol(site,game.puzzles[site]);
    assert.deepEqual(game.puzzles[site],[]);
  });
}

test('the stained-glass clues specify more than symmetry and each wrong cell rejects completion',()=>{
  const symmetricButWrong=Array(9).fill(0);
  assert.equal(puzzleComplete(5,symmetricButWrong),false);
  const solved=fixtures.panes;
  const symbols=['Drop','Moon','Sprig','Star'];
  const clue=sites[5].hints[2];
  const rows=clue.match(/(?:Drop|Moon|Sprig|Star)/g);
  assert.deepEqual(solved.slice(0,3).map(n=>symbols[n]),rows.slice(0,3));
  assert.deepEqual(solved.slice(3,6).map(n=>symbols[n]),rows.slice(3,6));
  assert.deepEqual(solved.slice(6).map(n=>symbols[n]),rows.slice(0,3));
  assert.equal(puzzleComplete(5,solved),true);
  for(let i=0;i<9;i++){
    const wrong=[...solved];
    assert.equal(turnSetting(wrong,i),true);
    assert.equal(puzzleComplete(5,wrong),false);
    assert.equal(solved[i],solved[Math.floor(i/3)*3+2-i%3]);
    assert.equal(solved[i],solved[(2-Math.floor(i/3))*3+i%3]);
  }
  const game=fresh();
  game.puzzles[5]=[...solved];
  assert.ok(resetPuzzle(game,5));
  assert.deepEqual(game.puzzles[5],beginnings[5]);
  assert.equal(puzzleComplete(5,game.puzzles[5]),false);
});

function storage(t,raw){
  let stored=raw;
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem(name){assert.equal(name,key);return stored;},
    setItem(name,value){assert.equal(name,key);stored=value;},
  }});
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,'localStorage',prior);
    else delete globalThis.localStorage;
  });
  return value=>{stored=value;};
}

test('the historical save round-trips valid partial states for all seven sites',t=>{
  const game=fresh({sound:false,music:false,volume:.34,calm:true});
  game.started=true;
  game.location=3;
  game.found[4]=true;game.visited[4]=true;
  game.seen[3]=[0,4];game.visited[3]=true;
  for(const site of [0,4,5,6])turnSetting(game.puzzles[site],0);
  placeShard(game.puzzles[1],0,2);
  turnSetting(game.puzzles[1],6);
  enterSymbol(2,game.puzzles[2],phrase[0]);
  enterSymbol(3,game.puzzles[3],fixtures.gates[0]);
  storage(t,JSON.stringify(game));
  const loaded=loadProgress();
  assert.deepEqual(loaded,game);
  turnSetting(loaded.puzzles[6],1);
  persist(loaded);
  assert.deepEqual(loadProgress(),loaded);
});

test('malformed saves reset only invalid puzzle states and cannot claim an incomplete ending',t=>{
  const game=fresh();
  const bad=[
    Array(16).fill(4),[0,0,-1,-1,-1,-1,1,3,2,0,3,1],[9],Array(6).fill(0),
    [0,null,0],Array(9).fill(-1),[0,0,0,1.5],
  ];
  const replace=storage(t,'not JSON');
  assert.deepEqual(loadProgress(),fresh());
  for(const [site,state] of bad.entries()){
    const partial=structuredClone(game);
    placeShard(partial.puzzles[1],0,4);
    enterSymbol(3,partial.puzzles[3],0);
    partial.puzzles[site]=state;
    partial.found[0]=true;
    partial.ending=true;
    partial.location=8;
    partial.seen[3]=[1,1,-1,6];
    replace(JSON.stringify(partial));
    const restored=loadProgress();
    assert.deepEqual(restored.puzzles[site],beginnings[site]);
    restored.puzzles.forEach((entry,i)=>{if(i!==site)assert.deepEqual(entry,partial.puzzles[i]);});
    assert.equal(restored.ending,false);
    assert.equal(restored.location,-1);
    assert.equal(restored.visited[0],true);
    assert.deepEqual(restored.seen[3],[1]);
    restored.puzzles.forEach((entry,i)=>assert.equal(validPuzzle(i,entry),true));
  }
  const wrongRotation=[0,1,2,3,4,5,4,0,1,2,3,0];
  assert.equal(validPuzzle(1,wrongRotation),false);
  assert.equal(validPuzzle(0,Array(16)),false);
  replace(JSON.stringify({found:Array(7).fill(true),started:true,ending:true}));
  assert.equal(loadProgress().ending,true);
});

test('reset and replay preserve collected lights and unrelated puzzles or observations',()=>{
  const game=fresh();
  game.puzzles[1]=[...solvedStates[1]];
  game.puzzles[3]=[0,1];
  game.visited[1]=true;
  game.seen[1]=[0,2];
  assert.ok(collectLight(game,1));
  assert.ok(resetPuzzle(game,1));
  assert.equal(puzzleComplete(1,game.puzzles[1]),false);
  assert.deepEqual(game.puzzles[1],beginnings[1]);
  assert.notEqual(game.puzzles[1],beginnings[1]);
  assert.deepEqual(game.puzzles[3],[0,1]);
  assert.deepEqual(game.seen[1],[0,2]);
  assert.equal(game.found[1],true);
  assert.equal(game.visited[1],true);
  for(const invalid of [-1,7,NaN,2.5]){
    unchanged(game,()=>assert.equal(collectLight(game,invalid),false));
    unchanged(game,()=>assert.equal(resetPuzzle(game,invalid),false));
  }
});

function* orders(rest,path=[]){
  if(rest.length===0)yield path;
  for(const [i,value] of rest.entries())yield* orders(rest.filter((_,j)=>j!==i),[...path,value]);
}

test('all 5040 completion orders permit the ending only on the seventh unique light',()=>{
  let count=0;
  for(const order of orders([0,1,2,3,4,5,6])){
    const progress=fresh(), expected=Array(7).fill(false);
    assert.equal(readyToEnd(progress),false);
    order.forEach((site,i)=>{
      assert.equal(collectLight(progress,site),true);
      expected[site]=true;
      assert.deepEqual(progress.found,expected);
      assert.equal(collectLight(progress,site),false);
      assert.equal(readyToEnd(progress),i===6);
    });
    count++;
  }
  assert.equal(count,5040);
});

function mount(site,state,options={}){
  const captures=new Set();
  const classes=new Set();
  const snapClass={add:name=>classes.add(name),remove:name=>classes.delete(name)};
  const slot={dataset:{slot:'2'},getBoundingClientRect:()=>({left:35,top:35,width:30,height:30}),classList:snapClass};
  const host={querySelector:key=>key==='.snap'||key.startsWith('[data-score')?{classList:snapClass}:null,
    querySelectorAll:()=>[slot],setPointerCapture:id=>captures.add(id),
    hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)};
  let saves=0, solves=0;
  const dispose=mountPuzzle(host,site,{state,save:()=>{saves++;},solve:()=>{solves++;options.onSolve?.();},
    audio:options.audio??{note(){}}});
  const click=command=>host.onclick?.({target:{closest:()=>({dataset:{do:command}})}});
  const pointer={pointerId:1,clientX:0,clientY:0,target:{closest:()=>({dataset:{piece:'0'}})}};
  const move={...pointer,clientX:50,clientY:50};
  return {host,click,pointer,move,captures,classes,dispose,counts:()=>[saves,solves]};
}

test('drag and selection place the same mosaic piece and remounts apply just one action',()=>{
  const dragged=[...beginnings[1]], clicked=[...dragged];
  const a=mount(1,dragged), b=mount(1,clicked);
  a.host.onpointerdown(a.pointer);
  a.host.onpointermove(a.move);
  assert.ok(a.captures.has(1));
  a.host.onpointerup(a.move);
  b.click('piece-0');
  b.click('slot-2');
  assert.deepEqual(dragged,clicked);
  assert.equal(dragged[0],2);
  assert.equal(a.captures.size,0);
  a.dispose();
  b.dispose();
  // Reopening retains the saved array but starts a fresh selection and a single handler.
  const reopened=mount(1,dragged), facing=dragged[6];
  reopened.click('rotate');
  assert.equal(dragged[6],(facing+1)%4);
  assert.deepEqual(reopened.counts(),[1,0]);
  reopened.dispose();
});

test('disposing a captured mosaic drag releases capture and ignores subsequent pointer events',()=>{
  const state=[...beginnings[1]];
  const ui=mount(1,state);
  ui.host.onpointerdown(ui.pointer);
  ui.host.onpointermove(ui.move);
  assert.ok(ui.captures.has(1));
  assert.ok(ui.classes.has('snap'));
  // An unrelated pointer must not replace the drag that owns capture.
  ui.host.onpointerdown({...ui.pointer,pointerId:2});
  ui.dispose();
  ui.dispose();
  ui.host.onpointerup?.(ui.move);
  assert.equal(ui.captures.size,0);
  assert.equal(ui.classes.has('snap'),false);
  assert.deepEqual(state,beginnings[1]);
  assert.deepEqual(ui.counts(),[0,0]);
  for(const handler of ['onclick','onpointerdown','onpointermove','onpointerup','onpointercancel','onlostpointercapture']){
    assert.equal(ui.host[handler],null);
  }
});

test('phrase preview cancels its pending callbacks on replacement and disposal',t=>{
  const previous=globalThis.window;
  const timers=new Map();
  let next=0;
  globalThis.window={setTimeout(fn){timers.set(++next,fn);return next;},clearTimeout(id){timers.delete(id);}};
  t.after(()=>{if(previous===undefined)delete globalThis.window;else globalThis.window=previous;});
  const observed=[];
  const ui=mount(2,[],{audio:{note:value=>observed.push(value)}});
  ui.click('listen');
  const first=[...timers.keys()][0];
  ui.click('listen');
  assert.equal(timers.size,1);
  assert.equal(timers.has(first),false);
  ui.dispose();
  assert.equal(timers.size,0);
  assert.equal(observed.length,2);
});

test('the visible score can finish the mounted puzzle with its real audio adapter disabled',t=>{
  const previous=globalThis.window;
  let audioStarts=0;
  globalThis.window={};
  Object.defineProperty(globalThis.window,'AudioContext',{get(){audioStarts++;throw Error('audio should stay off');}});
  t.after(()=>{if(previous===undefined)delete globalThis.window;else globalThis.window=previous;});
  const state=[];
  const audio=new WinterAudio(fresh().settings);
  const ui=mount(2,state,{audio,onSolve:()=>ui.dispose()});
  audio.unlock();
  ui.click('check');
  assert.match(ui.host.innerHTML,/empty places/);
  const score=[...ui.host.innerHTML.matchAll(/data-score="\d+"><i><\/i><b>([A-G])<\/b>/g)].map(match=>match[1]);
  for(const note of score)ui.click('note-'+notes.indexOf(note));
  assert.equal(ui.counts()[1],0);
  ui.click('check');
  ui.click('check');
  assert.equal(audioStarts,0);
  assert.equal(ui.counts()[1],1);
  assert.deepEqual(state,phrase);
});
