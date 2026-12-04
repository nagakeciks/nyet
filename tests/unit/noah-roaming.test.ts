import { describe,expect,it,vi } from 'vitest';
import { adventures } from '../../src/adventures';
import { angleDelta } from '../../src/camera';
import { cyclingGeometry } from '../../src/characters/noah/RuntimeCycling.mjs';
import { advanceBike,riderScale,validBike } from '../../src/characters/noah/bike-path';
import { Roaming } from '../../src/characters/noah/roaming';
import { colourZones } from '../../src/island';
import { distance,point } from '../../src/level';
import { CollisionMap } from '../../src/physics';

describe('Noah destination routes',()=>{
  for(const id of ['jungle','beach','island'] as const) for(const seed of [1771,83]) {
    it('visits all five zones with legal travel in '+id+' with seed '+seed,()=>{
      const map=adventures[id].collision();
      const rider=new Roaming(id,map,seed);
      expect(rider.ready).toBe(true);
      let travelled=0;
      const dt=1/60;
      for(let i=0;i<60*720;i++){
        const previous=rider.pose;
        const move=rider.step(dt,point(1000,1000));
        const chord=distance(rider.pose,previous);
        if(chord>0) {
          expect(validBike(map,rider.pose)).toBe(true);
          expect(distance(rider.pose,adventures[id].destination)).toBeGreaterThan(9);
          expect(Math.abs(move.steer)).toBeLessThanOrEqual(cyclingGeometry.maxSteer);
          const predicted=advanceBike(previous,move.speed*Math.cos(move.steer)*riderScale*dt,move.steer);
          expect(distance(predicted,rider.pose)).toBeLessThan(1e-8);
          expect(Math.abs(angleDelta(predicted.heading,rider.pose.heading))).toBeLessThan(1e-8);
        }
        travelled+=chord;
      }
      console.log(id,rider.visitedZones,Math.round(travelled));
      expect(travelled).toBeGreaterThan(650);
      expect(rider.visitedZones).toHaveLength(id==='island'?7:5);
      if(id==='island') expect([...rider.visitedZones].sort()).toEqual([...colourZones].sort());
    },15000);
  }
  it('yields at close range and proceeds without changing parent authority',()=>{
    const rider=new Roaming('jungle',adventures.jungle.collision(),1771);
    const near={...rider.rootPosition};
    for(let i=0;i<85;i++) expect(rider.step(1/60,near).speed).toBe(0);
    const resting=rider.pose;
    expect(rider.state).toBe('yielding');
    for(let i=0;i<170;i++) rider.step(1/60,point(1000,1000));
    expect(distance(resting,rider.pose)).toBeGreaterThan(1);
  });
});

it('rests safely after exhausting a blocked pocket without repeatedly searching the same routes',()=>{
  const map=new CollisionMap(point(90,60),point(-75.58,40.72),()=>0);
  for(const x of [-77.5,-73.0]) map.add({x,z:40.72,halfX:.1,halfZ:2.4});
  for(const z of [39.31,42.13]) map.add({x:-75.25,z,halfX:2.4,halfZ:.1});
  const checked=vi.spyOn(map,'valid');
  const rider=new Roaming('jungle',map,83);
  expect(rider.ready).toBe(true);
  const origin=rider.pose,player=point(1000,1000);
  for(let i=0;i<600;i++) rider.step(1/60,player);
  expect(rider.state).toBe('resting');
  expect(rider.pose).toBe(origin);
  const count=checked.mock.calls.length;
  for(let i=0;i<600;i++) rider.step(1/60,player);
  expect(checked.mock.calls).toHaveLength(count);
});
