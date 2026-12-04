import {beforeAll,describe,expect,it} from 'vitest';
import { bananas, bounds, bridges, picnic, distance, point, pond, spawn, totalBananas, waterfall, zoneAt, zones } from '../../src/level';
import { Navigation, walkLine } from '../../src/navigation';
import { ground, PlayerMotion } from '../../src/physics';
import { Adventure, newProgress, SaveSystem, saveKey, settingsKey } from '../../src/persistence';
import { fences, houses, makeCollision, scenery } from '../../src/scenery-data';

const map=makeCollision();
const valid=(p: Parameters<typeof map.valid>[0])=>map.valid(p);
let navigation: Navigation;
beforeAll(()=>{navigation=new Navigation(valid);});

describe('Banana Jungle',()=>{
  it('has five connected zones, 60 distinct and walkable bananas, and reserved landmarks',()=>{
    expect(totalBananas).toBe(60);
    expect(new Set(bananas.map(b=>b.id)).size).toBe(60);
    expect(zones.map(z=>bananas.filter(b=>b.zone===z.id).length)).toEqual([10,15,10,15,10]);
    expect(bananas.filter(b=>b.bonus)).toHaveLength(15);
    expect(valid(spawn)).toBe(true);
    expect(valid(picnic)).toBe(true);
    for (const zone of zones) {
      expect(zoneAt(zone.checkpoint).id).toBe(zone.id);
      for(const route of [zone.path,zone.detour]) {
        for(let i=1;i<route.length;i++) expect(walkLine(route[i-1],route[i],valid),zone.id+' segment '+i+' '+JSON.stringify(route[i])).toBe(true);
      }
    }
    for(const target of [...bananas,...zones.map(z=>z.checkpoint),picnic]) {
      expect(valid(target),JSON.stringify(target)).toBe(true);
      expect(navigation.path(spawn,[target])?.target).toBe(target);
    }
  });
  it('blocks crossing both bridge railings, the pond rim, waterfalls, fences, trunks and huts',()=>{
    for(const b of bridges) {
      expect(walkLine(point(b.x-b.halfLength-1,b.z),point(b.x+b.halfLength+1,b.z),valid)).toBe(true);
      const player=new PlayerMotion(map);
      player.setPosition(b);
      for(let i=0;i<200;i++) player.update(.11,point(0,1),i%8===0);
      expect(player.position.z).toBeLessThan(b.z+b.halfWidth);
    }
    for(const hazard of [pond,waterfall,...fences,...houses,...scenery.filter(p=>p.kind==='tree'||p.kind==='rock')]) {
      expect(valid(hazard),JSON.stringify(hazard)).toBe(false);
    }
    for(const x of [-bounds.x,bounds.x]) for(const z of [-bounds.z,bounds.z]) expect(valid(point(x,z))).toBe(false);
    for(const from of [point(-68,-27),point(-48,-42),point(-32,-26),point(-48,-11)]) {
      const player=new PlayerMotion(map);
      expect(valid(from)).toBe(true);
      player.setPosition(from);
      const direction=point((pond.x-from.x)/distance(pond,from),(pond.z-from.z)/distance(pond,from));
      for(let i=0;i<75;i++) {
        player.update(.3,direction,i%7===0);
        expect(valid(player.position)).toBe(true);
        expect(distance(player.position,pond)).toBeGreaterThan(pond.radius);
        expect(player.position.y).toBeGreaterThanOrEqual(ground(player.position));
      }
    }
  });
  it('keeps every hint segment clear of forbidden geometry',()=>{
    const start=point(-65,-26);
    const end=point(-33,-26);
    expect(walkLine(start,end,valid)).toBe(false);
    const route=navigation.path(start,[end]);
    expect(route?.points.length).toBeGreaterThan(1);
    let previous=start;
    for (const p of route!.points) {
      expect(walkLine(previous,p,valid)).toBe(true);
      previous=p;
    }
  });
});

describe('adventure and storage',()=>{
  const makeSave=()=>{
    const storage=new Map<string,string>();
    return {storage,save:new SaveSystem({getItem:key=>storage.get(key)??null,
      setItem:(key,value)=>{storage.set(key,value);},removeItem:key=>{storage.delete(key);}},valid)};
  };
  it('collects by distance and never awards a duplicate, then unlocks exactly once',()=>{
    const adventure=new Adventure(newProgress());
    expect(adventure.win()).toBe(false);
    expect(adventure.collectNear(bananas[0])).toContain(bananas[0]);
    expect(adventure.collectNear(bananas[0])).toHaveLength(0);
    expect(adventure.collect('unknown')).toBe(false);
    for(const b of bananas) adventure.collect(b.id);
    expect(adventure.zoneCount('home')).toBe(10);
    expect(adventure.win()).toBe(true);
    expect(adventure.win()).toBe(false);
  });
  it('saves checkpoints and restores progress, retains collected bananas on recovery, and restarts only progress',()=>{
    const {save}=makeSave();
    const adventure=new Adventure(newProgress());
    expect(adventure.checkpoint('garden')).toBe(true);
    expect(adventure.checkpoint('garden')).toBe(false);
    adventure.collect(bananas[0].id);
    adventure.progress.position=pond;
    save.write(adventure.progress);
    expect(save.read()?.position).toEqual(zones[3].checkpoint);
    expect(save.read()?.collected).toEqual([bananas[0].id]);
    save.writeSettings({...save.settings(),language:'ms',controls:'buttons'});
    save.clear();
    expect(save.read()).toBeNull();
    expect(save.settings().language).toBe('ms');
    expect(save.settings().controls).toBe('buttons');
  });
  it('handles corrupt and incompatible data and validates settings',()=>{
    const {save,storage}=makeSave();
    storage.set(saveKey,'{');
    expect(save.read()).toBeNull();
    storage.set(saveKey,JSON.stringify({...newProgress(),version:2}));
    expect(save.read()).toBeNull();
    storage.set(settingsKey,JSON.stringify({language:'x',opacity:12,quality:'x'}));
    expect(save.settings()).toMatchObject({language:'en',opacity:1,quality:'auto'});
  });
});
