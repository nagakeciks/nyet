import * as T from 'three';
import { rng } from './scenery-data';
import type { View } from './view';

const limit=36;
const burstLimit=14;
const palette=[0x8be8ef,0xffb8e4,0xc6abff,0xffe6a1,0xb3ffc8];
const vertex=`
varying vec2 shape;
varying vec3 hue;
varying float fade;
void main() {
  shape = position.xy * 2.0;
  hue = instanceColor;
  fade = instanceMatrix[2][2];
  vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  center.xy += position.xy * vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
  gl_Position = projectionMatrix * center;
}`;
const fragment=`
uniform bool burst;
varying vec2 shape;
varying vec3 hue;
varying float fade;
void main() {
  float d = length(shape);
  if(d > 1.0) discard;
  float t = atan(shape.y,shape.x);
  vec3 tint = mix(hue, .57+.43*cos(t+vec3(0.,2.0,4.0)), .32);
  float ring = smoothstep(.67,.86,d)*(1.0-smoothstep(.94,1.,d));
  float spark = exp(-47.*dot(shape-vec2(-.32,.34),shape-vec2(-.32,.34)));
  float opacity = burst ? ring*(.45+.47*pow(abs(sin(t*4.)),10.)) : .14+.50*ring+.32*spark;
  gl_FragColor = vec4(mix(tint,vec3(1.),.79*spark),opacity*fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function field(count:number,burst:boolean) {
  const surface=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{burst:{value:burst}},
    transparent:true,depthWrite:false,side:T.DoubleSide});
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),surface,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.count=0;
  mesh.renderOrder=burst?3:2;
  mesh.setColorAt(0,new T.Color(palette[0]));
  return mesh;
}

const particle=()=>({p:new T.Vector3(),speed:new T.Vector3(),size:.2,age:0,life:0,tint:0,wave:0,id:0});

export class PlaygroundBubbles {
  readonly bubbles=field(limit,false);
  readonly bursts=field(burstLimit,true);
  private readonly pool=Array.from({length:limit},particle);
  private readonly effects=Array.from({length:burstLimit},particle);
  private readonly paint=new T.Color();
  private readonly frame=new T.Matrix4();
  private readonly at=new T.Vector3();
  private readonly right=new T.Vector3();
  private readonly random=rng(9653);
  private serial=0;
  private popped=0;
  private expired=0;

  constructor(root:T.Group) {root.add(this.bubbles,this.bursts);}

  emit(ring:T.Vector3,forward:T.Vector3,low:boolean) {
    const cap=low?20:limit;
    let spawned=0;
    for(let index=0;index<cap&&spawned<6;index++) {
      const bubble=this.pool[index];
      if(bubble.life!==0) continue;
      const scatter=(this.random()-.5)*.66;
      bubble.p.copy(ring);
      bubble.speed.copy(forward).multiplyScalar(.47+this.random()*.94);
      bubble.speed.x+=scatter;bubble.speed.y=.25+this.random()*.49;
      bubble.size=.133+this.random()*.168;
      bubble.life=5.2+this.random()*3.5;
      bubble.age=-spawned++*.071;
      bubble.tint=Math.floor(this.random()*palette.length);
      bubble.wave=this.random()*6.28;
      bubble.id=++this.serial;
    }
  }

  step(dt:number,low:boolean) {
    let count=0;
    const cap=low?20:limit;
    for(const bubble of this.pool) {
      if(!bubble.life) continue;
      bubble.age+=dt;
      if(bubble.age<0) continue;
      if(bubble.age>=bubble.life) {bubble.life=0;this.expired++;continue;}
      bubble.p.addScaledVector(bubble.speed,dt);
      bubble.p.x+=Math.sin(bubble.age*2.3+bubble.wave)*dt*.23;
      bubble.p.z+=Math.cos(bubble.age*1.77+bubble.wave)*dt*.11;
      if(count<cap) {
        this.write(this.bubbles,count,bubble.p,bubble.size*(.65+Math.min(.35,bubble.age*1.9)),
          Math.min(1,(bubble.life-bubble.age)*2.3),bubble.tint);
        count++;
      } else bubble.life=0;
    }
    this.finish(this.bubbles,count);
    let pops=0;
    for(const entry of this.effects) {
      if(!entry.life) continue;
      entry.age+=dt;
      const fraction=entry.age/entry.life;
      if(fraction>=1) {entry.life=0;continue;}
      this.write(this.bursts,pops++,entry.p,entry.size*(1+fraction*1.24),1-fraction,entry.tint);
    }
    this.finish(this.bursts,pops);
  }

  private write(mesh:T.InstancedMesh,index:number,p:T.Vector3,radius:number,alpha:number,tint:number) {
    this.frame.makeScale(radius*2,radius*2,alpha).setPosition(p);
    mesh.setMatrixAt(index,this.frame);
    mesh.setColorAt(index,this.paint.setHex(palette[tint]));
  }
  private finish(mesh:T.InstancedMesh,count:number) {
    mesh.count=count;
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor!.needsUpdate=true;
  }

  pop(x:number,y:number,view:View,occluders:T.Object3D[]) {
    let selected:typeof this.pool[number]|undefined,nearest=Infinity;
    view.camera.getWorldDirection(this.right).cross(view.camera.up).normalize();
    for(const bubble of this.pool) {
      if(!bubble.life||bubble.age<0) continue;
      const p=bubble.p,center=view.project(p.x,p.y,p.z);
      if(!center.visible) continue;
      const edge=this.at.copy(p).addScaledVector(this.right,bubble.size);
      const screen=view.project(edge.x,edge.y,edge.z);
      const radius=Math.max(19,Math.abs(screen.x-center.x)+9);
      const depth=view.camera.position.distanceTo(p);
      if(depth>=nearest||Math.hypot(x-center.x,y-center.y)>radius) continue;
      if(!view.clearTap(center.x,center.y,depth-bubble.size,occluders)) continue;
      selected=bubble;nearest=depth;
    }
    if(!selected) return false;
    selected.life=0;this.popped++;
    const burst=this.effects.find(entry=>entry.life===0);
    if(burst) {burst.life=.42;burst.age=0;burst.p.copy(selected.p);burst.size=selected.size;burst.tint=selected.tint;}
    return true;
  }

  get stats() {
    return {active:this.bubbles.count,bursts:this.bursts.count,popped:this.popped,expired:this.expired,
      positions:this.pool.filter(p=>p.life>0&&p.age>=0).map(a=>({id:a.id,x:a.p.x,y:a.p.y,z:a.p.z}))};
  }

  clear() {
    for(const item of this.pool) item.life=0;
    for(const effect of this.effects) effect.life=0;
    this.bubbles.count=this.bursts.count=0;
  }

  dispose() {
    for(const mesh of [this.bubbles,this.bursts]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
    }
  }
}
