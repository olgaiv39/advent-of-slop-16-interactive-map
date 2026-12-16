const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');

const subpath = '/advent-of-slop-16-interactive-map/';
const local = 'http://127.0.0.1:4173' + subpath;
const base = process.env.LIVE_URL || local;
const sizes = [[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[430,932],[390,844],[375,667],[844,390]];
const names = ['Rynek Główny','Sukiennice','Bazylika Mariacka','Brama Floriańska','Barbakan','Wawel Royal Castle','Smocza Jama'];
const slugs = ['market','cloth','tower','gate','barbican','castle','den'];
const netInitial = [1,3,2,2,1,1,3,2,3,2,1,1,2,3,1,3];
const mosaicInitial = [1,3,2,0,3,1];
const mosaicTarget = [3,0,1,2,3,0];
const glassTarget = [0,1,0,2,3,2,0,1,0];
const glassInitial = [2,0,3,0,1,2,0,3,2];
const key = 'krakow-seven-lights-v1';
const empty = [];
const logFailures = [];
let finalSave;

async function session(browser,width,height,options={}) {
  const handheld = width < 500 || height < 500;
  const context = await browser.newContext({
    viewport:{width,height}, hasTouch:handheld, isMobile:width < 500,
    reducedMotion:options.animated?'no-preference':'reduce', acceptDownloads:true,
  });
  await context.addInitScript(() => {
    window.audioStarts=0;
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...rest) {
      if(this.canvas.closest?.('.world-stage') && image instanceof HTMLCanvasElement &&
          image.width===1024 && image.height===1536) {
        const transform=this.getTransform();
        window.cityFrame={left:transform.e,top:transform.f,scale:transform.a,verticalScale:transform.d,
          width:this.canvas.width,height:this.canvas.height};
      }
      return draw.call(this,image,...rest);
    };
    const Original=window.AudioContext;
    if(Original) window.AudioContext=class extends Original{
      constructor(...args){super(...args);window.audioStarts++;}
    };
  });
  const page=await context.newPage();
  page.setDefaultTimeout(7500);
  page.setDefaultNavigationTimeout(16000);
  page.on('pageerror',error=>logFailures.push(error.message));
  page.on('console',message=>{if(message.type()==='error') logFailures.push(message.text());});
  page.on('response',response=>{if(response.status()>=400 && response.url().startsWith(base)) logFailures.push(response.url()+' '+response.status());});
  return {page,context};
}
async function layout(page) {
  const details=await page.evaluate(()=>({
    viewport:document.documentElement.clientWidth, page:document.documentElement.scrollWidth,
    missing:Array.from(document.images).filter(image=>image.complete&&!image.naturalWidth).map(image=>image.src),
  }));
  assert.ok(details.page<=details.viewport, 'Horizontal overflow: '+JSON.stringify(details));
  assert.deepEqual(details.missing,[]);
}
async function shot(page,name) {
  await layout(page);
  await page.evaluate(()=>{
    const active=document.activeElement;
    (active?.shadowRoot?.activeElement??active)?.blur();
  });
  await page.screenshot({path:'qa-output/'+name+'.jpg',type:'jpeg',quality:81,animations:'disabled'});
}
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const doAction=(page,action)=>page.locator(`[data-do="${action}"]`).click();
async function saveData(page) {return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);}
async function waitMap(page) {await page.locator('.game[data-view="map"]').waitFor();}
async function checkFraming(page,view,fullWidth) {
  await page.waitForFunction(({view,fullWidth})=>{
    const f=window.cityFrame;
    if(!f || document.querySelector('.game')?.dataset.view!==view) return false;
    const fills=f.left<=1 && f.top<=1 && f.left+1024*f.scale>=f.width-2 && f.top+1536*f.verticalScale>=f.height-2;
    return f.scale>0 && Math.abs(f.scale-f.verticalScale)<.00001 && (!fullWidth || fills);
  },{view,fullWidth});
  const f=await page.evaluate(()=>window.cityFrame);
  if(view==='title'&&fullWidth) {
    const top=-f.top/(1536*f.verticalScale);
    const bottom=(f.height-f.top)/(1536*f.verticalScale);
    assert.ok(top>=.115 && top<=.182 && bottom>.31,'Opening keeps the Main Square and tower precinct in view: '+JSON.stringify({top,bottom}));
  }
}
async function checkRiverFrame(page) {
  await checkFraming(page,'ending',true);
  await page.waitForFunction(()=>{
    const f=window.cityFrame;
    return Math.abs(f.top+1536*f.verticalScale-f.height)<2;
  });
  const f=await page.evaluate(()=>window.cityFrame);
  assert.ok(f.top+.824*1536*f.verticalScale>0 && f.top+.928*1536*f.verticalScale<f.height);
}
async function verifyPostcardImage(page,file) {
  const {pathToFileURL}=require('node:url');
  const {resolve}=require('node:path');
  await page.goto(pathToFileURL(resolve(file)).href);
  assert.deepEqual(await page.locator('img').evaluate(async image=>{
    await image.decode();
    return [image.naturalWidth,image.naturalHeight];
  }),[2400,1600]);
}

async function checkOverview(page) {
  await button(page,'Return to overview').click();
  await page.waitForFunction(()=>{
    const markers=[...document.querySelectorAll('.map-marker')];
    return markers.length===7 && markers.every(node=>!node.hidden);
  });
  const position=await page.locator('.map-marker').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().y));
  const relativeSeparation=(position[5]-position[1])/(position[6]-position[4]);
  assert.ok(relativeSeparation>.55, 'Wawel must lie well south of Sukiennice: '+relativeSeparation);
  assert.equal(await page.locator('.map-marker:visible').count(),7);
}

async function visit(page,site,touch) {
  await button(page,'Journal').click();
  const entry=page.getByRole('dialog').locator(`button[data-site="${site}"]`);
  if(touch) await entry.tap();
  else await entry.click();
  await page.getByRole('heading',{name:names[site],exact:true}).waitFor();
  await page.locator('.puzzle-host > *').first().waitFor();
  await page.locator('.scene-art img').evaluate(image=>image.decode());
}
async function solve(page,index,accent=false) {
  if(index===0){
    for(let i=0;i<16;i++){
      const target=page.locator(`[data-do="tile-${i}"]`);
      for(let j=0;j<(4-netInitial[i])%4;j++){
        if(await page.locator('.reward').isVisible()) return;
        await target.click();
      }
    }
  } else if(index===1){
    if(accent) {
      const shard=await page.locator('.tray-piece[data-piece="0"]').boundingBox();
      const slot=await page.locator('[data-slot="0"]').boundingBox();
      await page.mouse.move(shard.x+shard.width/2,shard.y+shard.height/2);
      await page.mouse.down();
      await page.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2,{steps:10});
      await page.mouse.up();
      assert.equal((await saveData(page)).puzzles[1][0],0);
    }
    for(let i=0;i<6;i++) {
      await doAction(page,'piece-'+i);
      for(let j=0;j<(4+mosaicTarget[i]-mosaicInitial[i])%4;j++) await doAction(page,'rotate');
      if(await page.locator('.reward').isVisible()) return;
      await doAction(page,'slot-'+i);
    }
  } else if(index===2){
    if(accent){
      await doAction(page,'listen');
      await page.locator('.score-note.playing').first().waitFor();
      assert.equal(await page.evaluate(()=>window.audioStarts),0);
      await doAction(page,'note-4');
      await doAction(page,'check');
      assert.match(await page.locator('.puzzle-status').innerText(),/empty/);
      await doAction(page,'undo');
    }
    for(const n of [0,2,3,2,1,3,4]) await doAction(page,'note-'+n);
    await doAction(page,'check');
  } else if(index===3){
    for(const n of [0,1,2,3,4]) await doAction(page,'rune-'+n);
    await doAction(page,'check');
  } else if(index===4){
    for(const [i,n] of [3,1,2].entries()) for(let j=0;j<n;j++) await doAction(page,'gear-'+i);
  } else if(index===5){
    for(let i=0;i<9;i++) for(let j=0;j<(4+glassTarget[i]-glassInitial[i])%4;j++) await doAction(page,'pane-'+i);
  } else {
    for(const [i,n] of [1,1,3,3].entries()) for(let j=0;j<n;j++) await doAction(page,'mirror-'+i);
  }
}
async function ready(page,url=base) {
  const response=await page.goto(url);
  assert.equal(response.status(),200);
  await page.locator('#opening-title,.cover-copy h1').first().waitFor();
  await page.waitForFunction(()=>document.querySelector('.world-stage canvas').width>100);
  await page.waitForFunction(()=>Array.from(performance.getEntriesByType('resource')).some(r=>r.name.includes('krakow.webp')));
}
async function animatedInteraction(browser) {
  const {page,context}=await session(browser,1280,800,{animated:true});
  await ready(page);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'Skip to the game');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'gameplay');
  await page.getByRole('button',{name:/Begin journey/}).click();
  await waitMap(page);
  await button(page,'Zoom in').click();
  await page.waitForTimeout(300);
  const marker=page.locator('[data-site="0"].map-marker');
  const first=await marker.getAttribute('style');
  const region=await page.locator('.world-stage').boundingBox();
  await page.mouse.move(region.x+region.width*.48,region.y+region.height*.2);
  await page.mouse.down();
  await page.mouse.move(region.x+region.width*.57,region.y+region.height*.29,{steps:9});
  await page.mouse.up();
  assert.notEqual(await marker.getAttribute('style'),first);
  await button(page,'Return to overview').click();
  await page.locator('.world-stage').focus();
  await page.keyboard.press('+');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('0');
  await page.waitForTimeout(420);
  await marker.click();
  await page.getByRole('heading',{name:names[0],exact:true}).waitFor();
  await button(page,'Sound and movement').click();
  const settings=page.getByRole('dialog');
  await settings.getByRole('checkbox',{name:'Sound effects'}).check();
  await settings.getByRole('checkbox',{name:'Winter music'}).check();
  assert.equal(await page.evaluate(()=>window.audioStarts),1);
  await settings.getByRole('checkbox',{name:'Winter music'}).uncheck();
  await settings.getByRole('checkbox',{name:'Sound effects'}).uncheck();
  await settings.getByRole('button',{name:'Close dialog'}).click();
  await page.locator('.return-link').click();
  await waitMap(page);
  await page.setViewportSize({width:844,height:390});
  await layout(page);
  await context.close();
}
async function testJourney(browser,width,height) {
  const {page,context}=await session(browser,width,height);
  const screen=width===1440;
  const mobile=width===390;
  await ready(page);
  await checkFraming(page,'title',width>780);
  assert.equal(await page.locator('advent-badge').getAttribute('day'),'16');
  assert.equal(await page.locator('advent-badge').getAttribute('name'),'Interactive map');
  if(screen||mobile) await shot(page,screen?'opening-desktop':'opening-mobile');
  if(screen){
    await page.locator('advent-badge').getByRole('button',{name:'Share'}).click();
    assert.ok(await page.locator('advent-badge').getByRole('link',{name:'Bluesky'}).isVisible());
    await page.keyboard.press('Escape');
    assert.ok(!(await page.locator('advent-badge').getByRole('link',{name:'Bluesky'}).isVisible()));
  }
  await page.getByRole('button',{name:/Begin journey/}).click();
  await waitMap(page);
  await page.locator('.map-marker:visible').first().waitFor();
  await checkOverview(page);
  if(screen||mobile||width===768) await shot(page,screen?'city-initial':mobile?'city-mobile':'city-portrait');
  if(screen) {
    await button(page,'Street names').click();
    assert.equal(await button(page,'Street names').getAttribute('aria-pressed'),'true');
    await shot(page,'city-with-street-names');
    await button(page,'Street names').click();
    assert.equal(await button(page,'Street names').getAttribute('aria-pressed'),'false');
  }
  if(mobile){
    const cdp=await context.newCDPSession(page);
    const rect=await page.locator('.world-stage').boundingBox();
    const x=rect.x+rect.width/2,y=rect.y+rect.height*.42;
    const position=await page.evaluate(()=>{
      const points=[...document.querySelectorAll('.map-marker')].slice(0,2).map(node=>new DOMMatrix(getComputedStyle(node).transform).m41);
      return Math.abs(points[1]-points[0]);
    });
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-34,y,id:1},{x:x+34,y,id:2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-94,y:y-18,id:1},{x:x+94,y:y+18,id:2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForFunction(old=>{
      const points=[...document.querySelectorAll('.map-marker')].slice(0,2).map(node=>parseFloat(node.style.transform.split('(')[1]));
      return Math.abs(points[1]-points[0])>old+12;
    },position);
    await button(page,'Return to overview').click();
  }
  await layout(page);
  const order=width<500?[6,4,0,3,1,5,2]:[0,1,2,3,4,5,6];
  for(const [step,index] of order.entries()){
    console.log(`${width}×${height} solving ${slugs[index]}`);
    await visit(page,index,width<500);
    if(screen||mobile){
      await page.locator('.object-list button').first().click();
      assert.match(await page.locator('.observation').innerText(),/\S/);
      await button(page,'Hint').click();
      await page.locator('.hint').waitFor();
      await button(page,'Another hint').click();
      assert.ok((await page.locator('.hint').innerText()).length>15);
      await layout(page);
    }
    if(screen) await shot(page,'scene-'+slugs[index]);
    if(screen&&index===0){
      await doAction(page,'tile-0');
      assert.notEqual((await saveData(page)).puzzles[0][0],netInitial[0]);
      await page.reload();
      await page.getByRole('button',{name:/Continue journey/}).click();
      await page.locator('[data-do="tile-0"]').waitFor();
      assert.notEqual((await saveData(page)).puzzles[0][0],netInitial[0]);
    }
    if(screen||mobile) {
      await button(page,'Reset puzzle').click();
      await page.locator('.puzzle-host > *').first().waitFor();
    }
    await solve(page,index,screen);
    await page.locator('.reward').waitFor();
    const saved=await saveData(page);
    assert.equal(saved.found.filter(Boolean).length,step+1);
    assert.equal(await page.evaluate(()=>window.audioStarts),0);
    if(step<6){
      await page.locator('.return-link').click();
      await waitMap(page);
      assert.equal(await page.locator('.map-marker.lit').count(),step+1);
      if(screen&&step===2) await shot(page,'city-partial');
    }
  }
  await page.getByRole('button',{name:'Watch the city awaken'}).click({timeout:1800}).catch(()=>{});
  await page.getByRole('heading',{name:'Wesołych Świąt',exact:true}).waitFor();
  assert.equal((await saveData(page)).ending,true);
  if(screen) {
    await checkRiverFrame(page);
    await shot(page,'ending-desktop');
    await button(page,'Save a winter postcard').click();
    const event=page.waitForEvent('download');
    await button(page,'Download PNG').click();
    const download=await event;
    await download.saveAs('qa-output/winter-postcard.png');
    const data=await fs.readFile('qa-output/winter-postcard.png');
    assert.equal(data.subarray(1,4).toString(),'PNG');
    assert.equal(data.readUInt32BE(16),2400);
    assert.equal(data.readUInt32BE(20),1600);
    await page.getByRole('checkbox',{name:'Include the title and greeting'}).uncheck();
    const alternate=page.waitForEvent('download');
    await button(page,'Download PNG').click();
    const alt=await alternate;
    assert.equal(alt.suggestedFilename(),download.suggestedFilename());
    const textFree='qa-output/winter-postcard-text-free.png';
    await alt.saveAs(textFree);
    assert.notEqual((await fs.readFile(textFree)).compare(data),0);
    const viewer=await context.newPage();
    await verifyPostcardImage(viewer,'qa-output/winter-postcard.png');
    await verifyPostcardImage(viewer,textFree);
    await viewer.close();
    console.log('Both downloaded postcards opened in Chromium at 2400 × 1600.');
    await page.getByRole('button',{name:'Close dialog'}).click();
  }
  await page.locator('.ending-card [data-action="map"]').click();
  await waitMap(page);
  assert.equal(await page.locator('.map-marker.lit').count(),7);
  await checkOverview(page);
  if(screen||mobile||width===768) await shot(page,screen?'city-illuminated':mobile?'illuminated-mobile':'illuminated-portrait');
  if(screen) finalSave=await saveData(page);
  if(screen||mobile){
    await page.reload();
    await page.getByRole('button',{name:/Continue journey/}).click();
    await waitMap(page);
    assert.equal(await page.locator('.map-marker.lit').count(),7);
  }
  await button(page,'Replay ending').click();
  await page.getByRole('heading',{name:'Wesołych Świąt',exact:true}).waitFor();
  await button(page,'New journey').click();
  await button(page,'Start a new journey').click();
  await page.getByRole('button',{name:/Begin journey/}).waitFor();
  assert.equal((await saveData(page)).found.filter(Boolean).length,0);
  console.log(`${width}×${height}: all seven solutions, persistence, ending and restart passed.`);
  await context.close();
}
async function liveCinematic(browser) {
  const {page,context}=await session(browser,1440,900,{animated:true});
  await context.addInitScript(key=>{
    localStorage.setItem(key,JSON.stringify({found:Array(7).fill(true),started:true,ending:true,location:-1}));
    window.dragonFrames=[];
    window.royalRoute=[];
    const canvas=CanvasRenderingContext2D.prototype;
    const draw=canvas.drawImage;
    canvas.drawImage=function(image,...rest) {
      if(image instanceof HTMLImageElement && image.src.endsWith('/dragon.webp')) {
        const [left,top,width,height]=rest;
        window.dragonFrames.push({x:left+width/2,y:top+height/2});
      }
      return draw.call(this,image,...rest);
    };
    const line=canvas.lineTo;
    canvas.lineTo=function(x,y){
      if(Math.abs(x-649.216)<.001 && Math.abs(y-784.896)<.001) window.royalRoute.push('Grodzka');
      if(Math.abs(x-559.104)<.001 && Math.abs(y-1190.4)<.001) window.royalRoute.push('Wawel');
      return line.call(this,x,y);
    };
  },key);
  await ready(page);
  await page.getByRole('button',{name:/Continue journey/}).click();
  await waitMap(page);
  await checkOverview(page);
  assert.equal(await page.locator('.map-marker.lit').count(),7);
  await button(page,'Replay ending').click();
  await button(page,'Skip sequence').waitFor();
  await page.waitForFunction(()=>window.dragonFrames.some(frame=>frame.x>630),null,{timeout:22000});
  const flight=await page.evaluate(()=>({frames:window.dragonFrames,route:window.royalRoute}));
  assert.ok(flight.frames[0].x<210 && flight.frames[0].y>1290,'Dragon begins at the riverside foot of Wawel');
  assert.ok(flight.frames.some(frame=>frame.x>630 && frame.y<1190),'Dragon crosses above the castle');
  assert.ok(flight.route.includes('Grodzka') && flight.route.includes('Wawel'),'Animated route reaches both Grodzka and Wawel');
  await page.getByRole('heading',{name:'Wesołych Świąt',exact:true}).waitFor();
  await checkRiverFrame(page);
  assert.equal(await page.evaluate(()=>window.audioStarts),0);
  await button(page,'Save a winter postcard').click();
  await page.bringToFront();
  const files=[];
  for(const withText of [true,false]){
    if(!withText) await page.getByRole('checkbox',{name:'Include the title and greeting'}).uncheck();
    console.log('Downloading the live postcard '+(withText?'with lettering.':'without lettering.'));
    const [download]=await Promise.all([
      page.waitForEvent('download',{timeout:15000}),
      button(page,'Download PNG').click(),
    ]).catch(async error=>{
      error.message+=' Download status: '+await page.locator('[data-postcard-status]').innerText();
      throw error;
    });
    assert.equal(download.suggestedFilename(),'seven-lights-krakow-postcard.png');
    const file=withText?'qa-output/live-postcard.png':'qa-output/live-postcard-text-free.png';
    await download.saveAs(file);
    files.push(file);
  }
  const viewer=await context.newPage();
  for(const file of files) await verifyPostcardImage(viewer,file);
  await context.close();
  console.log('Both postcard options downloaded and decoded at 2400 × 1600 on GitHub Pages.');
  console.log('The full cinematic traced Grodzka to Wawel and flew the dragon from the river above the castle. The ending reached its epilogue with sound off.');
}

async function main(){
  await fs.mkdir('qa-output',{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
  try {
    if(process.env.LIVE_URL){
      const {page,context}=await session(browser,1440,900);
      await ready(page);
      await checkFraming(page,'title',true);
      await page.getByRole('button',{name:/Begin journey/}).click();
      await waitMap(page);
      await checkOverview(page);
      await button(page,'Street names').click();
      assert.equal(await button(page,'Street names').getAttribute('aria-pressed'),'true');
      await visit(page,0,false);
      await solve(page,0);
      await page.locator('.reward').waitFor();
      assert.equal((await saveData(page)).found[0],true);
      await context.close();
      console.log('Desktop opening, overview and market puzzle verified live.');
      const mobile=await session(browser,390,844);
      await ready(mobile.page);
      await checkFraming(mobile.page,'title',false);
      await mobile.page.getByRole('button',{name:/Begin journey/}).tap();
      await waitMap(mobile.page);
      await checkOverview(mobile.page);
      await mobile.page.locator('.map-marker[data-site="6"]').tap();
      await mobile.page.getByRole('heading',{name:'Smocza Jama',exact:true}).waitFor();
      await layout(mobile.page);
      await mobile.context.close();
      console.log('Mobile opening, overview and Smocza Jama hotspot verified live.');
      await liveCinematic(browser);
      assert.deepEqual(logFailures,empty);
      console.log('Production HTTPS 200. Painted city, inspected market, completed lantern network and saved the first light.');
      return;
    }
    const legacy={found:[true,false,false,false,false,false,false], visited:[true,false,false,false,false,false,true],
      puzzles:[null,null,null,null,null,null,[1,0,0,0]], seen:[[],[],[],[],[],[],[0]], location:6, ending:false, started:true};
    const stored=await session(browser,1280,800);
    await stored.context.addInitScript(({key,legacy})=>localStorage.setItem(key,JSON.stringify(legacy)),{key,legacy});
    await ready(stored.page);
    await stored.page.getByRole('button',{name:/Continue journey/}).click();
    await stored.page.getByRole('heading',{name:'Smocza Jama',exact:true}).waitFor();
    assert.equal((await saveData(stored.page)).found[0],true);
    assert.deepEqual((await saveData(stored.page)).puzzles[6],[1,0,0,0]);
    await stored.context.close();
    console.log('Legacy save format restored collected light, current location and partial mirror puzzle.');
    if(process.env.DEV_URL){
      const {page,context}=await session(browser,1280,800);
      await ready(page,process.env.DEV_URL);
      await page.getByRole('button',{name:/Begin journey/}).click();
      await visit(page,1,false);
      await shot(page,'development-scene');
      await context.close();
      console.log('Vite development server loaded in real Chromium.');
    }
    for(let i=0;i<sizes.length;i+=3) await Promise.all(sizes.slice(i,i+3).map(([width,height])=>testJourney(browser,width,height)));
    await animatedInteraction(browser);
    assert.ok(finalSave);
    const {page,context}=await session(browser,1200,630,{animated:true});
    await context.addInitScript(({key,progress})=>localStorage.setItem(key,JSON.stringify(progress)),{key,progress:finalSave});
    await ready(page);
    await page.getByRole('button',{name:/Continue journey/}).click();
    await waitMap(page);
    await checkOverview(page);
    await button(page,'Replay ending').click();
    await button(page,'Skip sequence').waitFor();
    await page.waitForTimeout(2800);
    await shot(page,'ending-sequence');
    await button(page,'Skip sequence').click();
    await page.getByRole('heading',{name:'Wesołych Świąt',exact:true}).waitFor();
    await checkRiverFrame(page);
    await page.evaluate(()=>document.activeElement?.blur());
    await page.screenshot({path:'public/preview.png',animations:'disabled',caret:'hide'});
    const preview=await fs.readFile('public/preview.png');
    assert.equal(preview.readUInt32BE(16),1200);
    assert.equal(preview.readUInt32BE(20),630);
    console.log('Captured the full-width illuminated epilogue for the 1200 × 630 share preview.');
    const load=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,e.transferSize]));
    console.log('Resource timings:',JSON.stringify(load));
    assert.deepEqual(logFailures,empty);
    console.log('Browser QA complete with no runtime errors.');
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
