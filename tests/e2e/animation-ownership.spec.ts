import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { equipment } from '../../src/playground-layout';
import { testOrigin } from './pwa-origin';

interface Inspect {
  world:string;screen:string;clip:string;grounded:boolean;movementSource:string;
  position:{x:number;y:number;z:number};destination:unknown;
  animation:{owner:string;state:string;visualY:number;root:number[];
    actions:{clip:string;weight:number;enabled:boolean;paused:boolean;clampWhenFinished:boolean}[];
    bones:{angle:number;offset:number;scaleDelta:number}[]};
  playground?:{activity:string;phase:string};
}
const read=(page:Page)=>page.evaluate(()=>(window as unknown as {nyetQA:()=>Inspect}).nyetQA());
const poll=<T>(f:()=>Promise<T>)=>expect.poll(f,{timeout:24000,intervals:[55,90,150]});

async function idle(page:Page) {
  await poll(async()=>{
    const s=await read(page),a=s.animation;
    return s.screen==='game'&&s.grounded&&a?.owner==='locomotion'&&a.state==='idle'&&
      a.actions.length===1&&a.actions[0].clip==='Idle'&&a.actions[0].enabled&&
      !a.actions[0].paused&&a.actions[0].weight>.99&&!a.actions[0].clampWhenFinished&&
      a.bones.length===13&&a.bones.every(b=>b.angle<.012&&b.offset<.0003&&b.scaleDelta<.0003)&&
      Math.abs(a.root[1]-s.position.y)<.001&&a.visualY===0;
  }).toBe(true);
}
async function choose(page:Page,world:string) {
  await page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
  await page.locator('[data-act="select:'+world+'"]').click();
  await page.locator('[data-act="play:nyet"]').click();
  await poll(async()=>{const s=await read(page);return s.world+'/'+s.screen;}).toBe(world+'/game');
  await idle(page);
}
async function swing(page:Page) {
  const {x,z}=equipment.swing;
  const h=await page.evaluate(([x,z])=>(window as unknown as {
    nyetProject:(x:number,z:number,y:number)=>{x:number;y:number;visible:boolean}
  }).nyetProject(x,z,1.35),[x,z]);
  expect(h.visible).toBe(true);
  await page.mouse.click(h.x,h.y);
  await poll(async()=>(await read(page)).playground?.phase).toBe('play');
  const state=await read(page);
  expect(state.animation.owner).toBe('playground');
  expect(state.animation.actions).toEqual([]);
  expect(state.animation.bones.some(b=>b.angle>.3)).toBe(true);
}
async function move(page:Page,sign:number,joystick:boolean,walk=false) {
  if(joystick) {
    const box=(await page.locator('#joystick').boundingBox())!;
    await page.mouse.move(box.x+box.width*(.5+(walk?.17:.35)*sign),box.y+box.height*.5);
    await page.mouse.down();
    try {await poll(async()=>(await read(page)).clip).toBe(walk?'Walking':'Running');}
    finally {await page.mouse.up();}
  } else {
    const key=sign>0?'d':'a';
    await page.keyboard.down(key);
    try {await poll(async()=>(await read(page)).clip).toBe('Running');}
    finally {await page.keyboard.up(key);}
  }
  await idle(page);
}

test('restores the imported stance through 50 stops and 10 swing exits',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Uses the accelerated renderer for the recorded stress run.');
  test.setTimeout(340000);
  const origin=await testOrigin(process.env.NYET_FIXTURE_DIR??'dist');
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:942,height:468},hasTouch:true,
    recordVideo:{dir:info.outputPath('recording'),size:{width:942,height:468}}});
  const page=await context.newPage();
  const pause=()=>page.locator('#pause').click();
  try {
    await page.addInitScript(()=>{
      if(localStorage.getItem('nyet.adventure.v2'))return;
      localStorage.setItem('nyet.settings.v1',JSON.stringify({controls:'joystick',quality:'low',cameraMode:'fixed',music:false,effects:false}));
      localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:'dinosaur',worlds:{
        dinosaur:{version:1,position:{x:-38,z:27},collected:['trex-2'],discoveredBabies:['trex-2','brachiosaurus-1'],visited:[],victory:false}
      },completed:{}}));
    });
    await page.goto('/?qa');
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    await idle(page);
    await page.screenshot({path:info.outputPath('cold-dinosaur-stand.png')});
    for(let i=0;i<50;i++) await move(page,i%2===0?1:-1,i%5===0,i%10===0);
    await page.screenshot({path:info.outputPath('dinosaur-idle-after-50-stops.png')});
    await pause();await choose(page,'playground');
    for(let i=0;i<10;i++) {
      await swing(page);
      if(i===0) await page.screenshot({path:info.outputPath('swing-playing.png')});
      if(i%3===1) {
        await pause();await choose(page,'dinosaur');
        await move(page,1,true);
        await page.screenshot({path:info.outputPath('direct-switch-'+i+'.png')});
        await pause();await choose(page,'playground');
      } else {
        await page.getByRole('button',{name:'Stop Playing'}).click();
        await idle(page);
        if(i===0) await page.screenshot({path:info.outputPath('swing-stop-neutral.png')});
      }
    }
    await swing(page);
    await pause();
    await page.locator('[data-act="menu"]').click();
    await choose(page,'dinosaur');
    await idle(page);
    await expect(page.locator('#banana-number')).toHaveText('1 / 8');
    await page.screenshot({path:info.outputPath('main-menu-exit-dinosaur-idle.png')});
  } finally {await context.close();await origin.close();}
});

test('fresh saves stand correctly in every world without touching a swing',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use WebKit to record the world entries.');
  const origin=await testOrigin(process.env.NYET_FIXTURE_DIR??'dist');
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const page=await context.newPage();
  try {
    await page.addInitScript(()=>localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false})));
    await page.goto('/?qa');
    for(const [index,world] of ['jungle','beach','island','dinosaur','playground'].entries()) {
      if(index>0) await page.locator('#pause').click();
      await choose(page,world);
      await page.screenshot({path:info.outputPath(world+'-initial-idle.png')});
      await page.getByRole('button',{name:'Jump',exact:true}).click();
      await poll(async()=>(await read(page)).clip).toBe('Jump_Over_Obstacle');
      await idle(page);
      await page.setViewportSize({width:390,height:844});
      await expect(page.locator('#rotate-screen')).toBeVisible();
      await page.setViewportSize({width:844,height:390});
      await idle(page);
    }
    await page.reload();
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    await idle(page);
  } finally {await context.close();await origin.close();}
});
