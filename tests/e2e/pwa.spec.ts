import { expect,test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { bananas } from '../../src/level';
import { coconuts } from '../../src/beach';
import { stripes } from '../../src/island';
import { cross, keyboard, snapshot } from './driver';
import { testOrigin } from './pwa-origin';

const fixture=process.env.NYET_FIXTURE_DIR??'dist';
const card=(page:Page,name:string)=>page.locator('.world-card').filter({has:page.getByRole('heading',{name,exact:true})});
const menu=async(page:Page)=>page.getByRole('button',{name:'Choose Adventure',exact:true}).click();
const showWorlds=async(page:Page)=> {
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await menu(page);
};

test('downloads worlds independently, retries a failed model and plays all three with shared assets offline',async({browser,browserName},info)=>{
  test.skip(browserName!=='webkit','Use the accelerated renderer for the complete offline switching route.');
  test.setTimeout(170000);
  const origin=await testOrigin(fixture);
  const context=await browser.newContext({baseURL:origin.url,viewport:{width:926,height:428}});
  try {
    const page=await context.newPage();
    await page.addInitScript(()=>{
      localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',effects:false,music:false}));
    });
    await page.goto('/?qa');
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    await expect(page.locator('#update-note')).toBeHidden();
    expect(origin.requests.get('/assets/models/monkey-draco.glb')).toBeUndefined();
    expect(origin.requests.get('/assets/characters/noah/Noah_Cycling_Mobile.glb')).toBeUndefined();
    expect((await snapshot(page)).actualMonkey).toBe(false);
    await menu(page);
    await expect(page.getByRole('button',{name:'Start Adventure'})).toHaveCount(4);
    await page.screenshot({path:info.outputPath('open-adventures.png')});
    origin.use(fixture,'/assets/characters/noah/Noah_Cycling_Mobile.glb');
    await card(page,'Banana Jungle').getByRole('button',{name:'Download Adventure'}).click();
    await expect(card(page,'Banana Jungle').locator('[data-offline=failed]')).toBeVisible({timeout:30000});
    origin.use(fixture);
    await card(page,'Banana Jungle').getByRole('button',{name:'Retry Download'}).click();
    await expect(card(page,'Banana Jungle').locator('[data-offline=offline]')).toBeVisible({timeout:30000});
    await context.setOffline(true);
    await page.locator('[data-act="select:island"]').click();
    await page.locator('[data-act="play:nyet"]').click();
    await expect(page.getByText('Connect to the internet to download this adventure.')).toBeVisible();
    await expect(page.getByRole('heading',{name:'Choose Your Character'})).toBeVisible();
    await page.locator('[data-act=back]').click();

    await context.setOffline(false);
    for(const name of ['Sunny Beach','Rainbow Island']) {
      await card(page,name).getByRole('button',{name:'Download Adventure'}).click();
      await expect(card(page,name).locator('[data-offline=offline]')).toBeVisible({timeout:30000});
    }
    expect(origin.requests.get('/assets/models/monkey-draco.glb')).toBe(1);
    await page.screenshot({path:info.outputPath('offline-ready.png')});
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    await menu(page);
    const controls=keyboard(page);
    const saves:Record<string,string[]>={};
    for(const [id,target] of [['island',stripes[6]],['beach',coconuts[0]],['jungle',bananas[0]]] as const) {
      await page.locator('[data-act="select:'+id+'"]').click();
      await page.locator('[data-act="play:nyet"]').click();
      await expect.poll(async()=> (await snapshot(page)).world).toBe(id);
      await expect(page.locator('#hud')).toBeVisible({timeout:45000});
      await cross(page,controls,target);
      await expect.poll(async()=> (await snapshot(page)).collected).toContain(target.id);
      const state=await snapshot(page);
      expect(state.actualMonkey).toBe(true);
      saves[id]=state.collected;
      await page.getByRole('button',{name:'Open Adventure Map'}).click();
      await expect(page.locator('#map-sheet [data-item="'+target.id+'"]')).toBeHidden();
      await page.getByRole('button',{name:'Close Map'}).click();
      await showWorlds(page);
    }
    const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('nyet.adventure.v2')!));
    for(const id of ['jungle','beach','island']) expect(data.worlds[id].collected).toEqual(saves[id]);
    await page.locator('[data-act="select:island"]').click();
    await page.locator('[data-act="play:nyet"]').click();
    await expect.poll(async()=> (await snapshot(page)).world).toBe('island');
    expect((await snapshot(page)).collected).toEqual(saves.island);
    await page.screenshot({path:info.outputPath('offline-island.png')});
  } finally {await context.close();await origin.close();}
});

test('offers the localized iOS install guide and hides it in standalone mode',async({browser,browserName,baseURL},info)=>{
  test.skip(browserName!=='webkit','Use WebKit with an iPhone browser profile.');
  for(const installed of [false,true]) {
    const context=await browser.newContext({
      baseURL,viewport:{width:844,height:390},hasTouch:true,isMobile:true,
      userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
    });
    const page=await context.newPage();
    try {
      await page.addInitScript(standalone=>Object.defineProperty(navigator,'standalone',{value:standalone}),installed);
      await page.goto('/?qa');
      if(installed) await expect(page.getByRole('button',{name:'Install Game'})).toHaveCount(0);
      else {
        await expect(page.getByRole('button',{name:'Install Game'})).toBeVisible();
        await page.screenshot({path:info.outputPath('install-button.png')});
        await page.getByRole('button',{name:'Install Game'}).tap();
        await expect(page.getByText(/In Safari, tap Share/)).toBeVisible();
        await page.screenshot({path:info.outputPath('iphone-guide.png')});
      }
    } finally {await context.close();}
  }
});
