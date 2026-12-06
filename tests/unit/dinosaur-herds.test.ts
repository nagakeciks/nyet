import { expect,it } from 'vitest';
import { Roaming } from '../../src/characters/noah/roaming';
import { bikeFootprints } from '../../src/characters/noah/bike-path';
import { babies, dinosaurFamilies, families, makeDinosaurCollision } from '../../src/dinosaur-land';
import { DinosaurRescue } from '../../src/dinosaur-rescue';
import { distance, point } from '../../src/level';

it('restores all four roaming families and crosses regions with the original eight babies',()=>{
  const map=makeDinosaurCollision(),terrain=makeDinosaurCollision(false);
  const ids=babies.map(b=>b.id);
  const player=point(5,4);
  const partial=new DinosaurRescue(map,player,[ids[0]],[ids[0]]);
  expect(partial.herds.mothers.every(mother=>!mother.active)).toBe(true);
  expect(map.valid(families.triceratops.home)).toBe(false);
  const rescue=new DinosaurRescue(map,player,ids,ids);
  expect(rescue.herds.mothers.every(mother=>mother.active)).toBe(true);
  const gaps=new Map(dinosaurFamilies.map(family=>[family,0]));
  for(let tick=0;tick<12*60*20;tick++) {
    const bike=point(-7+Math.sin(tick/170)*7,3+Math.cos(tick/170)*6);
    const events=rescue.step(.05,player,[{...bike,radius:1.09}]);
    if(events.length) throw new Error('A completed rescue awarded a new event');
    for(const mother of rescue.herds.mothers) {
      const dimensions=families[mother.family];
      if(!terrain.valid(mother.position,dimensions.motherRadius)) throw new Error(mother.family+' mother crossed an obstacle');
      for(const child of rescue.actors) {
        if(child.spec.family!==mother.family) continue;
        const gap=distance(mother.position,child.position);
        gaps.set(mother.family,Math.max(gap,gaps.get(mother.family)!));
        if(!terrain.valid(child.position,dimensions.babyRadius)) throw new Error(child.spec.id+' crossed an obstacle');
      }
    }
  }
  const summary=rescue.herds.mothers.map(m=>({family:m.family,regions:[...new Set(m.visits)],visits:m.visits.length,
    waits:m.waits,catches:m.catches,recoveries:m.recoveries,gap:gaps.get(m.family),position:m.position}));
  console.log(JSON.stringify(summary));
  for(const herd of summary) {
    expect(herd.regions.length,herd.family).toBeGreaterThanOrEqual(4);
    expect(herd.gap,herd.family).toBeLessThan(14);
  }
  expect(rescue.actors.map(b=>b.spec.id)).toEqual(ids);
  expect(rescue.actors.every(b=>b.state==='reunited')).toBe(true);
},30000);

it('keeps real tricycle travel and all four herds moving around each other',()=>{
  const map=makeDinosaurCollision(),player=point(-30,33),ids=babies.map(baby=>baby.id);
  const rescue=new DinosaurRescue(map,player,ids,ids);
  const noah=new Roaming('dinosaur',map,1771);
  let yielding=0,minClearance=Infinity;
  for(let tick=0;tick<12*60*60;tick++) {
    const bike=bikeFootprints(noah.pose);
    const animals=rescue.obstacles;
    if(tick%3===0) rescue.step(.05,player,bike);
    noah.step(1/60,player,animals);
    if(noah.state==='yielding') yielding++;
    for(const point of bike) for(const actor of animals) {
      minClearance=Math.min(minClearance,distance(point,actor)-point.radius-actor.radius);
    }
  }
  console.log(JSON.stringify({bikeRegions:noah.visitedZones,yieldingTicks:yielding,minimumClearance:minClearance}));
  expect(noah.visitedZones.length).toBeGreaterThanOrEqual(4);
  expect(rescue.herds.mothers.every(mother=>new Set(mother.visits).size>=4)).toBe(true);
  expect(minClearance).toBeGreaterThan(-.23);
},30000);
