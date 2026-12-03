import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { begin, open, snapshot, touch } from './driver';
import { bananas, distance, point } from '../../src/level';

type PhaseSnapshot=Awaited<ReturnType<typeof snapshot>> & {
  clip:string; clips:{name:string;duration:number}[]; limbPose:number[]; playbackRate:number;
  destination:{x:number;z:number}|null; projectedHeight:number; voiceMoving:boolean;
};
const phase=(page:Page)=>snapshot(page) as Promise<PhaseSnapshot>;
const projection=(page:Page,x:number,z:number,offset=0)=>page.evaluate(({x,z,offset})=>{
  const debug=window as unknown as {nyetProject:(x:number,z:number,offset:number)=>{x:number;y:number;visible:boolean}};
  return debug.nyetProject(x,z,offset);
},{x,z,offset});

test('bundled Meshopt rig, running limbs, idle, and one-shot jump',async({page,browserName},info)=>{
  test.skip(browserName!=='webkit','Use the accelerated WebKit renderer for pose sampling.');
  await page.setViewportSize({width:1366,height:768});
  await open(page);
  const loaded=await phase(page);
  expect(loaded.clips.map(c=>c.name)).toEqual(['Running','Walking','Jump_Over_Obstacle']);
  expect(loaded.clips[2].duration).toBeCloseTo(2);
  await begin(page);
  await expect.poll(async()=> (await phase(page)).clip).toBe('Idle');
  await page.waitForTimeout(350);
  const framed=(await phase(page)).projectedHeight/768;
  expect(framed).toBeGreaterThan(.22);
  expect(framed).toBeLessThan(.31);
  await page.screenshot({path:info.outputPath('desktop-camera.png')});
  await page.keyboard.down('d');
  try {
    await expect.poll(async()=> (await phase(page)).clip).toBe('Running');
    const first=await phase(page);
    await page.waitForTimeout(220);
    const second=await phase(page);
    expect(second.limbPose).not.toEqual(first.limbPose);
    expect(second.playbackRate).toBeGreaterThan(1);
    expect(distance(second.position,first.position)).toBeGreaterThan(.7);
  } finally { await page.keyboard.up('d'); }
  await expect.poll(async()=> (await phase(page)).clip).toBe('Idle');
  await page.keyboard.press('Space');
  await expect.poll(async()=> (await phase(page)).clip).toBe('Jump_Over_Obstacle');
  await expect.poll(async()=> (await phase(page)).grounded).toBe(false);
  await expect.poll(async()=> (await phase(page)).clip).toBe('Idle');
});

test('canvas picking goes around a fence, rejects a long press and yields to keys',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Use accelerated desktop input for this route.');
  const start=point(-77,42.3), goal=point(-77,36.4);
  await page.addInitScript(position=>{
    localStorage.setItem('nyet.adventure.v1',JSON.stringify({
      version:1,position,checkpoint:'home',visited:['home'],collected:[],victory:false
    }));
  },start);
  await open(page);
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await page.waitForTimeout(420);
  const target=await projection(page,goal.x,goal.z);
  expect(target.visible).toBe(true);
  await page.mouse.move(target.x,target.y);
  await page.mouse.down();
  await page.waitForTimeout(580);
  await page.mouse.up();
  expect((await phase(page)).destination).toBeNull();
  await page.mouse.click(target.x,target.y);
  await expect.poll(async()=> (await phase(page)).destination).not.toBeNull();
  await expect.poll(async()=> distance((await phase(page)).position,goal),{timeout:10000}).toBeLessThan(.55);
  await expect.poll(async()=> (await phase(page)).destination).toBeNull();
  const next=await projection(page,-78.5,34.4);
  await page.mouse.click(next.x,next.y);
  await expect.poll(async()=> (await phase(page)).destination).not.toBeNull();
  await page.keyboard.down('s');
  try { await expect.poll(async()=> (await phase(page)).destination).toBeNull(); }
  finally { await page.keyboard.up('s'); }
});

test('phone tap, icon-only controls, and slow analog walking',async({browser,browserName},info)=>{
  test.skip(browserName!=='chromium','Touch input uses Chromium CDP.');
  const context=await browser.newContext({
    baseURL:'http://127.0.0.1:4175',viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,
    recordVideo:{dir:info.outputPath('recordings'),size:{width:390,height:844}}
  });
  try {
    const page=await context.newPage();
    await open(page);
    await begin(page);
    const jump=page.getByRole('button',{name:'Jump',exact:true});
    await expect(jump).toHaveText('');
    await expect(jump.locator('svg')).toBeVisible();
    await expect(page.locator('#up svg')).toBeVisible();
    const move=await page.locator('#dpad').boundingBox();
    const jumpBox=await jump.boundingBox();
    expect(move!.x).toBeLessThan(jumpBox!.x);
    await page.waitForTimeout(410);
    const lead=await projection(page,-71.65,45.85);
    expect(lead.visible).toBe(true);
    await page.touchscreen.tap(lead.x,lead.y);
    await expect.poll(async()=> distance((await phase(page)).position,point(-71.65,45.85))).toBeLessThan(.55);
    const fruit=bananas[0];
    const target=await projection(page,fruit.x,fruit.z,.82);
    expect(target.visible).toBe(true);
    await page.touchscreen.tap(target.x,target.y);
    await expect(page.locator('#banana-number')).toHaveText('1 / 60',{timeout:12000});
    await expect.poll(async()=> (await phase(page)).destination).toBeNull();
    await page.screenshot({path:info.outputPath('phone-default-controls.png')});
    await page.getByRole('button',{name:'Pause'}).click();
    await page.getByRole('button',{name:'Settings'}).click();
    await page.locator('[data-setting=controls]').selectOption('joystick');
    await page.getByRole('button',{name:'Back',exact:true}).click();
    await page.getByRole('button',{name:'Keep Exploring'}).click();
    const stick=await touch(page);
    await stick.session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:stick.locations(.43,0)});
    try { await expect.poll(async()=> (await phase(page)).clip).toBe('Walking'); }
    finally { await stick.session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); }
    await expect.poll(async()=> (await phase(page)).clip).toBe('Idle');
  } finally { await context.close(); }
});

type SimulatedWindow=Window & {
  utter?:(text:string)=>void;
  packStatus?:string;
};
test('voice fails closed and mock local commands use the same movement and jump path',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Use the accelerated renderer for command timing.');
  await page.addInitScript(()=>{
    const state=window as SimulatedWindow;
    state.packStatus='unavailable';
    class LocalRecognizer {
      static async available(options:{processLocally:boolean;langs:string[]}) {
        if(!options.processLocally || options.langs[0]!=='ms-MY') throw new Error('Non-local request');
        return state.packStatus;
      }
      processLocally=false;
      onresult?:(event:unknown)=>void;
      start() {
        if(!this.processLocally) throw new Error('Remote recognition attempted');
        state.utter=text=>this.onresult?.({resultIndex:0,results:[{isFinal:true,0:{transcript:text}}]});
      }
      abort() { state.utter=undefined; }
    }
    Object.defineProperty(window,'SpeechRecognition',{value:LocalRecognizer,configurable:true});
  });
  await open(page);
  await page.getByRole('button',{name:'Settings'}).click();
  await page.locator('[data-setting=voice]').check();
  await page.locator('[data-setting=voiceEngine]').selectOption('browser');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await begin(page);
  const mic=page.getByRole('button',{name:'Speak a Command'});
  await mic.click();
  await expect(page.locator('#toast')).toHaveText('On-device speech is unavailable for this language.');
  await page.evaluate(()=>{(window as SimulatedWindow).packStatus='available';});
  const say=async(text:string)=>{
    await mic.click();
    await expect(mic).toHaveAttribute('aria-pressed','true');
    await page.evaluate(words=>(window as SimulatedWindow).utter?.(words),text);
  };
  await say('Nyet, Jalan ke kanan');
  await expect.poll(async()=> (await phase(page)).clip).toBe('Running');
  await page.keyboard.down('a');
  try { await expect.poll(async()=> (await phase(page)).voiceMoving).toBe(false); }
  finally { await page.keyboard.up('a'); }
  await say('Terus');
  await expect.poll(async()=> (await phase(page)).voiceMoving).toBe(true);
  await page.getByRole('button',{name:'Stop Movement'}).click();
  expect((await phase(page)).voiceMoving).toBe(false);
  await say('Lompat');
  await expect.poll(async()=> (await phase(page)).clip).toBe('Jump_Over_Obstacle');
  await expect.poll(async()=> (await phase(page)).grounded).toBe(true);
});

test('tapping the decorative pond rejects the destination',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Use the accelerated renderer for world picking.');
  await page.addInitScript(()=>{
    localStorage.setItem('nyet.adventure.v1',JSON.stringify({
      version:1,position:{x:-49,z:-13.8},checkpoint:'garden',visited:['garden'],collected:[],victory:false
    }));
  });
  await open(page);
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await page.waitForTimeout(450);
  const water=await projection(page,-49,-18.8);
  expect(water.visible).toBe(true);
  await page.mouse.click(water.x,water.y);
  await expect(page.locator('#toast')).toHaveText('Choose a clear spot on the ground.');
  expect((await phase(page)).destination).toBeNull();
});