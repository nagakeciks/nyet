import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RigAnimation, supplied } from './animation';
import type { PlayerMotion } from './physics';

export const modelURL='/assets/models/monkey-animated.glb';

export async function loadMonkey(progress:(value:number)=>void) {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const model=await loader.loadAsync(modelURL,event=>{
    const total=event.total || 8195204;
    progress(Math.min(.86,event.loaded/total*.86));
  });
  let rigged=false;
  model.scene.traverse(child=>{
    if(child instanceof T.SkinnedMesh && child.material instanceof T.MeshStandardMaterial) {
      rigged ||= !!(child.skeleton.bones.length && child.material.map && child.material.normalMap && child.material.roughnessMap);
    }
  });
  const names=new Set(model.animations.map(clip=>clip.name));
  if(!rigged || Object.values(supplied).some(name=>!names.has(name))) {
    throw new Error('The monkey rig, textures or supplied motion clips are incomplete.');
  }
  return model;
}

export class Character {
  readonly root=new T.Group();
  readonly visual=new T.Group();
  readonly height=2.27;
  readonly animation:RigAnimation;
  readonly clips:{name:string;duration:number}[];
  private readonly shadow:T.Mesh;
  private readonly limb?:T.Object3D;
  get limbPose() { return this.limb?.quaternion.toArray()??[]; }

  constructor(model:GLTF) {
    const object=model.scene;
    object.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(object,true);
    const center=box.getCenter(new T.Vector3());
    const scale=this.height/(box.max.y-box.min.y);
    object.scale.setScalar(scale);
    object.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
    const characterMaterials=new Map<T.MeshStandardMaterial,T.MeshStandardMaterial>();
    object.traverse(child=>{
      if(!(child instanceof T.SkinnedMesh)) return;
      if(child.material instanceof T.MeshStandardMaterial) {
        const source=child.material;
        let material=characterMaterials.get(source);
        if(!material) {
          material=source.clone();
          material.emissive.set(0xffeddc);
          material.emissiveIntensity=.027;
          characterMaterials.set(source,material);
        }
        child.material=material;
      }
      child.castShadow=true;
      child.receiveShadow=true;
      // The jumping pose can extend past the rest-pose skin bounds.
      child.frustumCulled=false;
    });
    this.visual.add(object);
    this.root.add(this.visual);
    this.limb=object.getObjectByName('mixamorigLeftLeg');
    this.clips=model.animations.map(clip=>({name:clip.name,duration:clip.duration}));
    this.animation=new RigAnimation(object,model.animations);

    const canvas=document.createElement('canvas');
    canvas.width=64; canvas.height=64;
    const ctx=canvas.getContext('2d')!;
    const gradient=ctx.createRadialGradient(32,32,0,32,32,31);
    gradient.addColorStop(0,'rgba(37,52,23,.5)');gradient.addColorStop(.45,'rgba(37,52,23,.38)');
    gradient.addColorStop(1,'rgba(37,52,23,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    this.shadow=new T.Mesh(new T.PlaneGeometry(2.4,1.65),
      new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}));
    this.shadow.rotation.x=-Math.PI/2;
    this.root.add(this.shadow);
  }

  update(m:PlayerMotion,floor:number,dt:number,menu:boolean,celebrating:boolean) {
    this.root.position.set(m.position.x,m.position.y,m.position.z);
    this.shadow.position.y=floor-m.position.y+.035;
    this.visual.rotation.y=menu?.33:m.facing;
    const speed=menu?0:Math.hypot(m.velocity.x,m.velocity.z);
    this.animation.update(speed,!menu&&(!m.grounded||m.landed>.025),celebrating,dt);
  }
}
