import { describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { gameplayJump, selectLocomotion, strideRate, supplied } from '../../src/animation';
import { Destination } from '../../src/destination';
import { distance, point } from '../../src/level';
import { CollisionMap, PlayerMotion, motion } from '../../src/physics';
import { LocalSpeech, SpokenMotion, voiceCommand } from '../../src/voice';

describe('resolved skeletal motion',()=>{
  it('selects supplied gaits, applies hysteresis and scales the stride to speed',()=>{
    expect(selectLocomotion('running',0,false,false)).toBe('idle');
    expect(selectLocomotion('idle',motion.speed,false,false)).toBe('running');
    expect(selectLocomotion('idle',motion.speed*.4,false,false)).toBe('walking');
    expect(selectLocomotion('running',motion.speed*.5,false,false)).toBe('running');
    expect(selectLocomotion('walking',motion.speed*.5,false,false)).toBe('walking');
    expect(selectLocomotion('running',motion.speed,true,false)).toBe('jumping');
    expect(strideRate('running',motion.speed)).toBeGreaterThan(strideRate('running',4));
  });
  it('preserves the source clip and local channels while retiming and grounding the root',()=>{
    const hip=new T.VectorKeyframeTrack('mixamorigHips.position',[0,.8,2],[0,.4,0,-.1,.75,1.15,0,.39,2.42]);
    const leg=new T.VectorKeyframeTrack('mixamorigLeftLeg.position',[0,2],[0,.2,0,0,.23,0]);
    const initial=new T.AnimationClip(supplied.jumping,2,[hip,leg]);
    const clip=gameplayJump(initial,new T.Vector3(.02,.43,-.03));
    expect(clip.duration).toBeCloseTo(.835);
    const root=clip.tracks[0].values;
    for(let i=0;i<root.length;i+=3) {
      expect(root[i]).toBeCloseTo(.02);
      expect(root[i+2]).toBeCloseTo(-.03);
    }
    expect(root[4]).toBeCloseTo(.27,2);
    expect(hip.values.at(-1)).toBeCloseTo(2.42);
    expect(clip.tracks[1].values[1]).toBeGreaterThan(.2);
  });
});

describe('automatic destination following',()=>{
  it('walks around solid geometry and arrives through the real physics controller',()=>{
    const map=new CollisionMap();
    map.add({x:0,z:0,halfX:.28,halfZ:3});
    map.add({x:7,z:0,radius:2});
    const player=new PlayerMotion(map);
    const destination=new Destination(p=>map.valid(p));
    player.setPosition(point(-5,0));
    expect(destination.start(player.position,point(0,0))).toBe(false);
    expect(destination.start(player.position,point(4,0))).toBe(true);
    let furthest=0;
    for(let i=0;i<1200&&destination.target;i++) {
      const delta=1/60;
      player.update(delta,destination.sample(player.position,delta)??point(0,0),false);
      expect(map.valid(player.position)).toBe(true);
      furthest=Math.max(furthest,Math.abs(player.position.z));
    }
    expect(furthest).toBeGreaterThan(3);
    expect(distance(player.position,point(4,0))).toBeLessThan(.45);
    expect(destination.target).toBeUndefined();
  });
  it('gives up safely when progress repeatedly stalls',()=>{
    const destination=new Destination(()=>true);
    const from=point(0,0);
    expect(destination.start(from,point(6,0))).toBe(true);
    for(let i=0;i<30;i++) destination.sample(from,.1);
    expect(destination.target).toBeUndefined();
  });
});

describe('explicit local speech',()=>{
  it('maps complete bilingual phrases and limits direction duration',()=>{
    expect(voiceCommand('Nyet, JALAN ke kiri!')).toBe('left');
    expect(voiceCommand('Go left')).toBe('left');
    expect(voiceCommand('Jalan ke belakang')).toBe('back');
    expect(voiceCommand('Perlahan')).toBe('slow');
    expect(voiceCommand('Lompat')).toBe('jump');
    expect(voiceCommand('Wave')).toBeNull();
    expect(voiceCommand('Do not jump')).toBeNull();
    const movement=new SpokenMotion();
    movement.start('left',100);
    expect(movement.sample(1599)).toEqual(point(-1,0));
    expect(movement.sample(1600)).toBeNull();
    movement.start('keep',1600);
    expect(movement.sample(6599)).toEqual(point(-1,0));
    expect(movement.sample(6600)).toBeNull();
    movement.start('slow',7000);
    expect(movement.sample(7050)).toEqual(point(0,-.36));
    movement.stop();
    expect(movement.sample(7070)).toBeNull();
  });
  it('leaves recognition unavailable without a verified installed on-device pack',async()=>{
    const updates=vi.fn();
    const command=vi.fn();
    const speech=new LocalSpeech(()=>undefined,updates,command);
    await speech.start('ms-MY');
    expect(updates).toHaveBeenCalledWith('unavailable');
    expect(command).not.toHaveBeenCalled();
    expect(speech.busy).toBe(false);
  });
});
