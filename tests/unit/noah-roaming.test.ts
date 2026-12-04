import { describe,expect,it } from 'vitest';
import { adventures } from '../../src/adventures';
import type { WorldId } from '../../src/adventures';
import { cyclingGeometry } from '../../src/characters/noah/RuntimeCycling.mjs';
import { riderScale, Roaming, routes, routePose, validBike } from '../../src/characters/noah/roaming';
import { distance,point } from '../../src/level';

describe('Noah tricycle navigation',()=>{
  for(const id of ['jungle','beach'] as const) {
    it('follows repeated bounded forward laps in '+id,()=>{
      const map=adventures[id].collision();
      const rider=new Roaming(id,map);
      expect(rider.ready).toBe(true);
      let travelled=0;
      for(let i=0;i<60*70;i++){
        const previous=rider.pose;
        const move=rider.step(1/60,point(0,0));
        expect(Math.abs(move.steer)).toBeLessThanOrEqual(cyclingGeometry.maxSteer);
        expect(validBike(map,rider.pose)).toBe(true);
        const chord=distance(rider.pose,previous);
        expect(chord).toBeCloseTo(move.speed*Math.cos(move.steer)*riderScale/60,5);
        travelled+=chord;
      }
      expect(travelled).toBeGreaterThan(115);
    });
  }
  it('decelerates near the player and holds position until there is room to resume',()=>{
    const id:WorldId='beach';
    const rider=new Roaming(id,adventures[id].collision());
    for(let i=0;i<70;i++) rider.step(1/60,point(0,0));
    const ahead=routePose(routes[id],routes[id].start+routes[id].direction*.8);
    for(let i=0;i<260;i++) rider.step(1/60,ahead);
    expect(rider.state).toBe('stopped');
    const resting=rider.pose;
    expect(rider.step(1/60,ahead).speed).toBe(0);
    expect(rider.pose).toBe(resting);
    for(let i=0;i<90;i++) rider.step(1/60,point(0,0));
    expect(distance(resting,rider.pose)).toBeGreaterThan(.8);
  });
});
