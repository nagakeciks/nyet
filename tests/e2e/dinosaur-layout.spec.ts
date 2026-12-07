import { expect, test } from '@playwright/test';
import { open, snapshot, touch } from './driver';

test('fits five worlds and the rescue HUD on ten landscape sizes and freezes the parade in portrait',async({browser,browserName,baseURL},info)=>{
  test.skip(browserName!=='chromium','The mobile touch checks use native DevTools input.');
  const sizes=[[667,375],[800,360],[844,390],[926,428],[932,430],[950,518],[1024,768],[1180,820],[1366,768],[1920,1080]];
  const context=await browser.newContext({baseURL,viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const page=await context.newPage();
  try {
    await page.addInitScript(()=>{
      if(!localStorage.getItem('nyet.settings.v1')) localStorage.setItem('nyet.settings.v1',
        JSON.stringify({controls:'joystick',quality:'low',music:false,effects:false}));
      if(!localStorage.getItem('nyet.adventure.v2')) localStorage.setItem('nyet.adventure.v2',
        JSON.stringify({version:2,lastWorld:'dinosaur',worlds:{dinosaur:{version:1,position:{x:-38,z:27},
          collected:[],discoveredBabies:['triceratops-1','brachiosaurus-1'],visited:[],victory:false}}}));
    });
    await open(page);
    await expect(page.locator('#edition')).toHaveText('Game menu available offline',{timeout:45000});
    await page.getByRole('button',{name:'Choose Adventure',exact:true}).tap();
    await expect(page.locator('.world-grid .download-action')).toHaveCount(5);
    for(const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      const fits=await page.locator('.world-card, [data-act="back"]').evaluateAll(elements=>elements.every(e=>{
        const b=e.getBoundingClientRect();
        return b.left>=0&&b.top>=0&&b.right<=innerWidth+.5&&b.bottom<=innerHeight+.5;
      }));
      expect(fits,width+'×'+height).toBe(true);
      const downloadsFit=await page.locator('.world-grid .download-action').evaluateAll(buttons=>buttons.every(button=>{
        const viewport=button.closest('.world-grid')!.getBoundingClientRect();
        const card=button.closest('.world-card')!.getBoundingClientRect();
        const control=button.getBoundingClientRect();
        return control.bottom<=Math.min(viewport.bottom,card.bottom)+.5;
      }));
      expect(downloadsFit,width+'×'+height).toBe(true);
      if(width===800||width===950) await page.screenshot({path:info.outputPath('picker-'+width+'.png')});
    }
    await page.setViewportSize({width:667,height:375});
    await page.screenshot({path:info.outputPath('small-picker.png')});
    await page.locator('[data-act="select:dinosaur"]').tap();
    await page.locator('[data-act="play:nyet"]').tap();
    await expect(page.locator('#banana-number')).toHaveText('0 / 8',{timeout:45000});
    for(const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      await expect(page.locator('#dinosaur-families')).toBeVisible();
      await expect(page.locator('#jump')).toBeInViewport();
      await expect(page.locator('#minimap')).toBeInViewport();
      const view=await page.locator('#world').boundingBox();
      expect(view?.width,width+'×'+height).toBeCloseTo(width,0);
      expect(view?.height,width+'×'+height).toBeCloseTo(height,0);
    }
    await page.setViewportSize({width:844,height:390});
    const input=await touch(page);
    await input.steer(1,0,7);
    await page.waitForTimeout(700);
    await input.release();
    await page.screenshot({path:info.outputPath('mobile-landscape.png')});
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('#rotate-screen')).toBeVisible();
    const before=await snapshot(page);
    await page.waitForTimeout(450);
    expect((await snapshot(page)).dinosaurs).toEqual(before.dinosaurs);
    await page.screenshot({path:info.outputPath('portrait-paused.png')});
    await page.setViewportSize({width:844,height:390});
    await expect(page.locator('#rotate-screen')).toBeHidden();
    await expect(page.locator('#dinosaur-families .family-chip')).toHaveCount(4);
  } finally {await context.close();}
});
