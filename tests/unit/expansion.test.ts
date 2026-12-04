import { describe,expect,it } from 'vitest';
import { adventures } from '../../src/adventures';
import { boardwalk, makeBeachCollision, shoreline, tidePools } from '../../src/beach';
import { Cinematic } from '../../src/cinematic';
import { distance,point } from '../../src/level';
import { Navigation,walkLine } from '../../src/navigation';
import { PlayerMotion } from '../../src/physics';
import { Adventure,SaveSystem,newProgress,progressKey,saveKey } from '../../src/persistence';

describe('world registry and physical beaches',()=>{
  it('offers sixty distinct walkable coconuts and five connected beach checkpoints',()=>{
    const beach=adventures.beach;
    const map=makeBeachCollision();
    const valid=(p:Parameters<typeof map.valid>[0])=>map.valid(p);
    const nav=new Navigation(valid);
    expect(new Set(beach.items.map(i=>i.id)).size).toBe(60);
    expect(beach.zones.map(z=>beach.items.filter(i=>i.zone===z.id).length)).toEqual([10,15,10,15,10]);
    const targets=[...beach.items,...beach.zones.map(zone=>zone.checkpoint),beach.destination];
    expect(targets.filter(p=>!valid(p))).toEqual([]);
    for(const target of targets) expect(nav.path(beach.spawn,[target])?.target).toEqual(target);
  });
  it('keeps oceans and pools protected while jumping, including raised boardwalk railings',()=>{
    const map=makeBeachCollision();
    const player=new PlayerMotion(map);
    for(const [origin,target] of [
      [point(-64,-30),point(-64,shoreline-12)],
      [point(-41,-7),tidePools[0]],
      [point(boardwalk.x,boardwalk.z),point(boardwalk.x,boardwalk.z+boardwalk.halfWidth)],
      [point(73,36),point(85,52)]
    ] as const) {
      expect(map.valid(origin)).toBe(true);
      expect(map.valid(target)).toBe(false);
      player.setPosition(origin);
      const d=distance(origin,target);
      for(let i=0;i<60;i++) {
        player.update(.14,point((target.x-origin.x)/d,(target.z-origin.z)/d),i%5===0);
        expect(map.valid(player.position)).toBe(true);
        expect(player.position.z).toBeGreaterThan(shoreline);
      }
    }
    expect(walkLine(point(-2,18),point(8,18),p=>map.valid(p))).toBe(true);
  });
});

describe('campaign migration and endings',()=>{
  it('retains legacy completion without unlocking until the picnic, then stores separate worlds',()=>{
    const records=new Map<string,string>();
    const full=adventures.jungle.items.map(item=>item.id);
    records.set(saveKey,JSON.stringify({...newProgress(),collected:full,checkpoint:'garden',visited:['home','garden'],victory:true}));
    const port={getItem:(key:string)=>records.get(key)??null,setItem:(key:string,value:string)=>{records.set(key,value);},
      removeItem:(key:string)=>{records.delete(key);}};
    const save=new SaveSystem(port,p=>Number.isFinite(p.x));
    expect(save.read()?.victory).toBe(true);
    expect(save.read()?.collected).toEqual(full);
    expect(save.unlocked('beach')).toBe(false);
    expect(JSON.parse(records.get(progressKey)!).version).toBe(2);
    const adventure=new Adventure(save.read()!);
    expect(adventure.win()).toBe(true);
    expect(adventure.win()).toBe(false);
    save.write(adventure.progress);
    expect(save.unlocked('beach')).toBe(true);
    const beach=new Adventure(newProgress('beach'),adventures.beach);
    expect(beach.collect('home-1')).toBe(false);
    expect(beach.collect(adventures.beach.items[0].id)).toBe(true);
    save.enter('beach');
    save.write(beach.progress,'beach');
    expect(new SaveSystem(port,()=>true).last()).toBe('beach');
    expect(save.read('beach')?.collected).toHaveLength(1);
    expect(save.read('jungle')?.collected).toHaveLength(60);
    save.clear('jungle');
    expect(save.read('jungle')).toBeNull();
    expect(save.unlocked('beach')).toBe(true);
  });
  it('uses elapsed gameplay time, crosses scene boundaries deterministically and skips safely',()=>{
    const cinematic=new Cinematic('picnic');
    expect(cinematic.advance(1)).toBe(false);
    expect(cinematic.beat).toBe('arrival');
    expect(cinematic.advance(1)).toBe(true);
    expect(cinematic.beat).toBe('welcome');
    expect(cinematic.elapsed).toBeCloseTo(.45);
    cinematic.advance(5);
    expect(cinematic.beat).toBe('seating');
    cinematic.skip();cinematic.skip();
    expect(cinematic.beat).toBe('complete');
    expect(cinematic.advance(1)).toBe(false);
  });
});
