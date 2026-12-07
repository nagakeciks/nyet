import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RigAnimation, noahClips, supplied } from './animation';
import type { StoryPose } from './animation';
import { characters } from './character-id';
import type { CharacterId } from './character-id';
import type { Point } from './level';
import type { PlayerMotion } from './physics';
import type { RidePose } from './playground-layout';
import { PlaygroundRig } from './playground-rig';
import { StoryGrip } from './story-props';
import type { StoryProp } from './story-props';

export const modelURL=characters.nyet.model;
export const playableNoahURL=characters.noah.model;

export async function loadPlayableNoah() {
  const model=await new GLTFLoader().loadAsync(playableNoahURL);
  const clips=new Set(model.animations.map(clip=>clip.name));
  let rigged=false;
  model.scene.traverse(child=>{
    if(child instanceof T.SkinnedMesh) rigged ||= child.skeleton.bones.length===24;
  });
  if(!rigged||Object.values(noahClips).some(name=>!clips.has(name))) throw new Error('Incomplete playable Noah rig');
  return model;
}
export async function loadMonkey(progress:(value:number)=>void) {
  const draco=new DRACOLoader().setDecoderPath('/assets/decoders/draco/').setWorkerLimit(1);
  try {
    const model=await new GLTFLoader().setDRACOLoader(draco).loadAsync(modelURL,event=>{
      progress(Math.min(.86,event.loaded/(event.total||14196316)*.86));
    });
    let rigged=false;
    model.scene.traverse(child=>{
      if(child instanceof T.SkinnedMesh && child.material instanceof T.MeshStandardMaterial) {
        rigged ||= child.skeleton.bones.length===32&&!!(child.material.map&&child.material.normalMap&&child.material.roughnessMap);
      }
    });
    const names=new Set(model.animations.map(clip=>clip.name));
    if(!rigged||[...Object.values(supplied),'eating'].some(name=>!names.has(name))) throw new Error('Incomplete monkey rig or animations');
    return model;
  } finally { draco.dispose(); }
}

const seatSamples=12;
interface Template {
  scale:number;
  center:T.Vector3;
  bottom:number;
  floor:number[];
  materials:Map<T.MeshStandardMaterial,T.MeshStandardMaterial>;
}
const templates=new WeakMap<GLTF,Template>();
function template(model:GLTF,height:number) {
  const previous=templates.get(model);
  if(previous) return previous;
  const pose=clone(model.scene);
  pose.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(pose,true);
  const center=box.getCenter(new T.Vector3());
  const bottom=box.min.y,scale=height/(box.max.y-bottom);
  const eating=model.animations.find(clip=>clip.name==='eating');
  const floor:number[]=[];
  if(eating) {
    const mixer=new T.AnimationMixer(pose);
    mixer.clipAction(eating).setLoop(T.LoopOnce,1).play().clampWhenFinished=true;
    for(let index=0;index<=seatSamples;index++) {
      mixer.setTime(index/seatSamples*(eating.duration-.001));
      pose.updateMatrixWorld(true);
      floor.push((box.setFromObject(pose,true).min.y-bottom)*scale);
    }
    mixer.stopAllAction();
  }
  pose.traverse(child=>{if(child instanceof T.SkinnedMesh) child.skeleton.dispose();});
  const result={scale,center,bottom,floor,materials:new Map<T.MeshStandardMaterial,T.MeshStandardMaterial>()};
  templates.set(model,result);
  return result;
}

let shadowTexture:T.CanvasTexture|undefined;
const shadowGeometry=new T.PlaneGeometry(2.4,1.65);
export function contactShadow() {
  if(!shadowTexture) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d')!;
    const gradient=ctx.createRadialGradient(32,32,0,32,32,31);
    gradient.addColorStop(0,'rgba(37,52,23,.5)');
    gradient.addColorStop(.45,'rgba(37,52,23,.38)');
    gradient.addColorStop(1,'rgba(37,52,23,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    shadowTexture=new T.CanvasTexture(canvas);
  }
  const material=new T.MeshBasicMaterial({map:shadowTexture,depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-2});
  const shadow=new T.Mesh(shadowGeometry,material);
  shadow.rotation.x=-Math.PI/2;
  return shadow;
}

export class Character {
  readonly root=new T.Group();
  readonly visual=new T.Group();
  readonly height:number;
  readonly animation:RigAnimation;
  readonly clips:{name:string;duration:number}[];
  readonly playgroundRig?:PlaygroundRig;
  private readonly data:Template;
  private readonly shadow=contactShadow();
  private readonly limb?:T.Object3D;
  private readonly rig:T.Object3D;
  private readonly grip:StoryGrip;
  get heldProp() { return this.grip.held??null; }
  private accessory?:T.Group;
  get limbPose() { return this.limb?.quaternion.toArray()??[]; }

  constructor(model:GLTF,colour?:number,readonly id:CharacterId='nyet') {
    this.height=characters[id].height;
    this.rig=clone(model.scene);
    this.data=template(model,this.height);
    const {scale,center,bottom,materials}=this.data;
    this.rig.scale.setScalar(scale);
    this.rig.position.set(-center.x*scale,-bottom*scale,-center.z*scale);
    this.rig.traverse(child=>{
      if(!(child instanceof T.SkinnedMesh)) return;
      if(child.material instanceof T.MeshStandardMaterial) {
        const source=child.material;
        let material=materials.get(source);
        if(!material) {
          material=source.clone();
          material.emissive.set(0xffeddc);
          material.emissiveIntensity=.027;
          materials.set(source,material);
        }
        child.material=material;
      }
      child.castShadow=colour===undefined;
      child.receiveShadow=true;
      child.frustumCulled=false;
    });
    this.visual.add(this.rig);
    this.root.add(this.visual,this.shadow);
    this.limb=this.rig.getObjectByName('mixamorigLeftLeg');
    this.clips=model.animations.map(clip=>({name:clip.name,duration:clip.duration}));
    if(id==='nyet'&&colour===undefined) this.playgroundRig=new PlaygroundRig(this.root,this.visual);
    if(id==='noah') relaxArms(this.rig);
    this.animation=new RigAnimation(this.rig,model.animations,id);
    this.grip=new StoryGrip(this.rig);
    if(colour!==undefined) this.makeScarf(colour);
  }

  private makeScarf(colour:number) {
    const neck=this.rig.getObjectByName('mixamorigSpine2');
    if(!neck) return;
    const material=new T.MeshStandardMaterial({color:colour,roughness:.89});
    const knot=new T.Mesh(new T.SphereGeometry(.033,10,6),material);
    const band=new T.Mesh(new T.TorusGeometry(.10,.024,6,14),material);
    band.rotation.x=Math.PI/2;
    band.scale.y=.8;
    band.position.y=.08;
    knot.position.set(-.035,.065,.103);
    const tail=new T.Mesh(new T.BoxGeometry(.049,.094,.015),material);
    tail.position.set(-.056,.015,.104);
    tail.rotation.z=-.22;
    this.accessory=new T.Group();
    this.accessory.add(band,knot,tail);
    neck.add(this.accessory);
  }

  story(p:Point,floor:number,facing:number,pose:StoryPose,prop:StoryProp|undefined,dt:number,pace=1) {
    this.root.position.set(p.x,floor,p.z);
    this.shadow.position.y=.032;
    this.visual.rotation.y=facing;
    this.grip.show(prop);
    this.animation.story(pose,dt,pace);
    if(this.data.floor.length&&(pose==='sit'||pose==='eat')) {
      const frame=T.MathUtils.clamp(this.animation.time/2.966667*seatSamples,0,seatSamples);
      const i=Math.floor(frame);
      this.visual.position.y=-T.MathUtils.lerp(this.data.floor[i],this.data.floor[Math.min(i+1,seatSamples)],frame-i);
    } else this.visual.position.y=0;
  }

  update(m:PlayerMotion,floor:number,dt:number,menu:boolean,celebrating:boolean) {
    this.root.position.set(m.position.x,m.position.y,m.position.z);
    this.shadow.position.y=floor-m.position.y+.035;
    this.visual.position.y=0;
    this.visual.rotation.y=menu?.33:m.facing;
    this.grip.show();
    const speed=menu?0:Math.hypot(m.velocity.x,m.velocity.z);
    this.animation.update(speed,!menu&&(!m.grounded||m.landed>.025),celebrating,dt);
  }

  ride(pose:RidePose,dt:number) {
    this.grip.show();
    this.visual.position.y=0;
    this.animation.playground(dt,pose.cadence===undefined?undefined:pose.cadence/2.5);
    if(pose.cadence===undefined) this.playgroundRig!.apply(pose);
    else {
      this.root.position.set(pose.position.x,pose.position.y,pose.position.z);
      this.visual.rotation.y=pose.yaw;
    }
    this.shadow.position.y=.035-this.root.position.y;
  }

  releasePlayground() {this.animation.releasePlayground();}

  get animationStatus() {
    return {...this.animation.diagnostics,root:this.root.position.toArray(),visualY:this.visual.position.y};
  }

  dispose() {
    this.animation.dispose();
    this.rig.traverse(child=>{if(child instanceof T.SkinnedMesh) child.skeleton.dispose();});
    this.shadow.material.dispose();
    const materials=new Set<T.Material>();
    this.accessory?.traverse(child=>{
      if(child instanceof T.Mesh) { child.geometry.dispose(); materials.add(child.material as T.Material); }
    });
    for(const material of materials) material.dispose();
    this.root.removeFromParent();
  }
}

function relaxArms(rig:T.Object3D) {
  const start=new T.Vector3(),direction=new T.Vector3(),down=new T.Vector3();
  const orientation=new T.Quaternion(),correction=new T.Quaternion();
  for(const side of ['Left','Right']) {
    const arm=rig.getObjectByName('mixamorig'+side+'Arm');
    const elbow=rig.getObjectByName('mixamorig'+side+'ForeArm');
    if(!arm?.parent||!elbow) continue;
    arm.getWorldPosition(start);
    elbow.getWorldPosition(direction).sub(start).normalize();
    down.set(Math.sign(direction.x)*.235,-.97,.075).normalize();
    correction.setFromUnitVectors(direction,down);
    arm.getWorldQuaternion(orientation).premultiply(correction);
    arm.parent.getWorldQuaternion(correction).invert();
    arm.quaternion.copy(correction.multiply(orientation));
  }
}
