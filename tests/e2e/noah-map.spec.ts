import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { begin,open,snapshot } from './driver';

type State=Awaited<ReturnType<typeof snapshot>>&{
  mapOpen:boolean; destination:unknown; facing:number; camera:{yaw:number};
  viewport:{width:number;height:number;aspect:number;pixelRatio:number;bufferWidth:number;bufferHeight:number};
  noah?:{position:number[];phase:number;state:string;speed:number;valid:boolean;clip:string;clips:{name:string;duration:number}[]};
};
const state=(page:Page)=>snapshot(page) as Promise<State>;
const url='http://127.0.0.1:4175';

test('landscape canvas follows the viewport and container directly',async({browser,browserName},info)=>{
  const context=await browser.newContext({baseURL:url,isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width:844,height:390},
    serviceWorkers:'block'});
  try {
    const page=await context.newPage();
    await page.addInitScript(()=>localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',effects:false,music:false})));
    await open(page);
    await begin(page);
    const verify=async(width:number,height:number)=>{
      await expect.poll(async()=> (await state(page)).viewport.aspect).toBeCloseTo(width/height,5);
      const view=(await state(page)).viewport;
      expect(view.pixelRatio).toBeLessThanOrEqual(1);
      expect(view.bufferWidth).toBe(Math.floor(width*view.pixelRatio));
      expect(view.bufferHeight).toBe(Math.floor(height*view.pixelRatio));
      const canvas=await page.locator('#world').boundingBox();
      expect(canvas).toMatchObject({width,height,x:0,y:0});
    };
    for(const [width,height] of [[667,375],[800,360],[844,390],[926,428],[932,430],[1024,768],[1180,820],[1366,768],[1920,1080]]) {
      await page.setViewportSize({width,height});
      await verify(width,height);
      const map=await page.locator('#minimap').boundingBox();
      const jump=await page.locator('#jump').boundingBox();
      const pause=await page.locator('#pause').boundingBox();
      expect(map!.y).toBeGreaterThan(pause!.y+pause!.height);
      expect(map!.y+map!.height).toBeLessThan(jump!.y);
      expect(map!.x+map!.width).toBeLessThan(width);
    }
    await page.setViewportSize({width:390,height:844});
    await expect(page.getByRole('heading',{name:'Turn your device to play!'})).toBeVisible();
    await page.screenshot({path:info.outputPath(browserName+'-portrait.png')});
    await page.setViewportSize({width:844,height:390});
    await verify(844,390);
    await page.locator('#app').evaluate(app=>app.style.height='325px');
    await verify(844,325);
    await page.screenshot({path:info.outputPath(browserName+'-toolbar-sized.png')});
  } finally { await context.close(); }
});

test('the mini-map tracks collection, pauses Noah and ignores map input',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Record stable route and orientation snapshots with WebKit.');
  const context=await browser.newContext({baseURL:url,isMobile:true,hasTouch:true,viewport:{width:932,height:430},serviceWorkers:'block',
    recordVideo:{dir:info.outputPath('recording'),size:{width:932,height:430}}});
  try {
    const page=await context.newPage();
    const noahRequests:string[]=[];
    page.on('request',req=>{if(req.url().endsWith('/Noah_Cycling_Mobile.glb')) noahRequests.push(req.url());});
    await page.addInitScript(()=>{
      if(!localStorage.getItem('nyet.adventure.v2')) localStorage.setItem('nyet.adventure.v2',JSON.stringify({
        version:2,lastWorld:'jungle',worlds:{},completed:{jungle:true}
      }));
      localStorage.setItem('nyet.settings.v1',JSON.stringify({cameraMode:'fixed',quality:'low',music:false}));
    });
    await open(page);
    await begin(page);
    const button=page.getByRole('button',{name:'Open Adventure Map'});
    const mini=page.locator('#minimap svg');
    await expect(mini).toHaveAttribute('data-world','jungle');
    await expect(mini.locator('.map-item:not([data-collected])')).toHaveCount(60);
    await expect.poll(async()=> (await state(page)).noah?.speed,{timeout:20000}).toBeGreaterThan(.95);
    const first=(await state(page)).noah!;
    expect(first.valid).toBe(true);
    expect(first.clip).toBe('Pedal_Loop_Fast');
    expect(first.clips).toHaveLength(16);
    await expect.poll(async()=> (await state(page)).noah?.phase).not.toBe(first.phase);
    await page.screenshot({path:info.outputPath('noah-jungle-and-map.png')});

    await page.keyboard.down('d');
    try { await expect(page.locator('#banana-number')).toHaveText(/^[1-9]/); }
    finally { await page.keyboard.up('d'); }
    const picked=(await state(page)).collected;
    for(const id of picked) await expect(mini.locator('[data-item="'+id+'"]')).toBeHidden();

    await button.tap();
    const dialog=page.getByRole('dialog',{name:'Banana Jungle'});
    await expect(dialog).toBeVisible();
    const paused=await state(page);
    expect(paused.mapOpen).toBe(true);
    await page.keyboard.down('ArrowUp');
    await page.locator('#map-sheet').tap();
    expect((await state(page)).position).toEqual(paused.position);
    expect((await state(page)).noah).toEqual(paused.noah);
    expect((await state(page)).destination).toBeNull();
    await page.screenshot({path:info.outputPath('jungle-enlarged.png')});
    await page.setViewportSize({width:430,height:932});
    await expect(page.getByRole('heading',{name:'Turn your device to play!'})).toBeVisible();
    await page.setViewportSize({width:932,height:430});
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button',{name:'Close Map'}).tap();
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(275);
    expect((await state(page)).position).toEqual(paused.position);
    await page.keyboard.up('ArrowUp');
    await expect(button).toBeFocused();
    await expect.poll(async()=> (await state(page)).noah?.phase).not.toBe(paused.noah?.phase);
    const marker=await mini.locator('.map-player').getAttribute('transform');
    const viewBox=await mini.getAttribute('viewBox');
    const oldYaw=(await state(page)).camera.yaw;
    await page.mouse.move(445,235);
    await page.mouse.down();
    await page.mouse.move(595,235,{steps:5});
    await page.mouse.up();
    await expect.poll(async()=>Math.abs((await state(page)).camera.yaw-oldYaw)).toBeGreaterThan(.22);
    expect(await mini.locator('.map-player').getAttribute('transform')).toBe(marker);
    expect(await mini.getAttribute('viewBox')).toBe(viewBox);
    expect((await state(page)).destination).toBeNull();

    await page.getByRole('button',{name:'Pause',exact:true}).tap();
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).tap();
    await page.locator('.world-card').filter({hasText:'Sunny Beach'}).getByRole('button',{name:'Start Adventure'}).tap();
    await page.locator('[data-act="play:nyet"]').tap();
    await expect(mini).toHaveAttribute('data-world','beach');
    await expect(mini.locator('[data-item^="coconut-"]')).toHaveCount(60);
    await expect(mini.locator('[data-item^="home-"]')).toHaveCount(0);
    await expect.poll(async()=> (await state(page)).noah?.speed,{timeout:20000}).toBeGreaterThan(.95);
    expect(noahRequests).toHaveLength(1);
    expect((await state(page)).noah!.position[2]).toBeLessThan(25);
    await page.screenshot({path:info.outputPath('noah-beach-and-map.png')});
    await button.tap();
    await expect(page.getByRole('dialog',{name:'Sunny Beach'})).toBeVisible();
    await expect(page.locator('#map-goal')).toHaveText('Sandcastle Bay');
    await page.screenshot({path:info.outputPath('beach-enlarged.png')});
  } finally {await context.close();}
});

test('Noah is optional if the model cannot be fetched',async({browser,browserName})=>{
  test.skip(browserName!=='chromium','Chromium validates optional asset failure.');
  const context=await browser.newContext({baseURL:url,serviceWorkers:'block'});
  try {
    const page=await context.newPage();
    await page.route('**/Noah_Cycling_Mobile.glb',route=>route.fulfill({status:404,body:'Missing in fixture'}));
    const unavailable=page.waitForEvent('console',{predicate:message=>message.text().includes('could not load Noah')});
    await open(page);
    await begin(page);
    await unavailable;
    expect((await state(page)).noah).toBeUndefined();
    await expect(page.getByRole('button',{name:'Open Adventure Map'})).toBeVisible();
    await page.keyboard.down('d');
    try { await expect(page.locator('#banana-number')).toHaveText(/^[1-9]/); }
    finally {await page.keyboard.up('d');}
  } finally {await context.close();}
});
