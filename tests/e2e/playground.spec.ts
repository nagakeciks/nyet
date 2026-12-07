import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { equipment } from '../../src/playground-layout';
import type { Activity, RidePose } from '../../src/playground-layout';
import { testOrigin } from './pwa-origin';

const title="Nyet's Little Adventure";
const fixture=process.env.NYET_FIXTURE_DIR??'dist';
const card=(page:Page)=>page.locator('[data-card="playground"]');
interface Lab {
  animation:{owner:string;bones:{angle:number}[]};
  playground:{phase:string;activity:Activity|null;angles:number[];time:number;slides:number[];poses:(RidePose|undefined)[]}|null;
  world:string;noah?:unknown;victory:boolean;position:{x:number;z:number};
}
const qa=(page:Page)=>page.evaluate(()=> (window as unknown as {nyetQA:()=>Lab}).nyetQA());
const phase=(page:Page,name:string)=>expect.poll(async()=> (await qa(page)).playground?.phase,{timeout:35000,intervals:[65,110]}).toBe(name);
async function tapEquipment(page:Page,id:Activity,touch=false) {
  const a=equipment[id];
  const hit=await page.evaluate(([x,z])=>
    (window as unknown as {nyetProject:(x:number,z:number,h:number)=>{x:number;y:number;visible:boolean}}).nyetProject(x,z,1.35),[a.x,a.z]);
  expect(hit.visible,id).toBe(true);
  if(touch) await page.touchscreen.tap(hit.x,hit.y);
  else await page.mouse.click(hit.x,hit.y);
  await expect.poll(async()=> (await qa(page)).playground?.activity).toBe(id);
}
async function restart(page:Page) {
  await page.locator('#pause').click();
  await page.locator('[data-act="restart"]').click();
  await page.locator('[data-act="confirm"]').click();
  await phase(page,'idle');
  await expect.poll(async()=> (await qa(page)).position).toMatchObject({x:0,z:13});
}

test('brand artwork and five worlds remain usable in nine landscape sizes and offline',async({browser,browserName},info)=>{
  test.skip(browserName!=='chromium','Use Chromium touch emulation for safe-area and offline screenshots.');
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,hasTouch:true,isMobile:true,deviceScaleFactor:1,
    viewport:{width:844,height:390}});
  try {
    const page=await context.newPage();
    await page.goto('/?qa');
    await expect(page).toHaveTitle(title);
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    const manifest=await page.evaluate(async()=>await (await fetch('/manifest.webmanifest')).json());
    expect(manifest).toMatchObject({name:title,short_name:'Nyet',display:'standalone',orientation:'landscape',id:'/',scope:'/',start_url:'/'});
    const sizes=[[667,375],[800,360],[844,390],[926,428],[932,430],[1024,768],[1180,820],[1366,768],[1920,1080]];
    for(const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      const bounds=await page.locator('.cover').boundingBox();
      expect(bounds?.x, String(width)).toBeGreaterThan(width*.49);
      expect((bounds?.x??width)+(bounds?.width??0)).toBeLessThanOrEqual(width);
      expect((bounds?.y??height)+(bounds?.height??0)).toBeLessThanOrEqual(height);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      await page.screenshot({path:info.outputPath('menu-'+width+'x'+height+'.png')});
    }
    await page.setViewportSize({width:844,height:390});
    await context.setOffline(true);
    await page.reload();
    await expect(page).toHaveTitle(title);
    expect(await page.evaluate(async()=> (await fetch('/assets/brand/menu.webp')).ok)).toBe(true);
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).tap();
    await expect(page.locator('.world-card')).toHaveCount(5);
    await expect(card(page)).toContainText('Free Play');
    await expect(card(page).getByRole('button',{name:'Play Together'})).toBeVisible();
    await page.screenshot({path:info.outputPath('five-worlds-offline-menu.png')});
  } finally {await context.close();await origin.close();}
});

test('plays both slide turns, seesaw and swings offline and safely restores a closed activity',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use WebKit acceleration for the complete offline 3D recording.');
  test.setTimeout(180000);
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:1120,height:672},
    recordVideo:{dir:info.outputPath('recording'),size:{width:896,height:538}}});
  try {
    const page=await context.newPage();
    await page.addInitScript(()=>localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false})));
    await page.goto('/?qa');
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
    const foot='/assets/characters/noah/Noah_Playground.glb',bike='/assets/characters/noah/Noah_Cycling_Mobile.glb';
    expect(origin.requests.has(foot)).toBe(false);
    await card(page).getByRole('button',{name:'Download Adventure'}).click();
    await expect(card(page).locator('[data-offline=offline]')).toBeVisible({timeout:45000});
    expect(origin.requests.get(foot)).toBe(1);
    expect(origin.requests.has(bike)).toBe(false);
    await context.setOffline(true);
    await card(page).getByRole('button',{name:'Play Together'}).click();
    await page.locator('[data-act="play:nyet"]').click();
    await phase(page,'idle');
    expect((await qa(page)).noah).toBeUndefined();
    await expect(page.locator('#banana-number')).toBeHidden();
    await expect(page.getByRole('heading',{name:'Adventure Complete!'})).toBeHidden();
    await page.screenshot({path:info.outputPath('offline-playground.png')});

    for(const id of ['slide','seesaw','swing'] as const) {
      await tapEquipment(page,id);
      if(id==='slide') {
        await phase(page,'climb');
        await page.screenshot({path:info.outputPath('climbing.png')});
        await phase(page,'sliding');
        await page.screenshot({path:info.outputPath('nyet-sliding.png')});
        await expect.poll(async()=> (await qa(page)).playground?.slides.length).toBe(1);
        await phase(page,'sliding');
        await page.screenshot({path:info.outputPath('noah-sliding.png')});
        await phase(page,'idle');
        expect((await qa(page)).playground?.slides).toEqual([0,1]);
        await expect(page.getByRole('button',{name:'Play Again'})).toBeVisible();
        await page.getByRole('button',{name:'Play Again'}).click();
        await expect.poll(async()=> (await qa(page)).playground?.activity).toBe('slide');
        await page.keyboard.down('d');
        try {await phase(page,'idle');} finally {await page.keyboard.up('d');}
      } else {
        await phase(page,'play');
        await page.waitForTimeout(900);
        const playing=(await qa(page)).playground!;
        expect(playing.poses.every(p=>p?.seated)).toBe(true);
        expect(playing.angles.some(a=>Math.abs(a)>.01)).toBe(true);
        await page.screenshot({path:info.outputPath(id+'-seated.png')});
        await page.getByRole('button',{name:'Open Adventure Map'}).click();
        const frozen=(await qa(page)).playground;
        await page.waitForTimeout(420);
        expect((await qa(page)).playground).toEqual(frozen);
        await expect(page.locator('#map-sheet [data-selected]')).toHaveAttribute('data-activity',id);
        await page.getByRole('button',{name:'Close Map'}).click();
        if(id==='swing') {
          await page.reload();
          await page.getByRole('button',{name:'Continue Adventure'}).click();
          await phase(page,'idle');
          expect((await qa(page)).playground?.poses.every(pose=>!pose)).toBe(true);
          expect((await qa(page)).playground?.angles).toEqual([0,0]);
        } else {
          await page.getByRole('button',{name:'Stop Playing'}).click();
          await phase(page,'idle');
        }
      }
      await expect.poll(async()=>{
        const animation=(await qa(page)).animation;
        return animation.owner==='locomotion'&&animation.bones.every(bone=>bone.angle<.012);
      }).toBe(true);
      if(id!=='swing') await restart(page);
    }
    expect((await qa(page)).victory).toBe(false);
    expect(origin.requests.get(foot)).toBe(1);
  } finally {await context.close();await origin.close();}
});

test('portrait holds both actors and the swing assembly until landscape returns',async({browser,browserName},info)=>{
  test.skip(browserName!=='chromium','Uses native Chromium touch input and phone orientation.');
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,hasTouch:true,isMobile:true,deviceScaleFactor:1,
    viewport:{width:844,height:390}});
  try {
    const page=await context.newPage();
    await page.goto('/?qa');
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).tap();
    await card(page).getByRole('button',{name:'Play Together'}).tap();
    await page.locator('[data-act="play:nyet"]').tap();
    await phase(page,'idle');
    await tapEquipment(page,'swing',true);
    await phase(page,'play');
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('#rotate-screen')).toBeVisible();
    const frozen=(await qa(page)).playground;
    await page.waitForTimeout(400);
    expect((await qa(page)).playground).toEqual(frozen);
    await page.screenshot({path:info.outputPath('rotate-during-swing.png')});
    await page.setViewportSize({width:844,height:390});
    await expect(page.locator('#rotate-screen')).toBeHidden();
    await expect.poll(async()=> (await qa(page)).playground?.time).toBeGreaterThan(frozen?.time??0);
    await page.screenshot({path:info.outputPath('mobile-landscape-swings.png')});
    await page.getByRole('button',{name:'Stop Playing'}).tap();
    await phase(page,'idle');
  } finally {await context.close();await origin.close();}
});
