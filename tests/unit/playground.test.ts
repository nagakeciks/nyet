import { describe, expect, it } from 'vitest';
import { adventures } from '../../src/adventures';
import { distance, point } from '../../src/level';
import { Navigation } from '../../src/navigation';
import { newProgress, Adventure, SaveSystem, progressKey } from '../../src/persistence';
import { PlayerMotion } from '../../src/physics';
import { activities, activityEntry, makePlaygroundCollision, noahSpawn, playBounds, playSpawn,
  seatPose, slideExit, tiltFor } from '../../src/playground-layout';
import { PlaygroundBubbles } from '../../src/playground-bubbles';
import { Group,Vector3 } from 'three';
import { PlaygroundPlay } from '../../src/playground-play';

const map=makePlaygroundCollision();
describe('Happy Playground',()=>{
  it('separates valid footpaths from controlled equipment and preserves old saves',()=>{
    const nav=new Navigation(p=>map.valid(p,.67));
    for(const id of activities) for(const rider of [0,1] as const) {
      const target=activityEntry(id,rider);
      expect(nav.path(rider===0?playSpawn:noahSpawn,[target])?.points.length).toBeGreaterThan(0);
    }
    expect(map.valid(point(playBounds.x-.1,0))).toBe(false);
    expect(map.valid(point(0,-5.7))).toBe(false);
    expect(map.valid(slideExit(0))&&map.valid(slideExit(1))).toBe(true);
    expect(new Adventure(newProgress('playground'),adventures.playground).win()).toBe(false);
    const stored=new Map<string,string>();
    stored.set(progressKey,JSON.stringify({version:2,lastWorld:'island',worlds:{
      island:{version:1,position:{x:0,z:37},collected:['rainbow_green'],visited:[]},
      playground:{version:1,position:point(0,-5.7),collected:['fake'],visited:[],victory:true,storyComplete:true}
    },completed:{playground:true}}));
    const save=new SaveSystem({
      getItem:k=>stored.get(k)??null,setItem:(k,v)=>{stored.set(k,v);},removeItem:k=>{stored.delete(k);}
    },(p,id)=>adventures[id].collision().valid(p));
    expect(save.read('island')?.collected).toEqual(['rainbow_green']);
    expect(save.enter('playground')).toMatchObject({position:playSpawn,collected:[],victory:false});
    expect(save.completed('playground')).toBe(false);
  });

  it('keeps one slide rider on the chute and puts both on valid ground afterward',()=>{
    const player=new PlayerMotion(map),play=new PlaygroundPlay(map);
    expect(play.choose('slide',player)).toBe(true);
    const stages=new Set<string>();
    for(let i=0;i<60*45&&play.busy;i++) {
      play.step(1/60,player);stages.add(play.phase);
      expect(Number(!!play.poses[0])+Number(!!play.poses[1])).toBeLessThan(2);
    }
    expect(stages).toEqual(new Set(['approach','slideQueue','climb','slideSeat','sliding','slideExit','idle']));
    expect(play.slides).toEqual([0,1]);
    expect(map.valid(player.safe)&&map.valid(play.companion.safe)).toBe(true);
    expect(distance(player.safe,play.companion.safe)).toBeGreaterThan(1.5);
    expect(play.last).toBe('slide');
  });

  it('safely queues Bubble Play in either direction with each ride and keeps bubble resources bounded',()=>{
    for(const ride of ['slide','seesaw','swing'] as const) {
      for(const [first,second] of [[ride,'bubble_play'],['bubble_play',ride]] as const) {
        const player=new PlayerMotion(map),play=new PlaygroundPlay(map);
        expect(play.choose(first,player)).toBe(true);
        for(let i=0;i<1500&&!play.onEquipment;i++) play.step(1/60,player);
        expect(play.onEquipment).toBe(true);
        expect(play.choose(second,player)).toBe(true);
        for(let i=0;i<950&&play.selected===first;i++) play.step(1/60,player);
        expect(play.selected).toBe(second);
        expect(play.phase).toBe('approach');
        expect(play.poses.every(pose=>!pose)).toBe(true);
        expect(map.valid(player.safe)&&map.valid(play.companion.safe)).toBe(true);
      }
    }

    const root=new Group(),pool=new PlaygroundBubbles(root),ring=new Vector3(0,1,0),forward=new Vector3(0,.3,1);
    for(let i=0;i<600*20;i++) {
      if(i%18===0) pool.emit(ring,forward,true);
      pool.step(.05,true);
      if(pool.bubbles.count>20) throw new Error('Low-quality bubble pool exceeded its capacity');
    }
    expect(pool.stats.expired).toBeGreaterThan(1000);
    pool.clear();
    expect(pool.stats.active).toBe(0);
    expect(root.children).toHaveLength(2);
    pool.dispose();
    expect(root.children).toHaveLength(0);
  });

  it('aligns seats to a common clock and settles before changing attractions',()=>{
    const player=new PlayerMotion(map),play=new PlaygroundPlay(map);
    expect(play.choose('swing',player)).toBe(true);
    for(let i=0;i<60*20&&play.phase!=='play';i++) play.step(1/60,player);
    expect(play.phase).toBe('play');
    for(let i=0;i<54;i++) play.step(1/60,player);
    const angles=tiltFor('swing',play.elapsed);
    expect(play.angles[0]).toBeCloseTo(angles[0]);
    expect(play.poses[0]?.position.y).toBeCloseTo(seatPose('swing',0,angles[0]).position.y);
    expect(play.poses[1]?.position.z).toBeCloseTo(seatPose('swing',1,angles[1]).position.z);
    play.choose('seesaw',player);
    let settled=false,detached=false;
    for(let i=0;i<180&&play.selected==='swing';i++) {
      play.step(1/60,player);
      settled||=play.phase==='settle';
      detached||=play.phase==='dismount';
    }
    expect(settled&&detached).toBe(true);
    expect(play.selected).toBe('seesaw');
    expect(play.phase).toBe('approach');
    expect(play.poses.every(pose=>pose===undefined)).toBe(true);
  });
});
