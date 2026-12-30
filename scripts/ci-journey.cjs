const fixtures = require('../tests/puzzle-fixtures.cjs');

module.exports = async ({page,assert,touch})=>{
  await page.locator('[data-action="begin"]').click();
  await page.locator('.map-marker').first().waitFor();
  await page.locator('[data-action="journal"]').click();
  assert.ok(await page.locator('#game-dialog').isVisible());
  await page.getByRole('button',{name:'Close dialog'}).click();
  assert.equal(await page.locator('#game-dialog').isVisible(),false);
  await page.locator('.map-marker').first().click();
  assert.ok(await page.locator('[data-action="map"]').isVisible());

  const press=locator=>touch?locator.tap():locator.click();
  const action=name=>page.locator(`[data-do="${name}"]`);
  const puzzle=page.locator('.puzzle-host > *').first();
  const reward=page.locator('.reward');
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('krakow-seven-lights-v1')));
  const map=()=>press(page.locator('.scene-navigation [data-action="map"]'));
  const visit=async index=>{
    await press(page.locator('[data-action="journal"]'));
    await press(page.locator(`#game-dialog [data-site="${index}"]`));
    await puzzle.waitFor();
  };
  const reset=async()=>{
    await press(page.locator('[data-action="reset-puzzle"]'));
    await puzzle.waitFor();
  };
  const cycle=async (prefix,target,previous)=>{
    for(const [index,value] of target.entries()){
      for(let i=0;i<(value-previous[index]+4)%4;i++){
        if(await reward.isVisible())return;
        await press(action(prefix+'-'+index));
      }
    }
  };
  await puzzle.waitFor();
  const initial=(await saved()).puzzles;
  assert.equal((await saved()).found.filter(Boolean).length,0);
  await press(action('tile-0'));
  const changed=(await saved()).puzzles[0];
  assert.equal(changed[0],(initial[0][0]+1)%4);
  await page.reload();
  await press(page.locator('[data-action="continue"]'));
  await action('tile-0').waitFor();
  assert.deepEqual((await saved()).puzzles[0],changed);
  await press(action('tile-0'));
  assert.equal((await saved()).puzzles[0][0],(changed[0]+1)%4);
  await press(page.locator('[data-action="hint"]'));
  assert.ok(await page.locator('.hint').isVisible());
  await reset();
  assert.deepEqual((await saved()).puzzles[0],initial[0]);
  assert.equal(await page.locator('.hint').isVisible(),false);
  await map();

  const order=touch?[6,4,0,3,1,5,2]:[0,1,2,3,4,5,6];
  for(const [step,site] of order.entries()){
    await visit(site);
    if(site===0){
      await cycle('tile',fixtures.nets,(await saved()).puzzles[0]);
    }else if(site===1){
      if(!touch){
        const tray=page.locator('.tray-piece[data-piece="0"]'),socket=action('slot-0');
        await tray.scrollIntoViewIfNeeded();
        const source=await tray.boundingBox(),destination=await socket.boundingBox();
        assert.ok(source&&destination);
        await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
        await page.mouse.down();
        await page.mouse.move(destination.x+destination.width/2,destination.y+destination.height/2,{steps:10});
        await page.mouse.up();
        assert.equal((await saved()).puzzles[1][0],0);
      }
      const savedTurns=(await saved()).puzzles[1].slice(6);
      for(const [piece,turn] of fixtures.mosaics.entries()){
        if(await reward.isVisible())break;
        await press(action('piece-'+piece));
        for(let i=0;i<(turn-savedTurns[piece]+4)%4;i++){
          if(await reward.isVisible())break;
          await press(action('rotate'));
        }
        if(!await reward.isVisible())await press(action('slot-'+piece));
      }
    }else if(site===2){
      const score=await page.locator('.score-note b').allTextContents();
      const note=label=>page.getByRole('button',{name:'Play '+label,exact:true});
      await press(action('listen'));
      await press(note(score[1]));
      await press(action('check'));
      assert.match(await page.locator('.puzzle-status').textContent(),/empty places/);
      await press(action('undo'));
      for(const label of [score[1],score[0],...score.slice(2)])await press(note(label));
      await press(action('check'));
      assert.match(await page.locator('.puzzle-status').textContent(),/disagree with the clues/);
      assert.equal(await reward.isVisible(),false);
      await reset();
      assert.deepEqual((await saved()).puzzles[2],[]);
      for(const label of score)await press(note(label));
      await press(action('check'));
    }else if(site===3){
      for(const symbol of fixtures.gates)await press(action('rune-'+symbol));
      await press(action('check'));
    }else if(site===4){
      await cycle('gear',fixtures.gears,(await saved()).puzzles[4]);
    }else if(site===5){
      await cycle('pane',fixtures.panes,(await saved()).puzzles[5]);
    }else{
      await cycle('mirror',fixtures.mirrors,(await saved()).puzzles[6]);
    }
    await page.waitForFunction(site=>JSON.parse(localStorage.getItem('krakow-seven-lights-v1')).found[site]===true,site);
    const progress=await saved();
    assert.equal(progress.found.filter(Boolean).length,step+1);
    assert.equal(progress.settings.sound,false);
    assert.equal(progress.settings.music,false);
    if(step<6){
      assert.equal(progress.ending,false);
      assert.ok(await reward.isVisible());
      assert.equal(await page.locator('.ending-card').isVisible(),false);
      await map();
      assert.equal(await page.locator('.map-marker.lit').count(),step+1);
    }
  }
  await page.locator('.ending-card').waitFor();
  assert.equal((await saved()).ending,true);
  await press(page.locator('.ending-card [data-action="map"]'));
  assert.equal(await page.locator('.map-marker.lit').count(),7);
  await visitFromReward(3);
  await reset();
  for(const symbol of fixtures.gates)await press(action('rune-'+symbol));
  await press(action('check'));
  assert.match(await reward.textContent(),/LIGHT IN YOUR JOURNAL/);
  assert.equal((await saved()).found.filter(Boolean).length,7);
  await map();

  async function visitFromReward(index){
    await press(page.locator('[data-action="journal"]'));
    await press(page.locator(`#game-dialog [data-site="${index}"]`));
    await reward.waitFor();
  }
};
