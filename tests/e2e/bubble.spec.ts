import { expect,test } from '@playwright/test';
import { equipment } from '../../src/playground-layout';
import { testOrigin } from './pwa-origin';

type Bubble={id:number;x:number;y:number;z:number};
type Snapshot={animation:{owner:string;bones:{angle:number}[]};position:{x:number;z:number};playground:{phase:string;activity:string;elapsed:number;
  bubbles:{active:number;popped:number;positions:Bubble[];rings:{x:number;y:number;z:number}[]}}};

test('plays Bubble Play offline, pops with touch, and restores safe exploration',async({browser,browserName},info)=>{
  test.skip(browserName!=='chromium','Use touch emulation with Chromium.');
  const origin=await testOrigin(process.env.NYET_FIXTURE_DIR??'dist'),context=await browser.newContext({baseURL:origin.url,isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
  const page=await context.newPage();
  const qa=()=>page.evaluate(()=>(window as unknown as {nyetQA:()=>Snapshot}).nyetQA());
  const project=(x:number,z:number,y:number)=>page.evaluate(([x,z,y])=>
    (window as unknown as {nyetProject:(x:number,z:number,y:number)=>{x:number;y:number;visible:boolean}}).nyetProject(x,z,y),[x,z,y]);
  const state=async()=> (await qa()).playground;
  const phase=(value:string)=>expect.poll(async()=> (await state())?.phase,{timeout:35000}).toBe(value);
  try {
    await page.addInitScript(()=>localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false})));
    await page.goto('/?qa');
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    const card=page.locator('[data-card="playground"]');
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).tap();
    await card.getByRole('button',{name:'Download Adventure'}).tap();
    await expect(card.locator('[data-offline=offline]')).toBeVisible({timeout:45000});
    await context.setOffline(true);
    await card.getByRole('button',{name:'Play Together'}).tap();
    await page.locator('[data-act="play:nyet"]').tap();
    await phase('idle');
    await expect(page.locator('#joystick')).toBeVisible();
    const station=equipment.bubble_play;
    const {x,y,visible}=await project(station.x,station.z,1.15);
    expect(visible).toBe(true);
    await page.touchscreen.tap(x,y);
    await phase('play');
    await expect(page.getByText('Tap the bubbles!')).toBeVisible();
    await expect(page.locator('#joystick')).toBeHidden();
    await expect.poll(async()=> (await state()).bubbles.active,{timeout:18000}).toBeGreaterThan(4);
    const position=(await qa()).position;
    const floats=(await state()).bubbles.positions;
    let popped=0;
    for(const bubble of floats) {
      const hit=await project(bubble.x,bubble.z,bubble.y);
      if(!hit.visible) continue;
      const before=(await state()).bubbles.popped;
      await page.touchscreen.tap(hit.x,hit.y);
      const delta=(await state()).bubbles.popped-before;
      expect(delta).toBeLessThanOrEqual(1);
      popped+=delta;
      if(popped>0) break;
    }
    expect(popped).toBe(1);
    expect((await qa()).position).toEqual(position);
    await page.screenshot({path:info.outputPath('touch-pop-offline.png')});
    await page.getByRole('button',{name:'Open Adventure Map'}).tap();
    const frozen=await state();
    await page.waitForTimeout(400);
    expect(await state()).toEqual(frozen);
    await page.getByRole('button',{name:'Close Map'}).tap();
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('#rotate-screen')).toBeVisible();
    const portrait=await state();
    await page.waitForTimeout(400);
    expect(await state()).toEqual(portrait);
    await page.setViewportSize({width:844,height:390});
    await page.getByRole('button',{name:'Stop Playing'}).tap();
    await phase('idle');
    expect((await state()).bubbles.active).toBe(0);
    expect((await state()).bubbles.positions).toHaveLength(0);
    await expect.poll(async()=>{
      const animation=(await qa()).animation;
      return animation.owner==='locomotion'&&animation.bones.every(bone=>bone.angle<.012);
    }).toBe(true);
    await expect(page.locator('#joystick')).toBeVisible();
    await page.reload();
    await page.getByRole('button',{name:'Continue Adventure'}).tap();
    await phase('idle');
    expect((await state()).bubbles.active).toBe(0);
  } finally {await context.close();await origin.close();}
});

test('defaults to Joystick, preserves Directional Buttons and can reset movement',async({browser,browserName})=>{
  test.skip(browserName!=='chromium','Use native Chromium touch emulation.');
  const origin=await testOrigin(process.env.NYET_FIXTURE_DIR??'dist'),context=await browser.newContext({baseURL:origin.url,isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
  const page=await context.newPage();
  try {
    const settings=()=>page.getByRole('button',{name:'Settings'}).tap();
    const movement=page.locator('[data-setting=controls]');
    await page.goto('/');
    await settings();
    await expect(movement).toHaveValue('joystick');
    await movement.selectOption('buttons');
    await page.reload();
    await settings();
    await expect(movement).toHaveValue('buttons');
    await page.getByRole('button',{name:'Reset Movement Control'}).tap();
    await expect(movement).toHaveValue('joystick');
    await page.reload();
    await settings();
    await expect(movement).toHaveValue('joystick');
  } finally {await context.close();await origin.close();}
});
