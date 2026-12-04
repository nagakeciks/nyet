import { expect, test } from '@playwright/test';
import { coconuts } from '../../src/beach';
import { rainbowHill, stripes } from '../../src/island';
import { cross, keyboard, open, snapshot, touch } from './driver';

const beachSeed=coconuts.map(item=>item.id.replace('coconut-','shell-'));

test('unlocks Rainbow Island after the Beach story, collects the colours in reverse order and restores the rainbow',async({page,browserName},info)=>{
  test.skip(browserName!=='webkit','The complete native keyboard campaign uses WebKit on Windows.');
  await page.addInitScript(items=>{
    if(localStorage.getItem('nyet.adventure.v2')) return;
    localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:'beach',completed:{jungle:true},worlds:{
      beach:{version:1,position:{x:63,z:17},checkpoint:'sandcastle',visited:['sandcastle'],collected:items,victory:false}
    }}));
    localStorage.setItem('nyet.settings.v1',JSON.stringify({quality:'low',cameraMode:'fixed',music:false,effects:false}));
  },beachSeed);
  await open(page);
  await page.getByRole('button',{name:'World Map'}).click();
  const card=page.locator('.world-card').filter({hasText:'Rainbow Island'});
  await expect(card).toContainText('Finish the Sunny Beach sandcastle');
  await expect(card.locator('button')).toHaveCount(0);
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await expect(page.locator('#banana-number')).toHaveText('60 / 60');
  await page.getByRole('button',{name:'Let’s build together!'}).click();
  await page.getByRole('button',{name:'Skip Story'}).click();
  await page.getByRole('button',{name:'World Map'}).click();
  await expect(card.getByRole('button',{name:'Start Adventure'})).toBeVisible();
  await page.screenshot({path:info.outputPath('world-card.png')});
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Next Adventure'}).click();
  await expect(page.locator('#banana-number')).toHaveText('0 / 7');
  await expect.poll(async()=> (await snapshot(page)).world).toBe('island');
  await expect(page.locator('#minimap .map-item:not([data-collected])')).toHaveCount(7);
  await expect(page.locator('#minimap .map-rider')).toHaveAttribute('visibility','visible');
  await page.screenshot({path:info.outputPath('entry.png')});
  const controls=keyboard(page);
  await cross(page,controls,rainbowHill);
  await expect(page.locator('#story-interact')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Find 7 more stripes');
  await page.getByRole('button',{name:'Hint',exact:true}).click();
  await expect(page.locator('#minimap .map-item[data-hint]')).toHaveCount(1);

  for(const [index,stripe] of [...stripes].reverse().entries()) {
    await cross(page,controls,stripe);
    expect((await snapshot(page)).collected).toEqual([...stripes].reverse().slice(0,index+1).map(item=>item.id));
    await expect(page.locator('#banana-number')).toHaveText(index+1+' / 7');
    await expect(page.locator('#rainbow-slots [data-found]')).toHaveCount(index+1);
    await expect(page.locator('#minimap [data-item="'+stripe.id+'"]')).toBeHidden();
    if(index===2) {
      await page.screenshot({path:info.outputPath('partial.png')});
      await page.getByRole('button',{name:'Open Adventure Map'}).click();
      const before=await snapshot(page);
      await expect(page.locator('#map-remaining')).toHaveText('4 stripes left');
      await expect(page.locator('#map-sheet .map-item:not([data-collected])')).toHaveCount(4);
      await page.keyboard.down('w');
      await page.waitForTimeout(250);
      await page.keyboard.up('w');
      expect((await snapshot(page)).position).toEqual(before.position);
      await page.screenshot({path:info.outputPath('enlarged-map.png')});
      await page.reload();
      await page.getByRole('button',{name:'Continue Adventure'}).click();
      await expect(page.locator('#banana-number')).toHaveText('3 / 7');
      expect((await snapshot(page)).collected).toEqual(before.collected);
    }
  }

  await expect(page.locator('#minimap .map-objective')).toHaveClass(/ready/);
  await expect(page.locator('#zone-score')).toHaveText('Return to Rainbow Hill');
  await page.screenshot({path:info.outputPath('all-stripes.png')});
  await cross(page,controls,rainbowHill);
  await page.getByRole('button',{name:'Restore the Rainbow'}).click();
  await expect.poll(async()=> (await snapshot(page)).story).toBe('arrival');
  await page.screenshot({path:info.outputPath('cinematic-arrival.png')});
  await expect.poll(async()=> (await snapshot(page)).story,{timeout:15000}).toBe('gathering');
  await expect.poll(async()=> (await snapshot(page)).storyTime).toBeGreaterThan(1.5);
  await page.screenshot({path:info.outputPath('gathering.png')});
  await expect.poll(async()=> (await snapshot(page)).story,{timeout:15000}).toBe('restoring');
  await expect.poll(async()=> (await snapshot(page)).storyTime,{timeout:7000}).toBeGreaterThan(2);
  await page.screenshot({path:info.outputPath('restoration.png')});
  await expect(page.getByRole('heading',{name:'Rainbow Island Complete!'})).toBeVisible({timeout:22000});
  await page.screenshot({path:info.outputPath('complete.png')});
  await page.getByRole('button',{name:'Replay Story'}).click();
  await page.getByRole('button',{name:'Skip Story'}).click();
  await page.getByRole('button',{name:'Continue Exploring'}).click();
  await expect(page.locator('#zone-score')).toHaveText('Rainbow restored!');
  await page.screenshot({path:info.outputPath('restored-exploration.png')});
  await page.reload();
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await expect(page.locator('#banana-number')).toHaveText('7 / 7');
  expect((await snapshot(page)).victory).toBe(true);
});

test('fits the rainbow HUD across phone and tablet sizes and pauses touch movement in portrait',async({browser,browserName,baseURL},info)=>{
  test.skip(browserName!=='chromium','Native multi-touch dispatch uses the DevTools protocol.');
  const context=await browser.newContext({baseURL,viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2});
  const page=await context.newPage();
  try {
    await page.addInitScript(()=>{
      localStorage.setItem('nyet.adventure.v2',JSON.stringify({version:2,lastWorld:'island',completed:{jungle:true,beach:true},worlds:{
        island:{version:1,position:{x:0,z:37},checkpoint:'rainbowHill',visited:['rainbowHill'],collected:['rainbow_violet','rainbow_green'],victory:false}
      }}));
      localStorage.setItem('nyet.settings.v1',JSON.stringify({controls:'joystick',quality:'low',music:false,effects:false}));
    });
    await open(page);
    await page.getByRole('button',{name:'Continue Adventure'}).tap();
    await expect(page.locator('#banana-number')).toHaveText('2 / 7');
    for(const [width,height] of [[667,375],[844,390],[926,428],[1024,768],[1366,768],[1920,1080]]) {
      await page.setViewportSize({width,height});
      await expect.poll(()=>page.locator('canvas').evaluate(canvas=>[canvas.clientWidth,canvas.clientHeight])).toEqual([width,height]);
      for(const id of ['rainbow-slots','minimap','jump','pause','recenter','joystick']) await expect(page.locator('#'+id)).toBeInViewport();
      const controls=await page.locator('.score, .place, .hud-actions').evaluateAll(items=>items.map(item=>{
        const {left,right}=item.getBoundingClientRect();return {left,right};
      }));
      expect(controls[0].right).toBeLessThanOrEqual(controls[1].left+1);
      expect(controls[1].right).toBeLessThanOrEqual(controls[2].left+1);
    }
    await page.setViewportSize({width:844,height:390});
    const controls=await touch(page);
    const start=(await snapshot(page)).position;
    await controls.steer(-1,0,5);
    try {await expect.poll(async()=> (await snapshot(page)).position.x).toBeLessThan(start.x-.8);}
    finally {await controls.release();}
    // The held reference keeps screen-right positive without changing the follow yaw.
    const left=(await snapshot(page)).position;
    await controls.steer(1,0,5);
    try {await expect.poll(async()=> (await snapshot(page)).position.x).toBeGreaterThan(left.x+.8);}
    finally {await controls.release();}
    await page.locator('#jump').tap();
    await expect.poll(async()=> (await snapshot(page)).grounded).toBe(false);
    await page.screenshot({path:info.outputPath('mobile-landscape.png')});
    await page.setViewportSize({width:390,height:844});
    await expect(page.getByText('Turn your device to play!',{exact:true})).toBeVisible();
    const paused=(await snapshot(page)).position;
    await page.waitForTimeout(300);
    expect((await snapshot(page)).position).toEqual(paused);
    await page.screenshot({path:info.outputPath('mobile-portrait.png')});
    await page.setViewportSize({width:844,height:390});
    await expect(page.getByText('Turn your device to play!',{exact:true})).toBeHidden();
    await expect(page.locator('#banana-number')).toHaveText('2 / 7');
  } finally {await context.close();}
});
