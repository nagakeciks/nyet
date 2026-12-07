import { expect,test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { begin,open,snapshot } from './driver';

type Detail=Awaited<ReturnType<typeof snapshot>>&{props:(string|null)[];destination:unknown;destinationMarker:boolean;storyTime:number};
const state=(page:Page)=>snapshot(page) as Promise<Detail>;

test('hints highlight the map and the world ring only shows during tap navigation',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Use the accelerated WebKit renderer for world picking.');
  await open(page);
  await begin(page);
  await page.getByRole('button',{name:'Hint'}).click();
  await expect(page.locator('#minimap .map-item[data-hint]')).toHaveCount(1);
  expect((await state(page)).destinationMarker).toBe(false);
  const target=await page.evaluate(()=>(window as unknown as {nyetProject:(x:number,z:number)=>{x:number;y:number;visible:boolean}}).nyetProject(-71.65,45.85));
  expect(target.visible).toBe(true);
  await page.mouse.click(target.x,target.y);
  await expect.poll(async()=> (await state(page)).destinationMarker).toBe(true);
  await page.keyboard.down('s');
  try {
    await expect.poll(async()=> (await state(page)).destinationMarker).toBe(false);
    expect((await state(page)).destination).toBeNull();
  } finally {await page.keyboard.up('s');}
});

test('picnic owns five hand props and restores a completed legacy coconut campaign',async({page,browserName},info)=>{
  test.skip(browserName!=='webkit','Use the accelerated WebKit renderer for the story props.');
  await page.addInitScript(()=>{
    if(localStorage.getItem('nyet.adventure.v2')) return;
    const ids=(prefix:string,groups:[string,number][])=>groups.flatMap(([zone,n])=>Array.from({length:n},(_,i)=>prefix+zone+'-'+(i+1)));
    const jungle:[string,number][]=[['home',10],['forest',15],['mushroom',10],['garden',15],['village',10]];
    const beach:[string,number][]=[['arrival',10],['cove',15],['coconut',10],['crab',15],['sandcastle',10]];
    localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:'jungle',completed:{beach:true},worlds:{
      jungle:{version:1,checkpoint:'village',position:{x:77,z:-47},visited:jungle.map(([zone])=>zone),collected:ids('',jungle),victory:true},
      beach:{version:1,checkpoint:'sandcastle',position:{x:63,z:17},visited:beach.map(([zone])=>zone),collected:ids('shell-',beach),victory:true,storyComplete:true}
    }}));
  });
  await open(page);
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await page.locator('#story-interact').click();
  await expect.poll(async()=> (await state(page)).cast.every(clip=>clip==='eating'),{timeout:20000}).toBe(true);
  expect((await state(page)).props).toEqual(Array(5).fill('banana'));
  await page.screenshot({path:info.outputPath('five-hand-props.png')});
  await expect(page.getByRole('heading',{name:'Banana Jungle Complete!'})).toBeVisible({timeout:22000});
  expect((await state(page)).collected).toHaveLength(60);
  await page.getByRole('button',{name:'Continue Exploring'}).click();
  await expect.poll(async()=>{
    const animation=(await state(page)).animation;
    return animation?.owner==='locomotion'&&animation.bones.every(bone=>bone.angle<.012&&bone.offset<.0003);
  }).toBe(true);
  await page.getByRole('button',{name:'Pause'}).click();
  await page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
  await page.locator('[data-act="select:beach"]').click();
  await page.locator('[data-act="play:nyet"]').click();
  await expect.poll(async()=> (await state(page)).world).toBe('beach');
  await expect(page.locator('#banana-label')).toHaveText('Coconuts');
  await expect(page.locator('#banana-number')).toHaveText('60 / 60');
  const done=await state(page);
  expect(done.victory).toBe(true);
  expect(done.collected.every(id=>id.startsWith('coconut-'))).toBe(true);
  await page.getByRole('button',{name:'Open Adventure Map'}).click();
  await expect(page.locator('#map-remaining')).toHaveText('0 coconuts left');
  await expect(page.locator('#map-sheet .map-objective')).toHaveClass(/ready/);
  await page.getByRole('button',{name:'Close Map'}).click();
  await page.locator('#story-interact').click();
  await expect.poll(async()=> (await state(page)).props,{timeout:18000}).toEqual(['spade','bucket','spade','bucket','spade']);
  await page.getByRole('button',{name:'Skip Story'}).click();
  await expect(page.getByText('60 / 60 Coconuts Collected',{exact:true})).toBeVisible();
  expect((await state(page)).collected).toEqual(done.collected);
});
