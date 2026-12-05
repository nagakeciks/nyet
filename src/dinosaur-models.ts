import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { contactShadow } from './character';
import { dinosaurFamilies, families, familySpot } from './dinosaur-land';
import type { DinosaurFamily } from './dinosaur-land';
import type { DinosaurRescue } from './dinosaur-rescue';
import { distance } from './level';
import type { Point } from './level';

const path='/assets/characters/dinosaurs/';
const young={
  triceratops:{file:'triceratops.glb',turn:0,scale:1.58,walk:'Walking',run:'Running'},
  brachiosaurus:{file:'brachiosaurus.glb',turn:Math.PI/2,scale:1.48,walk:'Walking',run:'Running'},
  stegosaurus:{file:'stegosaurus.glb',turn:0,scale:1.85,walk:'Walking',run:'Running'},
  trex:{file:'Baby_T_Rex.glb',turn:0,scale:1.81,walk:'Walk',run:'Run',idle:'Idle',happy:'Happy',nuzzle:'Nuzzle'}
};
const motherRex={file:'Mother_T_Rex.glb',turn:0,scale:1.9,walk:'Walk',idle:'Idle',happy:'Happy',nuzzle:'Nuzzle'};
const ratios={triceratops:1.8,brachiosaurus:2,stegosaurus:1.8};
interface Model {
  file:string;turn:number;scale:number;walk:string;
  run?:string;idle?:string;happy?:string;nuzzle?:string;
}
function config(family:DinosaurFamily,mother:boolean):Model {
  if(!mother) return young[family];
  if(family==='trex') return motherRex;
  const baby=young[family];
  return {...baby,scale:baby.scale*ratios[family]};
}

type Action='rest'|'walk'|'run'|'happy'|'nuzzle';
const restingClips=new WeakMap<T.AnimationClip,T.AnimationClip>();
function singlePose(clip:T.AnimationClip) {
  const saved=restingClips.get(clip);
  if(saved) return saved;
  const result=new T.AnimationClip('Rest',1,clip.tracks.map(track=>{
    const pose=track.clone();
    const value=track.values.slice(0,track.getValueSize());
    // Use the stable authored stance for quadrupeds that have no Idle clip.
    pose.times=new Float32Array([0,1]);
    pose.values=new Float32Array([...value,...value]);
    return pose;
  }));
  restingClips.set(clip,result);
  return result;
}
class DinosaurModel {
  readonly root=new T.Group();
  readonly height:number;
  private readonly model:T.Object3D;
  private readonly mixer:T.AnimationMixer;
  private readonly actions=new Map<Action,T.AnimationAction>();
  private active?:T.AnimationAction;
  private elapsed=0;
  private pending=0;
  private readonly heart:T.Sprite;
  private readonly shadow=contactShadow();
  clip='';

  constructor(asset:GLTF,settings:Model,heart:T.Texture) {
    this.model=clone(asset.scene);
    this.model.scale.setScalar(settings.scale);
    this.model.rotation.y=settings.turn;
    this.model.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(this.model,true);
    const center=box.getCenter(new T.Vector3());
    this.height=box.max.y-box.min.y;
    this.model.position.set(-center.x,-box.min.y,-center.z);
    this.shadow.scale.set((box.max.x-box.min.x)*.6,(box.max.z-box.min.z)*.83,1);
    this.shadow.position.y=.045;
    this.root.add(this.model,this.shadow);
    this.mixer=new T.AnimationMixer(this.model);
    const walk=asset.animations.find(clip=>clip.name===settings.walk);
    if(!walk) throw new Error('Missing verified dinosaur walk clip for '+settings.file);
    const rest=asset.animations.find(clip=>clip.name===settings.idle)??singlePose(walk);
    this.actions.set('rest',this.mixer.clipAction(rest));
    for(const [key,name] of [['walk',settings.walk],['run',settings.run],['happy',settings.happy],['nuzzle',settings.nuzzle]] as const) {
      if(!name) continue;
      const clip=asset.animations.find(clip=>clip.name===name);
      if(!clip) throw new Error('Missing verified dinosaur animation '+name+' in '+settings.file);
      this.actions.set(key,this.mixer.clipAction(clip));
    }
    this.heart=new T.Sprite(new T.SpriteMaterial({map:heart,transparent:true,depthWrite:false}));
    this.root.add(this.heart);
    this.heart.visible=false;
    this.root.traverse(object=>{if(object instanceof T.SkinnedMesh) object.frustumCulled=false;});
    this.play('rest',1);
  }

  private play(action:Action,rate:number) {
    const next=this.actions.get(action)??this.actions.get(action==='run'?'walk':'rest')!;
    if(next!==this.active) {
      next.reset().setEffectiveWeight(1).play();
      if(this.active) next.crossFadeFrom(this.active,.19,false);
      this.active=next;
      this.clip=next.getClip().name;
    }
    next.setEffectiveTimeScale(rate);
  }

  frame(p:Point,y:number,facing:number,action:Action,speed:number,dt:number,range:number,low:boolean,heart=0) {
    this.root.visible=range<43;
    if(!this.root.visible) return;
    this.elapsed+=dt;
    this.root.position.set(p.x,y,p.z);
    this.root.rotation.y=facing+(action==='happy'?.12*Math.sin(this.elapsed*5):action==='nuzzle'?.08*Math.sin(this.elapsed*4):0);
    this.play(action,action==='walk'||action==='run'?T.MathUtils.clamp(speed/(action==='run'?6.1:3.9),.65,1.55):1);
    this.pending+=dt;
    if(!low||range<18||this.pending>.085) {this.mixer.update(this.pending);this.pending=0;}
    this.heart.visible=heart>0;
    if(heart>0) {
      const size=.42+.19*Math.sin(heart*Math.PI);
      this.heart.position.set(0,this.height+.42+(1-heart)*.55,0);
      this.heart.scale.set(size,size,1);
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.model.traverse(o=>{if(o instanceof T.SkinnedMesh) o.skeleton.dispose();});
    this.heart.material.dispose();this.shadow.material.dispose();
    this.root.removeFromParent();
  }
}

function love() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#ef6681';ctx.strokeStyle='#fff1c4';ctx.lineWidth=5;
  const heart=new Path2D('M32 53C26 47 7 35 7 22C7 8 23 7 32 19C41 7 57 8 57 22C57 35 38 47 32 53Z');
  ctx.fill(heart);ctx.stroke(heart);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

export class DinosaurModels {
  readonly root=new T.Group();
  private readonly mothers=new Map<DinosaurFamily,DinosaurModel>();
  private readonly babies=new Map<string,DinosaurModel>();
  private readonly heart=love();
  private readonly assets:Map<string,GLTF>;

  static async load() {
    const loader=new GLTFLoader();
    const names=[...Object.values(young).map(model=>model.file),motherRex.file];
    const entries=await Promise.all(names.map(async file=>[file,await loader.loadAsync(path+file)] as const));
    return new DinosaurModels(new Map(entries));
  }

  constructor(assets:Map<string,GLTF>) {
    this.assets=assets;
    for(const family of dinosaurFamilies) {
      const adult=config(family,true);
      const mother=new DinosaurModel(assets.get(adult.file)!,adult,this.heart);
      this.mothers.set(family,mother);this.root.add(mother.root);
      const settings=config(family,false);
      for(const n of [1,2]) {
        const child=new DinosaurModel(assets.get(settings.file)!,settings,this.heart);
        this.babies.set(family+'-'+n,child);this.root.add(child.root);
      }
    }
  }

  frame(rescue:DinosaurRescue,p:Point,height:(p:Point)=>number,dt:number,low:boolean,stage=false,celebrating=false) {
    for(const family of dinosaurFamilies) {
      const {home,gathering,facing}=families[family];
      const center=stage?gathering:home;
      const welcoming=rescue.actors.some(baby=>baby.spec.family===family&&baby.state==='reunion');
      this.mothers.get(family)!.frame(center,height(center),stage?0:facing,
        celebrating?'happy':welcoming?'nuzzle':'rest',0,dt,distance(center,p),low,welcoming?.7:0);
    }
    for(const baby of rescue.actors) {
      const at=stage?familySpot(baby.spec.family,baby.spec.slot,true):baby.position;
      const discover=baby.state==='discovering',reunion=baby.state==='reunion';
      const action=celebrating||discover?'happy':reunion?'nuzzle':baby.speed>.2?(baby.state==='catching-up'?'run':'walk'):'rest';
      this.babies.get(baby.spec.id)!.frame(at,height(at),stage?0:baby.facing,action,baby.speed,dt,distance(at,p),low,
        discover?Math.max(.1,1-baby.clock):reunion?Math.max(.1,1-baby.clock/1.4):0);
    }
  }

  get clips() {
    return [...this.mothers,...this.babies].map(([id,model])=>({id,clip:model.clip,height:model.height,visible:model.root.visible}));
  }

  dispose() {
    for(const model of [...this.mothers.values(),...this.babies.values()]) model.dispose();
    const resources=new Set<T.BufferGeometry|T.Material|T.Texture>();
    for(const asset of this.assets.values()) asset.scene.traverse(node=>{
      if(!(node instanceof T.Mesh)) return;
      resources.add(node.geometry);
      for(const material of Array.isArray(node.material)?node.material:[node.material]) {
        resources.add(material);
        for(const value of Object.values(material)) if(value instanceof T.Texture) resources.add(value);
      }
    });
    for(const resource of resources) resource.dispose();
    this.heart.dispose();
    this.root.removeFromParent();
  }
}
