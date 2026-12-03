import { expect, test } from '@playwright/test';
import { open, snapshot } from './driver';
import { bounds, bridges, distance, point, pond } from '../../src/level';
import { makeCollision } from '../../src/scenery-data';

const barriers=[
  {name:'wooden fence',start:point(-77,41.1),key:'w',clear:(p:ReturnType<typeof point>)=>p.z>39.4},
  {name:'bridge railing',start:bridges[0],key:'s',clear:(p:ReturnType<typeof point>)=>p.z<bridges[0].z+bridges[0].halfWidth},
  {name:'decorative pond',start:point(-49,-13.8),key:'w',clear:(p:ReturnType<typeof point>)=>distance(p,pond)>pond.radius+.45},
  {name:'outer edge',start:point(85,0),key:'d',clear:(p:ReturnType<typeof point>)=>p.x<bounds.x-.45}
];
const map=makeCollision();
for(const barrier of barriers) {
  test('native key movement and jumping respect the '+barrier.name,async({page,browserName},info)=>{
    test.skip(browserName!=='webkit','Run the isolated barrier attempts in WebKit.');
    expect(map.valid(barrier.start)).toBe(true);
    // Restore a valid checkpoint-area save close to the isolated barrier under test.
    await page.addInitScript(position=>{
      localStorage.setItem('nyet.adventure.v1',JSON.stringify({
        version:1,position,checkpoint:'home',visited:['home'],collected:['home-1'],victory:false
      }));
    },barrier.start);
    await open(page);
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    await page.keyboard.down(barrier.key);
    try {
      for(let i=0;i<4;i++) {
        await page.keyboard.press('Space');
        for(let j=0;j<4;j++) {
          await page.waitForTimeout(120);
          const {position,collected}=await snapshot(page);
          expect(map.valid(position)).toBe(true);
          expect(barrier.clear(position)).toBe(true);
          expect(collected).toContain('home-1');
        }
      }
    } finally { await page.keyboard.up(barrier.key); }
    await page.screenshot({path:info.outputPath(barrier.name.replaceAll(' ','-')+'.png')});
  });
}
