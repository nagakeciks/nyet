import { expect,test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { open,snapshot } from './driver';
import { distance,point } from '../../src/level';
import { makeCollision, scenery } from '../../src/scenery-data';

type CameraSnapshot=Awaited<ReturnType<typeof snapshot>> & {
  camera:{yaw:number;headingYaw:number;mode:string;eye:number[];focus:number[];boom:number;faded:number;checked:number};
  destination:{x:number;z:number}|null;
  projectedHeight:number;
};
const read=(page:Page)=>snapshot(page) as Promise<CameraSnapshot>;
const collision=makeCollision();
const corridor=()=>{
  for(let z=40;z>=-38;z-=2) for(let x=-68;x<=64;x+=2) {
    if(Array.from({length:61},(_,i)=>point(x-15+i*.5,z)).every(p=>collision.valid(p))) return point(x,z);
  }
  throw new Error('No clear regression test corridor');
};

for(const direction of [-1,1]) {
  test('Hybrid Smart Follow holds yaw when a held '+(direction<0?'left':'right')+' input stays on its screen axis',async({page,browserName},info)=>{
    test.skip(browserName!=='webkit','The accelerated WebKit renderer makes the held movement timing reproducible.');
    const start=corridor();
    await page.addInitScript(position=>{
      localStorage.setItem('nyet.adventure.v1',JSON.stringify({
        version:1,position,checkpoint:'garden',visited:['home','garden'],collected:['home-1'],victory:false
      }));
    },start);
    await open(page);
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    const before=await read(page);
    expect(before.camera.mode).toBe('smart');
    const key=direction<0?'ArrowLeft':'ArrowRight';
    await page.keyboard.down(key);
    try {
      const inCameraAxes=({position}:CameraSnapshot)=>{
        const dx=position.x-before.position.x,dz=position.z-before.position.z;
        const yaw=before.camera.yaw;
        return {x:dx*Math.cos(yaw)-dz*Math.sin(yaw),z:dx*Math.sin(yaw)+dz*Math.cos(yaw)};
      };
      await expect.poll(async()=>inCameraAxes(await read(page)).x*direction,{timeout:5000}).toBeGreaterThan(5);
      const state=await read(page);
      expect(state.camera.yaw).toBeCloseTo(before.camera.yaw,2);
      expect(Math.abs(inCameraAxes(state).z)).toBeLessThan(.18);
      expect(collision.valid(state.position)).toBe(true);
      expect(state.camera.checked).toBeLessThan(scenery.length/4);
      await page.screenshot({path:info.outputPath('sustained-input.png')});
    } finally { await page.keyboard.up(key); }
    await expect.poll(async()=>Math.hypot((await read(page)).velocity.x,(await read(page)).velocity.z)).toBeLessThan(.12);
    const stationary=await read(page);
    await page.waitForTimeout(350);
    expect((await read(page)).camera.headingYaw).toBeCloseTo(stationary.camera.headingYaw,2);
  });
}

test('legacy save, language, controller preferences and cached adventure survive removal of voice',async({page,context})=>{
  const resourceRequests:string[]=[];
  context.on('request',request=>resourceRequests.push(request.url()));
  await page.route('**/__stabilization_fixture__',route=>route.fulfill({
    contentType:'text/html',body:'<!doctype html><title>Legacy storage fixture</title>'
  }));
  await page.goto('/__stabilization_fixture__');
  await page.evaluate(async()=>{
    const progress={version:1,position:{x:-49,z:-14.5},checkpoint:'garden',
      visited:['home','forest','garden'],collected:['home-1','forest-1'],victory:false};
    localStorage.setItem('nyet.adventure.v1',JSON.stringify(progress));
    localStorage.setItem('nyet.settings.v1',JSON.stringify({
      language:'ms',controls:'joystick',size:'large',camera:'wide',quality:'low',
      leftHanded:true,voice:true,speechLanguage:'en-US',voiceEngine:'whisper'
    }));
    await caches.open('nyet-whisper-q8-v1-legacy-fixture');
    await caches.open('nyet-voice-code-v1');
  });
  await page.addInitScript(()=>{
    const used=()=>{document.documentElement.dataset.speechAttempt='true';};
    if(navigator.mediaDevices) navigator.mediaDevices.getUserMedia=async()=>{
      used();
      throw new Error('Unexpected microphone request');
    };
    Object.defineProperty(window,'SpeechRecognition',{value:class {
      constructor(){used();}
      static available(){used();}
    }});
    window.Worker=new Proxy(window.Worker,{construct(target,args) {
      const decoderWorker=String(args[0]).startsWith('blob:'+location.origin+'/');
      if(!decoderWorker) used();
      return Reflect.construct(target,args);
    }});
  });
  await page.goto('/?qa');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.lang)).toBe('ms');
  await expect(page.getByRole('heading',{level:1})).toBeVisible();
  await page.locator('[data-act=how]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).not.toContainText(/microphone|whisper|kawalan suara|mikrofon/i);
  await page.locator('[data-act=back]').click();
  await page.locator('[data-act=settings]').click();
  await expect(page.getByRole('dialog')).not.toContainText(/voice|whisper|suara|mikrofon/i);
  await expect(page.locator('[data-setting=camera]')).toHaveValue('wide');
  await expect(page.locator('[data-setting=cameraMode]')).toHaveValue('smart');
  await expect(page.locator('[data-setting=quality]')).toHaveValue('low');
  await expect(page.locator('[data-setting=controls]')).toHaveValue('joystick');
  await expect(page.locator('[data-setting=leftHanded]')).toBeChecked();
  await page.locator('[data-setting=language]').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await page.getByRole('button',{name:'Back'}).click();
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  const state=await read(page);
  expect(distance(state.position,point(-49,-14.5))).toBeLessThan(.05);
  expect(state.checkpoints).toEqual(['home','forest','garden']);
  expect(state.collected).toEqual(['home-1','forest-1']);
  await expect(page.locator('#microphone,[data-setting=voice],[data-setting=speechLanguage],[data-setting=voiceEngine]')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-speech-attempt','true');
  await expect.poll(()=>page.evaluate(async()=>{
    const names=await caches.keys();
    return names.filter(name=>name.includes('whisper')||name.includes('voice-code')).length;
  })).toBe(0);
  expect(resourceRequests.filter(url=>/huggingface|whisper|onnx|voice-runtime|voice-capture|\/assets\/voice\//i.test(url))).toEqual([]);
});

test('Fixed Camera recenter preserves a world-space tap destination',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Use accelerated picking and follow timing.');
  const start=point(-77,42.3),goal=point(-77,36.4);
  await page.addInitScript(position=>{
    localStorage.setItem('nyet.adventure.v1',JSON.stringify({
      version:1,position,checkpoint:'home',visited:['home'],collected:[],victory:false
    }));
    localStorage.setItem('nyet.settings.v1',JSON.stringify({cameraMode:'fixed'}));
  },start);
  await open(page);
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await expect.poll(async()=> (await read(page)).camera.boom).toBeGreaterThan(1);
  const target=await page.evaluate(({x,z})=>(window as unknown as {
    nyetProject(x:number,z:number):{x:number;y:number;visible:boolean};
  }).nyetProject(x,z),goal);
  expect(target.visible).toBe(true);
  await page.mouse.click(target.x,target.y);
  await expect.poll(async()=>!!(await read(page)).destination).toBe(true);
  const destination=(await read(page)).destination;
  await page.getByRole('button',{name:'Recenter Camera'}).click();
  expect((await read(page)).destination).toEqual(destination);
  expect((await read(page)).camera.mode).toBe('fixed');
  await expect.poll(async()=> (await read(page)).destination,{timeout:12000}).toBeNull();
});

test('tap travel turns Hybrid Smart Follow and manual input immediately holds it',async({page,browserName},info)=>{
  test.skip(browserName!=='webkit','The accelerated WebKit renderer makes route timing reproducible.');
  const position=point(-12,29);
  await page.addInitScript(position=>{
    localStorage.setItem('nyet.adventure.v1',JSON.stringify({
      version:1,position,checkpoint:'home',visited:['home'],collected:[],victory:false
    }));
  },position);
  await open(page);
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await expect.poll(async()=>{
    const [x,,z]=(await read(page)).camera.focus;
    return distance(position,point(x,z));
  }).toBeLessThan(4);
  const before=(await read(page)).camera.yaw;
  const candidates=[point(-5,20),point(-19,20),point(-3,24),point(-21,24),point(-7,19),point(-17,19)];
  const valid=candidates.filter(goal=>Array.from({length:31},(_,i)=>
    point(position.x+(goal.x-position.x)*i/30,position.z+(goal.z-position.z)*i/30)).every(p=>collision.valid(p)));
  const marker=await page.evaluate(goals=>{
    const debug=window as unknown as {
      nyetProject:(x:number,z:number)=>{x:number;y:number;visible:boolean};
    };
    return goals.map(goal=>debug.nyetProject(goal.x,goal.z)).find(p=>p.visible&&p.y>104&&p.y<innerHeight-30);
  },valid);
  expect(marker).toBeDefined();
  await page.mouse.click(marker!.x,marker!.y);
  await expect.poll(async()=>Math.abs((await read(page)).camera.yaw-before)).toBeGreaterThan(.075);
  await page.screenshot({path:info.outputPath('tap-follow.png')});
  await page.keyboard.down('ArrowRight');
  try {
    await expect.poll(async()=> (await read(page)).destination).toBeNull();
    const held=(await read(page)).camera.yaw;
    await page.waitForTimeout(400);
    expect((await read(page)).camera.yaw).toBeCloseTo(held,2);
  } finally {await page.keyboard.up('ArrowRight');}
  await expect.poll(async()=>Math.hypot((await read(page)).velocity.x,(await read(page)).velocity.z)).toBeLessThan(.12);
  const stopped=(await read(page)).camera.yaw;
  const viewport=page.viewportSize()!;
  await page.mouse.move(viewport.width*.52,viewport.height*.55);
  await page.mouse.down();
  await page.mouse.move(viewport.width*.67,viewport.height*.55,{steps:8});
  await page.mouse.up();
  await expect.poll(async()=>Math.abs((await read(page)).camera.yaw-stopped)).toBeGreaterThan(.30);
  expect((await read(page)).destination).toBeNull();
  await page.screenshot({path:info.outputPath('drag-orbit.png')});
});
