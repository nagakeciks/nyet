import { describe, expect, it } from 'vitest';
import { adventures } from '../../src/adventures';
import { babies, dinosaurFamilies, dinosaurSpawn, dinosaurZones, families, familySpot, friendshipHill } from '../../src/dinosaur-land';
import { DinosaurRescue } from '../../src/dinosaur-rescue';
import { distance, point } from '../../src/level';
import { Navigation, walkLine } from '../../src/navigation';
import { Adventure, progressKey, SaveSystem } from '../../src/persistence';
import type { Point } from '../../src/level';
import { Roaming } from '../../src/characters/noah/roaming';

const map=adventures.dinosaur.collision();
const arrival={triceratops:point(-29,30.6),brachiosaurus:point(45,16),stegosaurus:point(-42.7,-25),trex:point(41.3,-29)};
describe('Dinosaur Land',()=>{
  it('connects all regions, families and discoveries with room for wider babies',()=>{
    const valid=(p:Point)=>map.valid(p,.76),nav=new Navigation(valid);
    for(const target of [...babies,...dinosaurZones.map(zone=>zone.checkpoint),...Object.values(arrival),friendshipHill]) {
      const route=nav.path(dinosaurSpawn,[target]);
      expect(route?.points.length,JSON.stringify(target)).toBeGreaterThan(0);
      let from=dinosaurSpawn;
      for(const to of route?.points??[]) {expect(walkLine(from,to,valid)).toBe(true);from=to;}
    }
    for(const family of dinosaurFamilies) {
      expect(map.valid(families[family].home)).toBe(false);
      expect(valid(familySpot(family,0))).toBe(true);
      expect(valid(familySpot(family,1))).toBe(true);
    }
    expect(map.valid(point(map.bounds.x-.12,0))).toBe(false);
    expect(map.valid(point(-18,5))).toBe(false);
  });

  it('guides an eight-baby parade and reunites only its matching babies once',()=>{
    let player={...dinosaurSpawn};
    const rescue=new DinosaurRescue(map,player,[],[]);
    const nav=new Navigation(p=>map.valid(p,.77));
    const discoveryNav=new Navigation(p=>map.valid(p,.77)&&dinosaurFamilies.every(f=>distance(p,families[f].home)>6.1));
    const awards:string[]=[];
    function frame(dt:number) {
      for(const event of rescue.step(dt,player)) if(event.kind==='reunited') awards.push(event.baby.id);
      for(const actor of rescue.actors) {
        if(!map.valid(actor.position,families[actor.spec.family].babyRadius)) throw new Error(actor.spec.id+' off course');
      }
    }
    function travel(to:Point,route:Navigation) {
      const path=route.path(player,[to]);
      expect(path?.points.length,JSON.stringify(to)).toBeGreaterThan(0);
      for(const p of path?.points??[]) {
        const from={...player},steps=Math.max(1,Math.ceil(distance(from,p)*6));
        for(let n=1;n<=steps;n++) {
          player=point(from.x+(p.x-from.x)*n/steps,from.z+(p.z-from.z)*n/steps);frame(1/32);
        }
      }
      for(let i=0;i<25;i++) frame(1/32);
    }
    for(const baby of [babies[2],babies[7],babies[0],babies[4],babies[5],babies[3],babies[1],babies[6]]) travel(baby,discoveryNav);
    expect(rescue.active).toHaveLength(8);
    expect(awards).toEqual([]);
    for(const family of dinosaurFamilies) {
      travel(arrival[family],nav);
      for(let i=0;i<850;i++) frame(1/32);
      expect(awards.filter(id=>id.startsWith(family+'-')), JSON.stringify(rescue.actors.map(a=>[a.spec.id,a.state,a.position.x,a.position.z,a.goal,a.stuck]))).toHaveLength(2);
    }
    expect(new Set(awards).size).toBe(8);
    expect(rescue.active).toHaveLength(0);
    expect(rescue.actors.every(baby=>baby.state==='reunited')).toBe(true);
  });

  it('allows the baby to reunite when Nyet stands on its planned anchor',()=>{
    const player=familySpot('brachiosaurus',0);
    const state=new DinosaurRescue(map,player,['brachiosaurus-1'],[]);
    const events=[];
    for(let i=0;i<16*32;i++) events.push(...state.step(1/32,player));
    expect(events.filter(event=>event.kind==='reunited')).toHaveLength(1);
    expect(state.active).toHaveLength(0);
  });

  it('reunites the second T. rex when Nyet blocks its final steps to the usual spot',()=>{
    const player=familySpot('trex',0);
    const {home,babyRadius}=families.trex;
    const state=new DinosaurRescue(map,player,['trex-1'],['trex-2']);
    const [baby]=state.active;
    const beyond=1+.30/distance(home,player);
    baby.position=point(home.x+(player.x-home.x)*beyond,home.z+(player.z-home.z)*beyond);
    const awards:string[]=[];
    for(let i=0;i<16*32;i++) {
      for(const event of state.step(1/32,player)) if(event.kind==='reunited') awards.push(event.baby.id);
    }
    expect(awards).toEqual(['trex-1']);
    expect(map.valid(baby.position,babyRadius)).toBe(true);
    expect(distance(baby.position,player)).toBeGreaterThanOrEqual(babyRadius+.62);
  });

  it('keeps the rescue pending when the parade visits an unrelated mother',()=>{
    const player=arrival.triceratops;
    const state=new DinosaurRescue(map,player,['trex-1'],[]);
    const events=state.step(1/30,player);
    expect(events).toEqual([{kind:'wrong-family',family:'triceratops'}]);
    expect(state.step(1/30,player)).toEqual([]);
    expect(state.active.map(a=>a.spec.id)).toEqual(['trex-1']);
    expect(state.actors.some(a=>a.state==='reunited')).toBe(false);
  });

  it('restores followers, unions same-run records and requires the final story for the star',()=>{
    const storage=new Map<string,string>();
    const save=new SaveSystem({getItem:key=>storage.get(key)??null,setItem:(key,v)=>{storage.set(key,v);},removeItem:key=>storage.delete(key)},(p,id)=>adventures[id].collision().valid(p));
    const legacy={version:2,lastWorld:'jungle',completed:{jungle:true},worlds:{jungle:{version:1,position:{x:-73,z:46},collected:['home-1'],visited:[]}}};
    storage.set(progressKey,JSON.stringify(legacy));
    const progress=save.enter('dinosaur'),other=save.enter('dinosaur');
    progress.discoveredBabies=['trex-1','bad-id'];
    expect(save.write(progress,'dinosaur')).toBe(true);
    other.discoveredBabies=['stegosaurus-2'];
    expect(save.write(other,'dinosaur')).toBe(true);
    const restored=save.read('dinosaur')!;
    const rescue=new DinosaurRescue(map,restored.position,restored.discoveredBabies??[],[]);
    expect(rescue.active.map(b=>b.spec.id)).toEqual(['trex-1','stegosaurus-2']);
    expect(distance(rescue.active[0].position,rescue.active[1].position)).toBeGreaterThan(1.2);
    const adventure=new Adventure(restored,adventures.dinosaur);
    expect(adventure.collectNear(babies[0])).toEqual([]);
    expect(adventure.win()).toBe(false);
    babies.forEach(baby=>adventure.collect(baby.id));
    expect(save.write(restored,'dinosaur')).toBe(true);
    expect(save.completed('dinosaur')).toBe(false);
    expect(adventure.win()).toBe(true);
    expect(save.write(restored,'dinosaur')).toBe(true);
    expect(save.completed('dinosaur')).toBe(true);
    expect(save.clear('dinosaur')).toBe(true);
    expect(save.write(restored,'dinosaur')).toBe(false);
    expect(save.read('jungle')?.collected).toEqual(['home-1']);
    expect(save.completed('jungle')).toBe(true);
    expect(save.read('dinosaur')).toBeNull();
  });

  it('gives Noah varied destinations across the valley',()=>{
    const roaming=new Roaming('dinosaur',map,1771);
    for(let i=0;i<15*60*60;i++) roaming.step(1/60,point(-30,36));
    expect(roaming.ready).toBe(true);
    expect(roaming.visitedZones.sort()).toEqual(dinosaurZones.map(z=>z.id).sort());
  });
});
