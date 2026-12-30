import './style.css';
import { cityReference, osmReference, routeReference, sites } from './places';
import { collectLight, fresh, loadProgress, persist, readyToEnd, resetPuzzle } from './save';
import { WinterWorld } from './world';
import { WinterAudio } from './audio';

const app=document.querySelector<HTMLElement>('#app');
if(!app) throw new Error('Missing game root');
let progress=loadProgress();
const audio=new WinterAudio(progress.settings);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let view:'title'|'map'|'scene'|'ending'='title';
let current=-1;
let hint=0;
let cancelPuzzle:(()=>void)|undefined;
let transition:number|undefined;
let endingTimer:number|undefined;
let rewardTimer:number|undefined;
let puzzleMount=0;
let replaying=false;
let lastLight=-1;

const lantern='<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M9 5V3a3 3 0 0 1 6 0v2m-8 1h10l4 4H3zm-4 4h16l-2 14H7zM7 25h10M12 12v9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path class="lantern-flame" d="M12 13c-4 4-2 7 0 7 3 0 3-4 0-7Z" fill="currentColor"/></svg>';
const diamond='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1c.7 6.8 3.2 9.3 11 11-7.8 1.7-10.3 4.2-11 11C11 16.2 8.5 13.7 1 12 8.5 10.3 11 7.8 12 1Z" fill="currentColor"/></svg>';
const book='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-3-3-6-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-4-1-7-1-10 2Zm0 0v15" fill="none" stroke="currentColor" stroke-width="1.35"/></svg>';
const speaker='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m2-11a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>';
const day = '<span class="overline"><i></i> KRAKÓW · WINTER’S EVE <i></i></span>';
const count=()=>progress.found.filter(Boolean).length;
const save=()=>persist(progress);
const calm=()=>progress.settings.calm||reduced.matches;
const html=(button:string,action:string,extra='')=>`<button type="button" class="button ${extra}" data-action="${action}">${button}</button>`;
const escapeText=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

app.innerHTML=`
  <div class="game" data-view="title">
    <header class="gamebar">
      <button class="wordmark" type="button" data-action="home" aria-label="Opening screen" title="Opening screen">${lantern}<span>The Seven Lights</span></button>
      <div class="light-counter" role="status" aria-label="Collected lights"></div>
      <nav aria-label="Game controls">
        <button class="top-action" data-action="journal" aria-label="Journal">${book}<span>Journal</span></button>
        <button class="top-action sound-control" data-action="settings" aria-label="Sound and movement">${speaker}<span>Sound</span></button>
      </nav>
    </header>
    <div class="gameplay" id="gameplay" tabindex="-1">
      <div class="world-stage" aria-label="Illustrated map of Kraków. Drag to move, scroll or pinch to zoom. Arrow keys pan, plus and minus zoom." tabindex="0">
        <canvas aria-hidden="true"></canvas>
        <div class="map-markers" aria-label="Landmarks">${sites.map((site,i)=>`<button type="button" class="map-marker" data-site="${i}" aria-label="Visit ${site.name}" style="--local:${site.color}">${lantern}<span>${site.name}</span></button>`).join('')}</div>
      </div>
      <div class="cover-shade" aria-hidden="true"></div>
      <section class="opening" aria-labelledby="opening-title"></section>
      <div class="map-hud" hidden>
        <div class="map-caption"><span class="overline">THE OLD CITY</span><p>Follow the lanterns.</p>
          <button type="button" class="map-names" data-action="street-names" aria-pressed="false">Street names</button>
          <a class="map-credit" href="${osmReference}" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>
        </div>
        <div class="map-tools" aria-label="Map controls">
          <button type="button" data-action="zoom-out" aria-label="Zoom out">−</button>
          <button type="button" data-action="overview" aria-label="Return to overview" title="Overview"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m12 7 5 5-5 5-5-5Z" fill="none" stroke="currentColor" stroke-width="1.3"/></svg><span>Overview</span></button>
          <button type="button" data-action="zoom-in" aria-label="Zoom in">+</button>
        </div>
      </div>
      <div class="scene" hidden></div>
      <div class="ending" hidden></div>
      <p class="sr-only" aria-live="polite" id="announcement"></p>
    </div>
    <dialog id="game-dialog"></dialog>
  </div>`;
const game=app.querySelector<HTMLElement>('.game')!;
const area=app.querySelector<HTMLElement>('.world-stage')!;
const canvas=area.querySelector('canvas')!;
const world=new WinterWorld(canvas,area);
const opening=app.querySelector<HTMLElement>('.opening')!;
const mapHud=app.querySelector<HTMLElement>('.map-hud')!;
const markers=app.querySelector<HTMLElement>('.map-markers')!;
const markerButtons=[...app.querySelectorAll<HTMLButtonElement>('.map-marker')];
const scene=app.querySelector<HTMLElement>('.scene')!;
const ending=app.querySelector<HTMLElement>('.ending')!;
const dialog=app.querySelector<HTMLDialogElement>('#game-dialog')!;
const indicator=app.querySelector<HTMLElement>('.light-counter')!;
const announcement=app.querySelector<HTMLElement>('#announcement')!;
const gameplay=app.querySelector<HTMLElement>('#gameplay')!;
const soundButton=app.querySelector('.sound-control')!;
world.markers(markerButtons);

function sync() {
  game.classList.toggle('calm',calm());
  world.calm=calm();
  world.found=progress.found;
  indicator.innerHTML=`<span class="light-dots">${sites.map((site,i)=>`<span title="Light of ${site.light}" class="${progress.found[i]?'lit':''}">${diamond}</span>`).join('')}</span><span class="light-number">${count()} / 7</span>`;
  indicator.setAttribute('aria-label',`${count()} of 7 lights restored`);
  markerButtons.forEach((button,i)=>button.classList.toggle('lit',progress.found[i]===true));
  soundButton.classList.toggle('enabled',progress.settings.sound||progress.settings.music);
  world.update();
}
function chooseView(next:typeof view) {
  view=next;
  game.dataset.view=next;
  opening.hidden=next!=='title';
  mapHud.hidden=next!=='map';
  markers.hidden=next!=='map';
  scene.hidden=next!=='scene';
  ending.hidden=next!=='ending';
  area.classList.toggle('interactive',next==='map');
  area.tabIndex=next==='map'?0:-1;
  area.setAttribute('aria-hidden',String(next==='scene'));
  world.active=next!=='scene';
  audio.ambience(next==='scene'?current:-1);
  sync();
}
function stopTransition() {
  clearTimeout(transition);
  clearTimeout(endingTimer);
  clearTimeout(rewardTimer);
  game.classList.remove('travelling');
}
function stopPuzzle() {
  puzzleMount++;
  cancelPuzzle?.();
  cancelPuzzle=undefined;
}
function showTitle() {
  stopTransition();
  stopPuzzle();
  world.finale(-1);
  chooseView('title');
  world.title();
  opening.innerHTML=`
    <div class="cover-copy">
      ${day}
      <h1>The Seven<br>Lights of <em>Kraków</em></h1>
      <p class="subtitle">A Winter’s Tale</p>
      <p class="opening-story">On winter’s eve, seven lights have fallen silent. Follow the lanterns through the old city and bring them home.</p>
      <div class="opening-buttons">${progress.started
        ? html('Continue journey <span aria-hidden="true">→</span>','continue','primary') + html('New journey','restart','quiet')
        : html('Begin journey <span aria-hidden="true">→</span>','begin','primary')}</div>
    </div>
    <div class="cover-credit"><span>AN ILLUSTRATED WINTER ADVENTURE</span><button type="button" data-action="credits">Credits &amp; history</button></div>`;
}
function showMap() {
  const returningFromEnding=view==='ending';
  stopTransition();
  stopPuzzle();
  current=-1;
  progress.location=-1;
  save();
  world.finale(-1);
  chooseView('map');
  if(returningFromEnding) world.overview(calm());
  else world.explore();
  world.update();
  mapHud.querySelector('.map-caption p')!.textContent=readyToEnd(progress)?'Kraków is alight.':'Follow the lanterns.';
  const old=mapHud.querySelector('.map-ending');
  if(old) old.remove();
  if(readyToEnd(progress)) mapHud.insertAdjacentHTML('beforeend',`<div class="map-ending">${html('Winter postcard','postcard','primary')}${html('Replay ending','ending','quiet')}</div>`);
  area.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function visit(index:number,fromMap=false) {
  const site=sites[index];
  if(!site) return;
  stopTransition();
  if(dialog.open) dialog.close();
  if(fromMap && view==='map' && !calm()){
    world.focus(index);
    game.classList.add('travelling');
    transition=window.setTimeout(()=>showScene(index),430);
  } else showScene(index);
}
function lightLabel(light:string) {return light==='The Crown'||light==='The Vistula'?'Light of '+light.toLowerCase().replace('crown','Crown').replace('vistula','Vistula'):'Light of '+light;}
function showScene(index:number,reset=false) {
  stopTransition();
  stopPuzzle();
  current=index;
  replaying=reset;
  hint=0;
  progress.started=true;
  progress.location=index;
  progress.visited[index]=true;
  save();
  const site=sites[index]!;
  chooseView('scene');
  scene.classList.toggle('restored',progress.found[index]===true);
  scene.style.setProperty('--scene-gold',site.color);
  scene.innerHTML=`
    <div class="scene-navigation"><button type="button" class="return-link" data-action="map">← <span>Return to the city</span></button><span class="overline">${String(index+1).padStart(2,'0')} / 07</span></div>
    <div class="scene-heading"><p class="overline">${lightLabel(site.light)}</p><h1>${site.name}</h1><p>${site.prompt}</p></div>
    <div class="scene-layout">
      <div class="scene-picture">
        <figure class="scene-art">
          <img src="./art/${site.art}.webp" alt="Painted winter close-up of ${site.name}">
          <span class="scene-filter" aria-hidden="true"></span>
          <div class="scene-effects" data-effect="${site.id}" aria-hidden="true"></div>
          <span class="candle c1" aria-hidden="true"></span><span class="candle c2" aria-hidden="true"></span>
          ${site.objects.map((item,i)=>`<button type="button" class="inspect ${progress.seen[index]!.includes(i)?'seen':''}" style="--x:${item.x}%;--y:${item.y}%" data-inspect="${i}" aria-label="Inspect ${escapeText(item.name)}">${diamond}<span>${item.name}</span></button>`).join('')}
        </figure>
        <div class="object-list" aria-label="Objects to inspect">${site.objects.map((item,i)=>`<button type="button" data-inspect="${i}" class="${progress.seen[index]!.includes(i)?'seen':''}">${item.name}</button>`).join('')}</div>
        <p class="observation" role="status"><span>Inspection</span> Choose a small light in the scene to look closer.</p>
        <details class="historical"><summary>Historical note</summary><p>${site.note}</p><a href="${site.source}" target="_blank" rel="noopener noreferrer">Read the source ↗</a></details>
      </div>
      <section class="workbench" aria-label="${lightLabel(site.light)} puzzle">
        <div class="bench-title"><span>${lantern}</span><h2>${['The lantern garland','The amber rosette','The winter call','The winter manuscript','The brass watch','The royal window','The river lantern'][index]}</h2></div>
        <div class="puzzle-host" data-puzzle="${site.id}"></div>
        <div class="reward" role="status" hidden></div>
        <div class="bench-actions"><button type="button" data-action="hint">Hint</button><button type="button" data-action="reset-puzzle">${progress.found[index]?'Replay puzzle':'Reset puzzle'}</button></div>
        <p class="hint" role="status" hidden></p>
      </section>
    </div>`;
  mount(index);
  window.scrollTo(0,0);
  scene.querySelector<HTMLButtonElement>('.return-link')?.focus({preventScroll:true});
}
async function mount(index:number) {
  if(progress.found[index] && !replaying){showReward(index,false);return;}
  const number=++puzzleMount;
  const {mountPuzzle}=await import('./puzzles');
  if(number!==puzzleMount || view!=='scene' || current!==index) return;
  const host=scene.querySelector<HTMLElement>('.puzzle-host');
  if(host) cancelPuzzle=mountPuzzle(host,index,{state:progress.puzzles[index]!,save,solve:()=>collect(index),audio});
}
function inspect(index:number) {
  const site=sites[current];
  const object=site?.objects[index];
  if(!object) return;
  const seen=progress.seen[current]!;
  if(!seen.includes(index)) seen.push(index);
  save();
  scene.querySelectorAll(`[data-inspect="${index}"]`).forEach(node=>node.classList.add('seen'));
  scene.querySelector('.observation')!.innerHTML=`<span>${object.name}</span> ${object.detail}`;
  if(progress.settings.sound) audio.note(0);
}
function showReward(index:number, justCollected:boolean) {
  const site=sites[index]!;
  const reward=scene.querySelector<HTMLElement>('.reward');
  const puzzle=scene.querySelector<HTMLElement>('.puzzle-host');
  if(!reward || !puzzle) return;
  stopPuzzle();
  puzzle.hidden=true;
  reward.hidden=false;
  scene.classList.add('restored');
  reward.innerHTML=`<div class="reward-star">${diamond}</div><p class="overline">${justCollected?'LIGHT RESTORED':'LIGHT IN YOUR JOURNAL'}</p><h3>${lightLabel(site.light)}</h3><p>${site.restored}</p>${html(readyToEnd(progress)?'Watch the city awaken':'Return to the city →',readyToEnd(progress)?'ending':'map','primary')}`;
  const button=scene.querySelector('[data-action="reset-puzzle"]');
  if(button) button.textContent='Replay puzzle';
  if(justCollected) reward.querySelector<HTMLElement>('button')?.focus({preventScroll:true});
}
function collect(index:number) {
  const newlyCollected=collectLight(progress,index);
  replaying=false;
  lastLight=index;
  save();
  if(newlyCollected) {
    audio.discovery();
    announcement.textContent=`${lightLabel(sites[index]!.light)} collected. ${count()} of 7.`;
  }
  sync();
  showReward(index,newlyCollected);
  if(readyToEnd(progress) && newlyCollected && !progress.ending) rewardTimer=window.setTimeout(beginEnding,2200);
}
function beginEnding() {
  if(!readyToEnd(progress)) return;
  stopTransition();
  stopPuzzle();
  if(dialog.open) dialog.close();
  chooseView('ending');
  ending.dataset.phase='sequence';
  world.overview();
  world.finale(performance.now(),lastLight);
  ending.innerHTML=`<div class="ending-scene"><p class="overline">THE OLD CITY AWAKENS</p>${html('Skip sequence','skip-ending','quiet')}</div>`;
  audio.finish();
  if(calm()) finishEnding();
  else {
    endingTimer=window.setTimeout(finishEnding,20500);
    window.scrollTo(0,0);
  }
  if(lastLight>=0) announcement.textContent=`The ${sites[lastLight]!.light} light has reawakened the city.`;
}
function finishEnding() {
  clearTimeout(endingTimer);
  world.finale(-1);
  world.epilogue();
  ending.dataset.phase='epilogue';
  progress.ending=true;
  save();
  ending.innerHTML=`<div class="ending-card">
    <p class="overline">EPILOGUE · THE WINTER CITY</p>
    <h1>Wesołych Świąt</h1><p>Seven lights restored.<br>And once again, Kraków remembers its winter magic.</p>
    <div class="ending-buttons">${html('Save a winter postcard','postcard','primary')}${html('Return to the city','map','quiet')}${html('Replay ending','ending','quiet')}${html('New journey','restart','quiet')}</div>
  </div>`;
  ending.querySelector<HTMLButtonElement>('button')?.focus();
}
function panel(title:string,body:string) {
  dialog.innerHTML=`<div class="dialog-top"><span class="overline">THE WINTER JOURNEY</span><form method="dialog"><button class="dialog-close" aria-label="Close dialog">×</button></form></div><h2>${title}</h2>${body}`;
  if(!dialog.open) dialog.showModal();
}
function journal() {
  panel('The lantern journal',`<p class="dialog-lede">${count()} of seven lights restored. Open any place to return to its scene.</p><div class="journal-list">${sites.map((site,i)=>`
    <div class="journal-entry ${progress.found[i]?'lit':''}">
    <button type="button" class="journal-place" data-site="${i}">${lantern}<span><b>${site.name}</b><small>${lightLabel(site.light)} · ${progress.found[i]?'Restored':progress.visited[i]?'Unfinished':'Unvisited'}</small></span><i aria-hidden="true">↗</i></button>
    ${progress.visited[i]?`<details><summary>Journal notes</summary><p>${site.note} <a href="${site.source}" target="_blank" rel="noopener noreferrer">Source ↗</a></p>${progress.seen[i]!.map(n=>`<p><b>${site.objects[n]!.name}.</b> ${site.objects[n]!.detail}</p>`).join('')}</details>`:''}</div>`).join('')}</div>
    <div class="dialog-actions">${html('Credits & history','credits','quiet')}${readyToEnd(progress)?html('Save postcard','postcard','primary'):''}</div>`);
}
function settings() {
  panel('Sound & movement',`<p class="dialog-lede">Every puzzle works in silence.</p><div class="settings">
    <label><span>Sound effects</span><input type="checkbox" name="sound" ${progress.settings.sound?'checked':''}></label>
    <label><span>Winter music</span><input type="checkbox" name="music" ${progress.settings.music?'checked':''}></label>
    <label><span>Volume</span><input type="range" min="0" max="100" value="${Math.round(progress.settings.volume*100)}" name="volume"></label>
    <label><span>Still illustrations</span><input type="checkbox" name="calm" ${progress.settings.calm?'checked':''}></label>
    </div>`);
}
function credits() {
  panel('The city and the story',`<p class="dialog-lede">The seven lights, symbols, and puzzles are original fiction. The city follows Kraków’s historic Royal Route in a hand-illustrated view, with the Grodzka Street blocks separating Rynek Główny from Wawel Hill.</p>
    <ul class="credit-list"><li><a href="${cityReference}" target="_blank" rel="noopener noreferrer">UNESCO · Historic Centre of Kraków ↗</a></li><li><a href="${routeReference}" target="_blank" rel="noopener noreferrer">Kraków tourism · Old Town map ↗</a></li><li><a href="${osmReference}" target="_blank" rel="noopener noreferrer">Street geography · © OpenStreetMap contributors ↗</a></li>
    ${sites.map(s=>`<li><a href="${s.source}" target="_blank" rel="noopener noreferrer">${s.name} · Historical reference ↗</a></li>`).join('')}</ul>
    <p class="dialog-lede">Original gouache-style illustrations made with OpenAI image generation. Original procedural music and sound. Advent of AI Slop, Day 16.</p>`);
}
async function download() {
  const button=dialog.querySelector<HTMLButtonElement>('[data-action="download"]');
  if(!button) return;
  button.disabled=true;
  const text=dialog.querySelector<HTMLInputElement>('[name="postcard-text"]')?.checked ?? true;
  try {
    const blob=await world.postcard(text);
    if(!blob) throw new Error('No image');
    const address=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=address;
    link.download='seven-lights-krakow-postcard.png';
    link.click();
    window.setTimeout(()=>URL.revokeObjectURL(address),5000);
    announcement.textContent='Winter postcard downloaded.';
  } catch {
    const status=dialog.querySelector('[data-postcard-status]');
    if(status) status.textContent='The postcard could not be saved. Try again.';
  } finally {button.disabled=false;}
}
function postcard() {
  if(!readyToEnd(progress)) return;
  panel('A winter postcard',`<img class="postcard-sample" src="./art/krakow.webp" alt="Painted view of Kraków from the northern walls to the Vistula">
    <p class="dialog-lede">Download the illuminated city as a 2400 × 1600 PNG.</p>
    <label class="postcard-check"><input type="checkbox" name="postcard-text" checked> Include the title and greeting</label>
    <p data-postcard-status role="status"></p><div class="dialog-actions">${html('Download PNG','download','primary')}</div>`);
}

game.addEventListener('click',event=>{
  const button=(event.target as Element).closest<HTMLButtonElement>('button');
  if(!button) return;
  const action=button.dataset.action;
  if(button.dataset.site!==undefined){
    const fromMap=button.classList.contains('map-marker');
    visit(Number(button.dataset.site),fromMap);
  } else if(button.dataset.inspect!==undefined) inspect(Number(button.dataset.inspect));
  else if(action==='home') showTitle();
  else if(action==='begin'||action==='continue'){
    progress.started=true;
    save();
    audio.unlock();
    if(action==='continue' && progress.location>=0) showScene(progress.location);
    else showMap();
  } else if(action==='map') showMap();
  else if(action==='zoom-in') world.zoom(1.27);
  else if(action==='zoom-out') world.zoom(.79);
  else if(action==='overview') world.overview();
  else if(action==='street-names'){
    world.showStreetNames=!world.showStreetNames;
    button.setAttribute('aria-pressed',String(world.showStreetNames));
    world.update();
    if(world.showStreetNames) announcement.textContent='Map labels include Grodzka, Plac Wszystkich Świętych, Saints Peter and Paul, St. Andrew’s Church, Kanonicza, Planty and the Vistula.';
  }
  else if(action==='hint'){
    const site=sites[current];
    if(!site) return;
    const hintNode=scene.querySelector<HTMLElement>('.hint');
    if(!hintNode) return;
    hintNode.hidden=false;
    hintNode.textContent=site.hints[Math.min(hint++,2)]!;
    button.textContent=hint<3?'Another hint':'Hint';
  } else if(action==='reset-puzzle'){
    if(!resetPuzzle(progress,current)) return;
    save();
    showScene(current,true);
  } else if(action==='journal') journal();
  else if(action==='settings') settings();
  else if(action==='credits') credits();
  else if(action==='ending') beginEnding();
  else if(action==='skip-ending') finishEnding();
  else if(action==='postcard') postcard();
  else if(action==='download') void download();
  else if(action==='restart') panel('Begin again?',`<p class="dialog-lede">This clears the lights, discoveries and puzzles saved in this browser.</p><div class="dialog-actions"><form method="dialog"><button class="button quiet">Keep this journey</button></form>${html('Start a new journey','confirm-restart','primary')}</div>`);
  else if(action==='confirm-restart'){
    dialog.close();
    progress=fresh(progress.settings);
    lastLight=-1;
    save();
    showTitle();
  }
});
dialog.addEventListener('input',event=>{
  const input=event.target;
  if(!(input instanceof HTMLInputElement)) return;
  const settings=progress.settings;
  if(input.name==='sound') settings.sound=input.checked;
  else if(input.name==='music') settings.music=input.checked;
  else if(input.name==='calm') settings.calm=input.checked;
  else if(input.name==='volume') settings.volume=input.valueAsNumber/100;
  else return;
  audio.unlock();
  audio.apply();
  save();
  sync();
});
reduced.addEventListener('change',()=>sync());
document.querySelector('.skip')?.addEventListener('click',event=>{event.preventDefault();gameplay.focus();});
showTitle();
