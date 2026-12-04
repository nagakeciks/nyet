import { expect, test } from '@playwright/test';
import { begin, finish, keyboard, open, snapshot, touch } from './driver';
import { distance, spawn } from '../../src/level';

test('full keyboard adventure, all five checkpoints, and replay',async({page,browserName},info)=>{
  test.skip(browserName!=='webkit','The keyboard playthrough uses WebKit on this Windows host.');
  await page.addInitScript(()=>localStorage.setItem('nyet.settings.v1',JSON.stringify({cameraMode:'fixed'})));
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error') errors.push(message.text());});
  await open(page);
  await page.screenshot({path:info.outputPath('main-menu.png')});
  await finish(page,keyboard(page),async label=>{await page.screenshot({path:info.outputPath(label+'.png')});});
  await page.keyboard.press('r');
  await expect(page.getByRole('heading',{name:'Start a new adventure?'})).toBeVisible();
  await page.getByRole('button',{name:'Start Again'}).click();
  await expect(page.locator('#banana-number')).toHaveText('0 / 60');
  expect(errors).toEqual([]);
});

test('full touchscreen adventure with a real touch joystick',async({browser,browserName})=>{
  test.skip(browserName!=='chromium','Native multi-touch injection uses Chromium CDP.');
  const context=await browser.newContext({baseURL:'http://127.0.0.1:4175',viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  try {
    const page=await context.newPage();
    await open(page);
    await page.getByRole('button',{name:'Settings'}).click();
    await page.locator('[data-setting=quality]').selectOption('low');
    await page.locator('[data-setting=cameraMode]').selectOption('fixed');
    await page.locator('[data-setting=controls]').selectOption('joystick');
    await page.getByRole('button',{name:'Back',exact:true}).click();
    await finish(page,await afterStartTouch(page));
  } finally { await context.close(); }
});

async function afterStartTouch(page:import('@playwright/test').Page) {
  let driver:Awaited<ReturnType<typeof touch>>|undefined;
  return {
    steer:async(dx:number,dz:number,d:number)=>{
      driver??=await touch(page);
      await driver.steer(dx,dz,d);
    },
    release:async()=>{ await driver?.release(); }
  };
}

test('native multitouch, direction buttons, cancellation, and restored settings',async({browser,browserName},info)=>{
  test.skip(browserName!=='chromium','Native multi-touch injection uses Chromium CDP.');
  const context=await browser.newContext({baseURL:'http://127.0.0.1:4175',viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  try {
    const page=await context.newPage();
    await open(page);
    await page.getByRole('button',{name:'Settings'}).click();
    await page.locator('[data-setting=controls]').selectOption('joystick');
    await page.getByRole('button',{name:'Back',exact:true}).click();
    await begin(page);
    const joy=await touch(page);
    const jump=await page.locator('#jump').boundingBox();
    const finger={x:jump!.x+jump!.width/2,y:jump!.y+jump!.height/2,id:2};
    await joy.steer(1,0,10);
    await joy.session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[...joy.locations(1,0),finger]});
    await expect.poll(async()=> (await snapshot(page)).grounded).toBe(false);
    await joy.session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await expect.poll(async()=>Math.hypot((await snapshot(page)).velocity.x,(await snapshot(page)).velocity.z)).toBeLessThan(.12);
    const before=await snapshot(page);
    expect(distance(before.position,spawn)).toBeGreaterThan(.12);
    await page.getByRole('button',{name:'Pause'}).click();
    await page.getByRole('button',{name:'Settings'}).click();
    await page.locator('[data-setting=controls]').selectOption('buttons');
    await page.locator('[data-setting=leftHanded]').check();
    await page.locator('[data-setting=size]').selectOption('large');
    await page.locator('[data-setting=quality]').selectOption('low');
    await page.screenshot({path:info.outputPath('settings-phone.png')});
    await page.getByRole('button',{name:'Back',exact:true}).click();
    await page.getByRole('button',{name:'Keep Exploring'}).click();
    await expect(page.locator('#dpad')).toBeVisible();
    const button=async(id:string,n:number)=>{
      const rect=await page.locator('#'+id).boundingBox();
      return {id:n,x:rect!.x+rect!.width/2,y:rect!.y+rect!.height/2};
    };
    const up=await button('up',3), right=await button('right',4);
    await page.locator('#up').evaluate(node=>node.addEventListener('pointerdown',event=>{
      (node as HTMLElement).dataset.testPointer=String((event as PointerEvent).pointerId);
    },{once:true}));
    await joy.session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[up]});
    await joy.session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[up,right]});
    await expect.poll(async()=>{
      const v=(await snapshot(page)).velocity;
      return v.x>1&&v.z< -1&&Math.hypot(v.x,v.z)<=7.20001;
    }).toBe(true);
    // CDP touchEnd clears the entire active touch sequence. Release one browser pointer in isolation.
    await page.locator('#up').evaluate(node=>{
      const pointerId=Number((node as HTMLElement).dataset.testPointer);
      node.dispatchEvent(new PointerEvent('pointerup',{pointerId,pointerType:'touch',bubbles:true}));
    });
    await expect.poll(async()=>Math.abs((await snapshot(page)).velocity.z)).toBeLessThan(.2);
    expect((await snapshot(page)).velocity.x).toBeGreaterThan(1);
    await joy.session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.screenshot({path:info.outputPath('direction-buttons-phone.png')});
    await page.keyboard.press('Escape');
    const saved=(await snapshot(page)).position;
    await page.reload();
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    expect(distance((await snapshot(page)).position,saved)).toBeLessThan(.2);
    await expect(page.locator('#app')).toHaveAttribute('data-hand','left');
    await expect(page.locator('#app')).toHaveAttribute('data-control-size','large');
    await expect(page.locator('#dpad')).toBeVisible();
  } finally { await context.close(); }
});
