import { SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Footprint } from '../../dinosaur-rescue';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { contactShadow } from '../../character';
import type { AdventureWorldId } from '../../adventures';
import { distance, point } from '../../level';
import type { Point } from '../../level';
import type { CollisionMap } from '../../physics';
import { createCyclingRig, cyclingGeometry } from './RuntimeCycling.mjs';
import type { CyclingRig } from './RuntimeCycling.mjs';
import { bikeFootprints, riderScale } from './bike-path';
import { Roaming } from './roaming';

const asset='/assets/characters/noah/Noah_Cycling_Mobile.glb';
const centerClip='Pedal_Loop_Fast';
let pending:Promise<GLTF>|undefined;

export function loadNoah() {
  pending??=new GLTFLoader().loadAsync(asset).catch((error:unknown)=>{
    pending=undefined;
    throw error;
  });
  return pending;
}

export class Noah {
  readonly scene;
  readonly roaming:Roaming;
  readonly clips:{name:string;duration:number}[];
  private readonly rig:CyclingRig;
  private readonly positionCache=new Vector3();
  private readonly shadow=contactShadow();
  private accumulator=0;
  private steer=0;
  private posed=false;

  constructor(model:GLTF,world:AdventureWorldId,private readonly map:CollisionMap) {
    this.scene=clone(model.scene);
    this.clips=model.animations.map(({name,duration})=>({name,duration}));
    this.roaming=new Roaming(world,map);
    this.rig=createCyclingRig({...model,scene:this.scene},centerClip);
    this.rig.root.scale.multiplyScalar(riderScale);
    this.rig.poseSitIdle();
    this.shadow.scale.set(.84,1.18,1);
    this.scene.add(this.shadow);
    this.place();
    this.scene.visible=false;
  }

  private place() {
    const p=this.roaming.rootPosition,{heading,x,z}=this.roaming.pose;
    const wheelbase=cyclingGeometry.wheelbase*riderScale;
    const front=point(x+Math.sin(heading)*wheelbase,z+Math.cos(heading)*wheelbase);
    const rearHeight=this.map.height(this.roaming.pose),frontHeight=this.map.height(front);
    const pitch=Math.atan2(frontHeight-rearHeight,wheelbase);
    const height=rearHeight+(frontHeight-rearHeight)*distance(p,this.roaming.pose)/wheelbase;
    this.rig.root.position.set(p.x,height,p.z);
    this.rig.root.rotation.set(-pitch,heading,0,'YXZ');
    this.shadow.position.set(p.x,this.map.height(p)+.043,p.z);
  }

  get position() { return this.roaming.ready?this.rig.root.position:undefined; }
  get footprints() { return this.roaming.ready?bikeFootprints(this.roaming.pose):[]; }

  park() {
    this.roaming.speed=0;
    this.accumulator=0;
    this.scene.visible=false;
  }

  mount(position:Point,facing:number,player:Point,animals:readonly Footprint[]=[]) {
    if(!this.roaming.mount(position,facing,player,animals)) return false;
    this.accumulator=this.steer=0;
    this.rig.poseSitIdle();
    this.posed=false;
    this.place();
    return true;
  }

  get stats() {
    this.rig.root.getWorldPosition(this.positionCache);
    return {position:this.positionCache.toArray(),rear:this.roaming.pose,state:this.roaming.state,speed:this.roaming.speed,
      phase:this.rig.phase,steer:this.steer,visitedZones:this.roaming.visitedZones,targetZone:this.roaming.targetZone,clip:centerClip,clips:this.clips,visible:this.scene.visible,valid:this.roaming.ready};
  }

  update(dt:number,player:Point,active:boolean,animals?:readonly Footprint[]) {
    this.scene.visible=active&&this.roaming.ready&&distance(player,this.rig.root.position)<31;
    if(!active||!this.roaming.ready) return;
    const tick=1/60;
    this.accumulator+=Math.min(dt,.10);
    while(this.accumulator>=tick) {
      this.accumulator-=tick;
      const move=this.roaming.step(tick,player,animals);
      if(move.speed>0) {
        this.place();
        this.steer=move.steer;
        this.rig.update(tick,move.speed,move.steer,false);
        this.posed=false;
      }
    }
    if(this.scene.visible&&!this.posed) {
      // The displayed pose uses the final resolved phase after all simulation substeps.
      this.rig.samplePhase(this.rig.phase,this.steer);
      this.posed=true;
    }
  }

  dispose() {
    this.scene.removeFromParent();
    this.rig.dispose();
    this.shadow.material.dispose();
    this.scene.traverse(object=>{if(object instanceof SkinnedMesh) object.skeleton.dispose();});
  }
}
