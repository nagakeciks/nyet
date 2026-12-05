import { expect, test } from '@playwright/test';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { snapshot } from './driver';
import { testOrigin } from './pwa-origin';

test('holds an installed update during a paused reunion and restores both rescues and a follower',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use WebKit for the real worker and reunion lifecycle.');
  test.setTimeout(125000);
  const run=promisify(execFile);
  const a=process.env.NYET_FIXTURE_DIR??'dist',b=info.outputPath('next-build');
  await run(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir',b,'--emptyOutDir']);
  await run(process.execPath,['scripts/offline.mjs',b],{env:{...process.env,NYET_RELEASE_LABEL:'dinosaur-reunion-b'}});
  const build=async(dir:string)=>(JSON.parse(await readFile(dir+'/version.json','utf8')) as {buildId:string}).buildId;
  const [old,next]=await Promise.all([build(a),build(b)]);
  expect(old).not.toBe(next);
  const origin=await testOrigin(a);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:926,height:428}});
  try {
    const page=await context.newPage();
    await page.addInitScript(()=>{
      if(localStorage.getItem('nyet.adventure.v2')) return;
      localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:'dinosaur',worlds:{dinosaur:{
        version:1,position:{x:44,z:21},collected:['trex-2'],visited:[],
        discoveredBabies:['brachiosaurus-1','triceratops-1','trex-2'],victory:false
      }}}));
      localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',effects:false,music:false}));
    });
    const current=()=>page.locator('meta[name=nyet-build]').getAttribute('content');
    const waiting=()=>page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration('/'))?.waiting);
    await page.goto('/?qa');
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    await page.getByRole('button',{name:'Continue Adventure'}).click();
    await expect(page.locator('#banana-number')).toHaveText('1 / 8',{timeout:45000});
    origin.use(b);
    await page.evaluate(async()=>await (await navigator.serviceWorker.ready).update());
    await expect.poll(waiting,{timeout:25000}).toBe(true);
    const target=await page.evaluate(()=>{
      const project=(window as unknown as {nyetProject:(x:number,z:number)=>{x:number;y:number;visible:boolean}}).nyetProject;
      return project(45,16);
    });
    expect(target.visible).toBe(true);
    await page.mouse.click(target.x,target.y);
    await expect.poll(async()=> (await snapshot(page)).dinosaurs?.find(baby=>baby.id==='brachiosaurus-1')?.state,
      {intervals:[40,80,120],timeout:14000}).toBe('reunion');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading',{name:'Adventure Paused'})).toBeVisible();
    const frozen=(await snapshot(page)).dinosaurs;
    await page.waitForTimeout(3200);
    expect(await current()).toBe(old);
    expect(await waiting()).toBe(true);
    expect((await snapshot(page)).dinosaurs).toEqual(frozen);
    await page.screenshot({path:info.outputPath('update-held-during-reunion.png')});
    await page.keyboard.press('Escape');
    await expect.poll(async()=> (await snapshot(page)).collected.length).toBe(2);
    await page.keyboard.press('Escape');
    await expect.poll(current,{timeout:45000}).toBe(next);
    await expect(page.getByRole('heading',{name:'Adventure Paused'})).toBeVisible({timeout:45000});
    expect((await snapshot(page)).collected.sort()).toEqual(['brachiosaurus-1','trex-2']);
    expect((await snapshot(page)).dinosaurs?.find(baby=>baby.id==='triceratops-1')?.state).toBe('waiting');
    await page.screenshot({path:info.outputPath('reunion-and-follower-restored.png')});
  } finally {await context.close();await origin.close();}
});
