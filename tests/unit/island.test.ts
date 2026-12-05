import { expect,it } from 'vitest';
import { adventures } from '../../src/adventures';
import { bridgePools, colourZones, crystalGateRocks, islandLagoon, islandRoutes, rainbowBridges, stripes } from '../../src/island';
import { distance, point } from '../../src/level';
import { Navigation, walkLine } from '../../src/navigation';
import { PlayerMotion } from '../../src/physics';
import { Adventure, newProgress, progressKey, SaveSystem } from '../../src/persistence';

it('connects all seven unique stripe locations and Rainbow Hill without jumping',()=>{
  const world=adventures.island,map=world.collision();
  const valid=(p:Parameters<typeof map.valid>[0])=>map.valid(p);
  const navigation=new Navigation(valid);
  expect(world.releaseStatus).toBe('released');
  expect(new Set(world.items.map(item=>item.id)).size).toBe(7);
  expect(world.items.map(item=>item.zone)).toEqual([...colourZones]);
  for(const target of [...world.items,...world.zones.map(zone=>zone.checkpoint),world.destination]) {
    expect(valid(target)).toBe(true);
    expect(navigation.path(world.spawn,[target])?.target).toEqual(target);
    expect(navigation.path(target,[world.destination])?.target).toEqual(world.destination);
  }
  for(const deck of rainbowBridges) {
    expect(walkLine(point(deck.x,deck.z-4),point(deck.x,deck.z+4),valid)).toBe(true);
    expect(valid(point(deck.x+deck.halfWidth,deck.z))).toBe(false);
  }
  expect(islandRoutes).toHaveLength(16);
  for(const path of islandRoutes) for(let i=1;i<path.length;i++) {
    expect(walkLine(path[i-1],path[i],valid),JSON.stringify([path[i-1],path[i]])).toBe(true);
  }
});

it('protects the lagoon, pools, cave columns and outer fence during jumps',()=>{
  const map=adventures.island.collision(),player=new PlayerMotion(map);
  for(const obstacle of [islandLagoon,...bridgePools,...crystalGateRocks]) expect(map.valid(obstacle)).toBe(false);
  for(const [origin,target] of [[point(55,16),point(60,16)],[point(42,-40),islandLagoon],
    [point(0,28),bridgePools[0]],[point(42,4),crystalGateRocks[0]]] as const) {
    expect(map.valid(origin)).toBe(true);
    expect(map.valid(target)).toBe(false);
    player.setPosition(origin);
    const d=distance(origin,target);
    for(let tick=0;tick<120;tick++) {
      player.update(.06,point((target.x-origin.x)/d,(target.z-origin.z)/d),tick%6===0);
      expect(map.valid(player.position)).toBe(true);
    }
  }
});

it('allows the island alongside an unfinished v2 Beach save and preserves separate progress',()=>{
  const records=new Map<string,string>();
  const store={getItem:(key:string)=>records.get(key)??null,setItem:(key:string,value:string)=>{records.set(key,value);},
    removeItem:(key:string)=>{records.delete(key);}};
  const raw={version:2,lastWorld:'beach',completed:{jungle:true},worlds:{
    beach:{...newProgress('beach'),collected:adventures.beach.items.map(i=>i.id),victory:true}
  }};
  records.set(progressKey,JSON.stringify(raw));
  const reopen=()=>new SaveSystem(store,(p,id)=>adventures[id].collision().valid(p));
  const save=reopen();
  expect(save.available('island')).toBe(true);
  save.enter('island');
  expect(save.last()).toBe('island');
  const beach=new Adventure(save.read('beach')!,adventures.beach);
  expect(beach.win()).toBe(true);
  save.write(beach.progress,'beach');
  expect(save.available('island')).toBe(true);

  save.enter('island');
  const island=new Adventure(newProgress('island'),adventures.island);
  for(const index of [5,1,6]) expect(island.collect(stripes[index].id)).toBe(true);
  expect(island.collect(stripes[5].id)).toBe(false);
  expect(island.win()).toBe(false);
  island.checkpoint('crystalCave');
  island.progress.position=point(42,2);
  save.write(island.progress,'island');

  const resumed=reopen();
  expect(resumed.last()).toBe('island');
  const restored=resumed.read('island')!;
  expect(restored.collected).toEqual(['rainbow_indigo','rainbow_orange','rainbow_violet']);
  expect(restored.position).toEqual(point(42,2));
  expect(restored.checkpoint).toBe('crystalCave');
  const continued=new Adventure(restored,adventures.island);
  for(const index of [4,2,0,3]) expect(continued.collect(stripes[index].id)).toBe(true);
  expect(continued.win()).toBe(true);
  expect(continued.win()).toBe(false);
  resumed.write(continued.progress,'island');
  expect(reopen().completed('island')).toBe(true);
  expect(reopen().read('island')?.storyComplete).toBe(true);
  expect(reopen().read('beach')?.collected).toHaveLength(60);
});
