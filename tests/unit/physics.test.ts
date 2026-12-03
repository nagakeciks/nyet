import { describe, expect, it } from 'vitest';
import { CollisionMap, ground, motion, normalized, PlayerMotion } from '../../src/physics';
import { bounds, point } from '../../src/level';

describe('enclosed boundary prototype',() => {
  it('normalizes diagonals and preserves analog strength',() => {
    expect(Math.hypot(normalized(1,1).x,normalized(1,1).z)).toBeCloseTo(1);
    expect(normalized(.35,0)).toEqual(point(.35,0));
  });
  it('limits speed, accelerates, and stops on continuous ground',() => {
    const player=new PlayerMotion(new CollisionMap());
    player.setPosition(point(0,0));
    for(let i=0;i<120;i++) player.update(1/60,point(1,1),false);
    expect(Math.hypot(player.velocity.x,player.velocity.z)).toBeCloseTo(motion.speed);
    expect(player.position.y).toBe(ground(player.position));
    for(let i=0;i<20;i++) player.update(1/60,point(0,0),false);
    expect(player.velocity).toEqual(point(0,0));
  });
  it('blocks fences, pond, diagonal corners and boundary hopping with slow frames',() => {
    const map=new CollisionMap();
    map.add({x:0,z:0,halfX:.14,halfZ:4});
    map.add({x:12,z:0,radius:3});
    const player=new PlayerMotion(map);
    for(const dt of [1/144,1/30,.25,1]) {
      player.setPosition(point(-2,0));
      for(let i=0;i<100;i++) player.update(dt,point(1,0),i%9===0);
      expect(player.position.x).toBeLessThanOrEqual(-.62);
      player.setPosition(point(7,0));
      for(let i=0;i<100;i++) player.update(dt,point(1,0),i%9===0);
      expect(player.position.x).toBeLessThanOrEqual(8.52);
      player.setPosition(point(bounds.x-2,bounds.z-2));
      for(let i=0;i<100;i++) player.update(dt,point(1,1),i%9===0);
      expect(map.valid(player.position)).toBe(true);
      expect(player.position.x).toBeLessThanOrEqual(bounds.x-motion.radius);
      expect(player.position.z).toBeLessThanOrEqual(bounds.z-motion.radius);
    }
  });
  it('jumps once, lands, and restores invalid positions to validated ground',() => {
    const player=new PlayerMotion(new CollisionMap());
    const p=point(1,1);
    player.setPosition(p);
    expect(player.update(1/60,point(0,0),true).jumped).toBe(true);
    expect(player.position.y).toBeGreaterThan(ground(p));
    expect(player.update(1/60,point(0,0),true).jumped).toBe(false);
    for(let i=0;i<80;i++) player.update(1/60,point(0,0),false);
    expect(player.grounded).toBe(true);
    player.position.x=Infinity;
    player.update(1/60,point(0,0),false);
    expect(player.position).toEqual({...p,y:ground(p)});
  });
});
