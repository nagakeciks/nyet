import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { PlayerMotion } from './physics';

const modelURL='/assets/models/monkey.glb';
type Anim='idle'|'walk'|'run'|'jump'|'land'|'wave'|'celebrate';

export async function loadMonkey(progress:(value:number)=>void) {
  const loader=new GLTFLoader();
  const model=await loader.loadAsync(modelURL,event=>{
    const total=event.total || 8686856;
    progress(Math.min(.86,event.loaded/total*.86));
  });
  let textured=false;
  model.scene.traverse(child=>{
    if(child instanceof T.Mesh && child.material instanceof T.MeshStandardMaterial) {
      textured ||= !!(child.material.map && child.material.normalMap && child.material.roughnessMap);
    }
  });
  if(!textured) throw new Error('The monkey’s embedded materials are incomplete.');
  return model;
}

export class Character {
  readonly root=new T.Group();
  readonly visual=new T.Group();
  readonly height=2.27;
  private readonly mixer: T.AnimationMixer;
  private readonly actions=new Map<Anim,T.AnimationAction>();
  private action?: T.AnimationAction;
  private stride=0;
  private readonly shadow: T.Mesh;
  readonly origin: T.Vector3;

  constructor(model:GLTF) {
    const object=model.scene;
    object.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(object);
    const center=box.getCenter(new T.Vector3());
    const dimensions=box.getSize(new T.Vector3());
    const scale=this.height/dimensions.y;
    object.scale.setScalar(scale);
    object.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
    this.origin=object.position.clone();
    object.traverse(child=>{
      if(!('isMesh' in child)) return;
      child.castShadow=true;
      child.receiveShadow=true;
    });
    this.visual.add(object);
    this.root.add(this.visual);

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

    this.mixer=new T.AnimationMixer(object);
    const aliases: Record<Anim,RegExp>={
      idle:/idle|stand/i,walk:/walk/i,run:/run|sprint/i,jump:/jump/i,land:/land/i,wave:/wave/i,celebrate:/celebr|victory|cheer/i
    };
    for(const [key,match] of Object.entries(aliases)) {
      const clip=model.animations.find(animation=>match.test(animation.name));
      if(clip) this.actions.set(key as Anim,this.mixer.clipAction(clip));
    }
  }

  update(m:PlayerMotion,floor:number,dt:number,t:number,menu:boolean,celebrating:boolean) {
    const speed=Math.min(1,Math.hypot(m.velocity.x,m.velocity.z)/7.2);
    this.root.position.set(m.position.x,m.position.y,m.position.z);
    this.shadow.position.y=floor-m.position.y+.035;
    const orientation=menu?.33:m.facing;
    this.visual.rotation.y=orientation;
    const state:Anim=celebrating?'celebrate':!m.grounded?'jump':m.landed>.03?'land':speed>.11?'walk':'idle';
    const animation=this.actions.get(state);
    if(this.action!==animation) {
      this.action?.fadeOut(.18);
      animation?.reset().fadeIn(.18).play();
      this.action=animation;
    }
    this.mixer.update(dt);
    this.stride+=dt*(2+speed*13);
    const bounce=animation?0:Math.abs(Math.sin(this.stride))*speed*.12;
    const cheers=celebrating && !animation ? Math.abs(Math.sin(t*8))*.31:0;
    const bend=animation?0:Math.sin(t*2.5)*.015;
    const air=!m.grounded&&!animation?Math.min(.11,m.jumpTime*.47):0;
    this.visual.position.y=bounce+cheers;
    this.visual.rotation.x=animation?0:speed*.079-air+(m.landed*.23);
    this.visual.rotation.z=bend+Math.sin(this.stride)*speed*.052+(celebrating?Math.sin(t*9)*.12:0);
    const squish=animation?0:Math.sin(t*2.6)*.012-m.landed*.21+(m.jumpTime<.08 && !m.grounded?-.025:0);
    this.visual.scale.set(1-squish*.28,1+squish,1-squish*.28);
  }
}
