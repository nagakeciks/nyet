import { expect,test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { babies } from '../../src/dinosaur-land';
import { coconuts } from '../../src/beach';
import { snapshot } from './driver';
import { testOrigin } from './pwa-origin';

const run=promisify(execFile);
const buildOf=async(dir:string)=>JSON.parse(await readFile(dir+'/version.json','utf8')).buildId as string;
const current=(page:Page)=>page.locator('meta[name=nyet-build]').getAttribute('content');
const check=(page:Page)=>page.evaluate(async()=>{const registration=await navigator.serviceWorker.ready;await registration.update();});
const ready=(page:Page)=>expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
const waiting=(page:Page)=>page.evaluate(async()=>Boolean((await navigator.serviceWorker.getRegistration('/'))?.waiting));
const seedIds=coconuts.map(item=>item.id);

test('two real workers preserve four saves and wait for every tab, including a failed install and failed save',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use the accelerated WebKit renderer for the update and cinematic run.');
  test.setTimeout(180000);
  const a=process.env.NYET_FIXTURE_DIR??'dist',b=info.outputPath('build-b');
  await run(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir',b,'--emptyOutDir']);
  await run(process.execPath,['scripts/offline.mjs',b],{env:{...process.env,NYET_RELEASE_LABEL:'update-test-b'}});
  const old=await buildOf(a),next=await buildOf(b);
  expect(old).not.toBe(next);
  const origin=await testOrigin(a);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:926,height:428},recordVideo:{dir:info.outputPath('recordings')}});
  try {
    const first=await context.newPage();
    await first.addInitScript(ids=>{
      if(localStorage.getItem('nyet.adventure.v2')) return;
      localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:'island',worlds:{
        jungle:{version:1,position:{x:-73,z:46},checkpoint:'home',visited:['home'],collected:['home-1'],victory:false},
        beach:{version:1,position:{x:63,z:17},checkpoint:'sandcastle',visited:['sandcastle'],collected:ids,victory:false},
        island:{version:1,position:{x:0,z:37},checkpoint:'rainbowHill',visited:['rainbowHill'],collected:['rainbow_green'],victory:false},
        dinosaur:{version:1,position:{x:-38,z:27},checkpoint:'fernForest',visited:['fernForest'],collected:['trex-2'],
          discoveredBabies:['trex-2','brachiosaurus-1'],victory:false}
      },completed:{}}));
      localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false}));
    },seedIds);
    await first.goto('/?qa');
    await ready(first);
    expect(await current(first)).toBe(old);
    await first.getByRole('button',{name:'Continue Adventure'}).click();
    await expect(first.locator('#banana-number')).toHaveText('1 / 7',{timeout:45000});
    const second=await context.newPage();
    await second.goto('/?qa');
    await ready(second);
    await second.getByRole('button',{name:'Choose Adventure',exact:true}).click();
    const beach=second.locator('.world-card').filter({has:second.getByRole('heading',{name:'Sunny Beach'})});
    await beach.getByRole('button',{name:'Continue Adventure'}).click();
    await second.locator('[data-act="play:nyet"]').click();
    await expect(second.locator('#banana-number')).toHaveText('60 / 60',{timeout:45000});
    await expect(second.locator('#story-interact')).toBeVisible();

    const loads=[0,0];
    for(const [index,page] of [first,second].entries()) page.on('framenavigated',frame=>{
      if(frame===page.mainFrame()) loads[index]++;
    });
    origin.use(b,'/version.json');
    await first.evaluate(()=>{
      const now=Date.now;
      Date.now=()=>now()+360000;
      dispatchEvent(new Event('online'));
    });
    await expect.poll(()=>origin.requests.get('/version.json')??0,{timeout:15000}).toBeGreaterThan(1);
    await expect.poll(()=>waiting(first)).toBe(false);
    expect(await current(first)).toBe(old);
    origin.use(b);
    await second.locator('#story-interact').click();
    await expect.poll(async()=> (await snapshot(second)).story).toBe('arrival');
    await first.keyboard.down('w');
    try {
      await check(first).catch(()=>{});
      if(!await waiting(first)) {
        await first.waitForTimeout(900);
        await check(first).catch(()=>{});
      }
      await expect.poll(()=>waiting(first),{timeout:25000}).toBe(true);
      await expect(first.locator('#update-note')).toBeVisible();
      expect(await current(first)).toBe(old);
      expect(loads).toEqual([0,0]);
      expect((await snapshot(second)).screen).toBe('story');
      await first.screenshot({path:info.outputPath('update-ready.png')});
    } finally {await first.keyboard.up('w');}

    await first.getByRole('button',{name:'Open Adventure Map'}).click();
    await expect(second.getByRole('heading',{name:'Sunny Beach Complete!'})).toBeVisible({timeout:24000});
    expect(await current(second)).toBe(old);
    expect(loads).toEqual([0,0]);
    await first.getByRole('button',{name:'Close Map'}).click();
    await first.evaluate(()=>{
      const native=Storage.prototype.setItem;
      Object.assign(window,{restoreStore:()=>{Storage.prototype.setItem=native;}});
      Storage.prototype.setItem=function(key,value) {
        if(key==='nyet.adventure.v2') throw new DOMException('Test storage failure','QuotaExceededError');
        native.call(this,key,value);
      };
    });
    await first.getByRole('button',{name:'Pause',exact:true}).click();
    await first.waitForTimeout(3600);
    expect(await current(first)).toBe(old);
    expect(await waiting(first)).toBe(true);
    expect(loads).toEqual([0,0]);
    await first.evaluate(()=>(window as unknown as {restoreStore:()=>void}).restoreStore());
    await expect.poll(()=>current(first),{timeout:25000}).toBe(next);
    await expect.poll(()=>current(second),{timeout:25000}).toBe(next);
    await expect(first.getByRole('heading',{name:'Adventure Paused'})).toBeVisible({timeout:35000});
    await expect(second.getByRole('heading',{name:'Sunny Beach Complete!'})).toBeVisible({timeout:35000});
    expect(loads).toEqual([1,1]);
    expect((await snapshot(first)).collected).toContain('rainbow_green');
    expect((await snapshot(second)).collected).toHaveLength(60);
    const stored=await first.evaluate(()=>JSON.parse(localStorage.getItem('nyet.adventure.v2')!));
    expect(stored.worlds.jungle.collected).toEqual(['home-1']);
    expect(stored.worlds.beach.storyComplete).toBe(true);
    expect(stored.worlds.island.collected).toContain('rainbow_green');
    expect(await first.evaluate(()=>sessionStorage.getItem('nyet.update.restore'))).toBeNull();
    await first.screenshot({path:info.outputPath('updated-and-restored.png')});
    await first.getByRole('button',{name:'Choose Adventure',exact:true}).click();
    await first.locator('[data-act="select:dinosaur"]').click();
    await first.locator('[data-act="play:nyet"]').click();
    await expect(first.locator('#banana-number')).toHaveText('1 / 8',{timeout:45000});
    const restored=(await snapshot(first)).dinosaurs;
    expect(restored?.find(baby=>baby.id===babies[2].id)?.state).toBe('waiting');
    expect(restored?.find(baby=>baby.id===babies[7].id)?.state).toBe('reunited');
    await first.screenshot({path:info.outputPath('updated-dinosaur-save.png')});
  } finally {await context.close();await origin.close();}
});
