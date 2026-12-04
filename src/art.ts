import * as T from 'three';

import { ground } from './physics';
import type { Prop } from './scenery-data';
import type { FoliagePart } from './camera-obstacles';

export const clay = new T.MeshStandardMaterial({roughness:.89});
export const sphere = new T.SphereGeometry(1,10,7);
export const stone = new T.IcosahedronGeometry(1,1);
export const trunk = new T.CylinderGeometry(.73,1,1,9);
export const cube = new T.BoxGeometry(1,1,1);
export const palmTrunk=new T.CylinderGeometry(.28,.47,4.22,9,8);
{
  const positions=palmTrunk.getAttribute('position');
  for(let i=0;i<positions.count;i++) {
    const t=(positions.getY(i)+2.11)/4.22;
    const ridge=1+.045*Math.cos(t*8*Math.PI);
    positions.setX(i,positions.getX(i)*ridge+Math.sin(t*1.9)*.57);
    positions.setZ(i,positions.getZ(i)*ridge);
  }
  palmTrunk.computeVertexNormals();
}
export const cap = new T.SphereGeometry(1,16,9,0,Math.PI*2,0,Math.PI/2);
export const disc = new T.CylinderGeometry(1,1,1,12);
export const palette = {
  leaf:[0x3e984a,0x68ad3e,0x26845a,0x8fbc47],
  palm:[0x439b55,0x328668,0x66af46,0x86b948],
  rock:[0x829883,0xaaa58f,0x9ba999,0x8b9488],
  flower:[0xff8493,0xffcb55,0xcf9de5,0xffb18c],
  mushroom:[0xe56258,0x9c77bb,0xed9859,0xcb6a9b]
};
const transform = new T.Object3D();

export function mesh(shape: T.BufferGeometry, color: T.ColorRepresentation,
  scale: [number,number,number], position: [number,number,number]=[0,0,0]) {
  const object=new T.Mesh(shape,new T.MeshStandardMaterial({color,roughness:.88}));
  object.position.set(...position);
  object.scale.set(...scale);
  object.receiveShadow=true;
  return object;
}

export class Batch {
  private shapes=new Map<T.BufferGeometry,{matrix:T.Matrix4;color:T.Color;part?:FoliagePart}[]>();
  add(shape:T.BufferGeometry, color:T.ColorRepresentation, x:number,y:number,z:number,
    sx:number,sy:number,sz:number, yaw=0, tilt=0, roll=0,part?:FoliagePart) {
    transform.position.set(x,y,z);
    transform.scale.set(sx,sy,sz);
    transform.rotation.set(tilt,yaw,roll,'YXZ');
    transform.updateMatrix();
    const list=this.shapes.get(shape) ?? [];
    const matrix=transform.matrix.clone();
    list.push({matrix,color:new T.Color(color),part});
    part?.include(shape,matrix);
    this.shapes.set(shape,list);
  }
  emit(parent:T.Object3D,material=clay,fadeMaterial=fadeClay) {
    for(const [shape,list] of this.shapes) {
      const opacity=list.some(entry=>entry.part)?
        new T.InstancedBufferAttribute(new Float32Array(list.length).fill(1),1).setUsage(T.DynamicDrawUsage):undefined;
      let geometry=shape;
      if(opacity) {
        geometry=new T.BufferGeometry();
        geometry.setIndex(shape.index);
        for(const [name,attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name,attribute);
        geometry.setAttribute('sceneryOpacity',opacity);
      }
      const batch=new T.InstancedMesh(geometry,opacity?fadeMaterial:material,list.length);
      for(const [i,{matrix,color,part}] of list.entries()) {
        batch.setMatrixAt(i,matrix);
        batch.setColorAt(i,color);
        if(opacity) part?.bind(opacity,i);
      }
      batch.receiveShadow=true;
      batch.computeBoundingSphere();
      parent.add(batch);
    }
  }
}

const frond=new T.BufferGeometry();
{
  const vertices:number[]=[];
  const indices:number[]=[];
  for (let i=0;i<=9;i++) {
    const k=i/9;
    const w=(i%2?.42:.55)*Math.sin(Math.PI*k)**.75+.024;
    const h=.94*Math.sin(2.95*k)-.59*k;
    vertices.push(-w,h-.17*Math.sin(Math.PI*k),k*3.75,0,h+.07,k*3.75,w,h-.17*Math.sin(Math.PI*k),k*3.75);
    if(i<9) {
      const n=i*3;
      indices.push(n,n+3,n+1,n+1,n+3,n+4,n+1,n+4,n+2,n+2,n+4,n+5);
    }
  }
  frond.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  frond.setIndex(indices);
  frond.computeVertexNormals();
}
const leavesMaterial=new T.MeshStandardMaterial({roughness:.83,side:T.DoubleSide});

export function foliageMaterial(original:T.MeshStandardMaterial) {
  const material=original.clone();
  material.alphaHash=true;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float sceneryOpacity;\nvarying float vSceneryOpacity;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSceneryOpacity=sceneryOpacity;');
    shader.fragmentShader='varying float vSceneryOpacity;\n'+
      shader.fragmentShader.replace('#include <alphahash_fragment>','diffuseColor.a *= vSceneryOpacity;\n#include <alphahash_fragment>');
  };
  return material;
}

const fadeClay=foliageMaterial(clay);
const fadeLeaves=foliageMaterial(leavesMaterial);
export function palmFronds(color:number) {
  const top=new T.Group();
  for(let i=0;i<8;i++) {
    const leaf=new T.Mesh(frond,leavesMaterial.clone());
    leaf.material.color.set(i%3===0?0x8ab958:color);
    leaf.rotation.y=i*Math.PI/4;
    leaf.scale.setScalar(i%3===0?.82:1);
    top.add(leaf);
  }
  return top;
}

export function makeProp(batch:Batch,fronds:Batch,prop:Prop,part?:FoliagePart) {
  const {x,z,scale:s,hue,angle}=prop;
  const y=ground(prop);
  const pick=(values:number[])=>values[hue%values.length];
  if (prop.kind==='tree') {
    batch.add(trunk,0x986240,x,y+1.7*s,z,.46*s,3.4*s,.48*s,angle,0,.11);
    batch.add(trunk,0xaf7548,x-.35*s,y+2.6*s,z,.23*s,1.65*s,.23*s,angle,0,-.7);
    batch.add(sphere,pick(palette.leaf),x,y+3.9*s,z,2.02*s,1.43*s,1.74*s,angle,0,0,part);
    batch.add(sphere,pick(palette.palm),x-1.31*s,y+3.46*s,z+.35*s,1.13*s,.93*s,1.21*s,angle,0,0,part);
    batch.add(sphere,0x87b94e,x+1.05*s,y+4.6*s,z-.28*s,1.06*s,.81*s,1.07*s,angle,0,0,part);
  }
  if (prop.kind==='palm') {
    batch.add(palmTrunk,0xb47a48,x,y+2.06*s,z,s,s,s);
    for(let i=0;i<7;i++) {
      fronds.add(frond,pick(palette.palm),x+Math.sin(5*.38)*.57*s,y+4.11*s,z,s,s,s,angle+i*Math.PI*2/7,0,0,part);
    }
    for(let i=0;i<3;i++) batch.add(sphere,0xce9a46,x+.5*s+(i-1)*.29*s,y+3.91*s,z+.24*s,.24*s,.34*s,.23*s);
  }
  if (prop.kind==='rock') {
    batch.add(stone,pick(palette.rock),x,y+.42*s,z,.98*s,.67*s,.84*s,angle,.13,.09);
    batch.add(sphere,0x8eb358,x-.23*s,y+.85*s,z-.08*s,.57*s,.18*s,.49*s,angle);
  }
  if (prop.kind==='mushroom') {
    batch.add(trunk,0xf7deb4,x,y+.49*s,z,.24*s,.97*s,.25*s,angle,0,.14);
    batch.add(sphere,0xf1c697,x,y+.92*s,z,.83*s,.16*s,.81*s,angle);
    batch.add(cap,pick(palette.mushroom),x,y+.95*s,z,.98*s,.64*s,.94*s,angle);
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3+angle;
      batch.add(sphere,0xffe6bd,x+Math.cos(a)*.53*s,y+1.48*s,z+Math.sin(a)*.52*s,.12*s,.033*s,.11*s,angle,0,.15);
    }
    batch.add(sphere,0xffe4ba,x,y+1.59*s,z,.14*s,.027*s,.13*s,angle);
  }
  if (prop.kind==='shrub') {
    for(let i=0;i<4;i++) batch.add(sphere,palette.leaf[(hue+i)%4],
      x+Math.cos(i*1.7)*.61*s,y+(.48+i%2*.29)*s,z+Math.sin(i*1.7)*.49*s,
      .83*s,.72*s,.71*s,angle,0,0,part);
  }
  if (prop.kind==='flower') {
    batch.add(trunk,0x58994b,x,y+.27*s,z,.045*s,.54*s,.047*s);
    batch.add(sphere,0x70ac52,x+.12*s,y+.23*s,z,.22*s,.064*s,.1*s,angle,0,.36);
    for(let i=0;i<5;i++) {
      const a=i*Math.PI*2/5+angle;
      batch.add(sphere,pick(palette.flower),x+Math.cos(a)*.15*s,y+.55*s,z+Math.sin(a)*.15*s,.135*s,.068*s,.125*s,a,.18);
    }
    batch.add(sphere,0xffdb78,x,y+.6*s,z,.092*s,.066*s,.09*s);
  }
  if (prop.kind==='log') {
    const groupAngle=angle;
    batch.add(trunk,0x8e5c3d,x,y+.61*s,z,.59*s,3.15*s,.65*s,groupAngle,0,Math.PI/2);
    for(const side of [-1,1]) {
      const px=x+Math.cos(angle)*side*1.58*s;
      const pz=z-Math.sin(angle)*side*1.58*s;
      batch.add(disc,0xcf9b66,px,y+.61*s,pz,.52*s,.07*s,.52*s,angle,0,Math.PI/2);
      batch.add(disc,0x6c4a31,px+Math.cos(angle)*side*.055*s,y+.61*s,pz-Math.sin(angle)*side*.055*s,.33*s,.036*s,.33*s,angle,0,Math.PI/2);
    }
    batch.add(sphere,0x769b47,x-.44*s,y+1.12*s,z,.95*s,.19*s,.42*s,angle);
  }
}

export function emitFronds(batch:Batch,parent:T.Object3D) {
  batch.emit(parent,leavesMaterial,fadeLeaves);
}
