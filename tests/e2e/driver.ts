import { expect } from '@playwright/test';
import type { CDPSession, Page } from '@playwright/test';
import { bananas, picnic, distance, point, zones } from '../../src/level';
import type { Point } from '../../src/level';
import { Navigation } from '../../src/navigation';
import { makeIslandCollision } from '../../src/island';
import { makeBeachCollision } from '../../src/beach';
import { makeDinosaurCollision } from '../../src/dinosaur-land';
import type { WorldId } from '../../src/adventures';
import { makeCollision } from '../../src/scenery-data';

export interface Snapshot {
  position: Point & {y:number}; velocity:Point; grounded:boolean; collected:string[]; checkpoints:string[];
  actualMonkey:boolean; screen:string; victory:boolean; fps:number; drawCalls:number; triangles:number; hint:Point[];
  world:WorldId;
  dinosaurs?:{id:string;state:string;position:Point}[];dinosaurModels?:{id:string;clip:string;height:number;visible:boolean}[]; orientationBlocked:boolean; story:string|null; storyTime:number; cast:string[];
  castle:number; available:string[]; camera:{yaw:number};
  animation?:{owner:string;bones:{angle:number;offset:number;scaleDelta:number}[]};
}
export async function snapshot(page:Page):Promise<Snapshot> {
  return page.evaluate(()=> (window as unknown as {nyetQA:()=>Snapshot}).nyetQA());
}
export async function open(page:Page) {
  await page.goto('/?qa');
  await expect(page.getByRole('heading',{name:"Nyet's Little Adventure"})).toBeVisible({timeout:45_000});
}
export async function chooseWorld(page:Page,id:Snapshot['world'],character:'nyet'|'noah'='nyet') {
  await page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
  await page.locator('[data-act="select:'+id+'"]').click();
  await page.locator('[data-act="play:'+character+'"]').click();
}
export async function resume(page:Page) {
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await expect(page.locator('#hud')).toBeVisible({timeout:45000});
}
export async function begin(page:Page) {
  await chooseWorld(page,'jungle');
  await expect(page.locator('#hud')).toBeVisible({timeout:45000});
  await expect(page.locator('#banana-number')).toHaveText('0 / 60');
  expect((await snapshot(page)).actualMonkey).toBe(true);
}
type Drive={ guided?:boolean; guideDistance?:number; steer(dx:number,dz:number,d:number):Promise<void>; release():Promise<void> };
export function keyboard(page:Page,precise=false):Drive {
  let pressed=new Set<string>();
  async function set(keys:string[]) {
    const next=new Set(keys);
    for(const key of pressed) if(!next.has(key)) await page.keyboard.up(key);
    for(const key of next) if(!pressed.has(key)) await page.keyboard.down(key);
    pressed=next;
  }
  return {
    guided:true,guideDistance:precise?.87:undefined,
    steer:async(dx,dz)=>{
      const keys=[];
      const angle=precise?.19:.42;
      if(Math.abs(dx)>angle*Math.abs(dz)) keys.push(dx>0?'d':'a');
      if(Math.abs(dz)>angle*Math.abs(dx)) keys.push(dz>0?'s':'w');
      await set(keys);
    },
    release:()=>set([])
  };
}

export async function touch(page:Page):Promise<Drive & {session:CDPSession; locations:(x:number,z:number)=>{x:number;y:number;id:number}[]}> {
  const session=await page.context().newCDPSession(page);
  const box=await page.locator('#joystick').boundingBox();
  if(!box) throw new Error('No touch joystick');
  const x=box.x+box.width/2;
  const y=box.y+box.height/2;
  const size=box.width*.36;
  let held=false;
  const locations=(dx:number,dz:number)=>[{x:x+dx*size,y:y+dz*size,id:1}];
  return {
    session, locations,
    async steer(dx,dz,d) {
      const length=Math.hypot(dx,dz);
      const strength=d<3.4?.45:1;
      await session.send('Input.dispatchTouchEvent',{
        type:held?'touchMove':'touchStart',touchPoints:locations(dx/length*strength,dz/length*strength)
      });
      held=true;
    },
    async release() {
      if(held) await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      held=false;
    }
  };
}

async function drive(page:Page,controls:Drive,target:Point,tolerance=.84) {
  const start=Date.now();
  const origin=(await snapshot(page)).position;
  const length=distance(origin,target);
  while(Date.now()-start<14_000) {
    const state=await snapshot(page);
    if(state.victory) return;
    const p=state.position;
    const d=distance(p,target);
    if(d<=tolerance) { await controls.release(); return; }
    let aim=target;
    if(controls.guided && length>2) {
      const dx=(target.x-origin.x)/length,dz=(target.z-origin.z)/length;
      const along=Math.max(0,Math.min(length,(p.x-origin.x)*dx+(p.z-origin.z)*dz+(controls.guideDistance??1.8)));
      aim=point(origin.x+dx*along,origin.z+dz*along);
    }
    const yaw=state.camera.yaw,dx=aim.x-p.x,dz=aim.z-p.z;
    await controls.steer(dx*Math.cos(yaw)-dz*Math.sin(yaw),dx*Math.sin(yaw)+dz*Math.cos(yaw),d);
    await page.waitForTimeout(67);
  }
  throw new Error('Movement stalled toward '+JSON.stringify(target)+' from '+JSON.stringify(await snapshot(page)));
}

function courseFor(route:Point[],targets:Point[]) {
  const points:Point[]=[route[0]];
  for(let i=1;i<route.length;i++) {
    const a=route[i-1],b=route[i];
    const dx=b.x-a.x,dz=b.z-a.z;
    const length=dx*dx+dz*dz;
    const onLeg=targets.map(t=>({t,k:((t.x-a.x)*dx+(t.z-a.z)*dz)/length})).filter(({t,k})=>
      k>=0&&k<=1&&distance(t,point(a.x+dx*k,a.z+dz*k))<1e-6
    );
    points.push(...onLeg.sort((m,n)=>m.k-n.k).map(item=>item.t),b);
  }
  return points;
}
const map=makeCollision();
const nav=new Navigation(p=>map.valid(p));
const roomy=new Navigation(p=>[point(0,0),point(.55,0),point(-.55,0),point(0,.55),point(0,-.55)].every(n=>map.valid(point(p.x+n.x,p.z+n.z))));
const beach=makeBeachCollision();
const beachNav=new Navigation(p=>beach.valid(p));
const beachRoomy=new Navigation(p=>[point(0,0),point(.55,0),point(-.55,0),point(0,.55),point(0,-.55)].every(n=>beach.valid(point(p.x+n.x,p.z+n.z))));
const island=makeIslandCollision();
const islandNav=new Navigation(p=>island.valid(p));
const islandRoomy=new Navigation(p=>island.valid(p,1.03));
const dinosaur=makeDinosaurCollision();
const dinosaurNav=new Navigation(p=>dinosaur.valid(p,.75));
const dinosaurRoomy=new Navigation(p=>dinosaur.valid(p,1.02));
const dinosaurNormal=new Navigation(p=>dinosaur.valid(p));
export async function cross(page:Page,controls:Drive,target:Point) {
  const {world,position}=await snapshot(page);
  const plan=world==='dinosaur'?dinosaurRoomy.path(position,[target])??dinosaurNav.path(position,[target])??dinosaurNormal.path(position,[target]):
    world==='island'?islandRoomy.path(position,[target])??islandNav.path(position,[target]):
    world==='beach'?beachRoomy.path(position,[target])??beachNav.path(position,[target]):
    roomy.path(position,[target])??nav.path(position,[target]);
  if(!plan) throw new Error('Missing route to '+JSON.stringify(target));
  for (const p of plan.points) await drive(page,controls,p);
}

function connect(route:Point[],target:Point) {
  let best=route[0];
  for(let i=1;i<route.length;i++) {
    const a=route[i-1],b=route[i];
    const dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((target.x-a.x)*dx+(target.z-a.z)*dz)/(dx*dx+dz*dz)));
    const p=point(a.x+t*dx,a.z+t*dz);
    if(distance(p,target)<distance(best,target)) best=p;
  }
  return point(best.x,best.z);
}

export async function finish(page:Page,controls:Drive,capture?:(label:string)=>Promise<void>) {
  await begin(page);
  if(capture) await capture('monkeys-home');
  await page.getByRole('button',{name:'Hint'}).click();
  expect((await snapshot(page)).hint.length).toBeGreaterThan(0);
  for(const zone of zones) {
    const main=bananas.filter(b=>b.zone===zone.id&&!b.bonus);
    const bonus=bananas.filter(b=>b.zone===zone.id&&b.bonus);
    const entrance=connect(zone.path,zone.detour[0]);
    const exit=connect(zone.path,zone.detour[zone.detour.length-1]);
    const itinerary=courseFor(zone.path,[...main,entrance,exit]);
    const start=itinerary.indexOf(entrance);
    const end=itinerary.lastIndexOf(exit);
    expect(end).toBeGreaterThan(start);
    const detour=async()=>{
      for(const p of courseFor(zone.detour,bonus)) {
        await drive(page,controls,p);
        if(capture && zone.id==='garden' && p.x===-49) await capture('waterfall-pond-boundary');
      }
      await drive(page,controls,exit);
    };
    for(const [i,p] of itinerary.entries()) {
      await drive(page,controls,p);
      if(i===start && zone.id!=='village') {
        await detour();
        for(const back of itinerary.slice(start,end).reverse()) await drive(page,controls,back);
      }
      if(capture) {
        if((zone.id==='forest'&&p.x===38)||(zone.id==='garden'&&p.x===-40)) await capture(zone.id+'-bridge');
        if((zone.id==='mushroom'&&p.x===26)||(zone.id==='forest'&&p.x===3)||(zone.id==='village'&&p.x===63)) await capture(zone.id+'-landmark');
      }
    }
    if(capture) await capture(zone.id);
    if(zone.id==='village') {
      const locked=await snapshot(page);
      expect(locked.collected.length).toBeLessThan(60);
      expect(locked.victory).toBe(false);
      await expect(page.locator('#toast')).toContainText(/Find \d+ more bananas/);
      if(capture) await capture('picnic-locked');
      for(const back of itinerary.slice(start).reverse()) await drive(page,controls,back);
      await detour();
      for(const p of itinerary.slice(end)) await drive(page,controls,p);
    }
  }
  const collected=new Set((await snapshot(page)).collected);
  for(const banana of bananas) {
    if(!collected.has(banana.id)) await cross(page,controls,banana);
  }
  await cross(page,controls,picnic);
  await controls.release();
  await page.locator('#story-interact').click();
  await expect.poll(async()=> (await snapshot(page)).cast.every(clip=>clip==='eating'),{timeout:25000}).toBe(true);
  if(capture) await capture('picnic');
  await expect(page.getByRole('heading',{name:'Banana Jungle Complete!'})).toBeVisible({timeout:25000});
  const won=await snapshot(page);
  expect(won.collected).toHaveLength(60);
  expect(won.checkpoints).toHaveLength(5);
  expect(won.grounded).toBe(true);
  expect(won.victory).toBe(true);
  if(capture) await capture('victory');
  await page.getByRole('button',{name:'Continue Exploring'}).click();
  await expect(page.locator('#banana-number')).toHaveText('60 / 60');
  expect((await snapshot(page)).screen).toBe('game');
  console.log(JSON.stringify({fps:won.fps,drawCalls:won.drawCalls,triangles:won.triangles}));
}
