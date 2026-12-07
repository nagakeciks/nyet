import { expect, test } from '@playwright/test';
import { bananas } from '../../src/level';
import { begin, chooseWorld, cross, keyboard, open, snapshot } from './driver';

const sizes=[
  [360,800,'phone-portrait'],[800,360,'phone-landscape'],
  [390,844,'iphone-portrait'],[844,390,'iphone-landscape'],
  [768,1024,'tablet-portrait'],[1024,768,'tablet-landscape'],
  [820,1180,'ipad-portrait'],[1180,820,'ipad-landscape'],
  [1366,768,'laptop'],[1920,1080,'desktop']
] as const;

test('representative responsive layouts and orientation changes',async({browser},info)=>{
  const layoutSizes=sizes;
  for(const [w,h,label] of layoutSizes) {
    const context=await browser.newContext({
      baseURL:'http://127.0.0.1:4175',viewport:{width:w,height:h},hasTouch:w<1300,isMobile:w<1300,deviceScaleFactor:1,
      serviceWorkers:'block'
    });
    try {
      const page=await context.newPage();
      if(w<h) {
        await page.goto('/?qa');
        await expect(page.getByRole('heading',{name:'Turn your device to play!'})).toBeVisible();
        expect((await snapshot(page)).actualMonkey).toBe(false);
        if(label==='phone-portrait') await page.screenshot({path:info.outputPath(label+'-menu.png')});
        await page.setViewportSize({width:h,height:w});
        await chooseWorld(page,'jungle');
        await expect(page.locator('#hud')).toBeVisible({timeout:45000});
        await page.setViewportSize({width:w,height:h});
        await expect(page.getByRole('heading',{name:'Turn your device to play!'})).toBeVisible();
        const {position}=await snapshot(page);
        await page.keyboard.down('ArrowRight');
        await page.waitForTimeout(200);
        await page.keyboard.up('ArrowRight');
        expect((await snapshot(page)).position).toEqual(position);
        await page.screenshot({path:info.outputPath((w<h?label+'-resumed':label)+'.png')});
        await page.setViewportSize({width:h,height:w});
        await expect(page.locator('#jump')).toBeVisible();
        expect((await snapshot(page)).screen).toBe('game');
      } else {
        await open(page);
        await begin(page);
      }
      await expect(page.locator('#hud')).toBeVisible();
      if(w<1300) {
        await expect(page.locator('#joystick')).toBeVisible();
        await expect(page.locator('#jump')).toBeInViewport();
      } else await expect(page.locator('#joystick')).toBeHidden();
      const fit=await page.locator('#hud').evaluate(node=>[...node.children].every(child=>{
        const r=child.getBoundingClientRect();
        return r.right<=innerWidth && r.left>=0;
      }));
      expect(fit,label).toBe(true);
      await page.screenshot({path:info.outputPath((w<h?label+'-resumed':label)+'.png')});

    } finally { await context.close(); }
  }
});

test('Malay settings, app manifest, on-demand assets and offline GLB reload',async({page,context,request},info)=>{
  await open(page);
  const manifest=await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.orientation).toBe('landscape');
  expect(manifest.icons.map((icon:{purpose:string})=>icon.purpose)).toEqual(['any','any','maskable','maskable']);
  await page.getByRole('button',{name:'Settings'}).click();
  await page.locator('[data-setting=language]').selectOption('ms');
  await expect(page.getByRole('heading',{name:'Tetapan'})).toBeVisible();
  await page.screenshot({path:info.outputPath('malay-settings.png')});
  await page.getByRole('button',{name:'Kembali'}).click();
  await expect(page.locator('#edition')).toHaveText('Menu tersedia di luar talian',{timeout:30000});
  await expect.poll(async()=>page.evaluate(()=>caches.match('/').then(response=>response?.status))).toBe(200);
  expect((await snapshot(page)).actualMonkey).toBe(false);
  await page.getByRole('button',{name:'Pilih Pengembaraan'}).click();
  const jungle=page.locator('.world-card').filter({has:page.getByRole('heading',{name:'Rimba Pisang'})});
  await jungle.getByRole('button',{name:'Muat Turun Pengembaraan'}).click();
  await expect(jungle.locator('[data-offline=offline]')).toBeVisible({timeout:60000});
  const files=await page.evaluate(async()=>{
    const cache=await caches.open('nyet-shared-assets-v1');
    return (await cache.keys()).map(req=>new URL(req.url).pathname);
  });
  expect(files).toContain('/assets/models/monkey-draco.glb');
  expect(files).toContain('/assets/decoders/draco/draco_decoder.wasm');
  expect(files).toContain('/assets/characters/noah/Noah_Cycling_Mobile.glb');
  const cachedHome=await page.evaluate(async()=>{
    const response=await caches.match('/');
    return response ? {status:response.status,redirected:response.redirected} : null;
  });
  expect(cachedHome).toEqual({status:200,redirected:false});
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button',{name:'Pilih Pengembaraan'}).click();
  await page.locator('[data-act="select:jungle"]').click();
  await page.locator('[data-act="play:nyet"]').click();
  await expect.poll(async()=> (await snapshot(page)).actualMonkey).toBe(true);
  await expect(page.locator('#hud')).toBeVisible();
  await cross(page,keyboard(page),bananas[0]);
  await expect.poll(async()=> (await snapshot(page)).collected).toContain(bananas[0].id);
  await context.setOffline(false);
});

test.describe('model failure',()=>{
  test.use({serviceWorkers:'block'});
  test('missing monkey shows friendly retry instead of starting a replacement',async({page})=>{
  await page.route('**/assets/models/monkey-draco.glb',route=>route.abort());
  await open(page);
  await chooseWorld(page,'jungle');
  await expect(page.getByText('This adventure couldn’t load. Check your connection and try again.')).toBeVisible({timeout:30000});
  expect((await snapshot(page)).actualMonkey).toBe(false);
  await page.unroute('**/assets/models/monkey-draco.glb');
  await page.locator('[data-act="play:nyet"]').click();
  await expect.poll(async()=> (await snapshot(page)).actualMonkey).toBe(true);
  });
});
