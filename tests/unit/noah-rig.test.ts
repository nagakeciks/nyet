import { readFile } from 'node:fs/promises';
import { beforeAll,afterAll,expect,it,vi } from 'vitest';
import { Quaternion,Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createCyclingRig,cyclingGeometry } from '../../src/characters/noah/RuntimeCycling.mjs';

let model:GLTF;
beforeAll(async()=>{
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('createImageBitmap',async()=>({width:1,height:1,close(){}}));
  const file=await readFile('public/assets/characters/noah/Noah_Cycling_Mobile.glb');
  model=await new GLTFLoader().parseAsync(new Uint8Array(file).buffer,'');
});
afterAll(()=>vi.unstubAllGlobals());

it('samples the authored fast clip and holds grips and feet throughout a steered turn',()=>{
  expect(model.animations).toHaveLength(16);
  expect(model.animations.find(clip=>clip.name==='Pedal_Loop_Fast')?.duration).toBeCloseTo(.8);
  const rig=createCyclingRig({...model,scene:clone(model.scene)},'Pedal_Loop_Fast');
  const root=rig.root;
  root.position.set(12,.23,-8);
  root.scale.setScalar(1.8);
  root.rotation.set(.04,1.35,0,'YXZ');
  const contacts=[
    ['mixamorigLeftHand','Handlebar',[.155,.2835,-.1785]],
    ['mixamorigRightHand','Handlebar',[-.145,.279,-.181]],
    ['mixamorigLeftFoot','Pedal_L',[-.004,.090,-.049]],
    ['mixamorigRightFoot','Pedal_R',[.004,.090,-.049]]
  ] as const;
  for(const steer of [-1,-.5,0,.5,1]) for(let i=0;i<24;i++) {
    rig.samplePhase(Math.PI*2*i/24,steer*cyclingGeometry.maxSteer);
    for(const [bone,node,[x,y,z]] of contacts) {
      const actual=root.getObjectByName(bone)!.getWorldPosition(new Vector3());
      const target=root.getObjectByName(node)!.localToWorld(new Vector3(x,y,z));
      expect(actual.distanceTo(target)).toBeLessThan(.001);
    }
  }
  rig.dispose();
});

it('advances the wheels and crank with travel and preserves their stopped phase',()=>{
  const rig=createCyclingRig({...model,scene:clone(model.scene)},'Pedal_Loop_Fast');
  const node=(name:string)=>rig.root.getObjectByName(name)!.quaternion.clone();
  const keys=['Front_Wheel','Rear_Wheel_L','Rear_Wheel_R','Pedal_Crank','Pedal_L','Pedal_R'];
  const neutral=keys.map(node);
  const dt=.15,steer=.28;
  const travel=cyclingGeometry.frontRadius*Math.PI*2/.8*dt;
  const motion=rig.update(dt,travel/dt,steer,false);
  rig.samplePhase(rig.phase,steer);
  const xAxis=new Vector3(1,0,0);
  const rearDelta=motion.yaw*cyclingGeometry.halfTrack;
  const angles=[rig.phase,(motion.rearTravel-rearDelta)/cyclingGeometry.rearRadius,
    (motion.rearTravel+rearDelta)/cyclingGeometry.rearRadius,rig.phase,-rig.phase,-rig.phase];
  expect(rig.phase).toBeCloseTo(travel/cyclingGeometry.frontRadius);
  keys.forEach((name,i)=>{
    expect(neutral[i].clone().multiply(new Quaternion().setFromAxisAngle(xAxis,angles[i])).angleTo(node(name))).toBeLessThan(.0001);
  });
  const angle=rig.phase,stopped=keys.map(node);
  rig.update(1,0,steer);
  expect(rig.phase).toBe(angle);
  keys.forEach((name,i)=>expect(stopped[i].angleTo(node(name))).toBeLessThan(.0001));
  rig.dispose();
});
