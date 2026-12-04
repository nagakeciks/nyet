import * as T from 'three';
import { describe,expect,it } from 'vitest';
import { angleDelta, FollowHeading, MovementReference, settleBoom } from '../../src/camera';
import { CameraObstacles, FoliagePart } from '../../src/camera-obstacles';

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

describe('follow heading and controls',()=>{
  it('waits for sustained travel, caps turn speed and keeps the stationary orientation',()=>{
    const camera=new FollowHeading();
    const drive=(frames:number,facing:number,travelling=true)=> {
      for(let i=0;i<frames;i++) camera.update(facing,travelling,.02);
    };
    drive(15,-Math.PI/2);
    expect(camera.yaw).toBe(0);
    drive(45,-Math.PI/2);
    expect(camera.yaw).toBeGreaterThan(.60);
    expect(camera.yaw).toBeLessThan(1.4);
    const still=camera.yaw;
    drive(50,0,false);
    expect(camera.yaw).toBe(still);
    camera.mode='fixed';
    drive(180,0);
    expect(camera.yaw).toBe(still);
    camera.recenter();
    camera.interrupt(.45);
    drive(30,-Math.PI/2,false);
    expect(camera.yaw).toBeCloseTo(.45);
  });
  it('takes the short route across the signed-angle seam',()=>{
    expect(angleDelta(Math.PI-.15,-Math.PI+.15)).toBeCloseTo(.3);
    const camera=new FollowHeading();
    camera.yaw=Math.PI-.3;
    camera.recenter();
    camera.update(.20,false,.08);
    expect(camera.yaw).toBeGreaterThan(Math.PI-.3);
  });
  it('holds the same normalized movement direction until it returns to neutral',()=>{
    const reference=new MovementReference();
    const diagonal={x:Math.SQRT1_2,z:-Math.SQRT1_2};
    const first=reference.world(diagonal,0);
    expect(reference.world(diagonal,Math.PI/2)).toEqual(first);
    expect(Math.hypot(first.x,first.z)).toBeCloseTo(1);
    reference.world({x:0,z:0},Math.PI/2);
    const next=reference.world(diagonal,Math.PI/2);
    expect(next.x).toBeCloseTo(-Math.SQRT1_2);
    expect(next.z).toBeCloseTo(-Math.SQRT1_2);
  });
});

describe('camera obstruction and whole-foliage opacity',()=>{
  it('retracts immediately and restores distance gradually at the same rate across frame rates',()=>{
    expect(settleBoom(8,3,.016)).toBe(3);
    const oneStep=settleBoom(3,8,.2);
    const twoSteps=settleBoom(settleBoom(3,8,.1),8,.1);
    expect(oneStep).toBeGreaterThan(3);
    expect(oneStep).toBeLessThan(8);
    expect(twoSteps).toBeCloseTo(oneStep);
  });
  it('keeps a padded gap before solids and clears the full boom to the side or above',()=>{
    const blockers=new CameraObstacles();
    blockers.addSolid(0,4,0,3,.7,.7);
    blockers.addSolid(45,4,0,3,2,2);
    expect(blockers.clearance(v(0,1,0),v(0,1,8))).toBeCloseTo(2.96);
    expect(blockers.checked).toBe(1);
    expect(blockers.clearance(v(2,1,0),v(2,1,8))).toBe(8);
    expect(blockers.clearance(v(0,4,0),v(0,4,8))).toBe(8);
  });

  it('fades only a ray-intersecting component and restores its bound instances',()=>{
    const blockers=new CameraObstacles();
    const geometry=new T.BoxGeometry(.8,1.1,.8);
    const instanceOpacity=new T.InstancedBufferAttribute(new Float32Array([1,1,1]),1);
    const obscuring=new FoliagePart(), adjacent=new FoliagePart();
    obscuring.include(geometry,new T.Matrix4().makeTranslation(0,1.5,3));
    obscuring.include(geometry,new T.Matrix4().makeTranslation(0,2.2,3));
    adjacent.include(geometry,new T.Matrix4().makeTranslation(2,1.5,3));
    obscuring.bind(instanceOpacity,0);
    obscuring.bind(instanceOpacity,1);
    adjacent.bind(instanceOpacity,2);
    blockers.addFoliage(obscuring);
    blockers.addFoliage(adjacent);
    const body=v(0,1.5,0),eye=v(0,1.5,7);
    expect(blockers.firstFoliage(body,eye)).toBeCloseTo(2.6);
    blockers.updateFading(body,eye,.3,.25);
    expect(instanceOpacity.getX(0)).toBeLessThan(.27);
    expect(instanceOpacity.getX(0)).toBe(instanceOpacity.getX(1));
    expect(instanceOpacity.getX(2)).toBe(1);
    expect(blockers.clearance(body,eye)).toBe(7);
    blockers.addSolid(0,3,0,2,.16,.16);
    expect(blockers.clearance(body,eye)).toBeLessThan(3);
    for(let i=0;i<30;i++) blockers.updateFading(v(2,1.5,0),v(2,1.5,-7),.3,.03);
    expect([...instanceOpacity.array]).toEqual([1,1,1]);
    expect(blockers.fadedCount).toBe(0);
    expect(blockers.clearance(body,eye)).toBeLessThan(3);
  });

  it('ignores the empty space inside the combined bounds of disconnected foliage pieces',()=>{
    const blockers=new CameraObstacles(),part=new FoliagePart();
    const geometry=new T.BoxGeometry(.5,.5,.5);
    for(const x of [-1,1]) part.include(geometry,new T.Matrix4().makeTranslation(x,1.5,3));
    blockers.addFoliage(part);
    expect(blockers.firstFoliage(v(0,1.5,0),v(0,1.5,8))).toBe(8);
    blockers.updateFading(v(0,1.5,0),v(0,1.5,8),.35,1);
    expect(part.opacity).toBe(1);
  });
});
