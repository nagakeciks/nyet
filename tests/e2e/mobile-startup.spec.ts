import { devices, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { bananas } from '../../src/level';
import { snapshot } from './driver';
import { testOrigin } from './pwa-origin';

const portrait={width:390,height:844};
const landscape={width:844,height:390};
const rotate=(page:Page)=>page.getByRole('dialog',{name:'Turn your device to play!'});
const choose=(page:Page)=>page.getByRole('button',{name:'Choose Adventure',exact:true});

test('mobile portrait starts with only the rotate screen and restores the current menu after rotation',async({browser},info)=>{
  const origin=await testOrigin('dist');
  const context=await browser.newContext({...devices['iPhone 13'],baseURL:origin.url,viewport:portrait});
  const page=await context.newPage();
  try {
    await page.goto('/?qa');
    const build=await page.locator('meta[name="nyet-build"]').getAttribute('content');
    await expect(rotate(page)).toBeVisible();
    await expect(rotate(page)).toBeFocused();
    await expect(page.locator('#panel')).toBeHidden();
    expect((await snapshot(page)).actualMonkey).toBe(false);
    const portraitSizes=[[375,667],[390,844],[428,926],[768,1024]];
    for(const [width,height] of portraitSizes) {
      await page.setViewportSize({width,height});
      await expect(rotate(page)).toBeVisible();
      await expect.poll(()=>rotate(page).boundingBox()).toEqual({x:0,y:0,width,height});
      await expect(page.locator('.rotate-monkey')).toHaveJSProperty('complete',true);
      expect(await page.locator('.rotate-monkey').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(192);
      await page.screenshot({path:info.outputPath('after-'+width+'x'+height+'.png'),scale:'css'});
    }
    expect(origin.requests.has('/assets/models/monkey-draco.glb')).toBe(false);
    const landscapeSizes=[[667,375],[844,390],[926,428],[932,430],[1024,768],[1180,820],[1366,768],[1920,1080]];
    for(const [width,height] of landscapeSizes) {
      await page.setViewportSize({width,height});
      await expect(choose(page)).toBeVisible();
      await expect(rotate(page)).toBeHidden();
      const menu=await page.locator('#app').evaluate(app=>({
        background:getComputedStyle(app).backgroundSize,width:app.clientWidth,height:app.clientHeight,
        overflow:document.documentElement.scrollWidth,
        controls:Array.from(app.querySelectorAll('.cover button, #menu-sound'),button=>button.getBoundingClientRect().toJSON())
      }));
      expect(menu).toMatchObject({background:'cover',width,height,overflow:width});
      expect(menu.controls.every(r=>r.left>=width*.49&&r.right<=width&&r.top>=0&&r.bottom<=height)).toBe(true);
      await page.screenshot({path:info.outputPath('after-'+width+'x'+height+'.png'),scale:'css'});
    }
    await page.setViewportSize(landscape);
    await page.reload();
    await expect(choose(page)).toBeVisible();
    for(const action of ['worlds','how','settings']) {
      await page.locator('[data-act="'+action+'"]').click();
      await page.setViewportSize(portrait);
      await expect(rotate(page)).toBeVisible();
      await expect(page.locator('#panel')).toBeHidden();
      await page.setViewportSize(landscape);
      await expect(page.locator('#app')).toHaveAttribute('data-screen',action);
      await page.locator('[data-act="back"]').click();
    }
    await page.getByRole('button',{name:'Settings'}).click();
    await page.locator('[data-setting="language"]').selectOption('ms');
    await page.locator('[data-act="back"]').click();
    await expect(page.locator('#edition')).toHaveText('Menu tersedia di luar talian',{timeout:45000});
    await context.setOffline(true);
    await page.setViewportSize(portrait);
    await page.reload();
    await expect(page.getByRole('dialog',{name:'Pusingkan peranti untuk bermain!'})).toBeVisible();
    await expect(page.locator('meta[name="nyet-build"]')).toHaveAttribute('content',build!);
    await page.setViewportSize(landscape);
    await expect(page.getByRole('button',{name:'Pilih Pengembaraan'})).toBeVisible();
  } finally {await context.close();await origin.close();}
});

test('a saved adventure defers loading in portrait and rotation freezes the Jungle cinematic',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use the accelerated WebKit renderer for the cinematic.');
  const origin=await testOrigin('dist');
  const context=await browser.newContext({...devices['iPhone 13'],baseURL:origin.url,viewport:landscape,serviceWorkers:'block'});
  const page=await context.newPage();
  try {
    await page.addInitScript(ids=>{
      localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',music:false,effects:false}));
      if(!localStorage.getItem('nyet.adventure.v2')) localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:'jungle',worlds:{
        jungle:{version:1,checkpoint:'village',position:{x:77,z:-47},collected:ids,visited:[],victory:true}
      }}));
    },bananas.map(b=>b.id));
    let allowModel!:()=>void;
    const pending=new Promise<void>(resolve=>{allowModel=resolve;});
    await page.route('**/assets/models/monkey-draco.glb',async route=>{await pending;await route.continue();});
    await page.goto('/?qa');
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    await expect(page.locator('#app')).toHaveAttribute('data-screen','loading');
    await page.setViewportSize(portrait);
    await expect(rotate(page)).toBeVisible();
    await expect.poll(()=>rotate(page).boundingBox()).toEqual({x:0,y:0,...portrait});
    allowModel();
    await expect(page.locator('#app')).toHaveAttribute('data-screen','loading');
    expect((await snapshot(page)).actualMonkey).toBe(false);
    await page.setViewportSize(landscape);
    await expect(page.locator('#story-interact')).toBeVisible({timeout:45000});
    await page.locator('#story-interact').click();
    await expect.poll(async()=>(await snapshot(page)).storyTime).toBeGreaterThan(.2);
    await page.setViewportSize(portrait);
    await expect(rotate(page)).toBeVisible();
    const frozen=await snapshot(page);
    await page.waitForTimeout(400);
    expect((await snapshot(page)).storyTime).toBe(frozen.storyTime);
    await page.screenshot({path:info.outputPath('cinematic-paused-portrait.png'),scale:'css'});
    await page.setViewportSize(landscape);
    await expect.poll(async()=>(await snapshot(page)).storyTime).toBeGreaterThan(frozen.storyTime);
    await page.getByRole('button',{name:'Skip Story'}).click();
    await expect(page.getByRole('heading',{name:'Banana Jungle Complete!'})).toBeVisible();
    expect((await snapshot(page)).collected).toHaveLength(bananas.length);
  } finally {await context.close();await origin.close();}
});
