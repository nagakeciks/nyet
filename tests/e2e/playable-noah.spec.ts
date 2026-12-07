import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { adventures } from '../../src/adventures';
import { companionSpot } from '../../src/character-party';
import { babies } from '../../src/dinosaur-land';
import { distance } from '../../src/level';
import type { Point } from '../../src/level';
import { activities, equipment } from '../../src/playground-layout';
import type { CharacterId } from '../../src/character-id';
import type { Progress } from '../../src/persistence';
import { chooseWorld, cross, keyboard } from './driver';
import { testOrigin } from './pwa-origin';

const fixture=process.env.NYET_FIXTURE_DIR??'dist';
const noahAsset='/assets/characters/noah/Noah.glb';
const sizes=[[667,375],[800,360],[844,390],[926,428],[932,430],[1024,768],[1180,820],[1366,768],[1920,1080]];
interface State {
  activeCharacter:CharacterId; screen:string; world:keyof typeof adventures; position:Point & {y:number}; buddyPosition:Point;
  collected:string[]; clip:string; grounded:boolean; landed:number; fps:number; drawCalls:number; triangles:number;
  destination:Point|null; projectedHeight:number; orientationBlocked:boolean;
  noah?:{visible:boolean;phase:number;speed:number}; avatars:Record<CharacterId,boolean>;
  dinosaurs:{id:string;state:string;position:Point}[];
  animation:{owner:string;actions:{clip:string;weight:number;loop:number}[];root:number[];
    bones:{angle:number;offset:number;scaleDelta:number}[]};
  playground?:{phase:string;activity:string;clip:string;bubbles:{alive:number}};
  cast:string[];props:(string|null)[];
}
const read=(page:Page)=>page.evaluate(()=>(window as unknown as {nyetQA:()=>State}).nyetQA());
const check=<T>(read:()=>Promise<T>)=>expect.poll(read,{timeout:40000,intervals:[35,65,100,180]});
const pause=(page:Page)=>page.locator('#pause').click();
const switchButton=(page:Page)=>page.locator('#character-switch');
const groundIdle=(s:State)=>s.screen==='game'&&s.grounded&&s.landed===0&&s.clip==='Idle'&&
  s.animation.owner==='locomotion'&&s.animation.actions.length===1&&s.animation.actions[0].weight>.99&&
  s.animation.bones.length===13&&s.animation.bones.every(bone=>bone.angle<.012&&bone.offset<.0003&&bone.scaleDelta<.0003);
const idle=(page:Page)=>check(async()=>groundIdle(await read(page))).toBe(true);
const role=(page:Page,id:CharacterId)=>check(async()=>{
  const state=await read(page);
  return state.screen==='game'?state.activeCharacter:null;
}).toBe(id);

async function project(page:Page,p:Point,y:number) {
  return page.evaluate(({p,y})=>(window as unknown as {nyetProject:(x:number,z:number,y:number)=>{
    x:number;y:number;visible:boolean;
  }}).nyetProject(p.x,p.z,y),{p,y});
}

async function pressStick(page:Page,direction:number,slow:boolean) {
  const box=(await page.locator('#joystick').boundingBox())!;
  await page.mouse.move(box.x+box.width*(.5+direction*(slow?.165:.34)),box.y+box.height*.5);
  await page.mouse.down();
}

test('retains stable animation through 100 movement stops, 40 jumps and 30 switches',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use accelerated WebKit for the recorded stress run.');
  test.setTimeout(440000);
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:926,height:428},hasTouch:true,
    recordVideo:{dir:info.outputPath('video'),size:{width:926,height:428}}});
  const page=await context.newPage();
  try {
    await page.addInitScript(()=>{
      if(!localStorage.getItem('nyet.settings.v1'))
        localStorage.setItem('nyet.settings.v1',JSON.stringify({cameraMode:'fixed',music:false,effects:false,quality:'low'}));
    });
    await page.goto('/?qa');
    await chooseWorld(page,'playground');
    for(const [index,id] of (['nyet','noah'] as const).entries()) {
      if(index) {await switchButton(page).click();await role(page,id);}
      await idle(page);
      await page.screenshot({path:info.outputPath(id+'-standing.png')});
      for(let i=0;i<50;i++) {
        const walking=i%5===0;
        await pressStick(page,i%2===0?1:-1,walking);
        try {
          await check(async()=> (await read(page)).clip).toBe(walking?'Walking':'Running');
          if(i<2) await page.screenshot({path:info.outputPath(id+'-'+(walking?'walking':'running')+'.png')});
        } finally {await page.mouse.up();}
        await idle(page);
      }
      const expected=id==='nyet'?'Jump_Over_Obstacle':'Jump_Over_Obstacle_2';
      for(let i=0;i<20;i++) {
        const start=(await read(page)).position;
        const moving=i>15;
        const samples=page.evaluate(()=>new Promise<{flight:boolean;landed:boolean;peak:number}>((resolve,reject)=>{
          const qa=(window as unknown as {nyetQA:()=>State}).nyetQA;
          const floor=qa().position.y,start=performance.now();
          let flight=false,peak=0;
          const tick=()=>{
            const state=qa();
            flight ||= !state.grounded;
            peak=Math.max(peak,state.position.y-floor);
            if(flight&&state.grounded) resolve({flight,landed:state.landed>0,peak});
            else if(performance.now()-start>3500) reject(new Error('Jump did not return to safe ground'));
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }));
        if(moving) await page.keyboard.down(i%2===0?'a':'d');
        await page.locator('#jump').click();
        try {
          await check(async()=> {const s=await read(page);return !s.grounded&&s.clip===expected;}).toBe(true);
          const flight=await read(page);
          expect(Math.abs(flight.animation.root[1]-flight.position.y)).toBeLessThan(.01);
          if(i===0) {
            await page.screenshot({path:info.outputPath(id+'-airborne.png')});
          }
        } finally {if(moving) await page.keyboard.up(i%2===0?'a':'d');}
        const jump=await samples;
        expect(jump.landed).toBe(true);
        expect(jump.peak).toBeGreaterThan(.75);
        expect(jump.peak).toBeLessThan(1.5);
        await idle(page);
        if(i===0) await page.screenshot({path:info.outputPath(id+'-after-landing.png')});
        if(!moving) expect(distance((await read(page)).position,start)).toBeLessThan(.025);
      }
    }
    for(let i=0;i<30;i++) {
      const before=await read(page),next=before.activeCharacter==='nyet'?'noah':'nyet';
      await switchButton(page).click();
      await role(page,next);
      const after=await read(page);
      expect(after.world).toBe('playground');
      expect(distance(after.position,before.buddyPosition)).toBeLessThan(.9);
      expect(after.avatars).toEqual({nyet:true,noah:true});
      expect(after.destination).toBeNull();
      if(i===0||i===29) await page.screenshot({path:info.outputPath('switch-'+next+'.png')});
    }
    await pause(page);
    await page.reload();
    await page.locator('[data-act=continue]').click();
    await role(page,'noah');
    await idle(page);
  } finally {await context.close();await origin.close();}
});

test('uses the correct character rigs in every playground activity for both player choices',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use accelerated WebKit for rendered activities.');
  test.setTimeout(230000);
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:1024,height:540},hasTouch:true,
    recordVideo:{dir:info.outputPath('video'),size:{width:1024,height:540}}});
  const page=await context.newPage();
  try {
    await page.addInitScript(()=>{
      localStorage.removeItem('nyet.adventure.v2');
      localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false}));
    });
    for(const id of ['noah','nyet'] as const) for(const activity of activities) {
      await page.goto('/?qa');
      await chooseWorld(page,'playground',id);
      await role(page,id);await idle(page);
      const hit=await project(page,equipment[activity],1.35);
      expect(hit.visible).toBe(true);
      await page.mouse.click(hit.x,hit.y);
      const phase=activity==='slide'?'climb':'play';
      await check(async()=> {
        const s=await read(page);
        return s.playground?.phase===phase&&!s.avatars.noah;
      }).toBe(true);
      const playing=await read(page);
      expect(playing.avatars.noah).toBe(false);
      expect(playing.avatars.nyet).toBe(true);
      await page.screenshot({path:info.outputPath(id+'-'+activity+'.png')});
      await switchButton(page).click();
      await role(page,id);
      await expect(page.locator('#toast')).toContainText('Finish playing before switching characters.');
      await page.locator('#stop-playing').click();
      await check(async()=> (await read(page)).playground?.phase).toBe('idle');
      await idle(page);
      expect((await read(page)).avatars).toEqual({nyet:true,noah:true});
      if(activity==='swing'||activity==='bubble_play') await page.screenshot({path:info.outputPath(id+'-'+activity+'-idle.png')});
    }
  } finally {await context.close();await origin.close();}
});

test('offers two localized portraits at all landscape sizes and switches offline with the saved character',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use installed-style mobile WebKit and a real offline cache.');
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:844,height:390},
    isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage();
  try {
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'standalone',{value:true});
      if(!localStorage.getItem('nyet.settings.v1')) localStorage.setItem('nyet.settings.v1',JSON.stringify({language:'ms',quality:'low'}));
    });
    await page.goto('/?qa');
    await page.locator('[data-act=worlds]').click();
    await page.locator('[data-act="download:playground"]').click();
    await expect(page.locator('[data-card=playground] [data-offline]')).toHaveAttribute('data-offline','offline',{timeout:50000});
    expect(origin.requests.get(noahAsset)).toBe(1);
    await context.setOffline(true);
    await page.locator('[data-act="select:playground"]').click();
    await expect(page.getByRole('heading',{name:'Pilih Watak Anda'})).toBeVisible();
    await expect(page.locator('.character-card img')).toHaveCount(2);
    for(const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      for(const id of ['nyet','noah']) {
        const button=page.locator('[data-act="play:'+id+'"]');
        await expect(button).toBeInViewport({ratio:.99});
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await page.screenshot({path:info.outputPath('picker-'+width+'x'+height+'.png')});
    }
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('#rotate-screen')).toBeVisible();
    await page.screenshot({path:info.outputPath('portrait-picker-paused.png')});
    await page.setViewportSize({width:844,height:390});
    await page.getByRole('button',{name:'Main sebagai Noah'}).tap();
    await role(page,'noah');
    await idle(page);
    await switchButton(page).tap();
    await role(page,'nyet');
    await switchButton(page).tap();
    await role(page,'noah');
    await page.screenshot({path:info.outputPath('offline-noah.png')});
    await pause(page);
    await page.reload();
    await page.getByRole('button',{name:'Teruskan Pengembaraan'}).tap();
    await role(page,'noah');
    await idle(page);
    expect(origin.requests.get(noahAsset)).toBe(1);
  } finally {await context.close();await origin.close();}
});

test('shares world progress, transfers dinosaur followers and preserves the cinematic casts',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use accelerated WebKit for all rendered worlds and cast checks.');
  test.setTimeout(220000);
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:1120,height:630},serviceWorkers:'block',
    recordVideo:{dir:info.outputPath('video'),size:{width:1120,height:630}}});
  const page=await context.newPage();
  const seed=async(world:State['world'],id:CharacterId,data:Partial<Progress>)=>{
    await page.evaluate(({world,id,data})=>{
      sessionStorage.setItem('playable-fixture',JSON.stringify({world,id,data}));
    },{world,id,data});
    await page.reload();
    await page.locator('[data-act=continue]').click();
    await role(page,id);
  };
  try {
    await page.addInitScript(()=>{
      const fixture=sessionStorage.getItem('playable-fixture');
      if(!fixture) return;
      sessionStorage.removeItem('playable-fixture');
      const {world,id,data}=JSON.parse(fixture);
      localStorage.setItem('nyet.settings.v1',JSON.stringify({activeCharacterId:id,quality:'low',cameraMode:'fixed',music:false,effects:false}));
      localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:world,worlds:{[world]:{
        version:1,collected:[],visited:[],checkpoint:null,victory:false,...data
      }}}));
    });
    await page.goto('/?qa');
    for(const world of ['jungle','beach','island','dinosaur'] as const) {
      const def=adventures[world],map=def.collision();
      const item=world==='dinosaur'?babies[0]:def.items[0];
      const at={x:item.x,z:item.z};
      const buddy=companionSpot(map,at,[{...at,radius:4}])??companionSpot(map,at);
      await seed(world,'noah',{position:at,character:'noah',
        ...(buddy?{companion:{id:'nyet',position:buddy,facing:Math.PI}}:{})});
      await idle(page);
      if(world==='dinosaur') {
        await check(async()=> (await read(page)).dinosaurs.find(a=>a.id===item.id)?.state).not.toBe('missing');
      } else await check(async()=> (await read(page)).collected).toContain(item.id);
      const initial=await read(page);
      expect(initial.world).toBe(world);
      expect(initial.noah?.visible??false).toBe(false);
      expect(initial.avatars).toEqual({nyet:true,noah:true});
      await page.screenshot({path:info.outputPath(world+'-noah-objective.png')});
      await page.setViewportSize({width:932,height:430});
      await switchButton(page).click();
      await role(page,'nyet');
      if(world==='dinosaur') {
        const follower=(await read(page)).dinosaurs.find(a=>a.id===item.id)!;
        expect(follower.state).not.toBe('missing');
        expect(distance(follower.position,initial.dinosaurs.find(a=>a.id===item.id)!.position)).toBeLessThan(2);
      } else expect((await read(page)).collected).toContain(item.id);
      await page.screenshot({path:info.outputPath(world+'-switched-to-nyet.png')});
      await page.setViewportSize({width:1120,height:630});

      for(const id of ['noah','nyet'] as const) {
        await seed(world,id,{position:def.destination,collected:def.items.map(item=>item.id)});
        await expect(page.locator('#story-interact')).toBeVisible();
        await page.locator('#story-interact').click();
        if(world==='jungle') {
          await check(async()=>{
            const {cast,props}=await read(page);
            return cast.length===5&&cast.every(clip=>clip==='eating')&&props.every(prop=>prop==='banana');
          }).toBe(true);
        }
        await check(async()=> (await read(page)).avatars.noah).toBe(id==='noah');
        await page.screenshot({path:info.outputPath(world+'-story-'+id+'.png')});
        await page.locator('#story-skip').click();
        await check(async()=> (await read(page)).screen).toBe('victory');
        await page.locator('[data-act=explore]').click();
        await role(page,id);
        await idle(page);
        expect((await read(page)).collected).toHaveLength(def.items.length);
      }
    }

    await seed('jungle','nyet',{position:adventures.jungle.spawn});
    await check(async()=> (await read(page)).noah?.speed??0).toBeGreaterThan(.9);
    await page.screenshot({path:info.outputPath('cycling-noah.png')});
    await switchButton(page).click();
    await role(page,'noah');
    expect((await read(page)).noah?.visible).toBe(false);
    const start=await read(page);
    const route=adventures.jungle.zones[0].path;
    const next=[...route].sort((a,b)=>Math.abs(distance(a,start.position)-10)-Math.abs(distance(b,start.position)-10))[0];
    await cross(page,keyboard(page,true),next);
    await check(async()=>distance((await read(page)).buddyPosition,start.buddyPosition)).toBeGreaterThan(1);
    await switchButton(page).click();
    await role(page,'nyet');
    await check(async()=> {
      const s=await read(page);
      return !s.avatars.noah&&s.noah?.visible===true&&s.noah.speed>.9;
    }).toBe(true);
  } finally {await context.close();await origin.close();}
});
