import { expect,test } from '@playwright/test';
import { beachEnding,beachZones,coconuts } from '../../src/beach';
import { distance } from '../../src/level';
import { cross,keyboard,open,snapshot } from './driver';

test('collects all Sunny Beach coconuts with keyboard and completes the sandcastle',async({page,browserName},info)=>{
  test.skip(browserName!=='webkit','The full coconut route uses the accelerated WebKit renderer on Windows.');
  await page.addInitScript(()=>{
    if(!localStorage.getItem('nyet.adventure.v2')) localStorage.setItem('nyet.adventure.v2',JSON.stringify({
      version:2,lastWorld:'jungle',completed:{jungle:true},worlds:{}
    }));
    localStorage.setItem('nyet.settings.v1',JSON.stringify({cameraMode:'fixed',quality:'low',music:false}));
  });
  await open(page);
  await page.getByRole('button',{name:'Choose Adventure'}).click();
  await page.locator('.world-card').filter({hasText:'Sunny Beach'}).getByRole('button',{name:'Start Adventure'}).click();
  await page.locator('[data-act="play:nyet"]').click();
  await expect.poll(async()=> (await snapshot(page)).world,{timeout:20000}).toBe('beach');
  await expect(page.locator('#banana-number')).toHaveText('0 / 60');
  const controls=keyboard(page);
  for(const zone of beachZones) {
    await cross(page,controls,zone.checkpoint);
    let items=coconuts.filter(item=>item.zone===zone.id);
    while(items.length) {
      const state=await snapshot(page);
      const ids=new Set(state.collected);
      items=items.filter(item=>!ids.has(item.id));
      if(!items.length) break;
      const target=items.reduce((closest,item)=>distance(state.position,item)<distance(state.position,closest)?item:closest);
      await cross(page,controls,target);
      await expect.poll(async()=> (await snapshot(page)).collected).toContain(target.id);
    }
    await page.screenshot({path:info.outputPath(zone.id+'.png')});
  }
  await cross(page,controls,beachEnding);
  await controls.release();
  expect((await snapshot(page)).checkpoints).toHaveLength(5);
  await expect(page.locator('#banana-number')).toHaveText('60 / 60');
  await page.locator('#story-interact').click();
  await expect.poll(async()=> (await snapshot(page)).story,{timeout:15000}).toBe('building');
  await page.screenshot({path:info.outputPath('building.png')});
  await expect.poll(async()=> (await snapshot(page)).story,{timeout:20000}).toBe('growing');
  await page.screenshot({path:info.outputPath('decorating.png')});
  await expect(page.getByRole('heading',{name:'Sunny Beach Complete!'})).toBeVisible({timeout:25000});
  await page.screenshot({path:info.outputPath('sunny-beach-complete.png')});
  await page.getByRole('button',{name:'Replay Story'}).click();
  await expect.poll(async()=> (await snapshot(page)).story).toBe('arrival');
  await page.getByRole('button',{name:'Skip Story'}).click();
  await expect(page.getByRole('heading',{name:'Sunny Beach Complete!'})).toBeVisible();
  await page.getByRole('button',{name:'Continue Exploring'}).click();
  expect((await snapshot(page)).collected).toHaveLength(60);
  await page.reload();
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await expect.poll(async()=> (await snapshot(page)).world,{timeout:20000}).toBe('beach');
  const resumed=await snapshot(page);
  expect(resumed.victory).toBe(true);
  expect(resumed.collected).toHaveLength(60);
});
