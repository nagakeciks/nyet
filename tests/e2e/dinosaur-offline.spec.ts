import { expect, test } from '@playwright/test';
import { babies, familySpot } from '../../src/dinosaur-land';
import { cross, keyboard, snapshot } from './driver';
import { testOrigin } from './pwa-origin';

const fixture=process.env.NYET_FIXTURE_DIR??'dist';
const getCard=(page:import('@playwright/test').Page)=>page.locator('.world-card').filter({hasText:'Dinosaur Land'});

test('stages five dinosaur models, rejoins a rescued family offline and restores the follower after an offline reload',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','The real offline worker lifecycle and game run in WebKit.');
  test.setTimeout(170000);
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:926,height:428}});
  try {
    const page=await context.newPage();
    await page.addInitScript(()=>localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false})));
    await page.goto('/?qa');
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
    const models=['triceratops.glb','brachiosaurus_corrected.glb','stegosaurus_corrected.glb','Baby_T_Rex.glb','Mother_T_Rex.glb'].map(file=>'/assets/characters/dinosaurs/'+file);
    for(const model of models) expect(origin.requests.has(model)).toBe(false);
    await context.setOffline(true);
    await page.locator('[data-act="select:dinosaur"]').click();
    await page.locator('[data-act="play:nyet"]').click();
    await expect(page.getByText('Connect to the internet to download this adventure.')).toBeVisible();
    await context.setOffline(false);
    await page.locator('[data-act=back]').click();
    await getCard(page).getByRole('button',{name:'Download Adventure'}).click();
    await expect(getCard(page).locator('[data-offline=offline]')).toBeVisible({timeout:50000});
    for(const model of models) expect(origin.requests.get(model)).toBe(1);
    await page.screenshot({path:info.outputPath('dino-offline-card.png')});
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
    await page.locator('[data-act="select:dinosaur"]').click();
    await page.locator('[data-act="play:nyet"]').click();
    await expect.poll(async()=> (await snapshot(page)).dinosaurModels?.length,{timeout:50000}).toBe(12);
    const controls=keyboard(page,true),baby=babies[2];
    await cross(page,controls,baby);
    await expect.poll(async()=> (await snapshot(page)).dinosaurs?.some(model=>model.id===baby.id&&model.state!=='missing')).toBe(true);
    await page.addInitScript(()=>{
      if(sessionStorage.getItem('offline-family-approach')) return;
      sessionStorage.setItem('offline-family-approach','true');
      const key='nyet.adventure.v2';
      const campaign=JSON.parse(localStorage.getItem(key)!);
      campaign.worlds.dinosaur.position={x:44,z:21};
      localStorage.setItem(key,JSON.stringify(campaign));
    });
    await page.reload();
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    await expect.poll(async()=> (await snapshot(page)).dinosaurModels?.length,{timeout:50000}).toBe(12);
    await expect.poll(async()=> (await snapshot(page)).dinosaurs?.some(model=>model.id===baby.id&&model.state!=='missing')).toBe(true);
    await expect.poll(async()=>Math.abs((await snapshot(page)).position.x-44)).toBeLessThan(1);
    await cross(page,controls,{x:45,z:16});
    await expect.poll(async()=> (await snapshot(page)).collected,{timeout:40000}).toEqual([baby.id]);
    await cross(page,controls,familySpot(baby.family,0));
    await page.screenshot({path:info.outputPath('dino-offline-reunited.png')});
    for(const model of models) expect(origin.requests.get(model)).toBe(1);
  } finally {await context.close();await origin.close();}
});
