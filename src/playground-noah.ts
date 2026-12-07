import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { contactShadow } from './character';
import { PlaygroundRig } from './playground-rig';
import type { Place, RidePose } from './playground-layout';

export const footModel='/assets/characters/noah/Noah_Playground.glb';
const standing='Standing_Idle',walking='Walk_Loop',cheer='Celebrate_Standing';
export class FootNoah {
  readonly root=new T.Group();
  readonly visual=new T.Group();
  readonly clips:{name:string;duration:number}[];
  private readonly rendererRig:PlaygroundRig;
  private readonly model:T.Object3D;
  private readonly mixer:T.AnimationMixer;
  private readonly actions=new Map<string,T.AnimationAction>();
  private readonly shadow=contactShadow();
  private active?:T.AnimationAction;
  private posed=false;
  clip=standing;

  static async load() {return new FootNoah(await new GLTFLoader().loadAsync(footModel));}

  constructor(asset:GLTF) {
    this.model=asset.scene;
    const box=new T.Box3().setFromObject(this.model,true),center=box.getCenter(new T.Vector3());
    const scale=2.20/(box.max.y-box.min.y);
    this.model.scale.multiplyScalar(scale);
    this.model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
    this.model.traverse(node=>{
      if(node instanceof T.SkinnedMesh) {
        node.castShadow=true;node.receiveShadow=true;node.frustumCulled=false;
        if(node.material instanceof T.MeshStandardMaterial) {
          node.material.emissive.set(0xffead8);node.material.emissiveIntensity=.035;
        }
      }
    });
    this.visual.add(this.model);this.root.add(this.shadow,this.visual);
    this.shadow.position.y=.028;
    this.mixer=new T.AnimationMixer(this.model);
    this.clips=asset.animations.map(({name,duration})=>({name,duration}));
    for(const name of [standing,walking,cheer]) {
      const clip=asset.animations.find(clip=>clip.name===name);
      if(!clip) throw new Error('Missing standalone Noah clip '+name);
      this.actions.set(name,this.mixer.clipAction(clip));
    }
    this.rendererRig=new PlaygroundRig(this.root,this.visual);
  }

  place(p:Place,facing:number,speed:number,dt:number,happy=false) {
    if(this.posed) {this.rendererRig.restore();this.posed=false;}
    this.root.position.set(p.x,p.y,p.z);
    this.visual.rotation.y=facing;
    this.shadow.position.y=.028-p.y;
    const name=happy?cheer:speed>.2?walking:standing;
    const next=this.actions.get(name)!;
    if(next!==this.active) {
      next.reset().setEffectiveWeight(1).play();
      if(this.active) next.crossFadeFrom(this.active,.16,false);
      this.active=next;
    }
    this.clip=name;
    next.setEffectiveTimeScale(name===walking?T.MathUtils.clamp(speed/2.5,.65,1.55):1);
    this.mixer.update(dt);
  }

  ride(pose:RidePose,label:string) {
    if(this.active) {this.mixer.stopAllAction();this.active=undefined;}
    this.rendererRig.apply(pose);
    this.posed=true;
    this.shadow.position.y=.035-this.root.position.y;
    this.clip=label;
  }

  wandGrip(target:T.Vector3) {return this.rendererRig.wandGrip(target);}

  dispose() {
    this.mixer.stopAllAction();this.mixer.uncacheRoot(this.model);
    this.model.traverse(node=>{if(node instanceof T.SkinnedMesh) node.skeleton.dispose();});
    this.shadow.material.dispose();this.shadow.removeFromParent();
  }
}
