import { expect, test } from '@playwright/test';
import { babies, friendshipHill } from '../../src/dinosaur-land';
import { point } from '../../src/level';
import { chooseWorld, cross, keyboard, open, snapshot } from './driver';

test('brings an eight-baby parade home, preserves it across reload, and celebrates on Friendship Hill',async({browser,browserName,baseURL},info)=>{
  test.skip(browserName!=='webkit','The native keyboard campaign uses WebKit on Windows.');
  const context=await browser.newContext({baseURL,viewport:{width:1100,height:660},recordVideo:{dir:info.outputPath('recording'),size:{width:880,height:528}}});
  const page=await context.newPage();
  const status=()=>snapshot(page);
  const capture=(name:string)=>page.screenshot({path:info.outputPath(name+'.png')});
  try {
    await page.addInitScript(()=>localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false})));
    await open(page);
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
    await expect(page.getByRole('button',{name:'Start Adventure'})).toHaveCount(4);
    await capture('dinosaur-card');
    await page.locator('[data-act="select:dinosaur"]').click();
    await page.locator('[data-act="play:nyet"]').click();
    await expect(page.locator('#banana-number')).toHaveText('0 / 8',{timeout:45000});
    await expect.poll(async()=> (await status()).dinosaurModels?.length).toBe(12);
    await capture('opening-fern-forest');
    const controls=keyboard(page,true);
    await cross(page,controls,friendshipHill);
    await expect(page.locator('#story-interact')).toBeHidden();
    for(const [i,baby] of [babies[2],babies[7],babies[0],babies[4],babies[5],babies[3],babies[1],babies[6]].entries()) {
      await cross(page,controls,baby);
      await expect.poll(async()=> (await status()).dinosaurs?.filter(baby=>baby.state!=='missing').length).toBe(i+1);
      if(i===0) await capture('first-discovery');
      if(i===2) await capture('giant-tree-valley');
      if(i===5) await capture('volcano-valley');
    }
    await expect(page.locator('#banana-number')).toHaveText('0 / 8');
    await capture('eight-followers-fossil-garden');
    await page.getByRole('button',{name:'Open Adventure Map'}).click();
    await expect(page.locator('#map-sheet .map-family[data-target]')).toHaveCount(4);
    const frozen=(await status()).dinosaurs;
    await page.waitForTimeout(350);
    expect((await status()).dinosaurs).toEqual(frozen);
    await capture('family-mini-map');
    await page.reload();
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    await expect.poll(async()=> (await status()).dinosaurs?.filter(baby=>baby.state==='waiting'||baby.state==='following').length).toBe(8);
    const homes=[point(-29,30.8),point(45.15,16),point(-42.9,-25),point(41.4,-29)];
    for(const [i,home] of homes.entries()) {
      if(i===2) for(const [x,z] of [[45,23],[33,25],[18,24],[0,19],[-17,21],[-33,26],[-42,24],[-42,12],[-39,-4],[-41,-19]]) {
        await cross(page,controls,point(x,z));
      }
      await cross(page,controls,home);
      if(i===0) {
        await expect.poll(async()=> (await status()).dinosaurs?.some(baby=>baby.state==='reunion'),{timeout:22000}).toBe(true);
        await capture('reunion');
      }
      await expect.poll(async()=> (await status()).collected.length,{timeout:42000}).toBe((i+1)*2);
      await capture('reunited-family-'+(i+1));
    }
    await expect(page.locator('#banana-number')).toHaveText('8 / 8');
    expect((await status()).victory).toBe(false);
    await cross(page,controls,friendshipHill);
    await capture('friendship-hill');
    await page.getByRole('button',{name:'Celebrate with Friends'}).click();
    await expect.poll(async()=> (await status()).story,{timeout:24000}).toBe('familyJoy');
    await capture('family-celebration-closeup');
    await expect.poll(async()=> (await status()).story,{timeout:22000}).toBe('celebrating');
    await capture('five-monkeys-four-families');
    await expect.poll(async()=> (await status()).dinosaurModels?.filter(model=>model.visible).length).toBe(12);
    await expect(page.getByRole('heading',{name:'Adventure Complete!'})).toBeVisible({timeout:30000});
    await capture('completion-screen');
    await page.getByRole('button',{name:'Replay Story'}).click();
    await page.getByRole('button',{name:'Skip Story'}).click();
    await page.getByRole('button',{name:'Continue Exploring'}).click();
    await expect(page.locator('#banana-number')).toHaveText('8 / 8');
    await page.reload();
    await chooseWorld(page,'dinosaur');
    await expect(page.locator('#banana-number')).toHaveText('8 / 8');
    expect((await status()).victory).toBe(true);
    console.log(JSON.stringify({dinosaurCampaign:'passed',fps:(await status()).fps,triangles:(await status()).triangles}));
  } finally {await context.close();}
});
