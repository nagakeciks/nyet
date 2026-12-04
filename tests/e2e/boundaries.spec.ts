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
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const {camera}=await snapshot(page);
    // Use the nearest keyboard direction to the physical barrier in the current camera view.
    const dx=barrier.key==='d'?1:0;
    const dz=barrier.key==='s'?1:barrier.key==='w'?-1:0;
    const x=dx*Math.cos(camera.yaw)-dz*Math.sin(camera.yaw);
    const z=dx*Math.sin(camera.yaw)+dz*Math.cos(camera.yaw);
    const keys:string[]=[];
    if(Math.abs(x)>.4142*Math.abs(z)) keys.push(x>0?'d':'a');
    if(Math.abs(z)>.4142*Math.abs(x)) keys.push(z>0?'s':'w');
    for(const key of keys) await page.keyboard.down(key);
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
    } finally { for(const key of keys) await page.keyboard.up(key); }
    await page.screenshot({path:info.outputPath(barrier.name.replaceAll(' ','-')+'.png')});
  });
}
