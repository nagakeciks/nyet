import { expect,test } from '@playwright/test';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { equipment } from '../../src/playground-layout';
import { testOrigin } from './pwa-origin';

for(const activity of ['swing','bubble_play'] as const) test('holds an update during '+activity+' and restores safe ground',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Uses two real service workers and a rendered room of moving equipment.');
  test.setTimeout(115000);
  const run=promisify(execFile);
  const a=process.env.NYET_FIXTURE_DIR??'dist',b=info.outputPath('build-b');
  await run(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir',b,'--emptyOutDir']);
  await run(process.execPath,['scripts/offline.mjs',b],{env:{...process.env,NYET_RELEASE_LABEL:'playground-'+activity+'-update'}});
  const build=async(dir:string)=>(JSON.parse(await readFile(dir+'/version.json','utf8')) as {buildId:string}).buildId;
  const [old,next]=await Promise.all([build(a),build(b)]);
  const origin=await testOrigin(a);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:1120,height:540}});
  try {
    const page=await context.newPage();
    await page.addInitScript(()=>{
      if(localStorage.getItem('nyet.adventure.v2')) return;
      localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:'jungle',worlds:{
        jungle:{version:1,position:{x:-73,z:46},collected:['home-1'],visited:[],victory:false}
      },completed:{}}));
      localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false}));
    });
    await page.goto('/?qa');
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    const current=()=>page.locator('meta[name=nyet-build]').getAttribute('content');
    const waiting=()=>page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration('/'))?.waiting);
    const character=activity==='bubble_play'?'noah':'nyet';
    const read=()=>page.evaluate(()=>(window as unknown as {nyetQA:()=>{world:string;activeCharacter:string;playground:{phase:string;time:number;poses:unknown[]}}}).nyetQA());
    const status=(name:string)=>expect.poll(async()=> (await read()).playground?.phase,{timeout:35000}).toBe(name);
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
    await page.getByRole('button',{name:'Play Together'}).click();
    await page.locator('[data-act="play:'+character+'"]').click();
    await status('idle');
    origin.use(b);
    await page.evaluate(async()=>await (await navigator.serviceWorker.ready).update());
    await expect.poll(waiting,{timeout:25000}).toBe(true);
    const equipmentAt=equipment[activity];
    const hit=await page.evaluate(([x,z])=>(window as unknown as {nyetProject:(x:number,z:number,y:number)=>{x:number;y:number}}).nyetProject(x,z,1.2),
      [equipmentAt.x+(activity==='bubble_play'?.75:0),equipmentAt.z]);
    expect(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,hit)).toBe('world');
    await page.mouse.click(hit.x,hit.y);
    await status('play');
    if(activity==='bubble_play') await expect(page.getByText('Tap the bubbles!')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading',{name:'Adventure Paused'})).toBeVisible();
    const held=(await read()).playground;
    await page.waitForTimeout(3400);
    expect((await read()).playground).toEqual(held);
    expect(await waiting()).toBe(true);
    expect(await current()).toBe(old);
    await page.screenshot({path:info.outputPath('waiting-through-'+activity+'.png')});
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Stop Playing'}).click();
    await status('idle');
    await page.keyboard.press('Escape');
    await expect.poll(current,{timeout:45000}).toBe(next);
    await expect(page.getByRole('heading',{name:'Adventure Paused'})).toBeVisible({timeout:45000});
    const resumed=await read();
    expect(resumed.world).toBe('playground');
    expect(resumed.activeCharacter).toBe(character);
    expect(resumed.playground.phase).toBe('idle');
    expect(resumed.playground.poses.every(pose=>!pose)).toBe(true);
    const original=await page.evaluate(()=>JSON.parse(localStorage.getItem('nyet.adventure.v2')!).worlds.jungle.collected);
    expect(original).toEqual(['home-1']);
  } finally {await context.close();await origin.close();}
});
